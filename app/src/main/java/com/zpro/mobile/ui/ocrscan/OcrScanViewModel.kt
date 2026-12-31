package com.zpro.mobile.ui.ocrscan

import android.content.Context
import android.net.Uri
import androidx.annotation.StringRes
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.zpro.mobile.R
import com.zpro.mobile.data.model.FoodLogEntry
import com.zpro.mobile.data.model.MealType
import com.zpro.mobile.data.model.TrackedFoodItem
import com.zpro.mobile.data.repository.FoodRepository
import com.zpro.mobile.data.repository.LogRepository
import com.zpro.mobile.ocr.AiConfigProvider
import com.zpro.mobile.ocr.FieldNote
import com.zpro.mobile.ocr.LabelScanResult
import com.zpro.mobile.ocr.OcrPipeline
import com.zpro.mobile.ocr.OcrSource
import com.zpro.mobile.ocr.VisionOcrMode
import com.zpro.mobile.ocr.VisionOcrService
import com.zpro.mobile.util.DateUtils
import dagger.hilt.android.lifecycle.HiltViewModel
import dagger.hilt.android.qualifiers.ApplicationContext
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.File
import java.time.Instant
import javax.inject.Inject
import kotlin.coroutines.cancellation.CancellationException

enum class OcrStep { START, PROCESSING, REVIEW, SAVED, LOGGED }

data class OcrUiState(
    val step: OcrStep = OcrStep.START,
    val form: OcrReviewForm? = null,
    /** The form as it was before "Normalize /100g", so the button can be toggled back. */
    val beforePer100: OcrReviewForm? = null,
    val notices: List<FieldNote> = emptyList(),
    val source: OcrSource? = null,
    val extractedFieldCount: Int = 0,
    val rawText: String = "",
    val rows: List<String> = emptyList(),
    val savedFood: TrackedFoodItem? = null,
    val busy: Boolean = false,
    @StringRes val error: Int? = null,
    val cloudOcrConfigured: Boolean = false,
    val ocrSpaceKey: String = "",
)

@HiltViewModel
class OcrScanViewModel @Inject constructor(
    @ApplicationContext private val context: Context,
    private val ocrPipeline: OcrPipeline,
    private val visionOcrService: VisionOcrService,
    private val aiConfigProvider: AiConfigProvider,
    private val foodRepository: FoodRepository,
    private val logRepository: LogRepository,
) : ViewModel() {

    private val _uiState = MutableStateFlow(OcrUiState())
    val uiState: StateFlow<OcrUiState> = _uiState.asStateFlow()

    private var scanJob: Job? = null

    init {
        refreshOcrConfig()
    }

    private fun refreshOcrConfig() {
        viewModelScope.launch {
            val config = visionOcrService.loadConfig()
            val hasKey = aiConfigProvider.loadApiKey().isNotBlank() || config.ocrSpaceApiKey.isNotBlank()
            _uiState.update {
                it.copy(
                    cloudOcrConfigured = hasKey && config.mode != VisionOcrMode.MLKIT_ONLY,
                    ocrSpaceKey = config.ocrSpaceApiKey,
                )
            }
        }
    }

    fun saveOcrSpaceKey(key: String) {
        viewModelScope.launch {
            visionOcrService.saveConfig(visionOcrService.loadConfig().copy(ocrSpaceApiKey = key.trim()))
            refreshOcrConfig()
        }
    }

    /** [tempFile] is the camera capture, deleted once the scan finishes or is cancelled. */
    fun scanImage(uri: Uri, tempFile: File? = null) {
        scanJob?.cancel()
        _uiState.update { it.copy(step = OcrStep.PROCESSING, error = null) }
        scanJob = viewModelScope.launch {
            try {
                val result = withContext(Dispatchers.Default) {
                    ocrPipeline.scanLabelFromCamera(context, uri, normalizeToPer100 = false)
                }
                when (result) {
                    is LabelScanResult.Success -> showReview(result)
                    is LabelScanResult.Failure -> showScanError(R.string.nutrition_ocr_emptyTextMsg)
                }
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                showScanError(R.string.nutrition_ocr_genericErrorMsg)
            } catch (e: OutOfMemoryError) {
                showScanError(R.string.nutrition_ocr_genericErrorMsg)
            } finally {
                tempFile?.delete()
            }
        }
    }

    fun parsePastedText(text: String) {
        if (text.isBlank()) {
            _uiState.update { it.copy(error = R.string.nutrition_ocr_emptyTextMsg) }
            return
        }
        val result = ocrPipeline.scanLabelFromPastedText(text, normalizeToPer100 = false)
        if (result is LabelScanResult.Success) showReview(result)
    }

    fun onCameraError() = showScanError(R.string.nutrition_ocr_genericErrorMsg)

    private fun showScanError(@StringRes error: Int) =
        _uiState.update { it.copy(step = OcrStep.START, error = error) }

    private fun showReview(result: LabelScanResult.Success) = _uiState.update {
        it.copy(
            step = OcrStep.REVIEW,
            form = OcrReviewForm.from(result.label),
            beforePer100 = null,
            // The macro mismatch banner is recomputed from the editable values instead.
            notices = result.label.notices - FieldNote.MACRO_MISMATCH + FieldNote.MACRO_MISMATCH,
            source = result.ocr.source,
            extractedFieldCount = result.label.extractedFieldCount,
            rawText = result.ocr.rawText,
            rows = result.label.rows.map { row -> row.text },
            savedFood = null,
            error = null,
        )
    }

    fun editForm(change: (OcrReviewForm) -> OcrReviewForm) =
        _uiState.update { it.copy(form = it.form?.let(change), error = null) }

    fun togglePer100() = _uiState.update { state ->
        val form = state.form ?: return@update state
        val before = state.beforePer100
        if (before == null) {
            state.copy(form = form.convertedToPer100(), beforePer100 = form)
        } else {
            state.copy(form = before.copy(name = form.name, brand = form.brand), beforePer100 = null)
        }
    }

    fun dismissNotice(note: FieldNote) = _uiState.update { it.copy(notices = it.notices - note) }

    fun save() {
        val state = _uiState.value
        val form = state.form ?: return
        if (state.busy) return
        val problem = form.validate()
        if (problem != null) {
            val message = when (problem) {
                FormError.MISSING_NAME -> R.string.nutrition_foodForm_nameRequired
                FormError.INVALID_SERVING -> R.string.nutrition_foodForm_servingRequired
                FormError.MISSING_REQUIRED -> R.string.ocrscan_requiredMsg
                FormError.INVALID_NUMBER -> R.string.ocrscan_invalidNumber
            }
            _uiState.update { it.copy(error = message) }
            return
        }
        _uiState.update { it.copy(busy = true, error = null) }
        viewModelScope.launch {
            try {
                val saved = foodRepository.upsert(form.toFood(Instant.now().toString()))
                _uiState.update { it.copy(step = OcrStep.SAVED, savedFood = saved, busy = false) }
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                _uiState.update { it.copy(busy = false, error = R.string.ocrscan_saveError) }
            }
        }
    }

    /** [amount] is in the food's unit (g or ml); the log stores it as a number of servings. */
    fun log(amount: String, mealType: MealType) {
        val state = _uiState.value
        val food = state.savedFood ?: return
        if (state.busy) return
        val eaten = parseDecimal(amount)?.takeIf { it > 0 }
        if (eaten == null) {
            _uiState.update { it.copy(error = R.string.nutrition_quantityPicker_invalidAmount) }
            return
        }
        _uiState.update { it.copy(busy = true, error = null) }
        viewModelScope.launch {
            try {
                logRepository.add(FoodLogEntry.fromFood(food, eaten / food.servingSize, mealType, DateUtils.getTodayISO()))
                _uiState.update { it.copy(step = OcrStep.LOGGED, busy = false) }
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                _uiState.update { it.copy(busy = false, error = R.string.ocrscan_logError) }
            }
        }
    }

    /** Back to the capture options, abandoning any scan in progress. */
    fun reset() {
        scanJob?.cancel()
        _uiState.update {
            OcrUiState(cloudOcrConfigured = it.cloudOcrConfigured, ocrSpaceKey = it.ocrSpaceKey)
        }
    }
}
