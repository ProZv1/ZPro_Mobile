package com.zpro.mobile.ocr

import com.zpro.mobile.data.model.Micronutrients
import com.zpro.mobile.util.MetricNutritionUnit
import com.zpro.mobile.util.NutritionUtils
import kotlin.math.abs
import kotlin.math.pow
import kotlin.math.roundToInt

private val ARABIC_DIGIT_MAP = mapOf(
    '٠' to '0', '١' to '1', '٢' to '2', '٣' to '3', '٤' to '4', '٥' to '5', '٦' to '6', '٧' to '7', '٨' to '8', '٩' to '9',
    '۰' to '0', '۱' to '1', '۲' to '2', '۳' to '3', '۴' to '4', '۵' to '5', '۶' to '6', '۷' to '7', '۸' to '8', '۹' to '9',
)

private data class OcrNumberToken(val value: Double?, val repaired: Boolean)
private data class NumberMatch(val value: Double, val unit: String, val repaired: Boolean)
private data class FieldSpec(val include: Regex, val exclude: Regex? = null, val unitTarget: String) // "g" | "mg" | "mcg"

/**
 * Full bilingual EN/AR nutrition label parser with OCR noise hardening, `kJ→kcal` &
 * `Salt→sodiumMg` fallbacks, `%DV` exclusion, the 8 [Micronutrients] fields, per-field
 * confidence, and a `4P+4C+9F` calorie sanity check. Straight port of `nutritionLabelParser.ts` —
 * this is pure regex/string business logic with no platform dependency, so the algorithm is
 * unchanged; only Kotlin `Regex`/`MatchResult` replace JS `RegExp`/`exec`.
 */
object NutritionLabelParser {

    private fun round1(n: Double) = Math.round(n * 10) / 10.0
    private fun round2(n: Double) = Math.round(n * 100) / 100.0

    /** Normalizes Arabic-Indic digits and the Arabic decimal separator for reliable numeric extraction. */
    private fun normalizeDigitsAndSeparators(raw: String): String {
        val mapped = raw.map { ARABIC_DIGIT_MAP[it] ?: it }.joinToString("")
        return mapped.replace("٫", ".")
    }

    /** Cleans OCR numeric confusables (`O`/`o`→`0`, `l`/`I`→`1`) strictly inside a candidate numeric token. */
    private fun parseOcrNumberToken(token: String): OcrNumberToken {
        val normalized = normalizeDigitsAndSeparators(token).trim()
        if (normalized.isEmpty()) return OcrNumberToken(null, false)

        var repaired = false
        var cleaned = normalized

        if (Regex("[oOlI]").containsMatchIn(cleaned)) {
            cleaned = cleaned.replace(Regex("[oO]"), "0").replace(Regex("[lI]"), "1")
            repaired = true
        }

        cleaned = when {
            Regex("""^\d{1,3}(?:,\d{3})+(?:\.\d+)?$""").matches(cleaned) -> cleaned.replace(",", "")
            cleaned.contains(",") && !cleaned.contains(".") -> cleaned.replace(",", ".")
            else -> cleaned.replace(",", "")
        }

        val num = cleaned.toDoubleOrNull()
        if (num == null || !num.isFinite() || num < 0) return OcrNumberToken(null, repaired)
        return OcrNumberToken(num, repaired)
    }

    /** Strips `%DV` / `%` percentage tokens so percentage columns never overwrite gram/mg/kcal values. */
    private fun stripPercentTokens(text: String): String =
        text
            .replace(Regex("""\b[\d٠-٩oOlI.,]+\s*%"""), " ")
            .replace(Regex("""%\s*[\d٠-٩oOlI.,]+"""), " ")
            .replace(Regex("""\b(?:daily\s+value|%\s*dv|dv|القيمة\s+اليومية)\b""", RegexOption.IGNORE_CASE), " ")

    private fun normalizeUnitFromToken(unitToken: String?): MetricNutritionUnit {
        if (unitToken.isNullOrEmpty()) return MetricNutritionUnit.GRAMS
        val u = unitToken.lowercase().trim()
        if (Regex("""(?:ml|ملل|مل|ملي|مليلتر)""").containsMatchIn(u)) return MetricNutritionUnit.MILLILITERS
        return NutritionUtils.normalizeMetricUnit(u)
    }

    /** Extracts the first non-percentage numeric value (optionally with unit) from [segment]. */
    private fun extractValueWithUnit(segment: String, allowedUnitPattern: String, requireUnit: Boolean = false): NumberMatch? {
        val cleaned = stripPercentTokens(normalizeDigitsAndSeparators(segment))
        val numPart = """([0-9oOlI]+(?:[.,][0-9oOlI]+)?)"""

        if (allowedUnitPattern.isNotEmpty()) {
            val withUnitRe = Regex("""$numPart\s*($allowedUnitPattern)(?=$|\s|[)/,;:])""", RegexOption.IGNORE_CASE)
            val mUnit = withUnitRe.find(cleaned)
            if (mUnit != null) {
                val parsed = parseOcrNumberToken(mUnit.groupValues[1])
                if (parsed.value != null) {
                    return NumberMatch(parsed.value, mUnit.groupValues.getOrElse(2) { "" }.lowercase(), parsed.repaired)
                }
            }
        }

        if (requireUnit) return null

        val unitRe = Regex("""$numPart\s*($allowedUnitPattern)?\b""", RegexOption.IGNORE_CASE)
        val fallback = unitRe.find(cleaned) ?: return null
        val parsed = parseOcrNumberToken(fallback.groupValues[1])
        if (parsed.value == null) return null
        return NumberMatch(parsed.value, fallback.groupValues.getOrElse(2) { "" }.lowercase(), parsed.repaired)
    }

    private fun sliceAfter(line: String, match: MatchResult): String = line.substring(match.range.last + 1).trim()
    private fun sliceBefore(line: String, match: MatchResult): String = line.substring(0, match.range.first).trim()

    private fun tryExtractAroundMatch(line: String, match: MatchResult, allowedUnitPattern: String, requireUnit: Boolean = false): NumberMatch? {
        // Prefer text after keyword (standard LTR table row: "Protein 24 g")
        extractValueWithUnit(sliceAfter(line, match), allowedUnitPattern, requireUnit)?.let { return it }
        // Fallback to text before keyword (handles RTL-reordered rows like "24 جم بروتين")
        val before = sliceBefore(line, match)
        if (before.isNotEmpty()) {
            extractValueWithUnit(before, allowedUnitPattern, requireUnit)?.let { return it }
        }
        return null
    }

    private fun confidenceForMatch(hasUnit: Boolean, repaired: Boolean, converted: Boolean = false): FieldConfidence =
        if (converted || repaired) FieldConfidence.MEDIUM else if (hasUnit) FieldConfidence.HIGH else FieldConfidence.MEDIUM

    private fun isMicroUnitCompatible(rawUnit: String, target: String): Pair<Double, Boolean> {
        val u = rawUnit.lowercase().trim()
        if (u.isEmpty()) return 1.0 to true

        return when (target) {
            "g" -> when {
                Regex("""^(?:g|gm|gr|grams?|جم|جرام|غرام)$""").matches(u) -> 1.0 to true
                Regex("""^(?:mg|مجم|ملغ)$""").matches(u) -> 0.001 to true
                else -> 1.0 to false
            }
            "mg" -> when {
                Regex("""^(?:mg|مجم|ملغ)$""").matches(u) -> 1.0 to true
                Regex("""^(?:g|gm|gr|grams?|جم|جرام|غرام)$""").matches(u) -> 1000.0 to true
                Regex("""^(?:mcg|µg|ug|ميكروجرام)$""").matches(u) -> 0.001 to true
                else -> 1.0 to false
            }
            else -> when { // mcg
                Regex("""^(?:mcg|µg|ug|ميكروجرام)$""").matches(u) -> 1.0 to true
                Regex("""^(?:mg|مجم|ملغ)$""").matches(u) -> 1000.0 to true
                else -> 1.0 to false
            }
        }
    }

    private data class ServingResult(val basis: ServingBasis, val servingSize: ParsedField<Double>, val servingUnit: ParsedField<MetricNutritionUnit>)

    /** Parses serving size + strict metric unit (`جم`|`مل`) and flags `per_100` vs `per_serving` ambiguity. */
    private fun parseServing(rows: List<ReconstructedRow>): ServingResult {
        val per100Re = Regex("""(?:per|لكل|في|لـ)\s*([1lI][0oO][0oO])\s*(g|gm|gr|grams?|ml|جم|جرام|غرام|ملل|مل|ملي|مليلتر)?""", RegexOption.IGNORE_CASE)
        val servingRe = Regex("""(?:serving\s*size|حجم\s+الحصة|مقدار\s+الحصة|الحصة)""", RegexOption.IGNORE_CASE)
        val unitPat = "g|gm|gr|grams?|ml|جم|جرام|غرام|ملل|مل|ملي|مليلتر"

        for (row in rows) {
            val normalizedLine = normalizeDigitsAndSeparators(row.text)
            val m100 = per100Re.find(normalizedLine) ?: continue
            val unitToken = m100.groupValues.getOrNull(2)?.takeIf { it.isNotEmpty() }
            val unit = normalizeUnitFromToken(unitToken)
            val conf = if (unitToken != null) FieldConfidence.HIGH else FieldConfidence.MEDIUM
            return ServingResult(
                basis = ServingBasis.PER_100,
                servingSize = ParsedField(100.0, conf, row.text, row.rowIndex),
                servingUnit = ParsedField(unit, conf, row.text, row.rowIndex),
            )
        }

        for (row in rows) {
            val normalizedLine = normalizeDigitsAndSeparators(row.text)
            val ms = servingRe.find(normalizedLine) ?: continue
            val parenMatch = Regex("""\(([^)]+)\)""").find(normalizedLine)
            val valMatch = if (parenMatch != null) {
                extractValueWithUnit(parenMatch.groupValues[1], unitPat, false)
            } else {
                tryExtractAroundMatch(normalizedLine, ms, unitPat, false)
            }
            if (valMatch != null && valMatch.value > 0) {
                val unit = normalizeUnitFromToken(valMatch.unit)
                return ServingResult(
                    basis = ServingBasis.PER_SERVING,
                    servingSize = ParsedField(
                        round1(valMatch.value),
                        if (valMatch.unit.isNotEmpty()) FieldConfidence.HIGH else FieldConfidence.MEDIUM,
                        row.text, row.rowIndex, FieldNote.PER_SERVING_AMBIGUOUS,
                    ),
                    servingUnit = ParsedField(
                        unit,
                        if (valMatch.unit.isNotEmpty()) FieldConfidence.HIGH else FieldConfidence.LOW,
                        row.text, row.rowIndex,
                    ),
                )
            }
        }

        return ServingResult(ServingBasis.UNKNOWN, ParsedField.missing(), ParsedField.missing())
    }

    /**
     * Extracts calories, never double-counting dual `kJ / kcal` lines like `"1464 kJ / 350 kcal"`.
     * Converts `kJ→kcal` (`÷4.184`) ONLY when `kcal` is completely absent across all rows.
     */
    private fun parseCalories(rows: List<ReconstructedRow>): ParsedField<Int> {
        val energyRe = Regex("""(?:calories|energy|السعرات(?:\s+الحرارية)?|الطاقة|سعرة(?:\s+حرارية)?)""", RegexOption.IGNORE_CASE)
        var fallbackKj: Pair<Int, ReconstructedRow>? = null

        for (row in rows) {
            val norm = normalizeDigitsAndSeparators(row.text)
            val m = energyRe.find(norm)
            val hasKcalUnit = Regex("""\b(?:kcal|cal)\b|سعرة|سعرات""", RegexOption.IGNORE_CASE).containsMatchIn(norm)
            val hasKjUnit = Regex("""\bkj\b|كيلو\s*جول""", RegexOption.IGNORE_CASE).containsMatchIn(norm)
            if (m == null && !hasKcalUnit && !hasKjUnit) continue

            // Case 1: explicit kcal present anywhere on the line (handles "1464 kJ / 350 kcal")
            val kcalMatch = Regex("""([0-9oOlI]+(?:[.,][0-9oOlI]+)?)\s*(?:kcal|cal|سعرة|سعرات)""", RegexOption.IGNORE_CASE).find(norm)
            if (kcalMatch != null) {
                val parsed = parseOcrNumberToken(kcalMatch.groupValues[1])
                if (parsed.value != null && parsed.value in 0.0..2000.0) {
                    return ParsedField(parsed.value.roundToInt(), if (parsed.repaired) FieldConfidence.MEDIUM else FieldConfidence.HIGH, row.text, row.rowIndex)
                }
            }

            // Case 2: "Calories 250" with no unit (and NOT explicitly kJ)
            if (m != null && !hasKjUnit) {
                val v = tryExtractAroundMatch(norm, m, "kcal|cal|سعرة|سعرات", false)
                if (v != null && v.value <= 2000) {
                    return ParsedField(v.value.roundToInt(), confidenceForMatch(v.unit.isNotEmpty(), v.repaired), row.text, row.rowIndex)
                }
            }

            // Case 3: kJ-only fallback
            if (hasKjUnit && fallbackKj == null) {
                val kjMatch = Regex("""([0-9oOlI]+(?:[.,][0-9oOlI]+)?)\s*(?:kj|كيلو\s*جول)""", RegexOption.IGNORE_CASE).find(norm)
                if (kjMatch != null) {
                    val parsed = parseOcrNumberToken(kjMatch.groupValues[1])
                    if (parsed.value != null && parsed.value > 0) {
                        fallbackKj = (parsed.value / 4.184).roundToInt() to row
                    }
                }
            }
        }

        fallbackKj?.let { (kcal, row) ->
            return ParsedField(kcal, FieldConfidence.MEDIUM, row.text, row.rowIndex, FieldNote.CONVERTED_KJ)
        }
        return ParsedField.missing()
    }

    private fun parseNutrientField(rows: List<ReconstructedRow>, spec: FieldSpec): ParsedField<Double> {
        val unitPat = "g|gm|gr|grams?|mg|mcg|µg|ug|جم|جرام|غرام|مجم|ملغ|ميكروجرام"

        for (row in rows) {
            val norm = normalizeDigitsAndSeparators(row.text)
            if (spec.exclude?.containsMatchIn(norm) == true) continue
            val m = spec.include.find(norm) ?: continue

            val v = tryExtractAroundMatch(norm, m, unitPat, false) ?: continue
            val (factor, valid) = isMicroUnitCompatible(v.unit, spec.unitTarget)
            if (!valid) continue

            val converted = v.value * factor
            val finalValue = if (spec.unitTarget == "g") round1(converted) else round2(converted)
            return ParsedField(finalValue, confidenceForMatch(v.unit.isNotEmpty(), v.repaired), row.text, row.rowIndex)
        }
        return ParsedField.missing()
    }

    fun parseNutritionLabel(ocrResult: OcrRecognitionResult): ParsedNutritionLabel {
        val rows = OcrLineReconstructor.reconstructOcrRows(ocrResult)

        val serving = parseServing(rows)
        val calories = parseCalories(rows)

        val proteinGrams = parseNutrientField(rows, FieldSpec(
            include = Regex("""(?:^|\s)(?:protein|بروتين|البروتين)(?:\s|:|$)""", RegexOption.IGNORE_CASE),
            unitTarget = "g",
        ))
        val carbsGrams = parseNutrientField(rows, FieldSpec(
            include = Regex("""(?:total\s+carbohydrates?|carbohydrates?|carbs?|كربوهيدرات|الكربوهيدرات|نشويات|النشويات)""", RegexOption.IGNORE_CASE),
            exclude = Regex("""(?:fiber|fibre|ألياف|الياف|sugar|سكر|السكريات)""", RegexOption.IGNORE_CASE),
            unitTarget = "g",
        ))
        val fatGrams = parseNutrientField(rows, FieldSpec(
            include = Regex("""(?:total\s+fat|الدهون\s+الكلية|دهون\s+كلية|(?<!saturated\s)(?<!trans\s)(?<!mono\s)(?<!poly\s)\bfat\b|الدهون|دهون)""", RegexOption.IGNORE_CASE),
            exclude = Regex("""(?:saturated|trans|mono|poly|مشبعة|متحولة|أحادية|متعددة)""", RegexOption.IGNORE_CASE),
            unitTarget = "g",
        ))
        val fiberGrams = parseNutrientField(rows, FieldSpec(
            include = Regex("""(?:dietary\s+fiber|dietary\s+fibre|\bfiber\b|\bfibre\b|ألياف\s+غذائية|الألياف|ألياف|الياف)""", RegexOption.IGNORE_CASE),
            unitTarget = "g",
        ))
        val sugarGrams = parseNutrientField(rows, FieldSpec(
            include = Regex("""(?:total\s+sugars?|\bsugars?\b|السكريات|سكر\s+كلي|سكر)""", RegexOption.IGNORE_CASE),
            exclude = Regex("""(?:added\s+sugar|مضاف)""", RegexOption.IGNORE_CASE),
            unitTarget = "g",
        ))

        var sodiumMg = parseNutrientField(rows, FieldSpec(
            include = Regex("""(?:\bsodium\b|الصوديوم|صوديوم)""", RegexOption.IGNORE_CASE),
            unitTarget = "mg",
        ))

        val noticesSet = linkedSetOf<FieldNote>()

        // Salt (g) -> Sodium (mg) fallback ONLY when sodium itself is missing
        if (sodiumMg.value == null) {
            val saltG = parseNutrientField(rows, FieldSpec(
                include = Regex("""(?:\bsalt\b|الملح|ملح)""", RegexOption.IGNORE_CASE),
                unitTarget = "g",
            ))
            if (saltG.value != null) {
                sodiumMg = ParsedField(
                    value = (saltG.value * 393.4).roundToInt().toDouble(),
                    confidence = FieldConfidence.MEDIUM,
                    sourceLine = saltG.sourceLine,
                    sourceRowIndex = saltG.sourceRowIndex,
                    noteKey = FieldNote.CONVERTED_SALT,
                )
                noticesSet += FieldNote.CONVERTED_SALT
            }
        }

        val potassiumMg = parseNutrientField(rows, FieldSpec(include = Regex("""(?:\bpotassium\b|البوتاسيوم|بوتاسيوم)""", RegexOption.IGNORE_CASE), unitTarget = "mg"))
        val vitaminAMcg = parseNutrientField(rows, FieldSpec(include = Regex("""(?:vitamin\s*a|فيتامين\s*[أاa])""", RegexOption.IGNORE_CASE), unitTarget = "mcg"))
        val vitaminCMg = parseNutrientField(rows, FieldSpec(include = Regex("""(?:vitamin\s*c|فيتامين\s*[جc])""", RegexOption.IGNORE_CASE), unitTarget = "mg"))
        val calciumMg = parseNutrientField(rows, FieldSpec(include = Regex("""(?:\bcalcium\b|الكالسيوم|كالسيوم)""", RegexOption.IGNORE_CASE), unitTarget = "mg"))
        val ironMg = parseNutrientField(rows, FieldSpec(include = Regex("""(?:\biron\b|الحديد|حديد)""", RegexOption.IGNORE_CASE), unitTarget = "mg"))

        if (calories.noteKey == FieldNote.CONVERTED_KJ) noticesSet += FieldNote.CONVERTED_KJ
        if (serving.servingSize.noteKey == FieldNote.PER_SERVING_AMBIGUOUS) noticesSet += FieldNote.PER_SERVING_AMBIGUOUS

        // Macro calorie sanity check (4P + 4C + 9F)
        val pVal = proteinGrams.value
        val cVal = carbsGrams.value
        val fVal = fatGrams.value
        val macroCalories = if (pVal != null && cVal != null && fVal != null) (pVal * 4 + cVal * 4 + fVal * 9).roundToInt() else null
        val labelCalories = calories.value
        val delta = if (macroCalories != null && labelCalories != null) abs(macroCalories - labelCalories) else null
        val percentDiff = if (delta != null && labelCalories != null && labelCalories > 0) ((delta.toDouble() / labelCalories) * 100).roundToInt() else null
        val hasMismatch = delta != null && percentDiff != null && delta >= 25 && percentDiff >= 15
        if (hasMismatch) noticesSet += FieldNote.MACRO_MISMATCH

        val allFields: List<ParsedField<*>> = listOf(
            serving.servingSize, serving.servingUnit, calories, proteinGrams, carbsGrams, fatGrams,
            fiberGrams, sugarGrams, sodiumMg, potassiumMg, vitaminAMcg, vitaminCMg, calciumMg, ironMg,
        )

        val matchedRowSet = sortedSetOf<Int>()
        var extractedFieldCount = 0
        for (field in allFields) {
            if (field.value != null) {
                extractedFieldCount += 1
                field.sourceRowIndex?.let { matchedRowSet += it }
            }
        }

        val micronutrientsValue = Micronutrients(
            fiberGrams = fiberGrams.value, sugarGrams = sugarGrams.value, sodiumMg = sodiumMg.value,
            potassiumMg = potassiumMg.value, vitaminAMcg = vitaminAMcg.value, vitaminCMg = vitaminCMg.value,
            calciumMg = calciumMg.value, ironMg = ironMg.value,
        )

        return ParsedNutritionLabel(
            servingBasis = serving.basis,
            servingSize = serving.servingSize,
            servingUnit = serving.servingUnit,
            calories = calories,
            proteinGrams = proteinGrams,
            carbsGrams = carbsGrams,
            fatGrams = fatGrams,
            micronutrients = ParsedMicronutrientFields(fiberGrams, sugarGrams, sodiumMg, potassiumMg, vitaminAMcg, vitaminCMg, calciumMg, ironMg),
            micronutrientsValue = micronutrientsValue,
            rows = rows,
            matchedRowIndices = matchedRowSet.toList(),
            calorieSanity = CalorieSanity(macroCalories, labelCalories, delta, percentDiff, hasMismatch),
            notices = noticesSet.toList(),
            extractedFieldCount = extractedFieldCount,
        )
    }

    private fun scaleField(field: ParsedField<Double>, factor: Double, decimals: Int = 1): ParsedField<Double> {
        if (field.value == null) return field
        val mult = 10.0.pow(decimals)
        return field.copy(value = Math.round(field.value * factor * mult) / mult)
    }

    /** Normalizes a parsed label to per-100 جم/مل when the source label was reported per serving. */
    fun normalizeParsedLabelToPer100(parsed: ParsedNutritionLabel): ParsedNutritionLabel {
        val srv = parsed.servingSize.value
        if (srv == null || srv <= 0 || srv == 100.0) return parsed
        val factor = 100.0 / srv

        val micros = parsed.micronutrients
        val fiber = scaleField(micros.fiberGrams, factor, 1)
        val sugar = scaleField(micros.sugarGrams, factor, 1)
        val sodium = scaleField(micros.sodiumMg, factor, 0)
        val potassium = scaleField(micros.potassiumMg, factor, 0)
        val vitA = scaleField(micros.vitaminAMcg, factor, 1)
        val vitC = scaleField(micros.vitaminCMg, factor, 1)
        val calcium = scaleField(micros.calciumMg, factor, 1)
        val iron = scaleField(micros.ironMg, factor, 2)

        val scaledCalories = parsed.calories.value?.let { (it * factor).roundToInt() }

        return parsed.copy(
            servingBasis = ServingBasis.PER_100,
            servingSize = parsed.servingSize.copy(value = 100.0),
            calories = parsed.calories.copy(value = scaledCalories),
            proteinGrams = scaleField(parsed.proteinGrams, factor, 1),
            carbsGrams = scaleField(parsed.carbsGrams, factor, 1),
            fatGrams = scaleField(parsed.fatGrams, factor, 1),
            micronutrients = ParsedMicronutrientFields(fiber, sugar, sodium, potassium, vitA, vitC, calcium, iron),
            micronutrientsValue = Micronutrients(
                fiberGrams = fiber.value, sugarGrams = sugar.value, sodiumMg = sodium.value, potassiumMg = potassium.value,
                vitaminAMcg = vitA.value, vitaminCMg = vitC.value, calciumMg = calcium.value, ironMg = iron.value,
            ),
        )
    }
}
