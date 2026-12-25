import { addDaysISO, getTodayISO, SHORT_MONTHS } from './dateUtils';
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
}

export interface SubjectBreakdownItem {
  name: string;
  color: AccentColorKey;
  done: number;
  total: number;
  pct: number;
}

export interface AnalyticsSnapshot {
  timeframe: AnalyticsTimeframe;
  avgCalories: number;
  loggedDaysCount: number;
  calorieBuckets: ChartBucket[];
  habitBuckets: ChartBucket[];
  habitsPct: number;
  activeStreaks: number;
  sessionCounts: Record<SessionSlot, number>;
  plannerDone: number;
  plannerTotal: number;
  plannerPct: number;
  byTableType: Array<{ type: TableType; done: number; total: number; pct: number }>;
  topSubjects: SubjectBreakdownItem[];
}

function getDateRange(timeframe: AnalyticsTimeframe, todayISO: string): string[] {
  if (timeframe === 'day') return [todayISO];
  if (timeframe === 'week') {
    const out: string[] = [];
    for (let i = -6; i <= 0; i += 1) out.push(addDaysISO(todayISO, i));
    return out;
  }
  if (timeframe === 'month') {
    const out: string[] = [];
    for (let i = -29; i <= 0; i += 1) out.push(addDaysISO(todayISO, i));
    return out;
  }
  // year: last 365 days grouped by month separately
  const out: string[] = [];
  for (let i = -364; i <= 0; i += 1) out.push(addDaysISO(todayISO, i));
  return out;
}

function shortDayLabel(iso: string): string {
  const parts = iso.split('-');
  return parts.length === 3 ? String(Number(parts[2])) : iso;
}

function shortMonthKey(iso: string): string {
  return iso.slice(0, 7);
}

export function computeAnalyticsSnapshot(params: {
  timeframe: AnalyticsTimeframe;
  allLogEntries: FoodLogEntry[];
  dailyMacroGoal: DailyMacroGoal;
  habits: Habit[];
  tables: PlannerTable[];
  todayISO?: string;
}): AnalyticsSnapshot {
  const {
    timeframe,
    allLogEntries,
    habits,
    tables,
    todayISO = getTodayISO(),
  } = params;

  const dateRange = getDateRange(timeframe, todayISO);
  const dateSet = new Set(dateRange);

  // Aggregate calories by ISO date
  const kcalByDate = new Map<string, number>();
  for (const entry of allLogEntries) {
    if (!dateSet.has(entry.logDate)) continue;
    kcalByDate.set(
      entry.logDate,
      (kcalByDate.get(entry.logDate) ?? 0) + (Number(entry.calories) || 0)
    );
  }

  let totalLoggedKcal = 0;
  let loggedDaysCount = 0;
  for (const v of kcalByDate.values()) {
    if (v > 0) {
      totalLoggedKcal += v;
      loggedDaysCount += 1;
    }
  }
  const avgCalories = loggedDaysCount > 0 ? Math.round(totalLoggedKcal / loggedDaysCount) : 0;

  // Build Calorie & Habit buckets tailored for compact mobile SVG bars
  const calorieBuckets: ChartBucket[] = [];
  const habitBuckets: ChartBucket[] = [];

  const totalHabits = Math.max(1, habits.length);
  const habitRateForDate = (iso: string) => {
    if (habits.length === 0) return 0;
    const done = habits.filter((h) => h.logs[iso]?.completed).length;
    return Math.round((done / totalHabits) * 100);
  };

  if (timeframe === 'day') {
    const meals: Array<{ key: string; label: string; types: string[] }> = [
      { key: 'breakfast', label: 'AM', types: ['breakfast'] },
      { key: 'lunch', label: 'Noon', types: ['lunch'] },
      { key: 'dinner', label: 'Eve', types: ['dinner'] },
      { key: 'snack', label: 'Snack', types: ['snack'] },
    ];
    for (const m of meals) {
      const kcal = allLogEntries
        .filter((e) => e.logDate === todayISO && m.types.includes(e.mealType))
        .reduce((s, e) => s + (Number(e.calories) || 0), 0);
      calorieBuckets.push({ key: m.key, label: m.label, value: Math.round(kcal) });
    }
    const slots: SessionSlot[] = ['morning', 'afternoon', 'evening', 'night'];
    const labels: Record<SessionSlot, string> = {
      morning: 'AM',
      afternoon: 'Noon',
      evening: 'Eve',
      night: 'Night',
    };
    for (const sl of slots) {
      const cnt = habits.filter(
        (h) => h.logs[todayISO]?.completed && h.logs[todayISO]?.session === sl
      ).length;
      habitBuckets.push({ key: sl, label: labels[sl], value: cnt });
    }
  } else if (timeframe === 'week') {
    for (const iso of dateRange) {
      calorieBuckets.push({
        key: iso,
        label: shortDayLabel(iso),
        value: Math.round(kcalByDate.get(iso) ?? 0),
      });
      habitBuckets.push({
        key: iso,
        label: shortDayLabel(iso),
        value: habitRateForDate(iso),
      });
    }
  } else if (timeframe === 'month') {
    // 6 buckets of 5 days each
    for (let i = 0; i < dateRange.length; i += 5) {
      const slice = dateRange.slice(i, i + 5);
      const label = shortDayLabel(slice[slice.length - 1]);
      const kcalAvg =
        slice.reduce((s, iso) => s + (kcalByDate.get(iso) ?? 0), 0) /
        Math.max(1, slice.length);
      const habAvg =
        slice.reduce((s, iso) => s + habitRateForDate(iso), 0) /
        Math.max(1, slice.length);
      calorieBuckets.push({ key: `m-${i}`, label, value: Math.round(kcalAvg) });
      habitBuckets.push({ key: `h-${i}`, label, value: Math.round(habAvg) });
    }
  } else {
    // year: group into last 12 months
    const monthOrder: string[] = [];
    const seen = new Set<string>();
    for (const iso of dateRange) {
      const mk = shortMonthKey(iso);
      if (!seen.has(mk)) {
        seen.add(mk);
        monthOrder.push(mk);
      }
    }
    const lastMonths = monthOrder.slice(-6); // clean 6-bar mobile view
    for (const mk of lastMonths) {
      const mDays = dateRange.filter((d) => d.startsWith(mk));
      const mIdx = Number(mk.slice(5, 7)) - 1;
      const label = SHORT_MONTHS[mIdx] ?? mk.slice(5);
      const logged = mDays.filter((d) => (kcalByDate.get(d) ?? 0) > 0);
      const kcalAvg =
        logged.length > 0
          ? logged.reduce((s, d) => s + (kcalByDate.get(d) ?? 0), 0) / logged.length
          : 0;
      const habAvg =
        mDays.reduce((s, d) => s + habitRateForDate(d), 0) /
        Math.max(1, mDays.length);
      calorieBuckets.push({ key: mk, label, value: Math.round(kcalAvg) });
      habitBuckets.push({ key: mk, label, value: Math.round(habAvg) });
    }
  }

  // Habits overall % & 4-session breakdown across selected timeframe
  const sessionCounts: Record<SessionSlot, number> = {
    morning: 0,
    afternoon: 0,
    evening: 0,
    night: 0,
  };
  let habitDoneTotal = 0;
  const habitPossibleTotal = habits.length * dateRange.length;

  for (const h of habits) {
    for (const iso of dateRange) {
      const entry = h.logs[iso];
      if (entry?.completed) {
        habitDoneTotal += 1;
        const sl = entry.session ?? 'morning';
        sessionCounts[sl] = (sessionCounts[sl] ?? 0) + 1;
      }
    }
  }
  const habitsPct =
    habitPossibleTotal > 0
      ? Math.round((habitDoneTotal / habitPossibleTotal) * 100)
      : 0;
  const activeStreaks = habits.filter(
    (h) => computeHabitStreak(h, todayISO) > 0
  ).length;

  // Planner completion across all 4 table types & subjects
  let plannerDone = 0;
  let plannerTotal = 0;
  const tableTypeMap = new Map<TableType, { done: number; total: number }>([
    ['cycle', { done: 0, total: 0 }],
    ['weekly_overview', { done: 0, total: 0 }],
    ['rolling_deadlines', { done: 0, total: 0 }],
    ['classic_schedule', { done: 0, total: 0 }],
  ]);
  const subjectMap = new Map<
    string,
    { name: string; color: AccentColorKey; done: number; total: number }
  >();

  for (const tbl of tables) {
    const tStats = tableTypeMap.get(tbl.type) ?? { done: 0, total: 0 };
    for (const row of tbl.rows) {
      for (const col of tbl.columns) {
        const sKey = col.name.trim().toLowerCase() || col.id;
        const sEntry = subjectMap.get(sKey) ?? {
          name: col.name,
          color: col.color,
          done: 0,
          total: 0,
        };
        if (tbl.type === 'rolling_deadlines') {
          const evs = row.eventCells?.[col.id] ?? [];
          const done = evs.filter((ev) => ev.status === 'finished').length;
          tStats.total += evs.length;
          tStats.done += done;
          sEntry.total += evs.length;
          sEntry.done += done;
          plannerTotal += evs.length;
          plannerDone += done;
        } else {
          const tasks = row.cells[col.id] ?? [];
          const done = tasks.filter((tk) => tk.status === 'finished').length;
          tStats.total += tasks.length;
          tStats.done += done;
          sEntry.total += tasks.length;
          sEntry.done += done;
          plannerTotal += tasks.length;
          plannerDone += done;
        }
        subjectMap.set(sKey, sEntry);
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

  const topSubjects: SubjectBreakdownItem[] = Array.from(subjectMap.values())
    .filter((s) => s.total > 0)
    .map((s) => ({
      ...s,
      pct: Math.round((s.done / s.total) * 100),
    }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 6);

  return {
    timeframe,
    avgCalories,
    loggedDaysCount,
    calorieBuckets,
    habitBuckets,
    habitsPct,
    activeStreaks,
    sessionCounts,
    plannerDone,
    plannerTotal,
    plannerPct: plannerTotal > 0 ? Math.round((plannerDone / plannerTotal) * 100) : 0,
    byTableType,
    topSubjects,
  };
}
