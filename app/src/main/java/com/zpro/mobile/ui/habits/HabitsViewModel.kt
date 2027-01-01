package com.zpro.mobile.ui.habits

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.zpro.mobile.data.model.AccentColorKey
import com.zpro.mobile.data.model.Habit
import com.zpro.mobile.data.model.HabitCompletionEntry
import com.zpro.mobile.data.model.HabitFrequency
import com.zpro.mobile.data.repository.WorkspaceRepository
import com.zpro.mobile.data.seed.createDefaultAppState
import com.zpro.mobile.util.DateUtils
import com.zpro.mobile.util.HabitUtils
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch
import java.time.Instant
import java.util.UUID
import javax.inject.Inject

data class HabitRow(val habit: Habit, val doneToday: Boolean, val streak: Int, val ratePct: Int)

@HiltViewModel
class HabitsViewModel @Inject constructor(
    private val workspaceRepository: WorkspaceRepository,
) : ViewModel() {

    val habitRows: StateFlow<List<HabitRow>> = workspaceRepository.appState
        .map { state ->
            val todayISO = DateUtils.getTodayISO()
            (state?.habits ?: emptyList()).map { h ->
                HabitRow(
                    habit = h,
                    doneToday = h.logs[todayISO]?.completed == true,
                    streak = HabitUtils.computeHabitStreak(h, todayISO),
                    ratePct = HabitUtils.computeHabitRate(h, todayISO),
                )
            }
        }
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    fun toggleToday(habit: Habit, session: com.zpro.mobile.data.model.SessionSlot) {
        viewModelScope.launch {
            val todayISO = DateUtils.getTodayISO()
            workspaceRepository.updateAppState(::createDefaultAppState) { state ->
                state.copy(
                    habits = state.habits.map { h ->
                        if (h.id != habit.id) return@map h
                        val wasDone = h.logs[todayISO]?.completed == true
                        val nextLogs = h.logs.toMutableMap()
                        if (wasDone) {
                            nextLogs.remove(todayISO)
                        } else {
                            nextLogs[todayISO] = HabitCompletionEntry(completed = true, session = session, completedAt = Instant.now().toString())
                        }
                        h.copy(logs = nextLogs)
                    },
                )
            }
        }
    }

    fun addHabit(name: String, category: String, color: AccentColorKey, frequency: HabitFrequency, weeklyTarget: Int) {
        if (name.isBlank()) return
        viewModelScope.launch {
            workspaceRepository.updateAppState(::createDefaultAppState) { state ->
                state.copy(
                    habits = state.habits + Habit(
                        id = "habit-${UUID.randomUUID()}",
                        name = name.trim(),
                        category = category,
                        color = color,
                        frequency = frequency,
                        weeklyTarget = weeklyTarget.coerceIn(1, 7),
                        createdAt = Instant.now().toString(),
                    ),
                )
            }
        }
    }

    fun renameHabit(id: String, name: String) {
        if (name.isBlank()) return
        viewModelScope.launch {
            workspaceRepository.updateAppState(::createDefaultAppState) { s ->
                s.copy(habits = s.habits.map { if (it.id == id) it.copy(name = name.trim()) else it })
            }
        }
    }

    fun deleteHabit(habitId: String) {
        viewModelScope.launch {
            workspaceRepository.updateAppState(::createDefaultAppState) { state ->
                state.copy(habits = state.habits.filterNot { it.id == habitId })
            }
        }
    }
}
