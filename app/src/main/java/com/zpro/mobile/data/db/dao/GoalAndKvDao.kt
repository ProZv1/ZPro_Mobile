package com.zpro.mobile.data.db.dao

import androidx.room.Dao
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query
import androidx.room.Upsert
import com.zpro.mobile.data.db.entity.AppKvEntity
import com.zpro.mobile.data.db.entity.DailyMacroGoalEntity
import kotlinx.coroutines.flow.Flow

@Dao
interface DailyMacroGoalDao {
    @Query("SELECT * FROM daily_macro_goal WHERE id = 1 LIMIT 1")
    suspend fun get(): DailyMacroGoalEntity?

    @Query("SELECT * FROM daily_macro_goal WHERE id = 1 LIMIT 1")
    fun observe(): Flow<DailyMacroGoalEntity?>

    /** @Upsert does the INSERT ... ON CONFLICT DO UPDATE in one call via Room's primary key match. */
    @Upsert
    suspend fun upsert(goal: DailyMacroGoalEntity)
}

/**
 * Free-form key/value store. Kept for parity with the original `app_kv` table; new simple
 * values should go through `androidx.datastore` (see WorkspaceRepository) instead.
 */
@Dao
interface AppKvDao {
    @Query("SELECT value FROM app_kv WHERE `key` = :key")
    suspend fun get(key: String): String?

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun set(entry: AppKvEntity)

    @Query("DELETE FROM app_kv WHERE `key` = :key")
    suspend fun delete(key: String)
}
