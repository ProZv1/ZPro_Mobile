package com.zpro.mobile.data.db.entity

import androidx.room.ColumnInfo
import androidx.room.Entity
import androidx.room.PrimaryKey
import com.zpro.mobile.data.model.DailyMacroGoal

/** Singleton row (id is always 1) — Room doesn't need a CHECK constraint since
 *  [com.zpro.mobile.data.dao.DailyMacroGoalDao] never inserts any other id. */
@Entity(tableName = "daily_macro_goal")
data class DailyMacroGoalEntity(
    @PrimaryKey
    @ColumnInfo(name = "id")
    val id: Int = 1,

    @ColumnInfo(name = "calorie_goal")
    val calorieGoal: Double,

    @ColumnInfo(name = "protein_goal_grams")
    val proteinGoalGrams: Double,

    @ColumnInfo(name = "carbs_goal_grams")
    val carbsGoalGrams: Double,

    @ColumnInfo(name = "fat_goal_grams")
    val fatGoalGrams: Double,

    @ColumnInfo(name = "updated_at")
    val updatedAt: String,
) {
    fun toDomain(): DailyMacroGoal = DailyMacroGoal(
        id = id,
        calorieGoal = calorieGoal,
        proteinGoalGrams = proteinGoalGrams,
        carbsGoalGrams = carbsGoalGrams,
        fatGoalGrams = fatGoalGrams,
        updatedAt = updatedAt,
    )

    companion object {
        fun fromDomain(g: DailyMacroGoal): DailyMacroGoalEntity = DailyMacroGoalEntity(
            id = 1,
            calorieGoal = g.calorieGoal,
            proteinGoalGrams = g.proteinGoalGrams,
            carbsGoalGrams = g.carbsGoalGrams,
            fatGoalGrams = g.fatGoalGrams,
            updatedAt = g.updatedAt,
        )
    }
}

/**
 * Free-form key/value table, kept only for parity with any values the original stored this way
 * beyond the workspace blob. New code should prefer DataStore (see [com.zpro.mobile.data.repository.WorkspaceRepository])
 * for simple values and this table only for ad-hoc string blobs read by key.
 */
@Entity(tableName = "app_kv")
data class AppKvEntity(
    @PrimaryKey
    @ColumnInfo(name = "key")
    val key: String,

    @ColumnInfo(name = "value")
    val value: String,

    @ColumnInfo(name = "updated_at")
    val updatedAt: String,
)
