import { hasArabicText } from '../nutritionUtils';
import type { OcrRawLine, OcrRecognitionResult, ReconstructedRow } from './types';

interface PositionedSegment {
  text: string;
  left: number;
  centerY: number;
  height: number;
}

const VALUE_ONLY_RE =
  /^[\d٠-٩oOlI.,/\s]+(?:kcal|kj|g|gm|gr|mg|mcg|µg|ug|ml|%|جم|جرام|غرام|مل|ملل|مجم|ميكروجرام|سعرة|سعرات)?$/i;

const LABEL_ONLY_EN_RE =
  /^(?:calories|energy|protein|total\s+fat|fat|saturated\s+fat|trans\s+fat|total\s+carbohydrates?|carbohydrates?|carbs?|dietary\s+fiber|fiber|total\s+sugars?|sugars?|sodium|salt|potassium|vitamin\s*a|vitamin\s*c|calcium|iron|serving\s*size)$/i;

const LABEL_ONLY_AR_RE =
  /^(?:السعرات(?:\s+الحرارية)?|الطاقة|بروتين|البروتين|دهون|الدهون|دهون\s+كلية|دهون\s+مشبعة|كربوهيدرات|الكربوهيدرات|نشويات|النشويات|ألياف|الألياف|الياف|ألياف\s+غذائية|سكر|السكريات|صوديوم|الصوديوم|ملح|بوتاسيوم|البوتاسيوم|فيتامين\s*[أاa]|فيتامين\s*[جc]|كالسيوم|الكالسيوم|حديد|الحديد|حجم\s+الحصة)$/;

function isLabelOnly(text: string): boolean {
  const t = text.trim().replace(/[:：]+$/, '').trim();
  return LABEL_ONLY_EN_RE.test(t) || LABEL_ONLY_AR_RE.test(t);
}

function isValueOnly(text: string): boolean {
  const t = text.trim();
  return t.length > 0 && t.length <= 28 && VALUE_ONLY_RE.test(t) && /[\d٠-٩]/.test(t);
}

function joinSegmentsSmart(segments: string[]): string {
  const cleaned = segments.map((s) => s.trim()).filter(Boolean);
  if (cleaned.length <= 1) return cleaned[0] ?? '';

  // Keep left-to-right ordering for mixed/Latin rows, and normalize spacing
  return cleaned.join(' ').replace(/\s{2,}/g, ' ').trim();
}

function collectRawLines(result: OcrRecognitionResult): OcrRawLine[] {
  const lines: OcrRawLine[] = [];
  for (const block of result.blocks) {
    if (Array.isArray(block.lines)) {
      for (const line of block.lines) {
        if (line.text && line.text.trim().length > 0) {
          lines.push(line);
        }
      }
    }
  }
  return lines;
}

/**
 * Fallback row reconstruction when bounding-box coordinates are absent
 * (e.g., manual paste or text-only OCR engines). Rejoins adjacent
 * label-only + value-only lines into logical table rows.
 */
function reconstructFromPlainText(rawText: string): ReconstructedRow[] {
  const rawLines = rawText
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line.replace(/\t+/g, ' ').replace(/\s{2,}/g, ' ').trim())
    .filter(Boolean);

  const merged: Array<{ segments: string[] }> = [];
  let i = 0;
  while (i < rawLines.length) {
    const cur = rawLines[i];
    const next = i + 1 < rawLines.length ? rawLines[i + 1] : null;
    if (next && isLabelOnly(cur) && isValueOnly(next)) {
      merged.push({ segments: [cur, next] });
      i += 2;
      continue;
    }
    merged.push({ segments: [cur] });
    i += 1;
  }

  return merged.map((entry, idx) => {
    const text = joinSegmentsSmart(entry.segments);
    return {
      rowIndex: idx,
      text,
      segments: entry.segments,
      centerY: null,
      height: null,
      hasArabic: hasArabicText(text),
    };
  });
}

/**
 * Reconstructs logical nutrition table rows from ML Kit blocks/lines using
 * vertical bounding-box overlap (`centerY` + height tolerance). Tokens on the
 * same row are sorted left-to-right while preserving RTL Arabic phrases inside
 * each segment.
 */
export function reconstructOcrRows(result: OcrRecognitionResult): ReconstructedRow[] {
  const rawLines = collectRawLines(result);
  const positioned: PositionedSegment[] = [];

  for (const line of rawLines) {
    if (!line.frame || line.frame.height <= 0) continue;
    positioned.push({
      text: line.text.trim(),
      left: line.frame.left,
      centerY: line.frame.top + line.frame.height / 2,
      height: line.frame.height,
    });
  }

  // If fewer than 2 lines carry geometry, fall back cleanly to plain-text mode.
  if (positioned.length < 2) {
    return reconstructFromPlainText(result.rawText);
  }

  // Sort top-to-bottom first
  positioned.sort((a, b) => a.centerY - b.centerY);

  interface RowCluster {
    items: PositionedSegment[];
    avgY: number;
    avgHeight: number;
  }

  const clusters: RowCluster[] = [];

  for (const seg of positioned) {
    let bestCluster: RowCluster | null = null;
    let bestDistance = Number.POSITIVE_INFINITY;

    for (const cluster of clusters) {
      const tolerance = Math.max(cluster.avgHeight, seg.height) * 0.55;
      const dist = Math.abs(cluster.avgY - seg.centerY);
      if (dist <= tolerance && dist < bestDistance) {
        bestCluster = cluster;
        bestDistance = dist;
      }
    }

    if (bestCluster) {
      bestCluster.items.push(seg);
      const count = bestCluster.items.length;
      bestCluster.avgY =
        bestCluster.items.reduce((sum, item) => sum + item.centerY, 0) / count;
      bestCluster.avgHeight =
        bestCluster.items.reduce((sum, item) => sum + item.height, 0) / count;
    } else {
      clusters.push({
        items: [seg],
        avgY: seg.centerY,
        avgHeight: seg.height,
      });
    }
  }

  // Order rows top-to-bottom
  clusters.sort((a, b) => a.avgY - b.avgY);

  const rows: ReconstructedRow[] = [];
  for (let i = 0; i < clusters.length; i += 1) {
    const cluster = clusters[i];
    // Sort segments left-to-right; Arabic segments stay intact internally.
    const sorted = [...cluster.items].sort((a, b) => a.left - b.left);
    const segments = sorted.map((s) => s.text);
    const text = joinSegmentsSmart(segments);
    rows.push({
      rowIndex: i,
      text,
      segments,
      centerY: Math.round(cluster.avgY),
      height: Math.round(cluster.avgHeight),
      hasArabic: hasArabicText(text),
    });
  }

  return rows;
}
