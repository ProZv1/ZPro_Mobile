package com.zpro.mobile.ui.planner

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.Edit
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.zpro.mobile.R
import com.zpro.mobile.data.model.EventTagChoice
import com.zpro.mobile.data.model.PlannerColumn
import com.zpro.mobile.data.model.PlannerRow
import com.zpro.mobile.data.model.PlannerTable
import com.zpro.mobile.data.model.TABLE_TYPE_META
import com.zpro.mobile.data.model.TableType
import com.zpro.mobile.ui.common.SectionCard
import com.zpro.mobile.ui.common.StatusChip
import com.zpro.mobile.ui.common.StatusDot
import com.zpro.mobile.ui.common.next
import com.zpro.mobile.ui.theme.ZProTheme
import com.zpro.mobile.ui.theme.accent
import com.zpro.mobile.util.DateUtils
import com.zpro.mobile.util.PlannerOps

@Composable
fun isArabic(): Boolean = LocalConfiguration.current.locales[0].language == "ar"

@Composable
fun tableTypeLabel(type: TableType): String =
    TABLE_TYPE_META.getValue(type).let { if (isArabic()) it.shortLabelAr else it.shortLabel }

@Composable
fun accentText(type: TableType) = ZProTheme.palette.accent(TABLE_TYPE_META.getValue(type).accentKey).text

@Composable
fun ClassicRow(table: PlannerTable, row: PlannerRow, viewModel: PlannerViewModel, onDialog: (PlannerDialog) -> Unit) {
    val iso = DateUtils.normalizeRowDate(row.date, table.baseYear, table.baseMonth)
    val day = row.dayLabel ?: iso?.let(DateUtils::getWeekdayName).orEmpty()
    SectionCard {
        RowTitle(listOf(DateUtils.formatTableDateCell(row.date, table.baseYear, table.baseMonth), day))
        table.columns.forEach { TaskCell(table, row, it, viewModel, onDialog) }
    }
}

/** A cycle row's `date` is a step counter, so it is shown as typed and never date-formatted. */
@Composable
fun CycleRow(table: PlannerTable, row: PlannerRow, viewModel: PlannerViewModel, onDialog: (PlannerDialog) -> Unit) {
    val palette = ZProTheme.palette
    SectionCard {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text(
                "${stringResource(R.string.planner_stepPrefix)} ${row.date}",
                color = accentText(TableType.CYCLE), fontWeight = FontWeight.Bold, modifier = Modifier.weight(1f),
            )
            IconButton(onClick = { onDialog(PlannerDialog.EditStep(table.id, row.id)) }) {
                Icon(Icons.Default.Edit, stringResource(R.string.planner_stepPrefix), tint = palette.textSecondary)
            }
            IconButton(onClick = { onDialog(PlannerDialog.DeleteStep(table.id, row.id)) }) {
                Icon(Icons.Default.Delete, stringResource(R.string.planner_deleteIconLabel), tint = palette.textSecondary)
            }
        }
        table.columns.forEach { TaskCell(table, row, it, viewModel, onDialog) }
    }
}

/** The single summary row: one compact block per subject, with no date or day. */
@Composable
fun WeeklyRow(table: PlannerTable, row: PlannerRow, viewModel: PlannerViewModel, onDialog: (PlannerDialog) -> Unit) {
    SectionCard { table.columns.forEach { TaskCell(table, row, it, viewModel, onDialog) } }
}

@Composable
fun RollingRow(table: PlannerTable, row: PlannerRow, choices: List<EventTagChoice>, onDialog: (PlannerDialog) -> Unit) {
    val palette = ZProTheme.palette
    val day = DateUtils.getWeekdayName(row.date)
    val today = if (row.date == DateUtils.getTodayISO()) stringResource(R.string.planner_todayTag) else ""
    SectionCard {
        RowTitle(listOf(DateUtils.formatShortDate(row.date), day, today))
        table.columns.forEach { column ->
            val entries = row.eventCells?.get(column.id).orEmpty()
            Column(
                Modifier.fillMaxWidth()
                    .clickable { onDialog(PlannerDialog.EventCell(table.id, row.id, column.id)) }
                    .padding(vertical = 6.dp),
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(
                        column.name, color = palette.accent(column.color).text, fontSize = 12.sp,
                        fontWeight = FontWeight.SemiBold, modifier = Modifier.weight(1f),
                    )
                    Icon(Icons.Default.Add, stringResource(R.string.planner_toggleTagsLabel), tint = palette.textMuted, modifier = Modifier.size(16.dp))
                }
                entries.forEach { entry ->
                    val choice = choices.firstOrNull { it.id == entry.choiceId } ?: return@forEach
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        TagLabel(choice)
                        StatusDot(entry.status)
                    }
                }
            }
        }
    }
}

@Composable
fun TagLabel(choice: EventTagChoice, modifier: Modifier = Modifier) {
    val accent = ZProTheme.palette.accent(choice.color)
    Text(
        choice.label, color = accent.text, fontSize = 12.sp,
        modifier = modifier.padding(vertical = 2.dp).clip(RoundedCornerShape(50)).background(accent.softBg)
            .padding(horizontal = 10.dp, vertical = 4.dp),
    )
}

@Composable
private fun RowTitle(parts: List<String>) {
    Text(parts.filter { it.isNotBlank() }.joinToString(" · "), color = ZProTheme.palette.textSecondary, fontWeight = FontWeight.Medium)
}

@Composable
private fun TaskCell(
    table: PlannerTable,
    row: PlannerRow,
    column: PlannerColumn,
    viewModel: PlannerViewModel,
    onDialog: (PlannerDialog) -> Unit,
) {
    val palette = ZProTheme.palette
    val accent = palette.accent(column.color)
    Column(Modifier.fillMaxWidth().padding(top = 6.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Row(
                Modifier.weight(1f).clickable { onDialog(PlannerDialog.EditColumn(table.id, column.id)) },
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                Box(Modifier.size(8.dp).clip(CircleShape).background(accent.solid))
                Text(column.name, color = accent.text, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
            }
            IconButton(onClick = { onDialog(PlannerDialog.Task(table.id, row.id, column.id, null)) }) {
                Icon(Icons.Default.Add, stringResource(R.string.planner_addTaskIconLabel), tint = palette.textSecondary)
            }
        }
        row.cells[column.id].orEmpty().forEach { task ->
            Row(Modifier.fillMaxWidth().padding(vertical = 3.dp), verticalAlignment = Alignment.CenterVertically) {
                Text(
                    task.text, color = palette.textPrimary, fontSize = 13.sp,
                    modifier = Modifier.weight(1f).clickable { onDialog(PlannerDialog.Task(table.id, row.id, column.id, task.id)) },
                )
                StatusChip(task.status, onClick = {
                    viewModel.edit { s ->
                        PlannerOps.updateTask(s, table.id, row.id, column.id, task.id) { it.copy(status = it.status.next()) }
                    }
                })
            }
        }
    }
}
