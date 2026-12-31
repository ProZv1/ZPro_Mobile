package com.zpro.mobile.ocr

import com.zpro.mobile.data.model.Micronutrients
import com.zpro.mobile.util.MetricNutritionUnit

data class OcrFrame(val left: Int, val top: Int, val width: Int, val height: Int)

data class OcrRawElement(val text: String, val frame: OcrFrame? = null)

data class OcrRawLine(
    val text: String,
    val frame: OcrFrame? = null,
    val elements: List<OcrRawElement>? = null,
)

data class OcrRawBlock(val text: String, val frame: OcrFrame? = null, val lines: List<OcrRawLine>)

enum class OcrSource { MLKIT, VISION_API, MANUAL_PASTE }

enum class OcrScript { LATIN, ARABIC, MIXED }

data class OcrRecognitionResult(
    /** Full raw text emitted by ML Kit or pasted by the user. */
    val rawText: String,
    /** Structured blocks when returned by an on-device OCR engine. */
    val blocks: List<OcrRawBlock>,
    /** Indicates which recognition source produced this result. */
    val source: OcrSource,
    /** Detected or requested script hint. */
    val script: OcrScript? = null,
    /** Optional processing duration in ms for diagnostics. */
    val durationMs: Long? = null,
)

data class ReconstructedRow(
    val rowIndex: Int,
    /** Combined logical row text, joined left-to-right (preserving RTL Arabic segments). */
    val text: String,
    /** Individual ordered tokens/segments that formed this row. */
    val segments: List<String>,
    /** Approximate vertical center (px) when bounding boxes are available. */
    val centerY: Int? = null,
    /** Approximate row height (px) when bounding boxes are available. */
    val height: Int? = null,
    /** True when the row contains Arabic characters. */
    val hasArabic: Boolean,
)

enum class FieldConfidence { HIGH, MEDIUM, LOW, MISSING }

enum class FieldNote { CONVERTED_KJ, CONVERTED_SALT, PER_SERVING_AMBIGUOUS, MACRO_MISMATCH }

data class ParsedField<T>(
    val value: T? = null,
    val confidence: FieldConfidence,
    /** Raw reconstructed line that matched this field. */
    val sourceLine: String? = null,
    /** Row index inside the reconstructed rows, for highlighting in the Raw OCR viewer. */
    val sourceRowIndex: Int? = null,
    /** Optional conversion/ambiguity note (e.g., kJ→kcal, Salt→Sodium, per serving). */
    val noteKey: FieldNote? = null,
) {
    companion object {
        fun <T> missing(): ParsedField<T> = ParsedField(value = null, confidence = FieldConfidence.MISSING)
    }
}

enum class ServingBasis { PER_100, PER_SERVING, UNKNOWN }

data class ParsedMicronutrientFields(
    val fiberGrams: ParsedField<Double>,
    val sugarGrams: ParsedField<Double>,
    val sodiumMg: ParsedField<Double>,
    val potassiumMg: ParsedField<Double>,
    val vitaminAMcg: ParsedField<Double>,
    val vitaminCMg: ParsedField<Double>,
    val calciumMg: ParsedField<Double>,
    val ironMg: ParsedField<Double>,
)

data class CalorieSanity(
    val macroCalories: Int?,
    val labelCalories: Int?,
    val delta: Int?,
    val percentDiff: Int?,
    val hasMismatch: Boolean,
)

data class ParsedNutritionLabel(
    val servingBasis: ServingBasis,
    val servingSize: ParsedField<Double>,
    val servingUnit: ParsedField<MetricNutritionUnit>,
    val calories: ParsedField<Int>,
    val proteinGrams: ParsedField<Double>,
    val carbsGrams: ParsedField<Double>,
    val fatGrams: ParsedField<Double>,
    val micronutrients: ParsedMicronutrientFields,
    /** Convenience object containing only the parsed non-null micronutrient values. */
    val micronutrientsValue: Micronutrients,
    /** Reconstructed logical table rows produced from OCR output. */
    val rows: List<ReconstructedRow>,
    /** Row indices that matched at least one nutrition field. */
    val matchedRowIndices: List<Int>,
    /** Sanity check: 4P + 4C + 9F compared against extracted calories. */
    val calorieSanity: CalorieSanity,
    /** Notices emitted during parsing (e.g. Salt→Sodium or kJ→kcal conversion). */
    val notices: List<FieldNote>,
    /** Count of core + micronutrient fields successfully extracted. */
    val extractedFieldCount: Int,
)

data class PreprocessedImageResult(
    val uri: String,
    val width: Int,
    val height: Int,
    val base64: String? = null,
    /** True when this URI is a newly created temp file that should be disposed later. */
    val isTempFile: Boolean,
    val notes: List<String>,
)
