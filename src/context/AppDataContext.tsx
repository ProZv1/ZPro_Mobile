import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AppState as RNAppState, InteractionManager } from 'react-native';
import type {
  AccentColorKey,
  AppState,
  CellEventEntry,
  DailyMacroGoal,
  DailyTotals,
  EventTagChoice,
  FoodLogEntry,
  FoodLogEntryInput,
  Habit,
  HistoryDayGroup,
  MealType,
  MobileTrackerSnapshot,
  NavTab,
  NutritionFoodItem,
  NutritionMealEntry,
  NutritionPlan,
  NutritionShoppingItem,
  PlannerColumn,
  PlannerRow,
  PlannerTable,
  SessionSlot,
  TableType,
  TaskStatus,
  ThemeMode,
  TrackedFoodInput,
  TrackedFoodItem,
} from '../types/models';
import {
  computeDailyTotals,
  createLogEntryFromFood,
  groupLogEntriesByDay,
  rescaleLogEntry,
} from '../types/models';
import {
  addDaysISO,
  getCurrentSessionSlot,
  getTodayISO,
  parseISODate,
  rollForwardDeadlinesTable,
} from '../utils/dateUtils';
import { validateAndNormalizeNutritionPlan } from '../utils/nutritionUtils';
import { cloneNutritionPlan } from '../data/defaultNutritionPlan';
import {
  createInitialState,
  createInitialTrackedFoods,
  DEFAULT_DAILY_MACRO_GOAL,
  DEFAULT_EVENT_TAG_CHOICES,
} from '../data/seedData';
import { clearAllDatabaseTables } from '../db/database';
import {
  FoodRepository,
  GoalRepository,
  LogRepository,
  WorkspaceRepository,
} from '../db/repositories';
import {
  exportNutritionPlanFile,
  exportWorkspaceBackupFile,
  importNutritionPlanFile,
  importWorkspaceBackupFile,
} from '../utils/backupService';
import { useTheme } from '../theme/ThemeContext';

export interface AddTableOptions {
  type: TableType;
  title?: string;
  subtitle?: string;
}

export interface BackupActionResult {
  ok: boolean;
  cancelled?: boolean;
  message: string;
}

export interface AppDataContextValue {
  // Core ZPro workspace state
  state: AppState;
  isLoaded: boolean;
  saveStatus: 'saved' | 'saving' | 'error';
  activeLogDate: string;
  setActiveLogDate: (dateISO: string) => void;

  // Navigation & focus
  setActiveTab: (tab: NavTab) => void;
  setSelectedFocusDate: (iso: string) => void;
  replaceAppState: (nextState: AppState) => void;
  lastLocalChangeAt: string;
  getMobileTrackerSnapshot: () => MobileTrackerSnapshot;
  applyRemoteSyncBundle: (
    nextState: AppState,
    remoteTracker?: MobileTrackerSnapshot | null
  ) => Promise<AppState>;

  // Multi-table Planner operations
  addTable: (options: AddTableOptions) => void;
  updateTable: (
    tableId: string,
    patch: Partial<Pick<PlannerTable, 'title' | 'subtitle' | 'showDayColumn' | 'collapsed'>>
  ) => void;
  moveTable: (tableId: string, direction: 'up' | 'down') => void;
  deleteTable: (tableId: string) => void;
  clearTableContent: (tableId: string) => void;
  resetClassicScheduleTable: (tableId: string) => void;

  // Column operations
  addColumn: (tableId: string, name: string, color?: AccentColorKey) => void;
  updateColumn: (
    tableId: string,
    colId: string,
    patch: { name?: string; color?: AccentColorKey }
  ) => void;
  reorderColumns: (tableId: string, fromIndex: number, toIndex: number) => void;
  deleteColumn: (tableId: string, colId: string) => void;

  // Row operations
  addRow: (tableId: string, explicitDate?: string) => void;
  updateRowDate: (tableId: string, rowId: string, date: string) => void;
  updateRowDayLabel: (tableId: string, rowId: string, dayLabel: string) => void;
  reorderRows: (tableId: string, fromIndex: number, toIndex: number) => void;
  deleteRow: (tableId: string, rowId: string) => void;

  // Task operations
  addTask: (
    tableId: string,
    rowId: string,
    colId: string,
    text: string,
    status?: TaskStatus
  ) => void;
  updateTaskText: (
    tableId: string,
    rowId: string,
    colId: string,
    taskId: string,
    text: string
  ) => void;
  updateTaskStatus: (
    tableId: string,
    rowId: string,
    colId: string,
    taskId: string,
    status: TaskStatus
  ) => void;
  deleteTask: (tableId: string, rowId: string, colId: string, taskId: string) => void;

  // Rolling Deadlines event tag operations
  addEventTagChoice: (label: string, color: AccentColorKey) => EventTagChoice | null;
  deleteEventTagChoice: (choiceId: string) => void;
  toggleCellEventChoice: (
    tableId: string,
    rowId: string,
    colId: string,
    choiceId: string
  ) => void;
  updateCellEventStatus: (
    tableId: string,
    rowId: string,
    colId: string,
    entryId: string,
    status: TaskStatus
  ) => void;
  deleteCellEventEntry: (
    tableId: string,
    rowId: string,
    colId: string,
    entryId: string
  ) => void;

  // Habit operations
  addHabit: (habit: Omit<Habit, 'id' | 'createdAt' | 'logs'>) => void;
  updateHabit: (
    habitId: string,
    patch: Partial<Pick<Habit, 'name' | 'category' | 'color' | 'frequency' | 'weeklyTarget'>>
  ) => void;
  deleteHabit: (habitId: string) => void;
  reorderHabits: (nextHabits: Habit[]) => void;
  toggleHabitCompletion: (
    habitId: string,
    dateISO?: string,
    session?: SessionSlot
  ) => void;

  // ZPro 15-Day Nutrition Studio operations
  setActiveNutritionDay: (dayNumber: number) => void;
  setNutritionStartDate: (startDateISO: string) => void;
  updateNutritionDayTitle: (dayNumber: number, title: string) => void;
  swapNutritionDays: (dayA: number, dayB: number) => void;
  moveNutritionDay: (fromDayNumber: number, toDayNumber: number) => void;
  copyNutritionDay: (fromDayNumber: number, toDayNumber: number) => void;
  updateNutritionPlanMeta: (
    patch: Partial<
      Pick<
        NutritionPlan,
        'name' | 'description' | 'dailyCalorieTarget' | 'budgetCap' | 'currency' | 'startDate'
      >
    >
  ) => void;
  toggleMealEntryCompleted: (dayNumber: number, entryId: string) => void;
  setDayAllMealsCompleted: (dayNumber: number, completed: boolean) => void;
  updateMealEntryQuantity: (dayNumber: number, entryId: string, quantity: number) => void;
  updateMealEntryNotes: (dayNumber: number, entryId: string, notes: string) => void;
  addMealEntry: (
    dayNumber: number,
    entry: Omit<NutritionMealEntry, 'id' | 'completed'>
  ) => void;
  deleteMealEntry: (dayNumber: number, entryId: string) => void;
  toggleShoppingItemPurchased: (itemId: string) => void;
  updateShoppingItem: (
    itemId: string,
    patch: Partial<
      Pick<
        NutritionShoppingItem,
        | 'name'
        | 'category'
        | 'buyQuantity'
        | 'unitPrice'
        | 'notes'
        | 'inHomeStock'
        | 'unit'
        | 'linkedFoodId'
      >
    >
  ) => void;
  addShoppingItem: (item: Omit<NutritionShoppingItem, 'id' | 'purchased'>) => void;
  deleteShoppingItem: (itemId: string) => void;
  addPlanFoodItem: (item: Omit<NutritionFoodItem, 'id'>) => NutritionFoodItem | null;
  updatePlanFoodItem: (
    foodId: string,
    patch: Partial<Omit<NutritionFoodItem, 'id'>>
  ) => void;
  deletePlanFoodItem: (foodId: string) => void;
  resetNutritionPlan: () => void;

  // Merged Flutter Nutrition Tracker state & actions (SQLite-backed)
  trackedFoods: TrackedFoodItem[];
  logEntriesForActiveDate: FoodLogEntry[];
  allLogEntries: FoodLogEntry[];
  historyDayGroups: HistoryDayGroup[];
  activeDateTotals: DailyTotals;
  dailyMacroGoal: DailyMacroGoal;

  findTrackedFoodByBarcode: (barcode: string) => Promise<TrackedFoodItem | null>;
  searchTrackedFoods: (query: string, limit?: number) => Promise<TrackedFoodItem[]>;
  upsertTrackedFood: (input: TrackedFoodInput) => Promise<TrackedFoodItem>;
  deleteTrackedFood: (id: number) => Promise<void>;
  logFoodFromItem: (params: {
    food: TrackedFoodItem;
    quantity: number;
    mealType: MealType;
    logDateISO?: string;
  }) => Promise<FoodLogEntry>;
  addCustomLogEntry: (entry: FoodLogEntryInput) => Promise<FoodLogEntry>;
  updateLogEntryQuantity: (entryId: number, newQuantity: number) => Promise<void>;
  deleteLogEntry: (entryId: number) => Promise<void>;
  updateDailyMacroGoal: (patch: {
    calorieGoal: number;
    proteinGoalGrams: number;
    carbsGoalGrams: number;
    fatGoalGrams: number;
  }) => Promise<DailyMacroGoal>;

  // Backup, Import & Reset
  exportWorkspaceBackup: () => Promise<BackupActionResult>;
  importWorkspaceBackup: () => Promise<BackupActionResult>;
  exportNutritionPlan: () => Promise<BackupActionResult>;
  importNutritionPlan: () => Promise<BackupActionResult>;
  resetWorkspaceToDemo: () => Promise<void>;
}

const AppDataContext = createContext<AppDataContextValue | null>(null);
const SaveStatusContext = createContext<'saved' | 'saving' | 'error'>('saved');
const LocalChangeContext = createContext<string>('');
const NavSliceContext = createContext<{
  activeTab: NavTab;
  selectedFocusDate: string;
  isLoaded: boolean;
  setActiveTab: (tab: NavTab) => void;
  setSelectedFocusDate: (iso: string) => void;
} | null>(null);
const HabitsSliceContext = createContext<{
  habits: Habit[];
  addHabit: AppDataContextValue['addHabit'];
  updateHabit: AppDataContextValue['updateHabit'];
  deleteHabit: AppDataContextValue['deleteHabit'];
  reorderHabits: AppDataContextValue['reorderHabits'];
  toggleHabitCompletion: AppDataContextValue['toggleHabitCompletion'];
} | null>(null);
const PlannerSliceContext = createContext<{
  tables: PlannerTable[];
  eventTagChoices: EventTagChoice[];
  addTable: AppDataContextValue['addTable'];
  updateTable: AppDataContextValue['updateTable'];
  moveTable: AppDataContextValue['moveTable'];
  deleteTable: AppDataContextValue['deleteTable'];
  clearTableContent: AppDataContextValue['clearTableContent'];
  resetClassicScheduleTable: AppDataContextValue['resetClassicScheduleTable'];
  addColumn: AppDataContextValue['addColumn'];
  updateColumn: AppDataContextValue['updateColumn'];
  reorderColumns: AppDataContextValue['reorderColumns'];
  deleteColumn: AppDataContextValue['deleteColumn'];
  addRow: AppDataContextValue['addRow'];
  updateRowDate: AppDataContextValue['updateRowDate'];
  updateRowDayLabel: AppDataContextValue['updateRowDayLabel'];
  reorderRows: AppDataContextValue['reorderRows'];
  deleteRow: AppDataContextValue['deleteRow'];
  addTask: AppDataContextValue['addTask'];
  updateTaskText: AppDataContextValue['updateTaskText'];
  updateTaskStatus: AppDataContextValue['updateTaskStatus'];
  deleteTask: AppDataContextValue['deleteTask'];
  addEventTagChoice: AppDataContextValue['addEventTagChoice'];
  deleteEventTagChoice: AppDataContextValue['deleteEventTagChoice'];
  toggleCellEventChoice: AppDataContextValue['toggleCellEventChoice'];
  updateCellEventStatus: AppDataContextValue['updateCellEventStatus'];
  deleteCellEventEntry: AppDataContextValue['deleteCellEventEntry'];
} | null>(null);

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function arrayMove<T>(arr: T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= arr.length || to >= arr.length) {
    return arr;
  }
  const copy = [...arr];
  const [item] = copy.splice(from, 1);
  copy.splice(to, 0, item);
  return copy;
}

function migrateAndRollState(raw: Partial<AppState> | null | undefined): AppState {
  const base = createInitialState();
  const todayISO = getTodayISO();
  if (!raw || typeof raw !== 'object') {
    return base;
  }

  const mergedChoices: EventTagChoice[] =
    Array.isArray(raw.eventTagChoices) && raw.eventTagChoices.length > 0
      ? raw.eventTagChoices
      : DEFAULT_EVENT_TAG_CHOICES;

  const migratedTables: PlannerTable[] = Array.isArray(raw.tables)
    ? raw.tables.map((t) => {
        const inferredType: TableType = t.type ?? 'classic_schedule';
        const normalized: PlannerTable = {
          ...t,
          type: inferredType,
          showDayColumn:
            inferredType === 'cycle' || inferredType === 'weekly_overview'
              ? false
              : inferredType === 'rolling_deadlines'
                ? true
                : Boolean(t.showDayColumn),
          rows: Array.isArray(t.rows) ? t.rows : [],
          columns: Array.isArray(t.columns) ? t.columns : [],
        };
        return rollForwardDeadlinesTable(normalized, todayISO);
      })
    : base.tables;

  const normalizedNutrition =
    validateAndNormalizeNutritionPlan(raw.nutrition) ?? cloneNutritionPlan();

  const validTheme: ThemeMode =
    raw.theme === 'dark' || raw.theme === 'bw-dark' || raw.theme === 'light'
      ? raw.theme
      : base.theme;

  const validTab: NavTab =
    raw.activeTab === 'planner' ||
    raw.activeTab === 'today' ||
    raw.activeTab === 'habits' ||
    raw.activeTab === 'nutrition' ||
    raw.activeTab === 'analytics'
      ? raw.activeTab
      : 'nutrition';

  return {
    ...base,
    ...raw,
    version: 3,
    theme: validTheme,
    activeTab: validTab,
    selectedFocusDate: todayISO,
    eventTagChoices: mergedChoices,
    tables: migratedTables,
    habits: Array.isArray(raw.habits) ? raw.habits : base.habits,
    nutrition: normalizedNutrition,
  };
}

function buildTableFromTemplate(
  options: AddTableOptions,
  existingCount: number
): PlannerTable {
  const todayISO = getTodayISO();
  const dt = parseISODate(todayISO) ?? new Date();
  const baseYear = dt.getFullYear();
  const baseMonth = dt.getMonth() + 1;

  const defaultCols: PlannerColumn[] = [
    { id: uid('col'), name: 'CO', color: 'coral' },
    { id: uid('col'), name: 'Software Eng', color: 'coral' },
    { id: uid('col'), name: 'Web', color: 'coral' },
    { id: uid('col'), name: 'ODE', color: 'coral' },
    { id: uid('col'), name: 'Probability', color: 'coral' },
    { id: uid('col'), name: 'Japanese', color: 'coral' },
  ];

  const makeEmptyCells = () => {
    const cells: Record<string, []> = {};
    for (const c of defaultCols) cells[c.id] = [];
    return cells;
  };

  const makeEmptyEventCells = () => {
    const eventCells: Record<string, CellEventEntry[]> = {};
    for (const c of defaultCols) eventCells[c.id] = [];
    return eventCells;
  };

  const idx = existingCount + 1;

  if (options.type === 'cycle') {
    return {
      id: uid('tbl'),
      type: 'cycle',
      title: options.title?.trim() || `Cycle / Step Planner #${idx}`,
      subtitle: options.subtitle?.trim() || 'Sequential study sprint steps 1–6',
      baseYear,
      baseMonth,
      showDayColumn: false,
      columns: defaultCols,
      rows: Array.from({ length: 6 }, (_, i) => ({
        id: uid('row'),
        date: String(i + 1),
        cells: makeEmptyCells(),
      })),
    };
  }

  if (options.type === 'weekly_overview') {
    return {
      id: uid('tbl'),
      type: 'weekly_overview',
      title: options.title?.trim() || `Weekly Overview #${idx}`,
      subtitle: options.subtitle?.trim() || 'Master backlog across subjects',
      baseYear,
      baseMonth,
      showDayColumn: false,
      columns: defaultCols,
      rows: [{ id: uid('row'), date: '', cells: makeEmptyCells() }],
    };
  }

  if (options.type === 'rolling_deadlines') {
    return {
      id: uid('tbl'),
      type: 'rolling_deadlines',
      title: options.title?.trim() || `Rolling 7-Day Deadlines #${idx}`,
      subtitle:
        options.subtitle?.trim() ||
        'Auto-rolls daily • Tap any cell to tag Quiz, Assignment or Project',
      baseYear,
      baseMonth,
      showDayColumn: true,
      columns: defaultCols,
      rows: Array.from({ length: 7 }, (_, i) => ({
        id: uid('row'),
        date: addDaysISO(todayISO, i),
        cells: makeEmptyCells(),
        eventCells: makeEmptyEventCells(),
      })),
    };
  }

  return {
    id: uid('tbl'),
    type: 'classic_schedule',
    title: options.title?.trim() || `Classic 7-Day Schedule #${idx}`,
    subtitle: options.subtitle?.trim() || 'Daily tasks synced with Today’s Focus',
    baseYear,
    baseMonth,
    showDayColumn: true,
    columns: defaultCols,
    rows: Array.from({ length: 7 }, (_, i) => ({
      id: uid('row'),
      date: addDaysISO(todayISO, i),
      cells: makeEmptyCells(),
    })),
  };
}

export const AppDataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { mode: themeMode, setTheme } = useTheme();

  const [state, setState] = useState<AppState>(() => createInitialState());
  const [isLoaded, setIsLoaded] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'error'>('saved');
  const [lastLocalChangeAt, setLastLocalChangeAt] = useState<string>(() =>
    new Date().toISOString()
  );
  const suppressLocalChangeTrackRef = useRef(false);

  // Merged Flutter Nutrition Tracker SQLite-backed state
  const [activeLogDate, setActiveLogDate] = useState<string>(() => getTodayISO());
  const [trackedFoods, setTrackedFoods] = useState<TrackedFoodItem[]>([]);
  const [allLogEntries, setAllLogEntries] = useState<FoodLogEntry[]>([]);
  const [dailyMacroGoal, setDailyMacroGoal] = useState<DailyMacroGoal>(() => ({
    ...DEFAULT_DAILY_MACRO_GOAL,
    updatedAt: new Date().toISOString(),
  }));

  const isHydratedRef = useRef(false);
  const persistTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activeTabRef = useRef<NavTab>(state.activeTab);
  const stateRef = useRef<AppState>(state);
  const trackedFoodsCountRef = useRef<number>(0);
  const allLogEntriesCountRef = useRef<number>(0);

  activeTabRef.current = state.activeTab;
  stateRef.current = state;
  trackedFoodsCountRef.current = trackedFoods.length;
  allLogEntriesCountRef.current = allLogEntries.length;

  const reloadTrackerFromSQLite = useCallback(async () => {
    const [foods, logs, goal] = await Promise.all([
      FoodRepository.getAllAlphabetical(),
      LogRepository.getAllEntries(),
      GoalRepository.ensureSeeded(),
    ]);
    setTrackedFoods(foods);
    setAllLogEntries(logs);
    setDailyMacroGoal(goal);
  }, []);

  // Initial SQLite hydration on app boot
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const storedWorkspace = await WorkspaceRepository.loadAppState();
        const hydratedState = migrateAndRollState(storedWorkspace);
        if (!storedWorkspace) {
          await WorkspaceRepository.saveAppState(hydratedState);
        }

        await FoodRepository.seedIfEmpty(createInitialTrackedFoods());
        const [foods, logs, goal] = await Promise.all([
          FoodRepository.getAllAlphabetical(),
          LogRepository.getAllEntries(),
          GoalRepository.ensureSeeded(),
        ]);

        if (!active) return;
        setState(hydratedState);
        setTrackedFoods(foods);
        setAllLogEntries(logs);
        setDailyMacroGoal(goal);
        isHydratedRef.current = true;
        setIsLoaded(true);
      } catch (err) {
        console.warn('ZPro SQLite hydration error:', err);
        if (!active) return;
        isHydratedRef.current = true;
        setIsLoaded(true);
        setSaveStatus('error');
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  // Keep state.theme mirrored to ThemeContext so exported backups carry current theme
  useEffect(() => {
    if (!isHydratedRef.current) return;
    setState((prev) => (prev.theme === themeMode ? prev : { ...prev, theme: themeMode }));
  }, [themeMode]);

  // Debounced & interaction-deferred SQLite persistence for workspace AppState
  useEffect(() => {
    if (!isHydratedRef.current) return;
    if (suppressLocalChangeTrackRef.current) {
      suppressLocalChangeTrackRef.current = false;
    } else {
      setLastLocalChangeAt(new Date().toISOString());
    }
    setSaveStatus('saving');
    if (persistTimerRef.current) {
      clearTimeout(persistTimerRef.current);
    }
    let interactionHandle: { cancel: () => void } | null = null;
    persistTimerRef.current = setTimeout(() => {
      interactionHandle = InteractionManager.runAfterInteractions(() => {
        WorkspaceRepository.saveAppState(stateRef.current)
          .then(() => setSaveStatus('saved'))
          .catch((err) => {
            console.warn('ZPro workspace save error:', err);
            setSaveStatus('error');
          });
      });
    }, 360);

    return () => {
      if (persistTimerRef.current) clearTimeout(persistTimerRef.current);
      if (interactionHandle) interactionHandle.cancel();
    };
  }, [state]);

  // Flush pending workspace changes immediately on background + auto-roll rolling_deadlines on resume
  useEffect(() => {
    const sub = RNAppState.addEventListener('change', (next) => {
      if (!isHydratedRef.current) return;
      if (next === 'background' || next === 'inactive') {
        if (persistTimerRef.current) {
          clearTimeout(persistTimerRef.current);
          persistTimerRef.current = null;
        }
        WorkspaceRepository.saveAppState(stateRef.current)
          .then(() => setSaveStatus('saved'))
          .catch(() => {});
        return;
      }
      if (next === 'active') {
        const todayISO = getTodayISO();
        setState((prev) => {
          let changed = false;
          const nextTables = prev.tables.map((t) => {
            if (t.type !== 'rolling_deadlines') return t;
            const rolled = rollForwardDeadlinesTable(t, todayISO);
            if (rolled !== t) changed = true;
            return rolled;
          });
          return changed ? { ...prev, tables: nextTables } : prev;
        });
      }
    });
    return () => sub.remove();
  }, []);

  // Derived tracker selectors
  const logEntriesForActiveDate = useMemo(
    () => allLogEntries.filter((e) => e.logDate === activeLogDate),
    [allLogEntries, activeLogDate]
  );

  const activeDateTotals = useMemo(
    () => computeDailyTotals(logEntriesForActiveDate),
    [logEntriesForActiveDate]
  );

  const historyDayGroups = useMemo(
    () => groupLogEntriesByDay(allLogEntries),
    [allLogEntries]
  );

  // ─── Navigation & Focus ────────────────────────────────────────────────────

  const setActiveTab = useCallback((tab: NavTab) => {
    setState((prev) => (prev.activeTab === tab ? prev : { ...prev, activeTab: tab }));
  }, []);

  const setSelectedFocusDate = useCallback((iso: string) => {
    setState((prev) => ({ ...prev, selectedFocusDate: iso }));
  }, []);

  const replaceAppState = useCallback((nextState: AppState) => {
    const rolled = migrateAndRollState(nextState);
    setState(rolled);
  }, []);

  const getMobileTrackerSnapshot = useCallback(
    (): MobileTrackerSnapshot => ({
      foods: trackedFoods,
      logEntries: allLogEntries,
      dailyGoal: dailyMacroGoal,
    }),
    [trackedFoods, allLogEntries, dailyMacroGoal]
  );

  const applyRemoteSyncBundle = useCallback(
    async (
      nextState: AppState,
      remoteTracker?: MobileTrackerSnapshot | null
    ): Promise<AppState> => {
      const rolled = migrateAndRollState({
        ...nextState,
        // Preserve mobile user's currently open tab so background sync doesn't jump tabs
        activeTab: activeTabRef.current,
      });
      suppressLocalChangeTrackRef.current = true;
      await WorkspaceRepository.saveAppState(rolled);
      setState(rolled);
      if (rolled.theme === 'dark' || rolled.theme === 'bw-dark' || rolled.theme === 'light') {
        setTheme(rolled.theme);
      }
      if (remoteTracker && Array.isArray(remoteTracker.foods) && Array.isArray(remoteTracker.logEntries)) {
        // Restore tracker mirror only if local logs are empty or remote carries valid mirror data
        const shouldRestoreMirror =
          (remoteTracker.foods.length > 0 && trackedFoodsCountRef.current === 0) ||
          (remoteTracker.logEntries.length > allLogEntriesCountRef.current);
        if (shouldRestoreMirror) {
          await FoodRepository.replaceAll(remoteTracker.foods);
          await LogRepository.replaceAll(remoteTracker.logEntries);
          if (remoteTracker.dailyGoal) {
            await GoalRepository.updateGoal(remoteTracker.dailyGoal);
          }
          await reloadTrackerFromSQLite();
        }
      }
      setSaveStatus('saved');
      return rolled;
    },
    [setTheme, reloadTrackerFromSQLite]
  );

  // ─── Planner Table Operations ──────────────────────────────────────────────

  const addTable = useCallback((options: AddTableOptions) => {
    setState((prev) => ({
      ...prev,
      tables: [...prev.tables, buildTableFromTemplate(options, prev.tables.length)],
    }));
  }, []);

  const updateTable = useCallback(
    (
      tableId: string,
      patch: Partial<Pick<PlannerTable, 'title' | 'subtitle' | 'showDayColumn' | 'collapsed'>>
    ) => {
      setState((prev) => ({
        ...prev,
        tables: prev.tables.map((t) => (t.id === tableId ? { ...t, ...patch } : t)),
      }));
    },
    []
  );

  const moveTable = useCallback((tableId: string, direction: 'up' | 'down') => {
    setState((prev) => {
      const idx = prev.tables.findIndex((t) => t.id === tableId);
      if (idx < 0) return prev;
      const target = direction === 'up' ? idx - 1 : idx + 1;
      if (target < 0 || target >= prev.tables.length) return prev;
      return { ...prev, tables: arrayMove(prev.tables, idx, target) };
    });
  }, []);

  const deleteTable = useCallback((tableId: string) => {
    setState((prev) => ({
      ...prev,
      tables: prev.tables.filter((t) => t.id !== tableId),
    }));
  }, []);

  const clearTableContent = useCallback((tableId: string) => {
    setState((prev) => ({
      ...prev,
      tables: prev.tables.map((t) => {
        if (t.id !== tableId) return t;
        return {
          ...t,
          rows: t.rows.map((r) => {
            const cells: Record<string, []> = {};
            const eventCells: Record<string, CellEventEntry[]> = {};
            for (const c of t.columns) {
              cells[c.id] = [];
              eventCells[c.id] = [];
            }
            return {
              ...r,
              cells,
              ...(t.type === 'rolling_deadlines' ? { eventCells } : {}),
            };
          }),
        };
      }),
    }));
  }, []);

  const resetClassicScheduleTable = useCallback((tableId: string) => {
    const todayISO = getTodayISO();
    const dt = parseISODate(todayISO) ?? new Date();
    setState((prev) => ({
      ...prev,
      tables: prev.tables.map((t) => {
        if (t.id !== tableId || t.type !== 'classic_schedule') return t;
        return {
          ...t,
          baseYear: dt.getFullYear(),
          baseMonth: dt.getMonth() + 1,
          rows: t.rows.map((r, idx) => ({
            ...r,
            date: addDaysISO(todayISO, idx),
            dayLabel: undefined,
          })),
        };
      }),
    }));
  }, []);

  // ─── Column Operations ─────────────────────────────────────────────────────

  const addColumn = useCallback(
    (tableId: string, name: string, color: AccentColorKey = 'coral') => {
      const trimmed = name.trim();
      if (!trimmed) return;
      const colId = uid('col');
      setState((prev) => ({
        ...prev,
        tables: prev.tables.map((t) => {
          if (t.id !== tableId) return t;
          return {
            ...t,
            columns: [...t.columns, { id: colId, name: trimmed, color }],
            rows: t.rows.map((r) => ({
              ...r,
              cells: { ...r.cells, [colId]: [] },
              ...(t.type === 'rolling_deadlines'
                ? { eventCells: { ...(r.eventCells ?? {}), [colId]: [] } }
                : {}),
            })),
          };
        }),
      }));
    },
    []
  );

  const updateColumn = useCallback(
    (tableId: string, colId: string, patch: { name?: string; color?: AccentColorKey }) => {
      setState((prev) => ({
        ...prev,
        tables: prev.tables.map((t) => {
          if (t.id !== tableId) return t;
          return {
            ...t,
            columns: t.columns.map((c) => (c.id === colId ? { ...c, ...patch } : c)),
          };
        }),
      }));
    },
    []
  );

  const reorderColumns = useCallback(
    (tableId: string, fromIndex: number, toIndex: number) => {
      setState((prev) => ({
        ...prev,
        tables: prev.tables.map((t) =>
          t.id === tableId
            ? { ...t, columns: arrayMove(t.columns, fromIndex, toIndex) }
            : t
        ),
      }));
    },
    []
  );

  const deleteColumn = useCallback((tableId: string, colId: string) => {
    setState((prev) => ({
      ...prev,
      tables: prev.tables.map((t) => {
        if (t.id !== tableId) return t;
        return {
          ...t,
          columns: t.columns.filter((c) => c.id !== colId),
          rows: t.rows.map((r) => {
            const nextCells = { ...r.cells };
            delete nextCells[colId];
            const nextEvents = r.eventCells ? { ...r.eventCells } : undefined;
            if (nextEvents) delete nextEvents[colId];
            return { ...r, cells: nextCells, eventCells: nextEvents };
          }),
        };
      }),
    }));
  }, []);

  // ─── Row Operations ────────────────────────────────────────────────────────

  const addRow = useCallback((tableId: string, explicitDate?: string) => {
    setState((prev) => ({
      ...prev,
      tables: prev.tables.map((t) => {
        if (t.id !== tableId) return t;
        const cells: Record<string, []> = {};
        const eventCells: Record<string, CellEventEntry[]> = {};
        for (const c of t.columns) {
          cells[c.id] = [];
          eventCells[c.id] = [];
        }

        let nextDate = explicitDate ?? '';
        if (!explicitDate) {
          if (t.type === 'cycle') {
            nextDate = String(t.rows.length + 1);
          } else if (t.type === 'weekly_overview') {
            nextDate = '';
          } else {
            const last = t.rows[t.rows.length - 1];
            nextDate = last?.date ? addDaysISO(last.date, 1) : getTodayISO();
          }
        }

        const newRow: PlannerRow = {
          id: uid('row'),
          date: nextDate,
          cells,
          ...(t.type === 'rolling_deadlines' ? { eventCells } : {}),
        };
        return { ...t, rows: [...t.rows, newRow] };
      }),
    }));
  }, []);

  const updateRowDate = useCallback((tableId: string, rowId: string, date: string) => {
    setState((prev) => ({
      ...prev,
      tables: prev.tables.map((t) =>
        t.id === tableId
          ? {
              ...t,
              rows: t.rows.map((r) => (r.id === rowId ? { ...r, date } : r)),
            }
          : t
      ),
    }));
  }, []);

  const updateRowDayLabel = useCallback(
    (tableId: string, rowId: string, dayLabel: string) => {
      setState((prev) => ({
        ...prev,
        tables: prev.tables.map((t) =>
          t.id === tableId
            ? {
                ...t,
                rows: t.rows.map((r) =>
                  r.id === rowId ? { ...r, dayLabel: dayLabel.trim() || undefined } : r
                ),
              }
            : t
        ),
      }));
    },
    []
  );

  const reorderRows = useCallback(
    (tableId: string, fromIndex: number, toIndex: number) => {
      setState((prev) => ({
        ...prev,
        tables: prev.tables.map((t) =>
          t.id === tableId ? { ...t, rows: arrayMove(t.rows, fromIndex, toIndex) } : t
        ),
      }));
    },
    []
  );

  const deleteRow = useCallback((tableId: string, rowId: string) => {
    setState((prev) => ({
      ...prev,
      tables: prev.tables.map((t) =>
        t.id === tableId ? { ...t, rows: t.rows.filter((r) => r.id !== rowId) } : t
      ),
    }));
  }, []);

  // ─── Task Operations ───────────────────────────────────────────────────────

  const addTask = useCallback(
    (
      tableId: string,
      rowId: string,
      colId: string,
      text: string,
      status: TaskStatus = 'not_started'
    ) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      setState((prev) => ({
        ...prev,
        tables: prev.tables.map((t) => {
          if (t.id !== tableId) return t;
          return {
            ...t,
            rows: t.rows.map((r) => {
              if (r.id !== rowId) return r;
              const existing = r.cells[colId] ?? [];
              return {
                ...r,
                cells: {
                  ...r.cells,
                  [colId]: [
                    ...existing,
                    {
                      id: uid('task'),
                      text: trimmed,
                      status,
                      createdAt: new Date().toISOString(),
                    },
                  ],
                },
              };
            }),
          };
        }),
      }));
    },
    []
  );

  const updateTaskText = useCallback(
    (tableId: string, rowId: string, colId: string, taskId: string, text: string) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      setState((prev) => ({
        ...prev,
        tables: prev.tables.map((t) => {
          if (t.id !== tableId) return t;
          return {
            ...t,
            rows: t.rows.map((r) => {
              if (r.id !== rowId) return r;
              return {
                ...r,
                cells: {
                  ...r.cells,
                  [colId]: (r.cells[colId] ?? []).map((task) =>
                    task.id === taskId ? { ...task, text: trimmed } : task
                  ),
                },
              };
            }),
          };
        }),
      }));
    },
    []
  );

  const updateTaskStatus = useCallback(
    (
      tableId: string,
      rowId: string,
      colId: string,
      taskId: string,
      status: TaskStatus
    ) => {
      setState((prev) => ({
        ...prev,
        tables: prev.tables.map((t) => {
          if (t.id !== tableId) return t;
          return {
            ...t,
            rows: t.rows.map((r) => {
              if (r.id !== rowId) return r;
              return {
                ...r,
                cells: {
                  ...r.cells,
                  [colId]: (r.cells[colId] ?? []).map((task) =>
                    task.id === taskId ? { ...task, status } : task
                  ),
                },
              };
            }),
          };
        }),
      }));
    },
    []
  );

  const deleteTask = useCallback(
    (tableId: string, rowId: string, colId: string, taskId: string) => {
      setState((prev) => ({
        ...prev,
        tables: prev.tables.map((t) => {
          if (t.id !== tableId) return t;
          return {
            ...t,
            rows: t.rows.map((r) => {
              if (r.id !== rowId) return r;
              return {
                ...r,
                cells: {
                  ...r.cells,
                  [colId]: (r.cells[colId] ?? []).filter((task) => task.id !== taskId),
                },
              };
            }),
          };
        }),
      }));
    },
    []
  );

  // ─── Event Tag Operations ──────────────────────────────────────────────────

  const addEventTagChoice = useCallback(
    (label: string, color: AccentColorKey): EventTagChoice | null => {
      const trimmed = label.trim();
      if (!trimmed) return null;
      const choice: EventTagChoice = { id: uid('tag'), label: trimmed, color };
      setState((prev) => ({
        ...prev,
        eventTagChoices: [...prev.eventTagChoices, choice],
      }));
      return choice;
    },
    []
  );

  const deleteEventTagChoice = useCallback((choiceId: string) => {
    setState((prev) => ({
      ...prev,
      eventTagChoices: prev.eventTagChoices.filter((c) => c.id !== choiceId),
      tables: prev.tables.map((t) => {
        if (t.type !== 'rolling_deadlines') return t;
        return {
          ...t,
          rows: t.rows.map((r) => {
            if (!r.eventCells) return r;
            const nextEvents: Record<string, CellEventEntry[]> = {};
            for (const [colId, entries] of Object.entries(r.eventCells)) {
              nextEvents[colId] = entries.filter((e) => e.choiceId !== choiceId);
            }
            return { ...r, eventCells: nextEvents };
          }),
        };
      }),
    }));
  }, []);

  const toggleCellEventChoice = useCallback(
    (tableId: string, rowId: string, colId: string, choiceId: string) => {
      setState((prev) => ({
        ...prev,
        tables: prev.tables.map((t) => {
          if (t.id !== tableId) return t;
          return {
            ...t,
            rows: t.rows.map((r) => {
              if (r.id !== rowId) return r;
              const current = r.eventCells?.[colId] ?? [];
              const exists = current.some((e) => e.choiceId === choiceId);
              const nextList = exists
                ? current.filter((e) => e.choiceId !== choiceId)
                : [...current, { id: uid('ev'), choiceId, status: 'not_started' as TaskStatus }];
              return {
                ...r,
                eventCells: {
                  ...(r.eventCells ?? {}),
                  [colId]: nextList,
                },
              };
            }),
          };
        }),
      }));
    },
    []
  );

  const updateCellEventStatus = useCallback(
    (
      tableId: string,
      rowId: string,
      colId: string,
      entryId: string,
      status: TaskStatus
    ) => {
      setState((prev) => ({
        ...prev,
        tables: prev.tables.map((t) => {
          if (t.id !== tableId) return t;
          return {
            ...t,
            rows: t.rows.map((r) => {
              if (r.id !== rowId) return r;
              return {
                ...r,
                eventCells: {
                  ...(r.eventCells ?? {}),
                  [colId]: (r.eventCells?.[colId] ?? []).map((e) =>
                    e.id === entryId ? { ...e, status } : e
                  ),
                },
              };
            }),
          };
        }),
      }));
    },
    []
  );

  const deleteCellEventEntry = useCallback(
    (tableId: string, rowId: string, colId: string, entryId: string) => {
      setState((prev) => ({
        ...prev,
        tables: prev.tables.map((t) => {
          if (t.id !== tableId) return t;
          return {
            ...t,
            rows: t.rows.map((r) => {
              if (r.id !== rowId) return r;
              return {
                ...r,
                eventCells: {
                  ...(r.eventCells ?? {}),
                  [colId]: (r.eventCells?.[colId] ?? []).filter((e) => e.id !== entryId),
                },
              };
            }),
          };
        }),
      }));
    },
    []
  );

  // ─── Habit Operations ──────────────────────────────────────────────────────

  const addHabit = useCallback((habit: Omit<Habit, 'id' | 'createdAt' | 'logs'>) => {
    const newHabit: Habit = {
      ...habit,
      id: uid('hab'),
      createdAt: getTodayISO(),
      logs: {},
    };
    setState((prev) => ({ ...prev, habits: [...prev.habits, newHabit] }));
  }, []);

  const updateHabit = useCallback(
    (
      habitId: string,
      patch: Partial<Pick<Habit, 'name' | 'category' | 'color' | 'frequency' | 'weeklyTarget'>>
    ) => {
      setState((prev) => ({
        ...prev,
        habits: prev.habits.map((h) => (h.id === habitId ? { ...h, ...patch } : h)),
      }));
    },
    []
  );

  const deleteHabit = useCallback((habitId: string) => {
    setState((prev) => ({
      ...prev,
      habits: prev.habits.filter((h) => h.id !== habitId),
    }));
  }, []);

  const reorderHabits = useCallback((nextHabits: Habit[]) => {
    setState((prev) => ({ ...prev, habits: nextHabits }));
  }, []);

  const toggleHabitCompletion = useCallback(
    (habitId: string, dateISO?: string, session?: SessionSlot) => {
      const targetISO = dateISO ?? getTodayISO();
      const slot = session ?? getCurrentSessionSlot();
      setState((prev) => ({
        ...prev,
        habits: prev.habits.map((h) => {
          if (h.id !== habitId) return h;
          const nextLogs = { ...h.logs };
          if (nextLogs[targetISO]?.completed) {
            delete nextLogs[targetISO];
          } else {
            nextLogs[targetISO] = {
              completed: true,
              session: slot,
              completedAt: new Date().toISOString(),
            };
          }
          return { ...h, logs: nextLogs };
        }),
      }));
    },
    []
  );

  // ─── ZPro 15-Day Nutrition Plan Operations ─────────────────────────────────

  const setActiveNutritionDay = useCallback((dayNumber: number) => {
    setState((prev) => ({
      ...prev,
      nutrition: { ...prev.nutrition, activeDayNumber: dayNumber },
    }));
  }, []);

  const setNutritionStartDate = useCallback((startDateISO: string) => {
    if (!parseISODate(startDateISO)) return;
    setState((prev) => ({
      ...prev,
      nutrition: { ...prev.nutrition, startDate: startDateISO },
    }));
  }, []);

  const updateNutritionDayTitle = useCallback((dayNumber: number, title: string) => {
    setState((prev) => ({
      ...prev,
      nutrition: {
        ...prev.nutrition,
        days: prev.nutrition.days.map((d) =>
          d.dayNumber === dayNumber ? { ...d, title: title.trim() || d.title } : d
        ),
      },
    }));
  }, []);

  const swapNutritionDays = useCallback((dayA: number, dayB: number) => {
    if (dayA === dayB) return;
    setState((prev) => {
      const a = prev.nutrition.days.find((d) => d.dayNumber === dayA);
      const b = prev.nutrition.days.find((d) => d.dayNumber === dayB);
      if (!a || !b) return prev;
      return {
        ...prev,
        nutrition: {
          ...prev.nutrition,
          days: prev.nutrition.days.map((d) => {
            if (d.dayNumber === dayA) {
              return { ...d, title: b.title, items: b.items.map((it) => ({ ...it })) };
            }
            if (d.dayNumber === dayB) {
              return { ...d, title: a.title, items: a.items.map((it) => ({ ...it })) };
            }
            return d;
          }),
        },
      };
    });
  }, []);

  const moveNutritionDay = useCallback((fromDayNumber: number, toDayNumber: number) => {
    if (fromDayNumber === toDayNumber) return;
    setState((prev) => {
      const sorted = [...prev.nutrition.days].sort((x, y) => x.dayNumber - y.dayNumber);
      const fromIdx = sorted.findIndex((d) => d.dayNumber === fromDayNumber);
      const toIdx = sorted.findIndex((d) => d.dayNumber === toDayNumber);
      if (fromIdx < 0 || toIdx < 0) return prev;
      const reordered = arrayMove(sorted, fromIdx, toIdx).map((d, i) => ({
        ...d,
        dayNumber: i + 1,
      }));
      return {
        ...prev,
        nutrition: {
          ...prev.nutrition,
          activeDayNumber: toIdx + 1,
          days: reordered,
        },
      };
    });
  }, []);

  const copyNutritionDay = useCallback((fromDayNumber: number, toDayNumber: number) => {
    if (fromDayNumber === toDayNumber) return;
    setState((prev) => {
      const src = prev.nutrition.days.find((d) => d.dayNumber === fromDayNumber);
      if (!src) return prev;
      return {
        ...prev,
        nutrition: {
          ...prev.nutrition,
          days: prev.nutrition.days.map((d) =>
            d.dayNumber === toDayNumber
              ? {
                  ...d,
                  title: src.title,
                  items: src.items.map((it) => ({
                    ...it,
                    id: uid('meal'),
                    completed: false,
                  })),
                }
              : d
          ),
        },
      };
    });
  }, []);

  const updateNutritionPlanMeta = useCallback(
    (
      patch: Partial<
        Pick<
          NutritionPlan,
          'name' | 'description' | 'dailyCalorieTarget' | 'budgetCap' | 'currency' | 'startDate'
        >
      >
    ) => {
      setState((prev) => ({
        ...prev,
        nutrition: { ...prev.nutrition, ...patch },
      }));
    },
    []
  );

  const toggleMealEntryCompleted = useCallback((dayNumber: number, entryId: string) => {
    setState((prev) => ({
      ...prev,
      nutrition: {
        ...prev.nutrition,
        days: prev.nutrition.days.map((d) =>
          d.dayNumber === dayNumber
            ? {
                ...d,
                items: d.items.map((it) =>
                  it.id === entryId ? { ...it, completed: !it.completed } : it
                ),
              }
            : d
        ),
      },
    }));
  }, []);

  const setDayAllMealsCompleted = useCallback((dayNumber: number, completed: boolean) => {
    setState((prev) => ({
      ...prev,
      nutrition: {
        ...prev.nutrition,
        days: prev.nutrition.days.map((d) =>
          d.dayNumber === dayNumber
            ? { ...d, items: d.items.map((it) => ({ ...it, completed })) }
            : d
        ),
      },
    }));
  }, []);

  const updateMealEntryQuantity = useCallback(
    (dayNumber: number, entryId: string, quantity: number) => {
      const safeQty = Math.max(0, Number(quantity) || 0);
      setState((prev) => ({
        ...prev,
        nutrition: {
          ...prev.nutrition,
          days: prev.nutrition.days.map((d) =>
            d.dayNumber === dayNumber
              ? {
                  ...d,
                  items: d.items.map((it) =>
                    it.id === entryId ? { ...it, quantity: safeQty } : it
                  ),
                }
              : d
          ),
        },
      }));
    },
    []
  );

  const updateMealEntryNotes = useCallback(
    (dayNumber: number, entryId: string, notes: string) => {
      setState((prev) => ({
        ...prev,
        nutrition: {
          ...prev.nutrition,
          days: prev.nutrition.days.map((d) =>
            d.dayNumber === dayNumber
              ? {
                  ...d,
                  items: d.items.map((it) => (it.id === entryId ? { ...it, notes } : it)),
                }
              : d
          ),
        },
      }));
    },
    []
  );

  const addMealEntry = useCallback(
    (dayNumber: number, entry: Omit<NutritionMealEntry, 'id' | 'completed'>) => {
      setState((prev) => ({
        ...prev,
        nutrition: {
          ...prev.nutrition,
          days: prev.nutrition.days.map((d) =>
            d.dayNumber === dayNumber
              ? {
                  ...d,
                  items: [...d.items, { ...entry, id: uid('meal'), completed: false }],
                }
              : d
          ),
        },
      }));
    },
    []
  );

  const deleteMealEntry = useCallback((dayNumber: number, entryId: string) => {
    setState((prev) => ({
      ...prev,
      nutrition: {
        ...prev.nutrition,
        days: prev.nutrition.days.map((d) =>
          d.dayNumber === dayNumber
            ? { ...d, items: d.items.filter((it) => it.id !== entryId) }
            : d
        ),
      },
    }));
  }, []);

  const toggleShoppingItemPurchased = useCallback((itemId: string) => {
    setState((prev) => ({
      ...prev,
      nutrition: {
        ...prev.nutrition,
        shoppingList: prev.nutrition.shoppingList.map((item) =>
          item.id === itemId ? { ...item, purchased: !item.purchased } : item
        ),
      },
    }));
  }, []);

  const updateShoppingItem = useCallback(
    (
      itemId: string,
      patch: Partial<
        Pick<
          NutritionShoppingItem,
          | 'name'
          | 'category'
          | 'buyQuantity'
          | 'unitPrice'
          | 'notes'
          | 'inHomeStock'
          | 'unit'
          | 'linkedFoodId'
        >
      >
    ) => {
      setState((prev) => ({
        ...prev,
        nutrition: {
          ...prev.nutrition,
          shoppingList: prev.nutrition.shoppingList.map((item) =>
            item.id === itemId ? { ...item, ...patch } : item
          ),
        },
      }));
    },
    []
  );

  const addShoppingItem = useCallback(
    (item: Omit<NutritionShoppingItem, 'id' | 'purchased'>) => {
      setState((prev) => ({
        ...prev,
        nutrition: {
          ...prev.nutrition,
          shoppingList: [
            ...prev.nutrition.shoppingList,
            { ...item, id: uid('shop'), purchased: false },
          ],
        },
      }));
    },
    []
  );

  const deleteShoppingItem = useCallback((itemId: string) => {
    setState((prev) => ({
      ...prev,
      nutrition: {
        ...prev.nutrition,
        shoppingList: prev.nutrition.shoppingList.filter((item) => item.id !== itemId),
      },
    }));
  }, []);

  const addPlanFoodItem = useCallback(
    (item: Omit<NutritionFoodItem, 'id'>): NutritionFoodItem | null => {
      if (!item.name.trim()) return null;
      const created: NutritionFoodItem = {
        ...item,
        id: uid('food'),
        name: item.name.trim(),
        unit: item.unit.trim() || 'جم',
      };
      setState((prev) => ({
        ...prev,
        nutrition: {
          ...prev.nutrition,
          foods: [...prev.nutrition.foods, created],
        },
      }));
      return created;
    },
    []
  );

  const updatePlanFoodItem = useCallback(
    (foodId: string, patch: Partial<Omit<NutritionFoodItem, 'id'>>) => {
      setState((prev) => ({
        ...prev,
        nutrition: {
          ...prev.nutrition,
          foods: prev.nutrition.foods.map((f) =>
            f.id === foodId ? { ...f, ...patch } : f
          ),
        },
      }));
    },
    []
  );

  const deletePlanFoodItem = useCallback((foodId: string) => {
    setState((prev) => ({
      ...prev,
      nutrition: {
        ...prev.nutrition,
        foods: prev.nutrition.foods.filter((f) => f.id !== foodId),
      },
    }));
  }, []);

  const resetNutritionPlan = useCallback(() => {
    setState((prev) => ({
      ...prev,
      nutrition: cloneNutritionPlan(),
    }));
  }, []);

  // ─── Merged Flutter Nutrition Tracker Operations (SQLite) ──────────────────

  const findTrackedFoodByBarcode = useCallback(
    (barcode: string) => FoodRepository.findByBarcode(barcode),
    []
  );

  const searchTrackedFoods = useCallback(
    (query: string, limit?: number) => FoodRepository.search(query, limit),
    []
  );

  const upsertTrackedFood = useCallback(
    async (input: TrackedFoodInput): Promise<TrackedFoodItem> => {
      const saved = await FoodRepository.upsert(input);
      const all = await FoodRepository.getAllAlphabetical();
      setTrackedFoods(all);
      setLastLocalChangeAt(new Date().toISOString());
      return saved;
    },
    []
  );

  const deleteTrackedFood = useCallback(async (id: number): Promise<void> => {
    await FoodRepository.delete(id);
    setTrackedFoods((prev) => prev.filter((f) => f.id !== id));
    setLastLocalChangeAt(new Date().toISOString());
  }, []);

  const logFoodFromItem = useCallback(
    async (params: {
      food: TrackedFoodItem;
      quantity: number;
      mealType: MealType;
      logDateISO?: string;
    }): Promise<FoodLogEntry> => {
      const draft = createLogEntryFromFood({
        food: params.food,
        quantity: params.quantity,
        mealType: params.mealType,
        logDateISO: params.logDateISO ?? activeLogDate,
      });
      const inserted = await LogRepository.add(draft);
      setAllLogEntries((prev) => [inserted, ...prev]);
      setLastLocalChangeAt(new Date().toISOString());
      return inserted;
    },
    [activeLogDate]
  );

  const addCustomLogEntry = useCallback(
    async (entry: FoodLogEntryInput): Promise<FoodLogEntry> => {
      const inserted = await LogRepository.add(entry);
      setAllLogEntries((prev) => [inserted, ...prev]);
      setLastLocalChangeAt(new Date().toISOString());
      return inserted;
    },
    []
  );

  const updateLogEntryQuantity = useCallback(
    async (entryId: number, newQuantity: number): Promise<void> => {
      const target = allLogEntries.find((e) => e.id === entryId);
      if (!target) return;
      const rescaled = rescaleLogEntry(target, newQuantity);
      await LogRepository.update(rescaled);
      setAllLogEntries((prev) =>
        prev.map((item) => (item.id === entryId ? rescaled : item))
      );
      setLastLocalChangeAt(new Date().toISOString());
    },
    [allLogEntries]
  );

  const deleteLogEntry = useCallback(async (entryId: number): Promise<void> => {
    await LogRepository.delete(entryId);
    setAllLogEntries((prev) => prev.filter((e) => e.id !== entryId));
    setLastLocalChangeAt(new Date().toISOString());
  }, []);

  const updateDailyMacroGoal = useCallback(
    async (patch: {
      calorieGoal: number;
      proteinGoalGrams: number;
      carbsGoalGrams: number;
      fatGoalGrams: number;
    }): Promise<DailyMacroGoal> => {
      const updated = await GoalRepository.updateGoal(patch);
      setDailyMacroGoal(updated);
      setLastLocalChangeAt(new Date().toISOString());
      return updated;
    },
    []
  );

  // ─── Backup, Restore & Reset Operations ────────────────────────────────────

  const exportWorkspaceBackup = useCallback(async (): Promise<BackupActionResult> => {
    try {
      const { filename } = await exportWorkspaceBackupFile(state, {
        foods: trackedFoods,
        logEntries: allLogEntries,
        dailyGoal: dailyMacroGoal,
      });
      return { ok: true, message: `Exported ${filename}` };
    } catch (err) {
      return {
        ok: false,
        message: err instanceof Error ? err.message : 'Backup export failed.',
      };
    }
  }, [state, trackedFoods, allLogEntries, dailyMacroGoal]);

  const importWorkspaceBackup = useCallback(async (): Promise<BackupActionResult> => {
    try {
      const parsed = await importWorkspaceBackupFile();
      if (!parsed) {
        return { ok: false, cancelled: true, message: 'Import cancelled.' };
      }

      const nextState = migrateAndRollState(parsed.workspaceState);
      await WorkspaceRepository.saveAppState(nextState);
      setState(nextState);
      setTheme(nextState.theme);

      if (parsed.mobileTracker) {
        await FoodRepository.replaceAll(parsed.mobileTracker.foods);
        await LogRepository.replaceAll(parsed.mobileTracker.logEntries);
        await GoalRepository.updateGoal(parsed.mobileTracker.dailyGoal);
        await reloadTrackerFromSQLite();
      }

      return {
        ok: true,
        message:
          parsed.sourceFormat === 'zpro-desktop'
            ? 'Imported ZPro Desktop backup cleanly!'
            : 'Restored full ZPro Mobile backup!',
      };
    } catch (err) {
      return {
        ok: false,
        message: err instanceof Error ? err.message : 'Backup import failed.',
      };
    }
  }, [reloadTrackerFromSQLite, setTheme]);

  const exportNutritionPlan = useCallback(async (): Promise<BackupActionResult> => {
    try {
      const { filename } = await exportNutritionPlanFile(state.nutrition);
      return { ok: true, message: `Exported ${filename}` };
    } catch (err) {
      return {
        ok: false,
        message: err instanceof Error ? err.message : 'Nutrition export failed.',
      };
    }
  }, [state.nutrition]);

  const importNutritionPlan = useCallback(async (): Promise<BackupActionResult> => {
    try {
      const plan = await importNutritionPlanFile();
      if (!plan) {
        return { ok: false, cancelled: true, message: 'Import cancelled.' };
      }
      setState((prev) => ({ ...prev, nutrition: plan }));
      return { ok: true, message: `Imported "${plan.name}" (${plan.days.length} days).` };
    } catch (err) {
      return {
        ok: false,
        message: err instanceof Error ? err.message : 'Nutrition import failed.',
      };
    }
  }, []);

  const resetWorkspaceToDemo = useCallback(async (): Promise<void> => {
    await clearAllDatabaseTables();
    const fresh = createInitialState();
    await WorkspaceRepository.saveAppState(fresh);
    await FoodRepository.seedIfEmpty(createInitialTrackedFoods());
    const goal = await GoalRepository.ensureSeeded();
    const [foods, logs] = await Promise.all([
      FoodRepository.getAllAlphabetical(),
      LogRepository.getAllEntries(),
    ]);
    setState(fresh);
    setTrackedFoods(foods);
    setAllLogEntries(logs);
    setDailyMacroGoal(goal);
    setActiveLogDate(getTodayISO());
    setSaveStatus('saved');
  }, []);

  const navSliceValue = useMemo(
    () => ({
      activeTab: state.activeTab,
      selectedFocusDate: state.selectedFocusDate,
      isLoaded,
      setActiveTab,
      setSelectedFocusDate,
    }),
    [state.activeTab, state.selectedFocusDate, isLoaded, setActiveTab, setSelectedFocusDate]
  );

  const habitsSliceValue = useMemo(
    () => ({
      habits: state.habits,
      addHabit,
      updateHabit,
      deleteHabit,
      reorderHabits,
      toggleHabitCompletion,
    }),
    [state.habits, addHabit, updateHabit, deleteHabit, reorderHabits, toggleHabitCompletion]
  );

  const plannerSliceValue = useMemo(
    () => ({
      tables: state.tables,
      eventTagChoices: state.eventTagChoices,
      addTable,
      updateTable,
      moveTable,
      deleteTable,
      clearTableContent,
      resetClassicScheduleTable,
      addColumn,
      updateColumn,
      reorderColumns,
      deleteColumn,
      addRow,
      updateRowDate,
      updateRowDayLabel,
      reorderRows,
      deleteRow,
      addTask,
      updateTaskText,
      updateTaskStatus,
      deleteTask,
      addEventTagChoice,
      deleteEventTagChoice,
      toggleCellEventChoice,
      updateCellEventStatus,
      deleteCellEventEntry,
    }),
    [
      state.tables,
      state.eventTagChoices,
      addTable,
      updateTable,
      moveTable,
      deleteTable,
      clearTableContent,
      resetClassicScheduleTable,
      addColumn,
      updateColumn,
      reorderColumns,
      deleteColumn,
      addRow,
      updateRowDate,
      updateRowDayLabel,
      reorderRows,
      deleteRow,
      addTask,
      updateTaskText,
      updateTaskStatus,
      deleteTask,
      addEventTagChoice,
      deleteEventTagChoice,
      toggleCellEventChoice,
      updateCellEventStatus,
      deleteCellEventEntry,
    ]
  );

  const value = useMemo<AppDataContextValue>(
    () => ({
      state,
      isLoaded,
      saveStatus: 'saved',
      activeLogDate,
      setActiveLogDate,
      setActiveTab,
      setSelectedFocusDate,
      replaceAppState,
      lastLocalChangeAt,
      getMobileTrackerSnapshot,
      applyRemoteSyncBundle,
      addTable,
      updateTable,
      moveTable,
      deleteTable,
      clearTableContent,
      resetClassicScheduleTable,
      addColumn,
      updateColumn,
      reorderColumns,
      deleteColumn,
      addRow,
      updateRowDate,
      updateRowDayLabel,
      reorderRows,
      deleteRow,
      addTask,
      updateTaskText,
      updateTaskStatus,
      deleteTask,
      addEventTagChoice,
      deleteEventTagChoice,
      toggleCellEventChoice,
      updateCellEventStatus,
      deleteCellEventEntry,
      addHabit,
      updateHabit,
      deleteHabit,
      reorderHabits,
      toggleHabitCompletion,
      setActiveNutritionDay,
      setNutritionStartDate,
      updateNutritionDayTitle,
      swapNutritionDays,
      moveNutritionDay,
      copyNutritionDay,
      updateNutritionPlanMeta,
      toggleMealEntryCompleted,
      setDayAllMealsCompleted,
      updateMealEntryQuantity,
      updateMealEntryNotes,
      addMealEntry,
      deleteMealEntry,
      toggleShoppingItemPurchased,
      updateShoppingItem,
      addShoppingItem,
      deleteShoppingItem,
      addPlanFoodItem,
      updatePlanFoodItem,
      deletePlanFoodItem,
      resetNutritionPlan,
      trackedFoods,
      logEntriesForActiveDate,
      allLogEntries,
      historyDayGroups,
      activeDateTotals,
      dailyMacroGoal,
      findTrackedFoodByBarcode,
      searchTrackedFoods,
      upsertTrackedFood,
      deleteTrackedFood,
      logFoodFromItem,
      addCustomLogEntry,
      updateLogEntryQuantity,
      deleteLogEntry,
      updateDailyMacroGoal,
      exportWorkspaceBackup,
      importWorkspaceBackup,
      exportNutritionPlan,
      importNutritionPlan,
      resetWorkspaceToDemo,
    }),
    [
      state,
      isLoaded,
      activeLogDate,
      setActiveTab,
      setSelectedFocusDate,
      replaceAppState,
      lastLocalChangeAt,
      getMobileTrackerSnapshot,
      applyRemoteSyncBundle,
      addTable,
      updateTable,
      moveTable,
      deleteTable,
      clearTableContent,
      resetClassicScheduleTable,
      addColumn,
      updateColumn,
      reorderColumns,
      deleteColumn,
      addRow,
      updateRowDate,
      updateRowDayLabel,
      reorderRows,
      deleteRow,
      addTask,
      updateTaskText,
      updateTaskStatus,
      deleteTask,
      addEventTagChoice,
      deleteEventTagChoice,
      toggleCellEventChoice,
      updateCellEventStatus,
      deleteCellEventEntry,
      addHabit,
      updateHabit,
      deleteHabit,
      reorderHabits,
      toggleHabitCompletion,
      setActiveNutritionDay,
      setNutritionStartDate,
      updateNutritionDayTitle,
      swapNutritionDays,
      moveNutritionDay,
      copyNutritionDay,
      updateNutritionPlanMeta,
      toggleMealEntryCompleted,
      setDayAllMealsCompleted,
      updateMealEntryQuantity,
      updateMealEntryNotes,
      addMealEntry,
      deleteMealEntry,
      toggleShoppingItemPurchased,
      updateShoppingItem,
      addShoppingItem,
      deleteShoppingItem,
      addPlanFoodItem,
      updatePlanFoodItem,
      deletePlanFoodItem,
      resetNutritionPlan,
      trackedFoods,
      logEntriesForActiveDate,
      allLogEntries,
      historyDayGroups,
      activeDateTotals,
      dailyMacroGoal,
      findTrackedFoodByBarcode,
      searchTrackedFoods,
      upsertTrackedFood,
      deleteTrackedFood,
      logFoodFromItem,
      addCustomLogEntry,
      updateLogEntryQuantity,
      deleteLogEntry,
      updateDailyMacroGoal,
      exportWorkspaceBackup,
      importWorkspaceBackup,
      exportNutritionPlan,
      importNutritionPlan,
      resetWorkspaceToDemo,
    ]
  );

  return (
    <AppDataContext.Provider value={value}>
      <SaveStatusContext.Provider value={saveStatus}>
        <LocalChangeContext.Provider value={lastLocalChangeAt}>
          <NavSliceContext.Provider value={navSliceValue}>
            <HabitsSliceContext.Provider value={habitsSliceValue}>
              <PlannerSliceContext.Provider value={plannerSliceValue}>
                {children}
              </PlannerSliceContext.Provider>
            </HabitsSliceContext.Provider>
          </NavSliceContext.Provider>
        </LocalChangeContext.Provider>
      </SaveStatusContext.Provider>
    </AppDataContext.Provider>
  );
};

export function useSaveStatus(): 'saved' | 'saving' | 'error' {
  return useContext(SaveStatusContext);
}

export function useLastLocalChangeAt(): string {
  return useContext(LocalChangeContext);
}

export function useNavState() {
  const ctx = useContext(NavSliceContext);
  if (!ctx) throw new Error('useNavState must be used inside AppDataProvider');
  return ctx;
}

export function useHabitsData() {
  const ctx = useContext(HabitsSliceContext);
  if (!ctx) throw new Error('useHabitsData must be used inside AppDataProvider');
  return ctx;
}

export function usePlannerData() {
  const ctx = useContext(PlannerSliceContext);
  if (!ctx) throw new Error('usePlannerData must be used inside AppDataProvider');
  return ctx;
}

export function useAppData(): AppDataContextValue {
  const ctx = useContext(AppDataContext);
  if (!ctx) {
    throw new Error('useAppData must be used inside AppDataProvider');
  }
  return ctx;
}
