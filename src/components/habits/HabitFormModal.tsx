import React, { useEffect, useState } from 'react';
import {
  Alert,
  Modal,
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
import { Check, Trash2, X } from 'lucide-react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useI18n } from '../../i18n/I18nContext';
import type { AccentColorKey, Habit } from '../../types/models';

const ACCENT_KEYS: AccentColorKey[] = [
  'emerald',
  'teal',
  'sky',
  'violet',
  'amber',
  'coral',
  'pink',
  'orange',
  'slate',
];

export type HabitFormMode =
  | { kind: 'create' }
  | { kind: 'edit'; habit: Habit }
  | null;

interface HabitFormModalProps {
  mode: HabitFormMode;
  onClose: () => void;
  onSave: (payload: {
    name: string;
    category: string;
    color: AccentColorKey;
    frequency: 'daily' | 'weekly';
    weeklyTarget: number;
  }) => void;
  onDelete?: (habitId: string) => void;
}

export const HabitFormModal: React.FC<HabitFormModalProps> = ({
  mode,
  onClose,
  onSave,
  onDelete,
}) => {
  const { palette } = useTheme();
  const { isRTL, rowDirection, textAlign, t } = useI18n();
  const insets = useSafeAreaInsets();

  const [name, setName] = useState('');
  const [category, setCategory] = useState('Study');
  const [color, setColor] = useState<AccentColorKey>('emerald');
  const [frequency, setFrequency] = useState<'daily' | 'weekly'>('daily');
  const [weeklyTarget, setWeeklyTarget] = useState(7);

  useEffect(() => {
    if (!mode) return;
    if (mode.kind === 'edit') {
      setName(mode.habit.name);
      setCategory(mode.habit.category);
      setColor(mode.habit.color);
      setFrequency(mode.habit.frequency);
      setWeeklyTarget(mode.habit.weeklyTarget);
    } else {
      setName('');
      setCategory('Study');
      setColor('emerald');
      setFrequency('daily');
      setWeeklyTarget(7);
    }
  }, [mode]);

  if (!mode) return null;

  const handleSave = () => {
    const clean = name.trim();
    if (!clean) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
      () => {}
    );
    onSave({
      name: clean,
      category: category.trim() || 'General',
      color,
      frequency,
      weeklyTarget: frequency === 'daily' ? 7 : Math.max(1, Math.min(7, weeklyTarget)),
    });
    onClose();
  };

  const handleDelete = () => {
    if (mode.kind !== 'edit' || !onDelete) return;
    Alert.alert(
      t.habits.deleteTitle,
      t.habits.deleteBody.replace('{name}', mode.habit.name),
      [
        { text: t.nutrition.ocr.cancelBtn, style: 'cancel' },
        {
          text: t.nutrition.foodForm.deleteBtn,
          style: 'destructive',
          onPress: () => {
            onDelete(mode.habit.id);
            onClose();
          },
        },
      ]
    );
  };

  return (
    <Modal visible transparent animationType="none" onRequestClose={onClose}>
      <Animated.View
        entering={FadeIn.duration(150)}
        exiting={FadeOut.duration(130)}
        style={[styles.backdrop, { backgroundColor: palette.overlay }]}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <Animated.View
          entering={SlideInDown.springify().damping(22).stiffness(240)}
          exiting={SlideOutDown.duration(170)}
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
            <Text style={[styles.title, { color: palette.textPrimary }]}>
              {mode.kind === 'create' ? t.habits.createTitle : t.habits.editTitle}
            </Text>
            <Pressable onPress={onClose} hitSlop={8}>
              <X size={18} color={palette.textSecondary} />
            </Pressable>
          </View>

          <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
            <Text style={[styles.label, { color: palette.textSecondary, textAlign }]}>
              {t.habits.nameLabel}
            </Text>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder={t.habits.namePlaceholder}
              placeholderTextColor={palette.textMuted}
              autoFocus
              style={[
                styles.input,
                {
                  backgroundColor: palette.surface,
                  borderColor: palette.borderStrong,
                  color: palette.textPrimary,
                  textAlign: isRTL ? 'right' : 'left',
                },
              ]}
            />

            <Text style={[styles.label, { color: palette.textSecondary, textAlign }]}>
              {t.habits.categoryLabel}
            </Text>
            <TextInput
              value={category}
              onChangeText={setCategory}
              placeholder={t.habits.categoryPlaceholder}
              placeholderTextColor={palette.textMuted}
              style={[
                styles.input,
                {
                  backgroundColor: palette.surface,
                  borderColor: palette.borderStrong,
                  color: palette.textPrimary,
                  textAlign: isRTL ? 'right' : 'left',
                },
              ]}
            />

            <Text style={[styles.label, { color: palette.textSecondary, textAlign }]}>
              {t.habits.frequencyLabel}
            </Text>
            <View style={[styles.freqRow, { flexDirection: rowDirection }]}>
              {(['daily', 'weekly'] as const).map((freq) => {
                const active = frequency === freq;
                return (
                  <Pressable
                    key={freq}
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      setFrequency(freq);
                    }}
                    style={[
                      styles.freqBtn,
                      {
                        backgroundColor: active ? palette.primaryBg : palette.surface,
                        borderColor: active ? palette.primaryBg : palette.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.freqText,
                        { color: active ? palette.primaryText : palette.textPrimary },
                      ]}
                    >
                      {freq === 'daily' ? t.habits.freqDaily : t.habits.freqWeekly}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {frequency === 'weekly' && (
              <View style={styles.targetBlock}>
                <Text style={[styles.label, { color: palette.textSecondary, textAlign }]}>
                  {t.habits.weeklyTargetLabel}: {weeklyTarget}
                </Text>
                <View style={[styles.targetRow, { flexDirection: rowDirection }]}>
                  {[1, 2, 3, 4, 5, 6, 7].map((n) => {
                    const active = weeklyTarget === n;
                    return (
                      <Pressable
                        key={n}
                        onPress={() => setWeeklyTarget(n)}
                        style={[
                          styles.targetChip,
                          {
                            backgroundColor: active
                              ? palette.primaryBg
                              : palette.surface,
                            borderColor: active ? palette.primaryBg : palette.border,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.targetText,
                            {
                              color: active
                                ? palette.primaryText
                                : palette.textPrimary,
                            },
                          ]}
                        >
                          {n}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            )}

            <Text style={[styles.label, { color: palette.textSecondary, textAlign }]}>
              {t.habits.accentLabel}
            </Text>
            <View style={[styles.swatchRow, { flexDirection: rowDirection }]}>
              {ACCENT_KEYS.map((key) => {
                const token = palette.accents[key];
                const active = color === key;
                return (
                  <Pressable
                    key={key}
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      setColor(key);
                    }}
                    style={[
                      styles.swatch,
                      {
                        backgroundColor: token.solid,
                        borderColor: active ? palette.textPrimary : 'transparent',
                        borderWidth: active ? 2.5 : 0,
                      },
                    ]}
                  >
                    {active && (
                      <Check size={14} strokeWidth={3} color={palette.primaryText} />
                    )}
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>

          <View style={[styles.actionsRow, { flexDirection: rowDirection }]}>
            {mode.kind === 'edit' && onDelete && (
              <Pressable
                onPress={handleDelete}
                style={[
                  styles.deleteBtn,
                  {
                    backgroundColor: palette.surface,
                    borderColor: palette.borderStrong,
                  },
                ]}
              >
                <Trash2 size={15} color={palette.textPrimary} />
              </Pressable>
            )}
            <Pressable
              onPress={handleSave}
              style={[styles.saveBtn, { backgroundColor: palette.primaryBg }]}
            >
              <Text style={[styles.saveText, { color: palette.primaryText }]}>
                {t.planner.saveBtn}
              </Text>
            </Pressable>
          </View>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    maxHeight: '86%',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    paddingHorizontal: 16,
    paddingTop: 10,
    gap: 10,
  },
  handle: { width: 40, height: 4, borderRadius: 99, alignSelf: 'center' },
  headerRow: { alignItems: 'center', justifyContent: 'space-between' },
  title: { fontSize: 16, fontWeight: '800' },
  scroll: { maxHeight: 420 },
  scrollContent: { gap: 10, paddingBottom: 8 },
  label: { fontSize: 12, fontWeight: '700' },
  input: {
    borderWidth: 1,
    borderRadius: 11,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13.5,
    fontWeight: '600',
  },
  freqRow: { gap: 8 },
  freqBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  freqText: { fontSize: 12.5, fontWeight: '800' },
  targetBlock: { gap: 6 },
  targetRow: { gap: 6 },
  targetChip: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
    borderRadius: 9,
    borderWidth: 1,
  },
  targetText: { fontSize: 12.5, fontWeight: '800' },
  swatchRow: { flexWrap: 'wrap', gap: 10 },
  swatch: {
    width: 34,
    height: 34,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionsRow: { gap: 8, marginTop: 2 },
  deleteBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 12,
  },
  saveText: { fontSize: 13.5, fontWeight: '800' },
});
