package com.zpro.mobile.ui.planner

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.Checkbox
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.RadioButton
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.zpro.mobile.R
import com.zpro.mobile.data.model.AccentColorKey
import com.zpro.mobile.data.model.AppState
import com.zpro.mobile.data.model.TABLE_TYPE_META
import com.zpro.mobile.data.model.TableType
import com.zpro.mobile.ui.common.StatusChip
import com.zpro.mobile.ui.common.next
import com.zpro.mobile.ui.theme.ZProTheme
import com.zpro.mobile.ui.theme.accent
import com.zpro.mobile.util.DateUtils
import com.zpro.mobile.util.PlannerOps
import java.time.Instant

sealed interface PlannerDialog {
    data object NewTable : PlannerDialog
    data class RenameTable(val tableId: String) : PlannerDialog
    data class DeleteTable(val tableId: String) : PlannerDialog
    data class ClearTable(val tableId: String) : PlannerDialog
    data class ResetDates(val tableId: String) : PlannerDialog
    /** [columnId] null adds a column. */
    data class EditColumn(val tableId: String, val columnId: String?) : PlannerDialog
    data class DeleteColumn(val tableId: String, val columnId: String) : PlannerDialog
    data class EditStep(val tableId: String, val rowId: String) : PlannerDialog
    data class DeleteStep(val tableId: String, val rowId: String) : PlannerDialog
    /** [taskId] null adds a task. */
    data class Task(val tableId: String, val rowId: String, val columnId: String, val taskId: String?) : PlannerDialog
    data class EventCell(val tableId: String, val rowId: String, val columnId: String) : PlannerDialog
}

@Composable
fun PlannerDialogHost(
    dialog: PlannerDialog,
    state: AppState,
    viewModel: PlannerViewModel,
    onChange: (PlannerDialog?) -> Unit,
) {
    val close = { onChange(null) }
    fun commit(change: (AppState) -> AppState) {
        viewModel.edit(change)
        close()
    }
    fun table(id: String) = state.tables.firstOrNull { it.id == id }

    when (dialog) {
        PlannerDialog.NewTable -> NewTableDialog(close) { type, title, subtitle ->
            commit { PlannerOps.addTable(it, PlannerOps.buildTable(type, title, subtitle, it.tables.size, DateUtils.getTodayISO())) }
        }

        is PlannerDialog.RenameTable -> TextDialog(
            R.string.planner_renameTableLabel, R.string.planner_tableNameLabel, table(dialog.tableId)?.title.orEmpty(), close,
        ) { text -> commit { PlannerOps.renameTable(it, dialog.tableId, text) } }

        is PlannerDialog.DeleteTable -> ConfirmDialog(
            stringResource(R.string.planner_deleteTableTitle),
            stringResource(R.string.planner_deleteTableBody, table(dialog.tableId)?.title.orEmpty()),
            R.string.nutrition_foodForm_deleteBtn, close,
        ) { commit { PlannerOps.deleteTable(it, dialog.tableId) } }

        is PlannerDialog.ClearTable -> ConfirmDialog(
            stringResource(R.string.planner_clearTableTitle),
            stringResource(R.string.planner_clearTableBody, table(dialog.tableId)?.title.orEmpty()),
            R.string.planner_clearBtn, close,
        ) { commit { PlannerOps.clearTable(it, dialog.tableId) } }

        is PlannerDialog.ResetDates -> ConfirmDialog(
            stringResource(R.string.planner_resetDatesTitle), stringResource(R.string.planner_resetDatesBody),
            R.string.planner_resetDatesBtn, close,
        ) { commit { PlannerOps.resetClassicDates(it, dialog.tableId, DateUtils.getTodayISO()) } }

        is PlannerDialog.EditColumn -> {
            val column = table(dialog.tableId)?.columns?.firstOrNull { it.id == dialog.columnId }
            ColumnDialog(
                adding = dialog.columnId == null,
                initialName = column?.name.orEmpty(),
                initialColor = column?.color ?: AccentColorKey.CORAL,
                onClose = close,
                onDelete = dialog.columnId?.let { id -> { onChange(PlannerDialog.DeleteColumn(dialog.tableId, id)) } },
            ) { name, color ->
                commit {
                    if (dialog.columnId == null) PlannerOps.addColumn(it, dialog.tableId, name, color)
                    else PlannerOps.updateColumn(it, dialog.tableId, dialog.columnId, name, color)
                }
            }
        }

        is PlannerDialog.DeleteColumn -> ConfirmDialog(
            stringResource(R.string.planner_deleteColumnTitle),
            stringResource(
                R.string.planner_deleteColumnBody,
                table(dialog.tableId)?.columns?.firstOrNull { it.id == dialog.columnId }?.name.orEmpty(),
            ),
            R.string.nutrition_foodForm_deleteBtn, close,
        ) { commit { PlannerOps.deleteColumn(it, dialog.tableId, dialog.columnId) } }

        is PlannerDialog.EditStep -> TextDialog(
            R.string.planner_stepPrefix, R.string.planner_stepPrefix,
            table(dialog.tableId)?.rows?.firstOrNull { it.id == dialog.rowId }?.date.orEmpty(), close,
        ) { text -> commit { PlannerOps.renameStep(it, dialog.tableId, dialog.rowId, text) } }

        is PlannerDialog.DeleteStep -> ConfirmDialog(
            "${stringResource(R.string.planner_stepPrefix)} ${table(dialog.tableId)?.rows?.firstOrNull { it.id == dialog.rowId }?.date.orEmpty()}",
            "", R.string.nutrition_foodForm_deleteBtn, close,
        ) { commit { PlannerOps.deleteRow(it, dialog.tableId, dialog.rowId) } }

        is PlannerDialog.Task -> {
            val task = table(dialog.tableId)?.rows?.firstOrNull { it.id == dialog.rowId }
                ?.cells?.get(dialog.columnId)?.firstOrNull { it.id == dialog.taskId }
            TextDialog(
                if (dialog.taskId == null) R.string.planner_addTaskTitle else R.string.planner_editTaskTitle,
                R.string.planner_taskPlaceholder, task?.text.orEmpty(), close,
                onDelete = dialog.taskId?.let { id ->
                    { commit { PlannerOps.deleteTask(it, dialog.tableId, dialog.rowId, dialog.columnId, id) } }
                },
            ) { text ->
                commit { s ->
                    if (dialog.taskId == null) {
                        PlannerOps.addTask(s, dialog.tableId, dialog.rowId, dialog.columnId, text, Instant.now().toString())
                    } else if (text.isBlank()) s
                    else PlannerOps.updateTask(s, dialog.tableId, dialog.rowId, dialog.columnId, dialog.taskId) {
                        it.copy(text = text.trim())
                    }
                }
            }
        }

        is PlannerDialog.EventCell -> EventCellDialog(dialog, state, viewModel, close)
    }
}

@Composable
private fun NewTableDialog(onClose: () -> Unit, onCreate: (TableType, String, String) -> Unit) {
    var type by remember { mutableStateOf(TableType.CYCLE) }
    var title by remember { mutableStateOf("") }
    var subtitle by remember { mutableStateOf("") }
    val arabic = isArabic()

    AlertDialog(
        onDismissRequest = onClose,
        title = { Text(stringResource(R.string.planner_addTableTitle)) },
        text = {
            Column(Modifier.verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(stringResource(R.string.planner_selectTemplateLabel))
                TableType.entries.forEach { option ->
                    val meta = TABLE_TYPE_META.getValue(option)
                    Row(Modifier.fillMaxWidth().clickable { type = option }, verticalAlignment = Alignment.CenterVertically) {
                        RadioButton(selected = type == option, onClick = { type = option })
                        Column {
                            Text(if (arabic) meta.nameAr else meta.name, fontWeight = FontWeight.SemiBold, color = accentText(option))
                            // The ported descriptions exist in English only, as in the original.
                            Text(meta.description, fontSize = 12.sp)
                        }
                    }
                }
                OutlinedTextField(title, { title = it }, label = { Text(stringResource(R.string.planner_tableNameLabel)) }, singleLine = true)
                OutlinedTextField(subtitle, { subtitle = it }, label = { Text(stringResource(R.string.planner_tableSubtitlePlaceholder)) }, singleLine = true)
            }
        },
        confirmButton = {
            TextButton(onClick = { onCreate(type, title, subtitle) }) { Text(stringResource(R.string.planner_createTableBtn)) }
        },
        dismissButton = { TextButton(onClick = onClose) { Text(stringResource(R.string.planner_closeLabel)) } },
    )
}

@Composable
private fun TextDialog(
    title: Int,
    label: Int,
    initial: String,
    onClose: () -> Unit,
    onDelete: (() -> Unit)? = null,
    onSave: (String) -> Unit,
) {
    var text by remember { mutableStateOf(initial) }
    AlertDialog(
        onDismissRequest = onClose,
        title = { Text(stringResource(title)) },
        text = { OutlinedTextField(text, { text = it }, label = { Text(stringResource(label)) }) },
        confirmButton = {
            TextButton(onClick = { onSave(text) }, enabled = text.isNotBlank()) { Text(stringResource(R.string.planner_saveBtn)) }
        },
        dismissButton = {
            Row {
                if (onDelete != null) TextButton(onClick = onDelete) { Text(stringResource(R.string.planner_deleteIconLabel)) }
                TextButton(onClick = onClose) { Text(stringResource(R.string.planner_closeLabel)) }
            }
        },
    )
}

@Composable
private fun ConfirmDialog(title: String, body: String, confirm: Int, onClose: () -> Unit, onConfirm: () -> Unit) {
    AlertDialog(
        onDismissRequest = onClose,
        title = { Text(title) },
        text = if (body.isEmpty()) null else { { Text(body) } },
        confirmButton = { TextButton(onClick = onConfirm) { Text(stringResource(confirm)) } },
        dismissButton = { TextButton(onClick = onClose) { Text(stringResource(R.string.planner_closeLabel)) } },
    )
}

@Composable
private fun ColorSwatches(selected: AccentColorKey, onSelect: (AccentColorKey) -> Unit) {
    val palette = ZProTheme.palette
    Row(Modifier.horizontalScroll(rememberScrollState())) {
        AccentColorKey.entries.forEach { key ->
            val label = "${stringResource(R.string.planner_colorSwatchLabel)}: ${palette.accent(key).label}"
            // A radio button carries the selected state for screen readers and monochrome themes.
            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                Box(
                    Modifier.padding(4.dp).size(28.dp).clip(CircleShape).background(palette.accent(key).solid)
                        .border(if (selected == key) 3.dp else 0.dp, palette.textPrimary, CircleShape)
                        .clickable(onClickLabel = label) { onSelect(key) },
                )
                RadioButton(selected = selected == key, onClick = { onSelect(key) })
            }
        }
    }
}

@Composable
private fun ColumnDialog(
    adding: Boolean,
    initialName: String,
    initialColor: AccentColorKey,
    onClose: () -> Unit,
    onDelete: (() -> Unit)?,
    onSave: (String, AccentColorKey) -> Unit,
) {
    var name by remember { mutableStateOf(initialName) }
    var color by remember { mutableStateOf(initialColor) }
    AlertDialog(
        onDismissRequest = onClose,
        title = { Text(stringResource(if (adding) R.string.planner_addColumnTitle else R.string.planner_editColumnTitle)) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedTextField(name, { name = it }, label = { Text(stringResource(R.string.planner_columnNamePlaceholder)) }, singleLine = true)
                Text(stringResource(R.string.planner_columnAccentLabel))
                ColorSwatches(color) { color = it }
            }
        },
        confirmButton = {
            TextButton(onClick = { onSave(name, color) }, enabled = name.isNotBlank()) { Text(stringResource(R.string.planner_saveBtn)) }
        },
        dismissButton = {
            Row {
                if (onDelete != null) TextButton(onClick = onDelete) { Text(stringResource(R.string.planner_deleteIconLabel)) }
                TextButton(onClick = onClose) { Text(stringResource(R.string.planner_closeLabel)) }
            }
        },
    )
}

/** Tag checklist, per-event status, and custom tag management for one rolling-deadline cell. */
@Composable
private fun EventCellDialog(cell: PlannerDialog.EventCell, state: AppState, viewModel: PlannerViewModel, onClose: () -> Unit) {
    val row = state.tables.firstOrNull { it.id == cell.tableId }?.rows?.firstOrNull { it.id == cell.rowId }
    val entries = row?.eventCells?.get(cell.columnId).orEmpty()
    var label by remember { mutableStateOf("") }
    var color by remember { mutableStateOf(AccentColorKey.AMBER) }

    AlertDialog(
        onDismissRequest = onClose,
        title = { Text(stringResource(R.string.planner_eventPickerTitle)) },
        text = {
            Column(Modifier.verticalScroll(rememberScrollState())) {
                Text(stringResource(R.string.planner_toggleTagsLabel), fontWeight = FontWeight.SemiBold)
                state.eventTagChoices.forEach { choice ->
                    val entry = entries.firstOrNull { it.choiceId == choice.id }
                    val toggle = {
                        viewModel.edit { PlannerOps.toggleEvent(it, cell.tableId, cell.rowId, cell.columnId, choice.id) }
                    }
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Checkbox(checked = entry != null, onCheckedChange = { toggle() })
                        Box(Modifier.weight(1f)) { TagLabel(choice, Modifier.clickable { toggle() }) }
                        if (entry != null) {
                            StatusChip(entry.status, onClick = {
                                viewModel.edit {
                                    PlannerOps.setEventStatus(it, cell.tableId, cell.rowId, cell.columnId, entry.id, entry.status.next())
                                }
                            })
                        }
                        if (!choice.builtIn) {
                            IconButton(onClick = { viewModel.edit { PlannerOps.deleteTagChoice(it, choice.id) } }) {
                                Icon(Icons.Default.Delete, "${stringResource(R.string.planner_removeChoiceLabel)}: ${choice.label}")
                            }
                        }
                    }
                }
                Text(stringResource(R.string.planner_createCustomTagLabel), fontWeight = FontWeight.SemiBold)
                OutlinedTextField(label, { label = it }, label = { Text(stringResource(R.string.planner_customTagPlaceholder)) }, singleLine = true)
                ColorSwatches(color) { color = it }
                Button(
                    onClick = {
                        val text = label
                        val picked = color
                        viewModel.edit { PlannerOps.addTagChoice(it, text, picked) }
                        label = ""
                    },
                    enabled = label.isNotBlank(),
                ) { Text(stringResource(R.string.planner_addCustomTagIconLabel)) }
            }
        },
        confirmButton = { TextButton(onClick = onClose) { Text(stringResource(R.string.planner_closeLabel)) } },
    )
}
