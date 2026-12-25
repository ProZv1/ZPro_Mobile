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

type CustomMlKitBridge = {
  recognizeText?: (uri: string) => Promise<NativeRecognitionPayload | string>;
  recognize?: (uri: string) => Promise<NativeRecognitionPayload | string>;
};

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
        const lineText = typeof l.text === 'string' ? l.text.trim() : elements.map((e) => e.text).join(' ');
        if (lineText) {
          lines.push({
            text: lineText,
            frame: normalizeFrame(l.frame),
            elements: elements.length > 0 ? elements : undefined,
          });
        }
      }
    }
    const blockText = typeof b.text === 'string' ? b.text.trim() : lines.map((l) => l.text).join('\n');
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

function findNativeRecognizer(): CustomMlKitBridge | null {
  const g = globalThis as unknown as {
    __ZPRO_MLKIT_RECOGNIZER__?: CustomMlKitBridge;
  };
  if (g.__ZPRO_MLKIT_RECOGNIZER__) {
    return g.__ZPRO_MLKIT_RECOGNIZER__;
  }

  // Probe well-known native module names safely without static require() so
  // Metro bundling and GitHub Actions APK builds succeed even when optional
  // ML Kit binaries are not installed in the JS-only workspace.
  const candidates = [
    NativeModules?.RNMLKitTextRecognition,
    NativeModules?.TextRecognition,
    NativeModules?.MLKitTextRecognition,
    NativeModules?.MlkitTextRecognition,
  ];
  for (const mod of candidates) {
    if (mod && (typeof mod.recognizeText === 'function' || typeof mod.recognize === 'function')) {
      return mod as CustomMlKitBridge;
    }
  }
  return null;
}

/**
 * Returns true when an on-device Google ML Kit text recognition native module
 * is linked into the current binary (e.g. a custom Android dev/release build
 * with `@infinitered/react-native-mlkit-text-recognition` installed).
 */
export function isOnDeviceMlKitAvailable(): boolean {
  return findNativeRecognizer() !== null;
}

/**
 * Runs on-device ML Kit text recognition against a local image URI.
 * Fails gracefully with `OcrAdapterError('NOT_LINKED', ...)` when running in
 * Expo Go or a build without the native ML Kit binary linked.
 */
export async function recognizeLabelTextOnDevice(
  imageUri: string
): Promise<OcrRecognitionResult> {
  const recognizer = findNativeRecognizer();
  if (!recognizer) {
    throw new OcrAdapterError(
      'NOT_LINKED',
      'On-device ML Kit text recognition module is not linked in this build.'
    );
  }

  const startedAt = Date.now();
  try {
    const fn = recognizer.recognizeText ?? recognizer.recognize;
    if (!fn) {
      throw new OcrAdapterError(
        'NOT_LINKED',
        'No compatible recognize() method found on ML Kit module.'
      );
    }

    const payload = await fn(imageUri);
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
    if (err instanceof OcrAdapterError) throw err;
    const message = err instanceof Error ? err.message : 'On-device OCR recognition failed.';
    throw new OcrAdapterError('RECOGNITION_FAILED', message);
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
