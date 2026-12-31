package com.zpro.mobile.ui.analytics

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.zpro.mobile.data.repository.LogRepository
import com.zpro.mobile.data.repository.WorkspaceRepository
import com.zpro.mobile.util.AnalyticsSnapshot
import com.zpro.mobile.util.AnalyticsUtils
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn
import javax.inject.Inject

@HiltViewModel
class AnalyticsViewModel @Inject constructor(
    logRepository: LogRepository,
    workspaceRepository: WorkspaceRepository,
) : ViewModel() {

    val snapshot: StateFlow<AnalyticsSnapshot?> = combine(
        logRepository.observeAllEntries(),
        workspaceRepository.appState,
    ) { entries, state ->
        if (state == null) return@combine null
        AnalyticsUtils.computeAnalyticsSnapshot(entries, state.habits, state.tables)
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), null)
}
