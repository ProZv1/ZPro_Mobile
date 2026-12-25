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
import { Sparkles, Target, X } from 'lucide-react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useI18n } from '../../i18n/I18nContext';
import { formatNum } from '../../utils/nutritionUtils';
import type { DailyMacroGoal } from '../../types/models';

interface MacroGoalModalProps {
  visible: boolean;
  goal: DailyMacroGoal;
  onClose: () => void;
  onSave: (patch: {
    calorieGoal: number;
    proteinGoalGrams: number;
    carbsGoalGrams: number;
    fatGoalGrams: number;
  }) => Promise<unknown>;
}

const PRESETS = [
  { key: 'bulk', kcal: 3500, protein: 185, carbs: 465, fat: 100 },
  { key: 'maintain', kcal: 2600, protein: 160, carbs: 310, fat: 80 },
  { key: 'cut', kcal: 2100, protein: 170, carbs: 210, fat: 64 },
] as const;

function cleanNum(raw: string): number {
  const n = Number(raw.replace(/[^0-9.]/g, ''));
  return Number.isFinite(n) ? n : 0;
}

export const MacroGoalModal: React.FC<MacroGoalModalProps> = ({
  visible,
  goal,
  onClose,
  onSave,
}) => {
  const { palette } = useTheme();
  const { rowDirection, textAlign, t } = useI18n();
  const insets = useSafeAreaInsets();

  const [calories, setCalories] = useState(String(Math.round(goal.calorieGoal)));
  const [protein, setProtein] = useState(String(Math.round(goal.proteinGoalGrams)));
  const [carbs, setCarbs] = useState(String(Math.round(goal.carbsGoalGrams)));
  const [fat, setFat] = useState(String(Math.round(goal.fatGoalGrams)));
  const [saving, setSaving] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setCalories(String(Math.round(goal.calorieGoal)));
    setProtein(String(Math.round(goal.proteinGoalGrams)));
    setCarbs(String(Math.round(goal.carbsGoalGrams)));
    setFat(String(Math.round(goal.fatGoalGrams)));
    setErrorText(null);
    setSaving(false);
  }, [visible, goal]);

  const breakdown = useMemo(() => {
    const p = Math.max(0, cleanNum(protein));
    const c = Math.max(0, cleanNum(carbs));
    const f = Math.max(0, cleanNum(fat));
    const pKcal = p * 4;
    const cKcal = c * 4;
    const fKcal = f * 9;
    const total = pKcal + cKcal + fKcal;
    return {
      total,
      pPct: total > 0 ? Math.round((pKcal / total) * 100) : 0,
      cPct: total > 0 ? Math.round((cKcal / total) * 100) : 0,
      fPct: total > 0 ? Math.round((fKcal / total) * 100) : 0,
    };
  }, [protein, carbs, fat]);

  const handleApplyPreset = (preset: (typeof PRESETS)[number]) => {
    Haptics.selectionAsync().catch(() => {});
    setCalories(String(preset.kcal));
    setProtein(String(preset.protein));
    setCarbs(String(preset.carbs));
    setFat(String(preset.fat));
    setErrorText(null);
  };

  const handleMatchCalories = () => {
    Haptics.selectionAsync().catch(() => {});
    const est = Math.round(breakdown.total);
    if (est >= 500) {
      setCalories(String(est));
      setErrorText(null);
    }
  };

  const handleSave = async () => {
    const kcal = Math.round(cleanNum(calories));
    const p = Math.round(cleanNum(protein));
    const c = Math.round(cleanNum(carbs));
    const f = Math.round(cleanNum(fat));

    if (kcal < 500 || p < 10 || c < 10 || f < 10) {
      setErrorText(t.nutrition.macroGoal.validationError);
      return;
    }

    setSaving(true);
    try {
      await onSave({
        calorieGoal: kcal,
        proteinGoalGrams: p,
        carbsGoalGrams: c,
        fatGoalGrams: f,
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      onClose();
    } catch {
      setErrorText(t.nutrition.macroGoal.saveError);
      setSaving(false);
    }
  };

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
              <View style={[styles.titleWrap, { flexDirection: rowDirection }]}>
                <View
                  style={[
                    styles.iconBadge,
                    {
                      backgroundColor: palette.primarySoftBg,
                      borderColor: palette.primaryBorder,
                    },
                  ]}
                >
                  <Target size={16} color={palette.isBw ? palette.textPrimary : palette.primaryBg} />
                </View>
                <View style={styles.titleTextWrap}>
                  <Text style={[styles.title, { color: palette.textPrimary, textAlign }]}>
                    {t.nutrition.macroGoal.title}
                  </Text>
                  <Text style={[styles.subtitle, { color: palette.textSecondary, textAlign }]}>
                    {t.nutrition.macroGoal.subtitle}
                  </Text>
                </View>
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
              {/* Presets */}
              <Text style={[styles.label, { color: palette.textSecondary, textAlign }]}>
                {t.nutrition.macroGoal.presetsLabel}
              </Text>
              <View style={[styles.presetsRow, { flexDirection: rowDirection }]}>
                {PRESETS.map((preset) => (
                  <Pressable
                    key={preset.key}
                    onPress={() => handleApplyPreset(preset)}
                    style={({ pressed }) => [
                      styles.presetChip,
                      {
                        backgroundColor: palette.surface,
                        borderColor: palette.borderStrong,
                        opacity: pressed ? 0.78 : 1,
                      },
                    ]}
                  >
                    <Text style={[styles.presetLabel, { color: palette.textPrimary }]}>
                      {t.nutrition.macroGoal.presets[preset.key]}
                    </Text>
                    <Text style={[styles.presetSub, { color: palette.textMuted }]}>
                      {formatNum(preset.kcal)}
                    </Text>
                  </Pressable>
                ))}
              </View>

              {/* Inputs */}
              <View style={styles.grid}>
                <View style={styles.inputGroup}>
                  <View style={[styles.labelRow, { flexDirection: rowDirection }]}>
                    <View
                      style={[styles.dot, { backgroundColor: palette.caloriesRing }]}
                    />
                    <Text style={[styles.label, { color: palette.textPrimary }]}>
                      {t.nutrition.rings.calories} ({t.nutrition.rings.kcal})
                    </Text>
                  </View>
                  <TextInput
                    value={calories}
                    onChangeText={(v) => {
                      setCalories(v);
                      setErrorText(null);
                    }}
                    keyboardType="numeric"
                    style={[
                      styles.input,
                      {
                        backgroundColor: palette.surface,
                        borderColor: palette.borderStrong,
                        color: palette.textPrimary,
                      },
                    ]}
                    placeholder="3500"
                    placeholderTextColor={palette.textMuted}
                  />
                </View>

                <View style={[styles.threeCol, { flexDirection: rowDirection }]}>
                  <View style={styles.colItem}>
                    <View style={[styles.labelRow, { flexDirection: rowDirection }]}>
                      <View
                        style={[styles.dot, { backgroundColor: palette.proteinRing }]}
                      />
                      <Text style={[styles.smallLabel, { color: palette.textPrimary }]}>
                        {t.nutrition.rings.protein} (جم)
                      </Text>
                    </View>
                    <TextInput
                      value={protein}
                      onChangeText={(v) => {
                        setProtein(v);
                        setErrorText(null);
                      }}
                      keyboardType="numeric"
                      style={[
                        styles.input,
                        {
                          backgroundColor: palette.surface,
                          borderColor: palette.borderStrong,
                          color: palette.textPrimary,
                        },
                      ]}
                    />
                  </View>

                  <View style={styles.colItem}>
                    <View style={[styles.labelRow, { flexDirection: rowDirection }]}>
                      <View
                        style={[styles.dot, { backgroundColor: palette.carbsRing }]}
                      />
                      <Text style={[styles.smallLabel, { color: palette.textPrimary }]}>
                        {t.nutrition.rings.carbs} (جم)
                      </Text>
                    </View>
                    <TextInput
                      value={carbs}
                      onChangeText={(v) => {
                        setCarbs(v);
                        setErrorText(null);
                      }}
                      keyboardType="numeric"
                      style={[
                        styles.input,
                        {
                          backgroundColor: palette.surface,
                          borderColor: palette.borderStrong,
                          color: palette.textPrimary,
                        },
                      ]}
                    />
                  </View>

                  <View style={styles.colItem}>
                    <View style={[styles.labelRow, { flexDirection: rowDirection }]}>
                      <View
                        style={[styles.dot, { backgroundColor: palette.fatRing }]}
                      />
                      <Text style={[styles.smallLabel, { color: palette.textPrimary }]}>
                        {t.nutrition.rings.fat} (جم)
                      </Text>
                    </View>
                    <TextInput
                      value={fat}
                      onChangeText={(v) => {
                        setFat(v);
                        setErrorText(null);
                      }}
                      keyboardType="numeric"
                      style={[
                        styles.input,
                        {
                          backgroundColor: palette.surface,
                          borderColor: palette.borderStrong,
                          color: palette.textPrimary,
                        },
                      ]}
                    />
                  </View>
                </View>
              </View>

              {/* Macro calorie split preview */}
              <View
                style={[
                  styles.splitCard,
                  {
                    backgroundColor: palette.surface,
                    borderColor: palette.border,
                  },
                ]}
              >
                <View style={[styles.splitHeader, { flexDirection: rowDirection }]}>
                  <Text style={[styles.splitTitle, { color: palette.textSecondary }]}>
                    {t.nutrition.macroGoal.macroSplitLabel}: {formatNum(Math.round(breakdown.total))}{' '}
                    {t.nutrition.rings.kcal}
                  </Text>
                  <Pressable
                    onPress={handleMatchCalories}
                    style={[
                      styles.matchBtn,
                      {
                        flexDirection: rowDirection,
                        backgroundColor: palette.card,
                        borderColor: palette.borderStrong,
                      },
                    ]}
                  >
                    <Sparkles size={11} color={palette.textPrimary} />
                    <Text style={[styles.matchBtnText, { color: palette.textPrimary }]}>
                      {t.nutrition.macroGoal.matchKcal}
                    </Text>
                  </Pressable>
                </View>

                <View style={[styles.splitBar, { backgroundColor: palette.ringTrack }]}>
                  {breakdown.pPct > 0 && (
                    <View
                      style={{
                        flex: breakdown.pPct,
                        backgroundColor: palette.proteinRing,
                      }}
                    />
                  )}
                  {breakdown.cPct > 0 && (
                    <View
                      style={{
                        flex: breakdown.cPct,
                        backgroundColor: palette.carbsRing,
                      }}
                    />
                  )}
                  {breakdown.fPct > 0 && (
                    <View
                      style={{
                        flex: breakdown.fPct,
                        backgroundColor: palette.fatRing,
                      }}
                    />
                  )}
                </View>

                <View style={[styles.splitLegend, { flexDirection: rowDirection }]}>
                  <Text style={[styles.legendText, { color: palette.proteinRing }]}>
                    P {breakdown.pPct}%
                  </Text>
                  <Text style={[styles.legendText, { color: palette.carbsRing }]}>
                    C {breakdown.cPct}%
                  </Text>
                  <Text style={[styles.legendText, { color: palette.fatRing }]}>
                    F {breakdown.fPct}%
                  </Text>
                </View>
              </View>

              {errorText && (
                <Text style={[styles.errorText, { color: palette.danger, textAlign }]}>
                  {errorText}
                </Text>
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
                  {saving ? t.nutrition.macroGoal.saving : t.nutrition.macroGoal.saveBtn}
                </Text>
              </Pressable>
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
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    gap: 10,
  },
  titleWrap: {
    flex: 1,
    alignItems: 'center',
    gap: 10,
  },
  titleTextWrap: { flex: 1 },
  iconBadge: {
    width: 34,
    height: 34,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 16,
    fontWeight: '800',
  },
  subtitle: {
    fontSize: 11.5,
    marginTop: 1,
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
    paddingBottom: 6,
  },
  presetsRow: {
    gap: 8,
  },
  presetChip: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 8,
    paddingHorizontal: 8,
    alignItems: 'center',
  },
  presetLabel: {
    fontSize: 12,
    fontWeight: '800',
  },
  presetSub: {
    fontSize: 10.5,
    fontWeight: '600',
    marginTop: 2,
  },
  grid: { gap: 10 },
  inputGroup: { gap: 6 },
  threeCol: { gap: 8 },
  colItem: { flex: 1, gap: 6 },
  labelRow: {
    alignItems: 'center',
    gap: 5,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 999,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
  },
  smallLabel: {
    fontSize: 11,
    fontWeight: '700',
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14.5,
    fontWeight: '700',
    textAlign: 'center',
  },
  splitCard: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    gap: 8,
  },
  splitHeader: {
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  splitTitle: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  matchBtn: {
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  matchBtnText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  splitBar: {
    flexDirection: 'row',
    height: 8,
    borderRadius: 999,
    overflow: 'hidden',
  },
  splitLegend: {
    justifyContent: 'space-between',
  },
  legendText: {
    fontSize: 11,
    fontWeight: '800',
  },
  errorText: {
    fontSize: 12,
    fontWeight: '700',
  },
  saveBtn: {
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  saveBtnText: {
    fontSize: 14,
    fontWeight: '800',
  },
});
