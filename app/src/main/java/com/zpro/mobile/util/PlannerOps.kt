package com.zpro.mobile.util

import com.zpro.mobile.data.model.AccentColorKey
import com.zpro.mobile.data.model.AppState
import com.zpro.mobile.data.model.CellEventEntry
import com.zpro.mobile.data.model.EventTagChoice
import com.zpro.mobile.data.model.PlannerColumn
import com.zpro.mobile.data.model.PlannerRow
import com.zpro.mobile.data.model.PlannerTable
import com.zpro.mobile.data.model.PlannerTask
import com.zpro.mobile.data.model.TableType
import com.zpro.mobile.data.model.TaskStatus
import java.time.LocalDate
import java.util.UUID

/**
 * Every planner mutation, as pure `AppState -> AppState` functions ported from
 * `AppDataContext.tsx`. Callers persist the result through `WorkspaceRepository.updateAppState`.
 */
object PlannerOps {

    private fun uid(prefix: String) = "$prefix-${UUID.randomUUID()}"

    /** Port of `buildTableFromTemplate`: same default subjects, titles and row shapes. */
    fun buildTable(type: TableType, title: String, subtitle: String, existingCount: Int, todayISO: String): PlannerTable {
        val today = DateUtils.parseISODate(todayISO) ?: LocalDate.now()
        val columns = listOf("CO", "Software Eng", "Web", "ODE", "Probability", "Japanese")
            .map { PlannerColumn(uid("col"), it, AccentColorKey.CORAL) }
        val n = existingCount + 1
        val (defaultTitle, defaultSubtitle) = when (type) {
            TableType.CYCLE -> "Cycle / Step Planner #$n" to "Sequential study sprint steps 1–6"
            TableType.WEEKLY_OVERVIEW -> "Weekly Overview #$n" to "Master backlog across subjects"
            TableType.ROLLING_DEADLINES ->
                "Rolling 7-Day Deadlines #$n" to "Auto-rolls daily • Tap any cell to tag Quiz, Assignment or Project"
            TableType.CLASSIC_SCHEDULE -> "Classic 7-Day Schedule #$n" to "Daily tasks synced with Today’s Focus"
        }
        val dates = when (type) {
            TableType.CYCLE -> (1..6).map { it.toString() } // step numbers, never calendar dates
            TableType.WEEKLY_OVERVIEW -> listOf("")
            else -> (0 until 7).map { DateUtils.addDaysISO(todayISO, it) }
        }
        return PlannerTable(
            id = uid("tbl"),
            type = type,
            title = title.trim().ifEmpty { defaultTitle },
            subtitle = subtitle.trim().ifEmpty { defaultSubtitle },
            baseYear = today.year,
            baseMonth = today.monthValue,
            showDayColumn = type == TableType.CLASSIC_SCHEDULE || type == TableType.ROLLING_DEADLINES,
            columns = columns,
            rows = dates.map { emptyRow(type, columns, it) },
        )
    }

    private fun emptyRow(type: TableType, columns: List<PlannerColumn>, date: String) = PlannerRow(
        id = uid("row"),
        date = date,
        cells = columns.associate { it.id to emptyList<PlannerTask>() },
        eventCells = if (type == TableType.ROLLING_DEADLINES) {
            columns.associate { it.id to emptyList<CellEventEntry>() }
        } else null,
    )

    private fun AppState.table(id: String, change: (PlannerTable) -> PlannerTable) =
        copy(tables = tables.map { if (it.id == id) change(it) else it })

    private fun AppState.row(tableId: String, rowId: String, change: (PlannerRow) -> PlannerRow) =
        table(tableId) { t -> t.copy(rows = t.rows.map { if (it.id == rowId) change(it) else it }) }

    fun addTable(state: AppState, table: PlannerTable) = state.copy(tables = state.tables + table)

    fun deleteTable(state: AppState, tableId: String) = state.copy(tables = state.tables.filterNot { it.id == tableId })

    fun renameTable(state: AppState, tableId: String, title: String) =
        if (title.isBlank()) state else state.table(tableId) { it.copy(title = title.trim()) }

    fun toggleCollapsed(state: AppState, tableId: String) = state.table(tableId) { it.copy(collapsed = !it.collapsed) }

    fun clearTable(state: AppState, tableId: String) = state.table(tableId) { t ->
        t.copy(rows = t.rows.map { r ->
            val empty = emptyRow(t.type, t.columns, r.date)
            r.copy(cells = empty.cells, eventCells = empty.eventCells)
        })
    }

    /** Moves a classic table's rows to today onwards, keeping their tasks. */
    fun resetClassicDates(state: AppState, tableId: String, todayISO: String) = state.table(tableId) { t ->
        if (t.type != TableType.CLASSIC_SCHEDULE) return@table t
        val today = DateUtils.parseISODate(todayISO) ?: LocalDate.now()
        t.copy(
            baseYear = today.year,
            baseMonth = today.monthValue,
            rows = t.rows.mapIndexed { i, r -> r.copy(date = DateUtils.addDaysISO(todayISO, i), dayLabel = null) },
        )
    }

    // ─── Columns ──────────────────────────────────────────────────────────────

    fun addColumn(state: AppState, tableId: String, name: String, color: AccentColorKey): AppState {
        if (name.isBlank()) return state
        val id = uid("col")
        return state.table(tableId) { t ->
            t.copy(
                columns = t.columns + PlannerColumn(id, name.trim(), color),
                rows = t.rows.map { r ->
                    r.copy(
                        cells = r.cells + (id to emptyList()),
                        eventCells = if (t.type == TableType.ROLLING_DEADLINES) {
                            r.eventCells.orEmpty() + (id to emptyList())
                        } else r.eventCells,
                    )
                },
            )
        }
    }

    fun updateColumn(state: AppState, tableId: String, columnId: String, name: String, color: AccentColorKey) =
        if (name.isBlank()) state else state.table(tableId) { t ->
            t.copy(columns = t.columns.map { if (it.id == columnId) it.copy(name = name.trim(), color = color) else it })
        }

    fun deleteColumn(state: AppState, tableId: String, columnId: String) = state.table(tableId) { t ->
        t.copy(
            columns = t.columns.filterNot { it.id == columnId },
            rows = t.rows.map { it.copy(cells = it.cells - columnId, eventCells = it.eventCells?.minus(columnId)) },
        )
    }

    // ─── Rows (cycle steps) ───────────────────────────────────────────────────

    /** Numbers the new step after the highest one, so deleting a step never creates a duplicate. */
    fun addStep(state: AppState, tableId: String) = state.table(tableId) { t ->
        val next = when (t.type) {
            TableType.CYCLE -> ((t.rows.mapNotNull { it.date.toIntOrNull() }.maxOrNull() ?: 0) + 1).toString()
            TableType.WEEKLY_OVERVIEW -> ""
            else -> return@table t
        }
        t.copy(rows = t.rows + emptyRow(t.type, t.columns, next))
    }

    fun renameStep(state: AppState, tableId: String, rowId: String, label: String) =
        if (label.isBlank()) state else state.row(tableId, rowId) { it.copy(date = label.trim()) }

    fun deleteRow(state: AppState, tableId: String, rowId: String) =
        state.table(tableId) { t -> t.copy(rows = t.rows.filterNot { it.id == rowId }) }

    // ─── Tasks ────────────────────────────────────────────────────────────────

    private fun AppState.tasks(t: String, r: String, c: String, change: (List<PlannerTask>) -> List<PlannerTask>) =
        row(t, r) { it.copy(cells = it.cells + (c to change(it.cells[c].orEmpty()))) }

    fun addTask(state: AppState, tableId: String, rowId: String, columnId: String, text: String, createdAt: String) =
        if (text.isBlank()) state else state.tasks(tableId, rowId, columnId) {
            it + PlannerTask(uid("task"), text.trim(), TaskStatus.NOT_STARTED, createdAt)
        }

    fun updateTask(state: AppState, tableId: String, rowId: String, columnId: String, taskId: String, change: (PlannerTask) -> PlannerTask) =
        state.tasks(tableId, rowId, columnId) { list -> list.map { if (it.id == taskId) change(it) else it } }

    fun deleteTask(state: AppState, tableId: String, rowId: String, columnId: String, taskId: String) =
        state.tasks(tableId, rowId, columnId) { list -> list.filterNot { it.id == taskId } }

    // ─── Rolling-deadline events and tags ─────────────────────────────────────

    private fun AppState.events(t: String, r: String, c: String, change: (List<CellEventEntry>) -> List<CellEventEntry>) =
        row(t, r) { row ->
            val all = row.eventCells.orEmpty()
            row.copy(eventCells = all + (c to change(all[c].orEmpty())))
        }

    /** Adds the tag to the cell, or removes it if the cell already has it. */
    fun toggleEvent(state: AppState, tableId: String, rowId: String, columnId: String, choiceId: String) =
        state.events(tableId, rowId, columnId) { list ->
            if (list.any { it.choiceId == choiceId }) list.filterNot { it.choiceId == choiceId }
            else list + CellEventEntry(uid("ev"), choiceId, TaskStatus.NOT_STARTED)
        }

    fun setEventStatus(state: AppState, tableId: String, rowId: String, columnId: String, entryId: String, status: TaskStatus) =
        state.events(tableId, rowId, columnId) { list -> list.map { if (it.id == entryId) it.copy(status = status) else it } }

    fun addTagChoice(state: AppState, label: String, color: AccentColorKey) =
        if (label.isBlank()) state
        else state.copy(eventTagChoices = state.eventTagChoices + EventTagChoice(uid("tag"), label.trim(), color))

    /** Built-in tags stay; deleting a custom one also removes it from every cell. */
    fun deleteTagChoice(state: AppState, choiceId: String): AppState {
        if (state.eventTagChoices.none { it.id == choiceId && !it.builtIn }) return state
        return state.copy(
            eventTagChoices = state.eventTagChoices.filterNot { it.id == choiceId },
            tables = state.tables.map { t ->
                t.copy(rows = t.rows.map { r ->
                    r.copy(eventCells = r.eventCells?.mapValues { (_, list) -> list.filterNot { it.choiceId == choiceId } })
                })
            },
        )
    }
}
