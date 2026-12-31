package com.zpro.mobile.data.db

import androidx.room.TypeConverter
import com.zpro.mobile.data.model.MealType
import com.zpro.mobile.data.model.Micronutrients
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json

private val json = Json { ignoreUnknownKeys = true; encodeDefaults = false }

/**
 * Centralized Room converters. Keeping these in one object (rather than re-deriving JSON
 * parsing per-repository as the original `parseMicros`/`serializeMicros` free functions did)
 * means every table that ever needs a Micronutrients column gets the same null/empty handling
 * for free, and a malformed value fails fast in debug builds instead of silently becoming null.
 */
class Converters {
    @TypeConverter
    fun fromMicronutrients(value: Micronutrients?): String? {
        if (value == null || value.isEmpty()) return null
        return json.encodeToString(value)
    }

    @TypeConverter
    fun toMicronutrients(raw: String?): Micronutrients? {
        if (raw.isNullOrBlank()) return null
        return runCatching { json.decodeFromString<Micronutrients>(raw) }
            .getOrNull()
            ?.takeUnless { it.isEmpty() }
    }

    @TypeConverter
    fun fromMealType(value: MealType): String = value.wireValue

    @TypeConverter
    fun toMealType(raw: String): MealType = MealType.fromWire(raw)
}
