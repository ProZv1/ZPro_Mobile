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
import { Check, Search, Trash2, X } from 'lucide-react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useI18n } from '../../i18n/I18nContext';
import {
  formatNum,
  hasArabicText,
  normalizeMetricUnit,
} from '../../utils/nutritionUtils';
import {
  MEAL_TYPE_META,
  MEAL_TYPE_ORDER,
  type MealType,
  type NutritionFoodItem,
  type NutritionMealEntry,
} from '../../types/models';

export type MealEditorMode =
  | { kind: 'edit'; entry: NutritionMealEntry }
  | { kind: 'add'; defaultMealType: MealType }
  | null;

interface MealEntryEditorModalProps {
  editorMode: MealEditorMode;
  foods: NutritionFoodItem[];
  onClose: () => void;
  onUpdateEntry: (entryId: string, quantity: number, notes: string) => void;
  onAddEntry: (entry: Omit<NutritionMealEntry, 'id' | 'completed'>) => void;
  onDeleteEntry: (entryId: string) => void;
}

const STEP_DELTAS = [-50, -25, -10, -5, 5, 10, 25, 50];

export const MealEntryEditorModal: React.FC<MealEntryEditorModalProps> = ({
  editorMode,
  foods,
  onClose,
  onUpdateEntry,
  onAddEntry,
  onDeleteEntry,
}) => {
  const { palette } = useTheme();
  const { isRTL, rowDirection, textAlign, t } = useI18n();
  const insets = useSafeAreaInsets();

  const [selectedFoodId, setSelectedFoodId] = useState<string>('');
  const [mealType, setMealType] = useState<MealType>('breakfast');
  const [quantityText, setQuantityText] = useState('100');
  const [notesText, setNotesText] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    if (!editorMode) return;
    setSearchQuery('');
    if (editorMode.kind === 'edit') {
      setSelectedFoodId(editorMode.entry.foodId);
      setMealType(editorMode.entry.mealType);
      setQuantityText(String(editorMode.entry.quantity));
      setNotesText(editorMode.entry.notes ?? '');
    } else {
      setMealType(editorMode.defaultMealType);
      setSelectedFoodId(foods[0]?.id ?? '');
      setQuantityText('100');
      setNotesText('');
    }
  }, [editorMode, foods]);

  const selectedFood = useMemo(
    () => foods.find((f) => f.id === selectedFoodId) ?? foods[0] ?? null,
    [foods, selectedFoodId]
  );

  const filteredFoods = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return foods;
    return foods.filter(
      (f) =>
        f.name.toLowerCase().includes(q) ||
        (f.notes ?? '').toLowerCase().includes(q)
    );
  }, [foods, searchQuery]);

  const parsedQty = useMemo(() => {
    const num = Number(quantityText.replace(',', '.'));
    return Number.isFinite(num) && num >= 0 ? num : 0;
  }, [quantityText]);

  const metricUnit = normalizeMetricUnit(selectedFood?.unit);

  const liveMacros = useMemo(() => {
    if (!selectedFood) {
      return { calories: 0, protein: 0, carbs: 0, fat: 0 };
    }
    return {
      calories: parsedQty * selectedFood.caloriesPerUnit,
      protein: parsedQty * selectedFood.proteinPerUnit,
      carbs: parsedQty * selectedFood.carbsPerUnit,
      fat: parsedQty * selectedFood.fatPerUnit,
    };
  }, [selectedFood, parsedQty]);

  const bumpQuantity = (delta: number) => {
    Haptics.selectionAsync().catch(() => {});
    const next = Math.max(0, Math.round((parsedQty + delta) * 10) / 10);
    setQuantityText(String(next));
  };

  const handleSubmit = () => {
    if (!editorMode || !selectedFood) return;
    const safeQty = Math.max(1, parsedQty);
    if (editorMode.kind === 'edit') {
      onUpdateEntry(editorMode.entry.id, safeQty, notesText.trim());
    } else {
      onAddEntry({
        mealType,
        foodId: selectedFood.id,
        quantity: safeQty,
        notes: notesText.trim(),
      });
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    onClose();
  };

  const handleConfirmDelete = () => {
    if (!editorMode || editorMode.kind !== 'edit') return;
    const name = selectedFood?.name ?? editorMode.entry.foodId;
    const body = t.nutrition.editor.deleteConfirmBody.replace('{name}', name);
    Alert.alert(t.nutrition.editor.deleteConfirmTitle, body, [
      { text: t.utilities.cancel, style: 'cancel' },
      {
        text: t.nutrition.editor.confirmDelete,
        style: 'destructive',
        onPress: () => {
          onDeleteEntry(editorMode.entry.id);
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
          onClose();
        },
      },
    ]);
  };

  const visible = editorMode !== null;
  const isAddMode = editorMode?.kind === 'add';

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={styles.flex1}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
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

            {/* Modal Header */}
            <View style={[styles.header, { flexDirection: rowDirection }]}>
              <Text style={[styles.title, { color: palette.textPrimary, textAlign }]}>
                {isAddMode ? t.nutrition.editor.addTitle : t.nutrition.editor.editTitle}
              </Text>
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

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.scrollBody}
            >
              {/* Edit mode food banner OR Add mode searchable food picker */}
              {isAddMode ? (
                <>
                  {/* Meal Category Selector */}
                  <View style={styles.section}>
                    <Text style={[styles.label, { color: palette.textSecondary, textAlign }]}>
                      {t.nutrition.editor.mealSlot}
                    </Text>
                    <View style={[styles.slotRow, { flexDirection: rowDirection }]}>
                      {MEAL_TYPE_ORDER.map((mt) => {
                        const active = mealType === mt;
                        const meta = MEAL_TYPE_META[mt];
                        return (
                          <Pressable
                            key={mt}
                            onPress={() => {
                              Haptics.selectionAsync().catch(() => {});
                              setMealType(mt);
                            }}
                            style={[
                              styles.slotBtn,
                              {
                                backgroundColor: active ? palette.primaryBg : palette.surface,
                                borderColor: active ? palette.primaryBg : palette.border,
                              },
                            ]}
                          >
                            <Text
                              numberOfLines={1}
                              style={[
                                styles.slotText,
                                {
                                  color: active
                                    ? palette.primaryText
                                    : palette.textPrimary,
                                },
                              ]}
                            >
                              {isRTL ? meta.labelAr : meta.label}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>

                  {/* Searchable Plan Food Picker */}
                  <View style={styles.section}>
                    <Text style={[styles.label, { color: palette.textSecondary, textAlign }]}>
                      {t.nutrition.editor.selectFood}
                    </Text>
                    <View
                      style={[
                        styles.searchBar,
                        {
                          flexDirection: rowDirection,
                          backgroundColor: palette.surface,
                          borderColor: palette.borderStrong,
                        },
                      ]}
                    >
                      <Search size={15} color={palette.textMuted} />
                      <TextInput
                        value={searchQuery}
                        onChangeText={setSearchQuery}
                        placeholder={t.nutrition.editor.searchPlaceholder}
                        placeholderTextColor={palette.textMuted}
                        style={[
                          styles.searchInput,
                          { color: palette.textPrimary, textAlign },
                        ]}
                      />
                    </View>

                    <View
                      style={[
                        styles.foodListBox,
                        {
                          backgroundColor: palette.surface,
                          borderColor: palette.border,
                        },
                      ]}
                    >
                      {filteredFoods.length === 0 ? (
                        <Text
                          style={[
                            styles.emptySearch,
                            { color: palette.textMuted, textAlign },
                          ]}
                        >
                          {t.nutrition.editor.noFoodsFound}
                        </Text>
                      ) : (
                        <ScrollView
                          nestedScrollEnabled
                          style={styles.foodListScroll}
                          keyboardShouldPersistTaps="handled"
                        >
                          {filteredFoods.map((food) => {
                            const active = food.id === selectedFood?.id;
                            const unit = normalizeMetricUnit(food.unit);
                            const nameRtl = hasArabicText(food.name) || isRTL;
                            return (
                              <Pressable
                                key={food.id}
                                onPress={() => {
                                  Haptics.selectionAsync().catch(() => {});
                                  setSelectedFoodId(food.id);
                                }}
                                style={[
                                  styles.foodOption,
                                  {
                                    flexDirection: rowDirection,
                                    backgroundColor: active
                                      ? palette.primarySoftBg
                                      : 'transparent',
                                    borderBottomColor: palette.border,
                                  },
                                ]}
                              >
                                <View style={{ flex: 1 }}>
                                  <Text
                                    style={[
                                      styles.foodOptName,
                                      {
                                        color: palette.textPrimary,
                                        textAlign: nameRtl ? 'right' : 'left',
                                      },
                                    ]}
                                  >
                                    {food.name}
                                  </Text>
                                  <Text
                                    style={[
                                      styles.foodOptSub,
                                      {
                                        color: palette.textMuted,
                                        textAlign: nameRtl ? 'right' : 'left',
                                      },
                                    ]}
                                  >
                                    {formatNum(Math.round(food.caloriesPerUnit * 100))}{' '}
                                    {t.nutrition.rings.kcal} / 100 {unit}
                                  </Text>
                                </View>
                                {active && <Check size={16} color={palette.primaryBg} />}
                              </Pressable>
                            );
                          })}
                        </ScrollView>
                      )}
                    </View>
                  </View>
                </>
              ) : (
                selectedFood && (
                  <View
                    style={[
                      styles.foodBanner,
                      {
                        backgroundColor: palette.surface,
                        borderColor: palette.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.foodBannerName,
                        {
                          color: palette.textPrimary,
                          textAlign:
                            hasArabicText(selectedFood.name) || isRTL ? 'right' : 'left',
                        },
                      ]}
                    >
                      {selectedFood.name}
                    </Text>
                    <Text
                      style={[
                        styles.foodBannerMeta,
                        { color: palette.textMuted, textAlign },
                      ]}
                    >
                      {formatNum(Math.round(selectedFood.caloriesPerUnit * 100))}{' '}
                      {t.nutrition.rings.kcal} / 100 {metricUnit} · P{' '}
                      {formatNum(selectedFood.proteinPerUnit * 100, 1)} جم
                    </Text>
                  </View>
                )
              )}

              {/* Quantity Input + Strict Metric Unit Badge + Steppers */}
              <View style={styles.section}>
                <Text style={[styles.label, { color: palette.textSecondary, textAlign }]}>
                  {t.nutrition.editor.quantityLabel} ({metricUnit})
                </Text>

                <View style={[styles.qtyInputRow, { flexDirection: rowDirection }]}>
                  <TextInput
                    value={quantityText}
                    onChangeText={setQuantityText}
                    keyboardType="decimal-pad"
                    style={[
                      styles.qtyInput,
                      {
                        color: palette.textPrimary,
                        backgroundColor: palette.surface,
                        borderColor: palette.borderStrong,
                      },
                    ]}
                  />
                  <View
                    style={[
                      styles.unitBox,
                      {
                        backgroundColor: palette.surface,
                        borderColor: palette.borderStrong,
                      },
                    ]}
                  >
                    <Text style={[styles.unitBoxText, { color: palette.textPrimary }]}>
                      {metricUnit}
                    </Text>
                  </View>
                </View>

                <View style={styles.steppersGrid}>
                  {STEP_DELTAS.map((delta) => (
                    <Pressable
                      key={delta}
                      onPress={() => bumpQuantity(delta)}
                      style={({ pressed }) => [
                        styles.stepBtn,
                        {
                          backgroundColor: palette.surface,
                          borderColor: palette.border,
                          opacity: pressed ? 0.72 : 1,
                        },
                      ]}
                    >
                      <Text style={[styles.stepBtnText, { color: palette.textPrimary }]}>
                        {delta > 0 ? `+${delta}` : String(delta)}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>

              {/* Live Macro Preview Card */}
              <View
                style={[
                  styles.previewCard,
                  { backgroundColor: palette.surface, borderColor: palette.border },
                ]}
              >
                <Text style={[styles.previewTitle, { color: palette.textMuted, textAlign }]}>
                  {t.nutrition.editor.livePreview}
                </Text>
                <View style={[styles.previewGrid, { flexDirection: rowDirection }]}>
                  <View style={styles.previewCell}>
                    <Text style={[styles.previewNum, { color: palette.caloriesRing }]}>
                      {formatNum(Math.round(liveMacros.calories))}
                    </Text>
                    <Text style={[styles.previewLbl, { color: palette.textMuted }]}>
                      {t.nutrition.rings.kcal}
                    </Text>
                  </View>
                  <View style={styles.previewCell}>
                    <Text style={[styles.previewNum, { color: palette.proteinRing }]}>
                      {formatNum(liveMacros.protein, 1)} جم
                    </Text>
                    <Text style={[styles.previewLbl, { color: palette.textMuted }]}>
                      {t.nutrition.rings.protein}
                    </Text>
                  </View>
                  <View style={styles.previewCell}>
                    <Text style={[styles.previewNum, { color: palette.carbsRing }]}>
                      {formatNum(liveMacros.carbs, 1)} جم
                    </Text>
                    <Text style={[styles.previewLbl, { color: palette.textMuted }]}>
                      {t.nutrition.rings.carbs}
                    </Text>
                  </View>
                  <View style={styles.previewCell}>
                    <Text style={[styles.previewNum, { color: palette.fatRing }]}>
                      {formatNum(liveMacros.fat, 1)} جم
                    </Text>
                    <Text style={[styles.previewLbl, { color: palette.textMuted }]}>
                      {t.nutrition.rings.fat}
                    </Text>
                  </View>
                </View>
              </View>

              {/* Prep / Microwave Notes */}
              <View style={styles.section}>
                <Text style={[styles.label, { color: palette.textSecondary, textAlign }]}>
                  {t.nutrition.editor.notesLabel}
                </Text>
                <TextInput
                  value={notesText}
                  onChangeText={setNotesText}
                  placeholder={t.nutrition.editor.notesPlaceholder}
                  placeholderTextColor={palette.textMuted}
                  multiline
                  style={[
                    styles.notesInput,
                    {
                      color: palette.textPrimary,
                      backgroundColor: palette.surface,
                      borderColor: palette.border,
                      textAlign: hasArabicText(notesText) || isRTL ? 'right' : 'left',
                    },
                  ]}
                />
              </View>

              {/* Primary CTA + Delete (in Edit Mode) */}
              <View style={[styles.footerRow, { flexDirection: rowDirection }]}>
                {!isAddMode && (
                  <Pressable
                    onPress={handleConfirmDelete}
                    style={({ pressed }) => [
                      styles.deleteBtn,
                      {
                        flexDirection: rowDirection,
                        borderColor: palette.danger,
                        opacity: pressed ? 0.75 : 1,
                      },
                    ]}
                  >
                    <Trash2 size={15} color={palette.danger} />
                    <Text style={[styles.deleteBtnText, { color: palette.danger }]}>
                      {t.nutrition.editor.deleteEntry}
                    </Text>
                  </Pressable>
                )}

                <Pressable
                  disabled={!selectedFood || parsedQty <= 0}
                  onPress={handleSubmit}
                  style={({ pressed }) => [
                    styles.saveBtn,
                    {
                      backgroundColor: palette.primaryBg,
                      opacity: !selectedFood || parsedQty <= 0 ? 0.45 : pressed ? 0.84 : 1,
                    },
                  ]}
                >
                  <Text style={[styles.saveBtnText, { color: palette.primaryText }]}>
                    {isAddMode
                      ? t.nutrition.editor.addEntryBtn
                      : t.nutrition.editor.saveChanges}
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
  flex1: {
    flex: 1,
  },
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '90%',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: 1,
    borderBottomWidth: 0,
    paddingHorizontal: 18,
    paddingTop: 10,
    gap: 12,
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
    flex: 1,
    fontSize: 17,
    fontWeight: '800',
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollBody: {
    gap: 14,
    paddingBottom: 10,
  },
  section: {
    gap: 7,
  },
  label: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  slotRow: {
    gap: 6,
  },
  slotBtn: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: 'center',
  },
  slotText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  searchBar: {
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    paddingVertical: 0,
  },
  foodListBox: {
    borderRadius: 13,
    borderWidth: 1,
    overflow: 'hidden',
  },
  foodListScroll: {
    maxHeight: 165,
  },
  emptySearch: {
    padding: 14,
    fontSize: 12,
  },
  foodOption: {
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  foodOptName: {
    fontSize: 13,
    fontWeight: '700',
  },
  foodOptSub: {
    fontSize: 10.5,
    marginTop: 1,
  },
  foodBanner: {
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    gap: 3,
  },
  foodBannerName: {
    fontSize: 14.5,
    fontWeight: '800',
  },
  foodBannerMeta: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  qtyInputRow: {
    gap: 8,
    alignItems: 'center',
  },
  qtyInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 13,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 18,
    fontWeight: '800',
    textAlign: 'center',
  },
  unitBox: {
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 13,
    borderWidth: 1,
  },
  unitBoxText: {
    fontSize: 15,
    fontWeight: '800',
  },
  steppersGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  stepBtn: {
    width: '23.4%',
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
  },
  stepBtnText: {
    fontSize: 12,
    fontWeight: '800',
  },
  previewCard: {
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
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
  notesInput: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    minHeight: 56,
    fontSize: 13,
    textAlignVertical: 'top',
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
    fontSize: 13.5,
    fontWeight: '800',
  },
});
