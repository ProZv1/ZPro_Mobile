import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, {
  FadeIn,
  FadeOut,
  SlideInDown,
  SlideOutDown,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Check, FileText, Rows3, X } from 'lucide-react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useI18n } from '../../i18n/I18nContext';
import type { OcrRecognitionResult, ParsedNutritionLabel } from '../../utils/ocr/types';

interface OcrRawTextModalProps {
  visible: boolean;
  ocrResult: OcrRecognitionResult | null;
  parsed: ParsedNutritionLabel | null;
  onClose: () => void;
}

export const OcrRawTextModal: React.FC<OcrRawTextModalProps> = ({
  visible,
  ocrResult,
  parsed,
  onClose,
}) => {
  const { palette, mode: theme } = useTheme();
  const { rowDirection, textAlign, t } = useI18n();
  const insets = useSafeAreaInsets();
  const [viewMode, setViewMode] = useState<'rows' | 'raw'>('rows');

  if (!visible || !ocrResult || !parsed) return null;

  const isBwDark = theme === 'bw-dark';
  const matchedSet = new Set(parsed.matchedRowIndices);
  const rawLines = ocrResult.rawText
    .replace(/\r\n/g, '\n')
    .split('\n')
    .filter((l) => l.trim().length > 0);

  return (
    <Modal visible transparent animationType="none" onRequestClose={onClose}>
      <Animated.View
        entering={FadeIn.duration(160)}
        exiting={FadeOut.duration(140)}
        style={[styles.backdrop, { backgroundColor: palette.overlay }]}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />

        <Animated.View
          entering={SlideInDown.springify().damping(22).stiffness(240)}
          exiting={SlideOutDown.duration(180)}
          style={[
            styles.sheet,
            {
              backgroundColor: palette.card,
              borderColor: palette.borderStrong,
              paddingBottom: Math.max(18, insets.bottom + 12),
            },
          ]}
        >
          <View style={[styles.handle, { backgroundColor: palette.borderStrong }]} />

          <View style={[styles.headerRow, { flexDirection: rowDirection }]}>
            <Text style={[styles.title, { color: palette.textPrimary, textAlign }]}>
              {t.nutrition.ocr.rawModalTitle}
            </Text>
            <Pressable
              onPress={onClose}
              hitSlop={8}
              style={[styles.closeBtn, { backgroundColor: palette.surface }]}
            >
              <X size={16} color={palette.textSecondary} />
            </Pressable>
          </View>

          {/* Diagnostics Row */}
          <View style={[styles.diagRow, { flexDirection: rowDirection }]}>
            <View
              style={[
                styles.diagPill,
                { backgroundColor: palette.surface, borderColor: palette.border },
              ]}
            >
              <Text style={[styles.diagText, { color: palette.textSecondary }]}>
                {t.nutrition.ocr.rawLinesLabel}: {rawLines.length}
              </Text>
            </View>
            <View
              style={[
                styles.diagPill,
                { backgroundColor: palette.surface, borderColor: palette.border },
              ]}
            >
              <Text style={[styles.diagText, { color: palette.textSecondary }]}>
                {t.nutrition.ocr.reconstructedRowsLabel}: {parsed.rows.length}
              </Text>
            </View>
            <View
              style={[
                styles.diagPill,
                { backgroundColor: palette.surface, borderColor: palette.border },
              ]}
            >
              <Text style={[styles.diagText, { color: palette.textPrimary }]}>
                {t.nutrition.ocr.matchedRowsLabel}: {parsed.matchedRowIndices.length}
              </Text>
            </View>
          </View>

          {/* Segmented Toggle */}
          <View
            style={[
              styles.toggleWrap,
              {
                flexDirection: rowDirection,
                backgroundColor: palette.surface,
                borderColor: palette.border,
              },
            ]}
          >
            <Pressable
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                setViewMode('rows');
              }}
              style={[
                styles.toggleBtn,
                {
                  flexDirection: rowDirection,
                  backgroundColor:
                    viewMode === 'rows' ? palette.primaryBg : 'transparent',
                },
              ]}
            >
              <Rows3
                size={14}
                color={
                  viewMode === 'rows' ? palette.primaryText : palette.textSecondary
                }
              />
              <Text
                style={[
                  styles.toggleText,
                  {
                    color:
                      viewMode === 'rows'
                        ? palette.primaryText
                        : palette.textSecondary,
                  },
                ]}
              >
                {t.nutrition.ocr.modeRows}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                setViewMode('raw');
              }}
              style={[
                styles.toggleBtn,
                {
                  flexDirection: rowDirection,
                  backgroundColor:
                    viewMode === 'raw' ? palette.primaryBg : 'transparent',
                },
              ]}
            >
              <FileText
                size={14}
                color={
                  viewMode === 'raw' ? palette.primaryText : palette.textSecondary
                }
              />
              <Text
                style={[
                  styles.toggleText,
                  {
                    color:
                      viewMode === 'raw' ? palette.primaryText : palette.textSecondary,
                  },
                ]}
              >
                {t.nutrition.ocr.modeRaw}
              </Text>
            </Pressable>
          </View>

          {/* Scrollable Viewer */}
          <ScrollView
            style={[
              styles.scrollBox,
              {
                backgroundColor: palette.canvas,
                borderColor: palette.border,
              },
            ]}
            contentContainerStyle={styles.scrollContent}
          >
            {viewMode === 'raw' ? (
              <Text
                selectable
                style={[
                  styles.rawMonoText,
                  { color: palette.textPrimary, textAlign },
                ]}
              >
                {ocrResult.rawText}
              </Text>
            ) : (
              parsed.rows.map((row) => {
                const isMatched = matchedSet.has(row.rowIndex);
                return (
                  <View
                    key={row.rowIndex}
                    style={[
                      styles.rowCard,
                      {
                        flexDirection: rowDirection,
                        backgroundColor: isMatched
                          ? isBwDark
                            ? palette.card
                            : palette.surface
                          : palette.card,
                        borderColor: isMatched
                          ? palette.textPrimary
                          : palette.border,
                        borderWidth: isMatched ? 1.5 : 1,
                      },
                    ]}
                  >
                    <Text style={[styles.rowIdx, { color: palette.textMuted }]}>
                      #{row.rowIndex + 1}
                    </Text>
                    <Text
                      selectable
                      style={[
                        styles.rowText,
                        {
                          color: isMatched
                            ? palette.textPrimary
                            : palette.textSecondary,
                          fontWeight: isMatched ? '700' : '500',
                          textAlign: row.hasArabic ? 'right' : 'left',
                        },
                      ]}
                    >
                      {row.text}
                    </Text>
                    {isMatched && (
                      <Check size={14} strokeWidth={2.5} color={palette.textPrimary} />
                    )}
                  </View>
                );
              })
            )}
          </ScrollView>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '82%',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    paddingHorizontal: 16,
    paddingTop: 10,
    gap: 10,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 99,
    alignSelf: 'center',
    marginBottom: 4,
  },
  headerRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    fontSize: 16,
    fontWeight: '800',
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  diagRow: {
    gap: 6,
    flexWrap: 'wrap',
  },
  diagPill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  diagText: {
    fontSize: 11,
    fontWeight: '700',
  },
  toggleWrap: {
    padding: 4,
    borderRadius: 12,
    borderWidth: 1,
    gap: 4,
  },
  toggleBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    borderRadius: 9,
  },
  toggleText: {
    fontSize: 12,
    fontWeight: '700',
  },
  scrollBox: {
    borderRadius: 14,
    borderWidth: 1,
    minHeight: 200,
    maxHeight: 380,
  },
  scrollContent: {
    padding: 12,
    gap: 7,
  },
  rawMonoText: {
    fontSize: 12.5,
    lineHeight: 19,
  },
  rowCard: {
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
  },
  rowIdx: {
    fontSize: 10.5,
    fontWeight: '700',
    minWidth: 22,
  },
  rowText: {
    flex: 1,
    fontSize: 12.5,
    lineHeight: 17,
  },
});
