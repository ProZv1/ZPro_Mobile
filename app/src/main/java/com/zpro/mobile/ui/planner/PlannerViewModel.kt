package com.zpro.mobile.ui.planner

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.zpro.mobile.data.model.AppState
import com.zpro.mobile.data.repository.WorkspaceRepository
import com.zpro.mobile.data.seed.createDefaultAppState
import com.zpro.mobile.util.DateUtils
import com.zpro.mobile.util.refreshedFor
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch
import javax.inject.Inject

/** All four table types share one ViewModel: their edits are the pure functions in `PlannerOps`. */
@HiltViewModel
class PlannerViewModel @Inject constructor(
    private val workspaceRepository: WorkspaceRepository,
) : ViewModel() {

    /** Null until the saved workspace has loaded. */
    val state: StateFlow<AppState?> = workspaceRepository.appState
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), null)

    fun edit(transform: (AppState) -> AppState) {
        viewModelScope.launch { workspaceRepository.updateAppState(::createDefaultAppState, transform) }
    }

    /** Covers midnight passing while the planner is on screen. Writes only when something changed. */
    fun refreshDay() {
        viewModelScope.launch {
            val today = DateUtils.getTodayISO()
            val current = workspaceRepository.loadAppState() ?: return@launch
            if (current.refreshedFor(today) !== current) edit { it.refreshedFor(today) }
        }
    }
}
