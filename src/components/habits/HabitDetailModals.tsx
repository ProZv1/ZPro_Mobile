import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import {
  Award,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Flame,
  Moon,
  Sun,
  Sunrise,
  Sunset,
  TrendingUp,
  X,
} from 'lucide-react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useI18n } from '../../i18n/I18nContext';
import { AppModalShell } from '../common/AppModalShell';
import { computeHabitStreak } from './HabitCard';
import { getTodayISO, pad2 } from '../../utils/dateUtils';
import type { Habit, SessionSlot } from '../../types/models';

const SESSION_META: Array<{
  id: SessionSlot;
  Icon: React.ComponentType<any>;
}> = [
  { id: 'morning', Icon: Sunrise },
  { id: 'afternoon', Icon: Sun },
  { id: 'evening', Icon: Sunset },
  { id: 'night', Icon: Moon },
];

interface HabitCalendarModalProps {
  habit: Habit | null;
  onClose: () => void;
  onToggleDate: (habitId: string, iso: string, session: SessionSlot) => void;
}

export const HabitCalendarModal: React.FC<HabitCalendarModalProps> = ({
  habit,
  onClose,
  onToggleDate,
}) => {
  const { palette } = useTheme();
  const { isRTL, rowDirection, textAlign, t } = useI18n();
  const today = new Date();
  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth()); // 0-11

  const monthCells = useMemo(() => {
    const first = new Date(viewYear, viewMonth, 1);
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const startPad = first.getDay();
    const cells: Array<{ day: number | null; iso: string | null }> = [];
    for (let i = 0; i < startPad; i += 1) {
      cells.push({ day: null, iso: null });
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      cells.push({
        day: d,
        iso: `${viewYear}-${pad2(viewMonth + 1)}-${pad2(d)}`,
      });
    }
    while (cells.length % 7 !== 0) {
      cells.push({ day: null, iso: null });
    }
    return cells;
  }, [viewYear, viewMonth]);

  if (!habit) return null;

  const accent = palette.accents[habit.color];
  const todayISO = getTodayISO();
  const monthName = new Date(viewYear, viewMonth, 1).toLocaleString(
    isRTL ? 'ar-EG' : 'en-US',
    { month: 'long', year: 'numeric' }
  );

  const shiftMonth = (delta: number) => {
    Haptics.selectionAsync().catch(() => {});
    const dt = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(dt.getFullYear());
    setViewMonth(dt.getMonth());
  };

  return (
    <AppModalShell visible={Boolean(habit)} onClose={onClose} sheetStyle={styles.sheetOuter}>
      <View style={[styles.headerRow, { flexDirection: rowDirection }]}>
        <View style={[styles.titleWrap, { flexDirection: rowDirection }]}>
          <Calendar size={17} color={accent.solid} />
          <View style={styles.flex1}>
            <Text numberOfLines={1} style={[styles.title, { color: palette.textPrimary, textAlign }]}>
              {habit.name}
            </Text>
            <Text style={[styles.sub, { color: palette.textMuted, textAlign }]}>
              {t.habits.calendarTapHint}
            </Text>
          </View>
        </View>
        <Pressable onPress={onClose} hitSlop={8}>
          <X size={18} color={palette.textSecondary} />
        </Pressable>
      </View>

      {/* Month Switcher */}
      <View style={[styles.monthNav, { flexDirection: rowDirection }]}>
        <Pressable
          onPress={() => shiftMonth(-1)}
          style={[styles.navBtn, { backgroundColor: palette.surface, borderColor: palette.border }]}
        >
          <ChevronLeft size={16} color={palette.textPrimary} />
        </Pressable>
        <Text style={[styles.monthTitle, { color: palette.textPrimary }]}>{monthName}</Text>
        <Pressable
          onPress={() => shiftMonth(1)}
          style={[styles.navBtn, { backgroundColor: palette.surface, borderColor: palette.border }]}
        >
          <ChevronRight size={16} color={palette.textPrimary} />
        </Pressable>
      </View>

      {/* Calendar Grid */}
      <View style={styles.grid}>
        {monthCells.map((c, idx) => {
          if (!c.day || !c.iso) {
            return <View key={`pad-${idx}`} style={styles.dayCellEmpty} />;
          }
          const done = Boolean(habit.logs[c.iso]?.completed);
          const isToday = c.iso === todayISO;
          return (
            <Pressable
              key={c.iso}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                onToggleDate(habit.id, c.iso!, habit.logs[c.iso!]?.session ?? 'morning');
              }}
              style={[
                styles.dayCell,
                {
                  backgroundColor: done ? accent.solid : palette.surface,
                  borderColor: isToday
                    ? palette.textPrimary
                    : done
                      ? accent.solid
                      : palette.border,
                  borderWidth: isToday ? 1.8 : 1,
                },
              ]}
            >
              <Text
                style={[
                  styles.dayCellText,
                  { color: done ? palette.primaryText : palette.textPrimary },
                ]}
              >
                {c.day}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </AppModalShell>
  );
};

interface HabitStatsModalProps {
  habit: Habit | null;
  onClose: () => void;
  onSelectSession: (habitId: string, session: SessionSlot) => void;
}

export const HabitStatsModal: React.FC<HabitStatsModalProps> = ({
  habit,
  onClose,
  onSelectSession,
}) => {
  const { palette } = useTheme();
  const { rowDirection, textAlign, t } = useI18n();
  const todayISO = getTodayISO();

  const stats = useMemo(() => {
    if (!habit) return { current: 0, total: 0, rate30: 0, sessions: { morning: 0, afternoon: 0, evening: 0, night: 0 } };
    const current = computeHabitStreak(habit, todayISO);
    const entries = Object.values(habit.logs).filter((e) => e.completed);
    const total = entries.length;
    const sessions: Record<SessionSlot, number> = {
      morning: 0,
      afternoon: 0,
      evening: 0,
      night: 0,
    };
    for (const e of entries) {
      sessions[e.session ?? 'morning'] += 1;
    }
    const createdMs = Date.parse(habit.createdAt) || Date.now();
    const ageDays = Math.max(1, Math.min(30, Math.ceil((Date.now() - createdMs) / 86400000)));
    const rate30 = Math.min(100, Math.round((total / ageDays) * 100));
    return { current, total, rate30, sessions };
  }, [habit, todayISO]);

  if (!habit) return null;
  const accent = palette.accents[habit.color];
  const todaySession = habit.logs[todayISO]?.session ?? 'morning';

  return (
    <AppModalShell visible={Boolean(habit)} onClose={onClose} sheetStyle={styles.sheetOuter}>
      <View style={[styles.headerRow, { flexDirection: rowDirection }]}>
        <View style={styles.flex1}>
          <Text numberOfLines={1} style={[styles.title, { color: palette.textPrimary, textAlign }]}>
            {habit.name}
          </Text>
          <Text style={[styles.sub, { color: palette.textMuted, textAlign }]}>
            {habit.category} · {t.habits.statsSubtitle}
          </Text>
        </View>
        <Pressable onPress={onClose} hitSlop={8}>
          <X size={18} color={palette.textSecondary} />
        </Pressable>
      </View>

      {/* KPI Row */}
      <View style={[styles.kpiRow, { flexDirection: rowDirection }]}>
        <View style={[styles.kpiBox, { backgroundColor: palette.surface, borderColor: palette.border }]}>
          <Flame size={15} color={accent.solid} />
          <Text style={[styles.kpiVal, { color: palette.textPrimary }]}>{stats.current}</Text>
          <Text style={[styles.kpiLbl, { color: palette.textMuted }]}>{t.habits.streakLabel}</Text>
        </View>
        <View style={[styles.kpiBox, { backgroundColor: palette.surface, borderColor: palette.border }]}>
          <Award size={15} color={accent.solid} />
          <Text style={[styles.kpiVal, { color: palette.textPrimary }]}>{stats.total}</Text>
          <Text style={[styles.kpiLbl, { color: palette.textMuted }]}>{t.habits.totalCheckins}</Text>
        </View>
        <View style={[styles.kpiBox, { backgroundColor: palette.surface, borderColor: palette.border }]}>
          <TrendingUp size={15} color={accent.solid} />
          <Text style={[styles.kpiVal, { color: palette.textPrimary }]}>{stats.rate30}%</Text>
          <Text style={[styles.kpiLbl, { color: palette.textMuted }]}>{t.habits.consistencyLabel}</Text>
        </View>
      </View>

      {/* Time of Day Session Selector */}
      <Text style={[styles.sectionLabel, { color: palette.textSecondary, textAlign }]}>
        {t.habits.timeOfDayLabel}
      </Text>
      <View style={[styles.sessionRow, { flexDirection: rowDirection }]}>
        {SESSION_META.map(({ id, Icon }) => {
          const active = todaySession === id;
          return (
            <Pressable
              key={id}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                onSelectSession(habit.id, id);
              }}
              style={[
                styles.sessionBtn,
                {
                  backgroundColor: active ? accent.solid : palette.surface,
                  borderColor: active ? accent.solid : palette.border,
                },
              ]}
            >
              <Icon size={14} color={active ? palette.primaryText : palette.textSecondary} />
              <Text
                style={[
                  styles.sessionLabel,
                  { color: active ? palette.primaryText : palette.textPrimary },
                ]}
              >
                {t.habits.sessions[id]}
              </Text>
              <Text
                style={[
                  styles.sessionCount,
                  { color: active ? palette.primaryText : palette.textMuted },
                ]}
              >
                {stats.sessions[id]}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </AppModalShell>
  );
};

const styles = StyleSheet.create({
  sheetOuter: { gap: 12 },
  flex1: { flex: 1 },
  headerRow: { alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  titleWrap: { flex: 1, alignItems: 'center', gap: 9 },
  title: { fontSize: 16, fontWeight: '800' },
  sub: { fontSize: 11.5, fontWeight: '600' },
  monthNav: { alignItems: 'center', justifyContent: 'space-between' },
  navBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthTitle: { fontSize: 14.5, fontWeight: '800' },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  dayCellEmpty: {
    width: '12.4%',
    aspectRatio: 1,
  },
  dayCell: {
    width: '12.4%',
    aspectRatio: 1,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayCellText: { fontSize: 12, fontWeight: '800' },
  kpiRow: { gap: 8 },
  kpiBox: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1,
    gap: 3,
  },
  kpiVal: { fontSize: 18, fontWeight: '900' },
  kpiLbl: { fontSize: 10.5, fontWeight: '600' },
  sectionLabel: { fontSize: 12, fontWeight: '700' },
  sessionRow: { gap: 7 },
  sessionBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
    borderRadius: 11,
    borderWidth: 1,
    gap: 3,
  },
  sessionLabel: { fontSize: 11.5, fontWeight: '800' },
  sessionCount: { fontSize: 10.5, fontWeight: '700' },
});
