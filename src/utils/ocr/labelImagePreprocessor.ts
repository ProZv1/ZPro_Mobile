import * as FileSystem from 'expo-file-system';
import * as ImageManipulator from 'expo-image-manipulator';
import type { PreprocessedImageResult } from './types';

/**
 * Memory-safe max width tuned for Samsung Galaxy A15 (Helio G99) so ML Kit
 * receives crisp text without spiking heap usage or triggering OOMs.
 */
export const OCR_MAX_IMAGE_WIDTH = 1600;
export const OCR_JPEG_COMPRESS = 0.85;

/**
 * Normalizes orientation, downscales oversized photos while preserving aspect
 * ratio, and writes a clean JPEG optimized for on-device nutrition label OCR.
 */
export async function preprocessLabelImage(
  sourceUri: string,
  sourceWidth?: number,
  sourceHeight?: number
): Promise<PreprocessedImageResult> {
  const notes: string[] = [];
  const actions: ImageManipulator.Action[] = [];

  if (typeof sourceWidth === 'number' && sourceWidth > OCR_MAX_IMAGE_WIDTH) {
    actions.push({ resize: { width: OCR_MAX_IMAGE_WIDTH } });
    notes.push(`downscaled:${sourceWidth}->${OCR_MAX_IMAGE_WIDTH}px`);
  }

  try {
    const manipulated = await ImageManipulator.manipulateAsync(sourceUri, actions, {
      compress: OCR_JPEG_COMPRESS,
      format: ImageManipulator.SaveFormat.JPEG,
    });

    if (manipulated.uri !== sourceUri) {
      notes.push('jpeg_reencoded');
    }

    return {
      uri: manipulated.uri,
      width: manipulated.width || sourceWidth || 0,
      height: manipulated.height || sourceHeight || 0,
      isTempFile: manipulated.uri !== sourceUri,
      notes,
    };
  } catch {
    // Graceful fallback: keep original image URI if manipulator fails on a
    // specific device codec or content URI.
    notes.push('fallback_original_uri');
    return {
      uri: sourceUri,
      width: sourceWidth ?? 0,
      height: sourceHeight ?? 0,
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
