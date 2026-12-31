package com.zpro.mobile.ui.today

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.zpro.mobile.data.model.DailyMacroGoal
import com.zpro.mobile.data.model.DailyTotals
import com.zpro.mobile.data.model.ExtractedFocusItem
import com.zpro.mobile.data.model.TaskStatus
import com.zpro.mobile.data.model.computeDailyTotals
import com.zpro.mobile.data.repository.GoalRepository
import com.zpro.mobile.data.repository.LogRepository
import com.zpro.mobile.data.repository.WorkspaceRepository
import com.zpro.mobile.data.seed.createDefaultAppState
import com.zpro.mobile.util.DateUtils
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch
import javax.inject.Inject

data class TodayUiState(
    val todayISO: String = DateUtils.getTodayISO(),
    val focusItems: List<ExtractedFocusItem> = emptyList(),
    val totals: DailyTotals = DailyTotals.ZERO,
    val goal: DailyMacroGoal? = null,
    val isLoading: Boolean = true,
)

@HiltViewModel
class TodayViewModel @Inject constructor(
    private val workspaceRepository: WorkspaceRepository,
    private val logRepository: LogRepository,
    private val goalRepository: GoalRepository,
) : ViewModel() {

    val uiState: StateFlow<TodayUiState> = combine(
        workspaceRepository.appState,
        logRepository.observeEntriesForDate(DateUtils.getTodayISO()).map { it.computeDailyTotals() },
        goalRepository.observe(),
    ) { state, totals, goal ->
        val todayISO = state?.selectedFocusDate ?: DateUtils.getTodayISO()
        val resolvedState = state ?: createDefaultAppState()
        TodayUiState(
            todayISO = todayISO,
            focusItems = DateUtils.extractItemsForDate(resolvedState.tables, todayISO, resolvedState.eventTagChoices),
            totals = totals,
            goal = goal,
            isLoading = false,
        )
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), TodayUiState())

    init {
        viewModelScope.launch { goalRepository.ensureSeeded() }
    }

    /** Cycles a focus item's status in place inside its source planner table (keeps Today's Focus live-synced). */
    fun cycleItemStatus(item: ExtractedFocusItem, next: TaskStatus) {
        viewModelScope.launch {
            workspaceRepository.updateAppState(::createDefaultAppState) { state ->
                state.copy(
                    tables = state.tables.map { table ->
                        if (table.id != item.tableId) return@map table
                        table.copy(
                            rows = table.rows.map { row ->
                                if (row.id != item.rowId) return@map row
                                if (item.eventColor != null) {
                                    val updated = (row.eventCells ?: emptyMap()).toMutableMap()
                                    updated[item.columnId] = updated[item.columnId].orEmpty().map { e ->
                                        if (e.id == item.itemId) e.copy(status = next) else e
                                    }
                                    row.copy(eventCells = updated)
                                } else {
                                    val updated = row.cells.toMutableMap()
                                    updated[item.columnId] = updated[item.columnId].orEmpty().map { t ->
                                        if (t.id == item.itemId) t.copy(status = next) else t
                                    }
                                    row.copy(cells = updated)
                                }
                            },
                        )
                    },
                )
            }
        }
    }
}
