package com.zpro.mobile.ui.nav

import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material.icons.filled.Settings
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.core.tween
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Analytics
import androidx.compose.material.icons.filled.AutoAwesome
import androidx.compose.material.icons.filled.CalendarMonth
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Restaurant
import androidx.compose.material.icons.filled.Sync
import androidx.compose.material.icons.filled.Today
import androidx.compose.material3.Icon
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.SmallFloatingActionButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import androidx.hilt.navigation.compose.hiltViewModel
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import com.zpro.mobile.R
import com.zpro.mobile.data.model.NavTab
import com.zpro.mobile.ui.aichat.AiChatScreen
import com.zpro.mobile.ui.aichat.AiChatViewModel
import com.zpro.mobile.ui.analytics.AnalyticsScreen
import com.zpro.mobile.ui.habits.HabitsScreen
import com.zpro.mobile.ui.lansync.LanSyncScreen
import com.zpro.mobile.ui.lansync.LanSyncViewModel
import com.zpro.mobile.ui.nutrition.NutritionScreen
import com.zpro.mobile.ui.ocrscan.OcrScanScreen
import com.zpro.mobile.ui.planner.PlannerScreen
import com.zpro.mobile.ui.theme.ZProTheme
import com.zpro.mobile.ui.today.TodayFocusScreen
import com.zpro.mobile.ui.workspace.WorkspaceViewModel

/** [labelRes] points at the `tabs_*` keys ported from `translations.ts` in phase 6 — switching the
 *  in-app language (see `LocaleController`) relabels this bar with no code change, same as the
 *  original's `useI18n().t.tabs`. */
private data class TabSpec(val tab: NavTab, val route: String, val labelRes: Int, val icon: ImageVector)

private const val AI_CHAT_ROUTE = "ai_chat"
private const val LAN_SYNC_ROUTE = "lan_sync"
private const val OCR_SCAN_ROUTE = "ocr_scan"

private val TABS = listOf(
    TabSpec(NavTab.TODAY, "today", R.string.tabs_today, Icons.Default.Today),
    TabSpec(NavTab.PLANNER, "planner", R.string.tabs_planner, Icons.Default.CalendarMonth),
    TabSpec(NavTab.HABITS, "habits", R.string.tabs_habits, Icons.Default.CheckCircle),
    TabSpec(NavTab.NUTRITION, "nutrition", R.string.tabs_nutrition, Icons.Default.Restaurant),
    TabSpec(NavTab.ANALYTICS, "analytics", R.string.tabs_analytics, Icons.Default.Analytics),
)

/**
 * Bottom-nav + NavHost for the five tabs, equivalent to the original's custom tab bar + screen
 * switch. `WorkspaceViewModel` (Activity-scoped) is the single shared `AppState`, so switching
 * tabs here also persists `activeTab` back into that same state, exactly like the original's
 * `setActiveTab` — any screen reopened later resumes where the user left off.
 */
@Composable
fun ZProNavHost() {
    val navController = rememberNavController()
    val workspaceViewModel: WorkspaceViewModel = hiltViewModel()
    val backStackEntry by navController.currentBackStackEntryAsState()
    val currentRoute = backStackEntry?.destination?.route
    val palette = ZProTheme.palette
    // Resolved here (Activity scope) so the chat thread outlives the chat route.
    val aiChatViewModel: AiChatViewModel = hiltViewModel()
    val inOverlay = currentRoute == AI_CHAT_ROUTE || currentRoute == LAN_SYNC_ROUTE || currentRoute == OCR_SCAN_ROUTE
    // Activity scope: auto-sync keeps running whichever tab is showing.
    val lanSyncViewModel: LanSyncViewModel = hiltViewModel()

    fun openTab(spec: TabSpec) {
        workspaceViewModel.setActiveTab(spec.tab)
        navController.navigate(spec.route) {
            popUpTo(navController.graph.startDestinationId) { saveState = true }
            launchSingleTop = true
            restoreState = true
        }
    }

    Scaffold(
        bottomBar = {
            if (!inOverlay) {
                NavigationBar(containerColor = palette.dockBg, contentColor = palette.textPrimary) {
                    TABS.forEach { spec ->
                        NavigationBarItem(
                            selected = currentRoute == spec.route,
                            onClick = { openTab(spec) },
                            icon = { Icon(spec.icon, contentDescription = stringResource(spec.labelRes)) },
                            label = { Text(stringResource(spec.labelRes)) },
                            colors = androidx.compose.material3.NavigationBarItemDefaults.colors(
                                selectedIconColor = palette.activeTabIcon,
                                selectedTextColor = palette.activeTabIcon,
                                indicatorColor = palette.activeTabBg,
                                unselectedIconColor = palette.inactiveTabIcon,
                                unselectedTextColor = palette.inactiveTabIcon,
                            ),
                        )
                    }
                }
            }
        },
        topBar = {
            TABS.firstOrNull { it.route == currentRoute }?.let { tab ->
                Row(
                    Modifier.fillMaxWidth().statusBarsPadding().padding(start = 20.dp, end = 8.dp, top = 8.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text(
                        stringResource(tab.labelRes),
                        style = MaterialTheme.typography.headlineMedium,
                        color = palette.textPrimary,
                        modifier = Modifier.weight(1f),
                    )
                    listOf(
                        Triple(AI_CHAT_ROUTE, Icons.Default.AutoAwesome, "AI assistant"),
                        Triple(LAN_SYNC_ROUTE, Icons.Default.Sync, "Sync"),
                        Triple("tools", Icons.Default.Settings, "Tools"),
                    ).forEach { (route, icon, label) ->
                        IconButton(onClick = { navController.navigate(route) { launchSingleTop = true } }) {
                            Icon(icon, contentDescription = label, tint = palette.textSecondary)
                        }
                    }
                }
            }
        },
        containerColor = palette.canvas,
    ) { padding ->
        NavHost(
            navController = navController,
            enterTransition = { fadeIn(tween(250)) + slideInVertically(tween(250)) { it / 24 } },
            exitTransition = { fadeOut(tween(150)) },
            popEnterTransition = { fadeIn(tween(250)) },
            popExitTransition = { fadeOut(tween(150)) },
            startDestination = TABS.first().route,
            modifier = Modifier.padding(padding),
        ) {
            composable("today") { TodayFocusScreen() }
            composable("planner") { PlannerScreen() }
            composable("habits") { HabitsScreen() }
            composable("nutrition") {
                NutritionScreen(onScanLabel = { navController.navigate(OCR_SCAN_ROUTE) { launchSingleTop = true } })
            }
            composable(OCR_SCAN_ROUTE) {
                OcrScanScreen(
                    onClose = { navController.popBackStack() },
                    modifier = Modifier.consumeWindowInsets(padding).imePadding(),
                )
            }
            composable("tools") { com.zpro.mobile.ui.tools.ToolsScreen() }
            composable("analytics") { AnalyticsScreen() }
            composable(LAN_SYNC_ROUTE) {
                LanSyncScreen(
                    viewModel = lanSyncViewModel,
                    onClose = { navController.popBackStack() },
                    modifier = Modifier.consumeWindowInsets(padding).imePadding(),
                )
            }
            composable(AI_CHAT_ROUTE) {
                AiChatScreen(
                    viewModel = aiChatViewModel,
                    onClose = { navController.popBackStack() },
                    onNavigateTab = { tab ->
                        // Pop first, so the chat isn't saved as part of the previous tab's state.
                        navController.popBackStack()
                        openTab(TABS.first { it.tab == tab })
                    },
                    modifier = Modifier.consumeWindowInsets(padding).imePadding(),
                )
            }
        }
    }
}
