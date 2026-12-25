import * as SQLite from 'expo-sqlite';

export const DATABASE_NAME = 'zpro_mobile.db';
export const SCHEMA_VERSION = 1;

let dbInstancePromise: Promise<SQLite.SQLiteDatabase> | null = null;

/**
 * Returns the singleton Expo SQLite database (WAL mode enabled) with all ZPro
 * workspace + Nutrition Tracker relational tables initialized.
 */
export async function getDatabase(): Promise<SQLite.SQLiteDatabase> {
  if (!dbInstancePromise) {
    dbInstancePromise = (async () => {
      const db = await SQLite.openDatabaseAsync(DATABASE_NAME);
      await initializeSchema(db);
      return db;
    })();
  }
  return dbInstancePromise;
}

async function initializeSchema(db: SQLite.SQLiteDatabase): Promise<void> {
  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS app_kv (
      key TEXT PRIMARY KEY NOT NULL,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS tracked_foods (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      barcode TEXT COLLATE NOCASE,
      name TEXT NOT NULL COLLATE NOCASE,
      brand TEXT COLLATE NOCASE,
      serving_size REAL NOT NULL DEFAULT 100,
      serving_unit TEXT NOT NULL DEFAULT 'جم',
      serving_description TEXT,
      calories REAL NOT NULL,
      protein_grams REAL NOT NULL,
      carbs_grams REAL NOT NULL,
      fat_grams REAL NOT NULL,
      micronutrients_json TEXT,
      is_user_created INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_tracked_foods_barcode
      ON tracked_foods (barcode COLLATE NOCASE);
    CREATE INDEX IF NOT EXISTS idx_tracked_foods_name
      ON tracked_foods (name COLLATE NOCASE);
    CREATE INDEX IF NOT EXISTS idx_tracked_foods_created_at
      ON tracked_foods (created_at DESC);

    CREATE TABLE IF NOT EXISTS food_log_entries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      food_id INTEGER,
      log_date TEXT NOT NULL,
      logged_at TEXT NOT NULL,
      meal_type TEXT NOT NULL,
      name TEXT NOT NULL,
      quantity REAL NOT NULL,
      serving_unit TEXT NOT NULL,
      serving_size REAL NOT NULL DEFAULT 100,
      calories REAL NOT NULL,
      protein_grams REAL NOT NULL,
      carbs_grams REAL NOT NULL,
      fat_grams REAL NOT NULL,
      micronutrients_json TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_food_log_date_time
      ON food_log_entries (log_date DESC, logged_at DESC);

    CREATE TABLE IF NOT EXISTS daily_macro_goal (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      calorie_goal REAL NOT NULL,
      protein_goal_grams REAL NOT NULL,
      carbs_goal_grams REAL NOT NULL,
      fat_goal_grams REAL NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);
}

export async function clearAllDatabaseTables(): Promise<void> {
  const db = await getDatabase();
  await db.execAsync(`
    DELETE FROM app_kv;
    DELETE FROM tracked_foods;
    DELETE FROM food_log_entries;
    DELETE FROM daily_macro_goal;
  `);
}
