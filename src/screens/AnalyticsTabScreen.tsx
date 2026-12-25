import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import {
  Award,
  CalendarCheck2,
  Flame,
  TrendingUp,
} from 'lucide-react-native';
import { useTheme } from '../theme/ThemeContext';
import { useI18n } from '../i18n/I18nContext';
import { useAppData } from '../context/AppDataContext';
import { SurfaceCard } from '../components/common/SurfaceCard';
import { BarChartSvg } from '../components/analytics/BarChartSvg';
import {
  AnnualHeatmapGrid,
  DayCompletionRing,
  TrendLineAreaSvg,
} from '../components/analytics/AnalyticsCharts';
import {
  computeAnalyticsSnapshot,
  type AnalyticsTimeframe,
  type HeatmapCell,
} from '../utils/analyticsUtils';
import { formatNum } from '../utils/nutritionUtils';

const TIMEFRAMES: AnalyticsTimeframe[] = ['day', 'week', 'month', 'year'];

const HabitProgressBar: React.FC<{
  name: string;
  color: string;
  done: number;
  target: number;
  pct: number;
}> = ({ name, color, done, target, pct }) => {
  const { palette } = useTheme();
  const { rowDirection } = useI18n();
  const widthPct = useSharedValue(0);

  useEffect(() => {
    widthPct.value = withTiming(Math.max(0, Math.min(100, pct)), {
      duration: 420,
      easing: Easing.out(Easing.cubic),
    });
  }, [pct, widthPct]);

  const fillStyle = useAnimatedStyle(() => ({
    width: `${widthPct.value}%`,
  }));

  return (
    <View style={styles.hbRow}>
      <View style={[styles.hbTop, { flexDirection: rowDirection }]}>
        <View style={[styles.hbNameWrap, { flexDirection: rowDirection }]}>
          <View style={[styles.hbDot, { backgroundColor: color }]} />
          <Text numberOfLines={1} style={[styles.hbName, { color: palette.textPrimary }]}>
            {name}
          </Text>
        </View>
        <Text style={[styles.hbMeta, { color: palette.textMuted }]}>
          {done}/{target} ({pct}%)
        </Text>
      </View>
      <View style={[styles.hbTrack, { backgroundColor: palette.surface }]}>
        <Animated.View style={[styles.hbFill, { backgroundColor: color }, fillStyle]} />
      </View>
    </View>
  );
};

export const AnalyticsTabScreen: React.FC = () => {
  const { palette } = useTheme();
  const { isRTL, rowDirection, textAlign, t } = useI18n();
  const { state, allLogEntries, dailyMacroGoal } = useAppData();

  const [timeframe, setTimeframe] = useState<AnalyticsTimeframe>('week');
  const [tabBarWidth, setTabBarWidth] = useState(0);
  const [selectedWeekIdx, setSelectedWeekIdx] = useState<number | null>(null);
  const [selectedMonthIdx, setSelectedMonthIdx] = useState<number | null>(null);
  const [selectedHeatCell, setSelectedHeatCell] = useState<HeatmapCell | null>(null);

  const snapshot = useMemo(
    () =>
      computeAnalyticsSnapshot({
        allLogEntries,
        dailyMacroGoal,
        habits: state.habits,
        tables: state.tables,
      }),
    [allLogEntries, dailyMacroGoal, state.habits, state.tables]
  );

  // Sliding active pill animation
  const pillIndex = useSharedValue(TIMEFRAMES.indexOf(timeframe));
  useEffect(() => {
    const idx = TIMEFRAMES.indexOf(timeframe);
    const visualIdx = isRTL ? TIMEFRAMES.length - 1 - idx : idx;
    pillIndex.value = withSpring(visualIdx, { stiffness: 420, damping: 32, mass: 0.7 });
  }, [timeframe, isRTL, pillIndex]);

  const slotW = tabBarWidth > 8 ? (tabBarWidth - 8) / 4 : 0;
  const slidingPillStyle = useAnimatedStyle(() => ({
    width: slotW,
    transform: [{ translateX: pillIndex.value * slotW }],
  }));

  const weekChartPoints = useMemo(
    () =>
      snapshot.weekStats.days.map((d) => ({
        key: d.key,
        label: d.label,
        value: d.rate,
      })),
    [snapshot.weekStats.days]
  );

  const weekCaloriesBuckets = useMemo(
    () =>
      snapshot.weekStats.days.map((d) => ({
        key: d.key,
        label: d.label,
        value: d.calories,
      })),
    [snapshot.weekStats.days]
  );

  const monthChartPoints = useMemo(
    () =>
      snapshot.monthStats.points.map((p) => ({
        key: p.key,
        label: p.label,
        value: p.rate,
      })),
    [snapshot.monthStats.points]
  );

  const activeWeekPoint =
    selectedWeekIdx !== null ? snapshot.weekStats.days[selectedWeekIdx] : null;
  const activeMonthPoint =
    selectedMonthIdx !== null ? snapshot.monthStats.points[selectedMonthIdx] : null;

  const chartColor = palette.isBw
    ? '#e5e5e5'
    : palette.accents.teal.solid;

  return (
    <View style={[styles.screen, { backgroundColor: palette.canvas }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Eyebrow + Title + Sliding 4-Timeframe Pill */}
        <View style={styles.headerBlock}>
          <Text style={[styles.eyebrow, { color: palette.textMuted, textAlign }]}>
            {t.analytics.eyebrow}
          </Text>
          <Text style={[styles.pageTitle, { color: palette.textPrimary, textAlign }]}>
            {t.analytics.habitAnalyticsTitle}
          </Text>
        </View>

        <View
          onLayout={(e) => setTabBarWidth(e.nativeEvent.layout.width)}
          style={[
            styles.timeframeWrap,
            {
              flexDirection: rowDirection,
              backgroundColor: palette.card,
              borderColor: palette.border,
            },
          ]}
        >
          {slotW > 0 && (
            <Animated.View
              style={[
                styles.slidingPill,
                { backgroundColor: palette.primaryBg },
                slidingPillStyle,
              ]}
            />
          )}
          {TIMEFRAMES.map((tf) => {
            const active = timeframe === tf;
            return (
              <Pressable
                key={tf}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setTimeframe(tf);
                }}
                style={styles.tfBtn}
              >
                <Text
                  style={[
                    styles.tfText,
                    {
                      color: active ? palette.primaryText : palette.textSecondary,
                      fontWeight: active ? '800' : '600',
                    },
                  ]}
                >
                  {t.analytics.timeframes[tf]}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Desktop-Matched 2x2 KPI Grid */}
        <View style={[styles.kpiRow, { flexDirection: rowDirection }]}>
          <SurfaceCard padding={12} style={styles.kpiCard}>
            <View style={[styles.kpiTop, { flexDirection: rowDirection }]}>
              <CalendarCheck2 size={14} color={palette.accents.teal.solid} />
              <Text style={[styles.kpiLabel, { color: palette.textSecondary }]}>
                {t.analytics.kpiTodayScore}
              </Text>
            </View>
            <Text style={[styles.kpiVal, { color: palette.textPrimary }]}>
              {snapshot.dayStats.rate}%
            </Text>
            <Text style={[styles.kpiSub, { color: palette.textMuted }]}>
              {snapshot.dayStats.completed}/{snapshot.dayStats.total} {t.habits.doneTodayLabel}
            </Text>
          </SurfaceCard>

          <SurfaceCard padding={12} style={styles.kpiCard}>
            <View style={[styles.kpiTop, { flexDirection: rowDirection }]}>
              <TrendingUp size={14} color={palette.accents.sky.solid} />
              <Text style={[styles.kpiLabel, { color: palette.textSecondary }]}>
                {t.analytics.kpi7DayAvg}
              </Text>
            </View>
            <Text style={[styles.kpiVal, { color: palette.textPrimary }]}>
              {snapshot.weekStats.avgRate}%
            </Text>
            <Text style={[styles.kpiSub, { color: palette.textMuted }]}>
              {formatNum(snapshot.dayStats.todayCalories)} kcal {t.analytics.todayShort}
            </Text>
          </SurfaceCard>
        </View>

        <View style={[styles.kpiRow, { flexDirection: rowDirection }]}>
          <SurfaceCard padding={12} style={styles.kpiCard}>
            <View style={[styles.kpiTop, { flexDirection: rowDirection }]}>
              <Award size={14} color={palette.accents.violet.solid} />
              <Text style={[styles.kpiLabel, { color: palette.textSecondary }]}>
                {t.analytics.kpi30DayCheckins}
              </Text>
            </View>
            <Text style={[styles.kpiVal, { color: palette.textPrimary }]}>
              {snapshot.monthStats.totalCheckins}
            </Text>
            <Text style={[styles.kpiSub, { color: palette.textMuted }]}>
              {snapshot.monthStats.activeDays}/30 {t.analytics.activeDaysShort}
            </Text>
          </SurfaceCard>

          <SurfaceCard padding={12} style={styles.kpiCard}>
            <View style={[styles.kpiTop, { flexDirection: rowDirection }]}>
              <Flame size={14} color={palette.accents.amber.solid} />
              <Text style={[styles.kpiLabel, { color: palette.textSecondary }]}>
                {t.analytics.kpiBestStreak}
              </Text>
            </View>
            <Text style={[styles.kpiVal, { color: palette.textPrimary }]}>
              {snapshot.bestStreak}
            </Text>
            <Text style={[styles.kpiSub, { color: palette.textMuted }]}>
              {snapshot.yearStats.totalYearCheckins} {t.analytics.yearCheckinsShort}
            </Text>
          </SurfaceCard>
        </View>

        {/* DAY VIEW */}
        {timeframe === 'day' && (
          <>
            <SurfaceCard padding={16} style={styles.chartCard}>
              <Text style={[styles.chartTitle, { color: palette.textPrimary, textAlign }]}>
                {t.analytics.dayRingTitle}
              </Text>
              <Text style={[styles.chartSub, { color: palette.textMuted, textAlign }]}>
                {snapshot.todayISO}
              </Text>
              <DayCompletionRing
                rate={snapshot.dayStats.rate}
                completed={snapshot.dayStats.completed}
                total={snapshot.dayStats.total}
                doneLabel={t.planner.statuses.finished}
              />
            </SurfaceCard>

            <SurfaceCard padding={14} style={styles.chartCard}>
              <Text style={[styles.chartTitle, { color: palette.textPrimary, textAlign }]}>
                {t.analytics.sessionBreakdownTitle}
              </Text>
              <View style={styles.sessionGrid}>
                {snapshot.dayStats.sessionData.map((s) => (
                  <View
                    key={s.slot}
                    style={[
                      styles.sessionCard,
                      { backgroundColor: palette.surface, borderColor: palette.border },
                    ]}
                  >
                    <Text style={[styles.sessionName, { color: palette.textPrimary }]}>
                      {t.habits.sessions[s.slot]}
                    </Text>
                    <Text style={[styles.sessionRange, { color: palette.textMuted }]}>
                      {s.range}
                    </Text>
                    <Text style={[styles.sessionCount, { color: palette.textPrimary }]}>
                      {s.count}
                    </Text>
                  </View>
                ))}
              </View>
            </SurfaceCard>
          </>
        )}

        {/* WEEK VIEW */}
        {timeframe === 'week' && (
          <>
            <SurfaceCard padding={14} style={styles.chartCard}>
              <View style={[styles.chartHeadRow, { flexDirection: rowDirection }]}>
                <Text style={[styles.chartTitle, { color: palette.textPrimary }]}>
                  {t.analytics.weekComparisonTitle}
                </Text>
                {activeWeekPoint && (
                  <Text style={[styles.tooltipPill, { color: palette.textPrimary }]}>
                    {activeWeekPoint.iso}: {activeWeekPoint.rate}%
                  </Text>
                )}
              </View>
              <TrendLineAreaSvg
                points={weekChartPoints}
                strokeColor={chartColor}
                selectedIdx={selectedWeekIdx}
                onSelectPoint={setSelectedWeekIdx}
              />
            </SurfaceCard>

            <SurfaceCard padding={14} style={styles.chartCard}>
              <Text style={[styles.chartTitle, { color: palette.textPrimary, textAlign }]}>
                {t.analytics.habitBreakdownTitle}
              </Text>
              <View style={styles.hbList}>
                {snapshot.weekStats.habitBreakdown.map((hb) => (
                  <HabitProgressBar
                    key={hb.id}
                    name={hb.name}
                    color={palette.isBw ? '#e5e5e5' : palette.accents[hb.color].solid}
                    done={hb.done}
                    target={hb.target}
                    pct={hb.pct}
                  />
                ))}
              </View>
            </SurfaceCard>

            <SurfaceCard padding={14} style={styles.chartCard}>
              <Text style={[styles.chartTitle, { color: palette.textPrimary, textAlign }]}>
                {t.analytics.caloriesChartTitle}
              </Text>
              <BarChartSvg
                buckets={weekCaloriesBuckets}
                barColor={palette.caloriesRing}
                targetValue={dailyMacroGoal.calorieGoal}
              />
            </SurfaceCard>
          </>
        )}

        {/* MONTH VIEW */}
        {timeframe === 'month' && (
          <>
            <View style={[styles.kpiRow, { flexDirection: rowDirection }]}>
              <SurfaceCard padding={10} style={styles.miniCard}>
                <Text style={[styles.miniVal, { color: palette.textPrimary }]}>
                  {snapshot.monthStats.avgRate}%
                </Text>
                <Text style={[styles.miniLbl, { color: palette.textMuted }]}>
                  {t.analytics.avgRateLabel}
                </Text>
              </SurfaceCard>
              <SurfaceCard padding={10} style={styles.miniCard}>
                <Text style={[styles.miniVal, { color: palette.textPrimary }]}>
                  {snapshot.monthStats.totalCheckins}
                </Text>
                <Text style={[styles.miniLbl, { color: palette.textMuted }]}>
                  {t.habits.totalCheckins}
                </Text>
              </SurfaceCard>
              <SurfaceCard padding={10} style={styles.miniCard}>
                <Text style={[styles.miniVal, { color: palette.textPrimary }]}>
                  {snapshot.monthStats.activeDays}/30
                </Text>
                <Text style={[styles.miniLbl, { color: palette.textMuted }]}>
                  {t.analytics.activeDaysShort}
                </Text>
              </SurfaceCard>
            </View>

            <SurfaceCard padding={14} style={styles.chartCard}>
              <View style={[styles.chartHeadRow, { flexDirection: rowDirection }]}>
                <Text style={[styles.chartTitle, { color: palette.textPrimary }]}>
                  {t.analytics.monthTrendTitle}
                </Text>
                {activeMonthPoint && (
                  <Text style={[styles.tooltipPill, { color: palette.textPrimary }]}>
                    {activeMonthPoint.iso}: {activeMonthPoint.rate}%
                  </Text>
                )}
              </View>
              <TrendLineAreaSvg
                points={monthChartPoints}
                strokeColor={palette.isBw ? '#ffffff' : palette.accents.amber.solid}
                selectedIdx={selectedMonthIdx}
                onSelectPoint={setSelectedMonthIdx}
              />
            </SurfaceCard>
          </>
        )}

        {/* YEAR VIEW */}
        {timeframe === 'year' && (
          <>
            <SurfaceCard padding={14} style={styles.chartCard}>
              <Text style={[styles.chartTitle, { color: palette.textPrimary, textAlign }]}>
                {snapshot.yearStats.year} · {t.analytics.yearOverviewTitle}
              </Text>
              <BarChartSvg
                buckets={snapshot.yearStats.monthlyData}
                barColor={palette.isBw ? '#d4d4d4' : palette.accents.emerald.solid}
                targetValue={100}
                unitSuffix="%"
              />
            </SurfaceCard>

            <SurfaceCard padding={14} style={styles.chartCard}>
              <Text style={[styles.chartTitle, { color: palette.textPrimary, textAlign }]}>
                {t.analytics.heatmapTitle}
              </Text>
              <Text style={[styles.chartSub, { color: palette.textMuted, textAlign }]}>
                {selectedHeatCell
                  ? `${selectedHeatCell.iso}: ${selectedHeatCell.count}/${selectedHeatCell.total}`
                  : t.analytics.heatmapTapHint}
              </Text>
              <AnnualHeatmapGrid
                weeks={snapshot.yearStats.weeks}
                selectedCell={selectedHeatCell}
                onSelectCell={setSelectedHeatCell}
              />
            </SurfaceCard>
          </>
        )}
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
    gap: 11,
  },
  headerBlock: { gap: 2, paddingHorizontal: 2 },
  eyebrow: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  pageTitle: {
    fontSize: 21,
    fontWeight: '900',
    letterSpacing: -0.4,
  },
  timeframeWrap: {
    padding: 4,
    borderRadius: 14,
    borderWidth: 1,
    position: 'relative',
    overflow: 'hidden',
  },
  slidingPill: {
    position: 'absolute',
    top: 4,
    bottom: 4,
    left: 4,
    borderRadius: 10,
  },
  tfBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 9,
    zIndex: 1,
  },
  tfText: { fontSize: 12.5 },
  kpiRow: { gap: 10 },
  kpiCard: { flex: 1, gap: 3 },
  kpiTop: { alignItems: 'center', gap: 5 },
  kpiLabel: { fontSize: 11.5, fontWeight: '700' },
  kpiVal: { fontSize: 22, fontWeight: '900' },
  kpiSub: { fontSize: 10.5, fontWeight: '600' },
  miniCard: { flex: 1, alignItems: 'center', gap: 2 },
  miniVal: { fontSize: 17, fontWeight: '900' },
  miniLbl: { fontSize: 10.5, fontWeight: '600' },
  chartCard: { gap: 8 },
  chartHeadRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  chartTitle: { fontSize: 14.5, fontWeight: '800' },
  chartSub: { fontSize: 11.5, fontWeight: '600' },
  tooltipPill: { fontSize: 11.5, fontWeight: '800' },
  sessionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  sessionCard: {
    width: '48.5%',
    padding: 11,
    borderRadius: 12,
    borderWidth: 1,
    gap: 2,
  },
  sessionName: { fontSize: 13, fontWeight: '800' },
  sessionRange: { fontSize: 10.5, fontWeight: '600' },
  sessionCount: { fontSize: 19, fontWeight: '900', marginTop: 2 },
  hbList: { gap: 10 },
  hbRow: { gap: 5 },
  hbTop: { alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  hbNameWrap: { flex: 1, alignItems: 'center', gap: 7 },
  hbDot: { width: 8, height: 8, borderRadius: 99 },
  hbName: { flex: 1, fontSize: 12.5, fontWeight: '700' },
  hbMeta: { fontSize: 11, fontWeight: '700' },
  hbTrack: { height: 7, borderRadius: 99, overflow: 'hidden' },
  hbFill: { height: '100%', borderRadius: 99 },
});
