package com.zpro.mobile.data.db.entity

import androidx.room.ColumnInfo
import androidx.room.Entity
import androidx.room.Index
import androidx.room.PrimaryKey
import com.zpro.mobile.data.model.Micronutrients
import com.zpro.mobile.data.model.TrackedFoodItem

/**
 * Mirrors the original `tracked_foods` table. Room generates the CREATE TABLE / CREATE INDEX
 * statements and verifies every @Query against this schema at compile time, so a typo'd column
 * name (the original's biggest footgun with raw SQL strings) is now a build failure, not a
 * runtime null.
 *
 * NOCASE collation on barcode/name/brand reproduces the original's case-insensitive
 * barcode lookups and search without needing `COLLATE NOCASE` spelled out in every query.
 */
@Entity(
    tableName = "tracked_foods",
    indices = [
        Index(value = ["barcode"], name = "idx_tracked_foods_barcode"),
        Index(value = ["name"], name = "idx_tracked_foods_name"),
        Index(value = ["created_at"], name = "idx_tracked_foods_created_at"),
    ],
)
data class TrackedFoodEntity(
    @PrimaryKey(autoGenerate = true)
    @ColumnInfo(name = "id")
    val id: Long = 0,

    @ColumnInfo(name = "barcode", collate = ColumnInfo.NOCASE)
    val barcode: String?,

    @ColumnInfo(name = "name", collate = ColumnInfo.NOCASE)
    val name: String,

    @ColumnInfo(name = "brand", collate = ColumnInfo.NOCASE)
    val brand: String?,

    @ColumnInfo(name = "serving_size", defaultValue = "100")
    val servingSize: Double,

    @ColumnInfo(name = "serving_unit", defaultValue = "جم")
    val servingUnit: String,

    @ColumnInfo(name = "serving_description")
    val servingDescription: String?,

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

    @ColumnInfo(name = "is_user_created", defaultValue = "1")
    val isUserCreated: Boolean,

    @ColumnInfo(name = "created_at")
    val createdAt: String,
) {
    fun toDomain(): TrackedFoodItem = TrackedFoodItem(
        id = id,
        barcode = barcode,
        name = name,
        brand = brand,
        servingSize = servingSize,
        servingUnit = servingUnit,
        servingDescription = servingDescription,
        calories = calories,
        proteinGrams = proteinGrams,
        carbsGrams = carbsGrams,
        fatGrams = fatGrams,
        micronutrients = micronutrients,
        isUserCreated = isUserCreated,
        createdAt = createdAt,
    )

    companion object {
        fun fromDomain(item: TrackedFoodItem): TrackedFoodEntity = TrackedFoodEntity(
            id = item.id,
            barcode = item.barcode?.trim()?.takeIf { it.isNotEmpty() },
            name = item.name.trim(),
            brand = item.brand?.trim()?.takeIf { it.isNotEmpty() },
            servingSize = item.servingSize,
            servingUnit = item.servingUnit,
            servingDescription = item.servingDescription?.trim()?.takeIf { it.isNotEmpty() },
            calories = item.calories,
            proteinGrams = item.proteinGrams,
            carbsGrams = item.carbsGrams,
            fatGrams = item.fatGrams,
            micronutrients = item.micronutrients,
            isUserCreated = item.isUserCreated,
            createdAt = item.createdAt,
        )
    }
}
