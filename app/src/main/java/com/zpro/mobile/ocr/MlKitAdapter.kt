package com.zpro.mobile.ocr

import android.graphics.Bitmap
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.TextRecognizer
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import com.zpro.mobile.util.NutritionUtils
import kotlinx.coroutines.suspendCancellableCoroutine
import java.time.Instant
import kotlin.coroutines.resume
import kotlin.coroutines.resumeWithException

enum class OcrAdapterErrorCode { RECOGNITION_FAILED, EMPTY_TEXT }

class OcrAdapterError(val code: OcrAdapterErrorCode, message: String) : Exception(message)

/**
 * The original's `mlkitAdapter.ts` spent most of its code resolving *which* native module was
 * linked at runtime (`@infinitered/...`, `@react-native-ml-kit/...`, a raw `NativeModules` lookup,
 * or a test hook) because Expo/React Native bridges to native code dynamically and the OCR module
 * might not be linked at all in Expo Go. On native Android, Google ML Kit's on-device text
 * recognizer is just a Gradle dependency (`com.google.mlkit:text-recognition`), always present in
 * the built APK — so there's no "NOT_LINKED" state to detect, and this whole file collapses to a
 * single, type-safe call into the real SDK.
 */
object MlKitAdapter {

    private val recognizer: TextRecognizer by lazy {
        TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
    }

    private fun detectScript(text: String): OcrScript {
        val hasAr = NutritionUtils.hasArabicText(text)
        val hasLatin = Regex("[A-Za-z]").containsMatchIn(text)
        return when {
            hasAr && hasLatin -> OcrScript.MIXED
            hasAr -> OcrScript.ARABIC
            else -> OcrScript.LATIN
        }
    }

    /**
     * Runs on-device ML Kit text recognition against a decoded [bitmap]. [rotationDegrees] should
     * match any EXIF rotation already baked out by [LabelImagePreprocessor] (normally 0, since the
     * preprocessor re-encodes the bitmap upright).
     */
    suspend fun recognizeLabelText(bitmap: Bitmap, rotationDegrees: Int = 0): OcrRecognitionResult {
        val startedAt = Instant.now().toEpochMilli()
        val image = InputImage.fromBitmap(bitmap, rotationDegrees)

        val visionText = suspendCancellableCoroutine { cont ->
            recognizer.process(image)
                .addOnSuccessListener { cont.resume(it) }
                .addOnFailureListener { e ->
                    cont.resumeWithException(OcrAdapterError(OcrAdapterErrorCode.RECOGNITION_FAILED, e.message ?: "On-device OCR recognition failed."))
                }
        }

        val durationMs = Instant.now().toEpochMilli() - startedAt
        val blocks = visionText.textBlocks.map { block ->
            val lines = block.lines.mapNotNull { line ->
                val lineText = line.text.trim()
                if (lineText.isEmpty()) return@mapNotNull null
                val elements = line.elements.mapNotNull { el ->
                    val t = el.text.trim()
                    if (t.isEmpty()) return@mapNotNull null
                    val box = el.boundingBox
                    OcrRawElement(text = t, frame = box?.let { OcrFrame(it.left, it.top, it.width(), it.height()) })
                }
                val box = line.boundingBox
                OcrRawLine(
                    text = lineText,
                    frame = box?.let { OcrFrame(it.left, it.top, it.width(), it.height()) },
                    elements = elements.ifEmpty { null },
                )
            }
            val blockText = block.text.trim().ifEmpty { lines.joinToString("\n") { it.text } }
            OcrRawBlock(text = blockText, frame = block.boundingBox?.let { OcrFrame(it.left, it.top, it.width(), it.height()) }, lines = lines)
        }

        val rawText = visionText.text.trim().ifEmpty { blocks.joinToString("\n") { it.text } }
        if (rawText.isEmpty()) {
            throw OcrAdapterError(OcrAdapterErrorCode.EMPTY_TEXT, "No readable text detected in the image.")
        }

        return OcrRecognitionResult(
            rawText = rawText,
            blocks = blocks,
            source = OcrSource.MLKIT,
            script = detectScript(rawText),
            durationMs = durationMs,
        )
    }

    /**
     * Wraps manually pasted raw nutrition label text into the same canonical [OcrRecognitionResult]
     * so it flows through the identical line reconstructor and bilingual EN/AR regex parser.
     */
    fun buildManualPasteOcrResult(text: String): OcrRecognitionResult {
        val cleaned = text.replace("\r\n", "\n").trim()
        val lines = cleaned.split("\n").map { it.trim() }.filter { it.isNotEmpty() }.map { OcrRawLine(text = it) }

        return OcrRecognitionResult(
            rawText = cleaned,
            blocks = if (lines.isNotEmpty()) listOf(OcrRawBlock(text = cleaned, lines = lines)) else emptyList(),
            source = OcrSource.MANUAL_PASTE,
            script = detectScript(cleaned),
            durationMs = 0,
        )
    }

    /** Releases the underlying ML Kit recognizer; call from the owning screen/ViewModel's onCleared. */
    fun close() = recognizer.close()
}
