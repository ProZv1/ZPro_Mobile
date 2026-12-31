package com.zpro.mobile.ui.lansync

import android.Manifest
import android.content.pm.PackageManager
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Close
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.ContextCompat
import com.zpro.mobile.R
import com.zpro.mobile.data.model.LanSyncConflict
import com.zpro.mobile.data.model.LanWorkspaceSummary
import com.zpro.mobile.data.model.SyncConnectionState
import com.zpro.mobile.ui.common.SectionCard
import com.zpro.mobile.ui.theme.ZProTheme
import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.time.format.FormatStyle

private enum class Confirm { PULL, UNPAIR }

@Composable
fun LanSyncScreen(viewModel: LanSyncViewModel, onClose: () -> Unit, modifier: Modifier = Modifier) {
    val ui by viewModel.uiState.collectAsState()
    val palette = ZProTheme.palette
    val context = LocalContext.current
    var scanning by remember { mutableStateOf(false) }
    var confirm by remember { mutableStateOf<Confirm?>(null) }

    val permissionDenied = stringResource(R.string.lanSync_cameraPermissionDenied)
    val permissionLauncher = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        if (granted) scanning = true else viewModel.showError(permissionDenied)
    }

    Column(
        modifier = modifier
            .fillMaxSize()
            .background(palette.canvas)
            .verticalScroll(rememberScrollState())
            .padding(14.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f)) {
                Text(stringResource(R.string.lanSync_title), color = palette.textPrimary, fontSize = 18.sp, fontWeight = FontWeight.Bold)
                Text(stringResource(R.string.lanSync_subtitle), color = palette.textSecondary, fontSize = 12.sp)
            }
            IconButton(onClick = onClose) {
                Icon(Icons.Default.Close, contentDescription = stringResource(R.string.lanSync_closeDesc), tint = palette.textSecondary)
            }
        }

        if (ui.busy) LinearProgressIndicator(Modifier.fillMaxWidth(), color = palette.primaryBg)
        ui.feedback?.let {
            Text(it.message, color = if (it.ok) palette.success else palette.warning, fontSize = 13.sp)
        }

        val conflict = ui.conflict
        if (conflict != null) {
            ConflictCard(conflict, ui.busy, viewModel)
        } else if (scanning) {
            SectionCard {
                Text(stringResource(R.string.lanSync_scanQrTitle), color = palette.textPrimary, fontWeight = FontWeight.SemiBold)
                QrScanner(
                    onScanned = { scanning = false; viewModel.pairFromQr(it) },
                    onError = { scanning = false; viewModel.showError(it) },
                    modifier = Modifier.fillMaxWidth().height(320.dp).padding(vertical = 10.dp),
                )
                Text(stringResource(R.string.lanSync_scanQrHint), color = palette.textMuted, fontSize = 12.sp)
                TextButton(onClick = { scanning = false }) {
                    Text(stringResource(R.string.utilities_cancel), color = palette.textPrimary)
                }
            }
        } else {
            val config = ui.config
            if (config != null) {
                SectionCard {
                    Text(config.deviceName, color = palette.textPrimary, fontWeight = FontWeight.Bold)
                    Text("${config.host}:${config.port}", color = palette.textSecondary, fontSize = 12.sp)
                    Text(
                        stringResource(
                            when (ui.connection) {
                                SyncConnectionState.OFFLINE -> R.string.syncPill_offline
                                SyncConnectionState.SEARCHING -> R.string.syncPill_searching
                                SyncConnectionState.CONNECTED -> R.string.syncPill_connected
                                SyncConnectionState.SYNCING -> R.string.syncPill_syncing
                            },
                        ),
                        color = if (ui.connection == SyncConnectionState.CONNECTED) palette.success else palette.textMuted,
                        fontSize = 12.sp,
                    )
                    Text(
                        "${stringResource(R.string.lanSync_lastSyncLabel)}: " +
                            (formatTime(config.lastSyncAt) ?: stringResource(R.string.lanSync_never)),
                        color = palette.textSecondary,
                        fontSize = 12.sp,
                    )
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Column(Modifier.weight(1f)) {
                            Text(stringResource(R.string.lanSync_autoSyncTitle), color = palette.textPrimary, fontSize = 13.sp)
                            Text(stringResource(R.string.lanSync_autoSyncDesc), color = palette.textMuted, fontSize = 11.sp)
                        }
                        Switch(checked = config.autoSync, onCheckedChange = viewModel::setAutoSync)
                    }
                    PrimaryButton(stringResource(R.string.lanSync_syncNow), !ui.busy, Modifier.fillMaxWidth(), viewModel::syncNow)
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        SecondaryButton(stringResource(R.string.lanSync_pullDesktop), !ui.busy, Modifier.weight(1f)) { confirm = Confirm.PULL }
                        SecondaryButton(stringResource(R.string.lanSync_pushDesktop), !ui.busy, Modifier.weight(1f), viewModel::push)
                    }
                    SecondaryButton(stringResource(R.string.lanSync_testPing), !ui.busy, Modifier.fillMaxWidth(), viewModel::testConnection)
                    TextButton(onClick = { confirm = Confirm.UNPAIR }, enabled = !ui.busy) {
                        Text(stringResource(R.string.lanSync_unpairBtn), color = palette.warning)
                    }
                }
            }

            SectionCard {
                Text(
                    stringResource(if (config != null) R.string.lanSync_rePairHeading else R.string.lanSync_pairHeading),
                    color = palette.textPrimary,
                    fontWeight = FontWeight.SemiBold,
                )
                PrimaryButton(stringResource(R.string.lanSync_scanQrBtn), !ui.busy, Modifier.fillMaxWidth()) {
                    if (ContextCompat.checkSelfPermission(context, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) {
                        scanning = true
                    } else {
                        permissionLauncher.launch(Manifest.permission.CAMERA)
                    }
                }
                Text(stringResource(R.string.lanSync_orManual), color = palette.textMuted, fontSize = 12.sp)
                Field(stringResource(R.string.lanSync_hostLabel), ui.host, KeyboardType.Uri, onChange = viewModel::onHostChange)
                Field(stringResource(R.string.lanSync_portLabel), ui.port, KeyboardType.Number, onChange = viewModel::onPortChange)
                Field(
                    stringResource(R.string.lanSync_tokenLabel),
                    ui.token,
                    KeyboardType.Password,
                    stringResource(R.string.lanSync_tokenPlaceholder),
                    viewModel::onTokenChange,
                )
                PrimaryButton(stringResource(R.string.lanSync_connectPairBtn), !ui.busy, Modifier.fillMaxWidth(), viewModel::pairManually)
            }
            // The format argument turns the resource's "%%" into "%".
            Text(stringResource(R.string.lanSync_lanNote, ""), color = palette.textMuted, fontSize = 11.sp)
        }
    }

    confirm?.let { which ->
        val unpair = which == Confirm.UNPAIR
        AlertDialog(
            onDismissRequest = { confirm = null },
            title = { Text(stringResource(if (unpair) R.string.lanSync_unpairConfirmTitle else R.string.lanSync_pullConfirmTitle)) },
            text = { Text(stringResource(if (unpair) R.string.lanSync_unpairConfirmBody else R.string.lanSync_pullConfirmBody)) },
            confirmButton = {
                TextButton(onClick = { confirm = null; if (unpair) viewModel.unpair() else viewModel.pull() }) {
                    Text(stringResource(if (unpair) R.string.lanSync_unpairBtn else R.string.lanSync_pullDesktop))
                }
            },
            dismissButton = {
                TextButton(onClick = { confirm = null }) { Text(stringResource(R.string.utilities_cancel)) }
            },
        )
    }
}

@Composable
private fun ConflictCard(conflict: LanSyncConflict, busy: Boolean, viewModel: LanSyncViewModel) {
    val palette = ZProTheme.palette
    SectionCard {
        Text(stringResource(R.string.lanSync_conflictTitle), color = palette.warning, fontWeight = FontWeight.Bold)
        Text(stringResource(R.string.lanSync_conflictDesc), color = palette.textSecondary, fontSize = 13.sp)
        Version(
            "${stringResource(R.string.lanSync_desktopCopy)} · ${conflict.desktopDeviceName}",
            formatTime(conflict.desktopUpdatedAt) ?: conflict.desktopUpdatedAt,
            conflict.desktopSummary,
        )
        Version(
            stringResource(R.string.lanSync_mobileCopy),
            stringResource(R.string.lanSync_mobileUnknownTime),
            conflict.localSummary,
        )
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            PrimaryButton(stringResource(R.string.lanSync_useDesktop), !busy, Modifier.weight(1f), viewModel::useDesktop)
            PrimaryButton(stringResource(R.string.lanSync_useMobile), !busy, Modifier.weight(1f), viewModel::useMobile)
        }
        TextButton(onClick = viewModel::dismissConflict, enabled = !busy) {
            Text(stringResource(R.string.utilities_cancel), color = palette.textPrimary)
        }
    }
}

@Composable
private fun Version(title: String, updated: String, summary: LanWorkspaceSummary) {
    val palette = ZProTheme.palette
    Column(Modifier.padding(vertical = 8.dp)) {
        Text(title, color = palette.textPrimary, fontWeight = FontWeight.SemiBold)
        Text(updated, color = palette.textMuted, fontSize = 11.sp)
        Text(
            "${summary.tables} ${stringResource(R.string.utilities_statTables)} · " +
                "${summary.habits} ${stringResource(R.string.utilities_statHabits)} · " +
                "${summary.foods} ${stringResource(R.string.utilities_statFoods)} · " +
                "${summary.logs} ${stringResource(R.string.utilities_statLogs)}",
            color = palette.textSecondary,
            fontSize = 12.sp,
        )
    }
}

private fun formatTime(iso: String?): String? = iso?.let {
    runCatching {
        DateTimeFormatter.ofLocalizedDateTime(FormatStyle.MEDIUM, FormatStyle.SHORT)
            .format(Instant.parse(it).atZone(ZoneId.systemDefault()))
    }.getOrNull()
}

@Composable
private fun PrimaryButton(text: String, enabled: Boolean, modifier: Modifier, onClick: () -> Unit) {
    val palette = ZProTheme.palette
    Button(
        onClick = onClick,
        enabled = enabled,
        modifier = modifier,
        colors = ButtonDefaults.buttonColors(containerColor = palette.primaryBg, contentColor = palette.primaryText),
    ) { Text(text) }
}

@Composable
private fun SecondaryButton(text: String, enabled: Boolean, modifier: Modifier, onClick: () -> Unit) {
    OutlinedButton(onClick = onClick, enabled = enabled, modifier = modifier) {
        Text(text, color = ZProTheme.palette.textPrimary)
    }
}

@Composable
private fun Field(
    label: String,
    value: String,
    type: KeyboardType,
    placeholder: String = "",
    onChange: (String) -> Unit,
) {
    val palette = ZProTheme.palette
    OutlinedTextField(
        value = value,
        onValueChange = onChange,
        label = { Text(label) },
        placeholder = { Text(placeholder) },
        singleLine = true,
        keyboardOptions = KeyboardOptions(keyboardType = type, autoCorrectEnabled = false),
        modifier = Modifier.fillMaxWidth(),
        colors = OutlinedTextFieldDefaults.colors(
            focusedTextColor = palette.textPrimary,
            unfocusedTextColor = palette.textPrimary,
            focusedBorderColor = palette.primaryBg,
            unfocusedBorderColor = palette.borderStrong,
            focusedLabelColor = palette.textSecondary,
            unfocusedLabelColor = palette.textSecondary,
        ),
    )
}
