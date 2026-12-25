import React, { useEffect, useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, {
  FadeIn,
  FadeOut,
  SlideInDown,
  SlideOutDown,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { ArrowLeftRight, Copy, MoveRight, X } from 'lucide-react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useI18n } from '../../i18n/I18nContext';
import {
  computeDaySummary,
  formatNum,
  getEffectiveNutritionStartDate,
  getNutritionDayDateISO,
} from '../../utils/nutritionUtils';
import { formatShortDate } from '../../utils/dateUtils';
import type { NutritionFoodItem, NutritionPlan } from '../../types/models';

type ManageMode = 'swap' | 'move' | 'copy';

interface DaySwapModalProps {
  visible: boolean;
  plan: NutritionPlan;
  foodMap: Map<string, NutritionFoodItem>;
  onClose: () => void;
  onSwapDays: (dayA: number, dayB: number) => void;
  onMoveDay: (fromDay: number, toDay: number) => void;
  onCopyDay: (fromDay: number, toDay: number) => void;
}

export const DaySwapModal: React.FC<DaySwapModalProps> = ({
  visible,
  plan,
  foodMap,
  onClose,
  onSwapDays,
  onMoveDay,
  onCopyDay,
}) => {
  const { palette } = useTheme();
  const { rowDirection, textAlign, t } = useI18n();
  const insets = useSafeAreaInsets();

  const [mode, setMode] = useState<ManageMode>('swap');
  const [sourceDay, setSourceDay] = useState(plan.activeDayNumber);
  const [targetDay, setTargetDay] = useState(
    plan.activeDayNumber < plan.days.length ? plan.activeDayNumber + 1 : 1
  );

  useEffect(() => {
    if (visible) {
      setSourceDay(plan.activeDayNumber);
      const fallbackTarget =
        plan.activeDayNumber < plan.days.length
          ? plan.activeDayNumber + 1
          : Math.max(1, plan.activeDayNumber - 1);
      setTargetDay(fallbackTarget);
    }
  }, [visible, plan.activeDayNumber, plan.days.length]);

  const effectiveStartDate = getEffectiveNutritionStartDate(plan);
  const isSameDay = sourceDay === targetDay;

  const modeHint =
    mode === 'swap'
      ? t.nutrition.daySwap.swapHint
      : mode === 'move'
        ? t.nutrition.daySwap.moveHint
        : t.nutrition.daySwap.copyHint;

  const applyLabel =
    mode === 'swap'
      ? t.nutrition.daySwap.applySwap
      : mode === 'move'
        ? t.nutrition.daySwap.applyMove
        : t.nutrition.daySwap.applyCopy;

  const handleApply = () => {
    if (isSameDay) return;

    if (mode === 'copy') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
      const body = t.nutrition.daySwap.copyConfirmBody
        .replace('{from}', String(sourceDay))
        .replace('{to}', String(targetDay));
      Alert.alert(t.nutrition.daySwap.copyConfirmTitle, body, [
        { text: t.utilities.cancel, style: 'cancel' },
        {
          text: t.nutrition.daySwap.confirmOverwrite,
          style: 'destructive',
          onPress: () => {
            onCopyDay(sourceDay, targetDay);
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
            onClose();
          },
        },
      ]);
      return;
    }

    if (mode === 'swap') {
      onSwapDays(sourceDay, targetDay);
    } else {
      onMoveDay(sourceDay, targetDay);
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    onClose();
  };

  const renderDayPickerRow = (selected: number, onSelect: (dayNum: number) => void) => (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.dayGridScroll}
    >
      {plan.days.map((d) => {
        const active = d.dayNumber === selected;
        const iso = getNutritionDayDateISO(effectiveStartDate, d.dayNumber);
        const kcal = Math.round(computeDaySummary(d, foodMap).calories);
        return (
          <Pressable
            key={d.dayNumber}
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              onSelect(d.dayNumber);
            }}
            style={[
              styles.pickChip,
              {
                backgroundColor: active ? palette.primaryBg : palette.surface,
                borderColor: active ? palette.primaryBg : palette.border,
              },
            ]}
          >
            <Text
              style={[
                styles.pickDayNum,
                { color: active ? palette.primaryText : palette.textPrimary },
              ]}
            >
              {t.nutrition.calendar.dayPrefix} {d.dayNumber}
            </Text>
            <Text
              style={[
                styles.pickMeta,
                { color: active ? palette.primaryText : palette.textMuted },
              ]}
            >
              {formatShortDate(iso)}
            </Text>
            <Text
              style={[
                styles.pickKcal,
                { color: active ? palette.primaryText : palette.textSecondary },
              ]}
            >
              {formatNum(kcal)}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <Animated.View
        entering={FadeIn.duration(150)}
        exiting={FadeOut.duration(130)}
        style={[styles.backdrop, { backgroundColor: palette.overlay }]}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />

        <Animated.View
          entering={SlideInDown.springify().damping(28).stiffness(340)}
          exiting={SlideOutDown.duration(170)}
          style={[
            styles.sheet,
            {
              backgroundColor: palette.card,
              borderColor: palette.borderStrong,
              paddingBottom: Math.max(insets.bottom, 16) + 12,
            },
          ]}
        >
          <View style={[styles.handle, { backgroundColor: palette.borderStrong }]} />

          <View style={[styles.header, { flexDirection: rowDirection }]}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.title, { color: palette.textPrimary, textAlign }]}>
                {t.nutrition.daySwap.title}
              </Text>
              <Text style={[styles.subtitle, { color: palette.textSecondary, textAlign }]}>
                {t.nutrition.daySwap.subtitle}
              </Text>
            </View>
            <Pressable
              onPress={onClose}
              style={[
                styles.closeBtn,
                { backgroundColor: palette.surface, borderColor: palette.border },
              ]}
            >
              <X size={18} color={palette.textPrimary} />
            </Pressable>
          </View>

          {/* Mode Tabs: Swap / Move / Copy */}
          <View style={[styles.modeRow, { flexDirection: rowDirection }]}>
            {(
              [
                { id: 'swap', label: t.nutrition.daySwap.modeSwap, Icon: ArrowLeftRight },
                { id: 'move', label: t.nutrition.daySwap.modeMove, Icon: MoveRight },
                { id: 'copy', label: t.nutrition.daySwap.modeCopy, Icon: Copy },
              ] as const
            ).map(({ id, label, Icon }) => {
              const active = mode === id;
              return (
                <Pressable
                  key={id}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    setMode(id);
                  }}
                  style={[
                    styles.modeBtn,
                    {
                      flexDirection: rowDirection,
                      backgroundColor: active ? palette.primaryBg : palette.surface,
                      borderColor: active ? palette.primaryBg : palette.border,
                    },
                  ]}
                >
                  <Icon
                    size={14}
                    color={active ? palette.primaryText : palette.textSecondary}
                  />
                  <Text
                    style={[
                      styles.modeText,
                      { color: active ? palette.primaryText : palette.textPrimary },
                    ]}
                  >
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={[styles.hintText, { color: palette.textSecondary, textAlign }]}>
            {modeHint}
          </Text>

          {/* Source Day Picker */}
          <View style={styles.pickerBlock}>
            <Text style={[styles.pickerLabel, { color: palette.textPrimary, textAlign }]}>
              {t.nutrition.daySwap.sourceLabel}: {t.nutrition.calendar.dayPrefix} {sourceDay}
            </Text>
            {renderDayPickerRow(sourceDay, setSourceDay)}
          </View>

          {/* Target Day Picker */}
          <View style={styles.pickerBlock}>
            <Text style={[styles.pickerLabel, { color: palette.textPrimary, textAlign }]}>
              {t.nutrition.daySwap.targetLabel}: {t.nutrition.calendar.dayPrefix} {targetDay}
            </Text>
            {renderDayPickerRow(targetDay, setTargetDay)}
          </View>

          {isSameDay && (
            <Text style={[styles.sameDayWarn, { color: palette.warning, textAlign }]}>
              {t.nutrition.daySwap.sameDayHint}
            </Text>
          )}

          <Pressable
            disabled={isSameDay}
            onPress={handleApply}
            style={({ pressed }) => [
              styles.applyBtn,
              {
                backgroundColor: palette.primaryBg,
                opacity: isSameDay ? 0.42 : pressed ? 0.84 : 1,
              },
            ]}
          >
            <Text style={[styles.applyText, { color: palette.primaryText }]}>
              {applyLabel} ({sourceDay} → {targetDay})
            </Text>
          </Pressable>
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
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: 1,
    borderBottomWidth: 0,
    paddingHorizontal: 18,
    paddingTop: 10,
    gap: 14,
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 999,
  },
  header: {
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: 12,
    marginTop: 2,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeRow: {
    gap: 8,
  },
  modeBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 13,
    borderWidth: 1,
  },
  modeText: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  hintText: {
    fontSize: 12,
    lineHeight: 17,
  },
  pickerBlock: {
    gap: 8,
  },
  pickerLabel: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  dayGridScroll: {
    gap: 8,
    paddingVertical: 2,
  },
  pickChip: {
    width: 74,
    paddingVertical: 8,
    paddingHorizontal: 7,
    borderRadius: 13,
    borderWidth: 1,
    alignItems: 'center',
    gap: 2,
  },
  pickDayNum: {
    fontSize: 11.5,
    fontWeight: '800',
  },
  pickMeta: {
    fontSize: 9.5,
    fontWeight: '600',
  },
  pickKcal: {
    fontSize: 10,
    fontWeight: '700',
  },
  sameDayWarn: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  applyBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 13,
    borderRadius: 14,
  },
  applyText: {
    fontSize: 13.5,
    fontWeight: '800',
  },
});
