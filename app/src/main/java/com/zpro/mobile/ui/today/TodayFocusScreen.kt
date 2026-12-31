package com.zpro.mobile.ui.today

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.hilt.navigation.compose.hiltViewModel
import com.zpro.mobile.R
import com.zpro.mobile.ui.common.MacroRing
import com.zpro.mobile.ui.common.SectionCard
import com.zpro.mobile.ui.common.StatusChip
import com.zpro.mobile.ui.common.next
import com.zpro.mobile.ui.theme.ZProTheme
import com.zpro.mobile.util.DateUtils
import kotlin.math.roundToInt

@Composable
fun TodayFocusScreen(modifier: Modifier = Modifier, viewModel: TodayViewModel = hiltViewModel()) {
    val state by viewModel.uiState.collectAsState()
    val palette = ZProTheme.palette

    if (state.isLoading) {
        Column(modifier.fillMaxSize(), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.Center) {
            CircularProgressIndicator(color = palette.primaryBg)
        }
        return
    }

    LazyColumn(
        modifier = modifier.fillMaxSize().padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        item {
            Text(stringResource(R.string.tabTitles_today), color = palette.textPrimary, fontSize = 20.sp, fontWeight = FontWeight.Bold)
            Text(DateUtils.formatFriendlyDate(state.todayISO), color = palette.textSecondary, fontSize = 13.sp)
        }

        item {
            val goal = state.goal
            SectionCard {
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceEvenly, verticalAlignment = Alignment.CenterVertically) {
                    MacroRing(
                        progress = if (goal != null && goal.calorieGoal > 0) (state.totals.calories / goal.calorieGoal).toFloat() else 0f,
                        ringColor = palette.caloriesRing,
                        trackColor = palette.ringTrack,
                        modifier = Modifier.size(84.dp),
                        centerContent = {
                            Text("${state.totals.calories.roundToInt()}", color = palette.textPrimary, fontWeight = FontWeight.Bold, fontSize = 15.sp)
                        },
                    )
                    Column {
                        Text("Calories today", color = palette.textSecondary, fontSize = 13.sp)
                        Text(
                            "${state.totals.calories.roundToInt()} / ${goal?.calorieGoal?.roundToInt() ?: "—"} kcal",
                            color = palette.textPrimary, fontWeight = FontWeight.SemiBold,
                        )
                        Text(
                            "P ${state.totals.proteinGrams.roundToInt()}جم · C ${state.totals.carbsGrams.roundToInt()}جم · F ${state.totals.fatGrams.roundToInt()}جم",
                            color = palette.textSecondary, fontSize = 12.sp,
                        )
                    }
                }
            }
        }

        item {
            Text("Today's Focus (${state.focusItems.size})", color = palette.textPrimary, fontWeight = FontWeight.SemiBold, fontSize = 16.sp)
        }

        if (state.focusItems.isEmpty()) {
            item {
                SectionCard {
                    Text("Nothing due today — add tasks or deadlines in the Planner tab.", color = palette.textSecondary, fontSize = 13.sp)
                }
            }
        } else {
            items(state.focusItems, key = { it.itemId }) { focusItem ->
                SectionCard {
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                        Column(Modifier.weight(1f)) {
                            Text(focusItem.text, color = palette.textPrimary, fontWeight = FontWeight.Medium)
                            Text(
                                "${focusItem.subjectName} · ${focusItem.tableTitle}",
                                color = palette.textSecondary, fontSize = 12.sp,
                            )
                        }
                        StatusChip(status = focusItem.status, onClick = { viewModel.cycleItemStatus(focusItem, focusItem.status.next()) })
                    }
                }
            }
        }
    }
}
