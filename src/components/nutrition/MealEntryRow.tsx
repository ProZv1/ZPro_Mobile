import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Check } from 'lucide-react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useI18n } from '../../i18n/I18nContext';
import {
  computeEntryMacros,
  formatNum,
  hasArabicText,
  normalizeMetricUnit,
} from '../../utils/nutritionUtils';
import type { NutritionFoodItem, NutritionMealEntry } from '../../types/models';

interface MealEntryRowProps {
  entry: NutritionMealEntry;
  foodMap: Map<string, NutritionFoodItem>;
  onToggleCompleted: () => void;
  onPressEdit: () => void;
}

export const MealEntryRow: React.FC<MealEntryRowProps> = ({
  entry,
  foodMap,
  onToggleCompleted,
  onPressEdit,
}) => {
  const { palette } = useTheme();
  const { isRTL, rowDirection, t } = useI18n();

  const food = foodMap.get(entry.foodId);
  const foodName = food?.name ?? entry.foodId;
  const metricUnit = normalizeMetricUnit(food?.unit);
  const macros = computeEntryMacros(entry, foodMap);
  const noteText = (entry.notes?.trim() || food?.notes?.trim() || '');

  const nameRtl = hasArabicText(foodName) || isRTL;
  const noteRtl = hasArabicText(noteText) || isRTL;
  const qtyLabel = formatNum(entry.quantity, entry.quantity % 1 === 0 ? 0 : 1);

  return (
    <View
      style={[
        styles.row,
        {
          flexDirection: rowDirection,
          backgroundColor: palette.surface,
          borderColor: entry.completed ? palette.border : palette.borderStrong,
          opacity: entry.completed ? 0.64 : 1,
        },
      ]}
    >
      {/* Haptic Completion Checkbox */}
      <Pressable
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
          onToggleCompleted();
        }}
        hitSlop={8}
        style={[
          styles.checkbox,
          {
            backgroundColor: entry.completed ? palette.primaryBg : 'transparent',
            borderColor: entry.completed ? palette.primaryBg : palette.borderStrong,
          },
        ]}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: entry.completed }}
      >
        {entry.completed && (
          <Check size={14} strokeWidth={3} color={palette.primaryText} />
        )}
      </Pressable>

      {/* Main Content (Tap to edit quantity / notes / delete) */}
      <Pressable
        onPress={() => {
          Haptics.selectionAsync().catch(() => {});
          onPressEdit();
        }}
        style={({ pressed }) => [styles.body, { opacity: pressed ? 0.78 : 1 }]}
      >
        <View style={[styles.topLine, { flexDirection: rowDirection }]}>
          <Text
            style={[
              styles.foodName,
              {
                color: entry.completed ? palette.textMuted : palette.textPrimary,
                textAlign: nameRtl ? 'right' : 'left',
                textDecorationLine: entry.completed ? 'line-through' : 'none',
              },
            ]}
          >
            {foodName}
          </Text>

          <View
            style={[
              styles.qtyPill,
              {
                backgroundColor: palette.card,
                borderColor: palette.borderStrong,
              },
            ]}
          >
            <Text style={[styles.qtyText, { color: palette.textPrimary }]}>
              {qtyLabel} {metricUnit}
            </Text>
          </View>
        </View>

        <View style={[styles.macroLine, { flexDirection: rowDirection }]}>
          <Text style={[styles.kcalBadge, { color: palette.caloriesRing }]}>
            {formatNum(Math.round(macros.calories))} {t.nutrition.rings.kcal}
          </Text>
          <Text style={[styles.macroDot, { color: palette.textMuted }]}>·</Text>
          <Text style={[styles.macroItem, { color: palette.proteinRing }]}>
            P {formatNum(macros.protein, 1)} جم
          </Text>
          <Text style={[styles.macroItem, { color: palette.carbsRing }]}>
            C {formatNum(macros.carbs, 1)} جم
          </Text>
          <Text style={[styles.macroItem, { color: palette.fatRing }]}>
            F {formatNum(macros.fat, 1)} جم
          </Text>
        </View>

        {noteText.length > 0 && (
          <Text
            numberOfLines={2}
            style={[
              styles.noteText,
              {
                color: palette.textMuted,
                textAlign: noteRtl ? 'right' : 'left',
              },
            ]}
          >
            {noteText}
          </Text>
        )}
      </Pressable>
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    alignItems: 'flex-start',
    gap: 10,
    paddingHorizontal: 11,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 8,
    borderWidth: 1.8,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  body: {
    flex: 1,
    gap: 5,
  },
  topLine: {
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  foodName: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '700',
    lineHeight: 19,
  },
  qtyPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
  },
  qtyText: {
    fontSize: 11.5,
    fontWeight: '800',
  },
  macroLine: {
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  kcalBadge: {
    fontSize: 11.5,
    fontWeight: '800',
  },
  macroDot: {
    fontSize: 11,
  },
  macroItem: {
    fontSize: 11,
    fontWeight: '700',
  },
  noteText: {
    fontSize: 11,
    lineHeight: 16,
  },
});
