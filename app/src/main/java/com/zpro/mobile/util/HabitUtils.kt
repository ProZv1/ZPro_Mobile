package com.zpro.mobile.util

import com.zpro.mobile.data.model.Habit
import kotlin.math.min
import kotlin.math.roundToInt

/** Ported from `components/habits/HabitCard.tsx`'s free functions — shared by analytics and the habit card. */
object HabitUtils {

    fun computeHabitStreak(habit: Habit, todayISO: String): Int {
        var streak = 0
        var cursor = todayISO
        if (habit.logs[cursor]?.completed != true) {
            cursor = DateUtils.addDaysISO(cursor, -1)
        }
        while (habit.logs[cursor]?.completed == true) {
            streak += 1
            cursor = DateUtils.addDaysISO(cursor, -1)
            if (streak > 365) break
        }
        return streak
    }

    fun computeHabitRate(habit: Habit, todayISO: String): Int {
        var done = 0
        for (i in -29..0) {
            val iso = DateUtils.addDaysISO(todayISO, i)
            if (habit.logs[iso]?.completed == true) done += 1
        }
        return min(100, ((done / 30.0) * 100).roundToInt())
    }

    /** Best streak across a habit's full history (not just the current run). */
    fun computeBestStreak(habit: Habit): Int {
        val dates = habit.logs.entries.filter { it.value.completed }.map { it.key }.sorted()
        if (dates.isEmpty()) return 0
        var best = 1
        var run = 1
        for (i in 1 until dates.size) {
            if (DateUtils.addDaysISO(dates[i - 1], 1) == dates[i]) {
                run += 1
                if (run > best) best = run
            } else {
                run = 1
            }
        }
        return best
    }
}
