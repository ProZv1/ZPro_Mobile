package com.zpro.mobile.ui.common

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.zpro.mobile.data.model.TaskStatus
import com.zpro.mobile.ui.theme.ZProTheme

/** Plain card surface matching the original's recurring `card` + `border` token pairing. */
@Composable
fun SectionCard(modifier: Modifier = Modifier, content: @Composable ColumnScope.() -> Unit) {
    val palette = ZProTheme.palette
    Box(
        modifier = modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(14.dp))
            .background(palette.card)
            .border(1.dp, palette.border, RoundedCornerShape(14.dp))
            .padding(14.dp),
    ) {
        Column(content = content)
    }
}

@Composable
fun StatusDot(status: TaskStatus, modifier: Modifier = Modifier) {
    val palette = ZProTheme.palette
    val color = when (status) {
        TaskStatus.NOT_STARTED -> palette.textMuted
        TaskStatus.IN_PROGRESS -> palette.warning
        TaskStatus.FINISHED -> palette.success
    }
    Box(modifier = modifier.size(10.dp).clip(RoundedCornerShape(50)).background(color))
}

@Composable
fun StatusChip(status: TaskStatus, onClick: () -> Unit, modifier: Modifier = Modifier) {
    val palette = ZProTheme.palette
    val (bg, text, label) = when (status) {
        TaskStatus.NOT_STARTED -> Triple(palette.surface, palette.textMuted, "Not started")
        TaskStatus.IN_PROGRESS -> Triple(palette.warning.copy(alpha = 0.16f), palette.warning, "In progress")
        TaskStatus.FINISHED -> Triple(palette.success.copy(alpha = 0.16f), palette.success, "Finished")
    }
    Box(
        modifier = modifier
            .clip(RoundedCornerShape(50))
            .background(bg)
            .clickable(onClick = onClick)
            .padding(horizontal = 10.dp, vertical = 5.dp),
    ) {
        Text(label, color = text, fontSize = 12.sp, fontWeight = FontWeight.Medium)
    }
}

/** Cycles not_started → in_progress → finished → not_started, matching the original's tap-to-cycle UX. */
fun TaskStatus.next(): TaskStatus = when (this) {
    TaskStatus.NOT_STARTED -> TaskStatus.IN_PROGRESS
    TaskStatus.IN_PROGRESS -> TaskStatus.FINISHED
    TaskStatus.FINISHED -> TaskStatus.NOT_STARTED
}

/**
 * Canvas-drawn circular macro progress ring (calories/protein/carbs/fat), replacing the original's
 * SVG-based ring component. No external charting dependency needed — Compose's `Canvas` +
 * `drawArc` draws an exact equivalent natively.
 */
@Composable
fun MacroRing(
    progress: Float,
    ringColor: Color,
    trackColor: Color,
    modifier: Modifier = Modifier,
    strokeWidthDp: Float = 10f,
    centerContent: (@Composable () -> Unit)? = null,
) {
    val clamped = progress.coerceIn(0f, 1f)
    Box(modifier = modifier, contentAlignment = Alignment.Center) {
        androidx.compose.foundation.Canvas(modifier = Modifier.fillMaxSize()) {
            val stroke = Stroke(width = strokeWidthDp.dp.toPx(), cap = StrokeCap.Round)
            val diameter = size.minDimension - stroke.width
            val topLeft = androidx.compose.ui.geometry.Offset((size.width - diameter) / 2f, (size.height - diameter) / 2f)
            val arcSize = Size(diameter, diameter)
            drawArc(color = trackColor, startAngle = -90f, sweepAngle = 360f, useCenter = false, topLeft = topLeft, size = arcSize, style = stroke)
            drawArc(color = ringColor, startAngle = -90f, sweepAngle = 360f * clamped, useCenter = false, topLeft = topLeft, size = arcSize, style = stroke)
        }
        centerContent?.invoke()
    }
}
