package com.zpro.mobile.data.seed

import com.zpro.mobile.data.model.AccentColorKey
import com.zpro.mobile.data.model.AppState
import com.zpro.mobile.data.model.EventTagChoice
import com.zpro.mobile.data.model.MealType
import com.zpro.mobile.data.model.NavTab
import com.zpro.mobile.data.model.NutritionDayPlan
import com.zpro.mobile.data.model.NutritionFoodItem
import com.zpro.mobile.data.model.NutritionMealEntry
import com.zpro.mobile.data.model.NutritionPlan
import com.zpro.mobile.data.model.ThemeMode
import com.zpro.mobile.data.model.TrackedFoodItem
import com.zpro.mobile.util.DateUtils

/** Ported exactly from `seedData.ts::DEFAULT_EVENT_TAG_CHOICES` (it's short — no scope decision needed). */
val DEFAULT_EVENT_TAG_CHOICES = listOf(
    EventTagChoice(id = "tag-quiz", label = "Quiz", color = AccentColorKey.CORAL, builtIn = true),
    EventTagChoice(id = "tag-assignment", label = "Assignment", color = AccentColorKey.SKY, builtIn = true),
    EventTagChoice(id = "tag-project", label = "Project", color = AccentColorKey.VIOLET, builtIn = true),
)

private const val STARTER_PLAN_ID = "plan-starter"

/** The small 2-day/4-food plan used before phase 9. Kept for a future "reset to starter" option. */
fun createStarterNutritionPlan(): NutritionPlan {
    val foods = listOf(
        NutritionFoodItem(id = "f-oats", name = "شوفان", unit = "جم", caloriesPerUnit = 3.89, proteinPerUnit = 0.169, carbsPerUnit = 0.663, fatPerUnit = 0.069),
        NutritionFoodItem(id = "f-chicken", name = "صدور فراخ", unit = "جم", caloriesPerUnit = 1.65, proteinPerUnit = 0.31, carbsPerUnit = 0.0, fatPerUnit = 0.036),
        NutritionFoodItem(id = "f-rice", name = "أرز أبيض مطهو", unit = "جم", caloriesPerUnit = 1.3, proteinPerUnit = 0.027, carbsPerUnit = 0.28, fatPerUnit = 0.003),
        NutritionFoodItem(id = "f-milk", name = "لبن منزوع الدسم", unit = "مل", caloriesPerUnit = 0.42, proteinPerUnit = 0.034, carbsPerUnit = 0.05, fatPerUnit = 0.001),
    )
    val days = (1..2).map { dayNumber ->
        NutritionDayPlan(
            dayNumber = dayNumber,
            title = "اليوم $dayNumber",
            items = listOf(
                NutritionMealEntry(id = "d$dayNumber-m1", mealType = MealType.BREAKFAST, foodId = "f-oats", quantity = 60.0),
                NutritionMealEntry(id = "d$dayNumber-m2", mealType = MealType.BREAKFAST, foodId = "f-milk", quantity = 200.0),
                NutritionMealEntry(id = "d$dayNumber-m3", mealType = MealType.LUNCH, foodId = "f-chicken", quantity = 150.0),
                NutritionMealEntry(id = "d$dayNumber-m4", mealType = MealType.LUNCH, foodId = "f-rice", quantity = 150.0),
            ),
        )
    }
    return NutritionPlan(
        schemaVersion = 1,
        id = STARTER_PLAN_ID,
        name = "Starter Plan",
        description = "2-day starter plan.",
        currency = "EGP",
        dailyCalorieTarget = 3500.0,
        budgetCap = 2000.0,
        activeDayNumber = 1,
        startDate = DateUtils.getTodayISO(),
        foods = foods,
        days = days,
        shoppingList = emptyList(),
    )
}

/** Fresh-install default, matching `AppDataContext.tsx`'s `version: 3` initial state shape. */
fun createDefaultAppState(): AppState = AppState(
    version = 3,
    theme = ThemeMode.DARK,
    activeTab = NavTab.TODAY,
    selectedFocusDate = DateUtils.getTodayISO(),
    eventTagChoices = DEFAULT_EVENT_TAG_CHOICES,
    tables = emptyList(),
    habits = emptyList(),
    nutrition = createFullNutritionPlan(),
)

/** Upgrades a workspace saved by an earlier build. Any other plan (e.g. pulled from Desktop) is kept. */
fun AppState.withFullPlan(): AppState =
    if (nutrition.id == STARTER_PLAN_ID) copy(nutrition = createFullNutritionPlan()) else this

/** Port of `seedData.ts::createInitialTrackedFoods`: the plan's foods, per 100 جم/مل. */
fun createInitialTrackedFoods(): List<TrackedFoodItem> =
    createFullNutritionPlan().foods.map { food ->
        val unit = if (food.unit == "مل") "مل" else "جم"
        fun per100(perUnit: Double) = Math.round(perUnit * 100 * 10) / 10.0
        TrackedFoodItem(
            name = food.name,
            servingSize = 100.0,
            servingUnit = unit,
            servingDescription = "100 $unit",
            calories = per100(food.caloriesPerUnit),
            proteinGrams = per100(food.proteinPerUnit),
            carbsGrams = per100(food.carbsPerUnit),
            fatGrams = per100(food.fatPerUnit),
            isUserCreated = false,
            createdAt = "", // FoodRepository stamps it
        )
    }
