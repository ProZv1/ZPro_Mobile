package com.zpro.mobile.sync

import com.zpro.mobile.data.model.AppState
import com.zpro.mobile.data.model.DEFAULT_LAN_SYNC_PORT
import com.zpro.mobile.data.model.LAN_SYNC_PROTOCOL_VERSION
import com.zpro.mobile.data.model.LanPairingPayload
import com.zpro.mobile.data.model.LanSyncConfig
import com.zpro.mobile.data.model.LanSyncInfo
import com.zpro.mobile.data.model.LanSyncRemoteBundle
import com.zpro.mobile.data.model.LanWorkspaceSummary
import com.zpro.mobile.data.model.MobileTrackerSnapshot
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.doubleOrNull
import kotlinx.serialization.json.encodeToJsonElement
import kotlinx.serialization.json.intOrNull
import kotlinx.serialization.json.jsonObject
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import java.security.MessageDigest
import java.util.concurrent.TimeUnit
import javax.inject.Inject
import javax.inject.Singleton

private const val MOBILE_CLIENT_NAME = "ZPro Mobile"
private const val DEFAULT_TIMEOUT_SECONDS = 7L // ~6.5s in the original, rounded to a whole second

class LanSyncException(message: String) : Exception(message)

data class PushDesktopResponse(
    val ok: Boolean,
    val conflict: Boolean = false,
    val meta: LanSyncInfo? = null,
    val desktopState: AppState? = null,
    val desktopMobileTracker: MobileTrackerSnapshot? = null,
    val desktopMeta: LanSyncInfo? = null,
    val error: String? = null,
)

/**
 * LAN pairing + sync with ZPro Desktop. The original hand-rolled a full pure-JS SHA-256
 * implementation (~120 lines of bitwise Uint32 arithmetic) purely because vanilla JS/RN has no
 * built-in crypto hashing without adding a native dependency. The JVM has `java.security.MessageDigest`
 * built in, so that entire algorithm collapses to a single standard-library call — this is the
 * single biggest line-count reduction of the whole conversion for behavior-identical output.
 */
@Singleton
class LanSyncService @Inject constructor() {

    private val json = Json {
        ignoreUnknownKeys = true
        encodeDefaults = true
        explicitNulls = false // Desktop omits absent optional fields; "key":null would change the hash
        coerceInputValues = true
    }

    private val client = OkHttpClient.Builder()
        .connectTimeout(DEFAULT_TIMEOUT_SECONDS, TimeUnit.SECONDS)
        .readTimeout(DEFAULT_TIMEOUT_SECONDS, TimeUnit.SECONDS)
        .build()

    fun sha256Hex(input: String): String {
        val digest = MessageDigest.getInstance("SHA-256").digest(input.toByteArray(Charsets.UTF_8))
        return digest.joinToString("") { "%02x".format(it) }
    }

    /**
     * Deterministic key-sorted JSON stringify matching Desktop's `canonicalStableStringify`
     * (electron/main.cjs). Operates on [kotlinx.serialization]'s `JsonElement` tree rather than
     * `Any?` — the original's dynamic typing is only needed in JS because it has no sum type for
     * "JSON value"; `JsonElement`'s sealed hierarchy (`JsonNull`/`JsonPrimitive`/`JsonArray`/`JsonObject`)
     * gives the same guarantee at compile time instead of a runtime `typeof` chain.
     *
     * Caveat: JS `JSON.stringify` renders a whole-number `Double` like `1.0` as `"1"`, where Kotlin's
     * default `Double.toString()` renders `"1.0"`. [formatJsNumber] below reproduces the JS behavior
     * for the integral case; anyone changing this should re-verify byte-for-byte parity against a
     * real Desktop-computed hash before relying on it for conflict detection.
     */
    fun canonicalStableStringify(value: JsonElement): String = when (value) {
        is JsonNull -> "null"
        is JsonArray -> "[" + value.joinToString(",") { canonicalStableStringify(it) } + "]"
        is JsonObject -> "{" + value.keys.sorted().joinToString(",") { k ->
            "${Json.encodeToString(k)}:${canonicalStableStringify(value.getValue(k))}"
        } + "}"
        is JsonPrimitive -> when {
            value.isString -> Json.encodeToString(value.content)
            value.booleanOrNull != null -> value.content
            else -> value.doubleOrNull?.let { formatJsNumber(it) } ?: "null"
        }
    }

    private fun formatJsNumber(d: Double): String {
        if (!d.isFinite()) return "null"
        if (d == 0.0) return "0"
        val magnitude = Math.abs(d)
        // JS prints plain decimals in this range; Kotlin would switch to "3.0E-4".
        return if (magnitude >= 1e-6 && magnitude < 1e21) {
            java.math.BigDecimal.valueOf(d).stripTrailingZeros().toPlainString()
        } else {
            d.toString().replace(".0E", "e").replace("E", "e")
        }
    }

    /**
     * Computes the canonical SHA-256 content hash matching Desktop's `computeWorkspaceContentHash`.
     * Unlike the original — which had to re-apply `?? defaultValue` fallbacks because its `AppState`
     * type didn't guarantee the fields were actually present at runtime — this works directly off
     * the Kotlin [AppState] data class, whose constructor already guarantees every field is present
     * and correctly typed, so there's no defaulting logic left to port.
     */
    fun computeWorkspaceContentHash(state: AppState): String {
        val canonicalPayload = buildJsonObject(
            "version" to JsonPrimitive(state.version),
            "theme" to JsonPrimitive(state.theme.wireValue),
            "eventTagChoices" to json.encodeToJsonElement(state.eventTagChoices),
            "tables" to json.encodeToJsonElement(state.tables),
            "habits" to json.encodeToJsonElement(state.habits),
            "nutrition" to json.encodeToJsonElement(state.nutrition),
        )
        return sha256Hex(canonicalStableStringify(canonicalPayload))
    }

    fun summarizeLocalWorkspace(state: AppState, mobileTracker: MobileTrackerSnapshot): LanWorkspaceSummary =
        LanWorkspaceSummary(
            tables = state.tables.size,
            habits = state.habits.size,
            nutritionDays = state.nutrition.days.size,
            foods = mobileTracker.foods.size,
            logs = mobileTracker.logEntries.size,
        )

    // ─── Pairing QR payload parser ───────────────────────────────────────────

    fun sanitizeHostInput(raw: String): String =
        raw.trim()
            .replace(Regex("""^https?://""", RegexOption.IGNORE_CASE), "")
            .replace(Regex("""/.*$"""), "")
            .replace(Regex(""":\d+$"""), "")
            .trim()

    fun parsePairingQrPayload(rawText: String): LanPairingPayload? {
        val trimmed = rawText.trim()
        if (trimmed.isEmpty()) return null
        val obj = runCatching { Json.parseToJsonElement(trimmed) as? JsonObject }.getOrNull() ?: return null

        // Support compact keys (p, h, o, t, n, i) and verbose keys
        val protocolVersion = obj.intField("p") ?: obj.intField("protocolVersion") ?: LAN_SYNC_PROTOCOL_VERSION
        val rawHosts = (obj["h"] ?: obj["hosts"])?.let { it as? JsonArray }
            ?: (obj["host"] as? JsonPrimitive)?.contentOrNull?.let { JsonArray(listOf(JsonPrimitive(it))) }
        val hosts = rawHosts?.mapNotNull { (it as? JsonPrimitive)?.contentOrNull?.let(::sanitizeHostInput) }
            ?.filter { it.isNotEmpty() } ?: emptyList()
        val port = obj.intField("o") ?: obj.intField("port") ?: DEFAULT_LAN_SYNC_PORT
        val token = (obj.strField("t") ?: obj.strField("token") ?: "").trim()
        val deviceName = (obj.strField("n") ?: obj.strField("deviceName") ?: "ZPro Desktop").trim()
        val deviceId = (obj.strField("i") ?: obj.strField("deviceId") ?: "zpro-desktop").trim()

        if (hosts.isEmpty() || token.isEmpty() || port !in 1024..65535) return null

        return LanPairingPayload(
            protocolVersion = protocolVersion,
            hosts = hosts,
            port = port,
            token = token,
            deviceName = deviceName.ifEmpty { "ZPro Desktop" },
            deviceId = deviceId.ifEmpty { "zpro-desktop" },
        )
    }

    // ─── HTTP with timeout & host fallback ───────────────────────────────────

    private fun buildBaseUrl(host: String, port: Int): String = "http://${sanitizeHostInput(host)}:$port"

    private fun buildAuthHeaders(token: String, clientId: String): Map<String, String> = mapOf(
        "Authorization" to "Bearer $token",
        "X-ZPro-Token" to token,
        "X-ZPro-Client-Id" to clientId,
        "X-ZPro-Client-Name" to MOBILE_CLIENT_NAME,
        "Content-Type" to "application/json",
    )

    suspend fun fetchDesktopInfo(host: String, port: Int, token: String, clientId: String): LanSyncInfo =
        withContext(Dispatchers.IO) {
            val request = Request.Builder()
                .url("${buildBaseUrl(host, port)}/api/sync/info")
                .apply { buildAuthHeaders(token, clientId).forEach { (k, v) -> addHeader(k, v) } }
                .get()
                .build()

            client.newCall(request).execute().use { resp ->
                val bodyText = resp.body?.string().orEmpty()
                val data = runCatching { Json.parseToJsonElement(bodyText).jsonObject }.getOrNull()
                val ok = data?.get("ok")?.jp()?.booleanOrNull == true
                if (!resp.isSuccessful || !ok || data == null) {
                    val err = data?.get("error")?.jp()?.contentOrNull
                    throw LanSyncException(err ?: "Desktop responded with HTTP ${resp.code}")
                }
                json.decodeFromString(LanSyncInfo.serializer(), bodyText)
            }
        }

    /** Tries the primary host first, then fallback LAN IPs (e.g., Desktop has Ethernet + Wi-Fi both up). */
    suspend fun probeDesktopHosts(hosts: List<String>, port: Int, token: String, clientId: String): Pair<String, LanSyncInfo> {
        val uniqueHosts = hosts.map(::sanitizeHostInput).filter { it.isNotEmpty() }.distinct()
        var lastErr: Exception? = null
        for (host in uniqueHosts) {
            try {
                return host to fetchDesktopInfo(host, port, token, clientId)
            } catch (e: Exception) {
                lastErr = e
                if (e.message?.lowercase()?.contains("pairing code") == true) throw e
            }
        }
        throw lastErr ?: LanSyncException("Could not reach ZPro Desktop on local Wi-Fi.")
    }

    /** [fallback] supplies top-level fields Desktop doesn't send (e.g. the phone's active tab). */
    suspend fun pullDesktopState(config: LanSyncConfig, clientId: String, fallback: AppState): LanSyncRemoteBundle =
        withContext(Dispatchers.IO) {
            val request = Request.Builder()
                .url("${buildBaseUrl(config.host, config.port)}/api/sync/state")
                .apply { buildAuthHeaders(config.token, clientId).forEach { (k, v) -> addHeader(k, v) } }
                .get()
                .build()

            client.newCall(request).execute().use { resp ->
                val bodyText = resp.body?.string().orEmpty()
                val data = runCatching { Json.parseToJsonElement(bodyText).jsonObject }.getOrNull()
                val ok = data?.get("ok")?.jp()?.booleanOrNull == true
                val metaEl = data?.get("meta")
                if (!resp.isSuccessful || !ok || metaEl == null) {
                    val err = data?.get("error")?.jp()?.contentOrNull
                    throw LanSyncException(err ?: "Pull failed with HTTP ${resp.code}")
                }
                val state = data["state"]?.takeIf { it !is JsonNull }?.let {
                    // Never treat an unreadable workspace as "Desktop is empty": that would invite overwriting it.
                    val remote = it as? JsonObject ?: throw LanSyncException("Desktop sent an unreadable workspace.")
                    val merged = JsonObject(
                        json.encodeToJsonElement(fallback).jsonObject + remote.filterValues { v -> v !is JsonNull },
                    )
                    runCatching { json.decodeFromJsonElement(AppState.serializer(), merged) }.getOrElse { e ->
                        throw LanSyncException("Couldn't read the Desktop workspace: ${e.message?.take(160)}")
                    }
                }
                val tracker = data["mobileTracker"]?.takeIf { it !is JsonNull }?.let {
                    runCatching { json.decodeFromJsonElement(MobileTrackerSnapshot.serializer(), it) }.getOrNull()
                }
                val meta = json.decodeFromJsonElement(LanSyncInfo.serializer(), metaEl)
                LanSyncRemoteBundle(state = state, mobileTracker = tracker, meta = meta)
            }
        }

    suspend fun pushMobileState(
        config: LanSyncConfig,
        clientId: String,
        state: AppState,
        mobileTracker: MobileTrackerSnapshot,
        baseHash: String?,
        force: Boolean = false,
    ): PushDesktopResponse = withContext(Dispatchers.IO) {
        val payload = buildJsonObject(
            "state" to json.encodeToJsonElement(state),
            "mobileTracker" to json.encodeToJsonElement(mobileTracker),
            "baseHash" to JsonPrimitive(baseHash ?: ""),
            "force" to JsonPrimitive(force),
        )

        val request = Request.Builder()
            .url("${buildBaseUrl(config.host, config.port)}/api/sync/push")
            .apply { buildAuthHeaders(config.token, clientId).forEach { (k, v) -> addHeader(k, v) } }
            .post(canonicalStableStringify(payload).toRequestBody("application/json".toMediaType()))
            .build()

        client.newCall(request).execute().use { resp ->
            val bodyText = resp.body?.string().orEmpty()
            val data = runCatching { Json.parseToJsonElement(bodyText).jsonObject }.getOrNull()
            val ok = data?.get("ok")?.jp()?.booleanOrNull == true
            val conflict = data?.get("conflict")?.jp()?.booleanOrNull == true

            if (resp.code == 409 && conflict) {
                return@withContext decodePushResponse(data)
            }
            if (!resp.isSuccessful || !ok) {
                val err = data?.get("error")?.jp()?.contentOrNull
                throw LanSyncException(err ?: "Push failed with HTTP ${resp.code}")
            }
            decodePushResponse(data)
        }
    }

    private fun decodePushResponse(data: JsonObject?): PushDesktopResponse {
        if (data == null) return PushDesktopResponse(ok = false, error = "Empty response from Desktop")
        return PushDesktopResponse(
            ok = data["ok"]?.jp()?.booleanOrNull ?: false,
            conflict = data["conflict"]?.jp()?.booleanOrNull ?: false,
            meta = data["meta"]?.takeIf { it !is JsonNull }?.let { runCatching { json.decodeFromJsonElement(LanSyncInfo.serializer(), it) }.getOrNull() },
            desktopState = data["desktopState"]?.takeIf { it !is JsonNull }?.let { runCatching { json.decodeFromJsonElement(AppState.serializer(), it) }.getOrNull() },
            desktopMobileTracker = data["desktopMobileTracker"]?.takeIf { it !is JsonNull }?.let { runCatching { json.decodeFromJsonElement(MobileTrackerSnapshot.serializer(), it) }.getOrNull() },
            desktopMeta = data["desktopMeta"]?.takeIf { it !is JsonNull }?.let { runCatching { json.decodeFromJsonElement(LanSyncInfo.serializer(), it) }.getOrNull() },
            error = data["error"]?.jp()?.contentOrNull,
        )
    }
}

private fun buildJsonObject(vararg pairs: Pair<String, JsonElement>): JsonObject = JsonObject(pairs.toMap())

private fun JsonObject.intField(key: String): Int? = (this[key] as? JsonPrimitive)?.intOrNull
private fun JsonObject.strField(key: String): String? = (this[key] as? JsonPrimitive)?.contentOrNull

/** Safe cast instead of kotlinx.serialization's throwing `.jsonPrimitive` extension — a malformed
 *  field in an untrusted network response should fall through to null, not crash the sync call. */
private fun JsonElement.jp(): JsonPrimitive? = this as? JsonPrimitive
