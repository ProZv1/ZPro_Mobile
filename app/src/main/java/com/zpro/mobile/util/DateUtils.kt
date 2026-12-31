package com.zpro.mobile.util

import com.zpro.mobile.data.model.CellEventEntry
import com.zpro.mobile.data.model.EventTagChoice
import com.zpro.mobile.data.model.ExtractedFocusItem
import com.zpro.mobile.data.model.FocusItemKind
import com.zpro.mobile.data.model.PlannerRow
import com.zpro.mobile.data.model.PlannerTable
import com.zpro.mobile.data.model.SessionSlot
import com.zpro.mobile.data.model.TableType
import java.time.DayOfWeek
import java.time.LocalDate
import java.time.LocalTime
import java.time.format.TextStyle
import java.util.Locale

/**
 * Date handling ported from `dateUtils.ts`. The original hand-rolled every bit of calendar math
 * on top of JS `Date` (manual month-overflow checks, string padding, etc.); here `java.time.LocalDate`
 * does all of that natively and correctly (including leap years, month-length edge cases), so this
 * file is mostly a thin, well-tested adapter rather than a reimplementation of calendar logic.
 */
object DateUtils {

    val SHORT_MONTHS = listOf("Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec")
    private val SHORT_DAYS_FULL = listOf("Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday")

    private val ISO_RE = Regex("""^(\d{4})-(\d{1,2})-(\d{1,2})$""")
    private val SLASH_RE = Regex("""^(\d{1,2})[/-](\d{1,2})(?:[/-](\d{2,4}))?$""")
    private val BARE_DAY_RE = Regex("""^\d{1,2}$""")

    fun toISODate(date: LocalDate): String = date.toString() // LocalDate's ISO format is already YYYY-MM-DD

    fun getTodayISO(): String = toISODate(LocalDate.now())

    /** Returns null for a syntactically or calendrically invalid date, mirroring the original's rollover check. */
    fun parseISODate(iso: String): LocalDate? {
        val m = ISO_RE.find(iso.trim()) ?: return null
        val (y, mo, d) = m.destructured
        return runCatching { LocalDate.of(y.toInt(), mo.toInt(), d.toInt()) }.getOrNull()
    }

    fun addDaysISO(iso: String, delta: Int): String {
        val base = parseISODate(iso) ?: LocalDate.now()
        return toISODate(base.plusDays(delta.toLong()))
    }

    fun getWeekdayName(iso: String): String {
        val dt = parseISODate(iso) ?: return ""
        // java.time's Sunday=7; the original 0-indexes from Sunday, so remap for the lookup list.
        return SHORT_DAYS_FULL[dt.dayOfWeek.value % 7]
    }

    fun formatShortDate(iso: String): String {
        val dt = parseISODate(iso) ?: return iso
        return "${dt.dayOfMonth} ${SHORT_MONTHS[dt.monthValue - 1]}"
    }

    fun formatFriendlyDate(iso: String): String {
        val dt = parseISODate(iso) ?: return iso
        return "${getWeekdayName(iso)}, ${dt.dayOfMonth} ${SHORT_MONTHS[dt.monthValue - 1]} ${dt.year}"
    }

    /**
     * Smart date normalizer. Understands:
     *  - ISO "2026-12-13"
     *  - Bare day number "1".."31" (uses reference year & month)
     *  - Slash/dash dates "12/12" or "12/12/2026"
     *  - Month name dates "12 Dec" or "Dec 12"
     */
    fun normalizeRowDate(raw: String, baseYear: Int, baseMonth: Int): String? {
        val trimmed = raw.trim()
        if (trimmed.isEmpty()) return null

        parseISODate(trimmed)?.let { return toISODate(it) }

        if (BARE_DAY_RE.matches(trimmed)) {
            val day = trimmed.toInt()
            if (day !in 1..31) return null
            val dt = runCatching { LocalDate.of(baseYear, baseMonth, day) }.getOrNull() ?: return null
            return toISODate(dt)
        }

        SLASH_RE.find(trimmed)?.let { m ->
            val (aStr, bStr, yStr) = m.destructured
            val a = aStr.toInt()
            val b = bStr.toInt()
            var y = if (yStr.isNotEmpty()) yStr.toInt() else baseYear
            if (y < 100) y += 2000
            val day = if (a > 12) a else if (b > 12) b else a
            val month = if (a > 12) b else if (b > 12) a else b
            val dt = runCatching { LocalDate.of(y, month, day) }.getOrNull()
            if (dt != null) return toISODate(dt)
        }

        val lower = trimmed.lowercase()
        for (i in SHORT_MONTHS.indices) {
            val mName = SHORT_MONTHS[i].lowercase()
            if (lower.contains(mName)) {
                val dayMatch = Regex("""\b(\d{1,2})\b""").find(lower)
                val yearMatch = Regex("""\b(20\d{2})\b""").find(lower)
                if (dayMatch != null) {
                    val y = yearMatch?.groupValues?.get(1)?.toInt() ?: baseYear
                    val d = dayMatch.groupValues[1].toInt()
                    val dt = runCatching { LocalDate.of(y, i + 1, d) }.getOrNull()
                    if (dt != null) return toISODate(dt)
                }
            }
        }
        return null
    }

    /** Formats a row date as "DD Mon" (e.g., "12 Dec") in the teal Date column. */
    fun formatTableDateCell(raw: String, baseYear: Int, baseMonth: Int): String {
        val iso = normalizeRowDate(raw, baseYear, baseMonth) ?: return raw
        val dt = parseISODate(iso) ?: return raw
        return "${dt.dayOfMonth} ${SHORT_MONTHS[dt.monthValue - 1]}"
    }

    /**
     * Auto-rolls forward a Rolling 7-Day Deadlines & Events table so Row 1 is always [todayISO]
     * and Rows 2..7 are the next 6 consecutive days. Old dates drop off; matching future dates
     * preserve all their selected tags.
     */
    fun rollForwardDeadlinesTable(table: PlannerTable, todayISO: String): PlannerTable {
        if (table.type != TableType.ROLLING_DEADLINES) return table

        val targetDates = (0 until 7).map { addDaysISO(todayISO, it) }

        val alreadyAligned = table.rows.size == 7 &&
            table.rows.withIndex().all { (idx, r) ->
                normalizeRowDate(r.date, table.baseYear, table.baseMonth) == targetDates[idx]
            }
        if (alreadyAligned) return table

        val byDate = linkedMapOf<String, PlannerRow>()
        for (row in table.rows) {
            val norm = normalizeRowDate(row.date, table.baseYear, table.baseMonth)
            if (norm != null && !byDate.containsKey(norm)) byDate[norm] = row
        }

        val todayDt = parseISODate(todayISO) ?: LocalDate.now()
        val nextRows = targetDates.map { iso ->
            val existing = byDate[iso]
            if (existing != null) {
                val nextEventCells = (existing.eventCells ?: emptyMap()).toMutableMap()
                for (c in table.columns) nextEventCells.putIfAbsent(c.id, emptyList())
                existing.copy(date = iso, dayLabel = null, eventCells = nextEventCells)
            } else {
                val emptyCells = table.columns.associate { it.id to emptyList<com.zpro.mobile.data.model.PlannerTask>() }
                val emptyEvents = table.columns.associate { it.id to emptyList<CellEventEntry>() }
                PlannerRow(id = "roll-${table.id}-$iso", date = iso, cells = emptyCells, eventCells = emptyEvents)
            }
        }

        return table.copy(baseYear = todayDt.year, baseMonth = todayDt.monthValue, rows = nextRows)
    }

    /**
     * Today's Focus Auto-Extractor: scans Classic 7-Day Schedule and Rolling 7-Day Deadlines
     * tables, matches normalized dates against [targetDateISO], and returns live-synced items.
     */
    fun extractItemsForDate(
        tables: List<PlannerTable>,
        targetDateISO: String,
        eventTagChoices: List<EventTagChoice>,
    ): List<ExtractedFocusItem> {
        val results = mutableListOf<ExtractedFocusItem>()
        val choiceMap = eventTagChoices.associateBy { it.id }

        for (table in tables) {
            if (table.type == TableType.CYCLE || table.type == TableType.WEEKLY_OVERVIEW) continue

            for (row in table.rows) {
                val resolvedISO = normalizeRowDate(row.date, table.baseYear, table.baseMonth)
                if (resolvedISO != targetDateISO) continue

                if (table.type == TableType.ROLLING_DEADLINES) {
                    for (col in table.columns) {
                        val entries = row.eventCells?.get(col.id).orEmpty()
                        for (entry in entries) {
                            val choice = choiceMap[entry.choiceId] ?: continue
                            results += ExtractedFocusItem(
                                kind = FocusItemKind.EVENT,
                                tableId = table.id,
                                tableTitle = table.title,
                                tableType = table.type,
                                rowId = row.id,
                                columnId = col.id,
                                subjectName = col.name,
                                subjectColor = col.color,
                                itemId = entry.id,
                                text = choice.label,
                                status = entry.status,
                                eventColor = choice.color,
                            )
                        }
                    }
                } else {
                    for (col in table.columns) {
                        val tasks = row.cells[col.id].orEmpty()
                        for (task in tasks) {
                            results += ExtractedFocusItem(
                                kind = FocusItemKind.TASK,
                                tableId = table.id,
                                tableTitle = table.title,
                                tableType = table.type,
                                rowId = row.id,
                                columnId = col.id,
                                subjectName = col.name,
                                subjectColor = col.color,
                                itemId = task.id,
                                text = task.text,
                                status = task.status,
                            )
                        }
                    }
                }
            }
        }
        return results
    }

    /** Finds all Classic Schedule rows matching [targetDateISO] so quick-add syncs back to the planner. */
    fun findMatchingTaskRowsForDate(
        tables: List<PlannerTable>,
        targetDateISO: String,
    ): List<Pair<PlannerTable, String>> {
        val matches = mutableListOf<Pair<PlannerTable, String>>()
        for (table in tables) {
            if (table.type != TableType.CLASSIC_SCHEDULE) continue
            for (row in table.rows) {
                if (normalizeRowDate(row.date, table.baseYear, table.baseMonth) == targetDateISO) {
                    matches += table to row.id
                }
            }
        }
        return matches
    }

    fun getCurrentSessionSlot(now: LocalTime = LocalTime.now()): SessionSlot {
        val h = now.hour
        return when {
            h in 5..11 -> SessionSlot.MORNING
            h in 12..16 -> SessionSlot.AFTERNOON
            h in 17..20 -> SessionSlot.EVENING
            else -> SessionSlot.NIGHT
        }
    }
}
