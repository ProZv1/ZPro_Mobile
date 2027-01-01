package com.zpro.mobile.ui.habits

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Check
import androidx.compose.material3.FloatingActionButton
import androidx.compose.material3.Icon
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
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
import androidx.hilt.navigation.compose.hiltViewModel
import com.zpro.mobile.R
import com.zpro.mobile.data.model.AccentColorKey
import com.zpro.mobile.data.model.SessionSlot
import com.zpro.mobile.ui.common.SectionCard
import com.zpro.mobile.ui.theme.ZProTheme
import com.zpro.mobile.ui.theme.accent
import com.zpro.mobile.util.DateUtils

@Composable
fun HabitsScreen(modifier: Modifier = Modifier, viewModel: HabitsViewModel = hiltViewModel()) {
    val rows by viewModel.habitRows.collectAsState()
    val palette = ZProTheme.palette
    var editing by remember { mutableStateOf<com.zpro.mobile.data.model.Habit?>(null) }
    var showAddDialog by remember { mutableStateOf(false) }

    Scaffold(
        floatingActionButton = {
            FloatingActionButton(onClick = { showAddDialog = true }, containerColor = palette.primaryBg, contentColor = palette.primaryText) {
                Icon(Icons.Default.Add, contentDescription = "Add habit")
            }
        },
        containerColor = palette.canvas,
    ) { padding ->
        if (rows.isEmpty()) {
            Column(
                Modifier.fillMaxSize().padding(padding).padding(24.dp),
                verticalArrangement = Arrangement.Center,
                horizontalAlignment = Alignment.CenterHorizontally,
            ) {
                Text(stringResource(R.string.habits_emptyTitle), color = palette.textPrimary, fontWeight = FontWeight.SemiBold, fontSize = 16.sp)
                Text(stringResource(R.string.habits_emptyDesc), color = palette.textSecondary, fontSize = 13.sp)
            }
        } else {
            LazyColumn(
                modifier = modifier.fillMaxSize().padding(padding).padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                item {
                }
                items(rows, key = { it.habit.id }) { row ->
                    val token = palette.accent(row.habit.color)
                    SectionCard {
                        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                            Column(Modifier.weight(1f).clickable { editing = row.habit }) {
                                Text(row.habit.name, color = palette.textPrimary, fontWeight = FontWeight.Medium)
                                Text(
                                    "Streak ${row.streak}d · 30d rate ${row.ratePct}%",
                                    color = palette.textSecondary, fontSize = 12.sp,
                                )
                            }
                            Box(
                                modifier = Modifier
                                    .size(36.dp)
                                    .clip(CircleShape)
                                    .background(if (row.doneToday) token.solid else palette.surface)
                                    .clickable { viewModel.toggleToday(row.habit, DateUtils.getCurrentSessionSlot()) },
                                contentAlignment = Alignment.Center,
                            ) {
                                if (row.doneToday) {
                                    Icon(Icons.Default.Check, contentDescription = "Done today", tint = palette.primaryText)
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    editing?.let { h ->
        var name by remember(h.id) { mutableStateOf(h.name) }
        androidx.compose.material3.AlertDialog(
            onDismissRequest = { editing = null },
            title = { Text("Edit habit") },
            text = { androidx.compose.material3.OutlinedTextField(name, { name = it }) },
            confirmButton = { androidx.compose.material3.TextButton({ viewModel.renameHabit(h.id, name); editing = null }) { Text("Save") } },
            dismissButton = { androidx.compose.material3.TextButton({ viewModel.deleteHabit(h.id); editing = null }) { Text("Delete") } },
        )
    }

    if (showAddDialog) {
        AddHabitDialog(
            onDismiss = { showAddDialog = false },
            onConfirm = { name ->
                viewModel.addHabit(name, category = "General", color = AccentColorKey.TEAL, frequency = com.zpro.mobile.data.model.HabitFrequency.DAILY, weeklyTarget = 7)
                showAddDialog = false
            },
        )
    }
}

@Composable
private fun AddHabitDialog(onDismiss: () -> Unit, onConfirm: (String) -> Unit) {
    var text by remember { mutableStateOf("") }
    androidx.compose.material3.AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("New habit") },
        text = {
            androidx.compose.material3.OutlinedTextField(value = text, onValueChange = { text = it }, label = { Text("Habit name") })
        },
        confirmButton = {
            androidx.compose.material3.TextButton(onClick = { onConfirm(text) }, enabled = text.isNotBlank()) { Text("Add") }
        },
        dismissButton = { androidx.compose.material3.TextButton(onClick = onDismiss) { Text("Cancel") } },
    )
}
