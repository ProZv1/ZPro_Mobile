package com.zpro.mobile.backup

import android.content.Context
import android.net.Uri
import com.zpro.mobile.data.model.AppState
import com.zpro.mobile.data.model.DailyMacroGoal
import com.zpro.mobile.data.model.FoodLogEntry
import com.zpro.mobile.data.model.MealType
import com.zpro.mobile.data.model.Micronutrients
import com.zpro.mobile.data.model.MobileTrackerSnapshot
import com.zpro.mobile.data.model.NutritionPlan
import com.zpro.mobile.data.model.TrackedFoodItem
import com.zpro.mobile.data.model.ZProMobileBackupEnvelope
import com.zpro.mobile.util.DateUtils
import com.zpro.mobile.util.NutritionUtils
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.doubleOrNull
import java.io.BufferedReader
import java.io.InputStreamReader
import java.time.Instant
import javax.inject.Inject
import javax.inject.Singleton

enum class BackupSourceFormat { ZPRO_MOBILE, ZPRO_DESKTOP }

data class ParsedBackupResult(
    val workspaceStateJson: JsonObject,
    val mobileTracker: MobileTrackerSnapshot?,
    val sourceFormat: BackupSourceFormat,
)

/**
 * File I/O ported from `backupService.ts`. The original used three separate Expo modules
 * (document-picker, file-system, sharing); on Android that's one mechanism — the Storage Access
 * Framework — so the *picking* of a destination/source Uri belongs in the Activity/ViewModel layer
 * (via `ActivityResultContracts.CreateDocument` / `OpenDocument`, part of the UI phase), while this
 * service owns the actual read/write/parse logic against a Uri it's given.
 */
@Singleton
class BackupService @Inject constructor() {

    private val json = Json { ignoreUnknownKeys = true; prettyPrint = true }

    fun suggestWorkspaceBackupFilename(): String = "zpro-backup-${DateUtils.getTodayISO()}.json"
    fun suggestNutritionPlanFilename(): String = "zpro-nutrition-plan-${DateUtils.getTodayISO()}.json"

    fun buildBackupEnvelope(state: AppState, mobileTracker: MobileTrackerSnapshot): ZProMobileBackupEnvelope =
        ZProMobileBackupEnvelope(
            version = state.version,
            theme = state.theme,
            activeTab = state.activeTab,
            selectedFocusDate = state.selectedFocusDate,
            eventTagChoices = state.eventTagChoices,
            tables = state.tables,
            habits = state.habits,
            nutrition = state.nutrition,
            exportedAt = Instant.now().toString(),
            exportedBy = "zpro-mobile",
            mobileTracker = mobileTracker,
        )

    /** Writes [payload] (already a JSON string) to an SAF [Uri] obtained from `CreateDocument`. */
    suspend fun writeJsonToUri(context: Context, uri: Uri, payload: String) = withContext(Dispatchers.IO) {
        context.contentResolver.openOutputStream(uri)?.use { it.write(payload.toByteArray(Charsets.UTF_8)) }
            ?: error("Unable to open output stream for $uri")
    }

    /** Reads the full text contents of an SAF [Uri] obtained from `OpenDocument`. */
    suspend fun readTextFromUri(context: Context, uri: Uri): String = withContext(Dispatchers.IO) {
        context.contentResolver.openInputStream(uri)?.use { stream ->
            BufferedReader(InputStreamReader(stream, Charsets.UTF_8)).readText()
        } ?: error("Unable to open input stream for $uri")
    }

    suspend fun exportWorkspaceBackup(context: Context, destination: Uri, state: AppState, mobileTracker: MobileTrackerSnapshot) {
        val envelope = buildBackupEnvelope(state, mobileTracker)
        val payload = json.encodeToString(ZProMobileBackupEnvelope.serializer(), envelope)
        writeJsonToUri(context, destination, payload)
    }

    suspend fun importWorkspaceBackup(context: Context, source: Uri): ParsedBackupResult {
        val raw = readTextFromUri(context, source)
        return parseBackupPayload(raw)
    }

    suspend fun exportNutritionPlan(context: Context, destination: Uri, plan: NutritionPlan) {
        val payload = json.encodeToString(NutritionPlan.serializer(), plan)
        writeJsonToUri(context, destination, payload)
    }

    suspend fun importNutritionPlan(context: Context, source: Uri): NutritionPlan {
        val raw = readTextFromUri(context, source)
        val parsed = Json.parseToJsonElement(raw)
        return NutritionUtils.validateAndNormalizeNutritionPlan(parsed)
            ?: error("Selected JSON file is not a valid ZPro Nutrition Plan.")
    }

    /** Parses either a ZPro Desktop or a ZPro Mobile full-envelope backup JSON string. */
    fun parseBackupPayload(rawJson: String): ParsedBackupResult {
        val parsed = Json.parseToJsonElement(rawJson) as? JsonObject
            ?: throw IllegalArgumentException("Invalid JSON backup file.")

        val hasTables = parsed["tables"] is JsonArray
        val hasHabits = parsed["habits"] is JsonArray
        val hasNutrition = parsed["nutrition"] is JsonObject
        if (!hasTables && !hasHabits && !hasNutrition) {
            throw IllegalArgumentException("File does not contain valid ZPro workspace data.")
        }

        val rawTracker = parsed["mobileTracker"] as? JsonObject
        val mobileTracker = rawTracker?.let { tracker ->
            val goal = sanitizeGoal(tracker["dailyGoal"])
            MobileTrackerSnapshot(
                foods = sanitizeTrackedFoods(tracker["foods"]),
                logEntries = sanitizeLogEntries(tracker["logEntries"]),
                dailyGoal = goal ?: defaultGoal(),
            )
        }

        return ParsedBackupResult(
            workspaceStateJson = parsed,
            mobileTracker = mobileTracker,
            sourceFormat = if (mobileTracker != null) BackupSourceFormat.ZPRO_MOBILE else BackupSourceFormat.ZPRO_DESKTOP,
        )
    }

    private fun defaultGoal() = DailyMacroGoal(
        id = 1, calorieGoal = 3500.0, proteinGoalGrams = 165.0, carbsGoalGrams = 440.0, fatGoalGrams = 115.0,
        updatedAt = Instant.now().toString(),
    )

    private fun sanitizeTrackedFoods(raw: JsonElement?): List<TrackedFoodItem> {
        val arr = raw as? JsonArray ?: return emptyList()
        return arr.mapIndexedNotNull { idx, el ->
            val obj = el as? JsonObject ?: return@mapIndexedNotNull null
            val name = obj.strOrNull("name")?.trim()?.takeIf { it.isNotEmpty() } ?: return@mapIndexedNotNull null
            TrackedFoodItem(
                id = obj.longOrNull("id") ?: (idx + 1).toLong(),
                barcode = obj.strOrNull("barcode")?.trim()?.takeIf { it.isNotEmpty() },
                name = name,
                brand = obj.strOrNull("brand")?.trim()?.takeIf { it.isNotEmpty() },
                servingSize = obj.numOrNull("servingSize")?.takeIf { it > 0 } ?: 100.0,
                servingUnit = obj.strOrNull("servingUnit")?.trim()?.takeIf { it.isNotEmpty() } ?: "جم",
                servingDescription = obj.strOrNull("servingDescription"),
                calories = (obj.numOrNull("calories") ?: 0.0).coerceAtLeast(0.0),
                proteinGrams = (obj.numOrNull("proteinGrams") ?: 0.0).coerceAtLeast(0.0),
                carbsGrams = (obj.numOrNull("carbsGrams") ?: 0.0).coerceAtLeast(0.0),
                fatGrams = (obj.numOrNull("fatGrams") ?: 0.0).coerceAtLeast(0.0),
                micronutrients = (obj["micronutrients"] as? JsonObject)?.let {
                    runCatching { Json.decodeFromJsonElement(Micronutrients.serializer(), it) }.getOrNull()
                },
                isUserCreated = obj.boolOrNull("isUserCreated") ?: true,
                createdAt = obj.strOrNull("createdAt") ?: Instant.now().toString(),
            )
        }
    }

    private fun sanitizeLogEntries(raw: JsonElement?): List<FoodLogEntry> {
        val arr = raw as? JsonArray ?: return emptyList()
        return arr.mapIndexedNotNull { idx, el ->
            val obj = el as? JsonObject ?: return@mapIndexedNotNull null
            val name = obj.strOrNull("name") ?: return@mapIndexedNotNull null
            val logDate = obj.strOrNull("logDate") ?: return@mapIndexedNotNull null
            val mealWire = obj.strOrNull("mealType")
            val mealType = MealType.entries.firstOrNull { it.wireValue == mealWire } ?: MealType.SNACK
            FoodLogEntry(
                id = obj.longOrNull("id") ?: (idx + 1).toLong(),
                foodId = obj.longOrNull("foodId"),
                logDate = logDate,
                loggedAt = obj.strOrNull("loggedAt") ?: "${logDate}T12:00:00.000Z",
                mealType = mealType,
                name = name,
                quantity = obj.numOrNull("quantity")?.takeIf { it > 0 } ?: 1.0,
                servingUnit = obj.strOrNull("servingUnit")?.trim()?.takeIf { it.isNotEmpty() } ?: "جم",
                servingSize = obj.numOrNull("servingSize")?.takeIf { it > 0 } ?: 100.0,
                calories = (obj.numOrNull("calories") ?: 0.0).coerceAtLeast(0.0),
                proteinGrams = (obj.numOrNull("proteinGrams") ?: 0.0).coerceAtLeast(0.0),
                carbsGrams = (obj.numOrNull("carbsGrams") ?: 0.0).coerceAtLeast(0.0),
                fatGrams = (obj.numOrNull("fatGrams") ?: 0.0).coerceAtLeast(0.0),
                micronutrients = (obj["micronutrients"] as? JsonObject)?.let {
                    runCatching { Json.decodeFromJsonElement(Micronutrients.serializer(), it) }.getOrNull()
                },
            )
        }
    }

    private fun sanitizeGoal(raw: JsonElement?): DailyMacroGoal? {
        val obj = raw as? JsonObject ?: return null
        if (obj.numOrNull("calorieGoal") == null) return null
        return DailyMacroGoal(
            id = 1,
            calorieGoal = (obj.numOrNull("calorieGoal") ?: 3500.0).coerceAtLeast(500.0),
            proteinGoalGrams = (obj.numOrNull("proteinGoalGrams") ?: 165.0).coerceAtLeast(10.0),
            carbsGoalGrams = (obj.numOrNull("carbsGoalGrams") ?: 440.0).coerceAtLeast(10.0),
            fatGoalGrams = (obj.numOrNull("fatGoalGrams") ?: 115.0).coerceAtLeast(10.0),
            updatedAt = obj.strOrNull("updatedAt") ?: Instant.now().toString(),
        )
    }
}

private fun JsonObject.strOrNull(key: String): String? = (this[key] as? JsonPrimitive)?.contentOrNull
private fun JsonObject.numOrNull(key: String): Double? = (this[key] as? JsonPrimitive)?.doubleOrNull
private fun JsonObject.longOrNull(key: String): Long? = (this[key] as? JsonPrimitive)?.doubleOrNull?.toLong()
private fun JsonObject.boolOrNull(key: String): Boolean? = (this[key] as? JsonPrimitive)?.booleanOrNull
