package com.zpro.mobile.ui.i18n

import androidx.appcompat.app.AppCompatDelegate
import androidx.compose.runtime.Composable
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.unit.LayoutDirection
import androidx.core.os.LocaleListCompat
import com.zpro.mobile.data.model.AppLanguage

/**
 * Replaces `i18n/I18nContext.tsx`. The original had to hand-maintain `isRTL`, `direction`,
 * `rowDirection`, and `textAlign` as separate derived fields and thread a `row-reverse` flag
 * through every `Row`-equivalent component, because React Native doesn't flip layouts for you.
 *
 * On Android, [AppCompatDelegate.setApplicationLocales] is the per-app equivalent of the
 * original's `AsyncStorage`-backed language toggle: it persists the choice itself (via
 * `LocaleManager` on API 33+, or an appcompat-managed store below that — no DataStore key needed
 * here, unlike the original's manual `zpro_mobile_lang_v1` AsyncStorage key) and recreates
 * activities with the new locale automatically. Compose then derives [LocalLayoutDirection]
 * from that locale on every composable automatically, so a plain `Row`/`Modifier.padding(start=,
 * end=)` already mirrors for Arabic with no `row-reverse`-style flag to pass around — only
 * screens that used explicit `left`/`right` instead of `start`/`end` would need fixing, and none
 * in this codebase do (see README's phase 6 checklist for the one exception to verify).
 */
object LocaleController {
    fun setLanguage(language: AppLanguage) {
        AppCompatDelegate.setApplicationLocales(LocaleListCompat.forLanguageTags(language.wireValue))
    }

    fun toggleLanguage() {
        setLanguage(if (currentLanguage() == AppLanguage.AR) AppLanguage.EN else AppLanguage.AR)
    }

    fun currentLanguage(): AppLanguage {
        val tag = AppCompatDelegate.getApplicationLocales().takeIf { !it.isEmpty }?.get(0)?.language
        return if (tag == AppLanguage.AR.wireValue) AppLanguage.AR else AppLanguage.EN
    }
}

/** Compose-side equivalent of the original's `isRTL`/`textAlign` — derived from the real layout direction, not a manual flag. */
object I18n {
    val isRTL: Boolean
        @Composable get() = LocalLayoutDirection.current == LayoutDirection.Rtl
}
