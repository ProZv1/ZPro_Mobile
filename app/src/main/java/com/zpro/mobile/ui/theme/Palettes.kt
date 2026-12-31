package com.zpro.mobile.ui.theme

import androidx.compose.ui.graphics.Color
import com.zpro.mobile.data.model.AccentColorKey
import com.zpro.mobile.data.model.AccentToken
import com.zpro.mobile.data.model.ThemeMode
import com.zpro.mobile.data.model.ThemePalette

/**
 * Exact color port of `theme/palettes.ts`. Compose has no native `rgba(r,g,b,a)` string color
 * type, so each original rgba() literal is converted to `Color(r, g, b, alpha = a)` — same values,
 * Compose's constructor instead of a CSS-style string the original had to parse at render time.
 */
private fun hex(hexString: String): Color = Color(android.graphics.Color.parseColor(hexString))
private fun rgba(r: Int, g: Int, b: Int, a: Float): Color = Color(r / 255f, g / 255f, b / 255f, a)

private val DARK_ACCENTS = mapOf(
    AccentColorKey.CORAL to AccentToken("Coral Red", hex("#f87171"), rgba(240, 118, 118, 0.16f), rgba(240, 118, 118, 0.34f), hex("#f79494")),
    AccentColorKey.TEAL to AccentToken("Teal Emerald", hex("#2dd4bf"), rgba(45, 212, 191, 0.15f), rgba(45, 212, 191, 0.34f), hex("#5eead4")),
    AccentColorKey.AMBER to AccentToken("Warm Amber", hex("#fbbf24"), rgba(251, 191, 36, 0.15f), rgba(251, 191, 36, 0.34f), hex("#fcd34d")),
    AccentColorKey.SKY to AccentToken("Sky Blue", hex("#38bdf8"), rgba(56, 189, 248, 0.15f), rgba(56, 189, 248, 0.34f), hex("#7dd3fc")),
    AccentColorKey.VIOLET to AccentToken("Soft Violet", hex("#a78bfa"), rgba(167, 139, 250, 0.15f), rgba(167, 139, 250, 0.34f), hex("#c4b5fd")),
    AccentColorKey.EMERALD to AccentToken("Emerald", hex("#34d399"), rgba(52, 211, 153, 0.15f), rgba(52, 211, 153, 0.34f), hex("#6ee7b7")),
    AccentColorKey.PINK to AccentToken("Rose Pink", hex("#f472b6"), rgba(244, 114, 182, 0.15f), rgba(244, 114, 182, 0.34f), hex("#f9a8d4")),
    AccentColorKey.ORANGE to AccentToken("Sunset Orange", hex("#fb923c"), rgba(251, 146, 60, 0.15f), rgba(251, 146, 60, 0.34f), hex("#fdba74")),
    AccentColorKey.SLATE to AccentToken("Neutral Slate", hex("#94a3b8"), rgba(148, 163, 184, 0.15f), rgba(148, 163, 184, 0.32f), hex("#cbd5e1")),
)

private val LIGHT_ACCENTS = mapOf(
    AccentColorKey.CORAL to AccentToken("Coral Red", hex("#dc2626"), hex("#fef2f2"), hex("#fecaca"), hex("#b91c1c")),
    AccentColorKey.TEAL to AccentToken("Teal Emerald", hex("#0d9488"), hex("#f0fdfa"), hex("#99f6e4"), hex("#0f766e")),
    AccentColorKey.AMBER to AccentToken("Warm Amber", hex("#d97706"), hex("#fffbeb"), hex("#fde68a"), hex("#b45309")),
    AccentColorKey.SKY to AccentToken("Sky Blue", hex("#0284c7"), hex("#f0f9ff"), hex("#bae6fd"), hex("#0369a1")),
    AccentColorKey.VIOLET to AccentToken("Soft Violet", hex("#7c3aed"), hex("#f5f3ff"), hex("#ddd6fe"), hex("#6d28d9")),
    AccentColorKey.EMERALD to AccentToken("Emerald", hex("#059669"), hex("#ecfdf5"), hex("#a7f3d0"), hex("#047857")),
    AccentColorKey.PINK to AccentToken("Rose Pink", hex("#db2777"), hex("#fdf2f8"), hex("#fbcfe8"), hex("#be185d")),
    AccentColorKey.ORANGE to AccentToken("Sunset Orange", hex("#ea580c"), hex("#fff7ed"), hex("#fed7aa"), hex("#c2410c")),
    AccentColorKey.SLATE to AccentToken("Neutral Slate", hex("#475569"), hex("#f1f5f9"), hex("#cbd5e1"), hex("#334155")),
)

/** Strict OLED pure black & white monochrome accent palette — zero chromatic leakage, differentiates via luminance only. */
private val BW_ACCENTS = mapOf(
    AccentColorKey.CORAL to AccentToken("White", hex("#ffffff"), rgba(255, 255, 255, 0.11f), rgba(255, 255, 255, 0.28f), hex("#f5f5f5")),
    AccentColorKey.TEAL to AccentToken("Bright Gray", hex("#e5e5e5"), rgba(255, 255, 255, 0.10f), rgba(255, 255, 255, 0.25f), hex("#efefef")),
    AccentColorKey.AMBER to AccentToken("Silver", hex("#d4d4d4"), rgba(255, 255, 255, 0.09f), rgba(255, 255, 255, 0.22f), hex("#e5e5e5")),
    AccentColorKey.SKY to AccentToken("Light Slate", hex("#cccccc"), rgba(255, 255, 255, 0.09f), rgba(255, 255, 255, 0.22f), hex("#dedede")),
    AccentColorKey.VIOLET to AccentToken("Muted Silver", hex("#bfbfbf"), rgba(255, 255, 255, 0.08f), rgba(255, 255, 255, 0.20f), hex("#d4d4d4")),
    AccentColorKey.EMERALD to AccentToken("Pure White", hex("#f5f5f5"), rgba(255, 255, 255, 0.10f), rgba(255, 255, 255, 0.26f), hex("#ffffff")),
    AccentColorKey.PINK to AccentToken("Warm Gray", hex("#d9d9d9"), rgba(255, 255, 255, 0.08f), rgba(255, 255, 255, 0.20f), hex("#e0e0e0")),
    AccentColorKey.ORANGE to AccentToken("Soft Silver", hex("#c7c7c7"), rgba(255, 255, 255, 0.08f), rgba(255, 255, 255, 0.20f), hex("#d9d9d9")),
    AccentColorKey.SLATE to AccentToken("Ash Gray", hex("#a3a3a3"), rgba(255, 255, 255, 0.07f), rgba(255, 255, 255, 0.18f), hex("#bdbdbd")),
)

val THEME_PALETTES: Map<ThemeMode, ThemePalette> = mapOf(
    ThemeMode.DARK to ThemePalette(
        mode = ThemeMode.DARK, isDark = true, isBw = false,
        canvas = hex("#191919"), surface = hex("#141414"), card = hex("#202020"), elevated = hex("#262626"),
        dockBg = rgba(22, 22, 22, 0.94f), overlay = rgba(0, 0, 0, 0.65f),
        border = rgba(255, 255, 255, 0.08f), borderStrong = rgba(255, 255, 255, 0.15f),
        textPrimary = hex("#f5f5f5"), textSecondary = hex("#a3a3a3"), textMuted = hex("#737373"),
        primaryBg = hex("#14b8a6"), primaryText = hex("#041412"),
        primarySoftBg = rgba(20, 184, 166, 0.15f), primaryBorder = rgba(20, 184, 166, 0.34f),
        activeTabBg = rgba(45, 212, 191, 0.16f), activeTabIcon = hex("#2dd4bf"), inactiveTabIcon = hex("#8c8c8c"),
        caloriesRing = hex("#00e676"), proteinRing = hex("#448aff"), carbsRing = hex("#ffa726"), fatRing = hex("#ff4081"),
        ringTrack = rgba(255, 255, 255, 0.10f),
        success = hex("#34d399"), warning = hex("#fbbf24"), danger = hex("#f87171"),
        accents = DARK_ACCENTS,
    ),
    ThemeMode.BW_DARK to ThemePalette(
        mode = ThemeMode.BW_DARK, isDark = true, isBw = true,
        canvas = hex("#000000"), surface = hex("#060606"), card = hex("#0b0b0b"), elevated = hex("#141414"),
        dockBg = rgba(0, 0, 0, 0.96f), overlay = rgba(0, 0, 0, 0.80f),
        border = rgba(255, 255, 255, 0.14f), borderStrong = rgba(255, 255, 255, 0.28f),
        textPrimary = hex("#f5f5f5"), textSecondary = hex("#a3a3a3"), textMuted = hex("#6e6e6e"),
        primaryBg = hex("#ffffff"), primaryText = hex("#000000"),
        primarySoftBg = rgba(255, 255, 255, 0.10f), primaryBorder = rgba(255, 255, 255, 0.26f),
        activeTabBg = hex("#ffffff"), activeTabIcon = hex("#000000"), inactiveTabIcon = hex("#8a8a8a"),
        caloriesRing = hex("#ffffff"), proteinRing = hex("#d4d4d4"), carbsRing = hex("#a3a3a3"), fatRing = hex("#737373"),
        ringTrack = rgba(255, 255, 255, 0.14f),
        success = hex("#ffffff"), warning = hex("#d4d4d4"), danger = hex("#e5e5e5"),
        accents = BW_ACCENTS,
    ),
    ThemeMode.LIGHT to ThemePalette(
        mode = ThemeMode.LIGHT, isDark = false, isBw = false,
        canvas = hex("#f8f9fa"), surface = hex("#f1f3f5"), card = hex("#ffffff"), elevated = hex("#ffffff"),
        dockBg = rgba(255, 255, 255, 0.94f), overlay = rgba(15, 23, 42, 0.35f),
        border = rgba(15, 23, 42, 0.09f), borderStrong = rgba(15, 23, 42, 0.18f),
        textPrimary = hex("#111827"), textSecondary = hex("#4b5563"), textMuted = hex("#6b7280"),
        primaryBg = hex("#0d9488"), primaryText = hex("#ffffff"),
        primarySoftBg = rgba(13, 148, 136, 0.10f), primaryBorder = rgba(13, 148, 136, 0.28f),
        activeTabBg = rgba(13, 148, 136, 0.12f), activeTabIcon = hex("#0d9488"), inactiveTabIcon = hex("#6b7280"),
        caloriesRing = hex("#059669"), proteinRing = hex("#2563eb"), carbsRing = hex("#d97706"), fatRing = hex("#db2777"),
        ringTrack = rgba(15, 23, 42, 0.08f),
        success = hex("#059669"), warning = hex("#d97706"), danger = hex("#dc2626"),
        accents = LIGHT_ACCENTS,
    ),
)
