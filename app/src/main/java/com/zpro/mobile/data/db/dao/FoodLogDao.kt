package com.zpro.mobile.data.db.dao

import androidx.room.Dao
import androidx.room.Delete
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query
import androidx.room.Transaction
import androidx.room.Update
import com.zpro.mobile.data.db.entity.FoodLogEntryEntity
import kotlinx.coroutines.flow.Flow

@Dao
interface FoodLogDao {

    @Insert
    suspend fun insert(entry: FoodLogEntryEntity): Long

    @Update
    suspend fun update(entry: FoodLogEntryEntity)

    @Delete
    suspend fun delete(entry: FoodLogEntryEntity)

    @Query("DELETE FROM food_log_entries WHERE id = :id")
    suspend fun deleteById(id: Long)

    @Query("SELECT * FROM food_log_entries WHERE id = :id LIMIT 1")
    suspend fun getById(id: Long): FoodLogEntryEntity?

    @Query("SELECT * FROM food_log_entries WHERE log_date = :dateIso ORDER BY logged_at DESC, id DESC")
    fun observeEntriesForDate(dateIso: String): Flow<List<FoodLogEntryEntity>>

    @Query("SELECT * FROM food_log_entries ORDER BY log_date DESC, logged_at DESC, id DESC")
    fun observeAllEntries(): Flow<List<FoodLogEntryEntity>>

    @Query("SELECT * FROM food_log_entries ORDER BY log_date DESC, logged_at DESC, id DESC")
    suspend fun getAllEntries(): List<FoodLogEntryEntity>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertAll(entries: List<FoodLogEntryEntity>)

    @Query("DELETE FROM food_log_entries")
    suspend fun deleteAll()

    @Transaction
    suspend fun replaceAll(entries: List<FoodLogEntryEntity>) {
        deleteAll()
        insertAll(entries)
    }
}
