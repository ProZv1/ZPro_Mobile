package com.zpro.mobile.ui.nutrition

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp
import androidx.hilt.navigation.compose.hiltViewModel
import com.zpro.mobile.data.model.MEAL_TYPE_META
import com.zpro.mobile.ui.common.SectionCard
import com.zpro.mobile.ui.i18n.I18n
import com.zpro.mobile.ui.theme.ZProTheme
import com.zpro.mobile.ui.workspace.WorkspaceViewModel
import com.zpro.mobile.util.NutritionUtils
import kotlin.math.roundToInt

/** Read-only browser for the multi-day meal plan stored in AppState. */
@Composable
fun MealPlanCard(viewModel: WorkspaceViewModel = hiltViewModel()) {
    val state by viewModel.appState.collectAsState()
    val plan = state?.nutrition ?: return
    if (plan.days.isEmpty()) return
    var index by rememberSaveable { mutableStateOf(0) }
    val i = index.coerceIn(0, plan.days.lastIndex)
    val day = plan.days[i]
    val foods = NutritionUtils.getFoodMap(plan.foods)
    val colors = ZProTheme.palette
    val arabic = I18n.isRTL

    SectionCard {
        Text(plan.name, color = colors.textPrimary, fontWeight = FontWeight.Bold)
        Row(Modifier.fillMaxWidth(), Arrangement.SpaceBetween, Alignment.CenterVertically) {
            TextButton(onClick = { index = i - 1 }, enabled = i > 0) { Text(if (arabic) "السابق" else "Previous") }
            Text(day.title, color = colors.textPrimary)
            TextButton(onClick = { index = i + 1 }, enabled = i < plan.days.lastIndex) { Text(if (arabic) "التالي" else "Next") }
        }
        val total = NutritionUtils.computeDaySummary(day, foods).macros.calories.roundToInt()
        Text("$total kcal", color = colors.textSecondary, fontSize = 12.sp)
        day.items.forEach { entry ->
            val food = foods[entry.foodId] ?: return@forEach
            val meta = MEAL_TYPE_META.getValue(entry.mealType)
            Text(
                "${if (arabic) meta.labelAr else meta.label} · ${food.name} · ${entry.quantity.roundToInt()} ${food.unit}",
                color = colors.textPrimary, fontSize = 13.sp,
            )
        }
    }
}
