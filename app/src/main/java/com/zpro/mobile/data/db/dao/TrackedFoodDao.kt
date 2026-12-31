package com.zpro.mobile.data.db.dao

import androidx.room.Dao
import androidx.room.Delete
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query
import androidx.room.Transaction
import androidx.room.Update
import com.zpro.mobile.data.db.entity.TrackedFoodEntity
import kotlinx.coroutines.flow.Flow

/**
 * Compile-time checked equivalent of the original hand-written SQL in `FoodRepository`.
 * Search/list/recent queries are exposed as `Flow` so UI observing the food library updates
 * automatically after an insert/update/delete, instead of each screen having to manually
 * re-fetch after every mutation as the original promise-based API required.
 */
@Dao
interface TrackedFoodDao {

    @Query("SELECT * FROM tracked_foods WHERE barcode = :barcode COLLATE NOCASE LIMIT 1")
    suspend fun findByBarcode(barcode: String): TrackedFoodEntity?

    @Query("SELECT * FROM tracked_foods WHERE id = :id LIMIT 1")
    suspend fun getById(id: Long): TrackedFoodEntity?

    @Query("SELECT * FROM tracked_foods WHERE id = :id LIMIT 1")
    fun observeById(id: Long): Flow<TrackedFoodEntity?>

    @Query(
        """
        SELECT * FROM tracked_foods
        WHERE :query = ''
           OR name LIKE '%' || :query || '%' COLLATE NOCASE
           OR brand LIKE '%' || :query || '%' COLLATE NOCASE
           OR barcode LIKE '%' || :query || '%' COLLATE NOCASE
        ORDER BY
          CASE WHEN :query = '' THEN created_at END DESC,
          CASE WHEN :query != '' THEN name END COLLATE NOCASE ASC
        LIMIT :limit
        """,
    )
    fun observeSearch(query: String, limit: Int = 30): Flow<List<TrackedFoodEntity>>

    @Query("SELECT * FROM tracked_foods ORDER BY created_at DESC, id DESC LIMIT :limit")
    fun observeRecent(limit: Int = 20): Flow<List<TrackedFoodEntity>>

    @Query("SELECT * FROM tracked_foods ORDER BY name COLLATE NOCASE ASC")
    fun observeAllAlphabetical(): Flow<List<TrackedFoodEntity>>

    @Query("SELECT COUNT(*) FROM tracked_foods")
    suspend fun count(): Int

    @Insert(onConflict = OnConflictStrategy.ABORT)
    suspend fun insert(food: TrackedFoodEntity): Long

    @Update
    suspend fun update(food: TrackedFoodEntity)

    @Delete
    suspend fun delete(food: TrackedFoodEntity)

    @Query("DELETE FROM tracked_foods WHERE id = :id")
    suspend fun deleteById(id: Long)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertAll(foods: List<TrackedFoodEntity>)

    @Query("DELETE FROM tracked_foods")
    suspend fun deleteAll()

    /**
     * Insert-or-update keyed on barcode, matching the original `FoodRepository.upsert`:
     * a non-empty barcode that already exists on another row updates that row instead of
     * inserting a duplicate. Wrapped in @Transaction so the find-then-write is atomic.
     */
    @Transaction
    suspend fun upsertByBarcode(food: TrackedFoodEntity): Long {
        val targetId = food.barcode
            ?.let { findByBarcode(it) }
            ?.takeIf { it.id != food.id }
            ?.id
            ?: food.id.takeIf { it != 0L }

        return if (targetId != null) {
            update(food.copy(id = targetId))
            targetId
        } else {
            insert(food.copy(id = 0))
        }
    }

    @Transaction
    suspend fun replaceAll(foods: List<TrackedFoodEntity>) {
        deleteAll()
        insertAll(foods)
    }
}
