import { NativeModules } from 'react-native';
import { hasArabicText } from '../nutritionUtils';
import type { OcrRawBlock, OcrRawElement, OcrRawLine, OcrRecognitionResult } from './types';

export type OcrAdapterErrorCode = 'NOT_LINKED' | 'RECOGNITION_FAILED' | 'EMPTY_TEXT';

export class OcrAdapterError extends Error {
  readonly code: OcrAdapterErrorCode;

  constructor(code: OcrAdapterErrorCode, message: string) {
    super(message);
    this.name = 'OcrAdapterError';
    this.code = code;
  }
}

interface NativeFrame {
  left?: number;
  top?: number;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
}

interface NativeElement {
  text?: string;
  frame?: NativeFrame;
}

interface NativeLine {
  text?: string;
  frame?: NativeFrame;
  elements?: NativeElement[];
}

interface NativeBlock {
  text?: string;
  frame?: NativeFrame;
  lines?: NativeLine[];
}

interface NativeRecognitionPayload {
  text?: string;
  blocks?: NativeBlock[];
}

type MlkitRecognizerFn = (uri: string) => Promise<NativeRecognitionPayload | string>;

function normalizeFrame(frame?: NativeFrame) {
  if (!frame) return undefined;
  const left = typeof frame.left === 'number' ? frame.left : frame.x;
  const top = typeof frame.top === 'number' ? frame.top : frame.y;
  const width = typeof frame.width === 'number' ? frame.width : 0;
  const height = typeof frame.height === 'number' ? frame.height : 0;
  if (typeof left !== 'number' || typeof top !== 'number') return undefined;
  return { left, top, width, height };
}

function normalizeBlocks(rawBlocks?: NativeBlock[]): OcrRawBlock[] {
  if (!Array.isArray(rawBlocks)) return [];
  const blocks: OcrRawBlock[] = [];
  for (const b of rawBlocks) {
    const lines: OcrRawLine[] = [];
    if (Array.isArray(b.lines)) {
      for (const l of b.lines) {
        const elements: OcrRawElement[] = Array.isArray(l.elements)
          ? l.elements
              .filter((el) => typeof el?.text === 'string' && el.text.trim().length > 0)
              .map((el) => ({
                text: String(el.text).trim(),
                frame: normalizeFrame(el.frame),
              }))
          : [];
        const lineText =
          typeof l.text === 'string'
            ? l.text.trim()
            : elements.map((e) => e.text).join(' ');
        if (lineText) {
          lines.push({
            text: lineText,
            frame: normalizeFrame(l.frame),
            elements: elements.length > 0 ? elements : undefined,
          });
        }
      }
    }
    const blockText =
      typeof b.text === 'string'
        ? b.text.trim()
        : lines.map((l) => l.text).join('\n');
    if (blockText || lines.length > 0) {
      blocks.push({
        text: blockText,
        frame: normalizeFrame(b.frame),
        lines,
      });
    }
  }
  return blocks;
}

function detectScript(text: string): 'latin' | 'arabic' | 'mixed' {
  const hasAr = hasArabicText(text);
  const hasLatin = /[A-Za-z]/.test(text);
  if (hasAr && hasLatin) return 'mixed';
  if (hasAr) return 'arabic';
  return 'latin';
}

/**
 * Resolves the linked Infinite Red ML Kit Expo module first (compiled into
 * the native Android APK via `@infinitered/react-native-mlkit-text-recognition`),
 * falling back cleanly to test hooks or legacy native modules if present.
 */
function resolveMlkitRecognizer(): MlkitRecognizerFn | null {
  const g = globalThis as unknown as {
    __ZPRO_MLKIT_RECOGNIZER__?: {
      recognizeText?: MlkitRecognizerFn;
      recognize?: MlkitRecognizerFn;
    };
  };
  if (g.__ZPRO_MLKIT_RECOGNIZER__?.recognizeText) {
    return g.__ZPRO_MLKIT_RECOGNIZER__.recognizeText;
  }

  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const mlkitMod = require('@infinitered/react-native-mlkit-text-recognition') as {
      recognizeText?: MlkitRecognizerFn;
      default?: { recognizeText?: MlkitRecognizerFn };
    };
    const fn = mlkitMod?.recognizeText ?? mlkitMod?.default?.recognizeText;
    if (typeof fn === 'function') {
      return fn;
    }
  } catch {
    // Native Expo module unavailable in Expo Go runtime; fall through safely.
  }

  const candidates = [
    NativeModules?.RNMLKitTextRecognition,
    NativeModules?.TextRecognition,
    NativeModules?.MLKitTextRecognition,
    NativeModules?.MlkitTextRecognition,
  ];
  for (const mod of candidates) {
    if (mod && typeof mod.recognizeText === 'function') {
      return (uri: string) => mod.recognizeText(uri);
    }
    if (mod && typeof mod.recognize === 'function') {
      return (uri: string) => mod.recognize(uri);
    }
  }
  return null;
}

/**
 * Returns true when on-device Google ML Kit text recognition is linked into
 * the current binary (true in built Android APKs, false in Expo Go).
 */
export function isOnDeviceMlKitAvailable(): boolean {
  return resolveMlkitRecognizer() !== null;
}

/**
 * Runs on-device ML Kit text recognition against a local image URI.
 * Automatically executes inside the built APK and throws `NOT_LINKED` only
 * when run inside an unlinked container like Expo Go.
 */
export async function recognizeLabelTextOnDevice(
  imageUri: string
): Promise<OcrRecognitionResult> {
  const recognizer = resolveMlkitRecognizer();
  if (!recognizer) {
    throw new OcrAdapterError(
      'NOT_LINKED',
      'On-device ML Kit native module is not linked in this runtime (Expo Go).'
    );
  }

  const startedAt = Date.now();
  try {
    const payload = await recognizer(imageUri);
    const durationMs = Date.now() - startedAt;

    if (typeof payload === 'string') {
      const trimmed = payload.trim();
      if (!trimmed) {
        throw new OcrAdapterError('EMPTY_TEXT', 'No readable text detected in the image.');
      }
      return {
        rawText: trimmed,
        blocks: [],
        source: 'mlkit',
        script: detectScript(trimmed),
        durationMs,
      };
    }

    const blocks = normalizeBlocks(payload?.blocks);
    const rawText = (
      typeof payload?.text === 'string' && payload.text.trim().length > 0
        ? payload.text
        : blocks.map((b) => b.text).join('\n')
    ).trim();

    if (!rawText) {
      throw new OcrAdapterError('EMPTY_TEXT', 'No readable text detected in the image.');
    }

    return {
      rawText,
      blocks,
      source: 'mlkit',
      script: detectScript(rawText),
      durationMs,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (
      msg.includes('Cannot find native module') ||
      msg.includes('MlkitTextRecognition')
    ) {
      throw new OcrAdapterError(
        'NOT_LINKED',
        'On-device ML Kit native module is not linked in this runtime.'
      );
    }
    if (err instanceof OcrAdapterError) throw err;
    throw new OcrAdapterError(
      'RECOGNITION_FAILED',
      msg || 'On-device OCR recognition failed.'
    );
  }
}

/**
 * Wraps manually pasted raw nutrition label text into the same canonical
 * `OcrRecognitionResult` structure so it flows through the identical line
 * reconstructor and bilingual EN/AR regex parser.
 */
export function buildManualPasteOcrResult(text: string): OcrRecognitionResult {
  const cleaned = text.replace(/\r\n/g, '\n').trim();
  const lines: OcrRawLine[] = cleaned
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => ({ text: line }));

  return {
    rawText: cleaned,
    blocks: lines.length > 0 ? [{ text: cleaned, lines }] : [],
    source: 'manual_paste',
    script: detectScript(cleaned),
    durationMs: 0,
  };
}
