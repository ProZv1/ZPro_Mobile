@file:OptIn(ExperimentalSerializationApi::class)

package com.zpro.mobile.data.model

import androidx.compose.ui.graphics.Color
import kotlinx.serialization.ExperimentalSerializationApi
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonNames

/**
 * Enums below replace TypeScript string-union types (e.g. `type ThemeMode = 'dark' | 'bw-dark' | 'light'`).
 * Unlike the TS originals these are checked by the Kotlin compiler end-to-end: an invalid value can
 * no longer slip through JSON.parse or a typo'd string literal, and `when` blocks on them are
 * exhaustiveness-checked at compile time instead of relying on a runtime `normalizeX` fallback.
 */
@Serializable
enum class ThemeMode(val wireValue: String) {
    @SerialName("dark") @JsonNames("DARK") DARK("dark"),
    @SerialName("bw-dark") @JsonNames("BW_DARK") BW_DARK("bw-dark"),
    @SerialName("light") @JsonNames("LIGHT") LIGHT("light");

    companion object {
        fun fromWire(value: String): ThemeMode = entries.firstOrNull { it.wireValue == value } ?: DARK
    }
}

@Serializable
enum class NavTab(val wireValue: String) {
    @SerialName("planner") @JsonNames("PLANNER") PLANNER("planner"),
    @SerialName("today") @JsonNames("TODAY") TODAY("today"),
    @SerialName("habits") @JsonNames("HABITS") HABITS("habits"),
    @SerialName("nutrition") @JsonNames("NUTRITION") NUTRITION("nutrition"),
    @SerialName("analytics") @JsonNames("ANALYTICS") ANALYTICS("analytics");

    companion object {
        fun fromWire(value: String): NavTab = entries.firstOrNull { it.wireValue == value } ?: TODAY
    }
}

@Serializable
enum class AppLanguage(val wireValue: String) {
    @SerialName("en") @JsonNames("EN") EN("en"),
    @SerialName("ar") @JsonNames("AR") AR("ar");
}

@Serializable
enum class SyncConnectionState(val wireValue: String) {
    @SerialName("offline") @JsonNames("OFFLINE") OFFLINE("offline"),
    @SerialName("searching") @JsonNames("SEARCHING") SEARCHING("searching"),
    @SerialName("connected") @JsonNames("CONNECTED") CONNECTED("connected"),
    @SerialName("syncing") @JsonNames("SYNCING") SYNCING("syncing");
}

@Serializable
enum class AccentColorKey(val wireValue: String) {
    @SerialName("coral") @JsonNames("CORAL") CORAL("coral"),
    @SerialName("teal") @JsonNames("TEAL") TEAL("teal"),
    @SerialName("amber") @JsonNames("AMBER") AMBER("amber"),
    @SerialName("sky") @JsonNames("SKY") SKY("sky"),
    @SerialName("violet") @JsonNames("VIOLET") VIOLET("violet"),
    @SerialName("emerald") @JsonNames("EMERALD") EMERALD("emerald"),
    @SerialName("pink") @JsonNames("PINK") PINK("pink"),
    @SerialName("orange") @JsonNames("ORANGE") ORANGE("orange"),
    @SerialName("slate") @JsonNames("SLATE") SLATE("slate");

    companion object {
        fun fromWire(value: String): AccentColorKey = entries.firstOrNull { it.wireValue == value } ?: SLATE
    }
}

data class AccentToken(
    val label: String,
    val solid: Color,
    val softBg: Color,
    val border: Color,
    val text: Color,
)

/**
 * Full palette for one theme mode. Kept as a plain data class (not Compose state) so it can be
 * built once per ThemeMode and swapped wholesale, mirroring the original's precomputed-object
 * approach rather than recomputing colors from flags on every recomposition.
 */
data class ThemePalette(
    val mode: ThemeMode,
    val isDark: Boolean,
    val isBw: Boolean,

    val canvas: Color,
    val surface: Color,
    val card: Color,
    val elevated: Color,
    val dockBg: Color,
    val overlay: Color,

    val border: Color,
    val borderStrong: Color,

    val textPrimary: Color,
    val textSecondary: Color,
    val textMuted: Color,

    val primaryBg: Color,
    val primaryText: Color,
    val primarySoftBg: Color,
    val primaryBorder: Color,
    val activeTabBg: Color,
    val activeTabIcon: Color,
    val inactiveTabIcon: Color,

    val caloriesRing: Color,
    val proteinRing: Color,
    val carbsRing: Color,
    val fatRing: Color,
    val ringTrack: Color,
    val success: Color,
    val warning: Color,
    val danger: Color,

    val accents: Map<AccentColorKey, AccentToken>,
)
