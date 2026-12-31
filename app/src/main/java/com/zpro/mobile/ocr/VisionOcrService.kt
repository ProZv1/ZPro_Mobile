package com.zpro.mobile.ocr

import android.content.Context
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import com.zpro.mobile.util.NutritionUtils
import dagger.hilt.android.qualifiers.ApplicationContext
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.withContext
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.MultipartBody
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import java.time.Instant
import java.util.concurrent.TimeUnit
import javax.inject.Inject
import javax.inject.Singleton

private val Context.ocrConfigDataStore by preferencesDataStore(name = "zpro_ocr_vision_config")

enum class VisionOcrMode { AUTO, MLKIT_ONLY, VISION_FIRST }

data class OcrVisionConfig(
    val mode: VisionOcrMode = VisionOcrMode.AUTO,
    val visionModel: String = "meta-llama/llama-4-scout-17b-16e-instruct",
    val ocrSpaceApiKey: String = "",
)

/**
 * Minimal view of the user's AI provider settings that [VisionOcrService] needs. The full
 * settings store (API key, base URL, provider choice) is `aiService.ts`'s job, ported in phase 4
 * — this interface lets OCR depend on "whatever AI config exists" without the OCR module owning
 * or duplicating that storage.
 */
interface AiConfigProvider {
    suspend fun loadApiKey(): String
    suspend fun loadBaseUrl(): String
    suspend fun isOpenAiProvider(): Boolean
}

/**
 * Extracts bilingual English + Arabic nutrition label text via either the user's configured
 * Groq/OpenAI vision model, or an optional OCR.space bilingual (ara+eng) API key. Returns null if
 * neither is configured so the caller runs offline ML Kit seamlessly — exact parity with the
 * original's two-path fallback, just on OkHttp instead of `fetch`.
 */
@Singleton
class VisionOcrService @Inject constructor(
    @ApplicationContext private val context: Context,
    private val aiConfigProvider: AiConfigProvider,
) {
    private val modeKey = stringPreferencesKey("mode")
    private val visionModelKey = stringPreferencesKey("vision_model")
    private val ocrSpaceKeyKey = stringPreferencesKey("ocr_space_api_key")

    private val client = OkHttpClient.Builder()
        .connectTimeout(20, TimeUnit.SECONDS)
        .readTimeout(30, TimeUnit.SECONDS)
        .build()

    suspend fun loadConfig(): OcrVisionConfig = withContext(Dispatchers.IO) {
        val prefs = context.ocrConfigDataStore.data.first()
        OcrVisionConfig(
            mode = prefs[modeKey]?.let { raw -> runCatching { VisionOcrMode.valueOf(raw) }.getOrNull() } ?: VisionOcrMode.AUTO,
            visionModel = prefs[visionModelKey]?.trim()?.ifEmpty { null } ?: OcrVisionConfig().visionModel,
            ocrSpaceApiKey = prefs[ocrSpaceKeyKey]?.trim() ?: "",
        )
    }

    suspend fun saveConfig(config: OcrVisionConfig) {
        context.ocrConfigDataStore.edit { prefs ->
            prefs[modeKey] = config.mode.name
            prefs[visionModelKey] = config.visionModel
            prefs[ocrSpaceKeyKey] = config.ocrSpaceApiKey
        }
    }

    private fun detectScript(text: String): OcrScript {
        val hasAr = NutritionUtils.hasArabicText(text)
        val hasLat = Regex("[A-Za-z]").containsMatchIn(text)
        return when {
            hasAr && hasLat -> OcrScript.MIXED
            hasAr -> OcrScript.ARABIC
            else -> OcrScript.LATIN
        }
    }

    private fun toResult(rawText: String, startedAt: Long): OcrRecognitionResult {
        val lines = rawText.split("\n").map { it.trim() }.filter { it.isNotEmpty() }.map { OcrRawLine(text = it) }
        return OcrRecognitionResult(
            rawText = rawText,
            blocks = if (lines.isNotEmpty()) listOf(OcrRawBlock(text = rawText, lines = lines)) else emptyList(),
            source = OcrSource.VISION_API,
            script = detectScript(rawText),
            durationMs = Instant.now().toEpochMilli() - startedAt,
        )
    }

    suspend fun recognizeLabelWithBilingualVision(base64Jpeg: String): OcrRecognitionResult? = withContext(Dispatchers.IO) {
        val ocrCfg = loadConfig()
        if (ocrCfg.mode == VisionOcrMode.MLKIT_ONLY) return@withContext null

        val startedAt = Instant.now().toEpochMilli()
        val apiKey = aiConfigProvider.loadApiKey().trim()

        // Path A: Groq / OpenAI Vision API (if the user added an AI API key)
        if (apiKey.isNotEmpty()) {
            val baseUrl = aiConfigProvider.loadBaseUrl().trimEnd('/')
            val isOpenAi = aiConfigProvider.isOpenAiProvider()
            val model = if (isOpenAi) "gpt-4o-mini" else ocrCfg.visionModel

            val bodyJson = buildString {
                append("""{"model":"$model","temperature":0,"max_tokens":600,"messages":[{"role":"user","content":[""")
                append("""{"type":"text","text":"Transcribe ONLY the nutrition facts table from this food label photo verbatim, line by line (keeping both English and Arabic text, numbers, and units like g, gm, ml, kcal, Cal, \u062c\u0645, \u0645\u0644). Do not add commentary."},""")
                append("""{"type":"image_url","image_url":{"url":"data:image/jpeg;base64,$base64Jpeg"}}""")
                append("]}]}")
            }

            val request = Request.Builder()
                .url("$baseUrl/chat/completions")
                .addHeader("Content-Type", "application/json")
                .addHeader("Authorization", "Bearer $apiKey")
                .post(bodyJson.toRequestBody("application/json".toMediaType()))
                .build()

            runCatching {
                client.newCall(request).execute().use { resp ->
                    if (resp.isSuccessful) {
                        val text = resp.body?.string().orEmpty()
                        val json = Json.parseToJsonElement(text).jsonObject
                        val rawText = json["choices"]?.jsonArray?.getOrNull(0)?.jsonObject
                            ?.get("message")?.jsonObject?.get("content")?.jsonPrimitive?.contentOrNull
                            ?.trim().orEmpty()
                        if (rawText.isNotEmpty()) return@withContext toResult(rawText, startedAt)
                    }
                }
            }
        }

        // Path B: optional OCR.space bilingual (ara+eng) endpoint
        if (ocrCfg.ocrSpaceApiKey.isNotEmpty()) {
            val multipart = MultipartBody.Builder()
                .setType(MultipartBody.FORM)
                .addFormDataPart("apikey", ocrCfg.ocrSpaceApiKey)
                .addFormDataPart("language", "ara")
                .addFormDataPart("isTable", "true")
                .addFormDataPart("OCREngine", "2")
                .addFormDataPart("base64Image", "data:image/jpeg;base64,$base64Jpeg")
                .build()

            val request = Request.Builder()
                .url("https://api.ocr.space/parse/image")
                .post(multipart)
                .build()

            runCatching {
                client.newCall(request).execute().use { resp ->
                    if (resp.isSuccessful) {
                        val text = resp.body?.string().orEmpty()
                        val json = Json.parseToJsonElement(text).jsonObject
                        val rawText = (json["ParsedResults"]?.jsonArray?.getOrNull(0) as? JsonObject)
                            ?.get("ParsedText")?.jsonPrimitive?.contentOrNull?.trim().orEmpty()
                        if (rawText.isNotEmpty()) return@withContext toResult(rawText, startedAt)
                    }
                }
            }
        }

        null
    }
}
