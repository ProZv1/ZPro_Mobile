package com.zpro.mobile.ui.lansync

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.zpro.mobile.data.model.DEFAULT_LAN_SYNC_PORT
import com.zpro.mobile.data.model.LAN_SYNC_PROTOCOL_VERSION
import com.zpro.mobile.data.model.LanPairingPayload
import com.zpro.mobile.data.model.LanSyncActionResult
import com.zpro.mobile.data.model.LanSyncConfig
import com.zpro.mobile.data.model.LanSyncConflict
import com.zpro.mobile.data.model.SyncConnectionState
import com.zpro.mobile.data.repository.FoodRepository
import com.zpro.mobile.data.repository.GoalRepository
import com.zpro.mobile.data.repository.LanSyncRepository
import com.zpro.mobile.data.repository.LogRepository
import com.zpro.mobile.data.repository.WorkspaceRepository
import com.zpro.mobile.sync.LanSyncCoordinator
import com.zpro.mobile.sync.LanSyncService
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.FlowPreview
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.collect
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.debounce
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import javax.inject.Inject

data class LanSyncUiState(
    val config: LanSyncConfig? = null,
    val host: String = "",
    val port: String = DEFAULT_LAN_SYNC_PORT.toString(),
    val token: String = "",
    val connection: SyncConnectionState = SyncConnectionState.OFFLINE,
    val busy: Boolean = false,
    val feedback: LanSyncActionResult? = null,
    val conflict: LanSyncConflict? = null,
)

/** Activity-scoped, so auto-sync works from any screen while the app is open. */
@OptIn(FlowPreview::class)
@HiltViewModel
class LanSyncViewModel @Inject constructor(
    private val coordinator: LanSyncCoordinator,
    private val service: LanSyncService,
    private val syncRepository: LanSyncRepository,
    workspaceRepository: WorkspaceRepository,
    logRepository: LogRepository,
    foodRepository: FoodRepository,
    goalRepository: GoalRepository,
) : ViewModel() {

    private val _uiState = MutableStateFlow(LanSyncUiState())
    val uiState: StateFlow<LanSyncUiState> = _uiState.asStateFlow()

    init {
        viewModelScope.launch {
            syncRepository.config.collect { config ->
                _uiState.update {
                    val changed = config?.host != it.config?.host || config?.token != it.config?.token
                    if (config != null && changed) {
                        it.copy(config = config, host = config.host, port = config.port.toString(), token = config.token)
                    } else {
                        it.copy(config = config)
                    }
                }
            }
        }
        // Debounced auto-sync on local edits, once a first sync has established a baseline.
        viewModelScope.launch {
            combine(
                workspaceRepository.appState,
                logRepository.observeAllEntries(),
                foodRepository.observeAllAlphabetical(),
                goalRepository.observe(),
            ) { _, _, _, _ -> }
                .debounce(1800)
                .collect {
                    val config = syncRepository.load()
                    if (config?.autoSync == true && config.lastLocalHash != null && coordinator.hasLocalChanges()) {
                        autoSync()
                    }
                }
        }
    }

    fun onAppResumed() {
        viewModelScope.launch {
            val config = syncRepository.load() ?: return@launch
            if (config.autoSync) autoSync() else run(SyncConnectionState.SEARCHING, quiet = true) { coordinator.testConnection() }
        }
    }

    private fun autoSync() {
        if (_uiState.value.conflict != null) return // wait for the user to choose
        run(SyncConnectionState.SYNCING, quiet = true) { coordinator.syncNow() }
    }

    // ─── Form ─────────────────────────────────────────────────────────────────

    fun onHostChange(value: String) = _uiState.update { it.copy(host = value) }
    fun onPortChange(value: String) = _uiState.update { it.copy(port = value.filter(Char::isDigit).take(5)) }
    fun onTokenChange(value: String) = _uiState.update { it.copy(token = value) }

    fun showError(message: String) = _uiState.update {
        it.copy(
            feedback = LanSyncActionResult(false, com.zpro.mobile.data.model.LanSyncActionStatus.ERROR, message),
        )
    }

    fun pairFromQr(raw: String) {
        val payload = service.parsePairingQrPayload(raw)
        if (payload == null) showError("QR code is not a valid ZPro Desktop pairing code.") else pair(payload)
    }

    fun pairManually() {
        val form = _uiState.value
        val host = service.sanitizeHostInput(form.host)
        val port = form.port.toIntOrNull() ?: DEFAULT_LAN_SYNC_PORT
        val token = form.token.trim()
        when {
            host.isEmpty() -> showError("Enter your Desktop Wi-Fi IP address (e.g. 192.168.1.12).")
            token.isEmpty() -> showError("Enter the Pairing Code shown on ZPro Desktop.")
            port !in 1024..65535 -> showError("Port must be between 1024 and 65535.")
            else -> pair(
                LanPairingPayload(LAN_SYNC_PROTOCOL_VERSION, listOf(host), port, token, "ZPro Desktop", "zpro-desktop"),
            )
        }
    }

    private fun pair(payload: LanPairingPayload) =
        run(SyncConnectionState.SEARCHING) { coordinator.pair(payload) }

    // ─── Actions ──────────────────────────────────────────────────────────────

    fun syncNow() = run(SyncConnectionState.SYNCING) { coordinator.syncNow() }
    fun testConnection() = run(SyncConnectionState.SEARCHING) { coordinator.testConnection() }
    fun pull() = run(SyncConnectionState.SYNCING) { coordinator.pull() }
    fun push() = run(SyncConnectionState.SYNCING) { coordinator.push(force = false) }

    fun useDesktop() {
        val conflict = _uiState.value.conflict ?: return
        run(SyncConnectionState.SYNCING) { coordinator.applyDesktopCopy(conflict) }
    }

    fun useMobile() = run(SyncConnectionState.SYNCING) { coordinator.push(force = true) }

    fun dismissConflict() = _uiState.update { it.copy(conflict = null, feedback = null) }

    fun setAutoSync(enabled: Boolean) {
        viewModelScope.launch { coordinator.setAutoSync(enabled) }
    }

    fun unpair() {
        viewModelScope.launch {
            coordinator.unpair()
            _uiState.value = LanSyncUiState()
        }
    }

    /** [quiet] background runs only surface conflicts, not success or failure messages. */
    private fun run(
        during: SyncConnectionState,
        quiet: Boolean = false,
        action: suspend () -> LanSyncActionResult,
    ) {
        if (_uiState.value.busy) return
        _uiState.update { it.copy(busy = true, connection = during, feedback = if (quiet) it.feedback else null) }
        viewModelScope.launch {
            val result = action()
            _uiState.update {
                val reached = result.ok || result.conflict != null
                it.copy(
                    busy = false,
                    connection = if (reached) SyncConnectionState.CONNECTED else SyncConnectionState.OFFLINE,
                    feedback = if (quiet) it.feedback else result,
                    conflict = result.conflict ?: if (result.ok) null else it.conflict,
                )
            }
        }
    }
}
