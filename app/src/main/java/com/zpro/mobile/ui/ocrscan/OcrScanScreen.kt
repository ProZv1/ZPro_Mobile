package com.zpro.mobile.ui.ocrscan

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.provider.Settings
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.ScrollState
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Close
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.ContextCompat
import androidx.hilt.navigation.compose.hiltViewModel
import com.zpro.mobile.R
import com.zpro.mobile.data.model.MEAL_TYPE_META
import com.zpro.mobile.data.model.MEAL_TYPE_ORDER
import com.zpro.mobile.data.model.MealType
import com.zpro.mobile.ocr.FieldConfidence
import com.zpro.mobile.ocr.FieldNote
import com.zpro.mobile.ocr.OcrSource
import com.zpro.mobile.ui.common.SectionCard
import com.zpro.mobile.ui.theme.ZProTheme
import com.zpro.mobile.util.MetricNutritionUnit

/** Scan a nutrition label (camera, gallery or pasted text), review it, save the food and log it. */
@Composable
fun OcrScanScreen(
    onClose: () -> Unit,
    modifier: Modifier = Modifier,
    viewModel: OcrScanViewModel = hiltViewModel(),
) {
    val state by viewModel.uiState.collectAsState()
    val palette = ZProTheme.palette
    var cameraOpen by rememberSaveable { mutableStateOf(false) }

    BackHandler(enabled = cameraOpen || state.step == OcrStep.PROCESSING || state.step == OcrStep.REVIEW) {
        if (cameraOpen) cameraOpen = false else viewModel.reset()
    }

    Column(modifier.fillMaxSize().background(palette.canvas).padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
            Text(
                stringResource(if (state.step == OcrStep.REVIEW) R.string.nutrition_ocr_reviewTitle else R.string.nutrition_ocr_title),
                color = palette.textPrimary, fontWeight = FontWeight.Bold, fontSize = 18.sp,
                modifier = Modifier.weight(1f),
            )
            IconButton(onClick = onClose) {
                Icon(Icons.Default.Close, contentDescription = stringResource(R.string.ai_closeDesc), tint = palette.textPrimary)
            }
        }

        if (cameraOpen) {
            LabelCamera(
                onCaptured = { uri, file ->
                    cameraOpen = false
                    viewModel.scanImage(uri, file)
                },
                onCancel = { cameraOpen = false },
                onError = {
                    cameraOpen = false
                    viewModel.onCameraError()
                },
            )
        } else {
            // Each step gets its own scroll position.
            val scroll = remember(state.step) { ScrollState(0) }
            Column(Modifier.fillMaxSize().verticalScroll(scroll), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                state.error?.let { if (state.step != OcrStep.REVIEW) ErrorText(it) }
                when (state.step) {
                    OcrStep.START -> StartStep(state, viewModel, onOpenCamera = { cameraOpen = true })
                    OcrStep.PROCESSING -> {
                        CircularProgressIndicator(color = palette.primaryBg)
                        Text(stringResource(R.string.nutrition_ocr_stageRecognizing), color = palette.textPrimary)
                        OutlinedButton(onClick = viewModel::reset) { Text(stringResource(R.string.nutrition_ocr_cancelBtn)) }
                    }
                    OcrStep.REVIEW -> ReviewStep(state, viewModel)
                    OcrStep.SAVED -> LogStep(state, viewModel, onClose)
                    OcrStep.LOGGED -> {
                        Text(stringResource(R.string.ocrscan_loggedMsg), color = palette.textPrimary)
                        Button(onClick = onClose) { Text(stringResource(R.string.ocrscan_doneBtn)) }
                        OutlinedButton(onClick = viewModel::reset) { Text(stringResource(R.string.ocrscan_scanAnotherBtn)) }
                    }
                }
            }
        }
    }
}

@Composable
private fun ErrorText(message: Int) {
    Text(stringResource(message), color = ZProTheme.palette.danger)
}

@Composable
private fun StartStep(state: OcrUiState, viewModel: OcrScanViewModel, onOpenCamera: () -> Unit) {
    val context = LocalContext.current
    val palette = ZProTheme.palette
    var permissionDenied by rememberSaveable { mutableStateOf(false) }
    var pasteOpen by rememberSaveable { mutableStateOf(false) }
    var pasted by rememberSaveable { mutableStateOf("") }
    var keyOpen by rememberSaveable { mutableStateOf(false) }

    val permission = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        permissionDenied = !granted
        if (granted) onOpenCamera()
    }
    val gallery = rememberLauncherForActivityResult(ActivityResultContracts.PickVisualMedia()) { uri ->
        if (uri != null) viewModel.scanImage(uri)
    }

    Text(
        stringResource(if (state.cloudOcrConfigured) R.string.ocrscan_cloudHint else R.string.ocrscan_localHint),
        color = palette.textSecondary, fontSize = 13.sp,
    )
    Button(
        onClick = {
            val granted = ContextCompat.checkSelfPermission(context, Manifest.permission.CAMERA) ==
                PackageManager.PERMISSION_GRANTED
            if (granted) onOpenCamera() else permission.launch(Manifest.permission.CAMERA)
        },
        modifier = Modifier.fillMaxWidth(),
    ) { Text(stringResource(R.string.nutrition_ocr_takePhotoBtn)) }

    if (permissionDenied) {
        SectionCard {
            Text(stringResource(R.string.nutrition_scan_cameraPermTitle), color = palette.textPrimary, fontWeight = FontWeight.SemiBold)
            Text(stringResource(R.string.ocrscan_permDesc), color = palette.textSecondary, fontSize = 13.sp)
            // Android stops showing the prompt after repeated denials; Settings still works.
            TextButton(onClick = {
                context.startActivity(
                    Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", context.packageName, null)),
                )
            }) { Text(stringResource(R.string.nutrition_scan_openSettingsBtn)) }
        }
    }

    OutlinedButton(
        onClick = { gallery.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)) },
        modifier = Modifier.fillMaxWidth(),
    ) { Text(stringResource(R.string.nutrition_ocr_galleryBtn)) }
    OutlinedButton(onClick = { pasteOpen = !pasteOpen }, modifier = Modifier.fillMaxWidth()) {
        Text(stringResource(R.string.nutrition_ocr_pasteBtn))
    }
    if (pasteOpen) {
        TextField(pasted, { pasted = it }, stringResource(R.string.nutrition_ocr_pastePlaceholder), minLines = 5, singleLine = false)
        Button(onClick = { viewModel.parsePastedText(pasted) }) { Text(stringResource(R.string.nutrition_ocr_parseNowBtn)) }
    }

    TextButton(onClick = { keyOpen = !keyOpen }) { Text(stringResource(R.string.nutrition_ocr_settingsTitle)) }
    if (keyOpen) {
        var key by remember(state.ocrSpaceKey) { mutableStateOf(state.ocrSpaceKey) }
        Text(stringResource(R.string.nutrition_ocr_settingsDesc), color = palette.textSecondary, fontSize = 13.sp)
        OutlinedTextField(
            value = key,
            onValueChange = { key = it },
            label = { Text(stringResource(R.string.nutrition_ocr_ocrSpaceKeyLabel)) },
            singleLine = true,
            visualTransformation = PasswordVisualTransformation(),
            colors = fieldColors(),
            modifier = Modifier.fillMaxWidth(),
        )
        Button(onClick = {
            viewModel.saveOcrSpaceKey(key)
            keyOpen = false
        }) { Text(stringResource(R.string.ocrscan_doneBtn)) }
    }
}

@Composable
private fun ReviewStep(state: OcrUiState, viewModel: OcrScanViewModel) {
    val form = state.form ?: return
    val palette = ZProTheme.palette
    var showMore by rememberSaveable { mutableStateOf(false) }
    var showRaw by rememberSaveable { mutableStateOf(false) }

    val sourceRes = when (state.source) {
        OcrSource.VISION_API -> R.string.ocrscan_sourceCloud
        OcrSource.MANUAL_PASTE -> R.string.ocrscan_sourcePaste
        else -> R.string.ocrscan_sourceDevice
    }
    Text(
        "${stringResource(sourceRes)} · ${state.extractedFieldCount} ${stringResource(R.string.nutrition_ocr_fieldsFoundLabel)}",
        color = palette.textSecondary, fontSize = 13.sp,
    )
    if (state.extractedFieldCount == 0) {
        Text(stringResource(R.string.ocrscan_nothingFound), color = palette.warning)
    }

    state.notices
        .filter { it != FieldNote.MACRO_MISMATCH || form.hasMacroMismatch }
        .forEach { note -> NoticeBanner(note, onDismiss = { viewModel.dismissNotice(note) }) }

    if (state.beforePer100 != null || form.canConvertToPer100) {
        FilterChip(
            selected = state.beforePer100 != null,
            onClick = viewModel::togglePer100,
            label = {
                Text(
                    stringResource(
                        if (state.beforePer100 != null) R.string.nutrition_ocr_normalized100Active
                        else R.string.nutrition_ocr_normalize100Btn,
                    ),
                )
            },
        )
    }

    TextField(form.name, { v -> viewModel.editForm { it.copy(name = v) } }, stringResource(R.string.nutrition_foodForm_nameLabel))
    TextField(form.brand, { v -> viewModel.editForm { it.copy(brand = v) } }, stringResource(R.string.nutrition_foodForm_brandLabel))

    ConfidenceRow(form.servingConfidence) { fieldModifier ->
        TextField(
            form.servingSize, { v -> viewModel.editForm { it.copy(servingSize = v) } },
            stringResource(R.string.nutrition_foodForm_servingSizeLabel), fieldModifier, numeric = true,
        )
    }
    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        MetricNutritionUnit.entries.forEach { unit ->
            FilterChip(
                selected = form.unit == unit,
                onClick = { viewModel.editForm { it.copy(unit = unit) } },
                label = { Text(unit.wireValue) },
            )
        }
    }

    // Core fields always; micronutrients when detected, or all of them on request.
    NutrientKey.entries
        .filter { it in CORE_KEYS || showMore || form.confidence[it] != FieldConfidence.MISSING }
        .forEach { key ->
            ConfidenceRow(form.confidence[key] ?: FieldConfidence.MISSING) { fieldModifier ->
                TextField(
                    form.value(key),
                    { v -> viewModel.editForm { it.copy(values = it.values + (key to v)) } },
                    nutrientLabel(key), fieldModifier, numeric = true,
                )
            }
        }
    TextButton(onClick = { showMore = !showMore }) {
        Text((if (showMore) "− " else "+ ") + stringResource(R.string.nutrition_foodForm_micronutrientsTitle))
    }

    TextButton(onClick = { showRaw = !showRaw }) { Text(stringResource(R.string.nutrition_ocr_viewRawBtn)) }
    if (showRaw) {
        SectionCard {
            Text(stringResource(R.string.nutrition_ocr_rawLinesLabel), color = palette.textPrimary, fontWeight = FontWeight.SemiBold)
            Text(state.rawText, color = palette.textSecondary, fontSize = 12.sp)
            Text(stringResource(R.string.nutrition_ocr_reconstructedRowsLabel), color = palette.textPrimary, fontWeight = FontWeight.SemiBold)
            Text(state.rows.joinToString("\n"), color = palette.textSecondary, fontSize = 12.sp)
        }
    }

    state.error?.let { ErrorText(it) }
    Button(onClick = viewModel::save, enabled = !state.busy, modifier = Modifier.fillMaxWidth()) {
        Text(stringResource(R.string.nutrition_foodForm_saveBtn))
    }
    OutlinedButton(onClick = viewModel::reset, enabled = !state.busy, modifier = Modifier.fillMaxWidth()) {
        Text(stringResource(R.string.ocrscan_scanAnotherBtn))
    }
}

@Composable
private fun LogStep(state: OcrUiState, viewModel: OcrScanViewModel, onClose: () -> Unit) {
    val food = state.savedFood ?: return
    val palette = ZProTheme.palette
    var amount by rememberSaveable(food.id) { mutableStateOf(formatNumber(food.servingSize)) }
    var meal by rememberSaveable { mutableStateOf(MealType.SNACK) }

    Text(stringResource(R.string.ocrscan_savedMsg), color = palette.success)
    Text(food.name, color = palette.textPrimary, fontWeight = FontWeight.Bold)
    TextField(
        amount, { amount = it },
        "${stringResource(R.string.nutrition_quantityPicker_amountLabel)} (${food.servingUnit})", numeric = true,
    )
    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
        MEAL_TYPE_ORDER.forEach { type ->
            FilterChip(selected = meal == type, onClick = { meal = type }, label = { Text(MEAL_TYPE_META.getValue(type).label) })
        }
    }
    Button(onClick = { viewModel.log(amount, meal) }, enabled = !state.busy, modifier = Modifier.fillMaxWidth()) {
        Text(stringResource(R.string.nutrition_quantityPicker_logBtn))
    }
    OutlinedButton(onClick = onClose, modifier = Modifier.fillMaxWidth()) { Text(stringResource(R.string.ocrscan_doneBtn)) }
}

@Composable
private fun NoticeBanner(note: FieldNote, onDismiss: () -> Unit) {
    val palette = ZProTheme.palette
    val message = when (note) {
        FieldNote.CONVERTED_KJ -> R.string.nutrition_ocr_notices_convertedKj
        FieldNote.CONVERTED_SALT -> R.string.nutrition_ocr_notices_convertedSalt
        FieldNote.PER_SERVING_AMBIGUOUS -> R.string.nutrition_ocr_notices_perServingAmbiguous
        FieldNote.MACRO_MISMATCH -> R.string.nutrition_ocr_notices_macroMismatch
    }
    Row(
        Modifier.fillMaxWidth().clip(RoundedCornerShape(10.dp)).background(palette.surface)
            .border(1.dp, palette.warning, RoundedCornerShape(10.dp)).padding(start = 12.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(stringResource(message), color = palette.textPrimary, fontSize = 13.sp, modifier = Modifier.weight(1f).padding(vertical = 8.dp))
        IconButton(onClick = onDismiss) {
            Icon(Icons.Default.Close, contentDescription = stringResource(R.string.ocrscan_dismissBtn), tint = palette.textSecondary)
        }
    }
}

/** A field followed by the parser's confidence: colour plus word, so it does not rely on colour. */
@Composable
private fun ConfidenceRow(confidence: FieldConfidence, field: @Composable (Modifier) -> Unit) {
    val palette = ZProTheme.palette
    val (color: Color, label: Int) = when (confidence) {
        FieldConfidence.HIGH -> palette.success to R.string.nutrition_ocr_confHigh
        FieldConfidence.MEDIUM -> palette.warning to R.string.nutrition_ocr_confMed
        FieldConfidence.LOW -> palette.danger to R.string.nutrition_ocr_confLow
        FieldConfidence.MISSING -> palette.textMuted to R.string.nutrition_ocr_confMissing
    }
    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        field(Modifier.weight(1f))
        // Filled only when HIGH, so "check this" fields stand out in the monochrome theme too.
        val filled = confidence == FieldConfidence.HIGH
        Text(
            stringResource(label), color = if (filled) palette.canvas else color, fontSize = 12.sp,
            fontWeight = FontWeight.SemiBold,
            modifier = Modifier.clip(RoundedCornerShape(50))
                .background(if (filled) color else Color.Transparent)
                .border(1.dp, color, RoundedCornerShape(50)).padding(horizontal = 8.dp, vertical = 3.dp),
        )
    }
}

@Composable
private fun nutrientLabel(key: NutrientKey): String {
    val (name, unit) = when (key) {
        NutrientKey.CALORIES -> R.string.nutrition_rings_calories to "kcal"
        NutrientKey.PROTEIN -> R.string.nutrition_rings_protein to "جم"
        NutrientKey.CARBS -> R.string.nutrition_rings_carbs to "جم"
        NutrientKey.FAT -> R.string.nutrition_rings_fat to "جم"
        NutrientKey.FIBER -> R.string.nutrition_foodForm_fiber to "جم"
        NutrientKey.SUGAR -> R.string.nutrition_foodForm_sugar to "جم"
        NutrientKey.SODIUM -> R.string.nutrition_foodForm_sodium to "mg"
        NutrientKey.POTASSIUM -> R.string.nutrition_foodForm_potassium to "mg"
        NutrientKey.VITAMIN_A -> R.string.nutrition_foodForm_vitaminA to "mcg"
        NutrientKey.VITAMIN_C -> R.string.nutrition_foodForm_vitaminC to "mg"
        NutrientKey.CALCIUM -> R.string.nutrition_foodForm_calcium to "mg"
        NutrientKey.IRON -> R.string.nutrition_foodForm_iron to "mg"
    }
    return "${stringResource(name)} ($unit)"
}

@Composable
private fun fieldColors() = ZProTheme.palette.let { palette ->
    OutlinedTextFieldDefaults.colors(
        focusedTextColor = palette.textPrimary,
        unfocusedTextColor = palette.textPrimary,
        focusedLabelColor = palette.textSecondary,
        unfocusedLabelColor = palette.textSecondary,
        unfocusedBorderColor = palette.border,
    )
}

@Composable
private fun TextField(
    value: String,
    onValueChange: (String) -> Unit,
    label: String,
    modifier: Modifier = Modifier.fillMaxWidth(),
    numeric: Boolean = false,
    singleLine: Boolean = true,
    minLines: Int = 1,
) {
    OutlinedTextField(
        value = value,
        onValueChange = onValueChange,
        label = { Text(label) },
        singleLine = singleLine,
        minLines = minLines,
        keyboardOptions = KeyboardOptions(keyboardType = if (numeric) KeyboardType.Decimal else KeyboardType.Text),
        colors = fieldColors(),
        modifier = modifier,
    )
}
