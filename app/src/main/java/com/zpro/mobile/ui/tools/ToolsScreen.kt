package com.zpro.mobile.ui.tools

import android.Manifest
import android.content.Context
import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.hilt.navigation.compose.hiltViewModel
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.google.mlkit.vision.barcode.common.Barcode
import com.zpro.mobile.backup.BackupService
import com.zpro.mobile.data.model.*
import com.zpro.mobile.data.repository.*
import com.zpro.mobile.data.seed.createDefaultAppState
import com.zpro.mobile.ui.common.SectionCard
import com.zpro.mobile.ui.lansync.QrScanner
import com.zpro.mobile.util.DateUtils
import com.zpro.mobile.util.NutritionUtils
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.launch
import kotlinx.serialization.json.Json
import java.time.Instant
import javax.inject.Inject

@HiltViewModel
class ToolsViewModel @Inject constructor(
    private val workspace: WorkspaceRepository,
    private val foods: FoodRepository,
    private val logs: LogRepository,
    private val goals: GoalRepository,
    private val backup: BackupService,
) : ViewModel() {
    val state = workspace.appState
    val goal = goals.observe()
    var message by mutableStateOf("")

    private fun run(done: String, block: suspend () -> Unit) {
        viewModelScope.launch {
            message = runCatching { block() }.fold({ done }, { it.message ?: "Failed" })
        }
    }

    fun edit(change: (AppState) -> AppState) = run("Saved") { workspace.updateAppState(::createDefaultAppState, change) }

    fun saveGoal(v: List<Double>) = run("Goals saved") { goals.updateGoal(v[0], v[1], v[2], v[3]) }

    fun export(context: Context, uri: Uri) = run("Backup saved") {
        val tracker = MobileTrackerSnapshot(foods.observeAllAlphabetical().first(), logs.getAllEntries(), goals.ensureSeeded())
        backup.exportWorkspaceBackup(context, uri, workspace.loadAppState() ?: createDefaultAppState(), tracker)
    }

    fun restore(context: Context, uri: Uri) = run("Backup restored. Restart the app.") {
        val result = backup.importWorkspaceBackup(context, uri)
        val restored = Json { ignoreUnknownKeys = true }.decodeFromJsonElement(AppState.serializer(), result.workspaceStateJson)
        workspace.updateAppState(::createDefaultAppState) { restored }
        result.mobileTracker?.let {
            foods.replaceAll(it.foods)
            logs.replaceAll(it.logEntries)
            val g = it.dailyGoal
            goals.updateGoal(g.calorieGoal, g.proteinGoalGrams, g.carbsGoalGrams, g.fatGoalGrams)
        }
    }

    /** Logs one serving of a known barcode; returns false if the code is new. */
    suspend fun logBarcode(code: String): Boolean {
        val food = foods.findByBarcode(code) ?: return false
        logs.add(FoodLogEntry.fromFood(food, 1.0, MealType.SNACK, DateUtils.getTodayISO()))
        message = "Logged ${food.name}"
        return true
    }

    fun addFood(code: String, name: String, v: List<Double>) = run("Food saved and logged") {
        foods.upsert(TrackedFoodItem(barcode = code, name = name, servingSize = 100.0, servingUnit = "جم",
            calories = v[0], proteinGrams = v[1], carbsGrams = v[2], fatGrams = v[3],
            isUserCreated = true, createdAt = Instant.now().toString()))
        logBarcode(code)
    }
}

@Composable
private fun MacroFields(initial: List<String>, button: String, onSave: (List<Double>) -> Unit) {
    var values by remember(initial) { mutableStateOf(initial) }
    listOf("Calories", "Protein g", "Carbs g", "Fat g").forEachIndexed { i, label ->
        OutlinedTextField(values[i], { new -> values = values.toMutableList().also { it[i] = new } }, label = { Text(label) })
    }
    val numbers = values.mapNotNull { it.toDoubleOrNull() }
    Button({ onSave(numbers) }, enabled = numbers.size == 4) { Text(button) }
}

@Composable
fun ToolsScreen(vm: ToolsViewModel = hiltViewModel()) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val state by vm.state.collectAsState(null)
    val goal by vm.goal.collectAsState(null)
    var scanning by remember { mutableStateOf(false) }
    var unknown by remember { mutableStateOf<String?>(null) }
    val export = rememberLauncherForActivityResult(CreateDocument("application/json")) { it?.let { uri -> vm.export(context, uri) } }
    var pending by remember { mutableStateOf<Uri?>(null) }
    val import = rememberLauncherForActivityResult(OpenDocument()) { pending = it }
    val camera = rememberLauncherForActivityResult(RequestPermission()) { scanning = it }

    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp), Arrangement.spacedBy(12.dp)) {
        if (vm.message.isNotEmpty()) Text(vm.message)
        SectionCard {
            Text("Theme")
            Row { ThemeMode.entries.forEach { mode -> TextButton({ vm.edit { it.copy(theme = mode) } }) { Text(mode.wireValue) } } }
            Text("Restart the app if the colors don't change.")
        }
        SectionCard {
            Text("Barcode")
            Button({ camera.launch(Manifest.permission.CAMERA) }) { Text("Scan food") }
            if (scanning) QrScanner(
                onScanned = { code -> scanning = false; scope.launch { if (!vm.logBarcode(code)) unknown = code } },
                onError = { scanning = false; vm.message = it },
                modifier = Modifier.fillMaxWidth().height(240.dp),
                format = Barcode.FORMAT_EAN_13, Barcode.FORMAT_EAN_8, Barcode.FORMAT_UPC_A, Barcode.FORMAT_UPC_E,
            )
            unknown?.let { code ->
                var name by remember(code) { mutableStateOf("") }
                Text("New food $code (values per 100 g)")
                OutlinedTextField(name, { name = it }, label = { Text("Name") })
                MacroFields(List(4) { "" }, "Save and log") { if (name.isNotBlank()) { vm.addFood(code, name, it); unknown = null } }
            }
        }
        SectionCard {
            Text("Daily goals")
            goal?.let { g -> MacroFields(listOf(g.calorieGoal, g.proteinGoalGrams, g.carbsGoalGrams, g.fatGoalGrams).map { it.toString() }, "Save goals", vm::saveGoal) }
        }
        SectionCard {
            Text("Backup")
            Row {
                TextButton({ export.launch("zpro-backup.json") }) { Text("Export") }
                TextButton({ import.launch(arrayOf("application/json")) }) { Text("Import") }
            }
        }
        state?.nutrition?.let { plan ->
            val budget = NutritionUtils.computeBudgetSummary(plan)
            SectionCard {
                Text("Shopping and budget")
                Text("Total ${budget.totalCost.toInt()} / ${plan.budgetCap.toInt()} ${plan.currency}, left to buy ${budget.remainingToSpend.toInt()}")
                plan.shoppingList.forEach { item ->
                    Row {
                        Checkbox(item.purchased, { checked ->
                            vm.edit { s -> s.copy(nutrition = s.nutrition.copy(shoppingList = s.nutrition.shoppingList.map { if (it.id == item.id) it.copy(purchased = checked) else it })) }
                        })
                        Text("${item.name} (${(item.buyQuantity * item.unitPrice).toInt()})")
                    }
                }
            }
        }
    }
    pending?.let { uri ->
        AlertDialog(
            onDismissRequest = { pending = null },
            title = { Text("Replace all current data?") },
            confirmButton = { TextButton({ vm.restore(context, uri); pending = null }) { Text("Replace") } },
            dismissButton = { TextButton({ pending = null }) { Text("Cancel") } },
        )
    }
}
