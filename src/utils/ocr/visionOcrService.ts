import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system';
import { loadAiConfig } from '../../services/aiService';
import { hasArabicText } from '../nutritionUtils';
import type { OcrRecognitionResult } from './types';

const OCR_CONFIG_KEY = 'zpro_ocr_vision_config_v1';

export type VisionOcrMode = 'auto' | 'mlkit_only' | 'vision_first';

export interface OcrVisionConfig {
  mode: VisionOcrMode;
  visionModel: string;
  ocrSpaceApiKey: string;
}

export const DEFAULT_OCR_VISION_CONFIG: OcrVisionConfig = {
  mode: 'auto',
  visionModel: 'meta-llama/llama-4-scout-17b-16e-instruct',
  ocrSpaceApiKey: '',
};

export async function loadOcrVisionConfig(): Promise<OcrVisionConfig> {
  try {
    const raw = await AsyncStorage.getItem(OCR_CONFIG_KEY);
    if (!raw) return DEFAULT_OCR_VISION_CONFIG;
    const parsed = JSON.parse(raw) as Partial<OcrVisionConfig>;
    return {
      mode: parsed.mode ?? 'auto',
      visionModel:
        parsed.visionModel?.trim() || DEFAULT_OCR_VISION_CONFIG.visionModel,
      ocrSpaceApiKey:
        typeof parsed.ocrSpaceApiKey === 'string' ? parsed.ocrSpaceApiKey.trim() : '',
    };
  } catch {
    return DEFAULT_OCR_VISION_CONFIG;
  }
}

export async function saveOcrVisionConfig(cfg: OcrVisionConfig): Promise<void> {
  await AsyncStorage.setItem(OCR_CONFIG_KEY, JSON.stringify(cfg));
}

async function ensureBase64(uri: string, existing?: string): Promise<string | null> {
  if (existing && existing.length > 0) return existing;
  try {
    return await FileSystem.readAsStringAsync(uri, {
      encoding: FileSystem.EncodingType.Base64,
    });
  } catch {
    return null;
  }
}

function detectScript(text: string): 'latin' | 'arabic' | 'mixed' {
  const hasAr = hasArabicText(text);
  const hasLat = /[A-Za-z]/.test(text);
  if (hasAr && hasLat) return 'mixed';
  if (hasAr) return 'arabic';
  return 'latin';
}

/**
 * Extracts bilingual English + Arabic nutrition label text via either:
 * 1. The user's configured Groq / OpenAI Vision model (using their AI key), or
 * 2. Optional OCR.space bilingual (`ara` + `eng`) API key configured in OCR settings.
 * Returns null if neither key is configured so caller can run offline ML Kit seamlessly.
 */
export async function recognizeLabelWithBilingualVision(params: {
  imageUri: string;
  base64?: string;
}): Promise<OcrRecognitionResult | null> {
  const [aiCfg, ocrCfg] = await Promise.all([
    loadAiConfig(),
    loadOcrVisionConfig(),
  ]);

  if (ocrCfg.mode === 'mlkit_only') return null;

  const b64 = await ensureBase64(params.imageUri, params.base64);
  if (!b64) return null;

  const startedAt = Date.now();

  // Path A: Groq / OpenAI Vision API (if user added an AI API key)
  if (aiCfg.apiKey.trim()) {
    const endpoint = `${aiCfg.baseUrl.replace(/\/+$/, '')}/chat/completions`;
    const isOpenAi = aiCfg.provider === 'openai';
    const model = isOpenAi ? 'gpt-4o-mini' : ocrCfg.visionModel;

    const resp = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${aiCfg.apiKey.trim()}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0,
        max_tokens: 600,
        messages: [
          {
            role: 'user',
            content: [
              {
                type: 'text',
                text:
                  'Transcribe ONLY the nutrition facts table from this food label photo verbatim, line by line (keeping both English and Arabic text, numbers, and units like g, gm, ml, kcal, Cal, جم, مل). Do not add commentary.',
              },
              {
                type: 'image_url',
                image_url: {
                  url: `data:image/jpeg;base64,${b64}`,
                },
              },
            ],
          },
        ],
      }),
    });

    if (resp.ok) {
      const json = (await resp.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const rawText = json.choices?.[0]?.message?.content?.trim() ?? '';
      if (rawText) {
        const lines = rawText
          .split('\n')
          .map((l) => l.trim())
          .filter(Boolean)
          .map((l) => ({ text: l }));
        return {
          rawText,
          blocks: lines.length > 0 ? [{ text: rawText, lines }] : [],
          source: 'vision_api',
          script: detectScript(rawText),
          durationMs: Date.now() - startedAt,
        };
      }
    }
  }

  // Path B: Optional OCR.space bilingual (`ara` + `eng`) endpoint
  if (ocrCfg.ocrSpaceApiKey) {
    const form = new FormData();
    form.append('apikey', ocrCfg.ocrSpaceApiKey);
    form.append('language', 'ara');
    form.append('isTable', 'true');
    form.append('OCREngine', '2');
    form.append('base64Image', `data:image/jpeg;base64,${b64}`);

    const resp = await fetch('https://api.ocr.space/parse/image', {
      method: 'POST',
      body: form,
    });
    if (resp.ok) {
      const json = (await resp.json()) as {
        ParsedResults?: Array<{ ParsedText?: string }>;
      };
      const rawText = json.ParsedResults?.[0]?.ParsedText?.trim() ?? '';
      if (rawText) {
        const lines = rawText
          .split('\n')
          .map((l) => l.trim())
          .filter(Boolean)
          .map((l) => ({ text: l }));
        return {
          rawText,
          blocks: lines.length > 0 ? [{ text: rawText, lines }] : [],
          source: 'vision_api',
          script: detectScript(rawText),
          durationMs: Date.now() - startedAt,
        };
      }
    }
  }

  return null;
}
