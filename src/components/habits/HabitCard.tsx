import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Flame,
  Moon,
  Sun,
  Sunrise,
  Sunset,
} from 'lucide-react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useI18n } from '../../i18n/I18nContext';
import { SurfaceCard } from '../common/SurfaceCard';
import { addDaysISO, getTodayISO } from '../../utils/dateUtils';
import { hasArabicText } from '../../utils/nutritionUtils';
import type { Habit, SessionSlot } from '../../types/models';

const SESSIONS: Array<{
  id: SessionSlot;
  Icon: React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;
}> = [
  { id: 'morning', Icon: Sunrise },
  { id: 'afternoon', Icon: Sun },
  { id: 'evening', Icon: Sunset },
  { id: 'night', Icon: Moon },
];

interface HabitCardProps {
  habit: Habit;
  index: number;
  totalCount: number;
  todayISO?: string;
  onToggleSession: (session: SessionSlot) => void;
  onMove: (direction: 'up' | 'down') => void;
  onEdit: () => void;
}

export function computeHabitStreak(habit: Habit, todayISO: string): number {
  let streak = 0;
  let cursor = todayISO;
  // If not done today yet, allow counting consecutive days ending yesterday
  if (!habit.logs[cursor]?.completed) {
    cursor = addDaysISO(cursor, -1);
  }
  while (habit.logs[cursor]?.completed) {
    streak += 1;
    cursor = addDaysISO(cursor, -1);
    if (streak > 365) break;
  }
  return streak;
}

export const HabitCard: React.FC<HabitCardProps> = ({
  habit,
  index,
  totalCount,
  todayISO = getTodayISO(),
  onToggleSession,
  onMove,
  onEdit,
}) => {
  const { palette } = useTheme();
  const { rowDirection, textAlign, t } = useI18n();

  const accent = palette.accents[habit.color];
  const todayLog = habit.logs[todayISO];
  const isDoneToday = Boolean(todayLog?.completed);
  const streak = useMemo(
    () => computeHabitStreak(habit, todayISO),
    [habit, todayISO]
  );

  const last7Days = useMemo(() => {
    const arr: Array<{ iso: string; done: boolean; isToday: boolean }> = [];
    for (let i = -6; i <= 0; i += 1) {
      const iso = addDaysISO(todayISO, i);
      arr.push({
        iso,
        done: Boolean(habit.logs[iso]?.completed),
        isToday: i === 0,
      });
    }
    return arr;
  }, [habit.logs, todayISO]);

  return (
    <SurfaceCard padding={13} style={styles.card}>
      {/* Top Row */}
      <View style={[styles.topRow, { flexDirection: rowDirection }]}>
        <Pressable
          onPress={onEdit}
          style={[styles.titlePress, { flexDirection: rowDirection }]}
        >
          <View style={[styles.dot, { backgroundColor: accent.solid }]} />
          <View style={styles.titleCol}>
            <Text
              numberOfLines={1}
              style={[
                styles.habitName,
                {
                  color: isDoneToday ? palette.textMuted : palette.textPrimary,
                  textDecorationLine: isDoneToday ? 'line-through' : 'none',
                  textAlign: hasArabicText(habit.name) ? 'right' : textAlign,
                },
              ]}
            >
              {habit.name}
            </Text>
            <Text style={[styles.habitMeta, { color: palette.textMuted, textAlign }]}>
              {habit.category} ·{' '}
              {habit.frequency === 'daily'
                ? t.habits.freqDaily
                : `${habit.weeklyTarget}×/${t.habits.weekShort}`}
            </Text>
          </View>
        </Pressable>

        {/* Streak Pill & Reorder */}
        <View style={[styles.rightGroup, { flexDirection: rowDirection }]}>
          <View
            style={[
              styles.streakPill,
              {
                flexDirection: rowDirection,
                backgroundColor: streak > 0 ? accent.softBg : palette.surface,
                borderColor: streak > 0 ? accent.border : palette.border,
              },
            ]}
          >
            <Flame size={12} color={streak > 0 ? accent.text : palette.textMuted} />
            <Text
              style={[
                styles.streakText,
                { color: streak > 0 ? accent.text : palette.textMuted },
              ]}
            >
              {streak}
            </Text>
          </View>

          {index > 0 && (
            <Pressable
              onPress={() => onMove('up')}
              hitSlop={6}
              style={[styles.orderBtn, { backgroundColor: palette.surface }]}
            >
              <ArrowUp size={12} color={palette.textSecondary} />
            </Pressable>
          )}
          {index < totalCount - 1 && (
            <Pressable
              onPress={() => onMove('down')}
              hitSlop={6}
              style={[styles.orderBtn, { backgroundColor: palette.surface }]}
            >
              <ArrowDown size={12} color={palette.textSecondary} />
            </Pressable>
          )}
        </View>
      </View>

      {/* 4-Session Daily Grid */}
      <View style={[styles.sessionsRow, { flexDirection: rowDirection }]}>
        {SESSIONS.map(({ id, Icon }) => {
          const active = isDoneToday && todayLog?.session === id;
          return (
            <Pressable
              key={id}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                onToggleSession(id);
              }}
              style={({ pressed }) => [
                styles.sessionBtn,
                {
                  flexDirection: rowDirection,
                  backgroundColor: active ? accent.solid : palette.surface,
                  borderColor: active ? accent.solid : palette.border,
                  opacity: pressed ? 0.8 : 1,
                },
              ]}
            >
              {active ? (
                <Check size={12} strokeWidth={2.8} color={palette.primaryText} />
              ) : (
                <Icon size={12} color={palette.textSecondary} />
              )}
              <Text
                numberOfLines={1}
                style={[
                  styles.sessionText,
                  {
                    color: active ? palette.primaryText : palette.textSecondary,
                    fontWeight: active ? '800' : '600',
                  },
                ]}
              >
                {t.habits.sessions[id]}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* 7-Day Dots Strip */}
      <View style={[styles.dotsRow, { flexDirection: rowDirection }]}>
        <Text style={[styles.dotsLabel, { color: palette.textMuted }]}>
          {t.habits.last7Days}
        </Text>
        <View style={[styles.dotsStrip, { flexDirection: rowDirection }]}>
          {last7Days.map((d) => (
            <View
              key={d.iso}
              style={[
                styles.dayDot,
                {
                  backgroundColor: d.done ? accent.solid : palette.surface,
                  borderColor: d.isToday
                    ? palette.textPrimary
                    : d.done
                      ? accent.solid
                      : palette.border,
                  borderWidth: d.isToday ? 1.5 : 1,
                },
              ]}
            />
          ))}
        </View>
      </View>
    </SurfaceCard>
  );
};

const styles = StyleSheet.create({
  card: { gap: 10 },
  topRow: { alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  titlePress: { flex: 1, alignItems: 'center', gap: 9 },
  dot: { width: 10, height: 10, borderRadius: 99 },
  titleCol: { flex: 1, gap: 1 },
  habitName: { fontSize: 14.5, fontWeight: '800' },
  habitMeta: { fontSize: 11, fontWeight: '600' },
  rightGroup: { alignItems: 'center', gap: 5 },
  streakPill: {
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  streakText: { fontSize: 11.5, fontWeight: '800' },
  orderBtn: {
    width: 24,
    height: 24,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sessionsRow: { gap: 6 },
  sessionBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 7,
    paddingHorizontal: 4,
    borderRadius: 9,
    borderWidth: 1,
  },
  sessionText: { fontSize: 10 },
  dotsRow: { alignItems: 'center', justifyContent: 'space-between' },
  dotsLabel: { fontSize: 10.5, fontWeight: '600' },
  dotsStrip: { alignItems: 'center', gap: 6 },
  dayDot: { width: 11, height: 11, borderRadius: 999 },
});
