import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import {
  BarChart3,
  Flame,
  LayoutGrid,
  Repeat,
  Target,
} from 'lucide-react-native';
import { useTheme } from '../theme/ThemeContext';
import { useI18n } from '../i18n/I18nContext';
import { useAppData } from '../context/AppDataContext';
import { SurfaceCard } from '../components/common/SurfaceCard';
import { BarChartSvg } from '../components/analytics/BarChartSvg';
import {
  computeAnalyticsSnapshot,
  type AnalyticsTimeframe,
} from '../utils/analyticsUtils';
import { formatNum } from '../utils/nutritionUtils';
import { TABLE_TYPE_META, type SessionSlot } from '../types/models';

const TIMEFRAMES: AnalyticsTimeframe[] = ['day', 'week', 'month', 'year'];
const SESSION_KEYS: SessionSlot[] = ['morning', 'afternoon', 'evening', 'night'];

export const AnalyticsTabScreen: React.FC = () => {
  const { palette } = useTheme();
  const { isRTL, rowDirection, textAlign, t } = useI18n();
  const { state, allLogEntries, dailyMacroGoal } = useAppData();

  const [timeframe, setTimeframe] = useState<AnalyticsTimeframe>('week');

  const snapshot = useMemo(
    () =>
      computeAnalyticsSnapshot({
        timeframe,
        allLogEntries,
        dailyMacroGoal,
        habits: state.habits,
        tables: state.tables,
      }),
    [timeframe, allLogEntries, dailyMacroGoal, state.habits, state.tables]
  );

  const maxSessionCount = Math.max(
    1,
    ...SESSION_KEYS.map((k) => snapshot.sessionCounts[k] ?? 0)
  );

  return (
    <View style={[styles.screen, { backgroundColor: palette.canvas }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* 4-Timeframe Switcher */}
        <View
          style={[
            styles.timeframeWrap,
            {
              flexDirection: rowDirection,
              backgroundColor: palette.card,
              borderColor: palette.border,
            },
          ]}
        >
          {TIMEFRAMES.map((tf) => {
            const active = timeframe === tf;
            return (
              <Pressable
                key={tf}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setTimeframe(tf);
                }}
                style={[
                  styles.tfBtn,
                  {
                    backgroundColor: active ? palette.primaryBg : 'transparent',
                  },
                ]}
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

        {/* KPI Summary Grid (2x2) */}
        <View style={[styles.kpiRow, { flexDirection: rowDirection }]}>
          <SurfaceCard padding={12} style={styles.kpiCard}>
            <View style={[styles.kpiTop, { flexDirection: rowDirection }]}>
              <Flame size={14} color={palette.caloriesRing} />
              <Text style={[styles.kpiLabel, { color: palette.textSecondary }]}>
                {t.analytics.kpiAvgKcal}
              </Text>
            </View>
            <Text style={[styles.kpiVal, { color: palette.textPrimary }]}>
              {formatNum(snapshot.avgCalories)}
            </Text>
            <Text style={[styles.kpiSub, { color: palette.textMuted }]}>
              / {formatNum(Math.round(dailyMacroGoal.calorieGoal))} kcal
            </Text>
          </SurfaceCard>

          <SurfaceCard padding={12} style={styles.kpiCard}>
            <View style={[styles.kpiTop, { flexDirection: rowDirection }]}>
              <Repeat size={14} color={palette.textPrimary} />
              <Text style={[styles.kpiLabel, { color: palette.textSecondary }]}>
                {t.analytics.kpiHabits}
              </Text>
            </View>
            <Text style={[styles.kpiVal, { color: palette.textPrimary }]}>
              {snapshot.habitsPct}%
            </Text>
            <Text style={[styles.kpiSub, { color: palette.textMuted }]}>
              {snapshot.activeStreaks} {t.habits.streaksLabel}
            </Text>
          </SurfaceCard>
        </View>

        <View style={[styles.kpiRow, { flexDirection: rowDirection }]}>
          <SurfaceCard padding={12} style={styles.kpiCard}>
            <View style={[styles.kpiTop, { flexDirection: rowDirection }]}>
              <Target size={14} color={palette.textPrimary} />
              <Text style={[styles.kpiLabel, { color: palette.textSecondary }]}>
                {t.analytics.kpiPlanner}
              </Text>
            </View>
            <Text style={[styles.kpiVal, { color: palette.textPrimary }]}>
              {snapshot.plannerPct}%
            </Text>
            <Text style={[styles.kpiSub, { color: palette.textMuted }]}>
              {snapshot.plannerDone}/{snapshot.plannerTotal}
            </Text>
          </SurfaceCard>

          <SurfaceCard padding={12} style={styles.kpiCard}>
            <View style={[styles.kpiTop, { flexDirection: rowDirection }]}>
              <BarChart3 size={14} color={palette.textPrimary} />
              <Text style={[styles.kpiLabel, { color: palette.textSecondary }]}>
                {t.analytics.kpiLoggedDays}
              </Text>
            </View>
            <Text style={[styles.kpiVal, { color: palette.textPrimary }]}>
              {snapshot.loggedDaysCount}
            </Text>
            <Text style={[styles.kpiSub, { color: palette.textMuted }]}>
              {t.analytics.loggedDaysUnit}
            </Text>
          </SurfaceCard>
        </View>

        {/* Calories vs Target Chart */}
        <SurfaceCard padding={14} style={styles.chartCard}>
          <View style={[styles.chartHeader, { flexDirection: rowDirection }]}>
            <Flame size={15} color={palette.caloriesRing} />
            <Text style={[styles.chartTitle, { color: palette.textPrimary }]}>
              {t.analytics.caloriesChartTitle}
            </Text>
          </View>
          <BarChartSvg
            buckets={snapshot.calorieBuckets}
            barColor={palette.caloriesRing}
            targetValue={timeframe === 'day' ? undefined : dailyMacroGoal.calorieGoal}
          />
        </SurfaceCard>

        {/* Habits Consistency Chart & 4-Session Breakdown */}
        <SurfaceCard padding={14} style={styles.chartCard}>
          <View style={[styles.chartHeader, { flexDirection: rowDirection }]}>
            <Repeat size={15} color={palette.textPrimary} />
            <Text style={[styles.chartTitle, { color: palette.textPrimary }]}>
              {t.analytics.habitsChartTitle}
            </Text>
          </View>
          <BarChartSvg
            buckets={snapshot.habitBuckets}
            barColor={palette.primaryBg}
            targetValue={timeframe === 'day' ? undefined : 100}
            unitSuffix={timeframe === 'day' ? '' : '%'}
          />

          <Text style={[styles.subTitle, { color: palette.textSecondary, textAlign }]}>
            {t.analytics.sessionBreakdownTitle}
          </Text>
          <View style={styles.barsStack}>
            {SESSION_KEYS.map((slot) => {
              const count = snapshot.sessionCounts[slot] ?? 0;
              const pct = Math.round((count / maxSessionCount) * 100);
              return (
                <View key={slot} style={[styles.barRow, { flexDirection: rowDirection }]}>
                  <Text style={[styles.barLabel, { color: palette.textSecondary }]}>
                    {t.habits.sessions[slot]}
                  </Text>
                  <View style={[styles.barTrack, { backgroundColor: palette.surface }]}>
                    <View
                      style={[
                        styles.barFill,
                        {
                          width: `${pct}%`,
                          backgroundColor: palette.primaryBg,
                        },
                      ]}
                    />
                  </View>
                  <Text style={[styles.barCount, { color: palette.textPrimary }]}>
                    {count}
                  </Text>
                </View>
              );
            })}
          </View>
        </SurfaceCard>

        {/* Study Planner Breakdown */}
        <SurfaceCard padding={14} style={styles.chartCard}>
          <View style={[styles.chartHeader, { flexDirection: rowDirection }]}>
            <LayoutGrid size={15} color={palette.textPrimary} />
            <Text style={[styles.chartTitle, { color: palette.textPrimary }]}>
              {t.analytics.plannerBreakdownTitle}
            </Text>
          </View>

          <View style={styles.barsStack}>
            {snapshot.byTableType.map((item) => {
              const meta = TABLE_TYPE_META[item.type];
              const accent = palette.accents[meta.accentKey];
              return (
                <View key={item.type} style={styles.typeBlock}>
                  <View style={[styles.typeTop, { flexDirection: rowDirection }]}>
                    <Text style={[styles.typeName, { color: palette.textPrimary }]}>
                      {isRTL ? meta.shortLabelAr : meta.shortLabel}
                    </Text>
                    <Text style={[styles.typeMeta, { color: palette.textSecondary }]}>
                      {item.done}/{item.total} ({item.pct}%)
                    </Text>
                  </View>
                  <View style={[styles.barTrack, { backgroundColor: palette.surface }]}>
                    <View
                      style={[
                        styles.barFill,
                        {
                          width: `${item.pct}%`,
                          backgroundColor: accent.solid,
                        },
                      ]}
                    />
                  </View>
                </View>
              );
            })}
          </View>

          {snapshot.topSubjects.length > 0 && (
            <>
              <Text style={[styles.subTitle, { color: palette.textSecondary, textAlign }]}>
                {t.analytics.topSubjectsTitle}
              </Text>
              <View style={[styles.subjectsWrap, { flexDirection: rowDirection }]}>
                {snapshot.topSubjects.map((sub) => {
                  const accent = palette.accents[sub.color];
                  return (
                    <View
                      key={sub.name}
                      style={[
                        styles.subjectChip,
                        {
                          backgroundColor: accent.softBg,
                          borderColor: accent.border,
                        },
                      ]}
                    >
                      <Text style={[styles.subjectText, { color: accent.text }]}>
                        {sub.name} · {sub.pct}%
                      </Text>
                    </View>
                  );
                })}
              </View>
            </>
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
    paddingBottom: 124,
    gap: 11,
  },
  timeframeWrap: {
    padding: 4,
    borderRadius: 14,
    borderWidth: 1,
    gap: 4,
  },
  tfBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 9,
    borderRadius: 10,
  },
  tfText: { fontSize: 12.5 },
  kpiRow: { gap: 10 },
  kpiCard: { flex: 1, gap: 3 },
  kpiTop: { alignItems: 'center', gap: 5 },
  kpiLabel: { fontSize: 11.5, fontWeight: '700' },
  kpiVal: { fontSize: 22, fontWeight: '900' },
  kpiSub: { fontSize: 10.5, fontWeight: '600' },
  chartCard: { gap: 10 },
  chartHeader: { alignItems: 'center', gap: 7 },
  chartTitle: { fontSize: 14.5, fontWeight: '800' },
  subTitle: { fontSize: 12, fontWeight: '700', marginTop: 4 },
  barsStack: { gap: 8 },
  barRow: { alignItems: 'center', gap: 8 },
  barLabel: { width: 42, fontSize: 11.5, fontWeight: '700' },
  barTrack: { flex: 1, height: 8, borderRadius: 999, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 999 },
  barCount: { width: 26, fontSize: 11.5, fontWeight: '800', textAlign: 'right' },
  typeBlock: { gap: 4 },
  typeTop: { alignItems: 'center', justifyContent: 'space-between' },
  typeName: { fontSize: 12.5, fontWeight: '700' },
  typeMeta: { fontSize: 11, fontWeight: '700' },
  subjectsWrap: { flexWrap: 'wrap', gap: 7 },
  subjectChip: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  subjectText: { fontSize: 11, fontWeight: '800' },
});
