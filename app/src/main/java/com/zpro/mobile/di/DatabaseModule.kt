package com.zpro.mobile.di

import android.content.Context
import androidx.room.Room
import androidx.room.RoomDatabase
import com.zpro.mobile.data.db.DATABASE_NAME
import com.zpro.mobile.data.db.ZProDatabase
import com.zpro.mobile.data.db.dao.AppKvDao
import com.zpro.mobile.data.db.dao.DailyMacroGoalDao
import com.zpro.mobile.data.db.dao.FoodLogDao
import com.zpro.mobile.data.db.dao.TrackedFoodDao
import dagger.Module
import dagger.Provides
import dagger.hilt.InstallIn
import dagger.hilt.android.qualifiers.ApplicationContext
import dagger.hilt.components.SingletonComponent
import javax.inject.Singleton

@Module
@InstallIn(SingletonComponent::class)
object DatabaseModule {

    @Provides
    @Singleton
    fun provideDatabase(@ApplicationContext context: Context): ZProDatabase =
        Room.databaseBuilder(context, ZProDatabase::class.java, DATABASE_NAME)
            .setJournalMode(RoomDatabase.JournalMode.WRITE_AHEAD_LOGGING)
            // Phase 1 ships schema v1 only; bump SCHEMA_VERSION + add a real Migration()
            // before this app ever reaches users with existing data.
            .fallbackToDestructiveMigrationOnDowngrade()
            .build()

    @Provides
    fun provideTrackedFoodDao(db: ZProDatabase): TrackedFoodDao = db.trackedFoodDao()

    @Provides
    fun provideFoodLogDao(db: ZProDatabase): FoodLogDao = db.foodLogDao()

    @Provides
    fun provideDailyMacroGoalDao(db: ZProDatabase): DailyMacroGoalDao = db.dailyMacroGoalDao()

    @Provides
    fun provideAppKvDao(db: ZProDatabase): AppKvDao = db.appKvDao()
}
