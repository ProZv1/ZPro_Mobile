package com.zpro.mobile.util

import com.zpro.mobile.data.model.MEAL_TYPE_ORDER
import com.zpro.mobile.data.model.MealType
import com.zpro.mobile.data.model.NutritionDayPlan
import com.zpro.mobile.data.model.NutritionFoodItem
import com.zpro.mobile.data.model.NutritionMealEntry
import com.zpro.mobile.data.model.NutritionPlan
import com.zpro.mobile.data.model.NutritionShoppingItem
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.doubleOrNull
import kotlinx.serialization.json.intOrNull

data class MacroTotals(val calories: Double, val protein: Double, val carbs: Double, val fat: Double) {
    companion object { val ZERO = MacroTotals(0.0, 0.0, 0.0, 0.0) }
    operator fun plus(other: MacroTotals) = MacroTotals(
        calories + other.calories, protein + other.protein, carbs + other.carbs, fat + other.fat,
    )
}

data class MealBucketSummary(
    val macros: MacroTotals = MacroTotals.ZERO,
    val completedCount: Int = 0,
    val totalCount: Int = 0,
    val completedCalories: Double = 0.0,
)

data class DayNutritionSummary(
    val macros: MacroTotals,
    val completedCalories: Double,
    val completedProtein: Double,
    val completedCarbs: Double,
    val completedFat: Double,
    val completedCount: Int,
    val totalCount: Int,
    val isComplete: Boolean,
    val byMeal: Map<MealType, MealBucketSummary>,
)

data class PlanOverview(
    val foodMap: Map<String, NutritionFoodItem>,
    val perDay: List<Pair<NutritionDayPlan, DayNutritionSummary>>,
    val avgCalories: Double,
    val avgProtein: Double,
    val avgCarbs: Double,
    val avgFat: Double,
    val completedDays: Int,
    val totalDays: Int,
)

data class BudgetCategoryShare(val category: String, val cost: Double, val share: Double, val dailyAvg: Double)

data class BudgetSummary(
    val totalCost: Double,
    val purchasedCost: Double,
    val remainingToSpend: Double,
    val remainingUnderCap: Double,
    val isUnderCap: Boolean,
    val dailyCostAvg: Double,
    val purchasedItems: Int,
    val totalItems: Int,
    val byCategory: List<BudgetCategoryShare>,
)

enum class MetricNutritionUnit(val wireValue: String) { GRAMS("جم"), MILLILITERS("مل") }

object NutritionUtils {

    private val ML_ALIASES = setOf(
        "ml", "milliliter", "milliliters", "millilitre", "millilitres", "l", "liter", "litre",
        "مل", "ملل", "مللي", "مليلتر", "ملليلتر",
    )

    /** Enforces strict metric nutrition units: grams ('جم') or milliliters ('مل') only. */
    fun normalizeMetricUnit(rawUnit: String?): MetricNutritionUnit {
        val cleaned = (rawUnit ?: "").trim().lowercase()
        return if (cleaned in ML_ALIASES || cleaned.contains("مل")) MetricNutritionUnit.MILLILITERS
        else MetricNutritionUnit.GRAMS
    }

    fun getFoodMap(foods: List<NutritionFoodItem>): Map<String, NutritionFoodItem> = foods.associateBy { it.id }

    fun computeEntryMacros(entry: NutritionMealEntry, foodMap: Map<String, NutritionFoodItem>): MacroTotals {
        val food = foodMap[entry.foodId] ?: return MacroTotals.ZERO
        val qty = entry.quantity.takeIf { it.isFinite() }?.coerceAtLeast(0.0) ?: 0.0
        return MacroTotals(
            calories = qty * food.caloriesPerUnit,
            protein = qty * food.proteinPerUnit,
            carbs = qty * food.carbsPerUnit,
            fat = qty * food.fatPerUnit,
        )
    }

    fun computeDaySummary(day: NutritionDayPlan, foodMap: Map<String, NutritionFoodItem>): DayNutritionSummary {
        val byMeal = MEAL_TYPE_ORDER.associateWith { MealBucketSummary() }.toMutableMap()
        var totals = MacroTotals.ZERO
        var completed = MacroTotals.ZERO
        var completedCount = 0

        for (item in day.items) {
            val m = computeEntryMacros(item, foodMap)
            val mealKey = if (item.mealType in byMeal) item.mealType else MealType.SNACK
            val bucket = byMeal.getValue(mealKey)

            totals += m
            val updatedBucket = bucket.copy(
                macros = bucket.macros + m,
                totalCount = bucket.totalCount + 1,
            )

            if (item.completed) {
                completedCount += 1
                completed += m
                byMeal[mealKey] = updatedBucket.copy(
                    completedCount = updatedBucket.completedCount + 1,
                    completedCalories = updatedBucket.completedCalories + m.calories,
                )
            } else {
                byMeal[mealKey] = updatedBucket
            }
        }

        val totalCount = day.items.size
        return DayNutritionSummary(
            macros = totals,
            completedCalories = completed.calories,
            completedProtein = completed.protein,
            completedCarbs = completed.carbs,
            completedFat = completed.fat,
            completedCount = completedCount,
            totalCount = totalCount,
            isComplete = totalCount > 0 && completedCount == totalCount,
            byMeal = byMeal,
        )
    }

    fun computePlanOverview(plan: NutritionPlan): PlanOverview {
        val foodMap = getFoodMap(plan.foods)
        val perDay = plan.days.map { day -> day to computeDaySummary(day, foodMap) }

        val count = perDay.size.coerceAtLeast(1)
        return PlanOverview(
            foodMap = foodMap,
            perDay = perDay,
            avgCalories = perDay.sumOf { it.second.macros.calories } / count,
            avgProtein = perDay.sumOf { it.second.macros.protein } / count,
            avgCarbs = perDay.sumOf { it.second.macros.carbs } / count,
            avgFat = perDay.sumOf { it.second.macros.fat } / count,
            completedDays = perDay.count { it.second.isComplete },
            totalDays = perDay.size,
        )
    }

    fun computeFoodConsumptionMap(plan: NutritionPlan): Map<String, Double> {
        val totals = mutableMapOf<String, Double>()
        for (day in plan.days) {
            for (item in day.items) {
                totals[item.foodId] = (totals[item.foodId] ?: 0.0) + (item.quantity.takeIf { it.isFinite() } ?: 0.0)
            }
        }
        return totals
    }

    fun computeBudgetSummary(plan: NutritionPlan): BudgetSummary {
        var totalCost = 0.0
        var purchasedCost = 0.0
        var purchasedItems = 0
        val categoryMap = linkedMapOf<String, Double>()

        for (item in plan.shoppingList) {
            val lineCost = item.buyQuantity.coerceAtLeast(0.0) * item.unitPrice.coerceAtLeast(0.0)
            totalCost += lineCost
            if (item.purchased) {
                purchasedCost += lineCost
                purchasedItems += 1
            }
            categoryMap[item.category] = (categoryMap[item.category] ?: 0.0) + lineCost
        }

        val totalDays = plan.days.size.coerceAtLeast(1)
        val byCategory = categoryMap.entries
            .map { (category, cost) ->
                BudgetCategoryShare(
                    category = category,
                    cost = cost,
                    share = if (totalCost > 0) (cost / totalCost) * 100 else 0.0,
                    dailyAvg = cost / totalDays,
                )
            }
            .sortedByDescending { it.cost }

        return BudgetSummary(
            totalCost = totalCost,
            purchasedCost = purchasedCost,
            remainingToSpend = (totalCost - purchasedCost).coerceAtLeast(0.0),
            remainingUnderCap = plan.budgetCap - totalCost,
            isUnderCap = totalCost <= plan.budgetCap,
            dailyCostAvg = totalCost / totalDays,
            purchasedItems = purchasedItems,
            totalItems = plan.shoppingList.size,
            byCategory = byCategory,
        )
    }

    fun formatNum(value: Double, decimals: Int = 0): String =
        "%,.${decimals}f".format(value)

    fun getEffectiveNutritionStartDate(plan: NutritionPlan): String =
        plan.startDate?.takeIf { DateUtils.parseISODate(it) != null } ?: DateUtils.getTodayISO()

    fun getNutritionDayDateISO(startDateISO: String, dayNumber: Int): String {
        val base = if (DateUtils.parseISODate(startDateISO) != null) startDateISO else DateUtils.getTodayISO()
        return DateUtils.addDaysISO(base, (dayNumber - 1).coerceAtLeast(0))
    }

    fun hasArabicText(text: String): Boolean = Regex("[\u0600-\u06FF]").containsMatchIn(text)

    // ─── Lenient validation for imported/backup JSON (parity with validateAndNormalizeNutritionPlan) ───

    /**
     * Normalizes a loosely-typed JSON payload into a [NutritionPlan], exactly like the original's
     * `validateAndNormalizeNutritionPlan`. Deliberately works against raw [JsonElement] rather than
     * `kotlinx.serialization`'s strict decoder: an imported backup file is untrusted input that may
     * be partial, stale, or from a different app version, so this clamps/defaults field-by-field
     * instead of failing the whole import over one bad field.
     */
    fun validateAndNormalizeNutritionPlan(raw: JsonElement?): NutritionPlan? {
        val obj = (raw as? JsonObject) ?: return null
        val rawFoods = (obj["foods"] as? JsonArray) ?: return null
        val rawDays = (obj["days"] as? JsonArray) ?: return null
        if (rawFoods.isEmpty() || rawDays.isEmpty()) return null

        val foods = rawFoods.mapNotNull { el ->
            val f = el as? JsonObject ?: return@mapNotNull null
            val id = f.strOrNull("id") ?: return@mapNotNull null
            val name = f.strOrNull("name") ?: return@mapNotNull null
            NutritionFoodItem(
                id = id,
                name = name,
                unit = normalizeMetricUnit(f.strOrNull("unit")).wireValue,
                caloriesPerUnit = f.numOrNull("caloriesPerUnit") ?: 0.0,
                proteinPerUnit = f.numOrNull("proteinPerUnit") ?: 0.0,
                carbsPerUnit = f.numOrNull("carbsPerUnit") ?: 0.0,
                fatPerUnit = f.numOrNull("fatPerUnit") ?: 0.0,
                notes = f.strOrNull("notes") ?: "",
            )
        }
        if (foods.isEmpty()) return null
        val validFoodIds = foods.map { it.id }.toSet()

        val days = rawDays
            .mapIndexedNotNull { idx, el ->
                val d = el as? JsonObject ?: return@mapIndexedNotNull null
                val dayNumber = d.intOrNull("dayNumber") ?: return@mapIndexedNotNull null
                val rawItems = (d["items"] as? JsonArray) ?: return@mapIndexedNotNull null
                val items = rawItems.mapIndexedNotNull { itemIdx, itemEl ->
                    val it = itemEl as? JsonObject ?: return@mapIndexedNotNull null
                    val foodId = it.strOrNull("foodId")?.takeIf { fid -> fid in validFoodIds } ?: return@mapIndexedNotNull null
                    val mealWire = it.strOrNull("mealType")
                    val mealType = MEAL_TYPE_ORDER.firstOrNull { mt -> mt.wireValue == mealWire } ?: MealType.SNACK
                    NutritionMealEntry(
                        id = it.strOrNull("id")?.takeIf { s -> s.isNotEmpty() } ?: "d${idx + 1}-m${itemIdx + 1}",
                        mealType = mealType,
                        foodId = foodId,
                        quantity = (it.numOrNull("quantity") ?: 0.0).coerceAtLeast(0.0),
                        notes = it.strOrNull("notes") ?: "",
                        completed = it.boolOrNull("completed") ?: false,
                    )
                }
                NutritionDayPlan(
                    dayNumber = dayNumber,
                    title = d.strOrNull("title")?.takeIf { t -> t.isNotBlank() } ?: "Day ${idx + 1}",
                    items = items,
                )
            }
            .sortedBy { it.dayNumber }
        if (days.isEmpty()) return null

        val shoppingList = (obj["shoppingList"] as? JsonArray)?.mapIndexedNotNull { idx, el ->
            val s = el as? JsonObject ?: return@mapIndexedNotNull null
            val name = s.strOrNull("name") ?: return@mapIndexedNotNull null
            NutritionShoppingItem(
                id = s.strOrNull("id")?.takeIf { it.isNotEmpty() } ?: "shop-${idx + 1}",
                name = name,
                category = s.strOrNull("category")?.takeIf { it.isNotBlank() } ?: "Groceries",
                linkedFoodId = s.strOrNull("linkedFoodId")?.takeIf { it in validFoodIds },
                unit = s.strOrNull("unit")?.takeIf { it.isNotBlank() } ?: "unit",
                buyQuantity = (s.numOrNull("buyQuantity") ?: 0.0).coerceAtLeast(0.0),
                unitPrice = (s.numOrNull("unitPrice") ?: 0.0).coerceAtLeast(0.0),
                notes = s.strOrNull("notes") ?: "",
                purchased = s.boolOrNull("purchased") ?: false,
                inHomeStock = s.boolOrNull("inHomeStock") ?: false,
            )
        } ?: emptyList()

        val activeDayNumber = obj.intOrNull("activeDayNumber")
            ?.takeIf { n -> days.any { it.dayNumber == n } }
            ?: days.first().dayNumber

        val normalizedStartDate = obj.strOrNull("startDate")
            ?.takeIf { DateUtils.parseISODate(it) != null }

        return NutritionPlan(
            schemaVersion = obj.intOrNull("schemaVersion") ?: 1,
            id = obj.strOrNull("id")?.takeIf { it.isNotEmpty() } ?: "plan-${System.currentTimeMillis()}",
            name = obj.strOrNull("name")?.takeIf { it.isNotBlank() } ?: "Imported Nutrition Plan",
            description = obj.strOrNull("description") ?: "",
            currency = obj.strOrNull("currency")?.takeIf { it.isNotBlank() } ?: "EGP",
            dailyCalorieTarget = (obj.numOrNull("dailyCalorieTarget") ?: 3500.0).coerceAtLeast(500.0),
            budgetCap = (obj.numOrNull("budgetCap") ?: 2000.0).coerceAtLeast(0.0),
            activeDayNumber = activeDayNumber,
            startDate = normalizedStartDate,
            foods = foods,
            days = days,
            shoppingList = shoppingList,
        )
    }
}

// ─── Small JsonObject accessor helpers (null-safe, loosely-typed like the TS `unknown` checks) ───

private fun JsonObject.strOrNull(key: String): String? =
    (this[key] as? JsonPrimitive)?.contentOrNull

private fun JsonObject.numOrNull(key: String): Double? =
    (this[key] as? JsonPrimitive)?.doubleOrNull

private fun JsonObject.intOrNull(key: String): Int? =
    (this[key] as? JsonPrimitive)?.intOrNull

private fun JsonObject.boolOrNull(key: String): Boolean? =
    (this[key] as? JsonPrimitive)?.booleanOrNull
