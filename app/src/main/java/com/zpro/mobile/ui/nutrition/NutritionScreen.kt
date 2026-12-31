package com.zpro.mobile.ui.nutrition

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.DocumentScanner
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FloatingActionButton
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.SmallFloatingActionButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.hilt.navigation.compose.hiltViewModel
import com.zpro.mobile.R
import com.zpro.mobile.data.model.MEAL_TYPE_META
import com.zpro.mobile.data.model.MEAL_TYPE_ORDER
import com.zpro.mobile.data.model.MealType
import com.zpro.mobile.data.model.TrackedFoodItem
import com.zpro.mobile.ui.common.MacroRing
import com.zpro.mobile.ui.common.SectionCard
import com.zpro.mobile.ui.theme.ZProTheme
import kotlin.math.roundToInt

@Composable
fun NutritionScreen(onScanLabel: () -> Unit, modifier: Modifier = Modifier, viewModel: NutritionViewModel = hiltViewModel()) {
    val state by viewModel.uiState.collectAsState()
    val palette = ZProTheme.palette
    var showAddSheet by remember { mutableStateOf(false) }

    Scaffold(
        floatingActionButton = {
            // Side by side: the app-wide sync and AI buttons already stack above this corner.
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                SmallFloatingActionButton(onClick = onScanLabel, containerColor = palette.surface, contentColor = palette.textPrimary) {
                    Icon(Icons.Default.DocumentScanner, contentDescription = stringResource(R.string.nutrition_scan_scanLabelOcrBtn))
                }
                FloatingActionButton(onClick = { showAddSheet = true }, containerColor = palette.primaryBg, contentColor = palette.primaryText) {
                    Icon(Icons.Default.Add, contentDescription = "Log food")
                }
            }
        },
        containerColor = palette.canvas,
    ) { padding ->
        LazyColumn(
            modifier = modifier.fillMaxSize().padding(padding).padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            item {
                Text(stringResource(R.string.tabTitles_nutrition), color = palette.textPrimary, fontWeight = FontWeight.Bold, fontSize = 18.sp)
            }
            item {
                SectionCard {
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceEvenly, verticalAlignment = Alignment.CenterVertically) {
                        val goal = state.goal
                        MacroRing(
                            progress = if (goal != null && goal.calorieGoal > 0) (state.totals.calories / goal.calorieGoal).toFloat() else 0f,
                            ringColor = palette.caloriesRing,
                            trackColor = palette.ringTrack,
                            modifier = Modifier.size(90.dp),
                            centerContent = {
                                Text("${state.totals.calories.roundToInt()}", color = palette.textPrimary, fontWeight = FontWeight.Bold)
                            },
                        )
                        Column {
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

            MEAL_TYPE_ORDER.forEach { mealType ->
                val entries = state.entriesByMeal[mealType].orEmpty()
                item {
                    Text(
                        "${MEAL_TYPE_META.getValue(mealType).label} (${entries.sumOf { it.calories }.roundToInt()} kcal)",
                        color = palette.textPrimary, fontWeight = FontWeight.SemiBold, fontSize = 15.sp,
                    )
                }
                if (entries.isEmpty()) {
                    item { Text("No items logged", color = palette.textMuted, fontSize = 12.sp) }
                } else {
                    items(entries, key = { it.id }) { entry ->
                        SectionCard {
                            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                                Column(Modifier.weight(1f)) {
                                    Text(entry.name, color = palette.textPrimary, fontWeight = FontWeight.Medium)
                                    Text(
                                        "${entry.quantity} × ${entry.servingSize}${entry.servingUnit} · ${entry.calories.roundToInt()} kcal",
                                        color = palette.textSecondary, fontSize = 12.sp,
                                    )
                                }
                                IconButton(onClick = { viewModel.deleteEntry(entry) }) {
                                    Icon(Icons.Default.Delete, contentDescription = "Delete", tint = palette.danger)
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    if (showAddSheet) {
        LogFoodSheet(viewModel = viewModel, onDismiss = { showAddSheet = false })
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun LogFoodSheet(viewModel: NutritionViewModel, onDismiss: () -> Unit) {
    val query by viewModel.searchQueryState.collectAsState()
    val results by viewModel.searchResults.collectAsState()
    var selectedMeal by remember { mutableStateOf(MealType.SNACK) }

    androidx.compose.material3.ModalBottomSheet(onDismissRequest = onDismiss) {
        Column(Modifier.fillMaxWidth().padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Text("Log food", fontWeight = FontWeight.Bold, fontSize = 18.sp)
            OutlinedTextField(
                value = query,
                onValueChange = viewModel::onSearchQueryChange,
                label = { Text("Search foods") },
                modifier = Modifier.fillMaxWidth(),
            )
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                MEAL_TYPE_ORDER.forEach { mt ->
                    androidx.compose.material3.FilterChip(
                        selected = selectedMeal == mt,
                        onClick = { selectedMeal = mt },
                        label = { Text(MEAL_TYPE_META.getValue(mt).label) },
                    )
                }
            }
            LazyColumn(modifier = Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                items(results, key = { it.id }) { food: TrackedFoodItem ->
                    Row(
                        Modifier.fillMaxWidth().padding(vertical = 6.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Column(Modifier.weight(1f)) {
                            Text(food.name, fontWeight = FontWeight.Medium)
                            Text("${food.servingSize}${food.servingUnit} · ${food.calories.roundToInt()} kcal", fontSize = 12.sp)
                        }
                        androidx.compose.material3.TextButton(onClick = {
                            viewModel.logFood(food, quantity = 1.0, mealType = selectedMeal)
                            onDismiss()
                        }) { Text("Add") }
                    }
                }
            }
        }
    }
}
