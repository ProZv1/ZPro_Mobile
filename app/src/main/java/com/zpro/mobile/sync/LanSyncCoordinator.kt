package com.zpro.mobile.sync

import com.zpro.mobile.data.model.AppState
import com.zpro.mobile.data.model.LanPairingPayload
import com.zpro.mobile.data.model.LanSyncActionResult
import com.zpro.mobile.data.model.LanSyncActionStatus
import com.zpro.mobile.data.model.LanSyncConfig
import com.zpro.mobile.data.model.LanSyncConflict
import com.zpro.mobile.data.model.LanSyncInfo
import com.zpro.mobile.data.model.LanSyncRemoteBundle
import com.zpro.mobile.data.model.MobileTrackerSnapshot
import com.zpro.mobile.data.repository.FoodRepository
import com.zpro.mobile.data.repository.GoalRepository
import com.zpro.mobile.data.repository.LanSyncRepository
import com.zpro.mobile.data.repository.LogRepository
import com.zpro.mobile.data.repository.WorkspaceRepository
import com.zpro.mobile.data.seed.createDefaultAppState
import com.zpro.mobile.util.DateUtils
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.serialization.builtins.ListSerializer
import kotlinx.serialization.json.Json
import java.time.Instant
import javax.inject.Inject
import javax.inject.Singleton

/**
 * Ported from `SyncContext.tsx`. Change detection compares each side with its own hash from the
 * last sync (`lastLocalHash` for the phone, `lastSyncedHash` for Desktop), so it doesn't depend on
 * the two apps hashing identically. The phone hash also covers foods, logs and the goal.
 */
@Singleton
class LanSyncCoordinator @Inject constructor(
    private val service: LanSyncService,
    private val syncRepository: LanSyncRepository,
    private val workspaceRepository: WorkspaceRepository,
    private val foodRepository: FoodRepository,
    private val logRepository: LogRepository,
    private val goalRepository: GoalRepository,
) {
    private val mutex = Mutex()

    private data class Local(val state: AppState, val tracker: MobileTrackerSnapshot, val hash: String)

    private suspend fun local(): Local {
        val state = workspaceRepository.loadAppState() ?: createDefaultAppState()
        val tracker = MobileTrackerSnapshot(
            foods = foodRepository.observeAllAlphabetical().first(),
            logEntries = logRepository.getAllEntries(),
            dailyGoal = goalRepository.ensureSeeded(),
        )
        return Local(state, tracker, hashOf(state, tracker))
    }

    private fun hashOf(state: AppState, tracker: MobileTrackerSnapshot): String {
        val stable = tracker.copy(
            foods = tracker.foods.sortedBy { it.id },
            logEntries = tracker.logEntries.sortedBy { it.id },
        )
        return service.computeWorkspaceContentHash(state) +
            service.sha256Hex(Json.encodeToString(MobileTrackerSnapshot.serializer(), stable))
    }

    suspend fun hasLocalChanges(): Boolean = local().hash != syncRepository.load()?.lastLocalHash

    // ─── Pairing ──────────────────────────────────────────────────────────────

    suspend fun pair(payload: LanPairingPayload): LanSyncActionResult = guarded {
        val (host, info) = service.probeDesktopHosts(payload.hosts, payload.port, payload.token, syncRepository.clientId())
        syncRepository.save(
            LanSyncConfig(
                host = host,
                fallbackHosts = payload.hosts.filter { it != host },
                port = payload.port,
                token = payload.token,
                deviceId = info.deviceId,
                deviceName = info.deviceName,
                autoSync = true,
                lastRemoteRevision = info.revision,
            ),
        )
        ok(LanSyncActionStatus.SYNCED, "Paired with ${info.deviceName} ($host:${payload.port})")
    }

    suspend fun unpair() = mutex.withLock { syncRepository.clear() }

    suspend fun setAutoSync(enabled: Boolean) = mutex.withLock {
        syncRepository.load()?.let { syncRepository.save(it.copy(autoSync = enabled)) }
        Unit
    }

    // ─── Actions ──────────────────────────────────────────────────────────────

    suspend fun testConnection(): LanSyncActionResult = paired { config, clientId ->
        val (active, info) = probe(config, clientId)
        syncRepository.save(active.copy(deviceName = info.deviceName))
        ok(LanSyncActionStatus.SYNCED, "Connected to ${info.deviceName} (${active.host}:${active.port}) · Rev #${info.revision}")
    }

    suspend fun syncNow(): LanSyncActionResult = paired { config, clientId ->
        val (active, info) = probe(config, clientId)
        val local = local()

        if (info.hasState == false || info.contentHash.isBlank()) {
            return@paired push(active, clientId, local, baseHash = null, force = true)
        }

        val syncedBefore = active.lastLocalHash != null && active.lastSyncedHash != null
        val localChanged = local.hash != active.lastLocalHash
        val remoteChanged = info.contentHash != active.lastSyncedHash
        val identical = service.computeWorkspaceContentHash(local.state) == info.contentHash &&
            info.summary.foods == local.tracker.foods.size &&
            info.summary.logs == local.tracker.logEntries.size

        when {
            syncedBefore && !localChanged && !remoteChanged -> upToDate(active, info, local)
            syncedBefore && !localChanged -> {
                val bundle = service.pullDesktopState(active, clientId, local.state)
                apply(active, bundle, expectedLocalHash = local.hash)
            }
            syncedBefore && !remoteChanged ->
                push(active, clientId, local, baseHash = active.lastSyncedHash, force = false)
            identical -> upToDate(active, info, local)
            else -> conflict(active, clientId, local)
        }
    }

    suspend fun pull(): LanSyncActionResult = paired { config, clientId ->
        val (active, _) = probe(config, clientId)
        apply(active, service.pullDesktopState(active, clientId, local().state), expectedLocalHash = null)
    }

    suspend fun push(force: Boolean): LanSyncActionResult = paired { config, clientId ->
        val (active, _) = probe(config, clientId)
        push(active, clientId, local(), baseHash = active.lastSyncedHash, force = force)
    }

    /** "Use Desktop" on a conflict. "Use Mobile" is `push(force = true)`. */
    suspend fun applyDesktopCopy(conflict: LanSyncConflict): LanSyncActionResult = paired { config, _ ->
        applyRemote(conflict.desktopState, conflict.desktopMobileTracker, expectedLocalHash = null)
        remember(config, conflict.desktopHash, local().hash)
        ok(LanSyncActionStatus.PULLED, "Applied Desktop workspace (${conflict.desktopDeviceName}).")
    }

    // ─── Internals (called with the mutex held) ───────────────────────────────

    private suspend fun probe(config: LanSyncConfig, clientId: String): Pair<LanSyncConfig, LanSyncInfo> {
        val hosts = listOf(config.host) + config.fallbackHosts
        val (host, info) = service.probeDesktopHosts(hosts, config.port, config.token, clientId)
        // Keep every known address when the reachable one changes.
        return config.copy(host = host, fallbackHosts = hosts.filter { it != host }.distinct()) to info
    }

    private suspend fun remember(config: LanSyncConfig, remoteHash: String, localHash: String, revision: Int? = null) {
        syncRepository.save(
            config.copy(
                lastSyncAt = Instant.now().toString(),
                lastSyncedHash = remoteHash,
                lastLocalHash = localHash,
                lastRemoteRevision = revision ?: config.lastRemoteRevision,
            ),
        )
    }

    private suspend fun upToDate(config: LanSyncConfig, info: LanSyncInfo, local: Local): LanSyncActionResult {
        remember(config, info.contentHash, local.hash, info.revision)
        return ok(LanSyncActionStatus.NOOP, "Already up to date with ${info.deviceName}.")
    }

    private suspend fun push(
        config: LanSyncConfig,
        clientId: String,
        local: Local,
        baseHash: String?,
        force: Boolean,
    ): LanSyncActionResult {
        val res = service.pushMobileState(config, clientId, local.state, local.tracker, baseHash, force)
        if (res.conflict) return conflict(config, clientId, local)
        val remoteHash = res.meta?.contentHash?.ifBlank { null }
            ?: service.fetchDesktopInfo(config.host, config.port, config.token, clientId).contentHash
        // The hash of what was sent, so edits made during the request still count as changes.
        remember(config, remoteHash, local.hash, res.meta?.revision)
        return ok(LanSyncActionStatus.PUSHED, "Pushed workspace to ${config.deviceName}.")
    }

    private suspend fun conflict(config: LanSyncConfig, clientId: String, local: Local): LanSyncActionResult {
        val bundle = service.pullDesktopState(config, clientId, local.state)
        val desktop = bundle.state ?: return failure("Unable to compare with the Desktop workspace.")
        val emptyTracker = local.tracker.copy(foods = emptyList(), logEntries = emptyList())
        return LanSyncActionResult(
            ok = false,
            status = LanSyncActionStatus.CONFLICT,
            message = "Desktop and Mobile workspaces differ. Choose which copy to keep.",
            conflict = LanSyncConflict(
                detectedAt = Instant.now().toString(),
                localUpdatedAt = "", // the app doesn't record when local data last changed
                localHash = local.hash,
                localSummary = service.summarizeLocalWorkspace(local.state, local.tracker),
                desktopUpdatedAt = bundle.meta.updatedAt,
                desktopHash = bundle.meta.contentHash,
                desktopDeviceName = bundle.meta.deviceName,
                desktopSummary = service.summarizeLocalWorkspace(desktop, bundle.mobileTracker ?: emptyTracker),
                desktopState = desktop,
                desktopMobileTracker = bundle.mobileTracker,
            ),
        )
    }

    private suspend fun apply(
        config: LanSyncConfig,
        bundle: LanSyncRemoteBundle,
        expectedLocalHash: String?,
    ): LanSyncActionResult {
        val remote = bundle.state ?: return failure("Desktop has no saved workspace yet. Push from Mobile first.")
        if (!applyRemote(remote, bundle.mobileTracker, expectedLocalHash)) {
            return failure("The phone changed while syncing. Tap Sync Now again.")
        }
        remember(config, bundle.meta.contentHash, local().hash, bundle.meta.revision)
        return ok(LanSyncActionStatus.PULLED, "Pulled workspace from ${bundle.meta.deviceName} (Rev #${bundle.meta.revision}).")
    }

    /** Returns false, changing nothing, if the phone no longer matches [expectedLocalHash]. */
    private suspend fun applyRemote(remote: AppState, tracker: MobileTrackerSnapshot?, expectedLocalHash: String?): Boolean {
        val before = local()
        if (expectedLocalHash != null && before.hash != expectedLocalHash) return false

        var applied = false
        workspaceRepository.updateAppState(::createDefaultAppState) { current ->
            // Re-checked inside the lock so an edit made a moment ago isn't overwritten.
            if (expectedLocalHash != null && hashOf(current, before.tracker) != expectedLocalHash) {
                current
            } else {
                applied = true
                val today = DateUtils.getTodayISO()
                remote.copy(
                    activeTab = current.activeTab,
                    selectedFocusDate = current.selectedFocusDate,
                    tables = remote.tables.map { DateUtils.rollForwardDeadlinesTable(it, today) },
                )
            }
        }
        if (!applied) return false

        // The original's rule: only replace foods/logs if the phone has none, or Desktop has more logs.
        if (tracker != null &&
            ((tracker.foods.isNotEmpty() && before.tracker.foods.isEmpty()) ||
                tracker.logEntries.size > before.tracker.logEntries.size)
        ) {
            foodRepository.replaceAll(tracker.foods)
            logRepository.replaceAll(tracker.logEntries)
            val goal = tracker.dailyGoal
            goalRepository.updateGoal(goal.calorieGoal, goal.proteinGoalGrams, goal.carbsGoalGrams, goal.fatGoalGrams)
        }
        return true
    }

    private suspend fun paired(
        block: suspend (LanSyncConfig, String) -> LanSyncActionResult,
    ): LanSyncActionResult = guarded {
        val config = syncRepository.load() ?: return@guarded failure("Not paired with ZPro Desktop.")
        block(config, syncRepository.clientId())
    }

    private suspend fun guarded(block: suspend () -> LanSyncActionResult): LanSyncActionResult = mutex.withLock {
        try {
            block()
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            failure(e.message ?: "LAN Sync failed. Check the Wi-Fi connection.")
        }
    }

    private fun ok(status: LanSyncActionStatus, message: String) = LanSyncActionResult(true, status, message)
    private fun failure(message: String) = LanSyncActionResult(false, LanSyncActionStatus.ERROR, message)
}
