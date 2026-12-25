import React, { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  FadeIn,
  LinearTransition,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import {
  Apple,
  CheckCheck,
  ChevronDown,
  Coffee,
  Moon,
  Plus,
  UtensilsCrossed,
} from 'lucide-react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useI18n } from '../../i18n/I18nContext';
import { MealEntryRow } from './MealEntryRow';
import { formatNum, type MealBucketSummary } from '../../utils/nutritionUtils';
import {
  MEAL_TYPE_META,
  type MealType,
  type NutritionFoodItem,
  type NutritionMealEntry,
} from '../../types/models';

const MEAL_ICONS: Record<
  MealType,
  React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }>
> = {
  breakfast: Coffee,
  lunch: UtensilsCrossed,
  dinner: Moon,
  snack: Apple,
};

interface MealAccordionCardProps {
  mealType: MealType;
  entries: NutritionMealEntry[];
  bucket: MealBucketSummary;
  foodMap: Map<string, NutritionFoodItem>;
  expanded: boolean;
  onToggleExpand: () => void;
  onToggleEntryCompleted: (entryId: string) => void;
  onToggleMealAllCompleted: (nextCompleted: boolean) => void;
  onPressEditEntry: (entry: NutritionMealEntry) => void;
  onPressAddEntry: () => void;
}

export const MealAccordionCard: React.FC<MealAccordionCardProps> = ({
  mealType,
  entries,
  bucket,
  foodMap,
  expanded,
  onToggleExpand,
  onToggleEntryCompleted,
  onToggleMealAllCompleted,
  onPressEditEntry,
  onPressAddEntry,
}) => {
  const { palette, getAccent } = useTheme();
  const { isRTL, rowDirection, textAlign, t } = useI18n();

  const meta = MEAL_TYPE_META[mealType];
  // Strictly resolve through getAccent so bw-dark stays 100% monochrome with zero chroma leakage
  const accent = getAccent(meta.accentKey);
  const MealIcon = MEAL_ICONS[mealType];

  const allDone = bucket.totalCount > 0 && bucket.completedCount === bucket.totalCount;

  const chevronRotate = useSharedValue(expanded ? 180 : 0);
  useEffect(() => {
    chevronRotate.value = withSpring(expanded ? 180 : 0, {
      stiffness: 380,
      damping: 28,
    });
  }, [expanded, chevronRotate]);

  const chevronStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${chevronRotate.value}deg` }],
  }));

  return (
    <Animated.View
      layout={LinearTransition.springify().damping(28).stiffness(320)}
      style={[
        styles.card,
        {
          backgroundColor: palette.card,
          borderColor: allDone ? palette.borderStrong : palette.border,
        },
      ]}
    >
      {/* Header Row — outer View with sibling Pressables (no nested Pressables on Android) */}
      <View style={[styles.headerRow, { flexDirection: rowDirection }]}>
        <Pressable
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            onToggleExpand();
          }}
          style={[styles.headerTouch, { flexDirection: rowDirection }]}
        >
          <View
            style={[
              styles.iconBox,
              {
                backgroundColor: accent.softBg,
                borderColor: accent.border,
              },
            ]}
          >
            <MealIcon size={17} color={accent.solid} strokeWidth={2.1} />
          </View>

          <View style={styles.headerMeta}>
            <View style={[styles.titleLine, { flexDirection: rowDirection }]}>
              <Text style={[styles.mealTitle, { color: palette.textPrimary, textAlign }]}>
                {isRTL ? meta.labelAr : meta.label}
              </Text>
              <View
                style={[
                  styles.countPill,
                  {
                    backgroundColor: allDone ? accent.softBg : palette.surface,
                    borderColor: allDone ? accent.border : palette.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.countText,
                    { color: allDone ? accent.text : palette.textSecondary },
                  ]}
                >
                  {bucket.completedCount}/{bucket.totalCount}
                </Text>
              </View>
            </View>

            <View style={[styles.subMacros, { flexDirection: rowDirection }]}>
              <Text style={[styles.subKcal, { color: palette.caloriesRing }]}>
                {formatNum(Math.round(bucket.calories))} {t.nutrition.rings.kcal}
              </Text>
              <Text style={[styles.subMacroTxt, { color: palette.textSecondary }]}>
                P {formatNum(Math.round(bucket.protein))} جم
              </Text>
              <Text style={[styles.subMacroTxt, { color: palette.textSecondary }]}>
                C {formatNum(Math.round(bucket.carbs))} جم
              </Text>
              <Text style={[styles.subMacroTxt, { color: palette.textSecondary }]}>
                F {formatNum(Math.round(bucket.fat))} جم
              </Text>
            </View>
          </View>

          <Animated.View style={chevronStyle}>
            <ChevronDown size={18} color={palette.textSecondary} />
          </Animated.View>
        </Pressable>

        {bucket.totalCount > 0 && (
          <Pressable
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
              onToggleMealAllCompleted(!allDone);
            }}
            style={({ pressed }) => [
              styles.mealDoneBtn,
              {
                backgroundColor: allDone ? palette.primaryBg : palette.surface,
                borderColor: allDone ? palette.primaryBg : palette.border,
                opacity: pressed ? 0.78 : 1,
              },
            ]}
            accessibilityLabel={
              allDone ? t.nutrition.meals.uncheckAll : t.nutrition.meals.checkAll
            }
          >
            <CheckCheck
              size={14}
              color={allDone ? palette.primaryText : palette.textSecondary}
            />
          </Pressable>
        )}
      </View>

      {/* Expandable Meal Entries Body */}
      {expanded && (
        <Animated.View
          entering={FadeIn.duration(170)}
          style={[styles.body, { borderTopColor: palette.border }]}
        >
          {entries.length === 0 ? (
            <Text style={[styles.emptyText, { color: palette.textMuted, textAlign }]}>
              {t.nutrition.meals.emptyMeal}
            </Text>
          ) : (
            <View style={styles.entriesStack}>
              {entries.map((entry) => (
                <MealEntryRow
                  key={entry.id}
                  entry={entry}
                  foodMap={foodMap}
                  onToggleCompleted={() => onToggleEntryCompleted(entry.id)}
                  onPressEdit={() => onPressEditEntry(entry)}
                />
              ))}
            </View>
          )}

          <Pressable
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              onPressAddEntry();
            }}
            style={({ pressed }) => [
              styles.addBtn,
              {
                flexDirection: rowDirection,
                backgroundColor: palette.surface,
                borderColor: palette.borderStrong,
                opacity: pressed ? 0.78 : 1,
              },
            ]}
          >
            <Plus size={14} color={palette.textPrimary} />
            <Text style={[styles.addBtnText, { color: palette.textPrimary }]}>
              {t.nutrition.meals.addItem}
            </Text>
          </Pressable>
        </Animated.View>
      )}
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: 20,
    borderWidth: 1,
    overflow: 'hidden',
  },
  headerRow: {
    alignItems: 'center',
    paddingHorizontal: 13,
    paddingVertical: 12,
    gap: 8,
  },
  headerTouch: {
    flex: 1,
    alignItems: 'center',
    gap: 10,
  },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerMeta: {
    flex: 1,
    gap: 4,
  },
  titleLine: {
    alignItems: 'center',
    gap: 7,
  },
  mealTitle: {
    fontSize: 15,
    fontWeight: '800',
  },
  countPill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
    borderWidth: 1,
  },
  countText: {
    fontSize: 10.5,
    fontWeight: '800',
  },
  subMacros: {
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  subKcal: {
    fontSize: 11.5,
    fontWeight: '800',
  },
  subMacroTxt: {
    fontSize: 10.5,
    fontWeight: '600',
  },
  mealDoneBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 12,
    paddingTop: 10,
    paddingBottom: 12,
    gap: 10,
  },
  entriesStack: {
    gap: 8,
  },
  emptyText: {
    fontSize: 12,
    paddingVertical: 6,
  },
  addBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: 12,
    borderWidth: 1,
    borderStyle: 'dashed',
  },
  addBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
});
