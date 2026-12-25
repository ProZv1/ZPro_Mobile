import type {
  AppState,
  DailyMacroGoal,
  FoodLogEntry,
  FoodLogEntryInput,
  HistoryDayGroup,
  MealType,
  Micronutrients,
  TrackedFoodInput,
  TrackedFoodItem,
} from '../types/models';
import { groupLogEntriesByDay, isMicronutrientsEmpty } from '../types/models';
import { DEFAULT_DAILY_MACRO_GOAL } from '../data/seedData';
import { getDatabase } from './database';

const WORKSPACE_STATE_KEY = 'zpro_workspace_state_v3';

// ─── Row Mapping Helpers ─────────────────────────────────────────────────────

interface TrackedFoodRow {
  id: number;
  barcode: string | null;
  name: string;
  brand: string | null;
  serving_size: number;
  serving_unit: string;
  serving_description: string | null;
  calories: number;
  protein_grams: number;
  carbs_grams: number;
  fat_grams: number;
  micronutrients_json: string | null;
  is_user_created: number;
  created_at: string;
}

interface FoodLogRow {
  id: number;
  food_id: number | null;
  log_date: string;
  logged_at: string;
  meal_type: string;
  name: string;
  quantity: number;
  serving_unit: string;
  serving_size: number;
  calories: number;
  protein_grams: number;
  carbs_grams: number;
  fat_grams: number;
  micronutrients_json: string | null;
}

interface DailyMacroGoalRow {
  id: number;
  calorie_goal: number;
  protein_goal_grams: number;
  carbs_goal_grams: number;
  fat_goal_grams: number;
  updated_at: string;
}

function parseMicros(raw: string | null): Micronutrients | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Micronutrients;
    return isMicronutrientsEmpty(parsed) ? null : parsed;
  } catch {
    return null;
  }
}

function serializeMicros(micros?: Micronutrients | null): string | null {
  if (!micros || isMicronutrientsEmpty(micros)) return null;
  return JSON.stringify(micros);
}

function normalizeMealType(raw: string): MealType {
  if (raw === 'breakfast' || raw === 'lunch' || raw === 'dinner' || raw === 'snack') {
    return raw;
  }
  return 'snack';
}

function mapFoodRow(row: TrackedFoodRow): TrackedFoodItem {
  return {
    id: row.id,
    barcode: row.barcode,
    name: row.name,
    brand: row.brand,
    servingSize: row.serving_size,
    servingUnit: row.serving_unit,
    servingDescription: row.serving_description,
    calories: row.calories,
    proteinGrams: row.protein_grams,
    carbsGrams: row.carbs_grams,
    fatGrams: row.fat_grams,
    micronutrients: parseMicros(row.micronutrients_json),
    isUserCreated: row.is_user_created === 1,
    createdAt: row.created_at,
  };
}

function mapLogRow(row: FoodLogRow): FoodLogEntry {
  return {
    id: row.id,
    foodId: row.food_id,
    logDate: row.log_date,
    loggedAt: row.logged_at,
    mealType: normalizeMealType(row.meal_type),
    name: row.name,
    quantity: row.quantity,
    servingUnit: row.serving_unit,
    servingSize: row.serving_size,
    calories: row.calories,
    proteinGrams: row.protein_grams,
    carbsGrams: row.carbs_grams,
    fatGrams: row.fat_grams,
    micronutrients: parseMicros(row.micronutrients_json),
  };
}

function mapGoalRow(row: DailyMacroGoalRow): DailyMacroGoal {
  return {
    id: 1,
    calorieGoal: row.calorie_goal,
    proteinGoalGrams: row.protein_goal_grams,
    carbsGoalGrams: row.carbs_goal_grams,
    fatGoalGrams: row.fat_goal_grams,
    updatedAt: row.updated_at,
  };
}

// ─── Workspace Repository (Planner, Habits, 15-Day Nutrition Plan) ───────────

export const WorkspaceRepository = {
  async loadAppState(): Promise<Partial<AppState> | null> {
    const db = await getDatabase();
    const row = await db.getFirstAsync<{ value: string }>(
      'SELECT value FROM app_kv WHERE key = ?',
      [WORKSPACE_STATE_KEY]
    );
    if (!row?.value) return null;
    try {
      return JSON.parse(row.value) as Partial<AppState>;
    } catch {
      return null;
    }
  },

  async saveAppState(state: AppState): Promise<void> {
    const db = await getDatabase();
    const now = new Date().toISOString();
    await db.runAsync(
      `INSERT INTO app_kv (key, value, updated_at)
       VALUES (?, ?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
      [WORKSPACE_STATE_KEY, JSON.stringify(state), now]
    );
  },

  async getKV(key: string): Promise<string | null> {
    const db = await getDatabase();
    const row = await db.getFirstAsync<{ value: string }>(
      'SELECT value FROM app_kv WHERE key = ?',
      [key]
    );
    return row?.value ?? null;
  },

  async setKV(key: string, value: string): Promise<void> {
    const db = await getDatabase();
    const now = new Date().toISOString();
    await db.runAsync(
      `INSERT INTO app_kv (key, value, updated_at)
       VALUES (?, ?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
      [key, value, now]
    );
  },

  async clearWorkspace(): Promise<void> {
    const db = await getDatabase();
    await db.runAsync('DELETE FROM app_kv WHERE key = ?', [WORKSPACE_STATE_KEY]);
  },
};

// ─── Tracked Foods Repository (Offline Barcode + OCR + All Foods Library) ────

export const FoodRepository = {
  async findByBarcode(barcode: string): Promise<TrackedFoodItem | null> {
    const trimmed = barcode.trim();
    if (!trimmed) return null;
    const db = await getDatabase();
    const row = await db.getFirstAsync<TrackedFoodRow>(
      'SELECT * FROM tracked_foods WHERE barcode = ? COLLATE NOCASE LIMIT 1',
      [trimmed]
    );
    return row ? mapFoodRow(row) : null;
  },

  async getById(id: number): Promise<TrackedFoodItem | null> {
    const db = await getDatabase();
    const row = await db.getFirstAsync<TrackedFoodRow>(
      'SELECT * FROM tracked_foods WHERE id = ? LIMIT 1',
      [id]
    );
    return row ? mapFoodRow(row) : null;
  },

  async search(query: string, limit = 30): Promise<TrackedFoodItem[]> {
    const db = await getDatabase();
    const trimmed = query.trim();
    if (!trimmed) {
      const rows = await db.getAllAsync<TrackedFoodRow>(
        'SELECT * FROM tracked_foods ORDER BY created_at DESC, id DESC LIMIT ?',
        [limit]
      );
      return rows.map(mapFoodRow);
    }
    const like = `%${trimmed}%`;
    const rows = await db.getAllAsync<TrackedFoodRow>(
      `SELECT * FROM tracked_foods
       WHERE name LIKE ? COLLATE NOCASE
          OR brand LIKE ? COLLATE NOCASE
          OR barcode LIKE ? COLLATE NOCASE
       ORDER BY name COLLATE NOCASE ASC
       LIMIT ?`,
      [like, like, like, limit]
    );
    return rows.map(mapFoodRow);
  },

  async getRecent(limit = 20): Promise<TrackedFoodItem[]> {
    const db = await getDatabase();
    const rows = await db.getAllAsync<TrackedFoodRow>(
      'SELECT * FROM tracked_foods ORDER BY created_at DESC, id DESC LIMIT ?',
      [limit]
    );
    return rows.map(mapFoodRow);
  },

  async getAllAlphabetical(): Promise<TrackedFoodItem[]> {
    const db = await getDatabase();
    const rows = await db.getAllAsync<TrackedFoodRow>('SELECT * FROM tracked_foods');
    const items = rows.map(mapFoodRow);
    items.sort((a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase()));
    return items;
  },

  async count(): Promise<number> {
    const db = await getDatabase();
    const row = await db.getFirstAsync<{ cnt: number }>(
      'SELECT COUNT(*) as cnt FROM tracked_foods'
    );
    return row?.cnt ?? 0;
  },

  /**
   * Insert or update a food item. If a non-empty `barcode` already exists on
   * another row, updates that row in place instead of creating a duplicate
   * (exact parity with Flutter FoodRepository.upsert).
   */
  async upsert(input: TrackedFoodInput): Promise<TrackedFoodItem> {
    const db = await getDatabase();
    const cleanBarcode = input.barcode?.trim() ? input.barcode.trim() : null;
    const cleanBrand = input.brand?.trim() ? input.brand.trim() : null;
    const cleanDesc = input.servingDescription?.trim()
      ? input.servingDescription.trim()
      : null;
    const createdAt = input.createdAt ?? new Date().toISOString();
    const microsJson = serializeMicros(input.micronutrients);

    let targetId = input.id;
    if (cleanBarcode) {
      const existing = await this.findByBarcode(cleanBarcode);
      if (existing && existing.id !== targetId) {
        targetId = existing.id;
      }
    }

    if (targetId != null) {
      await db.runAsync(
        `UPDATE tracked_foods
         SET barcode = ?, name = ?, brand = ?, serving_size = ?, serving_unit = ?,
             serving_description = ?, calories = ?, protein_grams = ?, carbs_grams = ?,
             fat_grams = ?, micronutrients_json = ?, is_user_created = ?, created_at = ?
         WHERE id = ?`,
        [
          cleanBarcode,
          input.name.trim(),
          cleanBrand,
          input.servingSize,
          input.servingUnit.trim() || 'جم',
          cleanDesc,
          input.calories,
          input.proteinGrams,
          input.carbsGrams,
          input.fatGrams,
          microsJson,
          input.isUserCreated ? 1 : 0,
          createdAt,
          targetId,
        ]
      );
      const updated = await this.getById(targetId);
      if (updated) return updated;
    }

    const result = await db.runAsync(
      `INSERT INTO tracked_foods (
        barcode, name, brand, serving_size, serving_unit, serving_description,
        calories, protein_grams, carbs_grams, fat_grams, micronutrients_json,
        is_user_created, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        cleanBarcode,
        input.name.trim(),
        cleanBrand,
        input.servingSize,
        input.servingUnit.trim() || 'جم',
        cleanDesc,
        input.calories,
        input.proteinGrams,
        input.carbsGrams,
        input.fatGrams,
        microsJson,
        input.isUserCreated ? 1 : 0,
        createdAt,
      ]
    );

    const inserted = await this.getById(result.lastInsertRowId);
    if (!inserted) {
      throw new Error('Failed to read inserted TrackedFoodItem');
    }
    return inserted;
  },

  async delete(id: number): Promise<void> {
    const db = await getDatabase();
    await db.runAsync('DELETE FROM tracked_foods WHERE id = ?', [id]);
  },

  async seedIfEmpty(items: TrackedFoodInput[]): Promise<void> {
    const existingCount = await this.count();
    if (existingCount > 0 || items.length === 0) return;
    const db = await getDatabase();
    await db.withTransactionAsync(async () => {
      const now = new Date().toISOString();
      for (const item of items) {
        await db.runAsync(
          `INSERT INTO tracked_foods (
            barcode, name, brand, serving_size, serving_unit, serving_description,
            calories, protein_grams, carbs_grams, fat_grams, micronutrients_json,
            is_user_created, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            item.barcode?.trim() || null,
            item.name.trim(),
            item.brand?.trim() || null,
            item.servingSize,
            item.servingUnit,
            item.servingDescription?.trim() || null,
            item.calories,
            item.proteinGrams,
            item.carbsGrams,
            item.fatGrams,
            serializeMicros(item.micronutrients),
            item.isUserCreated ? 1 : 0,
            item.createdAt ?? now,
          ]
        );
      }
    });
  },

  async replaceAll(items: TrackedFoodItem[]): Promise<void> {
    const db = await getDatabase();
    await db.withTransactionAsync(async () => {
      await db.runAsync('DELETE FROM tracked_foods');
      for (const item of items) {
        await db.runAsync(
          `INSERT INTO tracked_foods (
            id, barcode, name, brand, serving_size, serving_unit, serving_description,
            calories, protein_grams, carbs_grams, fat_grams, micronutrients_json,
            is_user_created, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            item.id,
            item.barcode?.trim() || null,
            item.name,
            item.brand?.trim() || null,
            item.servingSize,
            item.servingUnit,
            item.servingDescription?.trim() || null,
            item.calories,
            item.proteinGrams,
            item.carbsGrams,
            item.fatGrams,
            serializeMicros(item.micronutrients),
            item.isUserCreated ? 1 : 0,
            item.createdAt,
          ]
        );
      }
    });
  },
};

// ─── Food Log Entries Repository (Daily Meals & Grouped History) ─────────────

export const LogRepository = {
  async add(entry: FoodLogEntryInput): Promise<FoodLogEntry> {
    const db = await getDatabase();
    const res = await db.runAsync(
      `INSERT INTO food_log_entries (
        food_id, log_date, logged_at, meal_type, name, quantity,
        serving_unit, serving_size, calories, protein_grams, carbs_grams,
        fat_grams, micronutrients_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        entry.foodId ?? null,
        entry.logDate,
        entry.loggedAt,
        entry.mealType,
        entry.name,
        entry.quantity,
        entry.servingUnit,
        entry.servingSize,
        entry.calories,
        entry.proteinGrams,
        entry.carbsGrams,
        entry.fatGrams,
        serializeMicros(entry.micronutrients),
      ]
    );
    const created = await this.getById(res.lastInsertRowId);
    if (!created) throw new Error('Failed to load inserted FoodLogEntry');
    return created;
  },

  async update(entry: FoodLogEntry): Promise<FoodLogEntry> {
    const db = await getDatabase();
    await db.runAsync(
      `UPDATE food_log_entries
       SET food_id = ?, log_date = ?, logged_at = ?, meal_type = ?, name = ?,
           quantity = ?, serving_unit = ?, serving_size = ?, calories = ?,
           protein_grams = ?, carbs_grams = ?, fat_grams = ?, micronutrients_json = ?
       WHERE id = ?`,
      [
        entry.foodId ?? null,
        entry.logDate,
        entry.loggedAt,
        entry.mealType,
        entry.name,
        entry.quantity,
        entry.servingUnit,
        entry.servingSize,
        entry.calories,
        entry.proteinGrams,
        entry.carbsGrams,
        entry.fatGrams,
        serializeMicros(entry.micronutrients),
        entry.id,
      ]
    );
    return entry;
  },

  async delete(id: number): Promise<void> {
    const db = await getDatabase();
    await db.runAsync('DELETE FROM food_log_entries WHERE id = ?', [id]);
  },

  async getById(id: number): Promise<FoodLogEntry | null> {
    const db = await getDatabase();
    const row = await db.getFirstAsync<FoodLogRow>(
      'SELECT * FROM food_log_entries WHERE id = ? LIMIT 1',
      [id]
    );
    return row ? mapLogRow(row) : null;
  },

  async getEntriesForDate(dateISO: string): Promise<FoodLogEntry[]> {
    const db = await getDatabase();
    const rows = await db.getAllAsync<FoodLogRow>(
      `SELECT * FROM food_log_entries
       WHERE log_date = ?
       ORDER BY logged_at DESC, id DESC`,
      [dateISO]
    );
    return rows.map(mapLogRow);
  },

  async getAllEntries(): Promise<FoodLogEntry[]> {
    const db = await getDatabase();
    const rows = await db.getAllAsync<FoodLogRow>(
      `SELECT * FROM food_log_entries
       ORDER BY log_date DESC, logged_at DESC, id DESC`
    );
    return rows.map(mapLogRow);
  },

  async getHistoryGroups(): Promise<HistoryDayGroup[]> {
    const all = await this.getAllEntries();
    return groupLogEntriesByDay(all);
  },

  async replaceAll(entries: FoodLogEntry[]): Promise<void> {
    const db = await getDatabase();
    await db.withTransactionAsync(async () => {
      await db.runAsync('DELETE FROM food_log_entries');
      for (const e of entries) {
        await db.runAsync(
          `INSERT INTO food_log_entries (
            id, food_id, log_date, logged_at, meal_type, name, quantity,
            serving_unit, serving_size, calories, protein_grams, carbs_grams,
            fat_grams, micronutrients_json
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            e.id,
            e.foodId ?? null,
            e.logDate,
            e.loggedAt,
            e.mealType,
            e.name,
            e.quantity,
            e.servingUnit,
            e.servingSize,
            e.calories,
            e.proteinGrams,
            e.carbsGrams,
            e.fatGrams,
            serializeMicros(e.micronutrients),
          ]
        );
      }
    });
  },
};

// ─── Daily Macro Goal Repository (Singleton id = 1) ──────────────────────────

export const GoalRepository = {
  async ensureSeeded(): Promise<DailyMacroGoal> {
    const db = await getDatabase();
    const existing = await db.getFirstAsync<DailyMacroGoalRow>(
      'SELECT * FROM daily_macro_goal WHERE id = 1 LIMIT 1'
    );
    if (existing) return mapGoalRow(existing);

    const now = new Date().toISOString();
    const goal: DailyMacroGoal = {
      ...DEFAULT_DAILY_MACRO_GOAL,
      updatedAt: now,
    };
    await db.runAsync(
      `INSERT INTO daily_macro_goal (
        id, calorie_goal, protein_goal_grams, carbs_goal_grams, fat_goal_grams, updated_at
      ) VALUES (1, ?, ?, ?, ?, ?)`,
      [
        goal.calorieGoal,
        goal.proteinGoalGrams,
        goal.carbsGoalGrams,
        goal.fatGoalGrams,
        goal.updatedAt,
      ]
    );
    return goal;
  },

  async updateGoal(patch: {
    calorieGoal: number;
    proteinGoalGrams: number;
    carbsGoalGrams: number;
    fatGoalGrams: number;
  }): Promise<DailyMacroGoal> {
    const db = await getDatabase();
    const now = new Date().toISOString();
    const safe: DailyMacroGoal = {
      id: 1,
      calorieGoal: Math.max(500, Number(patch.calorieGoal) || DEFAULT_DAILY_MACRO_GOAL.calorieGoal),
      proteinGoalGrams: Math.max(10, Number(patch.proteinGoalGrams) || DEFAULT_DAILY_MACRO_GOAL.proteinGoalGrams),
      carbsGoalGrams: Math.max(10, Number(patch.carbsGoalGrams) || DEFAULT_DAILY_MACRO_GOAL.carbsGoalGrams),
      fatGoalGrams: Math.max(10, Number(patch.fatGoalGrams) || DEFAULT_DAILY_MACRO_GOAL.fatGoalGrams),
      updatedAt: now,
    };
    await db.runAsync(
      `INSERT INTO daily_macro_goal (
        id, calorie_goal, protein_goal_grams, carbs_goal_grams, fat_goal_grams, updated_at
      ) VALUES (1, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        calorie_goal = excluded.calorie_goal,
        protein_goal_grams = excluded.protein_goal_grams,
        carbs_goal_grams = excluded.carbs_goal_grams,
        fat_goal_grams = excluded.fat_goal_grams,
        updated_at = excluded.updated_at`,
      [
        safe.calorieGoal,
        safe.proteinGoalGrams,
        safe.carbsGoalGrams,
        safe.fatGoalGrams,
        safe.updatedAt,
      ]
    );
    return safe;
  },
};
