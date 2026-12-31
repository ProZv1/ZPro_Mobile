package com.zpro.mobile.data.db

import androidx.room.Database
import androidx.room.RoomDatabase
import androidx.room.TypeConverters
import com.zpro.mobile.data.db.dao.AppKvDao
import com.zpro.mobile.data.db.dao.DailyMacroGoalDao
import com.zpro.mobile.data.db.dao.FoodLogDao
import com.zpro.mobile.data.db.dao.TrackedFoodDao
import com.zpro.mobile.data.db.entity.AppKvEntity
import com.zpro.mobile.data.db.entity.DailyMacroGoalEntity
import com.zpro.mobile.data.db.entity.FoodLogEntryEntity
import com.zpro.mobile.data.db.entity.TrackedFoodEntity

const val DATABASE_NAME = "zpro_mobile.db"
const val SCHEMA_VERSION = 1

/**
 * Room opens this once per process (see AppModule's @Singleton provider) with WAL enabled by
 * default on API 26+. That replaces the original's manual `dbInstancePromise` singleton-memoization
 * pattern and the hand-written `PRAGMA journal_mode = WAL;` — Room/SQLite handles both for us,
 * and `openHelperFactory`/`fallbackToDestructiveMigrationOnDowngrade` give us a real migration
 * story instead of `CREATE TABLE IF NOT EXISTS` forever.
 */
@Database(
    entities = [
        TrackedFoodEntity::class,
        FoodLogEntryEntity::class,
        DailyMacroGoalEntity::class,
        AppKvEntity::class,
    ],
    version = SCHEMA_VERSION,
    exportSchema = true,
)
@TypeConverters(Converters::class)
abstract class ZProDatabase : RoomDatabase() {
    abstract fun trackedFoodDao(): TrackedFoodDao
    abstract fun foodLogDao(): FoodLogDao
    abstract fun dailyMacroGoalDao(): DailyMacroGoalDao
    abstract fun appKvDao(): AppKvDao
}
