package com.zpro.mobile.ui.theme

import androidx.compose.material3.Typography
import androidx.compose.material3.Shapes
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.compositionLocalOf
import com.zpro.mobile.data.model.AccentColorKey
import com.zpro.mobile.data.model.ThemeMode
import com.zpro.mobile.data.model.ThemePalette

/**
 * The app's full custom palette (29 named surface/text/ring/accent colors) has no one-to-one
 * mapping onto Material3's ~26-role `ColorScheme`, and the original app never used Material
 * You-style theming to begin with — every screen read color tokens directly off its own palette
 * object. A `CompositionLocal` reproduces exactly that: any composable calls
 * `ZProTheme.palette` to get the exact same token the original's `useTheme()` hook returned.
 * `MaterialTheme` is still applied underneath (mapped from the same palette) purely so that
 * built-in Material3 components (ripples, default `Text` styles, `Switch`, etc.) look coherent;
 * custom screens should prefer `ZProTheme.palette` over `MaterialTheme.colorScheme`.
 */
val LocalZProPalette = compositionLocalOf<ThemePalette> { THEME_PALETTES.getValue(ThemeMode.DARK) }

object ZProTheme {
    val palette: ThemePalette
        @Composable get() = LocalZProPalette.current
}

fun ThemePalette.accent(key: AccentColorKey) = accents.getValue(key)

@Composable
fun ZProMobileTheme(
    themeMode: ThemeMode = if (isSystemInDarkTheme()) ThemeMode.DARK else ThemeMode.LIGHT,
    content: @Composable () -> Unit,
) {
    val palette = THEME_PALETTES.getValue(themeMode)

    val colorScheme = if (palette.isDark) {
        darkColorScheme(
            primary = palette.primaryBg,
            onPrimary = palette.primaryText,
            background = palette.canvas,
            onBackground = palette.textPrimary,
            surface = palette.card,
            onSurface = palette.textPrimary,
            surfaceVariant = palette.elevated,
            onSurfaceVariant = palette.textSecondary,
            outline = palette.border,
            error = palette.danger,
        )
    } else {
        lightColorScheme(
            primary = palette.primaryBg,
            onPrimary = palette.primaryText,
            background = palette.canvas,
            onBackground = palette.textPrimary,
            surface = palette.card,
            onSurface = palette.textPrimary,
            surfaceVariant = palette.elevated,
            onSurfaceVariant = palette.textSecondary,
            outline = palette.border,
            error = palette.danger,
        )
    }

    CompositionLocalProvider(LocalZProPalette provides palette) {
        val base = Typography()
        MaterialTheme(
            colorScheme = colorScheme,
            typography = base.copy(
                headlineMedium = base.headlineMedium.copy(fontWeight = FontWeight.ExtraBold, letterSpacing = (-0.5).sp),
            ),
            shapes = Shapes(
                extraSmall = RoundedCornerShape(14.dp),
                small = RoundedCornerShape(14.dp),
                medium = RoundedCornerShape(18.dp),
                large = RoundedCornerShape(24.dp),
                extraLarge = RoundedCornerShape(30.dp),
            ),
            content = content,
        )
    }
}
