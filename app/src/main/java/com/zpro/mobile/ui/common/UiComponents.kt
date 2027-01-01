package com.zpro.mobile.ui.common

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.height
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.animateContentSize
import androidx.compose.runtime.getValue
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
            .animateContentSize()
            .clip(RoundedCornerShape(22.dp))
            .background(palette.card)
            .then(if (palette.isBw || !palette.isDark) Modifier.border(1.dp, palette.border, RoundedCornerShape(22.dp)) else Modifier)
            .padding(18.dp),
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
            .background(animateColorAsState(bg, label = "chip").value)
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
    val animated by androidx.compose.animation.core.animateFloatAsState(clamped, androidx.compose.animation.core.tween(700), label = "ring")
    Box(modifier = modifier, contentAlignment = Alignment.Center) {
        androidx.compose.foundation.Canvas(modifier = Modifier.fillMaxSize()) {
            val stroke = Stroke(width = strokeWidthDp.dp.toPx(), cap = StrokeCap.Round)
            val diameter = size.minDimension - stroke.width
            val topLeft = androidx.compose.ui.geometry.Offset((size.width - diameter) / 2f, (size.height - diameter) / 2f)
            val arcSize = Size(diameter, diameter)
            drawArc(color = trackColor, startAngle = -90f, sweepAngle = 360f, useCenter = false, topLeft = topLeft, size = arcSize, style = stroke)
            drawArc(color = ringColor, startAngle = -90f, sweepAngle = 360f * animated, useCenter = false, topLeft = topLeft, size = arcSize, style = stroke)
        }
        centerContent?.invoke()
    }
}

/** Protein, carbs and fat as labelled progress bars in their ring colors. */
@Composable
fun MacroBars(totals: com.zpro.mobile.data.model.DailyTotals, goal: com.zpro.mobile.data.model.DailyMacroGoal?) {
    val p = ZProTheme.palette
    Column(Modifier.width(180.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
        listOf(
            listOf("Protein", totals.proteinGrams, goal?.proteinGoalGrams, p.proteinRing),
            listOf("Carbs", totals.carbsGrams, goal?.carbsGoalGrams, p.carbsRing),
            listOf("Fat", totals.fatGrams, goal?.fatGoalGrams, p.fatRing),
        ).forEach { (name, value, target, color) ->
            val v = value as Double
            val t = target as Double?
            val progress by animateFloatAsState(if (t != null && t > 0) (v / t).toFloat().coerceIn(0f, 1f) else 0f, label = "macro")
            Column {
                Text("$name ${v.toInt()} of ${t?.toInt() ?: 0} g", color = p.textSecondary, fontSize = 12.sp)
                LinearProgressIndicator(
                    progress = { progress },
                    modifier = Modifier.fillMaxWidth().height(6.dp).clip(RoundedCornerShape(50)),
                    color = color as Color,
                    trackColor = p.ringTrack,
                )
            }
        }
    }
}
