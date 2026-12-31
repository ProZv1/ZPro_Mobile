package com.zpro.mobile.ocr

import android.content.Context
import android.graphics.BitmapFactory
import android.net.Uri
import kotlin.coroutines.cancellation.CancellationException
import javax.inject.Inject
import javax.inject.Singleton

sealed interface LabelScanResult {
    data class Success(val label: ParsedNutritionLabel, val ocr: OcrRecognitionResult) : LabelScanResult
    data class Failure(val reason: String) : LabelScanResult
}

/**
 * Single entry point for "scan a food label" end to end: preprocess the photo, run on-device ML
 * Kit (after cloud vision OCR, if the user configured a key), reconstruct rows, and parse
 * the bilingual nutrition fields. The original scattered this sequence across whichever screen
 * component called each OCR module directly; collecting it here means the UI phase only needs one
 * suspend call and one result type, and it's the one place that encodes the cloud → ML Kit
 * order.
 */
@Singleton
class OcrPipeline @Inject constructor(
    private val visionOcrService: VisionOcrService,
) {
    suspend fun scanLabelFromCamera(
        context: Context,
        imageUri: Uri,
        centerCrop: Boolean = false,
        normalizeToPer100: Boolean = true,
    ): LabelScanResult {
        val preprocessed = LabelImagePreprocessor.preprocessLabelImage(
            context = context,
            sourceUri = imageUri,
            options = PreprocessOptions(centerCrop = centerCrop, includeBase64 = true),
        )

        try {
            // Same order as the original app: the bilingual cloud OCR goes first when the user has
            // configured a key (ML Kit's Latin recognizer cannot read Arabic). It returns null when
            // no key is set, and any failure falls through to on-device ML Kit.
            val cloudResult = preprocessed.base64?.let { b64 ->
                try {
                    visionOcrService.recognizeLabelWithBilingualVision(b64)
                } catch (e: CancellationException) {
                    throw e
                } catch (e: Exception) {
                    null // e.g. a malformed base URL in the AI settings
                }
            }
            val ocrResult = cloudResult
                ?: recognizeOnDevice(context, preprocessed)
                ?: return LabelScanResult.Failure("No readable text detected.")

            var parsed = NutritionLabelParser.parseNutritionLabel(ocrResult)
            if (normalizeToPer100) parsed = NutritionLabelParser.normalizeParsedLabelToPer100(parsed)
            return LabelScanResult.Success(parsed, ocrResult)
        } finally {
            LabelImagePreprocessor.disposePreprocessedImage(preprocessed)
        }
    }

    fun scanLabelFromPastedText(rawText: String, normalizeToPer100: Boolean = true): LabelScanResult {
        val ocrResult = MlKitAdapter.buildManualPasteOcrResult(rawText)
        var parsed = NutritionLabelParser.parseNutritionLabel(ocrResult)
        if (normalizeToPer100) parsed = NutritionLabelParser.normalizeParsedLabelToPer100(parsed)
        return LabelScanResult.Success(parsed, ocrResult)
    }

    private suspend fun recognizeOnDevice(context: Context, preprocessed: PreprocessedImageResult): OcrRecognitionResult? {
        val bitmap = context.contentResolver.openInputStream(Uri.parse(preprocessed.uri))?.use { stream ->
            BitmapFactory.decodeStream(stream)
        } ?: return null
        return try {
            MlKitAdapter.recognizeLabelText(bitmap)
        } catch (e: OcrAdapterError) {
            null // Empty text or recognition failure — let the caller try the cloud fallback.
        } finally {
            if (!bitmap.isRecycled) bitmap.recycle()
        }
    }
}
