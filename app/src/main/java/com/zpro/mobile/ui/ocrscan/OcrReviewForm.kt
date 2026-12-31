package com.zpro.mobile.ui.ocrscan

import com.zpro.mobile.data.model.Micronutrients
import com.zpro.mobile.data.model.TrackedFoodItem
import com.zpro.mobile.ocr.FieldConfidence
import com.zpro.mobile.ocr.ParsedNutritionLabel
import com.zpro.mobile.util.MetricNutritionUnit
import kotlin.math.abs
import kotlin.math.roundToInt

/** Editable fields on the review screen. The first four are required before saving. */
enum class NutrientKey { CALORIES, PROTEIN, CARBS, FAT, FIBER, SUGAR, SODIUM, POTASSIUM, VITAMIN_A, VITAMIN_C, CALCIUM, IRON }

val CORE_KEYS = listOf(NutrientKey.CALORIES, NutrientKey.PROTEIN, NutrientKey.CARBS, NutrientKey.FAT)

enum class FormError { MISSING_REQUIRED, INVALID_NUMBER, INVALID_SERVING, MISSING_NAME }

/**
 * What the user is editing: text exactly as typed, plus the parser's confidence per field.
 * Pure Kotlin (no Android types) so the save and conversion rules can be tested on the JVM.
 */
data class OcrReviewForm(
    val name: String = "",
    val brand: String = "",
    val servingSize: String,
    val unit: MetricNutritionUnit,
    val servingConfidence: FieldConfidence,
    val values: Map<NutrientKey, String>,
    val confidence: Map<NutrientKey, FieldConfidence>,
) {
    fun value(key: NutrientKey): String = values[key].orEmpty()

    private fun number(key: NutrientKey): Double? = parseDecimal(value(key))

    val canConvertToPer100: Boolean
        get() = parseDecimal(servingSize)?.let { it > 0 && it != 100.0 } == true

    /** Rescales what is currently in the fields (including the user's edits) to per 100 g/ml. */
    fun convertedToPer100(): OcrReviewForm {
        val serving = parseDecimal(servingSize)?.takeIf { it > 0 } ?: return this
        val factor = 100.0 / serving
        return copy(
            servingSize = "100",
            values = values.mapValues { (key, text) ->
                val n = parseDecimal(text) ?: return@mapValues text
                val scaled = n * factor
                if (key == NutrientKey.CALORIES) scaled.roundToInt().toString() else formatNumber(scaled)
            },
        )
    }

    /** Same thresholds as the parser's 4P + 4C + 9F check, but on the current field values. */
    val hasMacroMismatch: Boolean
        get() {
            val calories = number(NutrientKey.CALORIES) ?: return false
            val protein = number(NutrientKey.PROTEIN) ?: return false
            val carbs = number(NutrientKey.CARBS) ?: return false
            val fat = number(NutrientKey.FAT) ?: return false
            val delta = abs(protein * 4 + carbs * 4 + fat * 9 - calories)
            return calories > 0 && delta >= 25 && delta / calories >= 0.15
        }

    fun validate(): FormError? = when {
        name.isBlank() -> FormError.MISSING_NAME
        parseDecimal(servingSize)?.let { it > 0 } != true -> FormError.INVALID_SERVING
        CORE_KEYS.any { value(it).isBlank() } -> FormError.MISSING_REQUIRED
        NutrientKey.entries.any { value(it).isNotBlank() && number(it) == null } -> FormError.INVALID_NUMBER
        else -> null
    }

    /** Call only after [validate] returned null. */
    fun toFood(createdAt: String): TrackedFoodItem {
        val micros = Micronutrients(
            fiberGrams = number(NutrientKey.FIBER),
            sugarGrams = number(NutrientKey.SUGAR),
            sodiumMg = number(NutrientKey.SODIUM),
            potassiumMg = number(NutrientKey.POTASSIUM),
            vitaminAMcg = number(NutrientKey.VITAMIN_A),
            vitaminCMg = number(NutrientKey.VITAMIN_C),
            calciumMg = number(NutrientKey.CALCIUM),
            ironMg = number(NutrientKey.IRON),
        )
        return TrackedFoodItem(
            name = name.trim(),
            brand = brand.trim().ifEmpty { null },
            servingSize = requireNotNull(parseDecimal(servingSize)),
            servingUnit = unit.wireValue,
            calories = requireNotNull(number(NutrientKey.CALORIES)),
            proteinGrams = requireNotNull(number(NutrientKey.PROTEIN)),
            carbsGrams = requireNotNull(number(NutrientKey.CARBS)),
            fatGrams = requireNotNull(number(NutrientKey.FAT)),
            micronutrients = micros.takeUnless { it.isEmpty() },
            isUserCreated = true,
            createdAt = createdAt,
        )
    }

    companion object {
        fun from(label: ParsedNutritionLabel): OcrReviewForm {
            val m = label.micronutrients
            val fields = mapOf(
                NutrientKey.CALORIES to (label.calories.value?.toDouble() to label.calories.confidence),
                NutrientKey.PROTEIN to (label.proteinGrams.value to label.proteinGrams.confidence),
                NutrientKey.CARBS to (label.carbsGrams.value to label.carbsGrams.confidence),
                NutrientKey.FAT to (label.fatGrams.value to label.fatGrams.confidence),
                NutrientKey.FIBER to (m.fiberGrams.value to m.fiberGrams.confidence),
                NutrientKey.SUGAR to (m.sugarGrams.value to m.sugarGrams.confidence),
                NutrientKey.SODIUM to (m.sodiumMg.value to m.sodiumMg.confidence),
                NutrientKey.POTASSIUM to (m.potassiumMg.value to m.potassiumMg.confidence),
                NutrientKey.VITAMIN_A to (m.vitaminAMcg.value to m.vitaminAMcg.confidence),
                NutrientKey.VITAMIN_C to (m.vitaminCMg.value to m.vitaminCMg.confidence),
                NutrientKey.CALCIUM to (m.calciumMg.value to m.calciumMg.confidence),
                NutrientKey.IRON to (m.ironMg.value to m.ironMg.confidence),
            )
            return OcrReviewForm(
                // As in the original, an undetected serving size starts at 100 (chip shows Missing).
                servingSize = formatNumber(label.servingSize.value ?: 100.0),
                unit = label.servingUnit.value ?: MetricNutritionUnit.GRAMS,
                servingConfidence = label.servingSize.confidence,
                values = fields.mapValues { (_, f) -> f.first?.let(::formatNumber).orEmpty() },
                confidence = fields.mapValues { (_, f) -> f.second },
            )
        }
    }
}

/** Accepts Western, Arabic-Indic and Persian digits, with '.', ',' or '٫' as the decimal mark. */
fun parseDecimal(text: String): Double? {
    val normalized = text.trim().map { c ->
        when (c) {
            in '٠'..'٩' -> '0' + (c - '٠')
            in '۰'..'۹' -> '0' + (c - '۰')
            '٫', ',' -> '.'
            else -> c
        }
    }.joinToString("")
    if (!Regex("""\d+(\.\d*)?|\.\d+""").matches(normalized)) return null
    return normalized.toDoubleOrNull()?.takeIf { it.isFinite() }
}

fun formatNumber(n: Double): String {
    val rounded = Math.round(n * 100) / 100.0
    return if (rounded == Math.floor(rounded)) rounded.toLong().toString() else rounded.toString()
}
