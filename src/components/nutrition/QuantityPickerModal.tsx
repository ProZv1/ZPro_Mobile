import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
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
import { Trash2, X } from 'lucide-react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useI18n } from '../../i18n/I18nContext';
import {
  formatNum,
  hasArabicText,
  normalizeMetricUnit,
} from '../../utils/nutritionUtils';
import {
  isMicronutrientsEmpty,
  MEAL_TYPE_META,
  MEAL_TYPE_ORDER,
  scaleMicronutrients,
  type FoodLogEntry,
  type MealType,
  type TrackedFoodItem,
} from '../../types/models';

export type QuantityPickerMode =
  | { kind: 'add'; food: TrackedFoodItem; mealType: MealType; logDateISO: string }
  | { kind: 'edit'; entry: FoodLogEntry }
  | null;

interface QuantityPickerModalProps {
  mode: QuantityPickerMode;
  onClose: () => void;
  onAddLog: (params: {
    food: TrackedFoodItem;
    quantity: number;
    mealType: MealType;
    logDateISO: string;
  }) => Promise<unknown>;
  onUpdateLogQuantity: (entryId: number, newQuantity: number) => Promise<unknown>;
  onDeleteLog: (entryId: number) => Promise<unknown>;
}

const AMOUNT_DELTAS = [-50, -25, -10, 10, 25, 50];
const MULT_PRESETS = [0.5, 1, 1.5, 2];

function fmtClean(val: number): string {
  if (!Number.isFinite(val)) return '0';
  return val % 1 === 0 ? String(Math.round(val)) : String(Math.round(val * 10) / 10);
}

export const QuantityPickerModal: React.FC<QuantityPickerModalProps> = ({
  mode,
  onClose,
  onAddLog,
  onUpdateLogQuantity,
  onDeleteLog,
}) => {
  const { palette } = useTheme();
  const { isRTL, rowDirection, textAlign, t } = useI18n();
  const insets = useSafeAreaInsets();

  const [amountText, setAmountText] = useState('100');
  const [selectedMeal, setSelectedMeal] = useState<MealType>('breakfast');
  const [errorText, setErrorText] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!mode) return;
    setErrorText(null);
    setSaving(false);
    if (mode.kind === 'edit') {
      const safeServing = mode.entry.servingSize > 0 ? mode.entry.servingSize : 100;
      setAmountText(fmtClean(mode.entry.quantity * safeServing));
      setSelectedMeal(mode.entry.mealType);
    } else {
      const safeServing = mode.food.servingSize > 0 ? mode.food.servingSize : 100;
      setAmountText(fmtClean(safeServing));
      setSelectedMeal(mode.mealType);
    }
  }, [mode]);

  const meta = useMemo(() => {
    if (!mode) return null;
    if (mode.kind === 'edit') {
      const e = mode.entry;
      const baseQty = e.quantity > 0 ? e.quantity : 1;
      const servingSize = e.servingSize > 0 ? e.servingSize : 100;
      return {
        name: e.name,
        servingSize,
        unit: normalizeMetricUnit(e.servingUnit),
        perServingCalories: e.calories / baseQty,
        perServingProtein: e.proteinGrams / baseQty,
        perServingCarbs: e.carbsGrams / baseQty,
        perServingFat: e.fatGrams / baseQty,
        perServingMicros: scaleMicronutrients(e.micronutrients, 1 / baseQty),
      };
    }
    const f = mode.food;
    const servingSize = f.servingSize > 0 ? f.servingSize : 100;
    return {
      name: f.name,
      servingSize,
      unit: normalizeMetricUnit(f.servingUnit),
      perServingCalories: f.calories,
      perServingProtein: f.proteinGrams,
      perServingCarbs: f.carbsGrams,
      perServingFat: f.fatGrams,
      perServingMicros: f.micronutrients ?? null,
    };
  }, [mode]);

  const parsedAmount = useMemo(() => {
    const cleaned = Number(amountText.replace(/[^0-9.]/g, ''));
    return Number.isFinite(cleaned) ? cleaned : 0;
  }, [amountText]);

  const multiplier = useMemo(() => {
    if (!meta || meta.servingSize <= 0) return 0;
    return Math.max(0, parsedAmount / meta.servingSize);
  }, [parsedAmount, meta]);

  const previewMicros = useMemo(() => {
    if (!meta?.perServingMicros || isMicronutrientsEmpty(meta.perServingMicros)) {
      return null;
    }
    return scaleMicronutrients(meta.perServingMicros, multiplier);
  }, [meta, multiplier]);

  if (!mode || !meta) return null;

  const isEditing = mode.kind === 'edit';
  const nameIsRtl = hasArabicText(meta.name) || isRTL;

  const nudgeAmount = (delta: number) => {
    Haptics.selectionAsync().catch(() => {});
    const next = Math.max(1, Math.round((parsedAmount + delta) * 10) / 10);
    setAmountText(fmtClean(next));
    setErrorText(null);
  };

  const applyMultiplier = (mult: number) => {
    Haptics.selectionAsync().catch(() => {});
    const next = Math.round(meta.servingSize * mult * 10) / 10;
    setAmountText(fmtClean(next));
    setErrorText(null);
  };

  const handleSave = async () => {
    if (parsedAmount <= 0 || multiplier <= 0) {
      setErrorText(t.nutrition.quantityPicker.invalidAmount);
      return;
    }
    setSaving(true);
    try {
      if (isEditing) {
        await onUpdateLogQuantity(mode.entry.id, multiplier);
      } else {
        await onAddLog({
          food: mode.food,
          quantity: multiplier,
          mealType: selectedMeal,
          logDateISO: mode.logDateISO,
        });
      }
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      onClose();
    } catch {
      setErrorText(t.nutrition.quantityPicker.saveError);
      setSaving(false);
    }
  };

  const handleDelete = () => {
    if (!isEditing) return;
    Alert.alert(
      t.nutrition.log.deleteConfirmTitle,
      t.nutrition.log.deleteConfirmBody.replace('{name}', mode.entry.name),
      [
        { text: t.utilities.cancel, style: 'cancel' },
        {
          text: t.nutrition.editor.confirmDelete,
          style: 'destructive',
          onPress: async () => {
            await onDeleteLog(mode.entry.id);
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
            onClose();
          },
        },
      ]
    );
  };

  return (
    <Modal visible transparent animationType="none" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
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

            {/* Header */}
            <View style={[styles.headerRow, { flexDirection: rowDirection }]}>
              <View style={styles.headerTextWrap}>
                <Text style={[styles.kicker, { color: palette.textMuted, textAlign }]}>
                  {isEditing
                    ? t.nutrition.quantityPicker.editTitle
                    : t.nutrition.quantityPicker.addTitle}
                </Text>
                <Text
                  numberOfLines={2}
                  style={[
                    styles.title,
                    {
                      color: palette.textPrimary,
                      textAlign: nameIsRtl ? 'right' : 'left',
                    },
                  ]}
                >
                  {meta.name}
                </Text>
              </View>

              <Pressable
                onPress={onClose}
                hitSlop={8}
                style={[styles.closeBtn, { backgroundColor: palette.surface }]}
              >
                <X size={16} color={palette.textSecondary} />
              </Pressable>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.body}
            >
              {/* Meal slot picker (when adding) */}
              {!isEditing && (
                <View style={styles.section}>
                  <Text style={[styles.label, { color: palette.textSecondary, textAlign }]}>
                    {t.nutrition.editor.mealSlot}
                  </Text>
                  <View style={[styles.chipsRow, { flexDirection: rowDirection }]}>
                    {MEAL_TYPE_ORDER.map((mt) => {
                      const active = selectedMeal === mt;
                      const accent = palette.accents[MEAL_TYPE_META[mt].accentKey];
                      return (
                        <Pressable
                          key={mt}
                          onPress={() => {
                            Haptics.selectionAsync().catch(() => {});
                            setSelectedMeal(mt);
                          }}
                          style={[
                            styles.mealChip,
                            {
                              backgroundColor: active ? accent.softBg : palette.surface,
                              borderColor: active ? accent.solid : palette.border,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.mealChipText,
                              {
                                color: active ? palette.textPrimary : palette.textSecondary,
                                fontWeight: active ? '800' : '600',
                              },
                            ]}
                          >
                            {isRTL ? MEAL_TYPE_META[mt].labelAr : MEAL_TYPE_META[mt].label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              )}

              {/* Direct metric amount input */}
              <View style={styles.section}>
                <View style={[styles.amountHeader, { flexDirection: rowDirection }]}>
                  <Text style={[styles.label, { color: palette.textSecondary }]}>
                    {t.nutrition.quantityPicker.amountLabel} ({meta.unit})
                  </Text>
                  <Text style={[styles.servingHint, { color: palette.textMuted }]}>
                    1× = {fmtClean(meta.servingSize)} {meta.unit} (
                    {formatNum(multiplier, multiplier % 1 === 0 ? 0 : 2)}×)
                  </Text>
                </View>

                <View
                  style={[
                    styles.amountInputWrap,
                    {
                      flexDirection: rowDirection,
                      backgroundColor: palette.surface,
                      borderColor: errorText ? palette.danger : palette.borderStrong,
                    },
                  ]}
                >
                  <TextInput
                    value={amountText}
                    onChangeText={(v) => {
                      setAmountText(v);
                      setErrorText(null);
                    }}
                    keyboardType="decimal-pad"
                    selectTextOnFocus
                    style={[styles.amountInput, { color: palette.textPrimary }]}
                    placeholder={fmtClean(meta.servingSize)}
                    placeholderTextColor={palette.textMuted}
                  />
                  <View
                    style={[
                      styles.unitBadge,
                      {
                        backgroundColor: palette.card,
                        borderColor: palette.borderStrong,
                      },
                    ]}
                  >
                    <Text style={[styles.unitBadgeText, { color: palette.textPrimary }]}>
                      {meta.unit}
                    </Text>
                  </View>
                </View>

                {/* Multiplier quick chips */}
                <View style={[styles.chipsRow, { flexDirection: rowDirection }]}>
                  {MULT_PRESETS.map((m) => (
                    <Pressable
                      key={m}
                      onPress={() => applyMultiplier(m)}
                      style={({ pressed }) => [
                        styles.multChip,
                        {
                          backgroundColor:
                            Math.abs(multiplier - m) < 0.02
                              ? palette.primarySoftBg
                              : palette.surface,
                          borderColor:
                            Math.abs(multiplier - m) < 0.02
                              ? palette.primaryBorder
                              : palette.border,
                          opacity: pressed ? 0.78 : 1,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.multChipText,
                          {
                            color:
                              Math.abs(multiplier - m) < 0.02
                                ? palette.textPrimary
                                : palette.textSecondary,
                          },
                        ]}
                      >
                        {m}×
                      </Text>
                    </Pressable>
                  ))}
                </View>

                {/* Delta step chips */}
                <View style={[styles.chipsRow, { flexDirection: rowDirection }]}>
                  {AMOUNT_DELTAS.map((d) => (
                    <Pressable
                      key={d}
                      onPress={() => nudgeAmount(d)}
                      style={({ pressed }) => [
                        styles.deltaChip,
                        {
                          backgroundColor: palette.surface,
                          borderColor: palette.border,
                          opacity: pressed ? 0.72 : 1,
                        },
                      ]}
                    >
                      <Text style={[styles.deltaChipText, { color: palette.textSecondary }]}>
                        {d > 0 ? `+${d}` : d}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>

              {/* Live macro preview */}
              <View
                style={[
                  styles.previewCard,
                  {
                    backgroundColor: palette.surface,
                    borderColor: palette.border,
                  },
                ]}
              >
                <Text style={[styles.previewTitle, { color: palette.textSecondary, textAlign }]}>
                  {t.nutrition.editor.livePreview}
                </Text>
                <View style={[styles.previewGrid, { flexDirection: rowDirection }]}>
                  <View style={styles.previewCell}>
                    <Text style={[styles.previewNum, { color: palette.caloriesRing }]}>
                      {Math.round(meta.perServingCalories * multiplier)}
                    </Text>
                    <Text style={[styles.previewLbl, { color: palette.textMuted }]}>
                      {t.nutrition.rings.kcal}
                    </Text>
                  </View>
                  <View style={styles.previewCell}>
                    <Text style={[styles.previewNum, { color: palette.proteinRing }]}>
                      {formatNum(meta.perServingProtein * multiplier, 1)} جم
                    </Text>
                    <Text style={[styles.previewLbl, { color: palette.textMuted }]}>
                      {t.nutrition.rings.protein}
                    </Text>
                  </View>
                  <View style={styles.previewCell}>
                    <Text style={[styles.previewNum, { color: palette.carbsRing }]}>
                      {formatNum(meta.perServingCarbs * multiplier, 1)} جم
                    </Text>
                    <Text style={[styles.previewLbl, { color: palette.textMuted }]}>
                      {t.nutrition.rings.carbs}
                    </Text>
                  </View>
                  <View style={styles.previewCell}>
                    <Text style={[styles.previewNum, { color: palette.fatRing }]}>
                      {formatNum(meta.perServingFat * multiplier, 1)} جم
                    </Text>
                    <Text style={[styles.previewLbl, { color: palette.textMuted }]}>
                      {t.nutrition.rings.fat}
                    </Text>
                  </View>
                </View>

                {previewMicros && (
                  <View style={[styles.microPreviewRow, { borderTopColor: palette.border }]}>
                    {previewMicros.fiberGrams != null && (
                      <Text style={[styles.microChip, { color: palette.textSecondary }]}>
                        {t.nutrition.foodForm.fiber}: {formatNum(previewMicros.fiberGrams, 1)} جم
                      </Text>
                    )}
                    {previewMicros.sugarGrams != null && (
                      <Text style={[styles.microChip, { color: palette.textSecondary }]}>
                        {t.nutrition.foodForm.sugar}: {formatNum(previewMicros.sugarGrams, 1)} جم
                      </Text>
                    )}
                    {previewMicros.sodiumMg != null && (
                      <Text style={[styles.microChip, { color: palette.textSecondary }]}>
                        {t.nutrition.foodForm.sodium}: {Math.round(previewMicros.sodiumMg)} mg
                      </Text>
                    )}
                    {previewMicros.potassiumMg != null && (
                      <Text style={[styles.microChip, { color: palette.textSecondary }]}>
                        {t.nutrition.foodForm.potassium}: {Math.round(previewMicros.potassiumMg)} mg
                      </Text>
                    )}
                    {previewMicros.calciumMg != null && (
                      <Text style={[styles.microChip, { color: palette.textSecondary }]}>
                        {t.nutrition.foodForm.calcium}: {Math.round(previewMicros.calciumMg)} mg
                      </Text>
                    )}
                    {previewMicros.ironMg != null && (
                      <Text style={[styles.microChip, { color: palette.textSecondary }]}>
                        {t.nutrition.foodForm.iron}: {formatNum(previewMicros.ironMg, 1)} mg
                      </Text>
                    )}
                  </View>
                )}
              </View>

              {errorText && (
                <Text style={[styles.errorText, { color: palette.danger, textAlign }]}>
                  {errorText}
                </Text>
              )}

              {/* Footer buttons */}
              <View style={[styles.footerRow, { flexDirection: rowDirection }]}>
                {isEditing && (
                  <Pressable
                    onPress={handleDelete}
                    style={({ pressed }) => [
                      styles.deleteBtn,
                      {
                        flexDirection: rowDirection,
                        backgroundColor: palette.surface,
                        borderColor: palette.borderStrong,
                        opacity: pressed ? 0.78 : 1,
                      },
                    ]}
                  >
                    <Trash2
                      size={15}
                      color={palette.isBw ? palette.textPrimary : palette.danger}
                    />
                    <Text
                      style={[
                        styles.deleteBtnText,
                        { color: palette.isBw ? palette.textPrimary : palette.danger },
                      ]}
                    >
                      {t.nutrition.editor.confirmDelete}
                    </Text>
                  </Pressable>
                )}

                <Pressable
                  onPress={handleSave}
                  disabled={saving}
                  style={({ pressed }) => [
                    styles.saveBtn,
                    {
                      backgroundColor: palette.primaryBg,
                      opacity: pressed || saving ? 0.8 : 1,
                    },
                  ]}
                >
                  <Text style={[styles.saveBtnText, { color: palette.primaryText }]}>
                    {isEditing
                      ? t.nutrition.editor.saveChanges
                      : t.nutrition.quantityPicker.logBtn}
                  </Text>
                </Pressable>
              </View>
            </ScrollView>
          </Animated.View>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    paddingHorizontal: 16,
    paddingTop: 10,
    maxHeight: '88%',
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 999,
    alignSelf: 'center',
    marginBottom: 12,
  },
  headerRow: {
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 10,
  },
  headerTextWrap: { flex: 1, gap: 2 },
  kicker: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  title: {
    fontSize: 16.5,
    fontWeight: '800',
    lineHeight: 22,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    gap: 12,
    paddingBottom: 4,
  },
  section: { gap: 7 },
  label: { fontSize: 12, fontWeight: '700' },
  amountHeader: {
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  servingHint: {
    fontSize: 11,
    fontWeight: '600',
  },
  amountInputWrap: {
    borderWidth: 1,
    borderRadius: 14,
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    gap: 8,
  },
  amountInput: {
    flex: 1,
    fontSize: 22,
    fontWeight: '800',
    paddingVertical: 4,
  },
  unitBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
  },
  unitBadgeText: {
    fontSize: 13.5,
    fontWeight: '800',
  },
  chipsRow: {
    gap: 6,
    flexWrap: 'wrap',
  },
  mealChip: {
    flex: 1,
    minWidth: 72,
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
  },
  mealChipText: {
    fontSize: 11.5,
  },
  multChip: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
  },
  multChipText: {
    fontSize: 12,
    fontWeight: '800',
  },
  deltaChip: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
  },
  deltaChipText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  previewCard: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    gap: 8,
  },
  previewTitle: {
    fontSize: 11,
    fontWeight: '700',
  },
  previewGrid: {
    justifyContent: 'space-between',
    gap: 6,
  },
  previewCell: {
    flex: 1,
    alignItems: 'center',
  },
  previewNum: {
    fontSize: 13.5,
    fontWeight: '800',
  },
  previewLbl: {
    fontSize: 10,
    fontWeight: '600',
    marginTop: 2,
  },
  microPreviewRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    borderTopWidth: 1,
    paddingTop: 8,
  },
  microChip: {
    fontSize: 10.5,
    fontWeight: '600',
  },
  errorText: {
    fontSize: 12,
    fontWeight: '700',
  },
  footerRow: {
    gap: 10,
    marginTop: 2,
  },
  deleteBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  deleteBtnText: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  saveBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 13,
    borderRadius: 14,
  },
  saveBtnText: {
    fontSize: 14,
    fontWeight: '800',
  },
});
