import * as FileSystem from 'expo-file-system';
import * as ImageManipulator from 'expo-image-manipulator';
import type { PreprocessedImageResult } from './types';

/**
 * Memory-safe max width tuned for Samsung Galaxy A15 (Helio G99) so OCR
 * receives crisp text without spiking heap usage or triggering OOMs.
 */
export const OCR_MAX_IMAGE_WIDTH = 1600;
export const OCR_JPEG_COMPRESS = 0.88;

export interface PreprocessOptions {
  rotateDegrees?: number;
  /** Focus on center nutrition table region (useful for curved jars). */
  centerCrop?: boolean;
  /** Include base64 JPEG string for bilingual Vision OCR APIs. */
  includeBase64?: boolean;
}

/**
 * Normalizes orientation, optionally rotates/crops onto the nutrition facts
 * table, downscales oversized photos while preserving aspect ratio, and writes
 * a clean JPEG optimized for OCR.
 */
export async function preprocessLabelImage(
  sourceUri: string,
  sourceWidth?: number,
  sourceHeight?: number,
  options?: PreprocessOptions
): Promise<PreprocessedImageResult> {
  const notes: string[] = [];
  const actions: ImageManipulator.Action[] = [];

  if (options?.rotateDegrees && options.rotateDegrees % 360 !== 0) {
    actions.push({ rotate: options.rotateDegrees });
    notes.push(`rotated:${options.rotateDegrees}`);
  }

  if (
    options?.centerCrop &&
    typeof sourceWidth === 'number' &&
    typeof sourceHeight === 'number' &&
    sourceWidth > 200 &&
    sourceHeight > 200
  ) {
    const rotated = options?.rotateDegrees && Math.abs(options.rotateDegrees) % 180 === 90;
    const w = rotated ? sourceHeight : sourceWidth;
    const h = rotated ? sourceWidth : sourceHeight;
    actions.push({
      crop: {
        originX: Math.round(w * 0.1),
        originY: Math.round(h * 0.1),
        width: Math.round(w * 0.8),
        height: Math.round(h * 0.8),
      },
    });
    notes.push('center_cropped_80pct');
  }

  const effectiveWidth =
    options?.rotateDegrees && Math.abs(options.rotateDegrees) % 180 === 90
      ? sourceHeight
      : sourceWidth;

  if (typeof effectiveWidth === 'number' && effectiveWidth > OCR_MAX_IMAGE_WIDTH) {
    actions.push({ resize: { width: OCR_MAX_IMAGE_WIDTH } });
    notes.push(`downscaled:${effectiveWidth}->${OCR_MAX_IMAGE_WIDTH}px`);
  }

  try {
    const manipulated = await ImageManipulator.manipulateAsync(sourceUri, actions, {
      compress: OCR_JPEG_COMPRESS,
      format: ImageManipulator.SaveFormat.JPEG,
      base64: Boolean(options?.includeBase64),
    });

    if (manipulated.uri !== sourceUri) {
      notes.push('jpeg_reencoded');
    }

    return {
      uri: manipulated.uri,
      width: manipulated.width || sourceWidth || 0,
      height: manipulated.height || sourceHeight || 0,
      base64: manipulated.base64,
      isTempFile: manipulated.uri !== sourceUri,
      notes,
    };
  } catch {
    let fallbackBase64: string | undefined;
    if (options?.includeBase64) {
      try {
        fallbackBase64 = await FileSystem.readAsStringAsync(sourceUri, {
          encoding: FileSystem.EncodingType.Base64,
        });
      } catch {
        // Ignore read failure
      }
    }
    notes.push('fallback_original_uri');
    return {
      uri: sourceUri,
      width: sourceWidth ?? 0,
      height: sourceHeight ?? 0,
      base64: fallbackBase64,
      isTempFile: false,
      notes,
    };
  }
}

/**
 * Best-effort cleanup for temporary preprocessed JPEG files using SDK 52's
 * classic `expo-file-system` API.
 */
export async function disposePreprocessedImage(
  result: PreprocessedImageResult | null | undefined
): Promise<void> {
  if (!result || !result.isTempFile || !result.uri) return;
  try {
    const info = await FileSystem.getInfoAsync(result.uri);
    if (info.exists) {
      await FileSystem.deleteAsync(result.uri, { idempotent: true });
    }
  } catch {
    // Ignore transient cache cleanup errors.
  }
}
