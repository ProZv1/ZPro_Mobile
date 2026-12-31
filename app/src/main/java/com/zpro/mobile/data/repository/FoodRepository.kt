package com.zpro.mobile.data.repository

import com.zpro.mobile.data.db.dao.TrackedFoodDao
import com.zpro.mobile.data.db.entity.TrackedFoodEntity
import com.zpro.mobile.data.model.TrackedFoodItem
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map
import java.time.Instant
import javax.inject.Inject
import javax.inject.Singleton

/**
 * Offline barcode + OCR + manual "all foods" library. Search/list methods return `Flow` so the
 * nutrition screens recompose automatically on insert/update/delete — the original required each
 * screen to manually re-await the repository call after every mutation.
 */
@Singleton
class FoodRepository @Inject constructor(
    private val dao: TrackedFoodDao,
) {
    suspend fun findByBarcode(barcode: String): TrackedFoodItem? {
        val trimmed = barcode.trim()
        if (trimmed.isEmpty()) return null
        return dao.findByBarcode(trimmed)?.toDomain()
    }

    suspend fun getById(id: Long): TrackedFoodItem? = dao.getById(id)?.toDomain()

    fun observeSearch(query: String, limit: Int = 30): Flow<List<TrackedFoodItem>> =
        dao.observeSearch(query.trim(), limit).map { rows -> rows.map { it.toDomain() } }

    fun observeRecent(limit: Int = 20): Flow<List<TrackedFoodItem>> =
        dao.observeRecent(limit).map { rows -> rows.map { it.toDomain() } }

    fun observeAllAlphabetical(): Flow<List<TrackedFoodItem>> =
        dao.observeAllAlphabetical().map { rows -> rows.map { it.toDomain() } }

    suspend fun count(): Int = dao.count()

    /**
     * Insert-or-update keyed on barcode: a non-empty barcode matching another row updates that
     * row instead of creating a duplicate (parity with the original `FoodRepository.upsert`).
     */
    suspend fun upsert(item: TrackedFoodItem): TrackedFoodItem {
        val withDefaults = item.copy(
            servingUnit = item.servingUnit.trim().ifEmpty { "جم" },
            createdAt = item.createdAt.ifEmpty { Instant.now().toString() },
        )
        val id = dao.upsertByBarcode(TrackedFoodEntity.fromDomain(withDefaults))
        return dao.getById(id)?.toDomain()
            ?: error("Failed to read inserted/updated TrackedFoodItem id=$id")
    }

    suspend fun delete(id: Long) = dao.deleteById(id)

    suspend fun seedIfEmpty(items: List<TrackedFoodItem>) {
        if (items.isEmpty() || dao.count() > 0) return
        val now = Instant.now().toString()
        dao.insertAll(items.map { TrackedFoodEntity.fromDomain(it.copy(createdAt = it.createdAt.ifEmpty { now })) })
    }

    suspend fun replaceAll(items: List<TrackedFoodItem>) =
        dao.replaceAll(items.map { TrackedFoodEntity.fromDomain(it) })
}
