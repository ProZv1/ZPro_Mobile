import type { Micronutrients } from '../../types/models';
import type { MetricNutritionUnit } from '../nutritionUtils';

export interface OcrFrame {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface OcrRawElement {
  text: string;
  frame?: OcrFrame;
}

export interface OcrRawLine {
  text: string;
  frame?: OcrFrame;
  elements?: OcrRawElement[];
}

export interface OcrRawBlock {
  text: string;
  frame?: OcrFrame;
  lines: OcrRawLine[];
}

export interface OcrRecognitionResult {
  /** Full raw text emitted by ML Kit or pasted by the user. */
  rawText: string;
  /** Structured blocks when returned by an on-device OCR engine. */
  blocks: OcrRawBlock[];
  /** Indicates which recognition source produced this result. */
  source: 'mlkit' | 'vision_api' | 'manual_paste';
  /** Detected or requested script hint. */
  script?: 'latin' | 'arabic' | 'mixed';
  /** Optional processing duration in ms for diagnostics. */
  durationMs?: number;
}

export interface ReconstructedRow {
  rowIndex: number;
  /** Combined logical row text, joined left-to-right (preserving RTL Arabic segments). */
  text: string;
  /** Individual ordered tokens/segments that formed this row. */
  segments: string[];
  /** Approximate vertical center (px) when bounding boxes are available. */
  centerY: number | null;
  /** Approximate row height (px) when bounding boxes are available. */
  height: number | null;
  /** True when the row contains Arabic characters. */
  hasArabic: boolean;
}

export type FieldConfidence = 'high' | 'medium' | 'low' | 'missing';

export interface ParsedField<T> {
  value: T | null;
  confidence: FieldConfidence;
  /** Raw reconstructed line that matched this field. */
  sourceLine?: string;
  /** Row index inside `ReconstructedRow[]` for highlighting in Raw OCR viewer. */
  sourceRowIndex?: number;
  /** Optional conversion/ambiguity note (e.g., kJ→kcal, Salt→Sodium, per serving). */
  noteKey?: 'convertedKj' | 'convertedSalt' | 'perServingAmbiguous' | 'macroMismatch';
}

export type ServingBasis = 'per_100' | 'per_serving' | 'unknown';

export interface ParsedNutritionLabel {
  servingBasis: ServingBasis;
  servingSize: ParsedField<number>;
  servingUnit: ParsedField<MetricNutritionUnit>;
  calories: ParsedField<number>;
  proteinGrams: ParsedField<number>;
  carbsGrams: ParsedField<number>;
  fatGrams: ParsedField<number>;
  micronutrients: {
    fiberGrams: ParsedField<number>;
    sugarGrams: ParsedField<number>;
    sodiumMg: ParsedField<number>;
    potassiumMg: ParsedField<number>;
    vitaminAMcg: ParsedField<number>;
    vitaminCMg: ParsedField<number>;
    calciumMg: ParsedField<number>;
    ironMg: ParsedField<number>;
  };
  /** Convenience object containing only parsed non-null micronutrient values. */
  micronutrientsValue: Micronutrients;
  /** Reconstructed logical table rows produced from OCR output. */
  rows: ReconstructedRow[];
  /** Row indices that matched at least one nutrition field. */
  matchedRowIndices: number[];
  /** Sanity check: 4P + 4C + 9F compared against extracted calories. */
  calorieSanity: {
    macroCalories: number | null;
    labelCalories: number | null;
    delta: number | null;
    percentDiff: number | null;
    hasMismatch: boolean;
  };
  /** Notices emitted during parsing (e.g. Salt→Sodium or kJ→kcal conversion). */
  notices: Array<'convertedKj' | 'convertedSalt' | 'perServingAmbiguous' | 'macroMismatch'>;
  /** Count of core + micronutrient fields successfully extracted. */
  extractedFieldCount: number;
}

export interface PreprocessedImageResult {
  uri: string;
  width: number;
  height: number;
  base64?: string;
  /** True when this URI is a newly created temp file that should be disposed later. */
  isTempFile: boolean;
  notes: string[];
}
