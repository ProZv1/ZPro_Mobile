package com.zpro.mobile.ui.aichat

import com.zpro.mobile.data.model.AppState
import com.zpro.mobile.data.model.HabitCompletionEntry
import com.zpro.mobile.data.model.NavTab
import com.zpro.mobile.data.model.PlannerTask
import com.zpro.mobile.data.model.SessionSlot
import com.zpro.mobile.data.model.TableType
import com.zpro.mobile.data.model.TaskStatus
import com.zpro.mobile.util.DateUtils

/** What actually happened to one AI tool action. Kept language-free so the UI can localize it. */
sealed interface ActionOutcome {
    data class Switched(val tab: NavTab) : ActionOutcome
    data class AddedTask(val text: String) : ActionOutcome
    data class ToggledHabit(val name: String) : ActionOutcome
    data class LoggedFood(val calories: Int) : ActionOutcome
    data object Summary : ActionOutcome
    data class Failed(val reason: FailReason) : ActionOutcome
}

enum class FailReason { NO_TABLE, NO_HABIT, BAD_CALORIES, INVALID, SAVE_ERROR }

/** Online-mode numbers arrive from `AiService` as strings, offline-mode ones as Int. */
internal fun Map<String, Any?>.number(key: String): Double? = when (val v = this[key]) {
    is Number -> v.toDouble()
    is String -> v.trim().toDoubleOrNull()
    else -> null
}?.takeIf { it.isFinite() }

internal fun Map<String, Any?>.text(key: String): String? =
    (this[key] as? String)?.trim()?.ifEmpty { null }

/**
 * Adds a task to the first column of the first Classic Schedule table (else the first other
 * non-rolling table), on today's row if there is one. Returns null if no table can take it.
 */
internal fun addTaskToPlanner(
    state: AppState,
    text: String,
    todayISO: String,
    taskId: String,
    createdAt: String,
): AppState? {
    val usable = state.tables.filter {
        it.type != TableType.ROLLING_DEADLINES && it.rows.isNotEmpty() && it.columns.isNotEmpty()
    }
    val table = usable.firstOrNull { it.type == TableType.CLASSIC_SCHEDULE }
        ?: usable.firstOrNull()
        ?: return null
    val todayRow = if (table.type == TableType.CLASSIC_SCHEDULE) {
        table.rows.firstOrNull { DateUtils.normalizeRowDate(it.date, table.baseYear, table.baseMonth) == todayISO }
    } else {
        null
    }
    val rowId = (todayRow ?: table.rows.first()).id
    val columnId = table.columns.first().id
    val task = PlannerTask(id = taskId, text = text, status = TaskStatus.NOT_STARTED, createdAt = createdAt)

    return state.copy(
        tables = state.tables.map { t ->
            if (t.id != table.id) return@map t
            t.copy(
                rows = t.rows.map { r ->
                    if (r.id != rowId) r
                    else r.copy(cells = r.cells + (columnId to (r.cells[columnId].orEmpty() + task)))
                },
            )
        },
    )
}

/** [habitRef] may be a habit id or its name (models often send the name). Returns null if unknown. */
internal fun toggleHabit(
    state: AppState,
    habitRef: String,
    todayISO: String,
    session: SessionSlot,
    completedAt: String,
): Pair<AppState, String>? {
    val habit = state.habits.firstOrNull { it.id == habitRef }
        ?: state.habits.firstOrNull { it.name.equals(habitRef, ignoreCase = true) }
        ?: return null
    val logs = if (habit.logs[todayISO]?.completed == true) {
        habit.logs - todayISO
    } else {
        habit.logs + (todayISO to HabitCompletionEntry(completed = true, session = session, completedAt = completedAt))
    }
    val next = state.copy(habits = state.habits.map { if (it.id == habit.id) it.copy(logs = logs) else it })
    return next to habit.name
}
