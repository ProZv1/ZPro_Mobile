package com.zpro.mobile.data.repository

import com.zpro.mobile.data.db.dao.FoodLogDao
import com.zpro.mobile.data.db.entity.FoodLogEntryEntity
import com.zpro.mobile.data.model.FoodLogEntry
import com.zpro.mobile.data.model.HistoryDayGroup
import com.zpro.mobile.data.model.groupByDay
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map
import javax.inject.Inject
import javax.inject.Singleton

@Singleton
class LogRepository @Inject constructor(
    private val dao: FoodLogDao,
) {
    suspend fun add(entry: FoodLogEntry): FoodLogEntry {
        val id = dao.insert(FoodLogEntryEntity.fromDomain(entry))
        return dao.getById(id)?.toDomain() ?: error("Failed to load inserted FoodLogEntry id=$id")
    }

    suspend fun update(entry: FoodLogEntry): FoodLogEntry {
        dao.update(FoodLogEntryEntity.fromDomain(entry))
        return entry
    }

    suspend fun delete(id: Long) = dao.deleteById(id)

    suspend fun getById(id: Long): FoodLogEntry? = dao.getById(id)?.toDomain()

    fun observeEntriesForDate(dateIso: String): Flow<List<FoodLogEntry>> =
        dao.observeEntriesForDate(dateIso).map { rows -> rows.map { it.toDomain() } }

    fun observeAllEntries(): Flow<List<FoodLogEntry>> =
        dao.observeAllEntries().map { rows -> rows.map { it.toDomain() } }

    suspend fun getAllEntries(): List<FoodLogEntry> = dao.getAllEntries().map { it.toDomain() }

    /** Reactive version of the original's one-shot `getHistoryGroups()`. */
    fun observeHistoryGroups(): Flow<List<HistoryDayGroup>> =
        observeAllEntries().map { it.groupByDay() }

    suspend fun replaceAll(entries: List<FoodLogEntry>) =
        dao.replaceAll(entries.map { FoodLogEntryEntity.fromDomain(it) })
}
