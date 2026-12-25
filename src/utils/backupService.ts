import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import type {
  AppState,
  DailyMacroGoal,
  FoodLogEntry,
  MobileTrackerSnapshot,
  NutritionPlan,
  TrackedFoodItem,
  ZProMobileBackupEnvelope,
} from '../types/models';
import { getTodayISO } from './dateUtils';
import { validateAndNormalizeNutritionPlan } from './nutritionUtils';

export interface ParsedBackupResult {
  workspaceState: Partial<AppState>;
  mobileTracker?: MobileTrackerSnapshot;
  sourceFormat: 'zpro-mobile' | 'zpro-desktop';
}

export function buildBackupEnvelope(
  state: AppState,
  mobileTracker: MobileTrackerSnapshot
): ZProMobileBackupEnvelope {
  return {
    ...state,
    exportedAt: new Date().toISOString(),
    exportedBy: 'zpro-mobile',
    mobileTracker,
  };
}

function sanitizeTrackedFoods(raw: unknown): TrackedFoodItem[] {
  if (!Array.isArray(raw)) return [];
  const out: TrackedFoodItem[] = [];
  raw.forEach((item, idx) => {
    if (!item || typeof item !== 'object') return;
    const obj = item as Partial<TrackedFoodItem>;
    if (typeof obj.name !== 'string' || !obj.name.trim()) return;
    out.push({
      id: typeof obj.id === 'number' && Number.isFinite(obj.id) ? obj.id : idx + 1,
      barcode: typeof obj.barcode === 'string' && obj.barcode.trim() ? obj.barcode.trim() : null,
      name: obj.name.trim(),
      brand: typeof obj.brand === 'string' && obj.brand.trim() ? obj.brand.trim() : null,
      servingSize: Number(obj.servingSize) > 0 ? Number(obj.servingSize) : 100,
      servingUnit: typeof obj.servingUnit === 'string' && obj.servingUnit.trim() ? obj.servingUnit.trim() : 'جم',
      servingDescription: typeof obj.servingDescription === 'string' ? obj.servingDescription : null,
      calories: Math.max(0, Number(obj.calories) || 0),
      proteinGrams: Math.max(0, Number(obj.proteinGrams) || 0),
      carbsGrams: Math.max(0, Number(obj.carbsGrams) || 0),
      fatGrams: Math.max(0, Number(obj.fatGrams) || 0),
      micronutrients: obj.micronutrients ?? null,
      isUserCreated: obj.isUserCreated !== false,
      createdAt: typeof obj.createdAt === 'string' ? obj.createdAt : new Date().toISOString(),
    });
  });
  return out;
}

function sanitizeLogEntries(raw: unknown): FoodLogEntry[] {
  if (!Array.isArray(raw)) return [];
  const out: FoodLogEntry[] = [];
  raw.forEach((item, idx) => {
    if (!item || typeof item !== 'object') return;
    const obj = item as Partial<FoodLogEntry>;
    if (typeof obj.name !== 'string' || typeof obj.logDate !== 'string') return;
    const mealType =
      obj.mealType === 'breakfast' ||
      obj.mealType === 'lunch' ||
      obj.mealType === 'dinner' ||
      obj.mealType === 'snack'
        ? obj.mealType
        : 'snack';
    out.push({
      id: typeof obj.id === 'number' && Number.isFinite(obj.id) ? obj.id : idx + 1,
      foodId: typeof obj.foodId === 'number' ? obj.foodId : null,
      logDate: obj.logDate,
      loggedAt: typeof obj.loggedAt === 'string' ? obj.loggedAt : `${obj.logDate}T12:00:00.000Z`,
      mealType,
      name: obj.name,
      quantity: Number(obj.quantity) > 0 ? Number(obj.quantity) : 1,
      servingUnit: typeof obj.servingUnit === 'string' && obj.servingUnit.trim() ? obj.servingUnit : 'جم',
      servingSize: Number(obj.servingSize) > 0 ? Number(obj.servingSize) : 100,
      calories: Math.max(0, Number(obj.calories) || 0),
      proteinGrams: Math.max(0, Number(obj.proteinGrams) || 0),
      carbsGrams: Math.max(0, Number(obj.carbsGrams) || 0),
      fatGrams: Math.max(0, Number(obj.fatGrams) || 0),
      micronutrients: obj.micronutrients ?? null,
    });
  });
  return out;
}

function sanitizeGoal(raw: unknown): DailyMacroGoal | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Partial<DailyMacroGoal>;
  if (typeof obj.calorieGoal !== 'number') return null;
  return {
    id: 1,
    calorieGoal: Math.max(500, Number(obj.calorieGoal) || 3500),
    proteinGoalGrams: Math.max(10, Number(obj.proteinGoalGrams) || 165),
    carbsGoalGrams: Math.max(10, Number(obj.carbsGoalGrams) || 440),
    fatGoalGrams: Math.max(10, Number(obj.fatGoalGrams) || 115),
    updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : new Date().toISOString(),
  };
}

/**
 * Parses either a ZPro Desktop `.json` backup or a ZPro Mobile full envelope backup.
 */
export function parseBackupPayload(rawJson: string): ParsedBackupResult {
  const parsed = JSON.parse(rawJson) as Record<string, unknown>;
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Invalid JSON backup file.');
  }

  const hasTables = Array.isArray(parsed.tables);
  const hasHabits = Array.isArray(parsed.habits);
  const hasNutrition = Boolean(parsed.nutrition && typeof parsed.nutrition === 'object');

  if (!hasTables && !hasHabits && !hasNutrition) {
    throw new Error('File does not contain valid ZPro workspace data.');
  }

  const rawTracker = parsed.mobileTracker as Record<string, unknown> | undefined;
  let mobileTracker: MobileTrackerSnapshot | undefined;

  if (rawTracker && typeof rawTracker === 'object') {
    const goal = sanitizeGoal(rawTracker.dailyGoal);
    mobileTracker = {
      foods: sanitizeTrackedFoods(rawTracker.foods),
      logEntries: sanitizeLogEntries(rawTracker.logEntries),
      dailyGoal: goal ?? {
        id: 1,
        calorieGoal: 3500,
        proteinGoalGrams: 165,
        carbsGoalGrams: 440,
        fatGoalGrams: 115,
        updatedAt: new Date().toISOString(),
      },
    };
  }

  return {
    workspaceState: parsed as Partial<AppState>,
    mobileTracker,
    sourceFormat: mobileTracker ? 'zpro-mobile' : 'zpro-desktop',
  };
}

async function writeAndShareJson(filename: string, payload: unknown): Promise<string> {
  const baseDir = FileSystem.cacheDirectory ?? FileSystem.documentDirectory;
  if (!baseDir) {
    throw new Error('Device storage directory is unavailable.');
  }
  const fileUri = `${baseDir}${filename}`;
  const content = JSON.stringify(payload, null, 2);
  await FileSystem.writeAsStringAsync(fileUri, content, {
    encoding: FileSystem.EncodingType.UTF8,
  });

  const canShare = await Sharing.isAvailableAsync();
  if (canShare) {
    await Sharing.shareAsync(fileUri, {
      mimeType: 'application/json',
      dialogTitle: filename,
      UTI: 'public.json',
    });
  }
  return fileUri;
}

async function pickAndReadJsonFile(): Promise<string | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: ['application/json', 'text/plain', '*/*'],
    copyToCacheDirectory: true,
    multiple: false,
  });

  if (result.canceled || !result.assets || result.assets.length === 0) {
    return null;
  }

  const asset = result.assets[0];
  return FileSystem.readAsStringAsync(asset.uri, {
    encoding: FileSystem.EncodingType.UTF8,
  });
}

export async function exportWorkspaceBackupFile(
  state: AppState,
  mobileTracker: MobileTrackerSnapshot
): Promise<{ fileUri: string; filename: string }> {
  const filename = `zpro-backup-${getTodayISO()}.json`;
  const envelope = buildBackupEnvelope(state, mobileTracker);
  const fileUri = await writeAndShareJson(filename, envelope);
  return { fileUri, filename };
}

export async function importWorkspaceBackupFile(): Promise<ParsedBackupResult | null> {
  const raw = await pickAndReadJsonFile();
  if (raw === null) return null;
  return parseBackupPayload(raw);
}

export async function exportNutritionPlanFile(
  plan: NutritionPlan
): Promise<{ fileUri: string; filename: string }> {
  const filename = `zpro-nutrition-plan-${getTodayISO()}.json`;
  const fileUri = await writeAndShareJson(filename, plan);
  return { fileUri, filename };
}

export async function importNutritionPlanFile(): Promise<NutritionPlan | null> {
  const raw = await pickAndReadJsonFile();
  if (raw === null) return null;
  const parsed = JSON.parse(raw) as unknown;
  const normalized = validateAndNormalizeNutritionPlan(parsed);
  if (!normalized) {
    throw new Error('Selected JSON file is not a valid ZPro Nutrition Plan.');
  }
  return normalized;
}
