import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Utensils } from 'lucide-react-native';
import { useTheme } from '../theme/ThemeContext';
import { useI18n } from '../i18n/I18nContext';
import { useAppData } from '../context/AppDataContext';
import { SurfaceCard } from '../components/common/SurfaceCard';
import {
  NutritionSubTabs,
  type NutritionSubTabId,
} from '../components/nutrition/NutritionSubTabs';
import { NutritionRingsCard } from '../components/nutrition/NutritionRingsCard';
import { NutritionCalendarStrip } from '../components/nutrition/NutritionCalendarStrip';
import { DaySwapModal } from '../components/nutrition/DaySwapModal';
import { MealAccordionCard } from '../components/nutrition/MealAccordionCard';
import {
  MealEntryEditorModal,
  type MealEditorMode,
} from '../components/nutrition/MealEntryEditorModal';
import { FoodLogView } from '../components/nutrition/FoodLogView';
import { FoodLibraryView } from '../components/nutrition/FoodLibraryView';
import { ScanHubView } from '../components/nutrition/ScanHubView';
import { BudgetHubView } from '../components/nutrition/BudgetHubView';
import { computeDaySummary, getFoodMap } from '../utils/nutritionUtils';
import { MEAL_TYPE_ORDER, type MealType } from '../types/models';

export const NutritionTabScreen: React.FC = () => {
  const { palette } = useTheme();
  const { rowDirection, textAlign, t } = useI18n();
  const {
    state,
    dailyMacroGoal,
    setActiveNutritionDay,
    setNutritionStartDate,
    updateNutritionDayTitle,
    swapNutritionDays,
    moveNutritionDay,
    copyNutritionDay,
    toggleMealEntryCompleted,
    setDayAllMealsCompleted,
    updateMealEntryQuantity,
    updateMealEntryNotes,
    addMealEntry,
    deleteMealEntry,
  } = useAppData();

  const plan = state.nutrition;

  const [activeSubTab, setActiveSubTab] = useState<NutritionSubTabId>('plan');
  const [daySwapOpen, setDaySwapOpen] = useState(false);
  const [editorMode, setEditorMode] = useState<MealEditorMode>(null);
  const [expandedMeals, setExpandedMeals] = useState<Record<MealType, boolean>>({
    breakfast: true,
    lunch: true,
    dinner: true,
    snack: true,
  });

  const foodMap = useMemo(() => getFoodMap(plan.foods), [plan.foods]);

  const activeDay = useMemo(() => {
    return (
      plan.days.find((d) => d.dayNumber === plan.activeDayNumber) ??
      plan.days[0]
    );
  }, [plan.days, plan.activeDayNumber]);

  const daySummary = useMemo(
    () => computeDaySummary(activeDay, foodMap),
    [activeDay, foodMap]
  );

  const entriesByMeal = useMemo(() => {
    const grouped: Record<MealType, typeof activeDay.items> = {
      breakfast: [],
      lunch: [],
      dinner: [],
      snack: [],
    };
    for (const item of activeDay.items) {
      const bucket = grouped[item.mealType] ?? grouped.snack;
      bucket.push(item);
    }
    return grouped;
  }, [activeDay.items]);

  const allExpanded = MEAL_TYPE_ORDER.every((mt) => expandedMeals[mt]);

  const toggleAllAccordions = () => {
    Haptics.selectionAsync().catch(() => {});
    const next = !allExpanded;
    setExpandedMeals({
      breakfast: next,
      lunch: next,
      dinner: next,
      snack: next,
    });
  };

  const handleToggleMealAll = (mealType: MealType, nextCompleted: boolean) => {
    const items = entriesByMeal[mealType];
    for (const item of items) {
      if (item.completed !== nextCompleted) {
        toggleMealEntryCompleted(activeDay.dayNumber, item.id);
      }
    }
  };

  const renderUpcomingTeaser = (tab: 'scan' | 'budget') => {
    const map = {
      scan: {
        title: t.nutrition.upcoming.scanTitle,
        desc: t.nutrition.upcoming.scanDesc,
      },
      budget: {
        title: t.nutrition.upcoming.budgetTitle,
        desc: t.nutrition.upcoming.budgetDesc,
      },
    }[tab];

    return (
      <SurfaceCard padding={18} style={styles.teaserCard}>
        <Text style={[styles.teaserTitle, { color: palette.textPrimary, textAlign }]}>
          {map.title}
        </Text>
        <Text style={[styles.teaserDesc, { color: palette.textSecondary, textAlign }]}>
          {map.desc}
        </Text>
        <Pressable
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            setActiveSubTab('plan');
          }}
          style={({ pressed }) => [
            styles.teaserBtn,
            {
              backgroundColor: palette.primaryBg,
              opacity: pressed ? 0.82 : 1,
            },
          ]}
        >
          <Text style={[styles.teaserBtnText, { color: palette.primaryText }]}>
            {t.nutrition.upcoming.backToPlan}
          </Text>
        </Pressable>
      </SurfaceCard>
    );
  };

  return (
    <View style={[styles.screen, { backgroundColor: palette.canvas }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Nutrition Sub-Tab Strip (Part 4 Plan + Part 5 Log & Foods active + Parts 6–7 hooks) */}
        <NutritionSubTabs
          activeSubTab={activeSubTab}
          onSelectSubTab={setActiveSubTab}
        />

        {activeSubTab === 'log' && (
          <FoodLogView onNavigateToScan={() => setActiveSubTab('scan')} />
        )}

        {activeSubTab === 'foods' && (
          <FoodLibraryView onNavigateToScan={() => setActiveSubTab('scan')} />
        )}

        {activeSubTab === 'scan' && (
          <ScanHubView
            isActive={activeSubTab === 'scan'}
            onNavigateToLog={() => setActiveSubTab('log')}
            onNavigateToFoods={() => setActiveSubTab('foods')}
          />
        )}

        {activeSubTab === 'budget' && (
          <BudgetHubView
            onJumpToPlanDay={(dayNumber) => {
              setActiveNutritionDay(dayNumber);
              setActiveSubTab('plan');
            }}
          />
        )}

        {activeSubTab === 'plan' && (
          <>
            {/* 90Hz UI-Thread Animated Progress Rings */}
            <NutritionRingsCard
              summary={daySummary}
              dailyCalorieTarget={plan.dailyCalorieTarget}
              dailyMacroGoal={dailyMacroGoal}
              onToggleDayComplete={(nextComplete) =>
                setDayAllMealsCompleted(activeDay.dayNumber, nextComplete)
              }
            />

            {/* Customizable 7/15-Day Calendar Strip & Active Day Header */}
            <NutritionCalendarStrip
              plan={plan}
              activeDay={activeDay}
              foodMap={foodMap}
              onSelectDay={setActiveNutritionDay}
              onChangeStartDate={setNutritionStartDate}
              onUpdateDayTitle={updateNutritionDayTitle}
              onOpenDaySwap={() => setDaySwapOpen(true)}
            />

            {/* Meals Section Header */}
            <View style={[styles.mealsHeader, { flexDirection: rowDirection }]}>
              <View style={[styles.mealsTitleWrap, { flexDirection: rowDirection }]}>
                <Utensils size={15} color={palette.textSecondary} />
                <Text style={[styles.mealsTitle, { color: palette.textPrimary }]}>
                  {t.nutrition.meals.sectionTitle}
                </Text>
              </View>

              <Pressable
                onPress={toggleAllAccordions}
                style={({ pressed }) => [
                  styles.expandAllBtn,
                  {
                    backgroundColor: palette.card,
                    borderColor: palette.border,
                    opacity: pressed ? 0.78 : 1,
                  },
                ]}
              >
                <Text style={[styles.expandAllText, { color: palette.textSecondary }]}>
                  {allExpanded
                    ? t.nutrition.meals.collapseAll
                    : t.nutrition.meals.expandAll}
                </Text>
              </Pressable>
            </View>

            {/* Expandable Arabic RTL Meal Cards */}
            <View style={styles.mealsStack}>
              {MEAL_TYPE_ORDER.map((mealType) => (
                <MealAccordionCard
                  key={mealType}
                  mealType={mealType}
                  entries={entriesByMeal[mealType]}
                  bucket={daySummary.byMeal[mealType]}
                  foodMap={foodMap}
                  expanded={expandedMeals[mealType]}
                  onToggleExpand={() =>
                    setExpandedMeals((prev) => ({
                      ...prev,
                      [mealType]: !prev[mealType],
                    }))
                  }
                  onToggleEntryCompleted={(entryId) =>
                    toggleMealEntryCompleted(activeDay.dayNumber, entryId)
                  }
                  onToggleMealAllCompleted={(nextCompleted) =>
                    handleToggleMealAll(mealType, nextCompleted)
                  }
                  onPressEditEntry={(entry) =>
                    setEditorMode({ kind: 'edit', entry })
                  }
                  onPressAddEntry={() =>
                    setEditorMode({ kind: 'add', defaultMealType: mealType })
                  }
                />
              ))}
            </View>

            {/* Strict Metric Footer Note */}
            <Text style={[styles.unitFootnote, { color: palette.textMuted }]}>
              {t.nutrition.meals.unitHint} · {plan.name}
            </Text>
          </>
        )}
      </ScrollView>

      {/* Day Swap / Move / Copy Sheet */}
      <DaySwapModal
        visible={daySwapOpen}
        plan={plan}
        foodMap={foodMap}
        onClose={() => setDaySwapOpen(false)}
        onSwapDays={swapNutritionDays}
        onMoveDay={moveNutritionDay}
        onCopyDay={copyNutritionDay}
      />

      {/* Meal Entry Editor & Add Food Sheet */}
      <MealEntryEditorModal
        editorMode={editorMode}
        foods={plan.foods}
        onClose={() => setEditorMode(null)}
        onUpdateEntry={(entryId, quantity, notes) => {
          updateMealEntryQuantity(activeDay.dayNumber, entryId, quantity);
          updateMealEntryNotes(activeDay.dayNumber, entryId, notes);
        }}
        onAddEntry={(entry) => addMealEntry(activeDay.dayNumber, entry)}
        onDeleteEntry={(entryId) => deleteMealEntry(activeDay.dayNumber, entryId)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 124,
    gap: 12,
  },
  mealsHeader: {
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
    paddingHorizontal: 2,
  },
  mealsTitleWrap: {
    alignItems: 'center',
    gap: 7,
  },
  mealsTitle: {
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  expandAllBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  expandAllText: {
    fontSize: 11,
    fontWeight: '700',
  },
  mealsStack: {
    gap: 10,
  },
  unitFootnote: {
    textAlign: 'center',
    fontSize: 11,
    fontWeight: '600',
    marginTop: 4,
  },
  teaserCard: {
    gap: 10,
    marginTop: 8,
  },
  teaserTitle: {
    fontSize: 16,
    fontWeight: '800',
  },
  teaserDesc: {
    fontSize: 13,
    lineHeight: 19,
  },
  teaserBtn: {
    alignSelf: 'flex-start',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    marginTop: 4,
  },
  teaserBtnText: {
    fontSize: 12.5,
    fontWeight: '800',
  },
});
