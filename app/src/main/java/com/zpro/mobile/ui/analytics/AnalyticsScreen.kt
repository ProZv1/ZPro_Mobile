package com.zpro.mobile.ui.analytics

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.hilt.navigation.compose.hiltViewModel
import com.zpro.mobile.R
import com.zpro.mobile.ui.common.SectionCard
import com.zpro.mobile.ui.theme.ZProTheme
import androidx.compose.material3.Text

@Composable
fun AnalyticsScreen(modifier: Modifier = Modifier, viewModel: AnalyticsViewModel = hiltViewModel()) {
    val snapshot by viewModel.snapshot.collectAsState()
    val palette = ZProTheme.palette

    if (snapshot == null) {
        Column(modifier.fillMaxSize(), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.Center) {
            CircularProgressIndicator(color = palette.primaryBg)
        }
        return
    }
    val snap = snapshot!!

    LazyColumn(
        modifier = modifier.fillMaxSize().padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        item {
        }
        item {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                StatTile("Today", "${snap.dayStats.rate}%", "${snap.dayStats.completed}/${snap.dayStats.total} habits", Modifier.weight(1f))
                StatTile("Best streak", "${snap.bestStreak}d", "all-time", Modifier.weight(1f))
            }
        }
        item {
            SectionCard {
                Text("Last 7 days — habit completion rate", color = palette.textPrimary, fontWeight = FontWeight.SemiBold)
                Spacer()
                WeekBarChart(labels = snap.weekStats.days.map { it.label }, values = snap.weekStats.days.map { it.rate })
                Spacer()
                Text("Average: ${snap.weekStats.avgRate}%", color = palette.textSecondary, fontSize = 12.sp)
            }
        }
        item {
            SectionCard {
                Text("Last 30 days", color = palette.textPrimary, fontWeight = FontWeight.SemiBold)
                Spacer()
                Text("Average rate: ${snap.monthStats.avgRate}% · Active days: ${snap.monthStats.activeDays}/30 · Total check-ins: ${snap.monthStats.totalCheckins}", color = palette.textSecondary, fontSize = 12.sp)
            }
        }
        item {
            SectionCard {
                Text("Planner completion", color = palette.textPrimary, fontWeight = FontWeight.SemiBold)
                Spacer()
                Text("${snap.plannerStats.done}/${snap.plannerStats.total} tasks done (${snap.plannerStats.pct}%)", color = palette.textSecondary, fontSize = 12.sp)
                snap.plannerStats.byTableType.filter { it.total > 0 }.forEach { b ->
                    Text("${b.type.wireValue}: ${b.done}/${b.total} (${b.pct}%)", color = palette.textMuted, fontSize = 11.sp)
                }
            }
        }
        item {
            SectionCard {
                Text("This year", color = palette.textPrimary, fontWeight = FontWeight.SemiBold)
                Spacer()
                Text("${snap.yearStats.year} · ${snap.yearStats.totalYearCheckins} total check-ins", color = palette.textSecondary, fontSize = 12.sp)
                androidx.compose.foundation.Canvas(Modifier.fillMaxWidth().height(56.dp)) {
                    val w = size.width / snap.yearStats.weeks.size.coerceAtLeast(1)
                    val h = size.height / 7
                    snap.yearStats.weeks.forEachIndexed { x, week ->
                        week.forEachIndexed { y, cell ->
                            val color = if (cell.level.ordinal == 0) palette.ringTrack else palette.primaryBg.copy(alpha = cell.level.ordinal / 4f)
                            drawRect(color, Offset(x * w, y * h), Size(w * 0.8f, h * 0.8f))
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun Spacer() = androidx.compose.foundation.layout.Spacer(Modifier.height(8.dp))

@Composable
private fun StatTile(label: String, value: String, caption: String, modifier: Modifier = Modifier) {
    val palette = ZProTheme.palette
    SectionCard(modifier = modifier) {
        Text(label, color = palette.textSecondary, fontSize = 12.sp)
        Text(value, color = palette.textPrimary, fontWeight = FontWeight.Bold, fontSize = 22.sp)
        Text(caption, color = palette.textMuted, fontSize = 11.sp)
    }
}

/** Minimal Canvas-drawn bar chart — no external charting library needed for a 7-bar week view. */
@Composable
private fun WeekBarChart(labels: List<String>, values: List<Int>) {
    val palette = ZProTheme.palette
    Column {
        Canvas(modifier = Modifier.fillMaxWidth().height(100.dp)) {
            if (values.isEmpty()) return@Canvas
            val barWidth = size.width / (values.size * 1.5f)
            val gap = barWidth * 0.5f
            values.forEachIndexed { i, v ->
                val barHeight = (v.coerceIn(0, 100) / 100f) * size.height
                val x = i * (barWidth + gap)
                drawRect(
                    color = palette.primaryBg,
                    topLeft = Offset(x, size.height - barHeight),
                    size = Size(barWidth, barHeight),
                )
            }
        }
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
            labels.forEach { l -> Text(l, color = palette.textMuted, fontSize = 10.sp) }
        }
    }
}
