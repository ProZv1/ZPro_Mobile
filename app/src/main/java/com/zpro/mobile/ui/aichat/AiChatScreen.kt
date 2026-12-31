package com.zpro.mobile.ui.aichat

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Send
import androidx.compose.material.icons.automirrored.filled.VolumeOff
import androidx.compose.material.icons.automirrored.filled.VolumeUp
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.zpro.mobile.R
import com.zpro.mobile.ai.AiMessageMode
import com.zpro.mobile.ai.AiMessageRole
import com.zpro.mobile.ai.AiProviderPreset
import com.zpro.mobile.data.model.NavTab
import com.zpro.mobile.ui.i18n.I18n
import com.zpro.mobile.ui.theme.ZProTheme

@Composable
fun AiChatScreen(
    viewModel: AiChatViewModel,
    onClose: () -> Unit,
    onNavigateTab: (NavTab) -> Unit,
    modifier: Modifier = Modifier,
) {
    val ui by viewModel.uiState.collectAsState()
    val palette = ZProTheme.palette

    DisposableEffect(viewModel) {
        viewModel.onScreenOpened()
        onDispose { viewModel.onScreenClosed() }
    }
    LaunchedEffect(ui.pendingTab) {
        ui.pendingTab?.let {
            viewModel.onTabNavigated()
            onNavigateTab(it)
        }
    }

    Column(
        modifier = modifier.fillMaxSize().background(palette.canvas).padding(horizontal = 14.dp, vertical = 8.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f)) {
                Text(stringResource(R.string.ai_modalTitle), color = palette.textPrimary, fontSize = 17.sp, fontWeight = FontWeight.Bold)
                Text(
                    text = if (ui.config.apiKey.isBlank()) {
                        stringResource(R.string.ai_modeOffline)
                    } else {
                        "${ui.config.provider.name} · ${stringResource(R.string.ai_modeOnline)}"
                    },
                    color = palette.textMuted,
                    fontSize = 11.sp,
                )
            }
            IconButton(onClick = viewModel::toggleTts) {
                Icon(
                    if (ui.config.ttsEnabled) Icons.AutoMirrored.Filled.VolumeUp else Icons.AutoMirrored.Filled.VolumeOff,
                    contentDescription = stringResource(R.string.ai_speakDesc),
                    tint = if (ui.config.ttsEnabled) palette.textPrimary else palette.textMuted,
                )
            }
            IconButton(onClick = viewModel::toggleSettings) {
                Icon(
                    Icons.Default.Settings,
                    contentDescription = stringResource(R.string.ai_settingsDesc),
                    tint = if (ui.settingsOpen) palette.primaryBg else palette.textPrimary,
                )
            }
            IconButton(onClick = onClose) {
                Icon(Icons.Default.Close, contentDescription = stringResource(R.string.ai_closeDesc), tint = palette.textSecondary)
            }
        }

        if (ui.settingsOpen) {
            SettingsPanel(ui, viewModel)
        } else {
            ChatPanel(ui, viewModel)
        }
    }
}

@Composable
private fun ColumnScope.ChatPanel(ui: AiChatUiState, viewModel: AiChatViewModel) {
    val palette = ZProTheme.palette
    val isRTL = I18n.isRTL
    val listState = rememberLazyListState()
    // +1 for the welcome bubble; the spinner adds one more while sending.
    val rowCount = ui.items.size + 1 + if (ui.sending) 1 else 0

    LaunchedEffect(rowCount) { listState.animateScrollToItem(rowCount - 1) }

    LazyColumn(
        state = listState,
        modifier = Modifier.weight(1f).fillMaxWidth(),
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        item(key = "welcome") { Bubble(isUser = false, text = stringResource(R.string.ai_welcomeMsg)) }
        items(ui.items, key = { it.message.id }) { item ->
            val failures = item.outcomes.filterIsInstance<ActionOutcome.Failed>()
            val offlineFailure = item.message.mode == AiMessageMode.OFFLINE_INTENT && failures.isNotEmpty()
            val text = when {
                item.isError -> stringResource(R.string.ai_errorMsg)
                offlineFailure -> failureText(failures.first().reason)
                else -> item.message.text
            }
            Bubble(
                isUser = item.message.role == AiMessageRole.USER,
                text = text,
                outcomes = if (offlineFailure) emptyList() else item.outcomes,
            )
        }
        if (ui.sending) {
            item(key = "sending") {
                CircularProgressIndicator(Modifier.padding(8.dp).size(20.dp), color = palette.textPrimary, strokeWidth = 2.dp)
            }
        }
    }

    val chips = listOf(
        stringResource(R.string.ai_chipSummary),
        stringResource(R.string.ai_chipAnalytics),
        stringResource(R.string.ai_chipLog),
    )
    Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        chips.forEach { chip ->
            Pill(text = chip, selected = false, enabled = !ui.sending) { viewModel.send(isRTL, chip) }
        }
    }

    Row(verticalAlignment = Alignment.CenterVertically) {
        OutlinedTextField(
            value = ui.input,
            onValueChange = viewModel::onInputChange,
            modifier = Modifier.weight(1f),
            placeholder = { Text(stringResource(R.string.ai_inputPlaceholder), color = palette.textMuted) },
            maxLines = 4,
            keyboardOptions = KeyboardOptions(imeAction = ImeAction.Send),
            keyboardActions = KeyboardActions(onSend = { viewModel.send(isRTL) }),
            colors = fieldColors(),
        )
        IconButton(onClick = { viewModel.send(isRTL) }, enabled = !ui.sending && ui.input.isNotBlank()) {
            Icon(
                Icons.AutoMirrored.Filled.Send,
                contentDescription = stringResource(R.string.ai_sendDesc),
                tint = if (!ui.sending && ui.input.isNotBlank()) palette.primaryBg else palette.textMuted,
            )
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun Bubble(isUser: Boolean, text: String, outcomes: List<ActionOutcome> = emptyList()) {
    val palette = ZProTheme.palette
    val shape = RoundedCornerShape(14.dp)
    Box(Modifier.fillMaxWidth(), contentAlignment = if (isUser) Alignment.CenterEnd else Alignment.CenterStart) {
        Column(
            Modifier
                .widthIn(max = 300.dp)
                .clip(shape)
                .background(if (isUser) palette.primaryBg else palette.surface)
                .border(1.dp, if (isUser) palette.primaryBg else palette.border, shape)
                .padding(horizontal = 12.dp, vertical = 9.dp),
        ) {
            Text(text, color = if (isUser) palette.primaryText else palette.textPrimary, fontSize = 14.sp)
            if (outcomes.isNotEmpty()) {
                FlowRow(
                    modifier = Modifier.padding(top = 6.dp),
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                    verticalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                    outcomes.forEach { outcome ->
                        Text(
                            text = badgeText(outcome),
                            color = if (outcome is ActionOutcome.Failed) palette.warning else palette.textSecondary,
                            fontSize = 11.sp,
                            fontWeight = FontWeight.SemiBold,
                            modifier = Modifier
                                .clip(RoundedCornerShape(50))
                                .background(palette.card)
                                .border(1.dp, palette.borderStrong, RoundedCornerShape(50))
                                .padding(horizontal = 8.dp, vertical = 3.dp),
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun badgeText(outcome: ActionOutcome): String = when (outcome) {
    is ActionOutcome.Switched -> "${stringResource(R.string.ai_toolSwitched)}: ${
        stringResource(
            when (outcome.tab) {
                NavTab.TODAY -> R.string.tabs_today
                NavTab.PLANNER -> R.string.tabs_planner
                NavTab.HABITS -> R.string.tabs_habits
                NavTab.NUTRITION -> R.string.tabs_nutrition
                NavTab.ANALYTICS -> R.string.tabs_analytics
            },
        )
    }"
    is ActionOutcome.AddedTask -> "${stringResource(R.string.ai_toolAddedTask)}: ${outcome.text}"
    is ActionOutcome.ToggledHabit -> "${stringResource(R.string.ai_toolToggledHabit)}: ${outcome.name}"
    is ActionOutcome.LoggedFood -> "${stringResource(R.string.ai_toolLoggedFood)}: ${outcome.calories} kcal"
    ActionOutcome.Summary -> stringResource(R.string.ai_toolSummary)
    is ActionOutcome.Failed -> failureText(outcome.reason)
}

@Composable
private fun failureText(reason: FailReason): String = stringResource(
    when (reason) {
        FailReason.NO_TABLE -> R.string.ai_failNoTable
        FailReason.NO_HABIT -> R.string.ai_failNoHabit
        FailReason.BAD_CALORIES -> R.string.ai_failBadCalories
        FailReason.INVALID -> R.string.ai_failInvalid
        FailReason.SAVE_ERROR -> R.string.ai_failSave
    },
)

@Composable
private fun ColumnScope.SettingsPanel(ui: AiChatUiState, viewModel: AiChatViewModel) {
    val palette = ZProTheme.palette
    val draft = ui.draft

    Column(
        modifier = Modifier.weight(1f).fillMaxWidth().verticalScroll(rememberScrollState()),
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        Text(stringResource(R.string.ai_providerLabel), color = palette.textSecondary, fontSize = 13.sp)
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            AiProviderPreset.entries.forEach { provider ->
                Pill(text = provider.name, selected = draft.provider == provider) { viewModel.selectProvider(provider) }
            }
        }
        SettingsField(stringResource(R.string.ai_apiKeyLabel), draft.apiKey, stringResource(R.string.ai_apiKeyPlaceholder), secret = true) {
            viewModel.editDraft(draft.copy(apiKey = it))
        }
        SettingsField(stringResource(R.string.ai_modelLabel), draft.model) { viewModel.editDraft(draft.copy(model = it)) }
        SettingsField(stringResource(R.string.ai_baseUrlLabel), draft.baseUrl) { viewModel.editDraft(draft.copy(baseUrl = it)) }
        Button(
            onClick = viewModel::saveSettings,
            modifier = Modifier.fillMaxWidth(),
            colors = ButtonDefaults.buttonColors(containerColor = palette.primaryBg, contentColor = palette.primaryText),
        ) {
            Text(stringResource(R.string.ai_saveSettingsBtn))
        }
    }
}

@Composable
private fun SettingsField(
    label: String,
    value: String,
    placeholder: String = "",
    secret: Boolean = false,
    onChange: (String) -> Unit,
) {
    val palette = ZProTheme.palette
    Column {
        Text(label, color = palette.textSecondary, fontSize = 13.sp)
        OutlinedTextField(
            value = value,
            onValueChange = onChange,
            modifier = Modifier.fillMaxWidth(),
            singleLine = true,
            placeholder = { Text(placeholder, color = palette.textMuted) },
            visualTransformation = if (secret) PasswordVisualTransformation() else VisualTransformation.None,
            keyboardOptions = KeyboardOptions(
                keyboardType = if (secret) KeyboardType.Password else KeyboardType.Uri,
                autoCorrectEnabled = false,
            ),
            colors = fieldColors(),
        )
    }
}

@Composable
private fun Pill(text: String, selected: Boolean, enabled: Boolean = true, onClick: () -> Unit) {
    val palette = ZProTheme.palette
    Text(
        text = text,
        color = if (selected) palette.primaryText else palette.textPrimary,
        fontSize = 12.sp,
        fontWeight = FontWeight.SemiBold,
        modifier = Modifier
            .clip(RoundedCornerShape(50))
            .background(if (selected) palette.primaryBg else palette.surface)
            .border(1.dp, if (selected) palette.primaryBg else palette.border, RoundedCornerShape(50))
            .clickable(enabled = enabled, onClick = onClick)
            .padding(horizontal = 14.dp, vertical = 8.dp),
    )
}

@Composable
private fun fieldColors() = OutlinedTextFieldDefaults.colors(
    focusedTextColor = ZProTheme.palette.textPrimary,
    unfocusedTextColor = ZProTheme.palette.textPrimary,
    focusedContainerColor = ZProTheme.palette.surface,
    unfocusedContainerColor = ZProTheme.palette.surface,
    focusedBorderColor = ZProTheme.palette.primaryBg,
    unfocusedBorderColor = ZProTheme.palette.borderStrong,
    cursorColor = ZProTheme.palette.primaryBg,
)
