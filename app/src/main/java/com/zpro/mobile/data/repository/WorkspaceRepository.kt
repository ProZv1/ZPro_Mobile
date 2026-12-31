package com.zpro.mobile.data.repository

import android.content.Context
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import com.zpro.mobile.data.model.AppState
import dagger.hilt.android.qualifiers.ApplicationContext
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.serialization.json.Json
import javax.inject.Inject
import javax.inject.Singleton

private val Context.workspaceDataStore by preferencesDataStore(name = "zpro_workspace")

/**
 * Stores the planner/habits/15-day-nutrition-plan `AppState` blob plus any ad-hoc key/value
 * pairs the original kept in the `app_kv` SQLite table under key `zpro_workspace_state_v3`.
 *
 * Swapped to Jetpack DataStore rather than a Room KV table: DataStore already guarantees
 * atomic, non-blocking reads/writes via Flow and a single transactional file, which is exactly
 * what the original's `INSERT ... ON CONFLICT DO UPDATE` dance around `app_kv` was emulating
 * by hand on top of SQLite.
 */
@Singleton
class WorkspaceRepository @Inject constructor(
    @ApplicationContext private val context: Context,
) {
    private val json = Json { ignoreUnknownKeys = true }
    private val stateKey = stringPreferencesKey("zpro_workspace_state_v3")

    /**
     * Phase 5's five screens each mutate their own slice of this one shared `AppState` blob
     * (Planner writes tables, Habits writes habits, etc.) independently, through their own
     * ViewModels. A naive "load, modify, save" from two screens racing would silently drop
     * whichever write lost the race — DataStore guarantees each individual read/write is atomic,
     * but not a read-then-write pair across two calls. This mutex plus [updateAppState] closes
     * that gap cheaply without needing a single god ViewModel to own all app state.
     */
    private val updateMutex = Mutex()

    val appState: Flow<AppState?> = context.workspaceDataStore.data.map { prefs ->
        prefs[stateKey]?.let { raw -> runCatching { json.decodeFromString<AppState>(raw) }.getOrNull() }
    }

    /** One-shot load; callers that want live updates should collect [appState] instead. */
    suspend fun loadAppState(): AppState? = appState.first()

    suspend fun saveAppState(state: AppState) {
        val encoded = json.encodeToString(AppState.serializer(), state)
        context.workspaceDataStore.edit { prefs -> prefs[stateKey] = encoded }
    }

    /** Atomically loads the current state (or [default] if none saved yet), applies [transform], and saves it. */
    suspend fun updateAppState(default: () -> AppState, transform: (AppState) -> AppState): AppState =
        updateMutex.withLock {
            val current = loadAppState() ?: default()
            val next = transform(current)
            saveAppState(next)
            next
        }

    suspend fun clearWorkspace() {
        context.workspaceDataStore.edit { prefs -> prefs.remove(stateKey) }
    }

    suspend fun getKV(key: String): String? =
        context.workspaceDataStore.data.map { it[stringPreferencesKey(key)] }.first()

    suspend fun setKV(key: String, value: String) {
        context.workspaceDataStore.edit { prefs -> prefs[stringPreferencesKey(key)] = value }
    }
}
