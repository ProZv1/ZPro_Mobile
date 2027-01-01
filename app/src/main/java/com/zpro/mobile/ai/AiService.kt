package com.zpro.mobile.ai

import android.content.Context
import androidx.datastore.preferences.core.booleanPreferencesKey
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import com.zpro.mobile.data.model.AppState
import com.zpro.mobile.data.model.DailyMacroGoal
import com.zpro.mobile.data.model.DailyTotals
import com.zpro.mobile.data.model.EventTagChoice
import com.zpro.mobile.data.model.NavTab
import com.zpro.mobile.data.model.SessionSlot
import com.zpro.mobile.util.DateUtils
import dagger.hilt.android.qualifiers.ApplicationContext
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.withContext
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.doubleOrNull
import kotlinx.serialization.json.jsonObject
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import java.util.concurrent.TimeUnit
import javax.inject.Inject
import javax.inject.Singleton
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

private val Context.aiConfigDataStore by preferencesDataStore(name = "zpro_ai_config")

enum class AiProviderPreset(val wireValue: String) { GROQ("groq"), OPENAI("openai"), CUSTOM("custom") }

data class AiConfig(
    val provider: AiProviderPreset = AiProviderPreset.GROQ,
    val baseUrl: String = "https://api.groq.com/openai/v1",
    val model: String = "llama-3.3-70b-versatile",
    val apiKey: String = "",
    val ttsEnabled: Boolean = false,
) {
    companion object {
        val DEFAULT = AiConfig()
    }
}

enum class AiToolActionType(val wireValue: String) {
    ADD_TASK("add_task"), TOGGLE_HABIT("toggle_habit"), LOG_CALORIES("log_calories"),
    SWITCH_TAB("switch_tab"), DAILY_SUMMARY("daily_summary"),
}

data class AiToolAction(val type: AiToolActionType, val payload: Map<String, Any?>)

enum class AiMessageRole { USER, ASSISTANT }
enum class AiMessageMode { ONLINE, OFFLINE_INTENT }

data class AiChatMessage(
    val id: String,
    val role: AiMessageRole,
    val text: String,
    val createdAt: String,
    val toolBadges: List<String> = emptyList(),
    val mode: AiMessageMode? = null,
)

data class LocalIntentResult(val reply: String, val actions: List<AiToolAction>)
data class AiReplyResult(val reply: String, val actions: List<AiToolAction>, val mode: AiMessageMode)

/**
 * Ported from `aiService.ts`. Config storage moves from `AsyncStorage` to DataStore; the chat
 * completion call moves from `fetch` to OkHttp; `speakTextSafe`'s runtime probe of a React Native
 * bridge module (`NativeModules.ExpoSpeech`) is replaced with Android's built-in `TextToSpeech` —
 * on native Android text-to-speech is a platform API, not an optional native module that may or
 * may not be linked, so there's no "probe and silently no-op" step left to port.
 */
@Singleton
class AiService @Inject constructor(
    @ApplicationContext private val context: Context,
) : com.zpro.mobile.ocr.AiConfigProvider {

    private val providerKey = stringPreferencesKey("provider")
    private val baseUrlKey = stringPreferencesKey("base_url")
    private val modelKey = stringPreferencesKey("model")
    private val apiKeyKey = stringPreferencesKey("api_key")
    private val ttsEnabledKey = booleanPreferencesKey("tts_enabled")

    private val client = OkHttpClient.Builder()
        .connectTimeout(15, TimeUnit.SECONDS)
        .readTimeout(30, TimeUnit.SECONDS)
        .build()

    // ─── Config persistence ───────────────────────────────────────────────────

    suspend fun loadAiConfig(): AiConfig = withContext(Dispatchers.IO) {
        val prefs = context.aiConfigDataStore.data.first()
        AiConfig(
            provider = prefs[providerKey]?.let { raw -> AiProviderPreset.entries.firstOrNull { it.wireValue == raw } } ?: AiProviderPreset.GROQ,
            baseUrl = prefs[baseUrlKey]?.trim()?.ifEmpty { null } ?: AiConfig.DEFAULT.baseUrl,
            model = prefs[modelKey]?.trim()?.ifEmpty { null } ?: AiConfig.DEFAULT.model,
            apiKey = prefs[apiKeyKey] ?: com.zpro.mobile.BuildConfig.GROQ_API_KEY,
            ttsEnabled = prefs[ttsEnabledKey] ?: false,
        )
    }

    suspend fun saveAiConfig(config: AiConfig) {
        context.aiConfigDataStore.edit { prefs ->
            prefs[providerKey] = config.provider.wireValue
            prefs[baseUrlKey] = config.baseUrl
            prefs[modelKey] = config.model
            prefs[apiKeyKey] = config.apiKey
            prefs[ttsEnabledKey] = config.ttsEnabled
        }
    }

    // ─── AiConfigProvider (consumed by VisionOcrService, phase 3) ────────────

    override suspend fun loadApiKey(): String = loadAiConfig().apiKey.trim()
    override suspend fun loadBaseUrl(): String = loadAiConfig().baseUrl.trimEnd('/')
    override suspend fun isOpenAiProvider(): Boolean = loadAiConfig().provider == AiProviderPreset.OPENAI

    // ─── Workspace context summary ───────────────────────────────────────────

    fun buildWorkspaceContextSummary(
        state: AppState,
        activeDateTotals: DailyTotals,
        dailyMacroGoal: DailyMacroGoal,
        eventTagChoices: List<EventTagChoice>,
    ): String {
        val todayISO = DateUtils.getTodayISO()
        val focusItems = DateUtils.extractItemsForDate(state.tables, todayISO, eventTagChoices)
        val doneHabits = state.habits.count { it.logs[todayISO]?.completed == true }

        val tablesSummary = state.tables.joinToString("; ") { t ->
            "${t.title} (${t.type.wireValue}, ${t.columns.size} cols, ${t.rows.size} rows)"
        }
        val habitsSummary = state.habits.joinToString("; ") { h ->
            "${h.name} (id=${h.id}) [${if (h.logs[todayISO]?.completed == true) "done" else "pending"}]"
        }

        return listOf(
            "Date: $todayISO",
            "Nutrition logged today: ${activeDateTotals.calories.roundToInt()} / ${dailyMacroGoal.calorieGoal.roundToInt()} kcal " +
                "(P ${activeDateTotals.proteinGrams.roundToInt()} جم, C ${activeDateTotals.carbsGrams.roundToInt()} جم, F ${activeDateTotals.fatGrams.roundToInt()} جم).",
            "Habits: $doneHabits/${state.habits.size} done today. List: ${habitsSummary.ifEmpty { "none" }}",
            "Planner tables (${state.tables.size}): ${tablesSummary.ifEmpty { "none" }}",
            "Today's focus items (${focusItems.size}): ${focusItems.take(8).joinToString("; ") { "${it.text} [${it.status.wireValue}]" }.ifEmpty { "none" }}",
        ).joinToString("\n")
    }

    // ─── Offline bilingual EN/AR intent fallback ─────────────────────────────

    /** Lets users run common workspace commands with zero API key or no internet connection. */
    fun runLocalIntentFallback(
        prompt: String,
        isRTL: Boolean,
        state: AppState,
        activeDateTotals: DailyTotals,
        dailyMacroGoal: DailyMacroGoal,
    ): LocalIntentResult {
        val lower = prompt.lowercase().trim()

        // 1. Switch-tab intents
        val switchIntents = listOf(
            Regex("""(open|go to|switch|افتح|اذهب|انتقل).*(nutrition|تغذية|وجبات|سعرات)""", RegexOption.IGNORE_CASE) to (NavTab.NUTRITION to Pair("تم فتح تبويب التغذية.", "Opened the Nutrition tab.")),
            Regex("""(open|go to|switch|افتح|اذهب|انتقل).*(planner|مخطط|جداول)""", RegexOption.IGNORE_CASE) to (NavTab.PLANNER to Pair("تم فتح مخطط المذاكرة.", "Opened the Study Planner tab.")),
            Regex("""(open|go to|switch|افتح|اذهب|انتقل).*(habit|عادات)""", RegexOption.IGNORE_CASE) to (NavTab.HABITS to Pair("تم فتح متتبع العادات.", "Opened the Habit Tracker tab.")),
            Regex("""(open|go to|switch|افتح|اذهب|انتقل).*(analytics|تحليلات|إحصائيات)""", RegexOption.IGNORE_CASE) to (NavTab.ANALYTICS to Pair("تم فتح التحليلات.", "Opened the Analytics tab.")),
            Regex("""(open|go to|switch|افتح|اذهب|انتقل).*(today|اليوم|تركيز)""", RegexOption.IGNORE_CASE) to (NavTab.TODAY to Pair("تم فتح تركيز اليوم.", "Opened Today's Focus.")),
        )
        for ((regex, data) in switchIntents) {
            if (regex.containsMatchIn(lower)) {
                val (tab, replies) = data
                return LocalIntentResult(
                    reply = if (isRTL) replies.first else replies.second,
                    actions = listOf(AiToolAction(AiToolActionType.SWITCH_TAB, mapOf("tab" to tab.wireValue))),
                )
            }
        }

        // 2. Quick log calories ("log 450 kcal chicken" / "سجل 450 سعرة فراخ")
        val calMatch = Regex("""(?:log|add|سجل|أضف|اضف)\s+(\d{2,4})\s*(?:kcal|calories|cal|سعرة|سعرات)?\s*(.*)""", RegexOption.IGNORE_CASE).find(prompt)
        if (calMatch != null) {
            val kcal = max(10, min(3500, calMatch.groupValues[1].toIntOrNull() ?: 10))
            val label = calMatch.groupValues.getOrNull(2)?.trim()?.ifEmpty { null } ?: if (isRTL) "وجبة سريعة" else "Quick Meal"
            return LocalIntentResult(
                reply = if (isRTL) "تم تسجيل \"$label\" بقيمة $kcal سعرة حرارية." else "Logged \"$label\" ($kcal kcal) to your daily log.",
                actions = listOf(AiToolAction(AiToolActionType.LOG_CALORIES, mapOf("name" to label, "calories" to kcal, "mealType" to "snack"))),
            )
        }

        // 3. Add task ("add task Review Ch 4" / "أضف مهمة مراجعة الفصل ٤")
        val taskMatch = Regex("""(?:add task|new task|أضف مهمة|اضف مهمة|مهمة جديدة)[:\s]+(.+)""", RegexOption.IGNORE_CASE).find(prompt)
        val taskText = taskMatch?.groupValues?.getOrNull(1)?.trim()
        if (!taskText.isNullOrEmpty()) {
            return LocalIntentResult(
                reply = if (isRTL) "تمت إضافة المهمة \"$taskText\" إلى أول جدول مذاكرة." else "Added task \"$taskText\" to your first planner table.",
                actions = listOf(AiToolAction(AiToolActionType.ADD_TASK, mapOf("text" to taskText))),
            )
        }

        // 4. Toggle habit ("complete habit ..." / "done ..." / "أتممت عادة ...")
        val habitIntentRe = Regex("""(complete|toggle|done|أتممت|انهيت|أنهيت).*(habit|عادة)""", RegexOption.IGNORE_CASE)
        if (habitIntentRe.containsMatchIn(prompt) || state.habits.any { lower.contains(it.name.lowercase()) }) {
            val matchedHabit = state.habits.firstOrNull { lower.contains(it.name.lowercase()) }
            if (matchedHabit != null) {
                return LocalIntentResult(
                    reply = if (isRTL) "تم تحديث حالة العادة \"${matchedHabit.name}\"." else "Toggled habit \"${matchedHabit.name}\" for today.",
                    actions = listOf(AiToolAction(AiToolActionType.TOGGLE_HABIT, mapOf("habitId" to matchedHabit.id, "session" to SessionSlot.MORNING.wireValue))),
                )
            }
        }

        // 5. Daily summary fallback
        val todayISO = DateUtils.getTodayISO()
        val doneHabits = state.habits.count { it.logs[todayISO]?.completed == true }
        val kcal = activeDateTotals.calories.roundToInt()
        val goal = dailyMacroGoal.calorieGoal.roundToInt()
        val remaining = max(0, goal - kcal)
        val summaryAction = AiToolAction(AiToolActionType.DAILY_SUMMARY, mapOf("kcal" to kcal, "goal" to goal, "doneHabits" to doneHabits))

        val reply = if (isRTL) {
            "ملخص اليوم:\n• السعرات: $kcal / $goal kcal (متبقي $remaining)\n• العادات: $doneHabits/${state.habits.size} مكتملة\n• جداول المخطط: ${state.tables.size}\n\n" +
                "جرّب: \"سجل 400 سعرة شوفان\"، \"أضف مهمة مراجعة الفصل ٣\"، أو \"افتح التحليلات\"."
        } else {
            "Today's Summary:\n• Calories: $kcal / $goal kcal ($remaining remaining)\n• Habits: $doneHabits/${state.habits.size} completed\n• Planner Tables: ${state.tables.size}\n\n" +
                "Try: \"log 400 kcal oats\", \"add task Review Ch 3\", or \"open analytics\"."
        }
        return LocalIntentResult(reply, listOf(summaryAction))
    }

    // ─── Online chat completion ───────────────────────────────────────────────

    /** Calls an OpenAI-compatible chat completions endpoint (Groq by default) using the user's BYOK key. */
    suspend fun sendAiMessage(
        config: AiConfig,
        prompt: String,
        history: List<AiChatMessage>,
        contextSummary: String,
        isRTL: Boolean,
        state: AppState,
        activeDateTotals: DailyTotals,
        dailyMacroGoal: DailyMacroGoal,
    ): AiReplyResult = withContext(Dispatchers.IO) {
        if (config.apiKey.isBlank()) {
            val local = runLocalIntentFallback(prompt, isRTL, state, activeDateTotals, dailyMacroGoal)
            return@withContext AiReplyResult(local.reply, local.actions, AiMessageMode.OFFLINE_INTENT)
        }

        val endpoint = "${config.baseUrl.trimEnd('/')}/chat/completions"
        val systemPrompt = listOf(
            "You are ZPro AI Copilot, a concise bilingual EN/AR productivity & nutrition assistant.",
            "Reply in ${if (isRTL) "Arabic" else "English"} unless the user asks in the other language.",
            "Always use strict metric nutrition units: grams (جم) and milliliters (مل) only.",
            "Workspace snapshot:\n$contextSummary",
            "Payload keys: add_task {text}; toggle_habit {habitId, session: morning|afternoon|evening|night} " +
                "(it flips today's state); log_calories {name, calories, mealType: breakfast|lunch|dinner|snack}; " +
                "switch_tab {tab: today|planner|habits|nutrition|analytics}. Only add an action the user asked for.",
            "If the user wants an action, append a JSON line: <ACTIONS>[{\"type\":\"add_task|toggle_habit|log_calories|switch_tab\",\"payload\":{...}}]</ACTIONS>",
        ).joinToString("\n\n")

        val messagesJson = buildString {
            append("""[{"role":"system","content":${jsonString(systemPrompt)}}""")
            for (m in history.takeLast(6)) {
                append(""",{"role":"${if (m.role == AiMessageRole.USER) "user" else "assistant"}","content":${jsonString(m.text)}}""")
            }
            append(""",{"role":"user","content":${jsonString(prompt)}}]""")
        }

        val bodyJson = """{"model":${jsonString(config.model.ifBlank { AiConfig.DEFAULT.model })},"messages":$messagesJson,"temperature":0.4,"max_tokens":450}"""

        val request = Request.Builder()
            .url(endpoint)
            .addHeader("Content-Type", "application/json")
            .addHeader("Authorization", "Bearer ${config.apiKey.trim()}")
            .post(bodyJson.toRequestBody("application/json".toMediaType()))
            .build()

        client.newCall(request).execute().use { resp ->
            if (!resp.isSuccessful) throw AiServiceHttpException("AI HTTP ${resp.code}")
            val bodyText = resp.body?.string().orEmpty()
            val json = runCatching { Json.parseToJsonElement(bodyText).jsonObject }.getOrNull()
            val raw = runCatching {
                (json?.get("choices") as? JsonArray)?.getOrNull(0)?.let { it as? JsonObject }
                    ?.get("message")?.let { it as? JsonObject }
                    ?.get("content")?.jp()?.contentOrNull
            }.getOrNull()?.trim().orEmpty()

            var reply = raw
            var actions: List<AiToolAction> = emptyList()
            val actionBlockRe = Regex("""<ACTIONS>([\s\S]*?)</ACTIONS>""", RegexOption.IGNORE_CASE)
            val actionMatch = actionBlockRe.find(raw)
            if (actionMatch != null) {
                reply = raw.replace(actionMatch.value, "").trim()
                actions = runCatching {
                    (Json.parseToJsonElement(actionMatch.groupValues[1]) as? JsonArray)
                        ?.mapNotNull { el -> parseToolAction(el as? JsonObject) }
                        ?: emptyList()
                }.getOrDefault(emptyList())
            }

            AiReplyResult(reply.ifEmpty { if (isRTL) "تم التنفيذ." else "Done." }, actions, AiMessageMode.ONLINE)
        }
    }

    private fun parseToolAction(obj: JsonObject?): AiToolAction? {
        if (obj == null) return null
        val typeWire = obj["type"]?.jp()?.contentOrNull ?: return null
        val type = AiToolActionType.entries.firstOrNull { it.wireValue == typeWire } ?: return null
        val payload = (obj["payload"] as? JsonObject)?.mapValues { (_, v) -> jsonElementToAny(v) } ?: emptyMap()
        return AiToolAction(type, payload)
    }

    private fun jsonElementToAny(el: JsonElement): Any? = when (el) {
        is JsonNull -> null
        is JsonObject -> el.mapValues { (_, v) -> jsonElementToAny(v) }
        is JsonArray -> el.map { jsonElementToAny(it) }
        is JsonPrimitive -> el.booleanOrNull ?: el.contentOrNull ?: el.doubleOrNull
    }

    /** Minimal, allocation-light JSON string-literal encoder for building request bodies by hand. */
    private fun jsonString(s: String): String = JsonPrimitive(s).toString()
}

/** Safe cast instead of kotlinx.serialization's throwing `.jsonPrimitive` extension. */
private fun JsonElement.jp(): JsonPrimitive? = this as? JsonPrimitive

class AiServiceHttpException(message: String) : Exception(message)
