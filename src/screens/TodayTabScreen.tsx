import React, { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import {
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flame,
  Repeat,
  Target,
} from 'lucide-react-native';
import { useTheme } from '../theme/ThemeContext';
import { useI18n } from '../i18n/I18nContext';
import { useAppData } from '../context/AppDataContext';
import { SurfaceCard } from '../components/common/SurfaceCard';
import {
  addDaysISO,
  extractItemsForDate,
  formatFriendlyDate,
  getTodayISO,
} from '../utils/dateUtils';
import { formatNum, hasArabicText } from '../utils/nutritionUtils';
import type { TaskStatus } from '../types/models';

const NEXT_STATUS: Record<TaskStatus, TaskStatus> = {
  not_started: 'in_progress',
  in_progress: 'finished',
  finished: 'not_started',
};

export const TodayTabScreen: React.FC = () => {
  const { palette } = useTheme();
  const { isRTL, rowDirection, textAlign, t } = useI18n();
  const {
    state,
    activeDateTotals,
    dailyMacroGoal,
    setSelectedFocusDate,
    setActiveTab,
    updateTaskStatus,
    updateCellEventStatus,
  } = useAppData();

  const todayISO = getTodayISO();
  const focusISO = state.selectedFocusDate || todayISO;
  const isToday = focusISO === todayISO;

  const focusItems = useMemo(
    () => extractItemsForDate(state.tables, focusISO, state.eventTagChoices),
    [state.tables, focusISO, state.eventTagChoices]
  );

  const completedFocusCount = useMemo(
    () => focusItems.filter((item) => item.status === 'finished').length,
    [focusItems]
  );

  const habitsDoneCount = useMemo(
    () => state.habits.filter((h) => h.logs[focusISO]?.completed).length,
    [state.habits, focusISO]
  );

  const shiftDate = (delta: number) => {
    Haptics.selectionAsync().catch(() => {});
    setSelectedFocusDate(addDaysISO(focusISO, delta));
  };

  return (
    <View style={[styles.screen, { backgroundColor: palette.canvas }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Date Switcher Card */}
        <SurfaceCard padding={14} style={styles.dateCard}>
          <View style={[styles.dateRow, { flexDirection: rowDirection }]}>
            <Pressable
              onPress={() => shiftDate(isRTL ? 1 : -1)}
              style={[
                styles.navBtn,
                { backgroundColor: palette.surface, borderColor: palette.border },
              ]}
            >
              <ChevronLeft size={18} color={palette.textPrimary} />
            </Pressable>

            <Pressable
              onPress={() => setSelectedFocusDate(todayISO)}
              style={styles.dateCenter}
            >
              <View style={[styles.dateTitleRow, { flexDirection: rowDirection }]}>
                <Calendar size={14} color={palette.textSecondary} />
                <Text style={[styles.dateTitle, { color: palette.textPrimary }]}>
                  {formatFriendlyDate(focusISO)}
                </Text>
              </View>
              <Text style={[styles.dateSub, { color: palette.textMuted }]}>
                {isToday ? t.today.todayLabel : t.today.tapToJumpToday}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => shiftDate(isRTL ? -1 : 1)}
              style={[
                styles.navBtn,
                { backgroundColor: palette.surface, borderColor: palette.border },
              ]}
            >
              <ChevronRight size={18} color={palette.textPrimary} />
            </Pressable>
          </View>
        </SurfaceCard>

        {/* Compact Nutrition & Habits Strip */}
        <View style={[styles.stripRow, { flexDirection: rowDirection }]}>
          <Pressable
            onPress={() => setActiveTab('nutrition')}
            style={({ pressed }) => [
              styles.stripCard,
              {
                backgroundColor: palette.card,
                borderColor: palette.border,
                opacity: pressed ? 0.82 : 1,
              },
            ]}
          >
            <View style={[styles.stripTop, { flexDirection: rowDirection }]}>
              <Flame size={15} color={palette.textPrimary} />
              <Text style={[styles.stripTitle, { color: palette.textSecondary }]}>
                {t.tabs.nutrition}
              </Text>
            </View>
            <Text style={[styles.stripVal, { color: palette.textPrimary }]}>
              {formatNum(Math.round(activeDateTotals.calories))}
            </Text>
            <Text style={[styles.stripSub, { color: palette.textMuted }]}>
              / {formatNum(Math.round(dailyMacroGoal.calorieGoal))} kcal
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setActiveTab('habits')}
            style={({ pressed }) => [
              styles.stripCard,
              {
                backgroundColor: palette.card,
                borderColor: palette.border,
                opacity: pressed ? 0.82 : 1,
              },
            ]}
          >
            <View style={[styles.stripTop, { flexDirection: rowDirection }]}>
              <Repeat size={15} color={palette.textPrimary} />
              <Text style={[styles.stripTitle, { color: palette.textSecondary }]}>
                {t.tabs.habits}
              </Text>
            </View>
            <Text style={[styles.stripVal, { color: palette.textPrimary }]}>
              {habitsDoneCount}/{state.habits.length}
            </Text>
            <Text style={[styles.stripSub, { color: palette.textMuted }]}>
              {t.habits.doneTodayLabel}
            </Text>
          </Pressable>
        </View>

        {/* Aggregated Focus Items */}
        <SurfaceCard padding={14} style={styles.focusCard}>
          <View style={[styles.focusHeader, { flexDirection: rowDirection }]}>
            <View style={[styles.focusTitleRow, { flexDirection: rowDirection }]}>
              <Target size={16} color={palette.textPrimary} />
              <Text style={[styles.focusTitle, { color: palette.textPrimary }]}>
                {t.today.agendaTitle}
              </Text>
            </View>
            <View
              style={[
                styles.countPill,
                { backgroundColor: palette.surface, borderColor: palette.border },
              ]}
            >
              <Text style={[styles.countText, { color: palette.textSecondary }]}>
                {completedFocusCount}/{focusItems.length}
              </Text>
            </View>
          </View>

          {focusItems.length === 0 ? (
            <View style={styles.emptyWrap}>
              <Text style={[styles.emptyTitle, { color: palette.textPrimary }]}>
                {t.today.emptyTitle}
              </Text>
              <Text style={[styles.emptyDesc, { color: palette.textSecondary }]}>
                {t.today.emptyDesc}
              </Text>
              <Pressable
                onPress={() => setActiveTab('planner')}
                style={[styles.jumpBtn, { backgroundColor: palette.primaryBg }]}
              >
                <Text style={[styles.jumpBtnText, { color: palette.primaryText }]}>
                  {t.today.openPlannerBtn}
                </Text>
              </Pressable>
            </View>
          ) : (
            <View style={styles.itemsList}>
              {focusItems.map((item) => {
                const accent = palette.accents[item.eventColor ?? item.subjectColor];
                const isDone = item.status === 'finished';
                const isProg = item.status === 'in_progress';
                return (
                  <Pressable
                    key={`${item.tableId}-${item.itemId}`}
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      const next = NEXT_STATUS[item.status];
                      if (item.kind === 'event') {
                        updateCellEventStatus(
                          item.tableId,
                          item.rowId,
                          item.columnId,
                          item.itemId,
                          next
                        );
                      } else {
                        updateTaskStatus(
                          item.tableId,
                          item.rowId,
                          item.columnId,
                          item.itemId,
                          next
                        );
                      }
                    }}
                    style={[
                      styles.itemRow,
                      {
                        flexDirection: rowDirection,
                        backgroundColor: palette.surface,
                        borderColor: isProg ? accent.solid : palette.border,
                        opacity: isDone ? 0.65 : 1,
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.statusBox,
                        {
                          backgroundColor: isDone ? accent.solid : palette.card,
                          borderColor: accent.solid,
                        },
                      ]}
                    >
                      {isDone && (
                        <Check size={12} strokeWidth={3} color={palette.primaryText} />
                      )}
                      {isProg && <Clock size={10} color={accent.solid} />}
                    </View>

                    <View style={styles.itemBody}>
                      <Text
                        style={[
                          styles.itemText,
                          {
                            color: isDone
                              ? palette.textMuted
                              : palette.textPrimary,
                            textDecorationLine: isDone ? 'line-through' : 'none',
                            textAlign: hasArabicText(item.text) ? 'right' : textAlign,
                          },
                        ]}
                      >
                        {item.text}
                      </Text>
                      <Text style={[styles.itemMeta, { color: palette.textMuted, textAlign }]}>
                        {item.subjectName} · {item.tableTitle}
                      </Text>
                    </View>

                    <View
                      style={[
                        styles.kindPill,
                        {
                          backgroundColor: accent.softBg,
                          borderColor: accent.border,
                        },
                      ]}
                    >
                      <Text style={[styles.kindText, { color: accent.text }]}>
                        {item.kind === 'event' ? t.today.eventTag : t.today.taskTag}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          )}
        </SurfaceCard>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scrollContent: {
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 156,
    gap: 12,
  },
  dateCard: {},
  dateRow: { alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  navBtn: {
    width: 36,
    height: 36,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateCenter: { flex: 1, alignItems: 'center', gap: 2 },
  dateTitleRow: { alignItems: 'center', gap: 6 },
  dateTitle: { fontSize: 15, fontWeight: '800' },
  dateSub: { fontSize: 11, fontWeight: '600' },
  stripRow: { gap: 10 },
  stripCard: {
    flex: 1,
    padding: 13,
    borderRadius: 16,
    borderWidth: 1,
    gap: 3,
  },
  stripTop: { alignItems: 'center', gap: 6 },
  stripTitle: { fontSize: 12, fontWeight: '700' },
  stripVal: { fontSize: 20, fontWeight: '900', marginTop: 2 },
  stripSub: { fontSize: 11, fontWeight: '600' },
  focusCard: { gap: 10 },
  focusHeader: { alignItems: 'center', justifyContent: 'space-between' },
  focusTitleRow: { alignItems: 'center', gap: 7 },
  focusTitle: { fontSize: 15, fontWeight: '800' },
  countPill: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
  },
  countText: { fontSize: 11, fontWeight: '800' },
  emptyWrap: { alignItems: 'center', paddingVertical: 14, gap: 6 },
  emptyTitle: { fontSize: 14.5, fontWeight: '800' },
  emptyDesc: { fontSize: 12, textAlign: 'center', lineHeight: 17 },
  jumpBtn: {
    marginTop: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
  },
  jumpBtnText: { fontSize: 12.5, fontWeight: '800' },
  itemsList: { gap: 8 },
  itemRow: {
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  statusBox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemBody: { flex: 1, gap: 2 },
  itemText: { fontSize: 13.5, fontWeight: '700' },
  itemMeta: { fontSize: 11, fontWeight: '600' },
  kindPill: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
  },
  kindText: { fontSize: 10, fontWeight: '800' },
});
