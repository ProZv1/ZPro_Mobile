import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  withTiming,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Coffee,
  Cookie,
  History,
  Moon,
  Plus,
  Sun,
  Target,
} from 'lucide-react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useI18n } from '../../i18n/I18nContext';
import { useAppData } from '../../context/AppDataContext';
import { SurfaceCard } from '../common/SurfaceCard';
import { LogEntrySwipeRow } from './LogEntrySwipeRow';
import { AddFoodToLogModal } from './AddFoodToLogModal';
import {
  QuantityPickerModal,
  type QuantityPickerMode,
} from './QuantityPickerModal';
import { FoodFormModal, type FoodFormMode } from './FoodFormModal';
import { MacroGoalModal } from './MacroGoalModal';
import { addDaysISO, formatFriendlyDate, getTodayISO } from '../../utils/dateUtils';
import { formatNum } from '../../utils/nutritionUtils';
import {
  MEAL_TYPE_META,
  MEAL_TYPE_ORDER,
  type FoodLogEntry,
  type MealType,
  type TrackedFoodItem,
} from '../../types/models';

interface FoodLogViewProps {
  onNavigateToScan: () => void;
}

const MEAL_ICONS: Record<
  MealType,
  React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }>
> = {
  breakfast: Coffee,
  lunch: Sun,
  dinner: Moon,
  snack: Cookie,
};

interface MacroMiniBarProps {
  label: string;
  value: number;
  target: number;
  color: string;
  trackColor: string;
  unit: string;
  textColor: string;
  mutedColor: string;
}

const MacroMiniBar: React.FC<MacroMiniBarProps> = ({
  label,
  value,
  target,
  color,
  trackColor,
  unit,
  textColor,
  mutedColor,
}) => {
  const safeTarget = Math.max(1, target);
  const pct = Math.max(0, Math.min(100, (value / safeTarget) * 100));

  const fillStyle = useAnimatedStyle(() => ({
    width: withTiming(`${pct}%`, {
      duration: 360,
      easing: Easing.out(Easing.cubic),
    }),
  }));

  return (
    <View style={styles.barBlock}>
      <View style={styles.barHeaderRow}>
        <Text style={[styles.barLabel, { color: textColor }]}>{label}</Text>
        <Text style={[styles.barNumbers, { color: mutedColor }]}>
          {Math.round(value)} / {Math.round(target)} {unit}
        </Text>
      </View>
      <View style={[styles.barTrack, { backgroundColor: trackColor }]}>
        <Animated.View style={[styles.barFill, { backgroundColor: color }, fillStyle]} />
      </View>
    </View>
  );
};

export const FoodLogView: React.FC<FoodLogViewProps> = ({ onNavigateToScan }) => {
  const { palette } = useTheme();
  const { isRTL, rowDirection, textAlign, t } = useI18n();
  const {
    activeLogDate,
    setActiveLogDate,
    trackedFoods,
    logEntriesForActiveDate,
    historyDayGroups,
    activeDateTotals,
    dailyMacroGoal,
    upsertTrackedFood,
    deleteTrackedFood,
    logFoodFromItem,
    updateLogEntryQuantity,
    deleteLogEntry,
    updateDailyMacroGoal,
  } = useAppData();

  const [mode, setMode] = useState<'daily' | 'history'>('daily');
  const [addSheetMeal, setAddSheetMeal] = useState<MealType | null>(null);
  const [qtyMode, setQtyMode] = useState<QuantityPickerMode>(null);
  const [foodFormMode, setFoodFormMode] = useState<FoodFormMode>(null);
  const [goalModalOpen, setGoalModalOpen] = useState(false);

  const todayISO = getTodayISO();
  const yesterdayISO = addDaysISO(todayISO, -1);

  const formatDateHeading = (iso: string): string => {
    if (iso === todayISO) return t.nutrition.log.today;
    if (iso === yesterdayISO) return t.nutrition.log.yesterday;
    return formatFriendlyDate(iso);
  };

  const entriesByMeal = useMemo(() => {
    const grouped: Record<MealType, FoodLogEntry[]> = {
      breakfast: [],
      lunch: [],
      dinner: [],
      snack: [],
    };
    for (const entry of logEntriesForActiveDate) {
      (grouped[entry.mealType] ?? grouped.snack).push(entry);
    }
    return grouped;
  }, [logEntriesForActiveDate]);

  const kcalRemaining = Math.round(dailyMacroGoal.calorieGoal - activeDateTotals.calories);
  const isOver = kcalRemaining < 0;

  const handleSavedFoodFromLog = (savedFood: TrackedFoodItem, mealType?: MealType) => {
    if (mealType) {
      setQtyMode({
        kind: 'add',
        food: savedFood,
        mealType,
        logDateISO: activeLogDate,
      });
    }
  };

  const PrevIcon = isRTL ? ChevronRight : ChevronLeft;
  const NextIcon = isRTL ? ChevronLeft : ChevronRight;

  return (
    <View style={styles.root}>
      {/* Mode Toggle + Edit Macro Goal */}
      <View style={[styles.topActionBar, { flexDirection: rowDirection }]}>
        <View
          style={[
            styles.modeToggleWrap,
            {
              flexDirection: rowDirection,
              backgroundColor: palette.card,
              borderColor: palette.border,
            },
          ]}
        >
          <Pressable
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              setMode('daily');
            }}
            style={[
              styles.modePill,
              {
                flexDirection: rowDirection,
                backgroundColor: mode === 'daily' ? palette.primaryBg : 'transparent',
              },
            ]}
          >
            <ClipboardList
              size={13}
              color={mode === 'daily' ? palette.primaryText : palette.textSecondary}
            />
            <Text
              style={[
                styles.modePillText,
                {
                  color: mode === 'daily' ? palette.primaryText : palette.textSecondary,
                },
              ]}
            >
              {t.nutrition.log.dailyTab}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              setMode('history');
            }}
            style={[
              styles.modePill,
              {
                flexDirection: rowDirection,
                backgroundColor: mode === 'history' ? palette.primaryBg : 'transparent',
              },
            ]}
          >
            <History
              size={13}
              color={mode === 'history' ? palette.primaryText : palette.textSecondary}
            />
            <Text
              style={[
                styles.modePillText,
                {
                  color: mode === 'history' ? palette.primaryText : palette.textSecondary,
                },
              ]}
            >
              {t.nutrition.log.historyTab}
              {historyDayGroups.length > 0 ? ` (${historyDayGroups.length})` : ''}
            </Text>
          </Pressable>
        </View>

        <Pressable
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            setGoalModalOpen(true);
          }}
          style={({ pressed }) => [
            styles.goalBtn,
            {
              flexDirection: rowDirection,
              backgroundColor: palette.card,
              borderColor: palette.borderStrong,
              opacity: pressed ? 0.78 : 1,
            },
          ]}
        >
          <Target size={14} color={palette.textPrimary} />
          <Text style={[styles.goalBtnText, { color: palette.textPrimary }]}>
            {t.nutrition.log.editGoalBtn}
          </Text>
        </Pressable>
      </View>

      {mode === 'daily' ? (
        <>
          {/* Date Selector Bar */}
          <SurfaceCard padding={10}>
            <View style={[styles.dateRow, { flexDirection: rowDirection }]}>
              <Pressable
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setActiveLogDate(addDaysISO(activeLogDate, -1));
                }}
                hitSlop={8}
                style={[styles.dateStepBtn, { backgroundColor: palette.surface }]}
              >
                <PrevIcon size={18} color={palette.textPrimary} />
              </Pressable>

              <View style={styles.dateCenter}>
                <View style={[styles.dateTitleRow, { flexDirection: rowDirection }]}>
                  <Calendar size={13} color={palette.textSecondary} />
                  <Text style={[styles.dateTitle, { color: palette.textPrimary }]}>
                    {formatDateHeading(activeLogDate)}
                  </Text>
                </View>
                <Text style={[styles.dateIso, { color: palette.textMuted }]}>
                  {activeLogDate}
                </Text>
              </View>

              <Pressable
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setActiveLogDate(addDaysISO(activeLogDate, 1));
                }}
                hitSlop={8}
                style={[styles.dateStepBtn, { backgroundColor: palette.surface }]}
              >
                <NextIcon size={18} color={palette.textPrimary} />
              </Pressable>
            </View>

            {activeLogDate !== todayISO && (
              <Pressable
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setActiveLogDate(todayISO);
                }}
                style={[
                  styles.jumpTodayChip,
                  {
                    backgroundColor: palette.primarySoftBg,
                    borderColor: palette.primaryBorder,
                  },
                ]}
              >
                <Text style={[styles.jumpTodayText, { color: palette.textPrimary }]}>
                  {t.nutrition.log.jumpToToday}
                </Text>
              </Pressable>
            )}
          </SurfaceCard>

          {/* Daily Macro Summary Card */}
          <SurfaceCard padding={14} style={styles.summaryCard}>
            <View style={[styles.summaryTopRow, { flexDirection: rowDirection }]}>
              <View>
                <Text style={[styles.summaryKicker, { color: palette.textMuted, textAlign }]}>
                  {t.nutrition.log.loggedTodayLabel}
                </Text>
                <View style={[styles.kcalHeroRow, { flexDirection: rowDirection }]}>
                  <Text style={[styles.kcalHeroNum, { color: palette.textPrimary }]}>
                    {formatNum(Math.round(activeDateTotals.calories))}
                  </Text>
                  <Text style={[styles.kcalHeroTarget, { color: palette.textMuted }]}>
                    / {formatNum(Math.round(dailyMacroGoal.calorieGoal))} {t.nutrition.rings.kcal}
                  </Text>
                </View>
              </View>

              <View
                style={[
                  styles.remainingBadge,
                  {
                    backgroundColor: palette.surface,
                    borderColor: isOver
                      ? palette.isBw
                        ? palette.borderStrong
                        : palette.warning
                      : palette.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.remainingValue,
                    {
                      color: isOver
                        ? palette.isBw
                          ? palette.textPrimary
                          : palette.warning
                        : palette.caloriesRing,
                    },
                  ]}
                >
                  {formatNum(Math.abs(kcalRemaining))} {t.nutrition.rings.kcal}
                </Text>
                <Text style={[styles.remainingLbl, { color: palette.textMuted }]}>
                  {isOver ? t.nutrition.rings.over : t.nutrition.rings.remaining}
                </Text>
              </View>
            </View>

            <View style={styles.barsStack}>
              <MacroMiniBar
                label={t.nutrition.rings.protein}
                value={activeDateTotals.proteinGrams}
                target={dailyMacroGoal.proteinGoalGrams}
                color={palette.proteinRing}
                trackColor={palette.ringTrack}
                unit="جم"
                textColor={palette.textPrimary}
                mutedColor={palette.textSecondary}
              />
              <MacroMiniBar
                label={t.nutrition.rings.carbs}
                value={activeDateTotals.carbsGrams}
                target={dailyMacroGoal.carbsGoalGrams}
                color={palette.carbsRing}
                trackColor={palette.ringTrack}
                unit="جم"
                textColor={palette.textPrimary}
                mutedColor={palette.textSecondary}
              />
              <MacroMiniBar
                label={t.nutrition.rings.fat}
                value={activeDateTotals.fatGrams}
                target={dailyMacroGoal.fatGoalGrams}
                color={palette.fatRing}
                trackColor={palette.ringTrack}
                unit="جم"
                textColor={palette.textPrimary}
                mutedColor={palette.textSecondary}
              />
            </View>

            <Text style={[styles.swipeHint, { color: palette.textMuted, textAlign }]}>
              {t.nutrition.log.swipeHint}
            </Text>
          </SurfaceCard>

          {/* 4 Meal Sections */}
          <View style={styles.mealsStack}>
            {MEAL_TYPE_ORDER.map((mealType) => {
              const entries = entriesByMeal[mealType];
              const meta = MEAL_TYPE_META[mealType];
              const accent = palette.accents[meta.accentKey];
              const MealIcon = MEAL_ICONS[mealType];
              const mealKcal = entries.reduce((sum, e) => sum + e.calories, 0);

              return (
                <View
                  key={mealType}
                  style={[
                    styles.mealCard,
                    {
                      backgroundColor: palette.card,
                      borderColor: palette.border,
                    },
                  ]}
                >
                  {/* Signature side accent stripe (pure grayscale in bw-dark) */}
                  <View
                    style={[
                      styles.accentStripe,
                      {
                        backgroundColor: accent.solid,
                        [isRTL ? 'right' : 'left']: 0,
                      },
                    ]}
                  />

                  <View
                    style={[
                      styles.mealInner,
                      isRTL ? { paddingRight: 16, paddingLeft: 12 } : { paddingLeft: 16, paddingRight: 12 },
                    ]}
                  >
                    <View style={[styles.mealHeader, { flexDirection: rowDirection }]}>
                      <View
                        style={[
                          styles.mealIconBadge,
                          {
                            backgroundColor: accent.softBg,
                            borderColor: accent.border,
                          },
                        ]}
                      >
                        <MealIcon size={17} color={accent.solid} />
                      </View>

                      <View style={styles.mealTitleWrap}>
                        <Text style={[styles.mealTitle, { color: palette.textPrimary, textAlign }]}>
                          {isRTL ? meta.labelAr : meta.label}
                        </Text>
                        <Text style={[styles.mealSubtitle, { color: palette.textMuted, textAlign }]}>
                          {entries.length} {t.nutrition.meals.itemsCount} · {Math.round(mealKcal)}{' '}
                          {t.nutrition.rings.kcal}
                        </Text>
                      </View>

                      <Pressable
                        onPress={() => {
                          Haptics.selectionAsync().catch(() => {});
                          setAddSheetMeal(mealType);
                        }}
                        style={({ pressed }) => [
                          styles.addMealBtn,
                          {
                            backgroundColor: palette.primaryBg,
                            opacity: pressed ? 0.78 : 1,
                          },
                        ]}
                        accessibilityRole="button"
                      >
                        <Plus size={16} strokeWidth={2.5} color={palette.primaryText} />
                      </Pressable>
                    </View>

                    {entries.length === 0 ? (
                      <Pressable
                        onPress={() => {
                          Haptics.selectionAsync().catch(() => {});
                          setAddSheetMeal(mealType);
                        }}
                        style={[
                          styles.emptyMealBox,
                          {
                            backgroundColor: palette.surface,
                            borderColor: palette.border,
                          },
                        ]}
                      >
                        <Text style={[styles.emptyMealText, { color: palette.textMuted }]}>
                          {t.nutrition.log.emptyMealPrompt}
                        </Text>
                      </Pressable>
                    ) : (
                      <View style={styles.entriesList}>
                        {entries.map((entry) => (
                          <LogEntrySwipeRow
                            key={entry.id}
                            entry={entry}
                            onPressEdit={(item) => setQtyMode({ kind: 'edit', entry: item })}
                            onDelete={(id) => {
                              deleteLogEntry(id).catch(() => {});
                            }}
                          />
                        ))}
                      </View>
                    )}
                  </View>
                </View>
              );
            })}
          </View>
        </>
      ) : (
        /* History View (Snapshotted entries grouped by date, newest first) */
        <View style={styles.historyList}>
          {historyDayGroups.length === 0 ? (
            <SurfaceCard padding={24} style={styles.emptyHistoryCard}>
              <History size={34} color={palette.textMuted} />
              <Text style={[styles.emptyHistoryTitle, { color: palette.textPrimary }]}>
                {t.nutrition.log.emptyHistoryTitle}
              </Text>
              <Text style={[styles.emptyHistoryDesc, { color: palette.textSecondary }]}>
                {t.nutrition.log.emptyHistoryDesc}
              </Text>
            </SurfaceCard>
          ) : (
            historyDayGroups.map((group) => {
              const protein = group.entries.reduce((s, e) => s + e.proteinGrams, 0);
              const carbs = group.entries.reduce((s, e) => s + e.carbsGrams, 0);
              const fat = group.entries.reduce((s, e) => s + e.fatGrams, 0);
              return (
                <SurfaceCard key={group.date} padding={14} style={styles.historyCard}>
                  <View style={[styles.historyHeader, { flexDirection: rowDirection }]}>
                    <View style={styles.historyTitleCol}>
                      <Text style={[styles.historyDate, { color: palette.textPrimary, textAlign }]}>
                        {formatDateHeading(group.date)}
                      </Text>
                      <Text style={[styles.historySub, { color: palette.textMuted, textAlign }]}>
                        {group.date} · {group.entries.length} {t.nutrition.meals.itemsCount} · P{' '}
                        {Math.round(protein)} · C {Math.round(carbs)} · F {Math.round(fat)}
                      </Text>
                    </View>

                    <View style={styles.historyRightCol}>
                      <Text style={[styles.historyKcal, { color: palette.textPrimary }]}>
                        {formatNum(Math.round(group.totalCalories))} {t.nutrition.rings.kcal}
                      </Text>
                      <Pressable
                        onPress={() => {
                          Haptics.selectionAsync().catch(() => {});
                          setActiveLogDate(group.date);
                          setMode('daily');
                        }}
                        style={[
                          styles.openDayBtn,
                          {
                            backgroundColor: palette.surface,
                            borderColor: palette.borderStrong,
                          },
                        ]}
                      >
                        <Text style={[styles.openDayBtnText, { color: palette.textSecondary }]}>
                          {t.nutrition.log.openDay}
                        </Text>
                      </Pressable>
                    </View>
                  </View>

                  <View style={styles.entriesList}>
                    {group.entries.map((entry) => (
                      <LogEntrySwipeRow
                        key={entry.id}
                        entry={entry}
                        onPressEdit={(item) => setQtyMode({ kind: 'edit', entry: item })}
                        onDelete={(id) => {
                          deleteLogEntry(id).catch(() => {});
                        }}
                      />
                    ))}
                  </View>
                </SurfaceCard>
              );
            })
          )}
        </View>
      )}

      {/* Modals */}
      <AddFoodToLogModal
        visible={addSheetMeal !== null}
        defaultMealType={addSheetMeal ?? 'breakfast'}
        foods={trackedFoods}
        onClose={() => setAddSheetMeal(null)}
        onSelectFood={(food, mealType) =>
          setQtyMode({
            kind: 'add',
            food,
            mealType,
            logDateISO: activeLogDate,
          })
        }
        onPressCreateFood={(mealType) => setFoodFormMode({ kind: 'create', mealType })}
        onPressScanHook={onNavigateToScan}
      />

      <QuantityPickerModal
        mode={qtyMode}
        onClose={() => setQtyMode(null)}
        onAddLog={logFoodFromItem}
        onUpdateLogQuantity={updateLogEntryQuantity}
        onDeleteLog={deleteLogEntry}
      />

      <FoodFormModal
        mode={foodFormMode}
        onClose={() => setFoodFormMode(null)}
        onSave={upsertTrackedFood}
        onDelete={deleteTrackedFood}
        onSavedAndContinue={handleSavedFoodFromLog}
      />

      <MacroGoalModal
        visible={goalModalOpen}
        goal={dailyMacroGoal}
        onClose={() => setGoalModalOpen(false)}
        onSave={updateDailyMacroGoal}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  root: { gap: 12 },
  topActionBar: {
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  modeToggleWrap: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 12,
    padding: 3,
    gap: 3,
  },
  modePill: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 7,
    paddingHorizontal: 8,
    borderRadius: 9,
  },
  modePillText: {
    fontSize: 12,
    fontWeight: '800',
  },
  goalBtn: {
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 9,
    borderRadius: 12,
    borderWidth: 1,
  },
  goalBtnText: {
    fontSize: 11.5,
    fontWeight: '800',
  },
  dateRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  dateStepBtn: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateCenter: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  dateTitleRow: {
    alignItems: 'center',
    gap: 6,
  },
  dateTitle: {
    fontSize: 14.5,
    fontWeight: '800',
  },
  dateIso: {
    fontSize: 11,
    fontWeight: '600',
  },
  jumpTodayChip: {
    alignSelf: 'center',
    marginTop: 8,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  jumpTodayText: {
    fontSize: 11,
    fontWeight: '800',
  },
  summaryCard: {
    gap: 12,
  },
  summaryTopRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  summaryKicker: {
    fontSize: 11,
    fontWeight: '700',
  },
  kcalHeroRow: {
    alignItems: 'baseline',
    gap: 5,
    marginTop: 2,
  },
  kcalHeroNum: {
    fontSize: 25,
    fontWeight: '900',
    letterSpacing: -0.5,
  },
  kcalHeroTarget: {
    fontSize: 12,
    fontWeight: '700',
  },
  remainingBadge: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 7,
    alignItems: 'center',
  },
  remainingValue: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  remainingLbl: {
    fontSize: 10,
    fontWeight: '600',
    marginTop: 1,
  },
  barsStack: { gap: 8 },
  barBlock: { gap: 4 },
  barHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  barLabel: { fontSize: 11.5, fontWeight: '700' },
  barNumbers: { fontSize: 11, fontWeight: '600' },
  barTrack: {
    height: 7,
    borderRadius: 999,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: 999,
  },
  swipeHint: {
    fontSize: 10.5,
    fontWeight: '600',
  },
  mealsStack: { gap: 10 },
  mealCard: {
    position: 'relative',
    borderWidth: 1,
    borderRadius: 18,
    overflow: 'hidden',
  },
  accentStripe: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 4,
  },
  mealInner: {
    paddingVertical: 12,
    gap: 10,
  },
  mealHeader: {
    alignItems: 'center',
    gap: 10,
  },
  mealIconBadge: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mealTitleWrap: { flex: 1, gap: 1 },
  mealTitle: { fontSize: 14.5, fontWeight: '800' },
  mealSubtitle: { fontSize: 11, fontWeight: '600' },
  addMealBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyMealBox: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: 11,
    paddingVertical: 11,
    paddingHorizontal: 10,
    alignItems: 'center',
  },
  emptyMealText: {
    fontSize: 12,
    fontWeight: '600',
  },
  entriesList: { gap: 7 },
  historyList: { gap: 10 },
  historyCard: { gap: 10 },
  historyHeader: {
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  historyTitleCol: { flex: 1, gap: 2 },
  historyDate: { fontSize: 14.5, fontWeight: '800' },
  historySub: { fontSize: 11, fontWeight: '600' },
  historyRightCol: { alignItems: 'flex-end', gap: 5 },
  historyKcal: { fontSize: 13.5, fontWeight: '800' },
  openDayBtn: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  openDayBtnText: { fontSize: 10.5, fontWeight: '700' },
  emptyHistoryCard: {
    alignItems: 'center',
    gap: 8,
    paddingVertical: 30,
  },
  emptyHistoryTitle: { fontSize: 15, fontWeight: '800' },
  emptyHistoryDesc: { fontSize: 12.5, textAlign: 'center', lineHeight: 18 },
});
