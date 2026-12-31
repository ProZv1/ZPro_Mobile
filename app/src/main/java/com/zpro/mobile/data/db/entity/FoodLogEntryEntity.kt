package com.zpro.mobile.data.db.entity

import androidx.room.ColumnInfo
import androidx.room.Entity
import androidx.room.Index
import androidx.room.PrimaryKey
import com.zpro.mobile.data.model.FoodLogEntry
import com.zpro.mobile.data.model.MealType
import com.zpro.mobile.data.model.Micronutrients

@Entity(
    tableName = "food_log_entries",
    indices = [
        Index(value = ["log_date", "logged_at"], name = "idx_food_log_date_time"),
    ],
)
data class FoodLogEntryEntity(
    @PrimaryKey(autoGenerate = true)
    @ColumnInfo(name = "id")
    val id: Long = 0,

    @ColumnInfo(name = "food_id")
    val foodId: Long?,

    @ColumnInfo(name = "log_date")
    val logDate: String,

    @ColumnInfo(name = "logged_at")
    val loggedAt: String,

    @ColumnInfo(name = "meal_type")
    val mealType: MealType,

    @ColumnInfo(name = "name")
    val name: String,

    @ColumnInfo(name = "quantity")
    val quantity: Double,

    @ColumnInfo(name = "serving_unit")
    val servingUnit: String,

    @ColumnInfo(name = "serving_size", defaultValue = "100")
    val servingSize: Double,

    @ColumnInfo(name = "calories")
    val calories: Double,

    @ColumnInfo(name = "protein_grams")
    val proteinGrams: Double,

    @ColumnInfo(name = "carbs_grams")
    val carbsGrams: Double,

    @ColumnInfo(name = "fat_grams")
    val fatGrams: Double,

    @ColumnInfo(name = "micronutrients")
    val micronutrients: Micronutrients?,
) {
    fun toDomain(): FoodLogEntry = FoodLogEntry(
        id = id,
        foodId = foodId,
        logDate = logDate,
        loggedAt = loggedAt,
        mealType = mealType,
        name = name,
        quantity = quantity,
        servingUnit = servingUnit,
        servingSize = servingSize,
        calories = calories,
        proteinGrams = proteinGrams,
        carbsGrams = carbsGrams,
        fatGrams = fatGrams,
        micronutrients = micronutrients,
    )

    companion object {
        fun fromDomain(e: FoodLogEntry): FoodLogEntryEntity = FoodLogEntryEntity(
            id = e.id,
            foodId = e.foodId,
            logDate = e.logDate,
            loggedAt = e.loggedAt,
            mealType = e.mealType,
            name = e.name,
            quantity = e.quantity,
            servingUnit = e.servingUnit,
            servingSize = e.servingSize,
            calories = e.calories,
            proteinGrams = e.proteinGrams,
            carbsGrams = e.carbsGrams,
            fatGrams = e.fatGrams,
            micronutrients = e.micronutrients,
        )
    }
}
