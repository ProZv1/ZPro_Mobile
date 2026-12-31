package com.zpro.mobile.ui.workspace

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.zpro.mobile.data.model.AppState
import com.zpro.mobile.data.model.Habit
import com.zpro.mobile.data.model.NavTab
import com.zpro.mobile.data.model.PlannerTable
import com.zpro.mobile.data.model.ThemeMode
import com.zpro.mobile.data.repository.FoodRepository
import com.zpro.mobile.data.repository.WorkspaceRepository
import com.zpro.mobile.data.seed.createInitialTrackedFoods
import com.zpro.mobile.data.seed.withFullPlan
import com.zpro.mobile.util.DateUtils
import com.zpro.mobile.util.refreshedFor
import com.zpro.mobile.data.seed.createDefaultAppState
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.filterNotNull
import kotlinx.coroutines.launch
import javax.inject.Inject

/**
 * Single source of truth for the planner/habits/nutrition/theme `AppState` blob, shared by all
 * five tab screens via `hiltViewModel(viewModelStoreOwner = activity)` so they all observe (and
 * safely mutate, through [WorkspaceRepository.updateAppState]) the same in-memory copy rather
 * than each screen independently re-reading DataStore.
 */
@HiltViewModel
class WorkspaceViewModel @Inject constructor(
    private val workspaceRepository: WorkspaceRepository,
    private val foodRepository: FoodRepository,
) : ViewModel() {

    private val _appState = MutableStateFlow<AppState?>(null)
    val appState: StateFlow<AppState?> = _appState.asStateFlow()

    init {
        viewModelScope.launch {
            val loaded = workspaceRepository.loadAppState()
            _appState.value = loaded ?: workspaceRepository.updateAppState(::createDefaultAppState) { it }
            foodRepository.seedIfEmpty(createInitialTrackedFoods())
            refresh()
            workspaceRepository.appState.filterNotNull().collect { _appState.value = it }
        }
    }

    /** Called at launch and on every resume. Writes only when something actually changed. */
    fun onAppResumed() {
        viewModelScope.launch { refresh() }
    }

    private suspend fun refresh() {
        val today = DateUtils.getTodayISO()
        val current = workspaceRepository.loadAppState() ?: return
        if (current.withFullPlan().refreshedFor(today) !== current) {
            _appState.value = workspaceRepository.updateAppState(::createDefaultAppState) {
                it.withFullPlan().refreshedFor(today)
            }
        }
    }

    private fun mutate(transform: (AppState) -> AppState) {
        viewModelScope.launch {
            _appState.value = workspaceRepository.updateAppState(::createDefaultAppState, transform)
        }
    }

    fun setTheme(mode: ThemeMode) = mutate { it.copy(theme = mode) }
    fun setActiveTab(tab: NavTab) = mutate { it.copy(activeTab = tab) }
    fun setSelectedFocusDate(iso: String) = mutate { it.copy(selectedFocusDate = iso) }
    fun updateTables(transform: (List<PlannerTable>) -> List<PlannerTable>) = mutate { it.copy(tables = transform(it.tables)) }
    fun updateHabits(transform: (List<Habit>) -> List<Habit>) = mutate { it.copy(habits = transform(it.habits)) }
}
