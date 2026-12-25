import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  withTiming,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { Flame, Plus, Repeat } from 'lucide-react-native';
import { useTheme } from '../theme/ThemeContext';
import { useI18n } from '../i18n/I18nContext';
import { useAppData } from '../context/AppDataContext';
import { SurfaceCard } from '../components/common/SurfaceCard';
import { HabitCard, computeHabitStreak } from '../components/habits/HabitCard';
import {
  HabitFormModal,
  type HabitFormMode,
} from '../components/habits/HabitFormModal';
import { getTodayISO } from '../utils/dateUtils';

export const HabitsTabScreen: React.FC = () => {
  const { palette } = useTheme();
  const { rowDirection, textAlign, t } = useI18n();
  const {
    state,
    addHabit,
    updateHabit,
    deleteHabit,
    reorderHabits,
    toggleHabitCompletion,
  } = useAppData();

  const [formMode, setFormMode] = useState<HabitFormMode>(null);
  const todayISO = getTodayISO();

  const stats = useMemo(() => {
    const total = state.habits.length;
    const done = state.habits.filter((h) => h.logs[todayISO]?.completed).length;
    const activeStreaks = state.habits.filter(
      (h) => computeHabitStreak(h, todayISO) > 0
    ).length;
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
    return { total, done, activeStreaks, pct };
  }, [state.habits, todayISO]);

  const fillStyle = useAnimatedStyle(() => ({
    width: withTiming(`${stats.pct}%`, {
      duration: 340,
      easing: Easing.out(Easing.cubic),
    }),
  }));

  const handleMove = (index: number, direction: 'up' | 'down') => {
    const target = direction === 'up' ? index - 1 : index + 1;
    if (target < 0 || target >= state.habits.length) return;
    Haptics.selectionAsync().catch(() => {});
    const copy = [...state.habits];
    const [item] = copy.splice(index, 1);
    copy.splice(target, 0, item);
    reorderHabits(copy);
  };

  return (
    <View style={[styles.screen, { backgroundColor: palette.canvas }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Summary Card */}
        <SurfaceCard padding={14} style={styles.summaryCard}>
          <View style={[styles.headerRow, { flexDirection: rowDirection }]}>
            <View style={styles.titleCol}>
              <View style={[styles.titleRow, { flexDirection: rowDirection }]}>
                <Repeat size={16} color={palette.textPrimary} />
                <Text style={[styles.title, { color: palette.textPrimary }]}>
                  {t.habits.screenTitle}
                </Text>
              </View>
              <Text style={[styles.subtitle, { color: palette.textSecondary, textAlign }]}>
                {stats.done}/{stats.total} {t.habits.doneTodayLabel} ·{' '}
                {stats.activeStreaks} {t.habits.streaksLabel}
              </Text>
            </View>

            <Pressable
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                setFormMode({ kind: 'create' });
              }}
              style={({ pressed }) => [
                styles.addBtn,
                {
                  flexDirection: rowDirection,
                  backgroundColor: palette.primaryBg,
                  opacity: pressed ? 0.8 : 1,
                },
              ]}
            >
              <Plus size={15} strokeWidth={2.5} color={palette.primaryText} />
              <Text style={[styles.addBtnText, { color: palette.primaryText }]}>
                {t.habits.newHabitBtn}
              </Text>
            </Pressable>
          </View>

          <View style={styles.progressWrap}>
            <View style={[styles.progressTrack, { backgroundColor: palette.surface }]}>
              <Animated.View
                style={[
                  styles.progressFill,
                  { backgroundColor: palette.primaryBg },
                  fillStyle,
                ]}
              />
            </View>
            <Text style={[styles.pctText, { color: palette.textPrimary }]}>
              {stats.pct}%
            </Text>
          </View>
        </SurfaceCard>

        {state.habits.length === 0 ? (
          <SurfaceCard padding={22} style={styles.emptyCard}>
            <Flame size={26} color={palette.textMuted} />
            <Text style={[styles.emptyTitle, { color: palette.textPrimary }]}>
              {t.habits.emptyTitle}
            </Text>
            <Text style={[styles.emptyDesc, { color: palette.textSecondary }]}>
              {t.habits.emptyDesc}
            </Text>
          </SurfaceCard>
        ) : (
          state.habits.map((habit, idx) => (
            <HabitCard
              key={habit.id}
              habit={habit}
              index={idx}
              totalCount={state.habits.length}
              todayISO={todayISO}
              onToggleSession={(session) =>
                toggleHabitCompletion(habit.id, todayISO, session)
              }
              onMove={(dir) => handleMove(idx, dir)}
              onEdit={() => setFormMode({ kind: 'edit', habit })}
            />
          ))
        )}
      </ScrollView>

      <HabitFormModal
        mode={formMode}
        onClose={() => setFormMode(null)}
        onSave={(payload) => {
          if (formMode?.kind === 'edit') {
            updateHabit(formMode.habit.id, payload);
          } else {
            addHabit(payload);
          }
        }}
        onDelete={deleteHabit}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scrollContent: {
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 124,
    gap: 11,
  },
  summaryCard: { gap: 10 },
  headerRow: { alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  titleCol: { flex: 1, gap: 3 },
  titleRow: { alignItems: 'center', gap: 7 },
  title: { fontSize: 16, fontWeight: '800' },
  subtitle: { fontSize: 12, fontWeight: '600' },
  addBtn: {
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 11,
  },
  addBtnText: { fontSize: 12.5, fontWeight: '800' },
  progressWrap: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  progressTrack: { flex: 1, height: 8, borderRadius: 999, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 999 },
  pctText: { fontSize: 12, fontWeight: '800', minWidth: 34, textAlign: 'right' },
  emptyCard: { alignItems: 'center', gap: 8 },
  emptyTitle: { fontSize: 15, fontWeight: '800' },
  emptyDesc: { fontSize: 12.5, textAlign: 'center' },
});
