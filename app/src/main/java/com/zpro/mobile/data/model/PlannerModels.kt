@file:OptIn(ExperimentalSerializationApi::class)

package com.zpro.mobile.data.model

import kotlinx.serialization.ExperimentalSerializationApi
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonNames

// ─── ZPro Desktop Core Planner & Habits Types ────────────────────────────────

@Serializable
enum class TaskStatus(val wireValue: String) {
    @SerialName("not_started") @JsonNames("NOT_STARTED") NOT_STARTED("not_started"),
    @SerialName("in_progress") @JsonNames("IN_PROGRESS") IN_PROGRESS("in_progress"),
    @SerialName("finished") @JsonNames("FINISHED") FINISHED("finished");

    companion object {
        fun fromWire(value: String): TaskStatus = entries.firstOrNull { it.wireValue == value } ?: NOT_STARTED
    }
}

@Serializable
enum class SessionSlot(val wireValue: String) {
    @SerialName("morning") @JsonNames("MORNING") MORNING("morning"), @SerialName("afternoon") @JsonNames("AFTERNOON") AFTERNOON("afternoon"), @SerialName("evening") @JsonNames("EVENING") EVENING("evening"), @SerialName("night") @JsonNames("NIGHT") NIGHT("night");

    companion object {
        fun fromWire(value: String): SessionSlot = entries.firstOrNull { it.wireValue == value } ?: MORNING
    }
}

@Serializable
enum class TableType(val wireValue: String) {
    @SerialName("cycle") @JsonNames("CYCLE") CYCLE("cycle"),
    @SerialName("weekly_overview") @JsonNames("WEEKLY_OVERVIEW") WEEKLY_OVERVIEW("weekly_overview"),
    @SerialName("rolling_deadlines") @JsonNames("ROLLING_DEADLINES") ROLLING_DEADLINES("rolling_deadlines"),
    @SerialName("classic_schedule") @JsonNames("CLASSIC_SCHEDULE") CLASSIC_SCHEDULE("classic_schedule");

    companion object {
        fun fromWire(value: String): TableType = entries.firstOrNull { it.wireValue == value } ?: CLASSIC_SCHEDULE
    }
}

@Serializable
data class PlannerTask(
    val id: String,
    val text: String,
    val status: TaskStatus,
    val createdAt: String,
)

@Serializable
data class EventTagChoice(
    val id: String,
    val label: String,
    val color: AccentColorKey,
    val builtIn: Boolean = false,
)

@Serializable
data class CellEventEntry(
    val id: String,
    val choiceId: String,
    val status: TaskStatus,
)

@Serializable
data class PlannerColumn(
    val id: String,
    val name: String,
    val color: AccentColorKey,
)

@Serializable
data class PlannerRow(
    val id: String,
    /**
     * - classic_schedule & rolling_deadlines: ISO YYYY-MM-DD
     * - cycle: step counter string ("1" .. "6")
     * - weekly_overview: empty string ""
     */
    val date: String,
    /** Optional custom day override; if null, auto-computed from ISO date. */
    val dayLabel: String? = null,
    /** columnId -> list of tasks in that cell (cycle, weekly_overview, classic_schedule). */
    val cells: Map<String, List<PlannerTask>> = emptyMap(),
    /** columnId -> list of selected event tag entries (rolling_deadlines). */
    val eventCells: Map<String, List<CellEventEntry>>? = null,
)

@Serializable
data class PlannerTable(
    val id: String,
    val type: TableType,
    val title: String,
    val subtitle: String? = null,
    /** Reference year/month when the user types bare day numbers like "12". */
    val baseYear: Int,
    val baseMonth: Int, // 1-12
    val showDayColumn: Boolean,
    val collapsed: Boolean = false,
    val columns: List<PlannerColumn> = emptyList(),
    val rows: List<PlannerRow> = emptyList(),
)

data class TableTypeMeta(
    val shortLabel: String,
    val shortLabelAr: String,
    val name: String,
    val nameAr: String,
    val description: String,
    val accentKey: AccentColorKey,
)

/** Static metadata map, equivalent to the original's `TABLE_TYPE_META` const. */
val TABLE_TYPE_META: Map<TableType, TableTypeMeta> = mapOf(
    TableType.CYCLE to TableTypeMeta(
        shortLabel = "Cycle 1–6",
        shortLabelAr = "دورة ١–٦",
        name = "Cycle / Step Planner (Days 1–6)",
        nameAr = "مخطط الدورات (أيام ١–٦)",
        description = "Numbered 1–6 step column in teal (no calendar dates) with coral subject columns and task status tracking.",
        accentKey = AccentColorKey.TEAL,
    ),
    TableType.WEEKLY_OVERVIEW to TableTypeMeta(
        shortLabel = "Weekly Overview",
        shortLabelAr = "نظرة أسبوعية",
        name = "Weekly Overview / Master Backlog",
        nameAr = "ملخص الأسبوع الشامل",
        description = "Compact 1-row summary across subjects with no Date/Day columns—see your entire week at a glance.",
        accentKey = AccentColorKey.VIOLET,
    ),
    TableType.ROLLING_DEADLINES to TableTypeMeta(
        shortLabel = "Rolling 7-Day",
        shortLabelAr = "مواعيد ٧ أيام",
        name = "Rolling 7-Day Deadlines & Events",
        nameAr = "جدول المواعيد المتجدد (٧ أيام)",
        description = "Auto-rolls forward every day (Row 1 is always Today) with color-coded Quiz, Assignment, Project & custom tag selectors.",
        accentKey = AccentColorKey.AMBER,
    ),
    TableType.CLASSIC_SCHEDULE to TableTypeMeta(
        shortLabel = "Classic 7-Day",
        shortLabelAr = "جدول ٧ أيام",
        name = "Classic 7-Day Schedule Table",
        nameAr = "جدول المذاكرة الأسبوعي الكلاسيكي",
        description = "Standard 7-day planner with Date, Day, daily tasks with progress statuses, and a 1-click Reset Dates button.",
        accentKey = AccentColorKey.SKY,
    ),
)

@Serializable
data class HabitCompletionEntry(
    val completed: Boolean,
    val session: SessionSlot,
    val completedAt: String,
)

@Serializable
data class Habit(
    val id: String,
    val name: String,
    val category: String,
    val color: AccentColorKey,
    val frequency: HabitFrequency,
    val weeklyTarget: Int, // 1..7
    val createdAt: String,
    /** YYYY-MM-DD -> completion record. */
    val logs: Map<String, HabitCompletionEntry> = emptyMap(),
)

@Serializable
enum class HabitFrequency(val wireValue: String) {
    @SerialName("daily") @JsonNames("DAILY") DAILY("daily"), @SerialName("weekly") @JsonNames("WEEKLY") WEEKLY("weekly");

    companion object {
        fun fromWire(value: String): HabitFrequency = entries.firstOrNull { it.wireValue == value } ?: DAILY
    }
}

enum class FocusItemKind { TASK, EVENT }

data class ExtractedFocusItem(
    val kind: FocusItemKind,
    val tableId: String,
    val tableTitle: String,
    val tableType: TableType,
    val rowId: String,
    val columnId: String,
    val subjectName: String,
    val subjectColor: AccentColorKey,
    val itemId: String,
    val text: String,
    val status: TaskStatus,
    val eventColor: AccentColorKey? = null,
)
