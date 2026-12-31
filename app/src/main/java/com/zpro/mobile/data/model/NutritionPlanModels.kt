@file:OptIn(ExperimentalSerializationApi::class)

package com.zpro.mobile.data.model

import androidx.compose.ui.graphics.Color
import kotlinx.serialization.ExperimentalSerializationApi
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonNames

// ─── ZPro 15-Day Nutrition Studio Types ──────────────────────────────────────

@Serializable
enum class MealType(val wireValue: String) {
    @SerialName("breakfast") @JsonNames("BREAKFAST") BREAKFAST("breakfast"), @SerialName("lunch") @JsonNames("LUNCH") LUNCH("lunch"), @SerialName("dinner") @JsonNames("DINNER") DINNER("dinner"), @SerialName("snack") @JsonNames("SNACK") SNACK("snack");

    companion object {
        fun fromWire(value: String): MealType = entries.firstOrNull { it.wireValue == value } ?: SNACK
    }
}

/** Fixed display order, equivalent to the original's `MEAL_TYPE_ORDER` array. */
val MEAL_TYPE_ORDER: List<MealType> = listOf(MealType.BREAKFAST, MealType.LUNCH, MealType.DINNER, MealType.SNACK)

data class MealTypeMeta(
    val label: String,
    val labelAr: String,
    val colorHex: String,
    val color: Color,
    val accentKey: AccentColorKey,
)

val MEAL_TYPE_META: Map<MealType, MealTypeMeta> = mapOf(
    MealType.BREAKFAST to MealTypeMeta("Breakfast", "الإفطار", "#f59e0b", Color(0xFFF59E0B), AccentColorKey.AMBER),
    MealType.LUNCH to MealTypeMeta("Lunch", "الغداء", "#14b8a6", Color(0xFF14B8A6), AccentColorKey.TEAL),
    MealType.DINNER to MealTypeMeta("Dinner", "العشاء", "#38bdf8", Color(0xFF38BDF8), AccentColorKey.SKY),
    MealType.SNACK to MealTypeMeta("Snacks", "سناكس", "#a78bfa", Color(0xFFA78BFA), AccentColorKey.VIOLET),
)

@Serializable
data class NutritionFoodItem(
    val id: String,
    val name: String,
    /** Strictly grams ("جم") or milliliters ("مل") in the default plan. */
    val unit: String,
    val caloriesPerUnit: Double,
    val proteinPerUnit: Double,
    val carbsPerUnit: Double,
    val fatPerUnit: Double,
    val notes: String? = null,
)

@Serializable
data class NutritionMealEntry(
    val id: String,
    val mealType: MealType,
    val foodId: String,
    val quantity: Double,
    val notes: String? = null,
    val completed: Boolean = false,
)

@Serializable
data class NutritionDayPlan(
    val dayNumber: Int,
    val title: String,
    val items: List<NutritionMealEntry> = emptyList(),
)

@Serializable
data class NutritionShoppingItem(
    val id: String,
    val name: String,
    val category: String,
    val linkedFoodId: String? = null,
    val unit: String,
    val buyQuantity: Double,
    val unitPrice: Double,
    val notes: String? = null,
    val purchased: Boolean = false,
    val inHomeStock: Boolean = false,
)

@Serializable
data class NutritionPlan(
    val schemaVersion: Int,
    val id: String,
    val name: String,
    val description: String,
    val currency: String,
    val dailyCalorieTarget: Double,
    val budgetCap: Double,
    val activeDayNumber: Int,
    /** ISO YYYY-MM-DD start date for Day 1 of the plan (defaults to today if null). */
    val startDate: String? = null,
    val foods: List<NutritionFoodItem> = emptyList(),
    val days: List<NutritionDayPlan> = emptyList(),
    val shoppingList: List<NutritionShoppingItem> = emptyList(),
)
