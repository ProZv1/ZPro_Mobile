package com.zpro.mobile.ui.planner

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ExpandLess
import androidx.compose.material.icons.filled.ExpandMore
import androidx.compose.material.icons.filled.MoreVert
import androidx.compose.material3.Button
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.hilt.navigation.compose.hiltViewModel
import com.zpro.mobile.R
import com.zpro.mobile.data.model.PlannerTable
import com.zpro.mobile.data.model.TableType
import com.zpro.mobile.ui.common.SectionCard
import com.zpro.mobile.ui.theme.ZProTheme
import com.zpro.mobile.util.PlannerOps
import kotlinx.coroutines.delay

@Composable
fun PlannerScreen(modifier: Modifier = Modifier, viewModel: PlannerViewModel = hiltViewModel()) {
    val state by viewModel.state.collectAsState()
    val palette = ZProTheme.palette
    var dialog by remember { mutableStateOf<PlannerDialog?>(null) }

    LaunchedEffect(Unit) {
        while (true) {
            viewModel.refreshDay()
            delay(60_000)
        }
    }

    val loaded = state ?: return

    LazyColumn(
        modifier = modifier.fillMaxSize(),
        // The bottom space keeps the last row clear of the floating sync and AI buttons.
        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 16.dp, bottom = 180.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        item(key = "header") {
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                Text(
                    stringResource(R.string.tabTitles_planner), color = palette.textPrimary,
                    fontWeight = FontWeight.Bold, fontSize = 18.sp, modifier = Modifier.weight(1f),
                )
                Button(onClick = { dialog = PlannerDialog.NewTable }) { Text(stringResource(R.string.planner_newTableBtn)) }
            }
        }
        if (loaded.tables.isEmpty()) {
            item(key = "empty") {
                Text(stringResource(R.string.planner_emptyTitle), color = palette.textPrimary, fontWeight = FontWeight.SemiBold)
                Text(stringResource(R.string.planner_emptyDesc), color = palette.textSecondary, fontSize = 13.sp)
            }
        }
        loaded.tables.forEach { table ->
            item(key = "table:${table.id}") { TableHeader(table, viewModel, onDialog = { dialog = it }) }
            if (table.collapsed) return@forEach
            items(table.rows, key = { "row:${table.id}:${it.id}" }) { row ->
                when (table.type) {
                    TableType.CLASSIC_SCHEDULE -> ClassicRow(table, row, viewModel) { dialog = it }
                    TableType.CYCLE -> CycleRow(table, row, viewModel) { dialog = it }
                    TableType.WEEKLY_OVERVIEW -> WeeklyRow(table, row, viewModel) { dialog = it }
                    TableType.ROLLING_DEADLINES -> RollingRow(table, row, loaded.eventTagChoices) { dialog = it }
                }
            }
            if (table.type == TableType.CYCLE || (table.type == TableType.WEEKLY_OVERVIEW && table.rows.isEmpty())) {
                item(key = "add:${table.id}") {
                    Button(onClick = { viewModel.edit { PlannerOps.addStep(it, table.id) } }) {
                        Text(stringResource(R.string.planner_addStepBtn))
                    }
                }
            }
        }
    }

    dialog?.let { PlannerDialogHost(it, loaded, viewModel, onChange = { next -> dialog = next }) }
}

@Composable
private fun TableHeader(table: PlannerTable, viewModel: PlannerViewModel, onDialog: (PlannerDialog) -> Unit) {
    val palette = ZProTheme.palette
    var menuOpen by remember { mutableStateOf(false) }

    @Composable
    fun entry(label: Int, action: () -> Unit) = DropdownMenuItem(
        text = { Text(stringResource(label)) },
        onClick = {
            menuOpen = false
            action()
        },
    )

    SectionCard {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f)) {
                Text(table.title, color = palette.textPrimary, fontWeight = FontWeight.Bold)
                Text(tableTypeLabel(table.type), color = accentText(table.type), fontSize = 12.sp)
                table.subtitle?.let { Text(it, color = palette.textMuted, fontSize = 12.sp) }
                if (table.type == TableType.ROLLING_DEADLINES) {
                    Text(stringResource(R.string.planner_rollingHint), color = palette.textMuted, fontSize = 12.sp)
                }
            }
            IconButton(onClick = { viewModel.edit { PlannerOps.toggleCollapsed(it, table.id) } }) {
                Icon(
                    if (table.collapsed) Icons.Default.ExpandMore else Icons.Default.ExpandLess,
                    contentDescription = stringResource(
                        if (table.collapsed) R.string.planner_expandTableLabel else R.string.planner_collapseTableLabel,
                    ),
                    tint = palette.textPrimary,
                )
            }
            Box {
                IconButton(onClick = { menuOpen = true }) {
                    Icon(Icons.Default.MoreVert, stringResource(R.string.planner_moreOptionsLabel), tint = palette.textPrimary)
                }
                DropdownMenu(expanded = menuOpen, onDismissRequest = { menuOpen = false }) {
                    entry(R.string.planner_renameTableLabel) { onDialog(PlannerDialog.RenameTable(table.id)) }
                    entry(R.string.planner_addColumnTitle) { onDialog(PlannerDialog.EditColumn(table.id, null)) }
                    if (table.type == TableType.CLASSIC_SCHEDULE) {
                        entry(R.string.planner_resetDatesBtn) { onDialog(PlannerDialog.ResetDates(table.id)) }
                    }
                    entry(R.string.planner_clearBtn) { onDialog(PlannerDialog.ClearTable(table.id)) }
                    entry(R.string.nutrition_foodForm_deleteBtn) { onDialog(PlannerDialog.DeleteTable(table.id)) }
                }
            }
        }
    }
}
