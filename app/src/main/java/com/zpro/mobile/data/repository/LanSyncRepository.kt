package com.zpro.mobile.data.repository

import android.content.Context
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import com.zpro.mobile.data.model.LanSyncConfig
import dagger.hilt.android.qualifiers.ApplicationContext
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.map
import kotlinx.serialization.json.Json
import java.util.UUID
import javax.inject.Inject
import javax.inject.Singleton

private val Context.lanSyncDataStore by preferencesDataStore(name = "zpro_lan_sync")

/** Pairing config and this phone's stable client id. */
@Singleton
class LanSyncRepository @Inject constructor(
    @ApplicationContext private val context: Context,
) {
    private val json = Json { ignoreUnknownKeys = true }
    private val configKey = stringPreferencesKey("config")
    private val clientIdKey = stringPreferencesKey("client_id")

    val config: Flow<LanSyncConfig?> = context.lanSyncDataStore.data.map { prefs ->
        prefs[configKey]?.let { raw -> runCatching { json.decodeFromString(LanSyncConfig.serializer(), raw) }.getOrNull() }
    }

    suspend fun load(): LanSyncConfig? = config.first()

    suspend fun save(value: LanSyncConfig) {
        context.lanSyncDataStore.edit { it[configKey] = json.encodeToString(LanSyncConfig.serializer(), value) }
    }

    suspend fun clear() {
        context.lanSyncDataStore.edit { it.remove(configKey) }
    }

    suspend fun clientId(): String {
        val prefs = context.lanSyncDataStore.edit { p ->
            if (p[clientIdKey] == null) p[clientIdKey] = "zpro-mob-${UUID.randomUUID()}"
        }
        return prefs[clientIdKey]!!
    }
}
