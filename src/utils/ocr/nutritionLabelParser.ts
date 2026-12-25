import type { Micronutrients } from '../../types/models';
import { normalizeMetricUnit, type MetricNutritionUnit } from '../nutritionUtils';
import { reconstructOcrRows } from './ocrLineReconstructor';
import type {
  FieldConfidence,
  OcrRecognitionResult,
  ParsedField,
  ParsedNutritionLabel,
  ReconstructedRow,
  ServingBasis,
} from './types';

const ARABIC_DIGIT_MAP: Record<string, string> = {
  '٠': '0',
  '١': '1',
  '٢': '2',
  '٣': '3',
  '٤': '4',
  '٥': '5',
  '٦': '6',
  '٧': '7',
  '٨': '8',
  '٩': '9',
  '۰': '0',
  '۱': '1',
  '۲': '2',
  '۳': '3',
  '۴': '4',
  '۵': '5',
  '۶': '6',
  '۷': '7',
  '۸': '8',
  '۹': '9',
};

function missingField<T>(): ParsedField<T> {
  return { value: null, confidence: 'missing' };
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Normalizes Arabic-Indic digits, Arabic decimal separators, and comma decimals
 * for reliable numeric extraction.
 */
function normalizeDigitsAndSeparators(raw: string): string {
  let out = raw.replace(/[٠-٩۰-۹]/g, (ch) => ARABIC_DIGIT_MAP[ch] ?? ch);
  // Arabic decimal separator (٫) -> dot
  out = out.replace(/٫/g, '.');
  return out;
}

/**
 * Cleans OCR numeric confusables (`O`/`o` -> `0`, `l`/`I` -> `1`) strictly inside
 * a candidate numeric token so text labels stay untouched.
 */
function parseOcrNumberToken(token: string): { value: number | null; repaired: boolean } {
  const normalized = normalizeDigitsAndSeparators(token).trim();
  if (!normalized) return { value: null, repaired: false };

  let repaired = false;
  let cleaned = normalized;

  if (/[oOlI]/.test(cleaned)) {
    cleaned = cleaned.replace(/[oO]/g, '0').replace(/[lI]/g, '1');
    repaired = true;
  }

  // Convert European decimal comma (e.g. 1,5 -> 1.5), strip thousands commas (1,250 -> 1250)
  if (/^\d{1,3}(?:,\d{3})+(?:\.\d+)?$/.test(cleaned)) {
    cleaned = cleaned.replace(/,/g, '');
  } else if (cleaned.includes(',') && !cleaned.includes('.')) {
    cleaned = cleaned.replace(/,/g, '.');
  } else {
    cleaned = cleaned.replace(/,/g, '');
  }

  const num = Number(cleaned);
  if (!Number.isFinite(num) || num < 0) return { value: null, repaired };
  return { value: num, repaired };
}

/**
 * Strips `%DV` / `%` percentage tokens from a line segment so percentage columns
 * never overwrite gram/mg/kcal values.
 */
function stripPercentTokens(text: string): string {
  return text
    .replace(/\b[\d٠-٩oOlI.,]+\s*%/g, ' ')
    .replace(/%\s*[\d٠-٩oOlI.,]+/g, ' ')
    .replace(/\b(?:daily\s+value|%\s*dv|dv|القيمة\s+اليومية)\b/gi, ' ');
}

function normalizeUnitFromToken(unitToken?: string): MetricNutritionUnit {
  if (!unitToken) return 'جم';
  const u = unitToken.toLowerCase().trim();
  if (/(?:ml|ملل|مل|ملي|مليلتر)/.test(u)) return 'مل';
  return normalizeMetricUnit(u);
}

interface NumberMatch {
  value: number;
  unit: string;
  repaired: boolean;
}

/**
 * Extracts the first non-percentage numeric value (optionally with unit) from
 * the text after a matched keyword.
 */
function extractValueWithUnit(
  segment: string,
  allowedUnitPattern: string,
  requireUnit = false
): NumberMatch | null {
  const cleaned = stripPercentTokens(normalizeDigitsAndSeparators(segment));
  const numPart = `([0-9oOlI]+(?:[.,][0-9oOlI]+)?)`;
  const unitRe = new RegExp(`${numPart}\\s*(${allowedUnitPattern})?\\b`, 'i');

  // If unit is present somewhere, prefer the token WITH a matching unit first
  if (allowedUnitPattern) {
    const withUnitRe = new RegExp(
      `([0-9oOlI]+(?:[.,][0-9oOlI]+)?)\\s*(${allowedUnitPattern})(?=$|\\s|[)/,;:])`,
      'i'
    );
    const mUnit = withUnitRe.exec(cleaned);
    if (mUnit) {
      const parsed = parseOcrNumberToken(mUnit[1]);
      if (parsed.value !== null) {
        return {
          value: parsed.value,
          unit: (mUnit[2] ?? '').toLowerCase(),
          repaired: parsed.repaired,
        };
      }
    }
  }

  if (requireUnit) return null;

  const fallback = unitRe.exec(cleaned);
  if (!fallback) return null;
  const parsed = parseOcrNumberToken(fallback[1]);
  if (parsed.value === null) return null;
  return {
    value: parsed.value,
    unit: (fallback[2] ?? '').toLowerCase(),
    repaired: parsed.repaired,
  };
}

function getSliceAfterMatch(line: string, match: RegExpExecArray): string {
  const endIdx = match.index + match[0].length;
  return line.slice(endIdx).trim();
}

function getSliceBeforeMatch(line: string, match: RegExpExecArray): string {
  return line.slice(0, match.index).trim();
}

function tryExtractAroundMatch(
  line: string,
  match: RegExpExecArray,
  allowedUnitPattern: string,
  requireUnit = false
): NumberMatch | null {
  // Prefer text after keyword (standard LTR table row: "Protein 24 g")
  const after = getSliceAfterMatch(line, match);
  const fromAfter = extractValueWithUnit(after, allowedUnitPattern, requireUnit);
  if (fromAfter) return fromAfter;

  // Fallback to text before keyword (handles RTL-reordered rows like "24 جم بروتين")
  const before = getSliceBeforeMatch(line, match);
  if (before) {
    const fromBefore = extractValueWithUnit(before, allowedUnitPattern, requireUnit);
    if (fromBefore) return fromBefore;
  }
  return null;
}

function confidenceForMatch(
  hasUnit: boolean,
  repaired: boolean,
  converted = false
): FieldConfidence {
  if (converted || repaired) return 'medium';
  return hasUnit ? 'high' : 'medium';
}

function isMicroUnitCompatible(
  rawUnit: string,
  target: 'g' | 'mg' | 'mcg'
): { factor: number; valid: boolean } {
  const u = rawUnit.toLowerCase().trim();
  if (!u) return { factor: 1, valid: true };

  if (target === 'g') {
    if (/^(?:g|gm|gr|grams?|جم|جرام|غرام)$/.test(u)) return { factor: 1, valid: true };
    if (/^(?:mg|مجم|ملغ)$/.test(u)) return { factor: 0.001, valid: true };
    return { factor: 1, valid: false };
  }
  if (target === 'mg') {
    if (/^(?:mg|مجم|ملغ)$/.test(u)) return { factor: 1, valid: true };
    if (/^(?:g|gm|gr|grams?|جم|جرام|غرام)$/.test(u)) return { factor: 1000, valid: true };
    if (/^(?:mcg|µg|ug|ميكروجرام)$/.test(u)) return { factor: 0.001, valid: true };
    return { factor: 1, valid: false };
  }
  // mcg
  if (/^(?:mcg|µg|ug|ميكروجرام)$/.test(u)) return { factor: 1, valid: true };
  if (/^(?:mg|مجم|ملغ)$/.test(u)) return { factor: 1000, valid: true };
  return { factor: 1, valid: false };
}

/**
 * Parses serving size + strict metric unit (`جم` | `مل`) and flags
 * `per_100` vs `per_serving` ambiguity.
 */
function parseServing(rows: ReconstructedRow[]): {
  basis: ServingBasis;
  servingSize: ParsedField<number>;
  servingUnit: ParsedField<MetricNutritionUnit>;
} {
  const per100Re =
    /(?:per|لكل|في|لـ)\s*([1lI][0oO][0oO])\s*(g|gm|gr|grams?|ml|جم|جرام|غرام|ملل|مل|ملي|مليلتر)?/i;
  const servingRe =
    /(?:serving\s*size|حجم\s+الحصة|مقدار\s+الحصة|الحصة)/i;
  const unitPat = 'g|gm|gr|grams?|ml|جم|جرام|غرام|ملل|مل|ملي|مليلتر';

  for (const row of rows) {
    const normalizedLine = normalizeDigitsAndSeparators(row.text);
    const m100 = per100Re.exec(normalizedLine);
    if (m100) {
      const unit = normalizeUnitFromToken(m100[2]);
      return {
        basis: 'per_100',
        servingSize: {
          value: 100,
          confidence: m100[2] ? 'high' : 'medium',
          sourceLine: row.text,
          sourceRowIndex: row.rowIndex,
        },
        servingUnit: {
          value: unit,
          confidence: m100[2] ? 'high' : 'medium',
          sourceLine: row.text,
          sourceRowIndex: row.rowIndex,
        },
      };
    }
  }

  for (const row of rows) {
    const normalizedLine = normalizeDigitsAndSeparators(row.text);
    const ms = servingRe.exec(normalizedLine);
    if (ms) {
      // Check inside parentheses first (e.g. "Serving size: 1 cup (240 ml)")
      const parenMatch = /\(([^)]+)\)/.exec(normalizedLine);
      const targetSlice = parenMatch ? parenMatch[1] : normalizedLine;
      const valMatch = parenMatch
        ? extractValueWithUnit(targetSlice, unitPat, false)
        : tryExtractAroundMatch(normalizedLine, ms, unitPat, false);
      if (valMatch && valMatch.value > 0) {
        const unit = normalizeUnitFromToken(valMatch.unit);
        return {
          basis: 'per_serving',
          servingSize: {
            value: round1(valMatch.value),
            confidence: valMatch.unit ? 'high' : 'medium',
            sourceLine: row.text,
            sourceRowIndex: row.rowIndex,
            noteKey: 'perServingAmbiguous',
          },
          servingUnit: {
            value: unit,
            confidence: valMatch.unit ? 'high' : 'low',
            sourceLine: row.text,
            sourceRowIndex: row.rowIndex,
          },
        };
      }
    }
  }

  return {
    basis: 'unknown',
    servingSize: missingField<number>(),
    servingUnit: missingField<MetricNutritionUnit>(),
  };
}

/**
 * Extracts calories, never double-counting dual `kJ / kcal` lines like
 * `"1464 kJ / 350 kcal"`. Converts `kJ -> kcal` (`÷ 4.184`) ONLY when `kcal`
 * is completely absent across all rows.
 */
function parseCalories(rows: ReconstructedRow[]): ParsedField<number> {
  const energyRe =
    /(?:calories|energy|السعرات(?:\s+الحرارية)?|الطاقة|سعرة(?:\s+حرارية)?)/i;
  let fallbackKj: { kcal: number; row: ReconstructedRow } | null = null;

  for (const row of rows) {
    const norm = normalizeDigitsAndSeparators(row.text);
    const m = energyRe.exec(norm);
    const hasKcalUnit = /\b(?:kcal|cal)\b|سعرة|سعرات/i.test(norm);
    const hasKjUnit = /\bkj\b|كيلو\s*جول/i.test(norm);

    if (!m && !hasKcalUnit && !hasKjUnit) continue;

    // Case 1: explicit kcal present anywhere on the line (handles "1464 kJ / 350 kcal")
    const kcalMatch =
      /([0-9oOlI]+(?:[.,][0-9oOlI]+)?)\s*(?:kcal|cal|سعرة|سعرات)/i.exec(norm);
    if (kcalMatch) {
      const parsed = parseOcrNumberToken(kcalMatch[1]);
      if (parsed.value !== null && parsed.value >= 0 && parsed.value <= 2000) {
        return {
          value: Math.round(parsed.value),
          confidence: parsed.repaired ? 'medium' : 'high',
          sourceLine: row.text,
          sourceRowIndex: row.rowIndex,
        };
      }
    }

    // Case 2: "Calories 250" with no unit (and NOT explicitly kJ)
    if (m && !hasKjUnit) {
      const val = tryExtractAroundMatch(norm, m, 'kcal|cal|سعرة|سعرات', false);
      if (val && val.value <= 2000) {
        return {
          value: Math.round(val.value),
          confidence: confidenceForMatch(Boolean(val.unit), val.repaired),
          sourceLine: row.text,
          sourceRowIndex: row.rowIndex,
        };
      }
    }

    // Case 3: kJ-only fallback
    if (hasKjUnit && !fallbackKj) {
      const kjMatch =
        /([0-9oOlI]+(?:[.,][0-9oOlI]+)?)\s*(?:kj|كيلو\s*جول)/i.exec(norm);
      if (kjMatch) {
        const parsed = parseOcrNumberToken(kjMatch[1]);
        if (parsed.value !== null && parsed.value > 0) {
          fallbackKj = {
            kcal: Math.round(parsed.value / 4.184),
            row,
          };
        }
      }
    }
  }

  if (fallbackKj) {
    return {
      value: fallbackKj.kcal,
      confidence: 'medium',
      sourceLine: fallbackKj.row.text,
      sourceRowIndex: fallbackKj.row.rowIndex,
      noteKey: 'convertedKj',
    };
  }

  return missingField<number>();
}

interface FieldSpec {
  include: RegExp;
  exclude?: RegExp;
  unitTarget: 'g' | 'mg' | 'mcg';
}

function parseNutrientField(
  rows: ReconstructedRow[],
  spec: FieldSpec
): ParsedField<number> {
  const unitPat = 'g|gm|gr|grams?|mg|mcg|µg|ug|جم|جرام|غرام|مجم|ملغ|ميكروجرام';

  for (const row of rows) {
    const norm = normalizeDigitsAndSeparators(row.text);
    if (spec.exclude && spec.exclude.test(norm)) continue;
    const m = spec.include.exec(norm);
    if (!m) continue;

    const val = tryExtractAroundMatch(norm, m, unitPat, false);
    if (!val) continue;

    const compat = isMicroUnitCompatible(val.unit, spec.unitTarget);
    if (!compat.valid) continue;

    const convertedValue = val.value * compat.factor;
    const finalValue =
      spec.unitTarget === 'g' ? round1(convertedValue) : round2(convertedValue);

    return {
      value: finalValue,
      confidence: confidenceForMatch(Boolean(val.unit), val.repaired),
      sourceLine: row.text,
      sourceRowIndex: row.rowIndex,
    };
  }

  return missingField<number>();
}

/**
 * Full bilingual EN/AR nutrition label parser with OCR noise hardening,
 * `kJ->kcal` & `Salt->sodiumMg` fallbacks, `%DV` exclusion, exact 8
 * `Micronutrients`, per-field confidence, and `4P+4C+9F` sanity check.
 */
export function parseNutritionLabel(
  ocrResult: OcrRecognitionResult
): ParsedNutritionLabel {
  const rows = reconstructOcrRows(ocrResult);

  const serving = parseServing(rows);
  const calories = parseCalories(rows);

  const proteinGrams = parseNutrientField(rows, {
    include: /(?:^|\s)(?:protein|بروتين|البروتين)(?:\s|:|$)/i,
    unitTarget: 'g',
  });

  const carbsGrams = parseNutrientField(rows, {
    include:
      /(?:total\s+carbohydrates?|carbohydrates?|carbs?|كربوهيدرات|الكربوهيدرات|نشويات|النشويات)/i,
    exclude: /(?:fiber|fibre|ألياف|الياف|sugar|سكر|السكريات)/i,
    unitTarget: 'g',
  });

  const fatGrams = parseNutrientField(rows, {
    include: /(?:total\s+fat|الدهون\s+الكلية|دهون\s+كلية|(?<!saturated\s)(?<!trans\s)(?<!mono\s)(?<!poly\s)\bfat\b|الدهون|دهون)/i,
    exclude: /(?:saturated|trans|mono|poly|مشبعة|متحولة|أحادية|متعددة)/i,
    unitTarget: 'g',
  });

  const fiberGrams = parseNutrientField(rows, {
    include: /(?:dietary\s+fiber|dietary\s+fibre|\bfiber\b|\bfibre\b|ألياف\s+غذائية|الألياف|ألياف|الياف)/i,
    unitTarget: 'g',
  });

  const sugarGrams = parseNutrientField(rows, {
    include: /(?:total\s+sugars?|\bsugars?\b|السكريات|سكر\s+كلي|سكر)/i,
    exclude: /(?:added\s+sugar|مضاف)/i,
    unitTarget: 'g',
  });

  let sodiumMg = parseNutrientField(rows, {
    include: /(?:\bsodium\b|الصوديوم|صوديوم)/i,
    unitTarget: 'mg',
  });

  const noticesSet = new Set<
    'convertedKj' | 'convertedSalt' | 'perServingAmbiguous' | 'macroMismatch'
  >();

  // Salt (g) -> Sodium (mg) fallback ONLY when sodium itself is missing
  if (sodiumMg.value === null) {
    const saltG = parseNutrientField(rows, {
      include: /(?:\bsalt\b|الملح|ملح)/i,
      unitTarget: 'g',
    });
    if (saltG.value !== null) {
      sodiumMg = {
        value: Math.round(saltG.value * 393.4),
        confidence: 'medium',
        sourceLine: saltG.sourceLine,
        sourceRowIndex: saltG.sourceRowIndex,
        noteKey: 'convertedSalt',
      };
      noticesSet.add('convertedSalt');
    }
  }

  const potassiumMg = parseNutrientField(rows, {
    include: /(?:\bpotassium\b|البوتاسيوم|بوتاسيوم)/i,
    unitTarget: 'mg',
  });

  const vitaminAMcg = parseNutrientField(rows, {
    include: /(?:vitamin\s*a|فيتامين\s*[أاa])/i,
    unitTarget: 'mcg',
  });

  const vitaminCMg = parseNutrientField(rows, {
    include: /(?:vitamin\s*c|فيتامين\s*[جc])/i,
    unitTarget: 'mg',
  });

  const calciumMg = parseNutrientField(rows, {
    include: /(?:\bcalcium\b|الكالسيوم|كالسيوم)/i,
    unitTarget: 'mg',
  });

  const ironMg = parseNutrientField(rows, {
    include: /(?:\biron\b|الحديد|حديد)/i,
    unitTarget: 'mg',
  });

  if (calories.noteKey === 'convertedKj') noticesSet.add('convertedKj');
  if (serving.servingSize.noteKey === 'perServingAmbiguous') {
    noticesSet.add('perServingAmbiguous');
  }

  // Macro calorie sanity check (4P + 4C + 9F)
  const pVal = proteinGrams.value;
  const cVal = carbsGrams.value;
  const fVal = fatGrams.value;
  const macroCalories =
    pVal !== null && cVal !== null && fVal !== null
      ? Math.round(pVal * 4 + cVal * 4 + fVal * 9)
      : null;
  const labelCalories = calories.value;
  const delta =
    macroCalories !== null && labelCalories !== null
      ? Math.round(Math.abs(macroCalories - labelCalories))
      : null;
  const percentDiff =
    delta !== null && labelCalories !== null && labelCalories > 0
      ? Math.round((delta / labelCalories) * 100)
      : null;
  const hasMismatch =
    delta !== null && percentDiff !== null && delta >= 25 && percentDiff >= 15;
  if (hasMismatch) noticesSet.add('macroMismatch');

  const allFields: Array<ParsedField<unknown>> = [
    serving.servingSize,
    serving.servingUnit,
    calories,
    proteinGrams,
    carbsGrams,
    fatGrams,
    fiberGrams,
    sugarGrams,
    sodiumMg,
    potassiumMg,
    vitaminAMcg,
    vitaminCMg,
    calciumMg,
    ironMg,
  ];

  const matchedRowSet = new Set<number>();
  let extractedFieldCount = 0;
  for (const field of allFields) {
    if (field.value !== null) {
      extractedFieldCount += 1;
      if (typeof field.sourceRowIndex === 'number') {
        matchedRowSet.add(field.sourceRowIndex);
      }
    }
  }

  const micronutrientsValue: Micronutrients = {
    fiberGrams: fiberGrams.value,
    sugarGrams: sugarGrams.value,
    sodiumMg: sodiumMg.value,
    potassiumMg: potassiumMg.value,
    vitaminAMcg: vitaminAMcg.value,
    vitaminCMg: vitaminCMg.value,
    calciumMg: calciumMg.value,
    ironMg: ironMg.value,
  };

  return {
    servingBasis: serving.basis,
    servingSize: serving.servingSize,
    servingUnit: serving.servingUnit,
    calories,
    proteinGrams,
    carbsGrams,
    fatGrams,
    micronutrients: {
      fiberGrams,
      sugarGrams,
      sodiumMg,
      potassiumMg,
      vitaminAMcg,
      vitaminCMg,
      calciumMg,
      ironMg,
    },
    micronutrientsValue,
    rows,
    matchedRowIndices: Array.from(matchedRowSet).sort((a, b) => a - b),
    calorieSanity: {
      macroCalories,
      labelCalories,
      delta,
      percentDiff,
      hasMismatch,
    },
    notices: Array.from(noticesSet),
    extractedFieldCount,
  };
}

function scaleField(
  field: ParsedField<number>,
  factor: number,
  decimals = 1
): ParsedField<number> {
  if (field.value === null) return field;
  const mult = Math.pow(10, decimals);
  return {
    ...field,
    value: Math.round(field.value * factor * mult) / mult,
  };
}

/**
 * Normalizes a parsed nutrition label to per 100 جم or 100 مل when the source
 * label was reported per serving (e.g., Serving size 26 gm -> 100 جم).
 */
export function normalizeParsedLabelToPer100(
  parsed: ParsedNutritionLabel
): ParsedNutritionLabel {
  const srv = parsed.servingSize.value;
  if (!srv || srv <= 0 || srv === 100) return parsed;
  const factor = 100 / srv;

  const fiber = scaleField(parsed.micronutrients.fiberGrams, factor, 1);
  const sugar = scaleField(parsed.micronutrients.sugarGrams, factor, 1);
  const sodium = scaleField(parsed.micronutrients.sodiumMg, factor, 0);
  const potassium = scaleField(parsed.micronutrients.potassiumMg, factor, 0);
  const vitA = scaleField(parsed.micronutrients.vitaminAMcg, factor, 1);
  const vitC = scaleField(parsed.micronutrients.vitaminCMg, factor, 1);
  const calcium = scaleField(parsed.micronutrients.calciumMg, factor, 1);
  const iron = scaleField(parsed.micronutrients.ironMg, factor, 2);

  return {
    ...parsed,
    servingBasis: 'per_100',
    servingSize: { ...parsed.servingSize, value: 100 },
    calories: scaleField(parsed.calories, factor, 0),
    proteinGrams: scaleField(parsed.proteinGrams, factor, 1),
    carbsGrams: scaleField(parsed.carbsGrams, factor, 1),
    fatGrams: scaleField(parsed.fatGrams, factor, 1),
    micronutrients: {
      fiberGrams: fiber,
      sugarGrams: sugar,
      sodiumMg: sodium,
      potassiumMg: potassium,
      vitaminAMcg: vitA,
      vitaminCMg: vitC,
      calciumMg: calcium,
      ironMg: iron,
    },
    micronutrientsValue: {
      fiberGrams: fiber.value,
      sugarGrams: sugar.value,
      sodiumMg: sodium.value,
      potassiumMg: potassium.value,
      vitaminAMcg: vitA.value,
      vitaminCMg: vitC.value,
      calciumMg: calcium.value,
      ironMg: iron.value,
    },
  };
}
