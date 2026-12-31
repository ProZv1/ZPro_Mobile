package com.zpro.mobile.ui.aichat

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.zpro.mobile.ai.AiChatMessage
import com.zpro.mobile.ai.AiConfig
import com.zpro.mobile.ai.AiMessageMode
import com.zpro.mobile.ai.AiMessageRole
import com.zpro.mobile.ai.AiProviderPreset
import com.zpro.mobile.ai.AiService
import com.zpro.mobile.ai.AiToolAction
import com.zpro.mobile.ai.AiToolActionType
import com.zpro.mobile.ai.SpeechService
import com.zpro.mobile.data.model.FoodLogEntry
import com.zpro.mobile.data.model.MealType
import com.zpro.mobile.data.model.NavTab
import com.zpro.mobile.data.model.SessionSlot
import com.zpro.mobile.data.model.computeDailyTotals
import com.zpro.mobile.data.repository.GoalRepository
import com.zpro.mobile.data.repository.LogRepository
import com.zpro.mobile.data.repository.WorkspaceRepository
import com.zpro.mobile.data.seed.createDefaultAppState
import com.zpro.mobile.util.DateUtils
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import java.time.Instant
import java.util.Locale
import java.util.UUID
import javax.inject.Inject
import kotlin.math.roundToInt

data class ChatItem(
    val message: AiChatMessage,
    val outcomes: List<ActionOutcome> = emptyList(),
    val isError: Boolean = false,
)

data class AiChatUiState(
    val items: List<ChatItem> = emptyList(),
    val input: String = "",
    val sending: Boolean = false,
    /** Last saved config. */
    val config: AiConfig = AiConfig.DEFAULT,
    /** Unsaved edits in the settings panel. */
    val draft: AiConfig = AiConfig.DEFAULT,
    val settingsOpen: Boolean = false,
    val pendingTab: NavTab? = null,
)

/**
 * Activity-scoped (requested in `ZProNavHost`), so the thread survives closing and reopening the
 * chat, like the original's always-mounted modal.
 */
@HiltViewModel
class AiChatViewModel @Inject constructor(
    private val aiService: AiService,
    private val speechService: SpeechService,
    private val workspaceRepository: WorkspaceRepository,
    private val logRepository: LogRepository,
    private val goalRepository: GoalRepository,
) : ViewModel() {

    private val _uiState = MutableStateFlow(AiChatUiState())
    val uiState: StateFlow<AiChatUiState> = _uiState.asStateFlow()

    private var screenVisible = false

    init {
        viewModelScope.launch {
            val config = aiService.loadAiConfig()
            _uiState.update { it.copy(config = config, draft = config) }
        }
    }

    fun onScreenOpened() {
        screenVisible = true
    }

    /** A reply that lands after the chat is closed must not speak or yank the user to another tab. */
    fun onScreenClosed() {
        screenVisible = false
        speechService.stop()
        _uiState.update { it.copy(pendingTab = null) }
    }

    fun onTabNavigated() = _uiState.update { it.copy(pendingTab = null) }

    fun onInputChange(value: String) = _uiState.update { it.copy(input = value) }

    // ─── Settings ─────────────────────────────────────────────────────────────

    fun toggleSettings() = _uiState.update { it.copy(settingsOpen = !it.settingsOpen, draft = it.config) }

    fun editDraft(draft: AiConfig) = _uiState.update { it.copy(draft = draft) }

    fun selectProvider(provider: AiProviderPreset) = _uiState.update {
        val (baseUrl, model) = when (provider) {
            AiProviderPreset.OPENAI -> "https://api.openai.com/v1" to "gpt-4o-mini"
            AiProviderPreset.GROQ, AiProviderPreset.CUSTOM -> AiConfig.DEFAULT.baseUrl to AiConfig.DEFAULT.model
        }
        it.copy(draft = it.draft.copy(provider = provider, baseUrl = baseUrl, model = model))
    }

    fun saveSettings() {
        val next = _uiState.value.draft
        _uiState.update { it.copy(config = next, settingsOpen = false) }
        viewModelScope.launch { aiService.saveAiConfig(next) }
    }

    fun toggleTts() {
        val enabled = !_uiState.value.config.ttsEnabled
        if (!enabled) speechService.stop()
        _uiState.update {
            it.copy(config = it.config.copy(ttsEnabled = enabled), draft = it.draft.copy(ttsEnabled = enabled))
        }
        val next = _uiState.value.config
        viewModelScope.launch { aiService.saveAiConfig(next) }
    }

    // ─── Chat ─────────────────────────────────────────────────────────────────

    /** [quickPrompt] is set when a suggestion chip was tapped; the typed draft is then kept. */
    fun send(isRTL: Boolean, quickPrompt: String? = null) {
        val current = _uiState.value
        val prompt = (quickPrompt ?: current.input).trim()
        if (prompt.isEmpty() || current.sending) return

        val history = current.items.filterNot { it.isError }.map { it.message }
        _uiState.update {
            it.copy(
                items = it.items + ChatItem(message(AiMessageRole.USER, prompt)),
                input = if (quickPrompt == null) "" else it.input,
                sending = true,
            )
        }

        viewModelScope.launch {
            try {
                val config = aiService.loadAiConfig()
                // Read fresh on every send, so the date and totals can't be stale.
                val state = workspaceRepository.loadAppState() ?: createDefaultAppState()
                val totals = logRepository.observeEntriesForDate(DateUtils.getTodayISO()).first().computeDailyTotals()
                val goal = goalRepository.ensureSeeded()

                val result = aiService.sendAiMessage(
                    config = config,
                    prompt = prompt,
                    history = history,
                    contextSummary = aiService.buildWorkspaceContextSummary(state, totals, goal, state.eventTagChoices),
                    isRTL = isRTL,
                    state = state,
                    activeDateTotals = totals,
                    dailyMacroGoal = goal,
                )
                val outcomes = execute(result.actions)

                _uiState.update {
                    it.copy(
                        items = it.items + ChatItem(message(AiMessageRole.ASSISTANT, result.reply, result.mode), outcomes),
                        pendingTab = outcomes.filterIsInstance<ActionOutcome.Switched>().lastOrNull()
                            ?.tab?.takeIf { screenVisible },
                    )
                }

                // Offline replies are pre-written success messages; don't read one out if the action failed.
                val falseSuccess = result.mode == AiMessageMode.OFFLINE_INTENT &&
                    outcomes.any { it is ActionOutcome.Failed }
                if (config.ttsEnabled && screenVisible && !falseSuccess) {
                    val arabic = result.reply.any { it in '\u0600'..'\u06FF' }
                    speechService.speakTextSafe(result.reply, if (arabic) Locale("ar") else Locale.ENGLISH)
                }
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                _uiState.update {
                    it.copy(items = it.items + ChatItem(message(AiMessageRole.ASSISTANT, ""), isError = true))
                }
            } finally {
                _uiState.update { it.copy(sending = false) }
            }
        }
    }

    private fun message(role: AiMessageRole, text: String, mode: AiMessageMode? = null) = AiChatMessage(
        id = UUID.randomUUID().toString(),
        role = role,
        text = text,
        createdAt = Instant.now().toString(),
        mode = mode,
    )

    // ─── Tool actions ─────────────────────────────────────────────────────────

    /** Capped so a runaway model reply can't write an unbounded number of changes. */
    private suspend fun execute(actions: List<AiToolAction>): List<ActionOutcome> =
        actions.distinct().take(MAX_ACTIONS).map { action ->
            try {
                execute(action)
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                ActionOutcome.Failed(FailReason.SAVE_ERROR)
            }
        }

    private suspend fun execute(action: AiToolAction): ActionOutcome {
        val payload = action.payload
        val todayISO = DateUtils.getTodayISO()
        val now = Instant.now().toString()

        return when (action.type) {
            AiToolActionType.SWITCH_TAB -> {
                val tab = NavTab.entries.firstOrNull { it.wireValue == payload.text("tab") }
                if (tab == null) ActionOutcome.Failed(FailReason.INVALID) else ActionOutcome.Switched(tab)
            }

            AiToolActionType.ADD_TASK -> {
                val text = payload.text("text") ?: return ActionOutcome.Failed(FailReason.INVALID)
                var added = false
                workspaceRepository.updateAppState(::createDefaultAppState) { state ->
                    val next = addTaskToPlanner(state, text, todayISO, "task-${UUID.randomUUID()}", now)
                    added = next != null
                    next ?: state
                }
                if (added) ActionOutcome.AddedTask(text) else ActionOutcome.Failed(FailReason.NO_TABLE)
            }

            AiToolActionType.TOGGLE_HABIT -> {
                val ref = payload.text("habitId") ?: payload.text("habitName") ?: payload.text("name")
                    ?: return ActionOutcome.Failed(FailReason.NO_HABIT)
                val session = SessionSlot.fromWire(payload.text("session").orEmpty())
                var toggled: String? = null
                workspaceRepository.updateAppState(::createDefaultAppState) { state ->
                    val result = toggleHabit(state, ref, todayISO, session, now)
                    toggled = result?.second
                    result?.first ?: state
                }
                toggled?.let { ActionOutcome.ToggledHabit(it) } ?: ActionOutcome.Failed(FailReason.NO_HABIT)
            }

            AiToolActionType.LOG_CALORIES -> {
                val kcal = payload.number("calories")
                if (kcal == null || kcal <= 0 || kcal > MAX_LOG_CALORIES) {
                    return ActionOutcome.Failed(FailReason.BAD_CALORIES)
                }
                logRepository.add(
                    FoodLogEntry(
                        logDate = todayISO,
                        loggedAt = now,
                        mealType = MealType.fromWire(payload.text("mealType").orEmpty()),
                        name = payload.text("name") ?: "Quick Meal",
                        quantity = 1.0,
                        servingUnit = "جم",
                        servingSize = 100.0,
                        calories = kcal,
                        proteinGrams = 0.0,
                        carbsGrams = 0.0,
                        fatGrams = 0.0,
                    ),
                )
                ActionOutcome.LoggedFood(kcal.roundToInt())
            }

            AiToolActionType.DAILY_SUMMARY -> ActionOutcome.Summary
        }
    }

    private companion object {
        const val MAX_ACTIONS = 5
        const val MAX_LOG_CALORIES = 10_000.0
    }
}
