import type {
  MealType,
  NutritionDayPlan,
  NutritionFoodItem,
  NutritionMealEntry,
  NutritionPlan,
  NutritionShoppingItem,
} from '../types/models';
import { MEAL_TYPE_ORDER } from '../types/models';
import { addDaysISO, getTodayISO, parseISODate } from './dateUtils';

export interface MacroTotals {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}

export interface MealBucketSummary extends MacroTotals {
  completedCount: number;
  totalCount: number;
  completedCalories: number;
}

export interface DayNutritionSummary extends MacroTotals {
  completedCalories: number;
  completedProtein: number;
  completedCarbs: number;
  completedFat: number;
  completedCount: number;
  totalCount: number;
  isComplete: boolean;
  byMeal: Record<MealType, MealBucketSummary>;
}

export type MetricNutritionUnit = 'جم' | 'مل';

/**
 * Enforces strict metric nutrition units: grams ('جم') or milliliters ('مل') only.
 * Normalizes legacy English/Arabic variants (g, gr, gram, ml, milliliter, مللي, جرام, etc.).
 */
export function normalizeMetricUnit(rawUnit?: string | null): MetricNutritionUnit {
  const cleaned = (rawUnit ?? '').trim().toLowerCase();
  if (
    cleaned === 'ml' ||
    cleaned === 'milliliter' ||
    cleaned === 'milliliters' ||
    cleaned === 'millilitre' ||
    cleaned === 'millilitres' ||
    cleaned === 'l' ||
    cleaned === 'liter' ||
    cleaned === 'litre' ||
    cleaned === 'مل' ||
    cleaned === 'ملل' ||
    cleaned === 'مللي' ||
    cleaned === 'مليلتر' ||
    cleaned === 'ملليلتر' ||
    cleaned.includes('مل')
  ) {
    return 'مل';
  }
  return 'جم';
}

export function getFoodMap(foods: NutritionFoodItem[]): Map<string, NutritionFoodItem> {
  const map = new Map<string, NutritionFoodItem>();
  for (const f of foods) {
    map.set(f.id, f);
  }
  return map;
}

export function computeEntryMacros(
  entry: NutritionMealEntry,
  foodMap: Map<string, NutritionFoodItem>
): MacroTotals {
  const food = foodMap.get(entry.foodId);
  if (!food) {
    return { calories: 0, protein: 0, carbs: 0, fat: 0 };
  }
  const qty = Number.isFinite(entry.quantity) ? Math.max(0, entry.quantity) : 0;
  return {
    calories: qty * food.caloriesPerUnit,
    protein: qty * food.proteinPerUnit,
    carbs: qty * food.carbsPerUnit,
    fat: qty * food.fatPerUnit,
  };
}

export function computeDaySummary(
  day: NutritionDayPlan,
  foodMap: Map<string, NutritionFoodItem>
): DayNutritionSummary {
  const byMeal: Record<MealType, MealBucketSummary> = {
    breakfast: { calories: 0, protein: 0, carbs: 0, fat: 0, completedCount: 0, totalCount: 0, completedCalories: 0 },
    lunch: { calories: 0, protein: 0, carbs: 0, fat: 0, completedCount: 0, totalCount: 0, completedCalories: 0 },
    dinner: { calories: 0, protein: 0, carbs: 0, fat: 0, completedCount: 0, totalCount: 0, completedCalories: 0 },
    snack: { calories: 0, protein: 0, carbs: 0, fat: 0, completedCount: 0, totalCount: 0, completedCalories: 0 },
  };

  let calories = 0;
  let protein = 0;
  let carbs = 0;
  let fat = 0;
  let completedCalories = 0;
  let completedProtein = 0;
  let completedCarbs = 0;
  let completedFat = 0;
  let completedCount = 0;

  for (const item of day.items) {
    const m = computeEntryMacros(item, foodMap);
    const bucket = byMeal[item.mealType] ?? byMeal.snack;

    calories += m.calories;
    protein += m.protein;
    carbs += m.carbs;
    fat += m.fat;

    bucket.calories += m.calories;
    bucket.protein += m.protein;
    bucket.carbs += m.carbs;
    bucket.fat += m.fat;
    bucket.totalCount += 1;

    if (item.completed) {
      completedCount += 1;
      completedCalories += m.calories;
      completedProtein += m.protein;
      completedCarbs += m.carbs;
      completedFat += m.fat;
      bucket.completedCount += 1;
      bucket.completedCalories += m.calories;
    }
  }

  const totalCount = day.items.length;
  return {
    calories,
    protein,
    carbs,
    fat,
    completedCalories,
    completedProtein,
    completedCarbs,
    completedFat,
    completedCount,
    totalCount,
    isComplete: totalCount > 0 && completedCount === totalCount,
    byMeal,
  };
}

export function computePlanOverview(plan: NutritionPlan) {
  const foodMap = getFoodMap(plan.foods);
  const perDay = plan.days.map((day) => ({
    day,
    summary: computeDaySummary(day, foodMap),
  }));

  const count = Math.max(1, perDay.length);
  const avgCalories = perDay.reduce((s, x) => s + x.summary.calories, 0) / count;
  const avgProtein = perDay.reduce((s, x) => s + x.summary.protein, 0) / count;
  const avgCarbs = perDay.reduce((s, x) => s + x.summary.carbs, 0) / count;
  const avgFat = perDay.reduce((s, x) => s + x.summary.fat, 0) / count;
  const completedDays = perDay.filter((x) => x.summary.isComplete).length;

  return {
    foodMap,
    perDay,
    avgCalories,
    avgProtein,
    avgCarbs,
    avgFat,
    completedDays,
    totalDays: perDay.length,
  };
}

export function computeFoodConsumptionMap(plan: NutritionPlan): Record<string, number> {
  const totals: Record<string, number> = {};
  for (const day of plan.days) {
    for (const item of day.items) {
      totals[item.foodId] = (totals[item.foodId] ?? 0) + (Number(item.quantity) || 0);
    }
  }
  return totals;
}

export function computeBudgetSummary(plan: NutritionPlan) {
  let totalCost = 0;
  let purchasedCost = 0;
  let purchasedItems = 0;
  const categoryMap = new Map<string, number>();

  for (const item of plan.shoppingList) {
    const lineCost = Math.max(0, Number(item.buyQuantity) || 0) * Math.max(0, Number(item.unitPrice) || 0);
    totalCost += lineCost;
    if (item.purchased) {
      purchasedCost += lineCost;
      purchasedItems += 1;
    }
    categoryMap.set(item.category, (categoryMap.get(item.category) ?? 0) + lineCost);
  }

  const totalDays = Math.max(1, plan.days.length);
  const byCategory = Array.from(categoryMap.entries())
    .map(([category, cost]) => ({
      category,
      cost,
      share: totalCost > 0 ? (cost / totalCost) * 100 : 0,
      dailyAvg: cost / totalDays,
    }))
    .sort((a, b) => b.cost - a.cost);

  return {
    totalCost,
    purchasedCost,
    remainingToSpend: Math.max(0, totalCost - purchasedCost),
    remainingUnderCap: plan.budgetCap - totalCost,
    isUnderCap: totalCost <= plan.budgetCap,
    dailyCostAvg: totalCost / totalDays,
    purchasedItems,
    totalItems: plan.shoppingList.length,
    byCategory,
  };
}

export function validateAndNormalizeNutritionPlan(raw: unknown): NutritionPlan | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Partial<NutritionPlan>;
  if (!Array.isArray(obj.foods) || !Array.isArray(obj.days) || obj.foods.length === 0 || obj.days.length === 0) {
    return null;
  }

  const foods: NutritionFoodItem[] = obj.foods
    .filter((f): f is NutritionFoodItem => Boolean(f && typeof f.id === 'string' && typeof f.name === 'string'))
    .map((f) => ({
      id: f.id,
      name: f.name,
      unit: normalizeMetricUnit(typeof f.unit === 'string' ? f.unit : undefined),
      caloriesPerUnit: Number(f.caloriesPerUnit) || 0,
      proteinPerUnit: Number(f.proteinPerUnit) || 0,
      carbsPerUnit: Number(f.carbsPerUnit) || 0,
      fatPerUnit: Number(f.fatPerUnit) || 0,
      notes: typeof f.notes === 'string' ? f.notes : '',
    }));

  if (foods.length === 0) return null;
  const validFoodIds = new Set(foods.map((f) => f.id));

  const days: NutritionDayPlan[] = obj.days
    .filter((d): d is NutritionDayPlan => Boolean(d && typeof d.dayNumber === 'number' && Array.isArray(d.items)))
    .map((d, idx) => ({
      dayNumber: Number(d.dayNumber) || idx + 1,
      title: typeof d.title === 'string' && d.title.trim() ? d.title : `Day ${idx + 1}`,
      items: d.items
        .filter((it) => it && typeof it.foodId === 'string' && validFoodIds.has(it.foodId))
        .map((it, itemIdx) => ({
          id: typeof it.id === 'string' && it.id ? it.id : `d${idx + 1}-m${itemIdx + 1}`,
          mealType: MEAL_TYPE_ORDER.includes(it.mealType) ? it.mealType : 'snack',
          foodId: it.foodId,
          quantity: Math.max(0, Number(it.quantity) || 0),
          notes: typeof it.notes === 'string' ? it.notes : '',
          completed: Boolean(it.completed),
        })),
    }))
    .sort((a, b) => a.dayNumber - b.dayNumber);

  if (days.length === 0) return null;

  const shoppingList: NutritionShoppingItem[] = Array.isArray(obj.shoppingList)
    ? obj.shoppingList
        .filter((s): s is NutritionShoppingItem => Boolean(s && typeof s.name === 'string'))
        .map((s, idx) => ({
          id: typeof s.id === 'string' && s.id ? s.id : `shop-${idx + 1}`,
          name: s.name,
          category: typeof s.category === 'string' && s.category.trim() ? s.category : 'Groceries',
          linkedFoodId: typeof s.linkedFoodId === 'string' && validFoodIds.has(s.linkedFoodId) ? s.linkedFoodId : undefined,
          unit: typeof s.unit === 'string' && s.unit.trim() ? s.unit : 'unit',
          buyQuantity: Math.max(0, Number(s.buyQuantity) || 0),
          unitPrice: Math.max(0, Number(s.unitPrice) || 0),
          notes: typeof s.notes === 'string' ? s.notes : '',
          purchased: Boolean(s.purchased),
          inHomeStock: Boolean(s.inHomeStock),
        }))
    : [];

  const activeDayNumber =
    typeof obj.activeDayNumber === 'number' && days.some((d) => d.dayNumber === obj.activeDayNumber)
      ? obj.activeDayNumber
      : days[0].dayNumber;

  const normalizedStartDate =
    typeof obj.startDate === 'string' && parseISODate(obj.startDate)
      ? obj.startDate.trim()
      : undefined;

  return {
    schemaVersion: Number(obj.schemaVersion) || 1,
    id: typeof obj.id === 'string' && obj.id ? obj.id : `plan-${Date.now()}`,
    name: typeof obj.name === 'string' && obj.name.trim() ? obj.name : 'Imported Nutrition Plan',
    description: typeof obj.description === 'string' ? obj.description : '',
    currency: typeof obj.currency === 'string' && obj.currency.trim() ? obj.currency : 'EGP',
    dailyCalorieTarget: Math.max(500, Number(obj.dailyCalorieTarget) || 3500),
    budgetCap: Math.max(0, Number(obj.budgetCap) || 2000),
    activeDayNumber,
    ...(normalizedStartDate ? { startDate: normalizedStartDate } : {}),
    foods,
    days,
    shoppingList,
  };
}

export function formatNum(val: number, decimals = 0): string {
  return val.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function getEffectiveNutritionStartDate(plan: NutritionPlan): string {
  if (plan.startDate && parseISODate(plan.startDate)) {
    return plan.startDate;
  }
  return getTodayISO();
}

export function getNutritionDayDateISO(startDateISO: string, dayNumber: number): string {
  const base = parseISODate(startDateISO) ? startDateISO : getTodayISO();
  return addDaysISO(base, Math.max(0, dayNumber - 1));
}

export function hasArabicText(text: string): boolean {
  return /[\u0600-\u06FF]/.test(text);
}
