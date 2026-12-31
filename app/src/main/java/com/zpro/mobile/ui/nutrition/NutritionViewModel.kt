package com.zpro.mobile.ui.nutrition

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.zpro.mobile.data.model.DailyMacroGoal
import com.zpro.mobile.data.model.DailyTotals
import com.zpro.mobile.data.model.FoodLogEntry
import com.zpro.mobile.data.model.MealType
import com.zpro.mobile.data.model.TrackedFoodItem
import com.zpro.mobile.data.model.computeDailyTotals
import com.zpro.mobile.data.repository.FoodRepository
import com.zpro.mobile.data.repository.GoalRepository
import com.zpro.mobile.data.repository.LogRepository
import com.zpro.mobile.util.DateUtils
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.flatMapLatest
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch
import javax.inject.Inject

data class NutritionUiState(
    val todayISO: String = DateUtils.getTodayISO(),
    val entriesByMeal: Map<MealType, List<FoodLogEntry>> = emptyMap(),
    val totals: DailyTotals = DailyTotals.ZERO,
    val goal: DailyMacroGoal? = null,
)

@OptIn(ExperimentalCoroutinesApi::class)
@HiltViewModel
class NutritionViewModel @Inject constructor(
    private val foodRepository: FoodRepository,
    private val logRepository: LogRepository,
    private val goalRepository: GoalRepository,
) : ViewModel() {

    private val searchQuery = MutableStateFlow("")
    val searchQueryState: StateFlow<String> = searchQuery.asStateFlow()

    val searchResults: StateFlow<List<TrackedFoodItem>> = searchQuery
        .flatMapLatest { q -> if (q.isBlank()) foodRepository.observeRecent(10) else foodRepository.observeSearch(q) }
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    val uiState: StateFlow<NutritionUiState> = combine(
        logRepository.observeEntriesForDate(DateUtils.getTodayISO()),
        goalRepository.observe(),
    ) { entries, goal ->
        NutritionUiState(
            entriesByMeal = entries.groupBy { it.mealType },
            totals = entries.computeDailyTotals(),
            goal = goal,
        )
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), NutritionUiState())

    init {
        viewModelScope.launch { goalRepository.ensureSeeded() }
    }

    fun onSearchQueryChange(q: String) { searchQuery.value = q }

    fun logFood(food: TrackedFoodItem, quantity: Double, mealType: MealType) {
        viewModelScope.launch {
            val entry = FoodLogEntry.fromFood(food, quantity, mealType, DateUtils.getTodayISO())
            logRepository.add(entry)
        }
    }

    fun deleteEntry(entry: FoodLogEntry) {
        viewModelScope.launch { logRepository.delete(entry.id) }
    }

    fun updateGoal(calories: Double, protein: Double, carbs: Double, fat: Double) {
        viewModelScope.launch { goalRepository.updateGoal(calories, protein, carbs, fat) }
    }
}
