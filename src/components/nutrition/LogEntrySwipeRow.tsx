import React from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { Trash2 } from 'lucide-react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useI18n } from '../../i18n/I18nContext';
import {
  formatNum,
  hasArabicText,
  normalizeMetricUnit,
} from '../../utils/nutritionUtils';
import { isMicronutrientsEmpty, type FoodLogEntry } from '../../types/models';

interface LogEntrySwipeRowProps {
  entry: FoodLogEntry;
  onPressEdit: (entry: FoodLogEntry) => void;
  onDelete: (entryId: number) => void;
}

const REVEAL_OFFSET = 74;
const AUTO_CONFIRM_OFFSET = 128;

export const LogEntrySwipeRow: React.FC<LogEntrySwipeRowProps> = ({
  entry,
  onPressEdit,
  onDelete,
}) => {
  const { palette } = useTheme();
  const { isRTL, rowDirection, t } = useI18n();

  const translateX = useSharedValue(0);
  const startX = useSharedValue(0);

  const metricUnit = normalizeMetricUnit(entry.servingUnit);
  const totalAmount = Math.max(0, entry.quantity * entry.servingSize);
  const amountLabel = formatNum(totalAmount, totalAmount % 1 === 0 ? 0 : 1);
  const qtyMultLabel = formatNum(entry.quantity, entry.quantity % 1 === 0 ? 0 : 2);
  const nameIsRtl = hasArabicText(entry.name) || isRTL;
  const hasMicros = !isMicronutrientsEmpty(entry.micronutrients);

  const resetRow = () => {
    translateX.value = withSpring(0, { damping: 20, stiffness: 260 });
  };

  const triggerConfirmDelete = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    Alert.alert(
      t.nutrition.log.deleteConfirmTitle,
      t.nutrition.log.deleteConfirmBody.replace('{name}', entry.name),
      [
        {
          text: t.utilities.cancel,
          style: 'cancel',
          onPress: resetRow,
        },
        {
          text: t.nutrition.editor.confirmDelete,
          style: 'destructive',
          onPress: () => {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
            onDelete(entry.id);
          },
        },
      ],
      { onDismiss: resetRow }
    );
  };

  // Swipe left in LTR (negative X), swipe right in RTL (positive X)
  const dirMultiplier = isRTL ? 1 : -1;

  const panGesture = Gesture.Pan()
    .activeOffsetX([-14, 14])
    .failOffsetY([-10, 10])
    .onStart(() => {
      startX.value = translateX.value;
    })
    .onUpdate((event) => {
      const next = startX.value + event.translationX;
      const directed = next * dirMultiplier;
      if (directed <= 0) {
        translateX.value = 0;
      } else {
        const clamped = Math.min(directed, AUTO_CONFIRM_OFFSET + 26);
        translateX.value = clamped * dirMultiplier;
      }
    })
    .onEnd(() => {
      const directed = translateX.value * dirMultiplier;
      if (directed >= AUTO_CONFIRM_OFFSET) {
        translateX.value = withSpring(REVEAL_OFFSET * dirMultiplier, {
          damping: 20,
          stiffness: 260,
        });
        runOnJS(triggerConfirmDelete)();
      } else if (directed >= REVEAL_OFFSET * 0.55) {
        translateX.value = withSpring(REVEAL_OFFSET * dirMultiplier, {
          damping: 20,
          stiffness: 260,
        });
      } else {
        translateX.value = withTiming(0, { duration: 180 });
      }
    });

  const animatedForeground = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  return (
    <View style={styles.container}>
      {/* Delete Action Revealed Behind */}
      <View
        style={[
          styles.deleteBackdrop,
          {
            backgroundColor: palette.isBw ? palette.elevated : palette.primarySoftBg,
            borderColor: palette.borderStrong,
            alignItems: isRTL ? 'flex-start' : 'flex-end',
          },
        ]}
      >
        <Pressable
          onPress={triggerConfirmDelete}
          style={({ pressed }) => [
            styles.deleteActionBtn,
            { opacity: pressed ? 0.7 : 1 },
          ]}
          accessibilityRole="button"
          accessibilityLabel={t.nutrition.editor.confirmDelete}
        >
          <Trash2 size={17} color={palette.isBw ? palette.textPrimary : palette.danger} />
          <Text
            style={[
              styles.deleteActionText,
              { color: palette.isBw ? palette.textPrimary : palette.danger },
            ]}
          >
            {t.nutrition.editor.confirmDelete}
          </Text>
        </Pressable>
      </View>

      {/* Foreground Row */}
      <GestureDetector gesture={panGesture}>
        <Animated.View style={animatedForeground}>
          <Pressable
            onPress={() => {
              if (Math.abs(translateX.value) > 10) {
                resetRow();
                return;
              }
              Haptics.selectionAsync().catch(() => {});
              onPressEdit(entry);
            }}
            style={({ pressed }) => [
              styles.row,
              {
                flexDirection: rowDirection,
                backgroundColor: palette.surface,
                borderColor: palette.border,
                opacity: pressed ? 0.84 : 1,
              },
            ]}
          >
            <View style={styles.leftCol}>
              <Text
                numberOfLines={1}
                style={[
                  styles.name,
                  {
                    color: palette.textPrimary,
                    textAlign: nameIsRtl ? 'right' : 'left',
                  },
                ]}
              >
                {entry.name}
              </Text>

              <View
                style={[
                  styles.metaRow,
                  { flexDirection: rowDirection, justifyContent: 'flex-start' },
                ]}
              >
                <View
                  style={[
                    styles.unitPill,
                    {
                      backgroundColor: palette.card,
                      borderColor: palette.border,
                    },
                  ]}
                >
                  <Text style={[styles.unitText, { color: palette.textSecondary }]}>
                    {amountLabel} {metricUnit}
                  </Text>
                </View>

                {Math.abs(entry.quantity - 1) > 0.01 && (
                  <Text style={[styles.metaMuted, { color: palette.textMuted }]}>
                    {qtyMultLabel}×
                  </Text>
                )}

                <Text style={[styles.macroMini, { color: palette.textMuted }]}>
                  P {Math.round(entry.proteinGrams)} · C {Math.round(entry.carbsGrams)} · F{' '}
                  {Math.round(entry.fatGrams)}
                </Text>

                {hasMicros && (
                  <View
                    style={[
                      styles.microTag,
                      {
                        borderColor: palette.borderStrong,
                        backgroundColor: palette.card,
                      },
                    ]}
                  >
                    <Text style={[styles.microTagText, { color: palette.textSecondary }]}>
                      μ
                    </Text>
                  </View>
                )}
              </View>
            </View>

            <View style={styles.rightCol}>
              <Text style={[styles.kcalValue, { color: palette.textPrimary }]}>
                {Math.round(entry.calories)}
              </Text>
              <Text style={[styles.kcalUnit, { color: palette.textMuted }]}>
                {t.nutrition.rings.kcal}
              </Text>
            </View>
          </Pressable>
        </Animated.View>
      </GestureDetector>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'relative',
    borderRadius: 12,
    overflow: 'hidden',
  },
  deleteBackdrop: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 12,
    borderWidth: 1,
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  deleteActionBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    minWidth: 46,
  },
  deleteActionText: {
    fontSize: 10,
    fontWeight: '800',
  },
  row: {
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  leftCol: {
    flex: 1,
    gap: 5,
  },
  name: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  metaRow: {
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  unitPill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
    borderWidth: 1,
  },
  unitText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  metaMuted: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  macroMini: {
    fontSize: 10.5,
    fontWeight: '600',
  },
  microTag: {
    width: 16,
    height: 16,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  microTagText: {
    fontSize: 9.5,
    fontWeight: '800',
  },
  rightCol: {
    alignItems: 'center',
    minWidth: 44,
  },
  kcalValue: {
    fontSize: 14.5,
    fontWeight: '800',
  },
  kcalUnit: {
    fontSize: 9.5,
    fontWeight: '600',
    marginTop: -1,
  },
});
