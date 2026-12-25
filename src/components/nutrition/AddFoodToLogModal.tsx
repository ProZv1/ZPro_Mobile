import React, { useEffect, useMemo, useState } from 'react';
import {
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
import { Plus, ScanBarcode, Search, X } from 'lucide-react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useI18n } from '../../i18n/I18nContext';
import { hasArabicText, normalizeMetricUnit } from '../../utils/nutritionUtils';
import {
  MEAL_TYPE_META,
  MEAL_TYPE_ORDER,
  type MealType,
  type TrackedFoodItem,
} from '../../types/models';

interface AddFoodToLogModalProps {
  visible: boolean;
  defaultMealType: MealType;
  foods: TrackedFoodItem[];
  onClose: () => void;
  onSelectFood: (food: TrackedFoodItem, mealType: MealType) => void;
  onPressCreateFood: (mealType: MealType) => void;
  onPressScanHook: () => void;
}

export const AddFoodToLogModal: React.FC<AddFoodToLogModalProps> = ({
  visible,
  defaultMealType,
  foods,
  onClose,
  onSelectFood,
  onPressCreateFood,
  onPressScanHook,
}) => {
  const { palette } = useTheme();
  const { isRTL, rowDirection, textAlign, t } = useI18n();
  const insets = useSafeAreaInsets();

  const [mealType, setMealType] = useState<MealType>(defaultMealType);
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!visible) return;
    setMealType(defaultMealType);
    setQuery('');
  }, [visible, defaultMealType]);

  const listToShow = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      return [...foods]
        .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
        .slice(0, 40);
    }
    return foods
      .filter((f) => {
        const nameMatch = f.name.toLowerCase().includes(q);
        const brandMatch = f.brand?.toLowerCase().includes(q) ?? false;
        const barcodeMatch = f.barcode?.toLowerCase().includes(q) ?? false;
        return nameMatch || brandMatch || barcodeMatch;
      })
      .slice(0, 50);
  }, [foods, query]);

  if (!visible) return null;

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
                {t.nutrition.log.addSheetTitle}
              </Text>
              <Pressable
                onPress={onClose}
                hitSlop={8}
                style={[styles.closeBtn, { backgroundColor: palette.surface }]}
              >
                <X size={16} color={palette.textSecondary} />
              </Pressable>
            </View>

            {/* Target Meal Selector */}
            <View style={[styles.mealRow, { flexDirection: rowDirection }]}>
              {MEAL_TYPE_ORDER.map((mt) => {
                const active = mealType === mt;
                const accent = palette.accents[MEAL_TYPE_META[mt].accentKey];
                return (
                  <Pressable
                    key={mt}
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      setMealType(mt);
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

            {/* Search */}
            <View
              style={[
                styles.searchWrap,
                {
                  flexDirection: rowDirection,
                  backgroundColor: palette.surface,
                  borderColor: palette.borderStrong,
                },
              ]}
            >
              <Search size={15} color={palette.textMuted} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder={t.nutrition.foods.searchPlaceholder}
                placeholderTextColor={palette.textMuted}
                style={[
                  styles.searchInput,
                  { color: palette.textPrimary, textAlign },
                ]}
              />
              {query.length > 0 && (
                <Pressable onPress={() => setQuery('')} hitSlop={8}>
                  <X size={15} color={palette.textMuted} />
                </Pressable>
              )}
            </View>

            {/* Quick Action Buttons */}
            <View style={[styles.quickRow, { flexDirection: rowDirection }]}>
              <Pressable
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  onClose();
                  onPressCreateFood(mealType);
                }}
                style={({ pressed }) => [
                  styles.quickBtn,
                  {
                    flexDirection: rowDirection,
                    backgroundColor: palette.primarySoftBg,
                    borderColor: palette.primaryBorder,
                    opacity: pressed ? 0.78 : 1,
                  },
                ]}
              >
                <Plus size={14} color={palette.isBw ? palette.textPrimary : palette.primaryBg} />
                <Text style={[styles.quickBtnText, { color: palette.textPrimary }]}>
                  {t.nutrition.log.createNewFood}
                </Text>
              </Pressable>

              <Pressable
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  onClose();
                  onPressScanHook();
                }}
                style={({ pressed }) => [
                  styles.quickBtn,
                  {
                    flexDirection: rowDirection,
                    backgroundColor: palette.surface,
                    borderColor: palette.borderStrong,
                    opacity: pressed ? 0.78 : 1,
                  },
                ]}
              >
                <ScanBarcode size={14} color={palette.textSecondary} />
                <Text style={[styles.quickBtnText, { color: palette.textSecondary }]}>
                  {t.nutrition.log.scanHookBtn}
                </Text>
              </Pressable>
            </View>

            {/* Section label */}
            <Text style={[styles.listLabel, { color: palette.textMuted, textAlign }]}>
              {query.trim()
                ? t.nutrition.log.searchResultsLabel
                : t.nutrition.log.recentFoodsLabel}
            </Text>

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.listContent}
            >
              {listToShow.length === 0 ? (
                <View style={styles.emptyBox}>
                  <Text style={[styles.emptyText, { color: palette.textMuted }]}>
                    {t.nutrition.editor.noFoodsFound}
                  </Text>
                </View>
              ) : (
                listToShow.map((food) => {
                  const unit = normalizeMetricUnit(food.servingUnit);
                  const rtlName = hasArabicText(food.name) || isRTL;
                  return (
                    <Pressable
                      key={food.id}
                      onPress={() => {
                        Haptics.selectionAsync().catch(() => {});
                        onClose();
                        onSelectFood(food, mealType);
                      }}
                      style={({ pressed }) => [
                        styles.foodRow,
                        {
                          flexDirection: rowDirection,
                          backgroundColor: palette.surface,
                          borderColor: palette.border,
                          opacity: pressed ? 0.78 : 1,
                        },
                      ]}
                    >
                      <View style={styles.foodInfo}>
                        <Text
                          numberOfLines={1}
                          style={[
                            styles.foodName,
                            {
                              color: palette.textPrimary,
                              textAlign: rtlName ? 'right' : 'left',
                            },
                          ]}
                        >
                          {food.name}
                        </Text>
                        <Text
                          numberOfLines={1}
                          style={[
                            styles.foodSub,
                            {
                              color: palette.textMuted,
                              textAlign: rtlName ? 'right' : 'left',
                            },
                          ]}
                        >
                          {food.servingSize} {unit} · P {Math.round(food.proteinGrams)} · C{' '}
                          {Math.round(food.carbsGrams)} · F {Math.round(food.fatGrams)}
                          {food.brand ? ` · ${food.brand}` : ''}
                        </Text>
                      </View>

                      <View style={styles.foodRight}>
                        <Text style={[styles.foodKcal, { color: palette.textPrimary }]}>
                          {Math.round(food.calories)}
                        </Text>
                        <Text style={[styles.foodKcalLbl, { color: palette.textMuted }]}>
                          {t.nutrition.rings.kcal}
                        </Text>
                      </View>
                    </Pressable>
                  );
                })
              )}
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
    minHeight: '55%',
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
  title: { fontSize: 16.5, fontWeight: '800' },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mealRow: {
    gap: 6,
    marginBottom: 10,
  },
  mealChip: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
  },
  mealChipText: {
    fontSize: 11.5,
  },
  searchWrap: {
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 11,
    paddingVertical: 8,
    marginBottom: 9,
  },
  searchInput: {
    flex: 1,
    fontSize: 13.5,
    paddingVertical: 0,
  },
  quickRow: {
    gap: 8,
    marginBottom: 10,
  },
  quickBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    paddingHorizontal: 8,
    borderRadius: 12,
    borderWidth: 1,
  },
  quickBtnText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  listLabel: {
    fontSize: 11,
    fontWeight: '700',
    marginBottom: 6,
  },
  listContent: {
    gap: 7,
    paddingBottom: 8,
  },
  emptyBox: {
    paddingVertical: 28,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 13,
    fontWeight: '600',
  },
  foodRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  foodInfo: { flex: 1, gap: 3 },
  foodName: { fontSize: 13.5, fontWeight: '700' },
  foodSub: { fontSize: 11, fontWeight: '600' },
  foodRight: { alignItems: 'center', minWidth: 42 },
  foodKcal: { fontSize: 14, fontWeight: '800' },
  foodKcalLbl: { fontSize: 9.5, fontWeight: '600' },
});
