import type { AccentColorKey, NavTab, ThemeMode } from './theme';

export type { AccentColorKey, NavTab, ThemeMode };

// ─── ZPro Desktop Core Planner & Habits Types ────────────────────────────────

export type TaskStatus = 'not_started' | 'in_progress' | 'finished';

export type SessionSlot = 'morning' | 'afternoon' | 'evening' | 'night';

export type TableType =
  | 'cycle'
  | 'weekly_overview'
  | 'rolling_deadlines'
  | 'classic_schedule';

export interface PlannerTask {
  id: string;
  text: string;
  status: TaskStatus;
  createdAt: string;
}

export interface EventTagChoice {
  id: string;
  label: string;
  color: AccentColorKey;
  builtIn?: boolean;
}

export interface CellEventEntry {
  id: string;
  choiceId: string;
  status: TaskStatus;
}

export interface PlannerColumn {
  id: string;
  name: string;
  color: AccentColorKey;
}

export interface PlannerRow {
  id: string;
  /**
   * - classic_schedule & rolling_deadlines: ISO YYYY-MM-DD
   * - cycle: step counter string ("1" .. "6")
   * - weekly_overview: empty string ""
   */
  date: string;
  /** Optional custom day override; if omitted, auto-computed from ISO date */
  dayLabel?: string;
  /** Map of columnId -> list of tasks in that cell (cycle, weekly_overview, classic_schedule) */
  cells: Record<string, PlannerTask[]>;
  /** Map of columnId -> list of selected event tag entries (rolling_deadlines) */
  eventCells?: Record<string, CellEventEntry[]>;
}

export interface PlannerTable {
  id: string;
  type: TableType;
  title: string;
  subtitle?: string;
  /** Reference year/month when user types bare day numbers like "12" */
  baseYear: number;
  baseMonth: number; // 1-12
  showDayColumn: boolean;
  collapsed?: boolean;
  columns: PlannerColumn[];
  rows: PlannerRow[];
}

export interface HabitCompletionEntry {
  completed: boolean;
  session: SessionSlot;
  completedAt: string;
}

export interface Habit {
  id: string;
  name: string;
  category: string;
  color: AccentColorKey;
  frequency: 'daily' | 'weekly';
  weeklyTarget: number; // 1..7
  createdAt: string;
  /** Map of YYYY-MM-DD -> completion record */
  logs: Record<string, HabitCompletionEntry>;
}

export interface ExtractedFocusItem {
  kind: 'task' | 'event';
  tableId: string;
  tableTitle: string;
  tableType: TableType;
  rowId: string;
  columnId: string;
  subjectName: string;
  subjectColor: AccentColorKey;
  itemId: string;
  text: string;
  status: TaskStatus;
  eventColor?: AccentColorKey;
}

export const TABLE_TYPE_META: Record<
  TableType,
  {
    shortLabel: string;
    shortLabelAr: string;
    name: string;
    nameAr: string;
    description: string;
    accentKey: AccentColorKey;
  }
> = {
  cycle: {
    shortLabel: 'Cycle 1–6',
    shortLabelAr: 'دورة ١–٦',
    name: 'Cycle / Step Planner (Days 1–6)',
    nameAr: 'مخطط الدورات (أيام ١–٦)',
    description:
      'Numbered 1–6 step column in teal (no calendar dates) with coral subject columns and task status tracking.',
    accentKey: 'teal',
  },
  weekly_overview: {
    shortLabel: 'Weekly Overview',
    shortLabelAr: 'نظرة أسبوعية',
    name: 'Weekly Overview / Master Backlog',
    nameAr: 'ملخص الأسبوع الشامل',
    description:
      'Compact 1-row summary across subjects with no Date/Day columns—see your entire week at a glance.',
    accentKey: 'violet',
  },
  rolling_deadlines: {
    shortLabel: 'Rolling 7-Day',
    shortLabelAr: 'مواعيد ٧ أيام',
    name: 'Rolling 7-Day Deadlines & Events',
    nameAr: 'جدول المواعيد المتجدد (٧ أيام)',
    description:
      'Auto-rolls forward every day (Row 1 is always Today) with color-coded Quiz, Assignment, Project & custom tag selectors.',
    accentKey: 'amber',
  },
  classic_schedule: {
    shortLabel: 'Classic 7-Day',
    shortLabelAr: 'جدول ٧ أيام',
    name: 'Classic 7-Day Schedule Table',
    nameAr: 'جدول المذاكرة الأسبوعي الكلاسيكي',
    description:
      'Standard 7-day planner with Date, Day, daily tasks with progress statuses, and a 1-click Reset Dates button.',
    accentKey: 'sky',
  },
};

// ─── ZPro 15-Day Nutrition Studio Types ──────────────────────────────────────

export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack';

export interface NutritionFoodItem {
  id: string;
  name: string;
  /** Strictly grams ("جم") or milliliters ("مل") in the default plan */
  unit: string;
  caloriesPerUnit: number;
  proteinPerUnit: number;
  carbsPerUnit: number;
  fatPerUnit: number;
  notes?: string;
}

export interface NutritionMealEntry {
  id: string;
  mealType: MealType;
  foodId: string;
  quantity: number;
  notes?: string;
  completed: boolean;
}

export interface NutritionDayPlan {
  dayNumber: number;
  title: string;
  items: NutritionMealEntry[];
}

export interface NutritionShoppingItem {
  id: string;
  name: string;
  category: string;
  linkedFoodId?: string;
  unit: string;
  buyQuantity: number;
  unitPrice: number;
  notes?: string;
  purchased: boolean;
  inHomeStock?: boolean;
}

export interface NutritionPlan {
  schemaVersion: number;
  id: string;
  name: string;
  description: string;
  currency: string;
  dailyCalorieTarget: number;
  budgetCap: number;
  activeDayNumber: number;
  /** ISO YYYY-MM-DD start date for Day 1 of the plan (defaults to today if omitted) */
  startDate?: string;
  foods: NutritionFoodItem[];
  days: NutritionDayPlan[];
  shoppingList: NutritionShoppingItem[];
}

export const MEAL_TYPE_ORDER: MealType[] = ['breakfast', 'lunch', 'dinner', 'snack'];

export const MEAL_TYPE_META: Record<
  MealType,
  {
    label: string;
    labelAr: string;
    colorHex: string;
    accentKey: AccentColorKey;
  }
> = {
  breakfast: {
    label: 'Breakfast',
    labelAr: 'الإفطار',
    colorHex: '#f59e0b',
    accentKey: 'amber',
  },
  lunch: {
    label: 'Lunch',
    labelAr: 'الغداء',
    colorHex: '#14b8a6',
    accentKey: 'teal',
  },
  dinner: {
    label: 'Dinner',
    labelAr: 'العشاء',
    colorHex: '#38bdf8',
    accentKey: 'sky',
  },
  snack: {
    label: 'Snacks',
    labelAr: 'سناكس',
    colorHex: '#a78bfa',
    accentKey: 'violet',
  },
};

// ─── Merged Flutter Nutrition Tracker Types (SQLite-backed) ──────────────────

export interface Micronutrients {
  fiberGrams?: number | null;
  sugarGrams?: number | null;
  sodiumMg?: number | null;
  potassiumMg?: number | null;
  vitaminAMcg?: number | null;
  vitaminCMg?: number | null;
  calciumMg?: number | null;
  ironMg?: number | null;
}

export function isMicronutrientsEmpty(micros?: Micronutrients | null): boolean {
  if (!micros) return true;
  return (
    micros.fiberGrams == null &&
    micros.sugarGrams == null &&
    micros.sodiumMg == null &&
    micros.potassiumMg == null &&
    micros.vitaminAMcg == null &&
    micros.vitaminCMg == null &&
    micros.calciumMg == null &&
    micros.ironMg == null
  );
}

/**
 * Reusable food template — scanned via offline barcode, parsed via on-device OCR,
 * seeded from the 15-day plan, or entered manually.
 */
export interface TrackedFoodItem {
  id: number;
  barcode?: string | null;
  name: string;
  brand?: string | null;
  servingSize: number;
  servingUnit: string; // Prefer 'جم' or 'مل'
  servingDescription?: string | null;
  calories: number;
  proteinGrams: number;
  carbsGrams: number;
  fatGrams: number;
  micronutrients?: Micronutrients | null;
  isUserCreated: boolean;
  createdAt: string; // ISO timestamp
}

export type TrackedFoodInput = Omit<TrackedFoodItem, 'id' | 'createdAt'> & {
  id?: number;
  createdAt?: string;
};

/**
 * One "I ate this" logged event. Macro & micronutrient values are snapshotted and
 * already scaled by `quantity` at log time so later edits to the food template
 * never silently rewrite past days.
 */
export interface FoodLogEntry {
  id: number;
  foodId?: number | null;
  /** Normalized YYYY-MM-DD date string for indexed daily queries */
  logDate: string;
  /** Exact ISO timestamp for intra-day ordering */
  loggedAt: string;
  mealType: MealType;
  name: string;
  /** Multiplier against servingSize (e.g., 1.5 = 1.5 servings) */
  quantity: number;
  servingUnit: string;
  servingSize: number;
  // Already-scaled totals
  calories: number;
  proteinGrams: number;
  carbsGrams: number;
  fatGrams: number;
  micronutrients?: Micronutrients | null;
}

export type FoodLogEntryInput = Omit<FoodLogEntry, 'id'> & { id?: number };

export interface DailyMacroGoal {
  id: 1;
  calorieGoal: number;
  proteinGoalGrams: number;
  carbsGoalGrams: number;
  fatGoalGrams: number;
  updatedAt: string;
}

export interface DailyTotals {
  calories: number;
  proteinGrams: number;
  carbsGrams: number;
  fatGrams: number;
}

export interface HistoryDayGroup {
  date: string; // YYYY-MM-DD
  entries: FoodLogEntry[];
  totalCalories: number;
}

function scaleNullable(value: number | null | undefined, factor: number): number | null {
  return value == null ? null : value * factor;
}

export function scaleMicronutrients(
  micros: Micronutrients | null | undefined,
  factor: number
): Micronutrients | null {
  if (!micros || isMicronutrientsEmpty(micros)) return null;
  return {
    fiberGrams: scaleNullable(micros.fiberGrams, factor),
    sugarGrams: scaleNullable(micros.sugarGrams, factor),
    sodiumMg: scaleNullable(micros.sodiumMg, factor),
    potassiumMg: scaleNullable(micros.potassiumMg, factor),
    vitaminAMcg: scaleNullable(micros.vitaminAMcg, factor),
    vitaminCMg: scaleNullable(micros.vitaminCMg, factor),
    calciumMg: scaleNullable(micros.calciumMg, factor),
    ironMg: scaleNullable(micros.ironMg, factor),
  };
}

/**
 * Single source of truth for scaling a TrackedFoodItem into a snapshotted FoodLogEntry.
 */
export function createLogEntryFromFood(params: {
  food: TrackedFoodItem;
  quantity: number;
  mealType: MealType;
  logDateISO: string;
  loggedAtISO?: string;
}): FoodLogEntryInput {
  const { food, quantity, mealType, logDateISO, loggedAtISO } = params;
  const safeQty = Number.isFinite(quantity) && quantity > 0 ? quantity : 1;
  return {
    foodId: food.id,
    logDate: logDateISO,
    loggedAt: loggedAtISO ?? new Date().toISOString(),
    mealType,
    name: food.name,
    quantity: safeQty,
    servingUnit: food.servingUnit,
    servingSize: food.servingSize,
    calories: food.calories * safeQty,
    proteinGrams: food.proteinGrams * safeQty,
    carbsGrams: food.carbsGrams * safeQty,
    fatGrams: food.fatGrams * safeQty,
    micronutrients: scaleMicronutrients(food.micronutrients, safeQty),
  };
}

/**
 * Rescales an existing snapshotted FoodLogEntry to `newQuantity` without needing
 * to look up the original TrackedFoodItem (exact parity with Flutter LogEntry.withQuantity).
 */
export function rescaleLogEntry(entry: FoodLogEntry, newQuantity: number): FoodLogEntry {
  const safeNew = Number.isFinite(newQuantity) && newQuantity > 0 ? newQuantity : 0.1;
  const baseQty = entry.quantity > 0 ? entry.quantity : 1;
  const ratio = safeNew / baseQty;
  return {
    ...entry,
    quantity: safeNew,
    calories: entry.calories * ratio,
    proteinGrams: entry.proteinGrams * ratio,
    carbsGrams: entry.carbsGrams * ratio,
    fatGrams: entry.fatGrams * ratio,
    micronutrients: scaleMicronutrients(entry.micronutrients, ratio),
  };
}

export function computeDailyTotals(entries: FoodLogEntry[]): DailyTotals {
  let calories = 0;
  let proteinGrams = 0;
  let carbsGrams = 0;
  let fatGrams = 0;
  for (const e of entries) {
    calories += e.calories;
    proteinGrams += e.proteinGrams;
    carbsGrams += e.carbsGrams;
    fatGrams += e.fatGrams;
  }
  return { calories, proteinGrams, carbsGrams, fatGrams };
}

export function groupLogEntriesByDay(entries: FoodLogEntry[]): HistoryDayGroup[] {
  const map = new Map<string, FoodLogEntry[]>();
  for (const entry of entries) {
    const existing = map.get(entry.logDate);
    if (existing) {
      existing.push(entry);
    } else {
      map.set(entry.logDate, [entry]);
    }
  }
  return Array.from(map.entries())
    .sort((a, b) => (a[0] < b[0] ? 1 : a[0] > b[0] ? -1 : 0))
    .map(([date, list]) => ({
      date,
      entries: list,
      totalCalories: list.reduce((sum, item) => sum + item.calories, 0),
    }));
}

// ─── Unified AppState & Backup Envelope ──────────────────────────────────────

export interface AppState {
  version: number;
  theme: ThemeMode;
  activeTab: NavTab;
  selectedFocusDate: string; // YYYY-MM-DD
  eventTagChoices: EventTagChoice[];
  tables: PlannerTable[];
  habits: Habit[];
  nutrition: NutritionPlan;
}

export interface MobileTrackerSnapshot {
  foods: TrackedFoodItem[];
  logEntries: FoodLogEntry[];
  dailyGoal: DailyMacroGoal;
}

/**
 * Full backup payload: top-level matches ZPro Desktop AppState 1-to-1 so Desktop
 * can import Mobile backups seamlessly, while `mobileTracker` preserves all offline
 * barcode/OCR foods, snapshotted food logs, and singleton daily macro targets.
 */
export interface ZProMobileBackupEnvelope extends AppState {
  exportedAt?: string;
  exportedBy?: 'zpro-mobile';
  mobileTracker?: MobileTrackerSnapshot;
}
