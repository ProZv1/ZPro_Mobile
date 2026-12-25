import AsyncStorage from '@react-native-async-storage/async-storage';
import { NativeModules } from 'react-native';
import { getTodayISO, extractItemsForDate } from '../utils/dateUtils';
import type {
  AppState,
  DailyMacroGoal,
  DailyTotals,
  EventTagChoice,
  NavTab,
  SessionSlot,
} from '../types/models';

const AI_CONFIG_KEY = 'zpro_ai_config_v1';

export type AiProviderPreset = 'groq' | 'openai' | 'custom';

export interface AiConfig {
  provider: AiProviderPreset;
  baseUrl: string;
  model: string;
  apiKey: string;
  ttsEnabled: boolean;
}

export const DEFAULT_AI_CONFIG: AiConfig = {
  provider: 'groq',
  baseUrl: 'https://api.groq.com/openai/v1',
  model: 'llama-3.3-70b-versatile',
  apiKey: '',
  ttsEnabled: false,
};

export interface AiToolAction {
  type: 'add_task' | 'toggle_habit' | 'log_calories' | 'switch_tab' | 'daily_summary';
  payload: Record<string, unknown>;
}

export interface AiChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  createdAt: string;
  toolBadges?: string[];
  mode?: 'online' | 'offline_intent';
}

export async function loadAiConfig(): Promise<AiConfig> {
  try {
    const raw = await AsyncStorage.getItem(AI_CONFIG_KEY);
    if (!raw) return DEFAULT_AI_CONFIG;
    const parsed = JSON.parse(raw) as Partial<AiConfig>;
    return {
      provider: parsed.provider ?? 'groq',
      baseUrl: parsed.baseUrl?.trim() || DEFAULT_AI_CONFIG.baseUrl,
      model: parsed.model?.trim() || DEFAULT_AI_CONFIG.model,
      apiKey: typeof parsed.apiKey === 'string' ? parsed.apiKey : '',
      ttsEnabled: Boolean(parsed.ttsEnabled),
    };
  } catch {
    return DEFAULT_AI_CONFIG;
  }
}

export async function saveAiConfig(config: AiConfig): Promise<void> {
  await AsyncStorage.setItem(AI_CONFIG_KEY, JSON.stringify(config));
}

export function buildWorkspaceContextSummary(params: {
  state: AppState;
  activeDateTotals: DailyTotals;
  dailyMacroGoal: DailyMacroGoal;
  eventTagChoices: EventTagChoice[];
}): string {
  const { state, activeDateTotals, dailyMacroGoal, eventTagChoices } = params;
  const todayISO = getTodayISO();
  const focusItems = extractItemsForDate(state.tables, todayISO, eventTagChoices);
  const doneHabits = state.habits.filter((h) => h.logs[todayISO]?.completed).length;

  const tablesSummary = state.tables
    .map((t) => `${t.title} (${t.type}, ${t.columns.length} cols, ${t.rows.length} rows)`)
    .join('; ');
  const habitsSummary = state.habits
    .map((h) => `${h.name} [${h.logs[todayISO]?.completed ? 'done' : 'pending'}]`)
    .join('; ');

  return [
    `Date: ${todayISO}`,
    `Nutrition logged today: ${Math.round(activeDateTotals.calories)} / ${Math.round(dailyMacroGoal.calorieGoal)} kcal (P ${Math.round(activeDateTotals.proteinGrams)} جم, C ${Math.round(activeDateTotals.carbsGrams)} جم, F ${Math.round(activeDateTotals.fatGrams)} جم).`,
    `Habits: ${doneHabits}/${state.habits.length} done today. List: ${habitsSummary || 'none'}`,
    `Planner tables (${state.tables.length}): ${tablesSummary || 'none'}`,
    `Today's focus items (${focusItems.length}): ${focusItems.slice(0, 8).map((i) => `${i.text} [${i.status}]`).join('; ') || 'none'}`,
  ].join('\n');
}

/**
 * Offline bilingual EN/AR intent parser so users can run common workspace
 * commands even with zero API key or no internet connection.
 */
export function runLocalIntentFallback(params: {
  prompt: string;
  isRTL: boolean;
  state: AppState;
  activeDateTotals: DailyTotals;
  dailyMacroGoal: DailyMacroGoal;
}): { reply: string; actions: AiToolAction[] } {
  const { prompt, isRTL, state, activeDateTotals, dailyMacroGoal } = params;
  const lower = prompt.toLowerCase().trim();
  const actions: AiToolAction[] = [];

  // 1. Switch tab intents
  if (/(open|go to|switch|افتح|اذهب|انتقل).*(nutrition|تغذية|وجبات|سعرات)/.test(lower)) {
    actions.push({ type: 'switch_tab', payload: { tab: 'nutrition' as NavTab } });
    return {
      reply: isRTL ? 'تم فتح تبويب التغذية.' : 'Opened the Nutrition tab.',
      actions,
    };
  }
  if (/(open|go to|switch|افتح|اذهب|انتقل).*(planner|مخطط|جداول)/.test(lower)) {
    actions.push({ type: 'switch_tab', payload: { tab: 'planner' as NavTab } });
    return {
      reply: isRTL ? 'تم فتح مخطط المذاكرة.' : 'Opened the Study Planner tab.',
      actions,
    };
  }
  if (/(open|go to|switch|افتح|اذهب|انتقل).*(habit|عادات)/.test(lower)) {
    actions.push({ type: 'switch_tab', payload: { tab: 'habits' as NavTab } });
    return {
      reply: isRTL ? 'تم فتح متتبع العادات.' : 'Opened the Habit Tracker tab.',
      actions,
    };
  }
  if (/(open|go to|switch|افتح|اذهب|انتقل).*(analytics|تحليلات|إحصائيات)/.test(lower)) {
    actions.push({ type: 'switch_tab', payload: { tab: 'analytics' as NavTab } });
    return {
      reply: isRTL ? 'تم فتح التحليلات.' : 'Opened the Analytics tab.',
      actions,
    };
  }
  if (/(open|go to|switch|افتح|اذهب|انتقل).*(today|اليوم|تركيز)/.test(lower)) {
    actions.push({ type: 'switch_tab', payload: { tab: 'today' as NavTab } });
    return {
      reply: isRTL ? 'تم فتح تركيز اليوم.' : "Opened Today's Focus.",
      actions,
    };
  }

  // 2. Quick log calories ("log 450 kcal chicken" / "سجل 450 سعرة فراخ")
  const calMatch = /(?:log|add|سجل|أضف|اضف)\s+(\d{2,4})\s*(?:kcal|cal|calories|سعرة|سعرات)?\s*(.*)/i.exec(
    prompt
  );
  if (calMatch) {
    const kcal = Math.max(10, Math.min(3500, Number(calMatch[1])));
    const label = calMatch[2]?.trim() || (isRTL ? 'وجبة سريعة' : 'Quick Meal');
    actions.push({
      type: 'log_calories',
      payload: { name: label, calories: kcal, mealType: 'snack' },
    });
    return {
      reply: isRTL
        ? `تم تسجيل "${label}" بقيمة ${kcal} سعرة حرارية.`
        : `Logged "${label}" (${kcal} kcal) to your daily log.`,
      actions,
    };
  }

  // 3. Add task ("add task Review Ch 4" / "أضف مهمة مراجعة الفصل ٤")
  const taskMatch = /(?:add task|new task|أضف مهمة|اضف مهمة|مهمة جديدة)[:\s]+(.+)/i.exec(prompt);
  if (taskMatch && taskMatch[1]?.trim()) {
    const taskText = taskMatch[1].trim();
    actions.push({
      type: 'add_task',
      payload: { text: taskText },
    });
    return {
      reply: isRTL
        ? `تمت إضافة المهمة "${taskText}" إلى أول جدول مذاكرة.`
        : `Added task "${taskText}" to your first planner table.`,
      actions,
    };
  }

  // 4. Toggle habit ("complete habit ..." / "done ..." / "أتممت عادة ...")
  if (/(complete|toggle|done|أتممت|انهيت|أنهيت).*(habit|عادة)/i.test(prompt) || state.habits.some((h) => lower.includes(h.name.toLowerCase()))) {
    const matchedHabit = state.habits.find((h) =>
      lower.includes(h.name.toLowerCase())
    );
    if (matchedHabit) {
      actions.push({
        type: 'toggle_habit',
        payload: { habitId: matchedHabit.id, session: 'morning' as SessionSlot },
      });
      return {
        reply: isRTL
          ? `تم تحديث حالة العادة "${matchedHabit.name}".`
          : `Toggled habit "${matchedHabit.name}" for today.`,
        actions,
      };
    }
  }

  // 5. Daily summary fallback
  const todayISO = getTodayISO();
  const doneHabits = state.habits.filter((h) => h.logs[todayISO]?.completed).length;
  const kcal = Math.round(activeDateTotals.calories);
  const goal = Math.round(dailyMacroGoal.calorieGoal);
  const remaining = Math.max(0, goal - kcal);

  actions.push({ type: 'daily_summary', payload: { kcal, goal, doneHabits } });

  if (isRTL) {
    return {
      reply: `ملخص اليوم:\n• السعرات: ${kcal} / ${goal} kcal (متبقي ${remaining})\n• العادات: ${doneHabits}/${state.habits.length} مكتملة\n• جداول المخطط: ${state.tables.length}\n\nجرّب: "سجل 400 سعرة شوفان"، "أضف مهمة مراجعة الفصل ٣"، أو "افتح التحليلات".`,
      actions,
    };
  }

  return {
    reply: `Today's Summary:\n• Calories: ${kcal} / ${goal} kcal (${remaining} remaining)\n• Habits: ${doneHabits}/${state.habits.length} completed\n• Planner Tables: ${state.tables.length}\n\nTry: "log 400 kcal oats", "add task Review Ch 3", or "open analytics".`,
    actions,
  };
}

/**
 * Calls an OpenAI-compatible chat completions endpoint (Groq default) using
 * the user's BYOK key. Returns parsed text + optional structured actions.
 */
export async function sendAiMessage(params: {
  config: AiConfig;
  prompt: string;
  history: AiChatMessage[];
  contextSummary: string;
  isRTL: boolean;
  state: AppState;
  activeDateTotals: DailyTotals;
  dailyMacroGoal: DailyMacroGoal;
}): Promise<{ reply: string; actions: AiToolAction[]; mode: 'online' | 'offline_intent' }> {
  const { config, prompt, history, contextSummary, isRTL } = params;

  if (!config.apiKey.trim()) {
    const local = runLocalIntentFallback(params);
    return { ...local, mode: 'offline_intent' };
  }

  const endpoint = `${config.baseUrl.replace(/\/+$/, '')}/chat/completions`;
  const systemPrompt = [
    `You are ZPro AI Copilot, a concise bilingual EN/AR productivity & nutrition assistant.`,
    `Reply in ${isRTL ? 'Arabic' : 'English'} unless the user asks in the other language.`,
    `Always use strict metric nutrition units: grams (جم) and milliliters (مل) only.`,
    `Workspace snapshot:\n${contextSummary}`,
    `If the user wants an action, append a JSON line: <ACTIONS>[{"type":"add_task|toggle_habit|log_calories|switch_tab","payload":{...}}]</ACTIONS>`,
  ].join('\n\n');

  const messages = [
    { role: 'system', content: systemPrompt },
    ...history.slice(-6).map((m) => ({ role: m.role, content: m.text })),
    { role: 'user', content: prompt },
  ];

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${config.apiKey.trim()}`,
    },
    body: JSON.stringify({
      model: config.model.trim() || DEFAULT_AI_CONFIG.model,
      messages,
      temperature: 0.4,
      max_tokens: 450,
    }),
  });

  if (!response.ok) {
    throw new Error(`AI HTTP ${response.status}`);
  }

  const json = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const raw = json.choices?.[0]?.message?.content?.trim() ?? '';

  let reply = raw;
  let actions: AiToolAction[] = [];
  const actionBlock = /<ACTIONS>([\s\S]*?)<\/ACTIONS>/i.exec(raw);
  if (actionBlock) {
    reply = raw.replace(actionBlock[0], '').trim();
    try {
      const parsed = JSON.parse(actionBlock[1]);
      if (Array.isArray(parsed)) {
        actions = parsed as AiToolAction[];
      }
    } catch {
      // Ignore malformed tool JSON safely
    }
  }

  return {
    reply: reply || (isRTL ? 'تم التنفيذ.' : 'Done.'),
    actions,
    mode: 'online',
  };
}

/**
 * Runtime-safe TTS adapter (probes native speech module without static require()
 * so GitHub Actions APK builds stay green with zero extra native risk).
 */
export function speakTextSafe(text: string): boolean {
  try {
    const mod = NativeModules?.ExpoSpeech as
      | { speak?: (txt: string, opts?: Record<string, unknown>) => void }
      | undefined;
    if (mod && typeof mod.speak === 'function') {
      mod.speak(text, { rate: 1.0 });
      return true;
    }
  } catch {
    // Ignore when speech module is absent
  }
  return false;
}
