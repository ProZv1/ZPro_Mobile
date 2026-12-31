package com.zpro.mobile.di

import com.zpro.mobile.ai.AiService
import com.zpro.mobile.ocr.AiConfigProvider
import dagger.Binds
import dagger.Module
import dagger.hilt.InstallIn
import dagger.hilt.components.SingletonComponent
import javax.inject.Singleton

/**
 * Binds [AiConfigProvider] (needed by `VisionOcrService`, phase 3) to the real [AiService]
 * (phase 4), which reads the user's actual AI provider settings from DataStore. Phase 3 shipped
 * a `NoAiConfigProvider` stub bound here instead; this is the one-line swap that file's doc
 * comment said would happen once the AI service existed.
 */
@Module
@InstallIn(SingletonComponent::class)
abstract class OcrModule {
    @Binds
    @Singleton
    abstract fun bindAiConfigProvider(impl: AiService): AiConfigProvider
}
