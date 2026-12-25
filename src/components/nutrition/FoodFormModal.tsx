import React, { useEffect, useState } from 'react';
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
import {
  ChevronDown,
  ChevronUp,
  ScanBarcode,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useI18n } from '../../i18n/I18nContext';
import {
  hasArabicText,
  normalizeMetricUnit,
  type MetricNutritionUnit,
} from '../../utils/nutritionUtils';
import {
  isMicronutrientsEmpty,
  type MealType,
  type Micronutrients,
  type TrackedFoodInput,
  type TrackedFoodItem,
} from '../../types/models';

export type FoodFormMode =
  | {
      kind: 'create';
      mealType?: MealType;
      barcode?: string | null;
      initialName?: string;
      initialBrand?: string;
      initialServingSize?: number | null;
      initialServingUnit?: string | null;
      initialServingDescription?: string;
      initialCalories?: number | null;
      initialProteinGrams?: number | null;
      initialCarbsGrams?: number | null;
      initialFatGrams?: number | null;
      initialMicronutrients?: Micronutrients | null;
    }
  | {
      kind: 'edit';
      food: TrackedFoodItem;
    }
  | null;

interface FoodFormModalProps {
  mode: FoodFormMode;
  onClose: () => void;
  onSave: (input: TrackedFoodInput) => Promise<TrackedFoodItem>;
  onDelete: (id: number) => Promise<void>;
  onSavedAndContinue?: (food: TrackedFoodItem, mealType?: MealType) => void;
}

function fmtOpt(val?: number | null): string {
  if (val == null || !Number.isFinite(val)) return '';
  return val % 1 === 0 ? String(Math.round(val)) : String(Math.round(val * 100) / 100);
}

function parseReq(raw: string): number {
  const n = Number(raw.replace(/[^0-9.]/g, ''));
  return Number.isFinite(n) ? Math.max(0, n) : 0;
}

function parseOpt(raw: string): number | null {
  const cleaned = raw.trim();
  if (!cleaned) return null;
  const n = Number(cleaned.replace(/[^0-9.]/g, ''));
  return Number.isFinite(n) && n >= 0 ? n : null;
}

export const FoodFormModal: React.FC<FoodFormModalProps> = ({
  mode,
  onClose,
  onSave,
  onDelete,
  onSavedAndContinue,
}) => {
  const { palette } = useTheme();
  const { isRTL, rowDirection, textAlign, t } = useI18n();
  const insets = useSafeAreaInsets();

  const [name, setName] = useState('');
  const [brand, setBrand] = useState('');
  const [barcode, setBarcode] = useState('');
  const [servingSize, setServingSize] = useState('100');
  const [servingUnit, setServingUnit] = useState<MetricNutritionUnit>('جم');
  const [servingDesc, setServingDesc] = useState('');
  const [calories, setCalories] = useState('');
  const [protein, setProtein] = useState('');
  const [carbs, setCarbs] = useState('');
  const [fat, setFat] = useState('');

  const [microsExpanded, setMicrosExpanded] = useState(false);
  const [fiber, setFiber] = useState('');
  const [sugar, setSugar] = useState('');
  const [sodium, setSodium] = useState('');
  const [potassium, setPotassium] = useState('');
  const [vitaminA, setVitaminA] = useState('');
  const [vitaminC, setVitaminC] = useState('');
  const [calcium, setCalcium] = useState('');
  const [iron, setIron] = useState('');

  const [errorText, setErrorText] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!mode) return;
    setErrorText(null);
    setSaving(false);

    if (mode.kind === 'edit') {
      const f = mode.food;
      setName(f.name);
      setBrand(f.brand ?? '');
      setBarcode(f.barcode ?? '');
      setServingSize(fmtOpt(f.servingSize) || '100');
      setServingUnit(normalizeMetricUnit(f.servingUnit));
      setServingDesc(f.servingDescription ?? '');
      setCalories(fmtOpt(f.calories));
      setProtein(fmtOpt(f.proteinGrams));
      setCarbs(fmtOpt(f.carbsGrams));
      setFat(fmtOpt(f.fatGrams));

      const m = f.micronutrients;
      const hasAny = !isMicronutrientsEmpty(m);
      setMicrosExpanded(hasAny);
      setFiber(fmtOpt(m?.fiberGrams));
      setSugar(fmtOpt(m?.sugarGrams));
      setSodium(fmtOpt(m?.sodiumMg));
      setPotassium(fmtOpt(m?.potassiumMg));
      setVitaminA(fmtOpt(m?.vitaminAMcg));
      setVitaminC(fmtOpt(m?.vitaminCMg));
      setCalcium(fmtOpt(m?.calciumMg));
      setIron(fmtOpt(m?.ironMg));
    } else {
      const m = mode.initialMicronutrients ?? null;
      const hasAnyMicro = !isMicronutrientsEmpty(m);
      setName(mode.initialName ?? '');
      setBrand(mode.initialBrand ?? '');
      setBarcode(mode.barcode ?? '');
      setServingSize(fmtOpt(mode.initialServingSize) || '100');
      setServingUnit(normalizeMetricUnit(mode.initialServingUnit ?? 'جم'));
      setServingDesc(mode.initialServingDescription ?? '');
      setCalories(fmtOpt(mode.initialCalories));
      setProtein(fmtOpt(mode.initialProteinGrams));
      setCarbs(fmtOpt(mode.initialCarbsGrams));
      setFat(fmtOpt(mode.initialFatGrams));
      setMicrosExpanded(hasAnyMicro);
      setFiber(fmtOpt(m?.fiberGrams));
      setSugar(fmtOpt(m?.sugarGrams));
      setSodium(fmtOpt(m?.sodiumMg));
      setPotassium(fmtOpt(m?.potassiumMg));
      setVitaminA(fmtOpt(m?.vitaminAMcg));
      setVitaminC(fmtOpt(m?.vitaminCMg));
      setCalcium(fmtOpt(m?.calciumMg));
      setIron(fmtOpt(m?.ironMg));
    }
  }, [mode]);

  if (!mode) return null;

  const isEditing = mode.kind === 'edit';
  const createMealType = mode.kind === 'create' ? mode.mealType : undefined;

  const handleAutoCalcKcal = () => {
    Haptics.selectionAsync().catch(() => {});
    const p = parseReq(protein);
    const c = parseReq(carbs);
    const f = parseReq(fat);
    const est = Math.round(p * 4 + c * 4 + f * 9);
    setCalories(String(est));
    setErrorText(null);
  };

  const handleSave = async () => {
    const cleanName = name.trim();
    if (!cleanName) {
      setErrorText(t.nutrition.foodForm.nameRequired);
      return;
    }
    const cleanServingSize = parseReq(servingSize);
    if (cleanServingSize <= 0) {
      setErrorText(t.nutrition.foodForm.servingRequired);
      return;
    }

    const micros: Micronutrients = {
      fiberGrams: parseOpt(fiber),
      sugarGrams: parseOpt(sugar),
      sodiumMg: parseOpt(sodium),
      potassiumMg: parseOpt(potassium),
      vitaminAMcg: parseOpt(vitaminA),
      vitaminCMg: parseOpt(vitaminC),
      calciumMg: parseOpt(calcium),
      ironMg: parseOpt(iron),
    };

    const input: TrackedFoodInput = {
      ...(isEditing ? { id: mode.food.id, createdAt: mode.food.createdAt } : {}),
      name: cleanName,
      brand: brand.trim() || null,
      barcode: barcode.trim() || null,
      servingSize: cleanServingSize,
      servingUnit,
      servingDescription: servingDesc.trim() || `${cleanServingSize} ${servingUnit}`,
      calories: parseReq(calories),
      proteinGrams: parseReq(protein),
      carbsGrams: parseReq(carbs),
      fatGrams: parseReq(fat),
      micronutrients: isMicronutrientsEmpty(micros) ? null : micros,
      isUserCreated: isEditing ? mode.food.isUserCreated : true,
    };

    setSaving(true);
    try {
      const saved = await onSave(input);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      onClose();
      if (onSavedAndContinue) {
        onSavedAndContinue(saved, createMealType);
      }
    } catch {
      setErrorText(t.nutrition.foodForm.saveError);
      setSaving(false);
    }
  };

  const handleDelete = () => {
    if (!isEditing) return;
    Alert.alert(
      t.nutrition.foodForm.deleteConfirmTitle,
      t.nutrition.foodForm.deleteConfirmBody.replace('{name}', mode.food.name),
      [
        { text: t.utilities.cancel, style: 'cancel' },
        {
          text: t.nutrition.foodForm.deleteBtn,
          style: 'destructive',
          onPress: async () => {
            await onDelete(mode.food.id);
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
              <Text style={[styles.title, { color: palette.textPrimary, textAlign }]}>
                {isEditing
                  ? t.nutrition.foodForm.editTitle
                  : t.nutrition.foodForm.createTitle}
              </Text>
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
              {/* Name */}
              <View style={styles.field}>
                <Text style={[styles.label, { color: palette.textSecondary, textAlign }]}>
                  {t.nutrition.foodForm.nameLabel} *
                </Text>
                <TextInput
                  value={name}
                  onChangeText={(v) => {
                    setName(v);
                    setErrorText(null);
                  }}
                  placeholder={t.nutrition.foodForm.namePlaceholder}
                  placeholderTextColor={palette.textMuted}
                  style={[
                    styles.input,
                    {
                      backgroundColor: palette.surface,
                      borderColor: palette.borderStrong,
                      color: palette.textPrimary,
                      textAlign: hasArabicText(name) || isRTL ? 'right' : 'left',
                    },
                  ]}
                />
              </View>

              {/* Brand + Barcode */}
              <View style={[styles.row2, { flexDirection: rowDirection }]}>
                <View style={styles.col}>
                  <Text style={[styles.label, { color: palette.textSecondary, textAlign }]}>
                    {t.nutrition.foodForm.brandLabel}
                  </Text>
                  <TextInput
                    value={brand}
                    onChangeText={setBrand}
                    placeholder={t.nutrition.foodForm.brandPlaceholder}
                    placeholderTextColor={palette.textMuted}
                    style={[
                      styles.input,
                      {
                        backgroundColor: palette.surface,
                        borderColor: palette.border,
                        color: palette.textPrimary,
                        textAlign: hasArabicText(brand) || isRTL ? 'right' : 'left',
                      },
                    ]}
                  />
                </View>

                <View style={styles.col}>
                  <View style={[styles.inlineLabel, { flexDirection: rowDirection }]}>
                    <ScanBarcode size={12} color={palette.textMuted} />
                    <Text style={[styles.label, { color: palette.textSecondary }]}>
                      {t.nutrition.foodForm.barcodeLabel}
                    </Text>
                  </View>
                  <TextInput
                    value={barcode}
                    onChangeText={setBarcode}
                    placeholder="622..."
                    placeholderTextColor={palette.textMuted}
                    keyboardType="numeric"
                    style={[
                      styles.input,
                      {
                        backgroundColor: palette.surface,
                        borderColor: palette.border,
                        color: palette.textPrimary,
                      },
                    ]}
                  />
                </View>
              </View>

              {/* Serving Size + Strict Metric Unit Toggle (جم / مل) */}
              <View style={[styles.row2, { flexDirection: rowDirection }]}>
                <View style={styles.col}>
                  <Text style={[styles.label, { color: palette.textSecondary, textAlign }]}>
                    {t.nutrition.foodForm.servingSizeLabel} *
                  </Text>
                  <TextInput
                    value={servingSize}
                    onChangeText={(v) => {
                      setServingSize(v);
                      setErrorText(null);
                    }}
                    keyboardType="decimal-pad"
                    style={[
                      styles.input,
                      {
                        backgroundColor: palette.surface,
                        borderColor: palette.borderStrong,
                        color: palette.textPrimary,
                        textAlign: 'center',
                      },
                    ]}
                  />
                </View>

                <View style={styles.col}>
                  <Text style={[styles.label, { color: palette.textSecondary, textAlign }]}>
                    {t.nutrition.foodForm.unitLabel}
                  </Text>
                  <View style={[styles.unitToggle, { flexDirection: rowDirection }]}>
                    {(['جم', 'مل'] as MetricNutritionUnit[]).map((u) => {
                      const active = servingUnit === u;
                      return (
                        <Pressable
                          key={u}
                          onPress={() => {
                            Haptics.selectionAsync().catch(() => {});
                            setServingUnit(u);
                          }}
                          style={[
                            styles.unitToggleBtn,
                            {
                              backgroundColor: active ? palette.primaryBg : palette.surface,
                              borderColor: active ? palette.primaryBg : palette.borderStrong,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.unitToggleText,
                              {
                                color: active ? palette.primaryText : palette.textPrimary,
                              },
                            ]}
                          >
                            {u}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              </View>

              {/* Optional Serving Description */}
              <View style={styles.field}>
                <Text style={[styles.label, { color: palette.textSecondary, textAlign }]}>
                  {t.nutrition.foodForm.servingDescLabel}
                </Text>
                <TextInput
                  value={servingDesc}
                  onChangeText={setServingDesc}
                  placeholder={`${servingSize || '100'} ${servingUnit}`}
                  placeholderTextColor={palette.textMuted}
                  style={[
                    styles.input,
                    {
                      backgroundColor: palette.surface,
                      borderColor: palette.border,
                      color: palette.textPrimary,
                      textAlign,
                    },
                  ]}
                />
              </View>

              {/* Macros Section Header + Auto-Calc */}
              <View style={[styles.macroHeaderRow, { flexDirection: rowDirection }]}>
                <Text style={[styles.sectionTitle, { color: palette.textPrimary }]}>
                  {t.nutrition.foodForm.macrosPerServing}
                </Text>
                <Pressable
                  onPress={handleAutoCalcKcal}
                  style={[
                    styles.autoCalcBtn,
                    {
                      flexDirection: rowDirection,
                      backgroundColor: palette.surface,
                      borderColor: palette.borderStrong,
                    },
                  ]}
                >
                  <Sparkles size={11} color={palette.textPrimary} />
                  <Text style={[styles.autoCalcText, { color: palette.textPrimary }]}>
                    {t.nutrition.foodForm.autoCalc}
                  </Text>
                </Pressable>
              </View>

              <View style={[styles.row2, { flexDirection: rowDirection }]}>
                <View style={styles.col}>
                  <Text style={[styles.smallLabel, { color: palette.caloriesRing, textAlign }]}>
                    {t.nutrition.rings.calories} ({t.nutrition.rings.kcal})
                  </Text>
                  <TextInput
                    value={calories}
                    onChangeText={setCalories}
                    keyboardType="decimal-pad"
                    placeholder="0"
                    placeholderTextColor={palette.textMuted}
                    style={[
                      styles.input,
                      {
                        backgroundColor: palette.surface,
                        borderColor: palette.borderStrong,
                        color: palette.textPrimary,
                        textAlign: 'center',
                      },
                    ]}
                  />
                </View>

                <View style={styles.col}>
                  <Text style={[styles.smallLabel, { color: palette.proteinRing, textAlign }]}>
                    {t.nutrition.rings.protein} (جم)
                  </Text>
                  <TextInput
                    value={protein}
                    onChangeText={setProtein}
                    keyboardType="decimal-pad"
                    placeholder="0"
                    placeholderTextColor={palette.textMuted}
                    style={[
                      styles.input,
                      {
                        backgroundColor: palette.surface,
                        borderColor: palette.borderStrong,
                        color: palette.textPrimary,
                        textAlign: 'center',
                      },
                    ]}
                  />
                </View>
              </View>

              <View style={[styles.row2, { flexDirection: rowDirection }]}>
                <View style={styles.col}>
                  <Text style={[styles.smallLabel, { color: palette.carbsRing, textAlign }]}>
                    {t.nutrition.rings.carbs} (جم)
                  </Text>
                  <TextInput
                    value={carbs}
                    onChangeText={setCarbs}
                    keyboardType="decimal-pad"
                    placeholder="0"
                    placeholderTextColor={palette.textMuted}
                    style={[
                      styles.input,
                      {
                        backgroundColor: palette.surface,
                        borderColor: palette.borderStrong,
                        color: palette.textPrimary,
                        textAlign: 'center',
                      },
                    ]}
                  />
                </View>

                <View style={styles.col}>
                  <Text style={[styles.smallLabel, { color: palette.fatRing, textAlign }]}>
                    {t.nutrition.rings.fat} (جم)
                  </Text>
                  <TextInput
                    value={fat}
                    onChangeText={setFat}
                    keyboardType="decimal-pad"
                    placeholder="0"
                    placeholderTextColor={palette.textMuted}
                    style={[
                      styles.input,
                      {
                        backgroundColor: palette.surface,
                        borderColor: palette.borderStrong,
                        color: palette.textPrimary,
                        textAlign: 'center',
                      },
                    ]}
                  />
                </View>
              </View>

              {/* Collapsible Optional Micronutrients */}
              <View
                style={[
                  styles.microCard,
                  {
                    backgroundColor: palette.surface,
                    borderColor: palette.border,
                  },
                ]}
              >
                <Pressable
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    setMicrosExpanded((prev) => !prev);
                  }}
                  style={[styles.microToggle, { flexDirection: rowDirection }]}
                >
                  <Text style={[styles.microTitle, { color: palette.textPrimary }]}>
                    {t.nutrition.foodForm.micronutrientsTitle}
                  </Text>
                  {microsExpanded ? (
                    <ChevronUp size={16} color={palette.textSecondary} />
                  ) : (
                    <ChevronDown size={16} color={palette.textSecondary} />
                  )}
                </Pressable>

                {microsExpanded && (
                  <View style={styles.microGrid}>
                    {[
                      { label: `${t.nutrition.foodForm.fiber} (جم)`, val: fiber, set: setFiber },
                      { label: `${t.nutrition.foodForm.sugar} (جم)`, val: sugar, set: setSugar },
                      { label: `${t.nutrition.foodForm.sodium} (mg)`, val: sodium, set: setSodium },
                      { label: `${t.nutrition.foodForm.potassium} (mg)`, val: potassium, set: setPotassium },
                      { label: `${t.nutrition.foodForm.vitaminA} (mcg)`, val: vitaminA, set: setVitaminA },
                      { label: `${t.nutrition.foodForm.vitaminC} (mg)`, val: vitaminC, set: setVitaminC },
                      { label: `${t.nutrition.foodForm.calcium} (mg)`, val: calcium, set: setCalcium },
                      { label: `${t.nutrition.foodForm.iron} (mg)`, val: iron, set: setIron },
                    ].map((field) => (
                      <View key={field.label} style={styles.microCell}>
                        <Text
                          numberOfLines={1}
                          style={[styles.microLabel, { color: palette.textSecondary, textAlign }]}
                        >
                          {field.label}
                        </Text>
                        <TextInput
                          value={field.val}
                          onChangeText={field.set}
                          keyboardType="decimal-pad"
                          placeholder="—"
                          placeholderTextColor={palette.textMuted}
                          style={[
                            styles.microInput,
                            {
                              backgroundColor: palette.card,
                              borderColor: palette.border,
                              color: palette.textPrimary,
                            },
                          ]}
                        />
                      </View>
                    ))}
                  </View>
                )}
              </View>

              {errorText && (
                <Text style={[styles.errorText, { color: palette.danger, textAlign }]}>
                  {errorText}
                </Text>
              )}

              {/* Footer Actions */}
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
                      {t.nutrition.foodForm.deleteBtn}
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
                    {saving
                      ? t.nutrition.macroGoal.saving
                      : createMealType
                        ? t.nutrition.foodForm.saveAndLogBtn
                        : t.nutrition.foodForm.saveBtn}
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
    maxHeight: '92%',
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 999,
    alignSelf: 'center',
    marginBottom: 10,
  },
  headerRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  title: {
    fontSize: 16.5,
    fontWeight: '800',
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    gap: 11,
    paddingBottom: 8,
  },
  field: { gap: 5 },
  row2: { gap: 10 },
  col: { flex: 1, gap: 5 },
  inlineLabel: { alignItems: 'center', gap: 4 },
  label: { fontSize: 11.5, fontWeight: '700' },
  smallLabel: { fontSize: 11, fontWeight: '800' },
  sectionTitle: { fontSize: 13, fontWeight: '800' },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 11,
    paddingVertical: 9,
    fontSize: 13.5,
    fontWeight: '600',
  },
  unitToggle: {
    gap: 8,
    flex: 1,
  },
  unitToggleBtn: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 9,
  },
  unitToggleText: {
    fontSize: 13.5,
    fontWeight: '800',
  },
  macroHeaderRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  autoCalcBtn: {
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  autoCalcText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  microCard: {
    borderWidth: 1,
    borderRadius: 14,
    overflow: 'hidden',
  },
  microToggle: {
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  microTitle: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  microGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingHorizontal: 12,
    paddingBottom: 12,
  },
  microCell: {
    width: '48%',
    gap: 4,
  },
  microLabel: {
    fontSize: 10.5,
    fontWeight: '600',
  },
  microInput: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
  },
  errorText: {
    fontSize: 12,
    fontWeight: '700',
  },
  footerRow: {
    gap: 10,
    marginTop: 4,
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
