package com.zpro.mobile.ocr

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Matrix
import android.net.Uri
import android.util.Base64
import androidx.exifinterface.media.ExifInterface
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.FileOutputStream
import kotlin.math.roundToInt

/**
 * Memory-safe max width tuned for mid-range devices so OCR receives crisp text without
 * spiking heap usage or triggering OOMs (matches the original's tuning for a Galaxy A15-class device).
 */
const val OCR_MAX_IMAGE_WIDTH = 1600
const val OCR_JPEG_COMPRESS_QUALITY = 88 // Android's compress() takes 0-100, not 0.0-1.0

data class PreprocessOptions(
    val rotateDegrees: Int = 0,
    /** Focus on center nutrition table region (useful for curved jars). */
    val centerCrop: Boolean = false,
    /** Include base64 JPEG string for the bilingual cloud Vision OCR fallback. */
    val includeBase64: Boolean = false,
)

/**
 * Normalizes orientation, optionally rotates/crops onto the nutrition facts table, downscales
 * oversized photos while preserving aspect ratio, and writes a clean JPEG optimized for OCR.
 *
 * Where the original dispatched to `expo-image-manipulator`'s action pipeline (an opaque native
 * call), this operates directly on an Android [Bitmap] with [Matrix] transforms, so every step is
 * inspectable Kotlin rather than a black-box native bridge call.
 */
object LabelImagePreprocessor {

    suspend fun preprocessLabelImage(
        context: Context,
        sourceUri: Uri,
        options: PreprocessOptions = PreprocessOptions(),
    ): PreprocessedImageResult = withContext(Dispatchers.Default) {
        val notes = mutableListOf<String>()

        val original = runCatching { decodeBitmap(context, sourceUri) }.getOrNull()
            ?: return@withContext fallbackResult(context, sourceUri, options, notes)

        try {
            var bitmap = original
            val exifRotation = readExifRotation(context, sourceUri)
            if (exifRotation != 0) {
                bitmap = rotate(bitmap, exifRotation)
                notes += "exif_corrected:$exifRotation"
            }

            if (options.rotateDegrees % 360 != 0) {
                bitmap = rotate(bitmap, options.rotateDegrees)
                notes += "rotated:${options.rotateDegrees}"
            }

            if (options.centerCrop && bitmap.width > 200 && bitmap.height > 200) {
                val cropX = (bitmap.width * 0.1).roundToInt()
                val cropY = (bitmap.height * 0.1).roundToInt()
                val cropW = (bitmap.width * 0.8).roundToInt()
                val cropH = (bitmap.height * 0.8).roundToInt()
                bitmap = Bitmap.createBitmap(bitmap, cropX, cropY, cropW, cropH)
                notes += "center_cropped_80pct"
            }

            if (bitmap.width > OCR_MAX_IMAGE_WIDTH) {
                val originalWidth = bitmap.width
                val scale = OCR_MAX_IMAGE_WIDTH.toFloat() / bitmap.width
                val newHeight = (bitmap.height * scale).roundToInt()
                bitmap = Bitmap.createScaledBitmap(bitmap, OCR_MAX_IMAGE_WIDTH, newHeight, true)
                notes += "downscaled:$originalWidth->${OCR_MAX_IMAGE_WIDTH}px"
            }

            val outFile = File.createTempFile("zpro_ocr_", ".jpg", context.cacheDir)
            FileOutputStream(outFile).use { out ->
                bitmap.compress(Bitmap.CompressFormat.JPEG, OCR_JPEG_COMPRESS_QUALITY, out)
            }
            notes += "jpeg_reencoded"

            val base64 = if (options.includeBase64) {
                ByteArrayOutputStream().use { bos ->
                    bitmap.compress(Bitmap.CompressFormat.JPEG, OCR_JPEG_COMPRESS_QUALITY, bos)
                    Base64.encodeToString(bos.toByteArray(), Base64.NO_WRAP)
                }
            } else null

            PreprocessedImageResult(
                uri = Uri.fromFile(outFile).toString(),
                width = bitmap.width,
                height = bitmap.height,
                base64 = base64,
                isTempFile = true,
                notes = notes,
            )
        } finally {
            // Bitmaps decoded at full camera resolution are large; recycle promptly rather than
            // waiting for GC, mirroring the original's OOM-conscious tuning comment.
            if (!original.isRecycled) original.recycle()
        }
    }

    /** Best-effort cleanup for temporary preprocessed JPEG files. */
    fun disposePreprocessedImage(result: PreprocessedImageResult?) {
        if (result == null || !result.isTempFile) return
        runCatching {
            Uri.parse(result.uri).path?.let { path -> File(path).takeIf { it.exists() }?.delete() }
        }
    }

    private fun decodeBitmap(context: Context, uri: Uri): Bitmap {
        val stream = context.contentResolver.openInputStream(uri) ?: error("Unable to open $uri")
        return stream.use { BitmapFactory.decodeStream(it) ?: error("Unable to decode bitmap from $uri") }
    }

    private fun readExifRotation(context: Context, uri: Uri): Int {
        return runCatching {
            context.contentResolver.openInputStream(uri)?.use { stream ->
                when (ExifInterface(stream).getAttributeInt(ExifInterface.TAG_ORIENTATION, ExifInterface.ORIENTATION_NORMAL)) {
                    ExifInterface.ORIENTATION_ROTATE_90 -> 90
                    ExifInterface.ORIENTATION_ROTATE_180 -> 180
                    ExifInterface.ORIENTATION_ROTATE_270 -> 270
                    else -> 0
                }
            } ?: 0
        }.getOrDefault(0)
    }

    private fun rotate(bitmap: Bitmap, degrees: Int): Bitmap {
        val matrix = Matrix().apply { postRotate(degrees.toFloat()) }
        return Bitmap.createBitmap(bitmap, 0, 0, bitmap.width, bitmap.height, matrix, true)
    }

    private fun fallbackResult(
        context: Context,
        sourceUri: Uri,
        options: PreprocessOptions,
        notes: MutableList<String>,
    ): PreprocessedImageResult {
        val fallbackBase64 = if (options.includeBase64) {
            runCatching {
                context.contentResolver.openInputStream(sourceUri)?.use { stream ->
                    Base64.encodeToString(stream.readBytes(), Base64.NO_WRAP)
                }
            }.getOrNull()
        } else null
        notes += "fallback_original_uri"
        return PreprocessedImageResult(
            uri = sourceUri.toString(),
            width = 0,
            height = 0,
            base64 = fallbackBase64,
            isTempFile = false,
            notes = notes,
        )
    }
}
