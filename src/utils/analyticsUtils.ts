import { addDaysISO, getTodayISO, parseISODate, SHORT_MONTHS } from './dateUtils';
import { computeHabitStreak } from '../components/habits/HabitCard';
import type {
  AccentColorKey,
  DailyMacroGoal,
  FoodLogEntry,
  Habit,
  PlannerTable,
  SessionSlot,
  TableType,
} from '../types/models';

export type AnalyticsTimeframe = 'day' | 'week' | 'month' | 'year';

export interface ChartBucket {
  key: string;
  label: string;
  value: number;
  iso?: string;
}

export interface DaySessionDatum {
  slot: SessionSlot;
  count: number;
  range: string;
}

export interface HabitWeeklyItem {
  id: string;
  name: string;
  color: AccentColorKey;
  done: number;
  target: number;
  pct: number;
}

export interface HeatmapCell {
  iso: string;
  count: number;
  total: number;
  level: 0 | 1 | 2 | 3 | 4;
}

export interface AnalyticsSnapshot {
  todayISO: string;
  bestStreak: number;
  dayStats: {
    completed: number;
    total: number;
    rate: number;
    todayCalories: number;
    sessionData: DaySessionDatum[];
  };
  weekStats: {
    avgRate: number;
    days: Array<{ key: string; iso: string; label: string; rate: number; calories: number }>;
    habitBreakdown: HabitWeeklyItem[];
  };
  monthStats: {
    avgRate: number;
    totalCheckins: number;
    activeDays: number;
    points: Array<{ key: string; iso: string; label: string; rate: number; calories: number }>;
  };
  yearStats: {
    year: number;
    totalYearCheckins: number;
    monthlyData: ChartBucket[];
    weeks: HeatmapCell[][];
  };
  plannerStats: {
    done: number;
    total: number;
    pct: number;
    byTableType: Array<{ type: TableType; done: number; total: number; pct: number }>;
  };
}

const SESSION_RANGES: Record<SessionSlot, string> = {
  morning: '06:00–12:00',
  afternoon: '12:00–17:00',
  evening: '17:00–21:00',
  night: '21:00–06:00',
};

const SHORT_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function computeBestStreak(habit: Habit): number {
  const dates = Object.keys(habit.logs)
    .filter((d) => habit.logs[d]?.completed)
    .sort();
  if (dates.length === 0) return 0;
  let best = 1;
  let run = 1;
  for (let i = 1; i < dates.length; i += 1) {
    if (addDaysISO(dates[i - 1], 1) === dates[i]) {
      run += 1;
      if (run > best) best = run;
    } else {
      run = 1;
    }
  }
  return best;
}

export function computeAnalyticsSnapshot(params: {
  allLogEntries: FoodLogEntry[];
  dailyMacroGoal: DailyMacroGoal;
  habits: Habit[];
  tables: PlannerTable[];
  todayISO?: string;
}): AnalyticsSnapshot {
  const { allLogEntries, habits, tables, todayISO = getTodayISO() } = params;

  const kcalByDate = new Map<string, number>();
  for (const entry of allLogEntries) {
    kcalByDate.set(
      entry.logDate,
      (kcalByDate.get(entry.logDate) ?? 0) + (Number(entry.calories) || 0)
    );
  }

  const totalHabits = habits.length;
  const denom = Math.max(1, totalHabits);

  // Best streak across habits (max of current & historical)
  let bestStreak = 0;
  for (const h of habits) {
    const cur = computeHabitStreak(h, todayISO);
    const hist = computeBestStreak(h);
    bestStreak = Math.max(bestStreak, cur, hist);
  }

  // Day Stats
  const slots: SessionSlot[] = ['morning', 'afternoon', 'evening', 'night'];
  const dayCompleted = habits.filter((h) => h.logs[todayISO]?.completed).length;
  const dayRate = totalHabits > 0 ? Math.round((dayCompleted / totalHabits) * 100) : 0;
  const sessionData: DaySessionDatum[] = slots.map((slot) => ({
    slot,
    range: SESSION_RANGES[slot],
    count: habits.filter(
      (h) => h.logs[todayISO]?.completed && (h.logs[todayISO]?.session ?? 'morning') === slot
    ).length,
  }));

  // Week Stats (7 days ending today)
  const weekDays: Array<{
    key: string;
    iso: string;
    label: string;
    rate: number;
    calories: number;
  }> = [];
  for (let i = -6; i <= 0; i += 1) {
    const iso = addDaysISO(todayISO, i);
    const dt = parseISODate(iso);
    const label = dt ? SHORT_DAYS[dt.getDay()] : iso.slice(5);
    const done = habits.filter((h) => h.logs[iso]?.completed).length;
    weekDays.push({
      key: iso,
      iso,
      label,
      rate: totalHabits > 0 ? Math.round((done / totalHabits) * 100) : 0,
      calories: Math.round(kcalByDate.get(iso) ?? 0),
    });
  }
  const weekAvgRate = Math.round(
    weekDays.reduce((s, d) => s + d.rate, 0) / Math.max(1, weekDays.length)
  );
  const habitBreakdown: HabitWeeklyItem[] = habits.map((h) => {
    let done = 0;
    for (const d of weekDays) {
      if (h.logs[d.iso]?.completed) done += 1;
    }
    const target = h.frequency === 'daily' ? 7 : Math.max(1, h.weeklyTarget);
    return {
      id: h.id,
      name: h.name,
      color: h.color,
      done,
      target,
      pct: Math.min(100, Math.round((done / target) * 100)),
    };
  });

  // Month Stats (30 days ending today)
  const monthPoints: Array<{
    key: string;
    iso: string;
    label: string;
    rate: number;
    calories: number;
  }> = [];
  let monthCheckins = 0;
  let monthActiveDays = 0;
  for (let i = -29; i <= 0; i += 1) {
    const iso = addDaysISO(todayISO, i);
    const done = habits.filter((h) => h.logs[iso]?.completed).length;
    if (done > 0) monthActiveDays += 1;
    monthCheckins += done;
    monthPoints.push({
      key: iso,
      iso,
      label: String(Number(iso.slice(8, 10))),
      rate: totalHabits > 0 ? Math.round((done / totalHabits) * 100) : 0,
      calories: Math.round(kcalByDate.get(iso) ?? 0),
    });
  }
  const monthAvgRate = Math.round(
    monthPoints.reduce((s, p) => s + p.rate, 0) / Math.max(1, monthPoints.length)
  );

  // Year Stats (12 months + 52-week GitHub-style heatmap)
  const year = Number(todayISO.slice(0, 4)) || new Date().getFullYear();
  const monthlyData: ChartBucket[] = [];
  for (let m = 0; m < 12; m += 1) {
    const prefix = `${year}-${String(m + 1).padStart(2, '0')}`;
    const daysInMonth = new Date(year, m + 1, 0).getDate();
    let sumRates = 0;
    for (let d = 1; d <= daysInMonth; d += 1) {
      const iso = `${prefix}-${String(d).padStart(2, '0')}`;
      const done = habits.filter((h) => h.logs[iso]?.completed).length;
      sumRates += totalHabits > 0 ? (done / denom) * 100 : 0;
    }
    monthlyData.push({
      key: prefix,
      label: SHORT_MONTHS[m] ?? String(m + 1),
      value: Math.round(sumRates / Math.max(1, daysInMonth)),
    });
  }

  // 52 weeks ending on today's week
  const weeks: HeatmapCell[][] = [];
  let totalYearCheckins = 0;
  const startIso = addDaysISO(todayISO, -(52 * 7 - 1));
  let cursor = startIso;
  for (let w = 0; w < 52; w += 1) {
    const col: HeatmapCell[] = [];
    for (let d = 0; d < 7; d += 1) {
      const count = habits.filter((h) => h.logs[cursor]?.completed).length;
      totalYearCheckins += count;
      const ratio = totalHabits > 0 ? count / totalHabits : 0;
      const level: 0 | 1 | 2 | 3 | 4 =
        count === 0
          ? 0
          : ratio <= 0.25
            ? 1
            : ratio <= 0.5
              ? 2
              : ratio <= 0.75
                ? 3
                : 4;
      col.push({ iso: cursor, count, total: totalHabits, level });
      cursor = addDaysISO(cursor, 1);
    }
    weeks.push(col);
  }

  // Study Planner Breakdown
  let plannerDone = 0;
  let plannerTotal = 0;
  const tableTypeMap = new Map<TableType, { done: number; total: number }>([
    ['cycle', { done: 0, total: 0 }],
    ['weekly_overview', { done: 0, total: 0 }],
    ['rolling_deadlines', { done: 0, total: 0 }],
    ['classic_schedule', { done: 0, total: 0 }],
  ]);

  for (const tbl of tables) {
    const tStats = tableTypeMap.get(tbl.type) ?? { done: 0, total: 0 };
    for (const row of tbl.rows) {
      for (const col of tbl.columns) {
        if (tbl.type === 'rolling_deadlines') {
          const evs = row.eventCells?.[col.id] ?? [];
          const done = evs.filter((ev) => ev.status === 'finished').length;
          tStats.total += evs.length;
          tStats.done += done;
          plannerTotal += evs.length;
          plannerDone += done;
        } else {
          const tasks = row.cells[col.id] ?? [];
          const done = tasks.filter((tk) => tk.status === 'finished').length;
          tStats.total += tasks.length;
          tStats.done += done;
          plannerTotal += tasks.length;
          plannerDone += done;
        }
      }
    }
    tableTypeMap.set(tbl.type, tStats);
  }

  const byTableType = Array.from(tableTypeMap.entries()).map(([type, s]) => ({
    type,
    done: s.done,
    total: s.total,
    pct: s.total > 0 ? Math.round((s.done / s.total) * 100) : 0,
  }));

  return {
    todayISO,
    bestStreak,
    dayStats: {
      completed: dayCompleted,
      total: totalHabits,
      rate: dayRate,
      todayCalories: Math.round(kcalByDate.get(todayISO) ?? 0),
      sessionData,
    },
    weekStats: {
      avgRate: weekAvgRate,
      days: weekDays,
      habitBreakdown,
    },
    monthStats: {
      avgRate: monthAvgRate,
      totalCheckins: monthCheckins,
      activeDays: monthActiveDays,
      points: monthPoints,
    },
    yearStats: {
      year,
      totalYearCheckins,
      monthlyData,
      weeks,
    },
    plannerStats: {
      done: plannerDone,
      total: plannerTotal,
      pct: plannerTotal > 0 ? Math.round((plannerDone / plannerTotal) * 100) : 0,
      byTableType,
    },
  };
}
