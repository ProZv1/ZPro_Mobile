package com.zpro.mobile.util

import com.zpro.mobile.data.model.AppState

/**
 * What the original did on load and resume: focus moves to today and every rolling-deadline table
 * rolls forward. Returns the same instance when nothing changed, so callers can skip the write.
 */
fun AppState.refreshedFor(todayISO: String): AppState {
    val rolled = tables.map { DateUtils.rollForwardDeadlinesTable(it, todayISO) }
    val tablesChanged = rolled.indices.any { rolled[it] !== tables[it] }
    if (!tablesChanged && selectedFocusDate == todayISO) return this
    return copy(tables = if (tablesChanged) rolled else tables, selectedFocusDate = todayISO)
}
