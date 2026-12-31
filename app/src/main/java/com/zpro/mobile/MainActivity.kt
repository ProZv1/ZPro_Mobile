package com.zpro.mobile

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.viewModels
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import com.zpro.mobile.data.model.ThemeMode
import com.zpro.mobile.ui.lansync.LanSyncViewModel
import com.zpro.mobile.ui.nav.ZProNavHost
import com.zpro.mobile.ui.theme.ZProMobileTheme
import com.zpro.mobile.ui.workspace.WorkspaceViewModel
import dagger.hilt.android.AndroidEntryPoint

/**
 * Hosts [ZProNavHost] (the five-tab NavGraph from `ui/nav`). `WorkspaceViewModel` is requested
 * here via the standard `by viewModels()` delegate so it's bound to *this* Activity's
 * `ViewModelStore` — `ZProNavHost` then resolves the same instance with `hiltViewModel()` (its
 * `LocalViewModelStoreOwner` at that call site is this Activity, not a per-route back stack
 * entry), giving every tab screen a shared, persisted view of the current `AppState` and theme.
 */
@AndroidEntryPoint
class MainActivity : ComponentActivity() {

    private val workspaceViewModel: WorkspaceViewModel by viewModels()
    private val lanSyncViewModel: LanSyncViewModel by viewModels()

    override fun onResume() {
        super.onResume()
        workspaceViewModel.onAppResumed()
        lanSyncViewModel.onAppResumed()
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            val appState by workspaceViewModel.appState.collectAsState()
            ZProMobileTheme(themeMode = appState?.theme ?: ThemeMode.DARK) {
                ZProNavHost()
            }
        }
    }
}
