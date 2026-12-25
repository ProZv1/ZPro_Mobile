import React, { useEffect, useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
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
import type { AccentColorKey, PlannerColumn } from '../../types/models';

const ACCENT_KEYS: AccentColorKey[] = [
  'coral',
  'teal',
  'amber',
  'sky',
  'violet',
  'emerald',
  'pink',
  'orange',
  'slate',
];

export type ColumnEditorMode =
  | { kind: 'add' }
  | { kind: 'edit'; column: PlannerColumn }
  | null;

interface ColumnEditorModalProps {
  mode: ColumnEditorMode;
  onClose: () => void;
  onSave: (name: string, color: AccentColorKey) => void;
  onDelete?: (colId: string) => void;
}

export const ColumnEditorModal: React.FC<ColumnEditorModalProps> = ({
  mode,
  onClose,
  onSave,
  onDelete,
}) => {
  const { palette } = useTheme();
  const { isRTL, rowDirection, textAlign, t } = useI18n();
  const insets = useSafeAreaInsets();

  const [name, setName] = useState('');
  const [color, setColor] = useState<AccentColorKey>('teal');

  useEffect(() => {
    if (!mode) return;
    if (mode.kind === 'edit') {
      setName(mode.column.name);
      setColor(mode.column.color);
    } else {
      setName('');
      setColor('teal');
    }
  }, [mode]);

  if (!mode) return null;

  const handleSave = () => {
    const clean = name.trim();
    if (!clean) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
      () => {}
    );
    onSave(clean, color);
    onClose();
  };

  const handleDelete = () => {
    if (mode.kind !== 'edit' || !onDelete) return;
    Alert.alert(
      t.planner.deleteColumnTitle,
      t.planner.deleteColumnBody.replace('{name}', mode.column.name),
      [
        { text: t.nutrition.ocr.cancelBtn, style: 'cancel' },
        {
          text: t.nutrition.foodForm.deleteBtn,
          style: 'destructive',
          onPress: () => {
            onDelete(mode.column.id);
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
              {mode.kind === 'add'
                ? t.planner.addColumnTitle
                : t.planner.editColumnTitle}
            </Text>
            <Pressable onPress={onClose} hitSlop={8}>
              <X size={18} color={palette.textSecondary} />
            </Pressable>
          </View>

          <TextInput
            value={name}
            onChangeText={setName}
            placeholder={t.planner.columnNamePlaceholder}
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
            {t.planner.columnAccentLabel}
          </Text>

          <View style={[styles.swatchesRow, { flexDirection: rowDirection }]}>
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
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    paddingHorizontal: 16,
    paddingTop: 10,
    gap: 12,
  },
  handle: { width: 40, height: 4, borderRadius: 99, alignSelf: 'center' },
  headerRow: { alignItems: 'center', justifyContent: 'space-between' },
  title: { fontSize: 16, fontWeight: '800' },
  input: {
    borderWidth: 1,
    borderRadius: 11,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    fontWeight: '600',
  },
  label: { fontSize: 12, fontWeight: '700' },
  swatchesRow: { flexWrap: 'wrap', gap: 10 },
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
