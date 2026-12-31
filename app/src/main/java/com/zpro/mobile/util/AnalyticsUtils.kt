package com.zpro.mobile.util

import com.zpro.mobile.data.model.AccentColorKey
import com.zpro.mobile.data.model.DailyMacroGoal
import com.zpro.mobile.data.model.FoodLogEntry
import com.zpro.mobile.data.model.Habit
import com.zpro.mobile.data.model.HabitFrequency
import com.zpro.mobile.data.model.PlannerTable
import com.zpro.mobile.data.model.SessionSlot
import com.zpro.mobile.data.model.TableType
import com.zpro.mobile.data.model.TaskStatus
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

data class ChartBucket(val key: String, val label: String, val value: Int, val iso: String? = null)

data class DaySessionDatum(val slot: SessionSlot, val count: Int, val range: String)

data class HabitWeeklyItem(
    val id: String,
    val name: String,
    val color: AccentColorKey,
    val done: Int,
    val target: Int,
    val pct: Int,
)

enum class HeatmapLevel { L0, L1, L2, L3, L4 }

data class HeatmapCell(val iso: String, val count: Int, val total: Int, val level: HeatmapLevel)

data class DayPoint(val key: String, val iso: String, val label: String, val rate: Int, val calories: Int)

data class DayStats(
    val completed: Int,
    val total: Int,
    val rate: Int,
    val todayCalories: Int,
    val sessionData: List<DaySessionDatum>,
)

data class WeekStats(val avgRate: Int, val days: List<DayPoint>, val habitBreakdown: List<HabitWeeklyItem>)

data class MonthStats(val avgRate: Int, val totalCheckins: Int, val activeDays: Int, val points: List<DayPoint>)

data class YearStats(val year: Int, val totalYearCheckins: Int, val monthlyData: List<ChartBucket>, val weeks: List<List<HeatmapCell>>)

data class TableTypeBreakdown(val type: TableType, val done: Int, val total: Int, val pct: Int)

data class PlannerStats(val done: Int, val total: Int, val pct: Int, val byTableType: List<TableTypeBreakdown>)

data class AnalyticsSnapshot(
    val todayISO: String,
    val bestStreak: Int,
    val dayStats: DayStats,
    val weekStats: WeekStats,
    val monthStats: MonthStats,
    val yearStats: YearStats,
    val plannerStats: PlannerStats,
)

object AnalyticsUtils {

    private val SESSION_RANGES = mapOf(
        SessionSlot.MORNING to "06:00–12:00",
        SessionSlot.AFTERNOON to "12:00–17:00",
        SessionSlot.EVENING to "17:00–21:00",
        SessionSlot.NIGHT to "21:00–06:00",
    )
    private val SHORT_DAYS = listOf("Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat")

    fun computeAnalyticsSnapshot(
        allLogEntries: List<FoodLogEntry>,
        habits: List<Habit>,
        tables: List<PlannerTable>,
        todayISO: String = DateUtils.getTodayISO(),
    ): AnalyticsSnapshot {
        val kcalByDate = mutableMapOf<String, Double>()
        for (entry in allLogEntries) {
            kcalByDate[entry.logDate] = (kcalByDate[entry.logDate] ?: 0.0) + entry.calories
        }

        val totalHabits = habits.size
        val denom = max(1, totalHabits)

        var bestStreak = 0
        for (h in habits) {
            val cur = HabitUtils.computeHabitStreak(h, todayISO)
            val hist = HabitUtils.computeBestStreak(h)
            bestStreak = maxOf(bestStreak, cur, hist)
        }

        // Day stats
        val slots = listOf(SessionSlot.MORNING, SessionSlot.AFTERNOON, SessionSlot.EVENING, SessionSlot.NIGHT)
        val dayCompleted = habits.count { it.logs[todayISO]?.completed == true }
        val dayRate = if (totalHabits > 0) ((dayCompleted.toDouble() / totalHabits) * 100).roundToInt() else 0
        val sessionData = slots.map { slot ->
            DaySessionDatum(
                slot = slot,
                range = SESSION_RANGES.getValue(slot),
                count = habits.count {
                    it.logs[todayISO]?.completed == true && (it.logs[todayISO]?.session ?: SessionSlot.MORNING) == slot
                },
            )
        }

        // Week stats (7 days ending today)
        val weekDays = (-6..0).map { i ->
            val iso = DateUtils.addDaysISO(todayISO, i)
            val dt = DateUtils.parseISODate(iso)
            val label = if (dt != null) SHORT_DAYS[dt.dayOfWeek.value % 7] else iso.takeLast(iso.length - 5)
            val done = habits.count { it.logs[iso]?.completed == true }
            DayPoint(
                key = iso, iso = iso, label = label,
                rate = if (totalHabits > 0) ((done.toDouble() / totalHabits) * 100).roundToInt() else 0,
                calories = (kcalByDate[iso] ?: 0.0).roundToInt(),
            )
        }
        val weekAvgRate = (weekDays.sumOf { it.rate } / max(1, weekDays.size).toDouble()).roundToInt()
        val habitBreakdown = habits.map { h ->
            val done = weekDays.count { d -> h.logs[d.iso]?.completed == true }
            val target = if (h.frequency == HabitFrequency.DAILY) 7 else max(1, h.weeklyTarget)
            HabitWeeklyItem(
                id = h.id, name = h.name, color = h.color, done = done, target = target,
                pct = min(100, ((done.toDouble() / target) * 100).roundToInt()),
            )
        }

        // Month stats (30 days ending today)
        var monthCheckins = 0
        var monthActiveDays = 0
        val monthPoints = (-29..0).map { i ->
            val iso = DateUtils.addDaysISO(todayISO, i)
            val done = habits.count { it.logs[iso]?.completed == true }
            if (done > 0) monthActiveDays += 1
            monthCheckins += done
            DayPoint(
                key = iso, iso = iso, label = iso.substring(8, 10).toInt().toString(),
                rate = if (totalHabits > 0) ((done.toDouble() / totalHabits) * 100).roundToInt() else 0,
                calories = (kcalByDate[iso] ?: 0.0).roundToInt(),
            )
        }
        val monthAvgRate = (monthPoints.sumOf { it.rate } / max(1, monthPoints.size).toDouble()).roundToInt()

        // Year stats (12 months + 52-week heatmap)
        val year = todayISO.take(4).toIntOrNull() ?: java.time.LocalDate.now().year
        val monthlyData = (0 until 12).map { m ->
            val prefix = "$year-${(m + 1).toString().padStart(2, '0')}"
            val daysInMonth = java.time.YearMonth.of(year, m + 1).lengthOfMonth()
            var sumRates = 0.0
            for (d in 1..daysInMonth) {
                val iso = "$prefix-${d.toString().padStart(2, '0')}"
                val done = habits.count { it.logs[iso]?.completed == true }
                sumRates += if (totalHabits > 0) (done.toDouble() / denom) * 100 else 0.0
            }
            ChartBucket(
                key = prefix,
                label = DateUtils.SHORT_MONTHS.getOrElse(m) { (m + 1).toString() },
                value = (sumRates / max(1, daysInMonth)).roundToInt(),
            )
        }

        var totalYearCheckins = 0
        val startIso = DateUtils.addDaysISO(todayISO, -(52 * 7 - 1))
        var cursor = startIso
        val weeks = (0 until 52).map {
            val col = (0 until 7).map {
                val count = habits.count { h -> h.logs[cursor]?.completed == true }
                totalYearCheckins += count
                val ratio = if (totalHabits > 0) count.toDouble() / totalHabits else 0.0
                val level = when {
                    count == 0 -> HeatmapLevel.L0
                    ratio <= 0.25 -> HeatmapLevel.L1
                    ratio <= 0.5 -> HeatmapLevel.L2
                    ratio <= 0.75 -> HeatmapLevel.L3
                    else -> HeatmapLevel.L4
                }
                val cell = HeatmapCell(iso = cursor, count = count, total = totalHabits, level = level)
                cursor = DateUtils.addDaysISO(cursor, 1)
                cell
            }
            col
        }

        // Planner breakdown
        var plannerDone = 0
        var plannerTotal = 0
        val tableTypeMap = linkedMapOf(
            TableType.CYCLE to (0 to 0),
            TableType.WEEKLY_OVERVIEW to (0 to 0),
            TableType.ROLLING_DEADLINES to (0 to 0),
            TableType.CLASSIC_SCHEDULE to (0 to 0),
        )
        for (tbl in tables) {
            var (tDone, tTotal) = tableTypeMap.getValue(tbl.type)
            for (row in tbl.rows) {
                for (col in tbl.columns) {
                    if (tbl.type == TableType.ROLLING_DEADLINES) {
                        val evs = row.eventCells?.get(col.id).orEmpty()
                        val done = evs.count { it.status == TaskStatus.FINISHED }
                        tTotal += evs.size; tDone += done
                        plannerTotal += evs.size; plannerDone += done
                    } else {
                        val tasks = row.cells[col.id].orEmpty()
                        val done = tasks.count { it.status == TaskStatus.FINISHED }
                        tTotal += tasks.size; tDone += done
                        plannerTotal += tasks.size; plannerDone += done
                    }
                }
            }
            tableTypeMap[tbl.type] = tDone to tTotal
        }
        val byTableType = tableTypeMap.map { (type, pair) ->
            val (done, total) = pair
            TableTypeBreakdown(type, done, total, if (total > 0) ((done.toDouble() / total) * 100).roundToInt() else 0)
        }

        return AnalyticsSnapshot(
            todayISO = todayISO,
            bestStreak = bestStreak,
            dayStats = DayStats(
                completed = dayCompleted, total = totalHabits, rate = dayRate,
                todayCalories = (kcalByDate[todayISO] ?: 0.0).roundToInt(), sessionData = sessionData,
            ),
            weekStats = WeekStats(weekAvgRate, weekDays, habitBreakdown),
            monthStats = MonthStats(monthAvgRate, monthCheckins, monthActiveDays, monthPoints),
            yearStats = YearStats(year, totalYearCheckins, monthlyData, weeks),
            plannerStats = PlannerStats(
                done = plannerDone, total = plannerTotal,
                pct = if (plannerTotal > 0) ((plannerDone.toDouble() / plannerTotal) * 100).roundToInt() else 0,
                byTableType = byTableType,
            ),
        )
    }
}
