import { cloneNutritionPlan } from './defaultNutritionPlan';
import type {
  AppState,
  DailyMacroGoal,
  EventTagChoice,
  Habit,
  PlannerTable,
  PlannerTask,
  SessionSlot,
  TrackedFoodInput,
} from '../types/models';
import { addDaysISO, getTodayISO, parseISODate } from '../utils/dateUtils';

export const DEFAULT_EVENT_TAG_CHOICES: EventTagChoice[] = [
  { id: 'tag-quiz', label: 'Quiz', color: 'coral', builtIn: true },
  { id: 'tag-assignment', label: 'Assignment', color: 'sky', builtIn: true },
  { id: 'tag-project', label: 'Project', color: 'violet', builtIn: true },
];

function makeTask(id: string, text: string, status: PlannerTask['status']): PlannerTask {
  return {
    id,
    text,
    status,
    createdAt: new Date().toISOString(),
  };
}

function generateDeterministicLogs(
  seedOffset: number,
  consistency: number,
  preferredSession: SessionSlot,
  todayISO: string
): Habit['logs'] {
  const logs: Habit['logs'] = {};
  const sessions: SessionSlot[] = ['morning', 'afternoon', 'evening', 'night'];

  for (let i = 180; i >= 0; i--) {
    const iso = addDaysISO(todayISO, -i);
    const hash = Math.sin((i + 1) * 12.9898 + seedOffset * 78.233) * 43758.5453;
    const rand = hash - Math.floor(hash);

    const shouldComplete =
      i === 0
        ? seedOffset % 2 === 0
        : i <= 4
          ? rand < Math.min(0.92, consistency + 0.15)
          : rand < consistency;

    if (shouldComplete) {
      const slot = rand < 0.65 ? preferredSession : sessions[(i + seedOffset) % sessions.length];
      logs[iso] = {
        completed: true,
        session: slot,
        completedAt: `${iso}T09:00:00.000Z`,
      };
    }
  }

  return logs;
}

export function createInitialState(): AppState {
  const todayISO = getTodayISO();
  const todayDt = parseISODate(todayISO) ?? new Date();
  const baseYear = todayDt.getFullYear();
  const baseMonth = todayDt.getMonth() + 1;

  // TYPE 2: Weekly Overview / Master Backlog (1-Row Summary at the top)
  const weeklyOverviewTable: PlannerTable = {
    id: 'table-weekly-overview',
    type: 'weekly_overview',
    title: 'Weekly Overview — Master Backlog',
    subtitle: 'Everything to finish across the entire week in one glance',
    baseYear,
    baseMonth,
    showDayColumn: false,
    columns: [
      { id: 'wo-co', name: 'CO', color: 'coral' },
      { id: 'wo-se', name: 'Software Eng', color: 'coral' },
      { id: 'wo-web', name: 'Web', color: 'coral' },
      { id: 'wo-ode', name: 'ODE', color: 'coral' },
      { id: 'wo-prob', name: 'Probability', color: 'coral' },
      { id: 'wo-jp', name: 'Japanese', color: 'coral' },
    ],
    rows: [
      {
        id: 'wo-row-1',
        date: '',
        cells: {
          'wo-co': [makeTask('wo-t1', 'lec 7,8,9,10,11 + videos + 5 sheets', 'in_progress')],
          'wo-se': [makeTask('wo-t2', 'SRS Part 2 + UML diagrams', 'not_started')],
          'wo-web': [makeTask('wo-t3', 'Rest of java script', 'in_progress')],
          'wo-ode': [makeTask('wo-t4', 'Laplace + 2nd order practice sheets', 'not_started')],
          'wo-prob': [makeTask('wo-t5', 'Random variables + Distribution sheet', 'not_started')],
          'wo-jp': [makeTask('wo-t6', 'Genki Ch.6 + 40 Kanji cards', 'finished')],
        },
      },
    ],
  };

  // TYPE 4: Classic 7-Day Schedule Table (with Reset Button)
  const classicStart = addDaysISO(todayISO, -2);
  const classicDates = Array.from({ length: 7 }, (_, idx) => addDaysISO(classicStart, idx));

  const classicScheduleTable: PlannerTable = {
    id: 'table-classic-7day',
    type: 'classic_schedule',
    title: 'Classic 7-Day Study Schedule',
    subtitle: 'Daily breakdown synced live with Today’s Plan',
    baseYear,
    baseMonth,
    showDayColumn: true,
    columns: [
      { id: 'cs-co', name: 'CO', color: 'coral' },
      { id: 'cs-se', name: 'Software Eng', color: 'coral' },
      { id: 'cs-web', name: 'Web', color: 'coral' },
      { id: 'cs-ode', name: 'ODE', color: 'coral' },
      { id: 'cs-prob', name: 'Probability', color: 'coral' },
      { id: 'cs-jp', name: 'Japanese', color: 'coral' },
    ],
    rows: [
      {
        id: 'cs-r1',
        date: classicDates[0],
        cells: {
          'cs-co': [makeTask('cs-t1', 'lec 5 + notes', 'finished')],
          'cs-se': [makeTask('cs-t2', 'UML diagrams', 'finished')],
          'cs-web': [makeTask('cs-t3', 'React hooks lab', 'finished')],
          'cs-ode': [makeTask('cs-t4', 'Sheet 3 Q1–Q4', 'finished')],
          'cs-prob': [],
          'cs-jp': [makeTask('cs-t5', 'Kanji set 4', 'finished')],
        },
      },
      {
        id: 'cs-r2',
        date: classicDates[1],
        cells: {
          'cs-co': [makeTask('cs-t6', 'lec 6 pipeline', 'finished')],
          'cs-se': [makeTask('cs-t7', 'SRS draft Part 1', 'finished')],
          'cs-web': [makeTask('cs-t8', 'REST API routes', 'finished')],
          'cs-ode': [makeTask('cs-t9', 'Laplace intro', 'finished')],
          'cs-prob': [makeTask('cs-t10', 'Bayes exercises', 'finished')],
          'cs-jp': [makeTask('cs-t11', 'Listening drill', 'finished')],
        },
      },
      {
        // TODAY's row
        id: 'cs-r3',
        date: classicDates[2],
        cells: {
          'cs-co': [
            makeTask('cs-t12', 'lec 7 + video', 'in_progress'),
            makeTask('cs-t13', 'Cache summary', 'not_started'),
          ],
          'cs-se': [makeTask('cs-t14', 'Part 2 + 3', 'in_progress')],
          'cs-web': [makeTask('cs-t15', 'project auth UI', 'not_started')],
          'cs-ode': [makeTask('cs-t16', '2nd order quiz prep', 'finished')],
          'cs-prob': [makeTask('cs-t17', 'Random vars sheet', 'not_started')],
          'cs-jp': [makeTask('cs-t18', 'Genki Ch.6 vocab', 'finished')],
        },
      },
      {
        id: 'cs-r4',
        date: classicDates[3],
        cells: {
          'cs-co': [makeTask('cs-t19', 'MIPS lab 4', 'not_started')],
          'cs-se': [makeTask('cs-t20', 'Sequence diagram', 'not_started')],
          'cs-web': [makeTask('cs-t21', 'Tailwind polish', 'not_started')],
          'cs-ode': [makeTask('cs-t22', 'lec 8 + video', 'not_started')],
          'cs-prob': [makeTask('cs-t23', 'Distribution sheet', 'not_started')],
          'cs-jp': [makeTask('cs-t24', 'Grammar review', 'not_started')],
        },
      },
      {
        id: 'cs-r5',
        date: classicDates[4],
        cells: {
          'cs-co': [makeTask('cs-t25', 'Practice midterm', 'not_started')],
          'cs-se': [],
          'cs-web': [makeTask('cs-t26', 'project DB schema', 'not_started')],
          'cs-ode': [makeTask('cs-t27', 'Series solutions', 'not_started')],
          'cs-prob': [makeTask('cs-t28', 'Expectation & var', 'not_started')],
          'cs-jp': [makeTask('cs-t29', 'Shadowing 20m', 'not_started')],
        },
      },
      {
        id: 'cs-r6',
        date: classicDates[5],
        cells: {
          'cs-co': [makeTask('cs-t30', 'Weekly recap', 'not_started')],
          'cs-se': [makeTask('cs-t31', 'Team sync + PR', 'not_started')],
          'cs-web': [makeTask('cs-t32', 'Deploy milestone 1', 'not_started')],
          'cs-ode': [],
          'cs-prob': [makeTask('cs-t33', 'Mock quiz', 'not_started')],
          'cs-jp': [makeTask('cs-t34', 'Anki review', 'not_started')],
        },
      },
      {
        id: 'cs-r7',
        date: classicDates[6],
        cells: {
          'cs-co': [],
          'cs-se': [makeTask('cs-t35', 'Code review cleanup', 'not_started')],
          'cs-web': [],
          'cs-ode': [makeTask('cs-t36', 'Past paper 2024', 'not_started')],
          'cs-prob': [],
          'cs-jp': [makeTask('cs-t37', 'Kanji quiz self-test', 'not_started')],
        },
      },
    ],
  };

  // TYPE 3: Rolling 7-Day Deadlines & Events Calendar (Row 1 is always Today)
  const rollingDates = Array.from({ length: 7 }, (_, idx) => addDaysISO(todayISO, idx));

  const rollingDeadlinesTable: PlannerTable = {
    id: 'table-rolling-deadlines',
    type: 'rolling_deadlines',
    title: 'Rolling 7-Day Deadlines & Events',
    subtitle: 'Auto-rolls forward daily • Click any cell to pick Quiz, Assignment, Project or custom tags',
    baseYear,
    baseMonth,
    showDayColumn: true,
    columns: [
      { id: 'rd-co', name: 'CO', color: 'coral' },
      { id: 'rd-se', name: 'Software Eng', color: 'coral' },
      { id: 'rd-web', name: 'Web', color: 'coral' },
      { id: 'rd-ode', name: 'ODE', color: 'coral' },
      { id: 'rd-nat', name: 'Natural Res', color: 'coral' },
      { id: 'rd-course', name: 'Course', color: 'coral' },
    ],
    rows: rollingDates.map((iso, idx) => ({
      id: `rd-r-${iso}`,
      date: iso,
      cells: {
        'rd-co': [],
        'rd-se': [],
        'rd-web': [],
        'rd-ode': [],
        'rd-nat': [],
        'rd-course': [],
      },
      eventCells: {
        'rd-co':
          idx === 0
            ? [{ id: 'ev-1', choiceId: 'tag-quiz', status: 'in_progress' }]
            : idx === 4
              ? [{ id: 'ev-2', choiceId: 'tag-assignment', status: 'not_started' }]
              : [],
        'rd-se':
          idx === 2
            ? [{ id: 'ev-3', choiceId: 'tag-project', status: 'not_started' }]
            : [],
        'rd-web':
          idx === 0
            ? [{ id: 'ev-4', choiceId: 'tag-assignment', status: 'not_started' }]
            : idx === 5
              ? [{ id: 'ev-5', choiceId: 'tag-project', status: 'not_started' }]
              : [],
        'rd-ode':
          idx === 1
            ? [{ id: 'ev-6', choiceId: 'tag-quiz', status: 'not_started' }]
            : [],
        'rd-nat':
          idx === 3
            ? [{ id: 'ev-7', choiceId: 'tag-assignment', status: 'not_started' }]
            : [],
        'rd-course':
          idx === 6
            ? [{ id: 'ev-8', choiceId: 'tag-project', status: 'not_started' }]
            : [],
      },
    })),
  };

  // TYPE 1: Cycle / Step Planner (Days 1–6 — no calendar dates or weekdays)
  const cyclePlannerTable: PlannerTable = {
    id: 'table-cycle-steps',
    type: 'cycle',
    title: 'Cycle / Step Planner (Days 1–6)',
    subtitle: 'Sequential study sprint steps 1–6',
    baseYear,
    baseMonth,
    showDayColumn: false,
    columns: [
      { id: 'cy-co', name: 'CO', color: 'coral' },
      { id: 'cy-se', name: 'Software Eng', color: 'coral' },
      { id: 'cy-web', name: 'Web', color: 'coral' },
      { id: 'cy-ode', name: 'ODE', color: 'coral' },
      { id: 'cy-prob', name: 'Probability', color: 'coral' },
      { id: 'cy-jp', name: 'Japanese', color: 'coral' },
    ],
    rows: [
      {
        id: 'cy-r1',
        date: '1',
        cells: {
          'cy-co': [makeTask('cy-t1', 'lec 7 + video', 'finished')],
          'cy-se': [makeTask('cy-t2', 'Part 1 notes', 'finished')],
          'cy-web': [makeTask('cy-t3', 'DOM + Events', 'finished')],
          'cy-ode': [makeTask('cy-t4', 'Sheet 4 Q1–3', 'finished')],
          'cy-prob': [makeTask('cy-t5', 'Ch.3 reading', 'finished')],
          'cy-jp': [makeTask('cy-t6', 'Vocab drill', 'finished')],
        },
      },
      {
        id: 'cy-r2',
        date: '2',
        cells: {
          'cy-co': [makeTask('cy-t7', 'lec 8 + video', 'in_progress')],
          'cy-se': [makeTask('cy-t8', 'Part 2 + 3', 'in_progress')],
          'cy-web': [makeTask('cy-t9', 'Async / Promises', 'not_started')],
          'cy-ode': [makeTask('cy-t10', 'Sheet 4 Q4–6', 'not_started')],
          'cy-prob': [],
          'cy-jp': [makeTask('cy-t11', 'Grammar notes', 'not_started')],
        },
      },
      {
        id: 'cy-r3',
        date: '3',
        cells: {
          'cy-co': [makeTask('cy-t12', 'lec 9 + sheet', 'not_started')],
          'cy-se': [],
          'cy-web': [makeTask('cy-t13', 'Fetch API mini app', 'not_started')],
          'cy-ode': [makeTask('cy-t14', 'Laplace table', 'not_started')],
          'cy-prob': [makeTask('cy-t15', 'PDF / CDF practice', 'not_started')],
          'cy-jp': [],
        },
      },
      {
        id: 'cy-r4',
        date: '4',
        cells: {
          'cy-co': [makeTask('cy-t16', 'lec 10 + video', 'not_started')],
          'cy-se': [makeTask('cy-t17', 'Testing lecture', 'not_started')],
          'cy-web': [makeTask('cy-t18', 'project milestone', 'not_started')],
          'cy-ode': [],
          'cy-prob': [makeTask('cy-t19', 'Sheet 5', 'not_started')],
          'cy-jp': [makeTask('cy-t20', 'Listening Ch.6', 'not_started')],
        },
      },
      {
        id: 'cy-r5',
        date: '5',
        cells: {
          'cy-co': [makeTask('cy-t21', 'lec 11 + review', 'not_started')],
          'cy-se': [makeTask('cy-t22', 'Architecture slides', 'not_started')],
          'cy-web': [],
          'cy-ode': [makeTask('cy-t23', 'Mock sheet', 'not_started')],
          'cy-prob': [],
          'cy-jp': [makeTask('cy-t24', 'Kanji review', 'not_started')],
        },
      },
      {
        id: 'cy-r6',
        date: '6',
        cells: {
          'cy-co': [makeTask('cy-t25', 'Full recap + past quiz', 'not_started')],
          'cy-se': [makeTask('cy-t26', 'Final polish', 'not_started')],
          'cy-web': [makeTask('cy-t27', 'Deploy build', 'not_started')],
          'cy-ode': [makeTask('cy-t28', 'Formula sheet', 'not_started')],
          'cy-prob': [makeTask('cy-t29', 'Mock exam', 'not_started')],
          'cy-jp': [makeTask('cy-t30', 'Weekly test', 'not_started')],
        },
      },
    ],
  };

  const habits: Habit[] = [
    {
      id: 'hab-deep-study',
      name: 'Deep Work Study Block (90m)',
      category: 'Study',
      color: 'teal',
      frequency: 'daily',
      weeklyTarget: 7,
      createdAt: addDaysISO(todayISO, -180),
      logs: generateDeterministicLogs(1, 0.82, 'morning', todayISO),
    },
    {
      id: 'hab-japanese',
      name: 'Japanese Anki & Kanji (25m)',
      category: 'Language',
      color: 'coral',
      frequency: 'daily',
      weeklyTarget: 7,
      createdAt: addDaysISO(todayISO, -180),
      logs: generateDeterministicLogs(2, 0.78, 'afternoon', todayISO),
    },
    {
      id: 'hab-coding',
      name: 'Build Side Project / LeetCode',
      category: 'Coding',
      color: 'sky',
      frequency: 'weekly',
      weeklyTarget: 5,
      createdAt: addDaysISO(todayISO, -180),
      logs: generateDeterministicLogs(3, 0.7, 'evening', todayISO),
    },
    {
      id: 'hab-workout',
      name: 'Strength & Mobility Training',
      category: 'Fitness',
      color: 'amber',
      frequency: 'weekly',
      weeklyTarget: 4,
      createdAt: addDaysISO(todayISO, -180),
      logs: generateDeterministicLogs(4, 0.62, 'evening', todayISO),
    },
    {
      id: 'hab-reading',
      name: 'Read 20 Pages Before Sleep',
      category: 'Mindfulness',
      color: 'violet',
      frequency: 'daily',
      weeklyTarget: 7,
      createdAt: addDaysISO(todayISO, -180),
      logs: generateDeterministicLogs(5, 0.74, 'night', todayISO),
    },
  ];

  return {
    version: 3,
    theme: 'dark',
    activeTab: 'nutrition',
    selectedFocusDate: todayISO,
    eventTagChoices: DEFAULT_EVENT_TAG_CHOICES,
    tables: [
      weeklyOverviewTable,
      classicScheduleTable,
      rollingDeadlinesTable,
      cyclePlannerTable,
    ],
    habits,
    nutrition: cloneNutritionPlan(),
  };
}


// ─── Mobile Nutrition Tracker Defaults (Synced with 15-Day Plan) ─────────────

export const DEFAULT_DAILY_MACRO_GOAL: Omit<DailyMacroGoal, 'updatedAt'> = {
  id: 1,
  calorieGoal: 3500,
  proteinGoalGrams: 165,
  carbsGoalGrams: 440,
  fatGoalGrams: 115,
};

/**
 * Seeds the offline SQLite `tracked_foods` library on first launch using the
 * built-in 15-day Arabic nutrition plan items (strictly in جم / مل per 100 units),
 * so users can immediately log or search familiar Egyptian staples offline.
 */
export function createInitialTrackedFoods(): TrackedFoodInput[] {
  const plan = cloneNutritionPlan();
  return plan.foods.map((food) => {
    const unit = food.unit === 'مل' ? 'مل' : 'جم';
    const servingSize = 100;
    return {
      barcode: null,
      name: food.name,
      brand: null,
      servingSize,
      servingUnit: unit,
      servingDescription: `${servingSize} ${unit}`,
      calories: Math.round(food.caloriesPerUnit * servingSize * 10) / 10,
      proteinGrams: Math.round(food.proteinPerUnit * servingSize * 10) / 10,
      carbsGrams: Math.round(food.carbsPerUnit * servingSize * 10) / 10,
      fatGrams: Math.round(food.fatPerUnit * servingSize * 10) / 10,
      micronutrients: null,
      isUserCreated: false,
    };
  });
}
