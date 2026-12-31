package com.zpro.mobile.data.model

import kotlinx.serialization.Serializable
import java.time.Instant

@Serializable
data class Micronutrients(
    val fiberGrams: Double? = null,
    val sugarGrams: Double? = null,
    val sodiumMg: Double? = null,
    val potassiumMg: Double? = null,
    val vitaminAMcg: Double? = null,
    val vitaminCMg: Double? = null,
    val calciumMg: Double? = null,
    val ironMg: Double? = null,
) {
    fun isEmpty(): Boolean =
        fiberGrams == null && sugarGrams == null && sodiumMg == null && potassiumMg == null &&
            vitaminAMcg == null && vitaminCMg == null && calciumMg == null && ironMg == null

    /** Scales every present field by [factor]; returns null if the result would be empty. */
    fun scaled(factor: Double): Micronutrients? {
        if (isEmpty()) return null
        return Micronutrients(
            fiberGrams = fiberGrams?.times(factor),
            sugarGrams = sugarGrams?.times(factor),
            sodiumMg = sodiumMg?.times(factor),
            potassiumMg = potassiumMg?.times(factor),
            vitaminAMcg = vitaminAMcg?.times(factor),
            vitaminCMg = vitaminCMg?.times(factor),
            calciumMg = calciumMg?.times(factor),
            ironMg = ironMg?.times(factor),
        )
    }

    companion object {
        /** Null-safe convenience matching the original free function `scaleMicronutrients`. */
        fun scale(micros: Micronutrients?, factor: Double): Micronutrients? =
            micros?.scaled(factor)?.takeUnless { it.isEmpty() }
    }
}

/**
 * Reusable food template — scanned via offline barcode, parsed via on-device OCR,
 * seeded from the 15-day plan, or entered manually.
 */
@Serializable
data class TrackedFoodItem(
    val id: Long = 0,
    val barcode: String? = null,
    val name: String,
    val brand: String? = null,
    val servingSize: Double,
    val servingUnit: String, // Prefer 'جم' or 'مل'
    val servingDescription: String? = null,
    val calories: Double,
    val proteinGrams: Double,
    val carbsGrams: Double,
    val fatGrams: Double,
    val micronutrients: Micronutrients? = null,
    val isUserCreated: Boolean,
    val createdAt: String, // ISO timestamp
)

/**
 * One "I ate this" logged event. Macro & micronutrient values are snapshotted and
 * already scaled by [quantity] at log time so later edits to the food template
 * never silently rewrite past days.
 */
@Serializable
data class FoodLogEntry(
    val id: Long = 0,
    val foodId: Long? = null,
    /** Normalized YYYY-MM-DD date string for indexed daily queries. */
    val logDate: String,
    /** Exact ISO timestamp for intra-day ordering. */
    val loggedAt: String,
    val mealType: MealType,
    val name: String,
    /** Multiplier against servingSize (e.g., 1.5 = 1.5 servings). */
    val quantity: Double,
    val servingUnit: String,
    val servingSize: Double,
    // Already-scaled totals
    val calories: Double,
    val proteinGrams: Double,
    val carbsGrams: Double,
    val fatGrams: Double,
    val micronutrients: Micronutrients? = null,
) {
    /** Rescales this entry to [newQuantity] without needing the original TrackedFoodItem. */
    fun rescaled(newQuantity: Double): FoodLogEntry {
        val safeNew = if (newQuantity.isFinite() && newQuantity > 0) newQuantity else 0.1
        val baseQty = if (quantity > 0) quantity else 1.0
        val ratio = safeNew / baseQty
        return copy(
            quantity = safeNew,
            calories = calories * ratio,
            proteinGrams = proteinGrams * ratio,
            carbsGrams = carbsGrams * ratio,
            fatGrams = fatGrams * ratio,
            micronutrients = Micronutrients.scale(micronutrients, ratio),
        )
    }

    companion object {
        /** Single source of truth for scaling a TrackedFoodItem into a snapshotted FoodLogEntry. */
        fun fromFood(
            food: TrackedFoodItem,
            quantity: Double,
            mealType: MealType,
            logDateISO: String,
            loggedAtISO: String = Instant.now().toString(),
        ): FoodLogEntry {
            val safeQty = if (quantity.isFinite() && quantity > 0) quantity else 1.0
            return FoodLogEntry(
                foodId = food.id,
                logDate = logDateISO,
                loggedAt = loggedAtISO,
                mealType = mealType,
                name = food.name,
                quantity = safeQty,
                servingUnit = food.servingUnit,
                servingSize = food.servingSize,
                calories = food.calories * safeQty,
                proteinGrams = food.proteinGrams * safeQty,
                carbsGrams = food.carbsGrams * safeQty,
                fatGrams = food.fatGrams * safeQty,
                micronutrients = Micronutrients.scale(food.micronutrients, safeQty),
            )
        }
    }
}

@Serializable
data class DailyMacroGoal(
    val id: Int = 1,
    val calorieGoal: Double,
    val proteinGoalGrams: Double,
    val carbsGoalGrams: Double,
    val fatGoalGrams: Double,
    val updatedAt: String,
)

data class DailyTotals(
    val calories: Double,
    val proteinGrams: Double,
    val carbsGrams: Double,
    val fatGrams: Double,
) {
    companion object {
        val ZERO = DailyTotals(0.0, 0.0, 0.0, 0.0)
    }
}

data class HistoryDayGroup(
    val date: String, // YYYY-MM-DD
    val entries: List<FoodLogEntry>,
    val totalCalories: Double,
)

/** Sums a day's entries in a single pass, matching the original's imperative loop. */
fun List<FoodLogEntry>.computeDailyTotals(): DailyTotals {
    var calories = 0.0
    var protein = 0.0
    var carbs = 0.0
    var fat = 0.0
    for (e in this) {
        calories += e.calories
        protein += e.proteinGrams
        carbs += e.carbsGrams
        fat += e.fatGrams
    }
    return DailyTotals(calories, protein, carbs, fat)
}

/** Groups entries by logDate, newest date first — mirrors `groupLogEntriesByDay`. */
fun List<FoodLogEntry>.groupByDay(): List<HistoryDayGroup> =
    groupBy { it.logDate }
        .toList()
        .sortedByDescending { (date, _) -> date }
        .map { (date, list) -> HistoryDayGroup(date, list, list.sumOf { it.calories }) }

// ─── Unified AppState & Backup Envelope ──────────────────────────────────────

@Serializable
data class AppState(
    val version: Int,
    val theme: ThemeMode,
    val activeTab: NavTab,
    val selectedFocusDate: String, // YYYY-MM-DD
    val eventTagChoices: List<EventTagChoice> = emptyList(),
    val tables: List<PlannerTable> = emptyList(),
    val habits: List<Habit> = emptyList(),
    val nutrition: NutritionPlan,
)

@Serializable
data class MobileTrackerSnapshot(
    val foods: List<TrackedFoodItem> = emptyList(),
    val logEntries: List<FoodLogEntry> = emptyList(),
    val dailyGoal: DailyMacroGoal,
)

/**
 * Full backup payload: top-level matches ZPro Desktop AppState 1-to-1 so Desktop
 * can import Mobile backups seamlessly, while [mobileTracker] preserves all offline
 * barcode/OCR foods, snapshotted food logs, and the singleton daily macro target.
 */
@Serializable
data class ZProMobileBackupEnvelope(
    val version: Int,
    val theme: ThemeMode,
    val activeTab: NavTab,
    val selectedFocusDate: String,
    val eventTagChoices: List<EventTagChoice> = emptyList(),
    val tables: List<PlannerTable> = emptyList(),
    val habits: List<Habit> = emptyList(),
    val nutrition: NutritionPlan,
    val exportedAt: String? = null,
    val exportedBy: String = "zpro-mobile",
    val mobileTracker: MobileTrackerSnapshot? = null,
)
