package com.zpro.mobile.ocr

import com.zpro.mobile.util.NutritionUtils

private data class PositionedSegment(val text: String, val left: Int, val centerY: Double, val height: Int)

private val VALUE_ONLY_RE = Regex(
    """^[\d٠-٩oOlI.,/\s]+(?:kcal|kj|g|gm|gr|mg|mcg|µg|ug|ml|%|جم|جرام|غرام|مل|ملل|مجم|ميكروجرام|سعرة|سعرات)?$""",
    RegexOption.IGNORE_CASE,
)

private val LABEL_ONLY_EN_RE = Regex(
    """^(?:calories|energy|protein|total\s+fat|fat|saturated\s+fat|trans\s+fat|total\s+carbohydrates?|carbohydrates?|carbs?|dietary\s+fiber|fiber|total\s+sugars?|sugars?|sodium|salt|potassium|vitamin\s*a|vitamin\s*c|calcium|iron|serving\s*size)$""",
    RegexOption.IGNORE_CASE,
)

private val LABEL_ONLY_AR_RE = Regex(
    """^(?:السعرات(?:\s+الحرارية)?|الطاقة|بروتين|البروتين|دهون|الدهون|دهون\s+كلية|دهون\s+مشبعة|كربوهيدرات|الكربوهيدرات|نشويات|النشويات|ألياف|الألياف|الياف|ألياف\s+غذائية|سكر|السكريات|صوديوم|الصوديوم|ملح|بوتاسيوم|البوتاسيوم|فيتامين\s*[أاa]|فيتامين\s*[جc]|كالسيوم|الكالسيوم|حديد|الحديد|حجم\s+الحصة)$""",
)

/**
 * Reconstructs logical nutrition table rows from OCR blocks/lines using vertical bounding-box
 * overlap, or falls back to plain-text label/value pairing when no geometry is available (manual
 * paste, or a text-only OCR source). Straight port of `ocrLineReconstructor.ts`'s clustering
 * algorithm — the geometry math is unchanged since it's engine-agnostic.
 */
object OcrLineReconstructor {

    private fun isLabelOnly(text: String): Boolean {
        val t = text.trim().trimEnd(':', '：').trim()
        return LABEL_ONLY_EN_RE.matches(t) || LABEL_ONLY_AR_RE.matches(t)
    }

    private fun isValueOnly(text: String): Boolean {
        val t = text.trim()
        return t.isNotEmpty() && t.length <= 28 && VALUE_ONLY_RE.matches(t) && Regex("[\\d٠-٩]").containsMatchIn(t)
    }

    private fun joinSegmentsSmart(segments: List<String>): String {
        val cleaned = segments.map { it.trim() }.filter { it.isNotEmpty() }
        if (cleaned.size <= 1) return cleaned.firstOrNull() ?: ""
        return cleaned.joinToString(" ").replace(Regex("\\s{2,}"), " ").trim()
    }

    private fun collectRawLines(result: OcrRecognitionResult): List<OcrRawLine> =
        result.blocks.flatMap { block -> block.lines.filter { it.text.trim().isNotEmpty() } }

    /**
     * Fallback row reconstruction when bounding-box coordinates are absent (manual paste or
     * text-only OCR engines). Rejoins adjacent label-only + value-only lines into logical rows.
     */
    private fun reconstructFromPlainText(rawText: String): List<ReconstructedRow> {
        val rawLines = rawText
            .replace("\r\n", "\n")
            .split("\n")
            .map { it.replace(Regex("\t+"), " ").replace(Regex("\\s{2,}"), " ").trim() }
            .filter { it.isNotEmpty() }

        val merged = mutableListOf<List<String>>()
        var i = 0
        while (i < rawLines.size) {
            val cur = rawLines[i]
            val next = rawLines.getOrNull(i + 1)
            if (next != null && isLabelOnly(cur) && isValueOnly(next)) {
                merged += listOf(cur, next)
                i += 2
                continue
            }
            merged += listOf(cur)
            i += 1
        }

        return merged.mapIndexed { idx, segments ->
            val text = joinSegmentsSmart(segments)
            ReconstructedRow(
                rowIndex = idx, text = text, segments = segments,
                centerY = null, height = null, hasArabic = NutritionUtils.hasArabicText(text),
            )
        }
    }

    fun reconstructOcrRows(result: OcrRecognitionResult): List<ReconstructedRow> {
        val rawLines = collectRawLines(result)
        val positioned = rawLines.mapNotNull { line ->
            val frame = line.frame ?: return@mapNotNull null
            if (frame.height <= 0) return@mapNotNull null
            PositionedSegment(
                text = line.text.trim(),
                left = frame.left,
                centerY = frame.top + frame.height / 2.0,
                height = frame.height,
            )
        }.sortedBy { it.centerY }

        // If fewer than 2 lines carry geometry, fall back cleanly to plain-text mode.
        if (positioned.size < 2) {
            return reconstructFromPlainText(result.rawText)
        }

        data class RowCluster(val items: MutableList<PositionedSegment>, var avgY: Double, var avgHeight: Double)

        val clusters = mutableListOf<RowCluster>()
        for (seg in positioned) {
            var best: RowCluster? = null
            var bestDistance = Double.POSITIVE_INFINITY

            for (cluster in clusters) {
                val tolerance = maxOf(cluster.avgHeight, seg.height.toDouble()) * 0.55
                val dist = kotlin.math.abs(cluster.avgY - seg.centerY)
                if (dist <= tolerance && dist < bestDistance) {
                    best = cluster
                    bestDistance = dist
                }
            }

            if (best != null) {
                best.items += seg
                val count = best.items.size
                best.avgY = best.items.sumOf { it.centerY } / count
                best.avgHeight = best.items.sumOf { it.height } / count.toDouble()
            } else {
                clusters += RowCluster(mutableListOf(seg), seg.centerY, seg.height.toDouble())
            }
        }

        clusters.sortBy { it.avgY }

        return clusters.mapIndexed { idx, cluster ->
            val sorted = cluster.items.sortedBy { it.left }
            val segments = sorted.map { it.text }
            val text = joinSegmentsSmart(segments)
            ReconstructedRow(
                rowIndex = idx,
                text = text,
                segments = segments,
                centerY = cluster.avgY.roundToInt(),
                height = cluster.avgHeight.roundToInt(),
                hasArabic = NutritionUtils.hasArabicText(text),
            )
        }
    }
}

private fun Double.roundToInt(): Int = kotlin.math.round(this).toInt()
