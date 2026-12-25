import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import Animated, {
  Easing,
  useAnimatedProps,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { CheckCheck, Flame, RotateCcw, Target } from 'lucide-react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useI18n } from '../../i18n/I18nContext';
import { SurfaceCard } from '../common/SurfaceCard';
import { formatNum, type DayNutritionSummary } from '../../utils/nutritionUtils';
import type { DailyMacroGoal } from '../../types/models';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

interface ProgressRingProps {
  size: number;
  strokeWidth: number;
  progress: number; // 0..1+ (clamped to 1 visually on stroke)
  color: string;
  trackColor: string;
  children?: React.ReactNode;
}

const ProgressRing: React.FC<ProgressRingProps> = ({
  size,
  strokeWidth,
  progress,
  color,
  trackColor,
  children,
}) => {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : 0));

  const animatedProgress = useSharedValue(clamped);

  useEffect(() => {
    animatedProgress.value = withTiming(clamped, {
      duration: 420,
      easing: Easing.out(Easing.cubic),
    });
  }, [clamped, animatedProgress]);

  const animatedProps = useAnimatedProps(() => ({
    strokeDashoffset: circumference * (1 - animatedProgress.value),
  }));

  const half = size / 2;

  return (
    <View style={[styles.ringContainer, { width: size, height: size }]}>
      <Svg width={size} height={size}>
        <Circle
          cx={half}
          cy={half}
          r={radius}
          stroke={trackColor}
          strokeWidth={strokeWidth}
          fill="none"
        />
        <AnimatedCircle
          cx={half}
          cy={half}
          r={radius}
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={`${circumference} ${circumference}`}
          animatedProps={animatedProps}
          rotation={-90}
          originX={half}
          originY={half}
        />
      </Svg>
      <View style={styles.ringCenter} pointerEvents="none">
        {children}
      </View>
    </View>
  );
};

interface NutritionRingsCardProps {
  summary: DayNutritionSummary;
  dailyCalorieTarget: number;
  dailyMacroGoal: DailyMacroGoal;
  onToggleDayComplete: (nextComplete: boolean) => void;
}

export const NutritionRingsCard: React.FC<NutritionRingsCardProps> = ({
  summary,
  dailyCalorieTarget,
  dailyMacroGoal,
  onToggleDayComplete,
}) => {
  const { palette } = useTheme();
  const { rowDirection, textAlign, t } = useI18n();
  const [macroTargetMode, setMacroTargetMode] = useState<'plan' | 'goal'>('plan');

  const kcalTarget =
    macroTargetMode === 'goal'
      ? Math.max(500, dailyMacroGoal.calorieGoal)
      : Math.max(500, dailyCalorieTarget);
  const kcalConsumed = Math.round(summary.completedCalories);
  const kcalPlanned = Math.round(summary.calories);
  const kcalDiff = Math.round(kcalTarget - summary.completedCalories);
  const kcalPct = kcalTarget > 0 ? Math.round((summary.completedCalories / kcalTarget) * 100) : 0;
  const kcalProgress = kcalTarget > 0 ? summary.completedCalories / kcalTarget : 0;

  const proteinTarget =
    macroTargetMode === 'goal'
      ? Math.max(1, dailyMacroGoal.proteinGoalGrams)
      : Math.max(1, summary.protein);
  const carbsTarget =
    macroTargetMode === 'goal'
      ? Math.max(1, dailyMacroGoal.carbsGoalGrams)
      : Math.max(1, summary.carbs);
  const fatTarget =
    macroTargetMode === 'goal'
      ? Math.max(1, dailyMacroGoal.fatGoalGrams)
      : Math.max(1, summary.fat);

  const macroItems = [
    {
      key: 'protein',
      label: t.nutrition.rings.protein,
      consumed: summary.completedProtein,
      target: proteinTarget,
      color: palette.proteinRing,
    },
    {
      key: 'carbs',
      label: t.nutrition.rings.carbs,
      consumed: summary.completedCarbs,
      target: carbsTarget,
      color: palette.carbsRing,
    },
    {
      key: 'fat',
      label: t.nutrition.rings.fat,
      consumed: summary.completedFat,
      target: fatTarget,
      color: palette.fatRing,
    },
  ];

  return (
    <SurfaceCard padding={16} style={styles.card}>
      {/* Top Header + Target Mode Toggle */}
      <View style={[styles.headerRow, { flexDirection: rowDirection }]}>
        <View style={[styles.titleWrap, { flexDirection: rowDirection }]}>
          <Flame size={16} color={palette.caloriesRing} />
          <Text style={[styles.cardTitle, { color: palette.textPrimary, textAlign }]}>
            {t.nutrition.rings.title}
          </Text>
        </View>

        <Pressable
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            setMacroTargetMode((prev) => (prev === 'plan' ? 'goal' : 'plan'));
          }}
          style={({ pressed }) => [
            styles.modeChip,
            {
              flexDirection: rowDirection,
              backgroundColor: palette.surface,
              borderColor: palette.borderStrong,
              opacity: pressed ? 0.78 : 1,
            },
          ]}
        >
          <Target size={12} color={palette.textSecondary} />
          <Text style={[styles.modeChipText, { color: palette.textSecondary }]}>
            {macroTargetMode === 'plan'
              ? t.nutrition.rings.modePlan
              : t.nutrition.rings.modeGoal}
          </Text>
        </Pressable>
      </View>

      {/* Primary Calories Ring + Side KPIs */}
      <View style={[styles.heroRow, { flexDirection: rowDirection }]}>
        <ProgressRing
          size={134}
          strokeWidth={11}
          progress={kcalProgress}
          color={palette.caloriesRing}
          trackColor={palette.ringTrack}
        >
          <Text style={[styles.kcalBig, { color: palette.textPrimary }]}>
            {formatNum(kcalConsumed)}
          </Text>
          <Text style={[styles.kcalSub, { color: palette.textMuted }]}>
            / {formatNum(Math.round(kcalTarget))} {t.nutrition.rings.kcal}
          </Text>
          <View
            style={[
              styles.pctPill,
              {
                backgroundColor: palette.surface,
                borderColor: palette.border,
              },
            ]}
          >
            <Text style={[styles.pctText, { color: palette.caloriesRing }]}>
              {kcalPct}%
            </Text>
          </View>
        </ProgressRing>

        <View style={styles.kpiCol}>
          <View
            style={[
              styles.kpiTile,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}
          >
            <Text style={[styles.kpiLabel, { color: palette.textMuted, textAlign }]}>
              {kcalDiff >= 0 ? t.nutrition.rings.remaining : t.nutrition.rings.over}
            </Text>
            <Text
              style={[
                styles.kpiValue,
                {
                  color: kcalDiff >= 0 ? palette.textPrimary : palette.warning,
                  textAlign,
                },
              ]}
            >
              {formatNum(Math.abs(kcalDiff))} {t.nutrition.rings.kcal}
            </Text>
          </View>

          <View style={[styles.kpiSplitRow, { flexDirection: rowDirection }]}>
            <View
              style={[
                styles.kpiMiniTile,
                { backgroundColor: palette.surface, borderColor: palette.border },
              ]}
            >
              <Text style={[styles.kpiLabel, { color: palette.textMuted, textAlign }]}>
                {t.nutrition.rings.planned}
              </Text>
              <Text style={[styles.kpiMiniVal, { color: palette.textPrimary, textAlign }]}>
                {formatNum(kcalPlanned)}
              </Text>
            </View>

            <View
              style={[
                styles.kpiMiniTile,
                { backgroundColor: palette.surface, borderColor: palette.border },
              ]}
            >
              <Text style={[styles.kpiLabel, { color: palette.textMuted, textAlign }]}>
                {t.nutrition.rings.mealsDone}
              </Text>
              <Text style={[styles.kpiMiniVal, { color: palette.textPrimary, textAlign }]}>
                {summary.completedCount}/{summary.totalCount}
              </Text>
            </View>
          </View>
        </View>
      </View>

      {/* 3 Side-by-Side Animated Macro Rings (Protein / Carbs / Fat in جم) */}
      <View
        style={[
          styles.macroRow,
          {
            flexDirection: rowDirection,
            borderTopColor: palette.border,
          },
        ]}
      >
        {macroItems.map((m) => {
          const pct = m.target > 0 ? Math.round((m.consumed / m.target) * 100) : 0;
          return (
            <View key={m.key} style={styles.macroCell}>
              <ProgressRing
                size={76}
                strokeWidth={7}
                progress={m.target > 0 ? m.consumed / m.target : 0}
                color={m.color}
                trackColor={palette.ringTrack}
              >
                <Text style={[styles.macroPct, { color: palette.textPrimary }]}>
                  {pct}%
                </Text>
              </ProgressRing>
              <Text style={[styles.macroLabel, { color: palette.textPrimary }]}>
                {m.label}
              </Text>
              <Text style={[styles.macroNums, { color: palette.textSecondary }]}>
                {formatNum(Math.round(m.consumed))}/{formatNum(Math.round(m.target))} جم
              </Text>
            </View>
          );
        })}
      </View>

      {/* 1-Tap Mark Day Complete / Clear Day CTA */}
      <Pressable
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
          onToggleDayComplete(!summary.isComplete);
        }}
        style={({ pressed }) => [
          styles.completeBtn,
          {
            flexDirection: rowDirection,
            backgroundColor: summary.isComplete ? palette.surface : palette.primaryBg,
            borderColor: summary.isComplete ? palette.borderStrong : palette.primaryBg,
            opacity: pressed ? 0.8 : 1,
          },
        ]}
      >
        {summary.isComplete ? (
          <RotateCcw size={15} color={palette.textPrimary} />
        ) : (
          <CheckCheck size={16} color={palette.primaryText} />
        )}
        <Text
          style={[
            styles.completeBtnText,
            {
              color: summary.isComplete ? palette.textPrimary : palette.primaryText,
            },
          ]}
        >
          {summary.isComplete
            ? t.nutrition.rings.clearDay
            : t.nutrition.rings.markDayComplete}
        </Text>
      </Pressable>
    </SurfaceCard>
  );
};

const styles = StyleSheet.create({
  card: {
    gap: 14,
  },
  headerRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  titleWrap: {
    alignItems: 'center',
    gap: 6,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  modeChip: {
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  modeChipText: {
    fontSize: 11,
    fontWeight: '700',
  },
  heroRow: {
    alignItems: 'center',
    gap: 14,
  },
  ringContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringCenter: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  kcalBig: {
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: -0.6,
  },
  kcalSub: {
    fontSize: 10,
    fontWeight: '600',
    marginTop: 1,
  },
  pctPill: {
    marginTop: 5,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    borderWidth: 1,
  },
  pctText: {
    fontSize: 11,
    fontWeight: '800',
  },
  kpiCol: {
    flex: 1,
    gap: 8,
  },
  kpiTile: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
  },
  kpiSplitRow: {
    gap: 8,
  },
  kpiMiniTile: {
    flex: 1,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
  },
  kpiLabel: {
    fontSize: 10.5,
    fontWeight: '600',
  },
  kpiValue: {
    fontSize: 15,
    fontWeight: '800',
    marginTop: 2,
  },
  kpiMiniVal: {
    fontSize: 13.5,
    fontWeight: '800',
    marginTop: 2,
  },
  macroRow: {
    paddingTop: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    justifyContent: 'space-between',
    gap: 8,
  },
  macroCell: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
  },
  macroPct: {
    fontSize: 13,
    fontWeight: '800',
  },
  macroLabel: {
    fontSize: 12,
    fontWeight: '700',
    marginTop: 2,
  },
  macroNums: {
    fontSize: 10.5,
    fontWeight: '600',
  },
  completeBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 11,
    borderRadius: 14,
    borderWidth: 1,
  },
  completeBtnText: {
    fontSize: 13,
    fontWeight: '800',
  },
});
