package com.zpro.mobile.data.repository

import com.zpro.mobile.data.db.dao.DailyMacroGoalDao
import com.zpro.mobile.data.db.entity.DailyMacroGoalEntity
import com.zpro.mobile.data.model.DailyMacroGoal
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map
import java.time.Instant
import javax.inject.Inject
import javax.inject.Singleton

/** Mirrors the original's `DEFAULT_DAILY_MACRO_GOAL` seed constant exactly. */
private object GoalDefaults {
    const val CALORIES = 3500.0
    const val PROTEIN_G = 165.0
    const val CARBS_G = 440.0
    const val FAT_G = 115.0
}

@Singleton
class GoalRepository @Inject constructor(
    private val dao: DailyMacroGoalDao,
) {
    fun observe(): Flow<DailyMacroGoal> = dao.observe().map { it?.toDomain() ?: defaultGoal() }

    suspend fun ensureSeeded(): DailyMacroGoal {
        dao.get()?.let { return it.toDomain() }
        val seeded = defaultGoal()
        dao.upsert(DailyMacroGoalEntity.fromDomain(seeded))
        return seeded
    }

    suspend fun updateGoal(
        calorieGoal: Double,
        proteinGoalGrams: Double,
        carbsGoalGrams: Double,
        fatGoalGrams: Double,
    ): DailyMacroGoal {
        val safe = DailyMacroGoal(
            id = 1,
            calorieGoal = calorieGoal.takeIf { it.isFinite() }?.coerceAtLeast(500.0) ?: GoalDefaults.CALORIES,
            proteinGoalGrams = proteinGoalGrams.takeIf { it.isFinite() }?.coerceAtLeast(10.0) ?: GoalDefaults.PROTEIN_G,
            carbsGoalGrams = carbsGoalGrams.takeIf { it.isFinite() }?.coerceAtLeast(10.0) ?: GoalDefaults.CARBS_G,
            fatGoalGrams = fatGoalGrams.takeIf { it.isFinite() }?.coerceAtLeast(10.0) ?: GoalDefaults.FAT_G,
            updatedAt = Instant.now().toString(),
        )
        dao.upsert(DailyMacroGoalEntity.fromDomain(safe))
        return safe
    }

    private fun defaultGoal() = DailyMacroGoal(
        id = 1,
        calorieGoal = GoalDefaults.CALORIES,
        proteinGoalGrams = GoalDefaults.PROTEIN_G,
        carbsGoalGrams = GoalDefaults.CARBS_G,
        fatGoalGrams = GoalDefaults.FAT_G,
        updatedAt = Instant.now().toString(),
    )
}
