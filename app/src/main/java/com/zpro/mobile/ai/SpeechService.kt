package com.zpro.mobile.ai

import android.content.Context
import android.speech.tts.TextToSpeech
import dagger.hilt.android.qualifiers.ApplicationContext
import java.util.Locale
import javax.inject.Inject
import javax.inject.Singleton

/**
 * Ported from `aiService.ts`'s `speakTextSafe`, which probed `NativeModules.ExpoSpeech` at
 * runtime with a try/catch because the speech bridge module might not be linked in a given build
 * (Expo Go vs. a custom dev client). On native Android, text-to-speech is a first-class platform
 * API (`android.speech.tts.TextToSpeech`) — always present on the device, no bridge, no probing —
 * so this is a thin, direct wrapper rather than a defensive runtime check.
 */
@Singleton
class SpeechService @Inject constructor(
    @ApplicationContext context: Context,
) {
    private var ready = false

    private val tts: TextToSpeech = TextToSpeech(context) { status ->
        ready = status == TextToSpeech.SUCCESS
    }

    /** Returns true if speech was successfully queued (mirrors the original's boolean return). */
    fun speakTextSafe(text: String, locale: Locale = Locale.getDefault()): Boolean {
        if (!ready || text.isBlank()) return false
        return runCatching {
            tts.language = locale
            tts.setSpeechRate(1.0f)
            tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, "zpro_ai_reply")
            true
        }.getOrDefault(false)
    }

    fun stop() = runCatching { tts.stop() }

    /** Call from the owning component's onDestroy/onCleared to release the TTS engine. */
    fun shutdown() = runCatching { tts.shutdown() }
}
