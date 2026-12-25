import React, { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  withTiming,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { CheckCircle2, Flame, Layers } from 'lucide-react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useI18n } from '../../i18n/I18nContext';
import { SurfaceCard } from '../common/SurfaceCard';
import {
  computePlanOverview,
  formatNum,
  hasArabicText,
} from '../../utils/nutritionUtils';
import type { NutritionPlan } from '../../types/models';

interface PlanOverviewCardProps {
  plan: NutritionPlan;
  onJumpToDay: (dayNumber: number) => void;
}

export const PlanOverviewCard: React.FC<PlanOverviewCardProps> = ({
  plan,
  onJumpToDay,
}) => {
  const { palette } = useTheme();
  const { rowDirection, textAlign, t } = useI18n();

  const overview = useMemo(() => computePlanOverview(plan), [plan]);

  const totalCompletionPct = useMemo(() => {
    let done = 0;
    let total = 0;
    for (const d of overview.perDay) {
      done += d.summary.completedCount;
      total += d.summary.totalCount;
    }
    return total > 0 ? Math.round((done / total) * 100) : 0;
  }, [overview]);

  const fillStyle = useAnimatedStyle(() => ({
    width: withTiming(`${Math.max(0, Math.min(100, totalCompletionPct))}%`, {
      duration: 380,
      easing: Easing.out(Easing.cubic),
    }),
  }));

  return (
    <View style={styles.root}>
      {/* Aggregate Summary Card */}
      <SurfaceCard padding={14} style={styles.summaryCard}>
        <View style={[styles.headerRow, { flexDirection: rowDirection }]}>
          <View style={[styles.titleWrap, { flexDirection: rowDirection }]}>
            <Layers size={16} color={palette.textPrimary} />
            <Text style={[styles.title, { color: palette.textPrimary }]}>
              {t.nutrition.budget.overviewTitle}
            </Text>
          </View>
          <View
            style={[
              styles.daysPill,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}
          >
            <Text style={[styles.daysPillText, { color: palette.textPrimary }]}>
              {overview.completedDays}/{overview.totalDays}{' '}
              {t.nutrition.budget.daysCompleteLabel}
            </Text>
          </View>
        </View>

        <Text
          style={[
            styles.planName,
            {
              color: palette.textSecondary,
              textAlign: hasArabicText(plan.name) ? 'right' : textAlign,
            },
          ]}
        >
          {plan.name}
        </Text>

        {/* Overall Completion Bar */}
        <View style={styles.progressBlock}>
          <View style={[styles.progressMeta, { flexDirection: rowDirection }]}>
            <Text style={[styles.progressLabel, { color: palette.textSecondary }]}>
              {t.nutrition.budget.mealCompletionLabel}
            </Text>
            <Text style={[styles.progressPct, { color: palette.textPrimary }]}>
              {totalCompletionPct}%
            </Text>
          </View>
          <View style={[styles.progressTrack, { backgroundColor: palette.surface }]}>
            <Animated.View
              style={[
                styles.progressFill,
                { backgroundColor: palette.primaryBg },
                fillStyle,
              ]}
            />
          </View>
        </View>

        {/* Average Daily Macros Grid */}
        <View style={[styles.avgGrid, { flexDirection: rowDirection }]}>
          <View
            style={[
              styles.avgCell,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}
          >
            <Flame size={13} color={palette.textSecondary} />
            <Text style={[styles.avgVal, { color: palette.textPrimary }]}>
              {formatNum(Math.round(overview.avgCalories))}
            </Text>
            <Text style={[styles.avgLbl, { color: palette.textMuted }]}>
              kcal / {t.nutrition.budget.dayShort}
            </Text>
          </View>

          <View
            style={[
              styles.avgCell,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}
          >
            <Text style={[styles.avgVal, { color: palette.textPrimary }]}>
              {Math.round(overview.avgProtein)} جم
            </Text>
            <Text style={[styles.avgLbl, { color: palette.textMuted }]}>
              {t.nutrition.rings.protein}
            </Text>
          </View>

          <View
            style={[
              styles.avgCell,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}
          >
            <Text style={[styles.avgVal, { color: palette.textPrimary }]}>
              {Math.round(overview.avgCarbs)} جم
            </Text>
            <Text style={[styles.avgLbl, { color: palette.textMuted }]}>
              {t.nutrition.rings.carbs}
            </Text>
          </View>

          <View
            style={[
              styles.avgCell,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}
          >
            <Text style={[styles.avgVal, { color: palette.textPrimary }]}>
              {Math.round(overview.avgFat)} جم
            </Text>
            <Text style={[styles.avgLbl, { color: palette.textMuted }]}>
              {t.nutrition.rings.fat}
            </Text>
          </View>
        </View>
      </SurfaceCard>

      {/* Day-by-Day Interactive Strip */}
      <SurfaceCard padding={14} style={styles.stripCard}>
        <Text style={[styles.stripTitle, { color: palette.textPrimary, textAlign }]}>
          {t.nutrition.budget.dayStatusTitle}
        </Text>
        <Text style={[styles.stripHint, { color: palette.textMuted, textAlign }]}>
          {t.nutrition.budget.dayStatusHint}
        </Text>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.daysScroll}
        >
          {overview.perDay.map(({ day, summary }) => {
            const isActive = day.dayNumber === plan.activeDayNumber;
            const pct =
              summary.totalCount > 0
                ? Math.round((summary.completedCount / summary.totalCount) * 100)
                : 0;
            return (
              <Pressable
                key={day.dayNumber}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  onJumpToDay(day.dayNumber);
                }}
                style={({ pressed }) => [
                  styles.dayTile,
                  {
                    backgroundColor: summary.isComplete
                      ? palette.primaryBg
                      : palette.surface,
                    borderColor: isActive
                      ? palette.textPrimary
                      : summary.isComplete
                        ? palette.primaryBg
                        : palette.border,
                    borderWidth: isActive ? 2 : 1,
                    opacity: pressed ? 0.8 : 1,
                  },
                ]}
              >
                <View style={styles.dayTopRow}>
                  <Text
                    style={[
                      styles.dayNum,
                      {
                        color: summary.isComplete
                          ? palette.primaryText
                          : palette.textPrimary,
                      },
                    ]}
                  >
                    D{day.dayNumber}
                  </Text>
                  {summary.isComplete && (
                    <CheckCircle2 size={12} color={palette.primaryText} />
                  )}
                </View>
                <Text
                  style={[
                    styles.dayKcal,
                    {
                      color: summary.isComplete
                        ? palette.primaryText
                        : palette.textSecondary,
                    },
                  ]}
                >
                  {formatNum(Math.round(summary.calories))}
                </Text>
                <Text
                  style={[
                    styles.dayPct,
                    {
                      color: summary.isComplete
                        ? palette.primaryText
                        : palette.textMuted,
                    },
                  ]}
                >
                  {pct}%
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </SurfaceCard>
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    gap: 12,
  },
  summaryCard: {
    gap: 10,
  },
  headerRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  titleWrap: {
    alignItems: 'center',
    gap: 7,
  },
  title: {
    fontSize: 15,
    fontWeight: '800',
  },
  daysPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  daysPillText: {
    fontSize: 11,
    fontWeight: '800',
  },
  planName: {
    fontSize: 12,
    fontWeight: '600',
  },
  progressBlock: {
    gap: 6,
  },
  progressMeta: {
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  progressLabel: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  progressPct: {
    fontSize: 12,
    fontWeight: '800',
  },
  progressTrack: {
    height: 8,
    borderRadius: 999,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 999,
  },
  avgGrid: {
    gap: 6,
    marginTop: 2,
  },
  avgCell: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: 4,
    borderRadius: 12,
    borderWidth: 1,
    gap: 2,
  },
  avgVal: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  avgLbl: {
    fontSize: 10,
    fontWeight: '600',
    textAlign: 'center',
  },
  stripCard: {
    gap: 8,
  },
  stripTitle: {
    fontSize: 14,
    fontWeight: '800',
  },
  stripHint: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  daysScroll: {
    gap: 8,
    paddingTop: 2,
    paddingBottom: 2,
  },
  dayTile: {
    width: 68,
    paddingVertical: 9,
    paddingHorizontal: 7,
    borderRadius: 12,
    alignItems: 'center',
    gap: 3,
  },
  dayTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  dayNum: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  dayKcal: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  dayPct: {
    fontSize: 10,
    fontWeight: '600',
  },
});
