import React, { useEffect, useState } from 'react';
import {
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
import { Trash2, X } from 'lucide-react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useI18n } from '../../i18n/I18nContext';
import type { PlannerTask, TaskStatus } from '../../types/models';

export type TaskEditorMode =
  | { kind: 'add'; rowId: string; colId: string; columnName: string }
  | { kind: 'edit'; rowId: string; colId: string; columnName: string; task: PlannerTask }
  | null;

interface TaskEditorModalProps {
  mode: TaskEditorMode;
  onClose: () => void;
  onSave: (text: string, status: TaskStatus) => void;
  onDelete?: (taskId: string) => void;
}

const STATUS_OPTIONS: TaskStatus[] = ['not_started', 'in_progress', 'finished'];

export const TaskEditorModal: React.FC<TaskEditorModalProps> = ({
  mode,
  onClose,
  onSave,
  onDelete,
}) => {
  const { palette } = useTheme();
  const { isRTL, rowDirection, textAlign, t } = useI18n();
  const insets = useSafeAreaInsets();

  const [text, setText] = useState('');
  const [status, setStatus] = useState<TaskStatus>('not_started');

  useEffect(() => {
    if (!mode) return;
    if (mode.kind === 'edit') {
      setText(mode.task.text);
      setStatus(mode.task.status);
    } else {
      setText('');
      setStatus('not_started');
    }
  }, [mode]);

  if (!mode) return null;

  const handleSave = () => {
    const clean = text.trim();
    if (!clean) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
      () => {}
    );
    onSave(clean, status);
    onClose();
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
            <View>
              <Text style={[styles.title, { color: palette.textPrimary }]}>
                {mode.kind === 'add' ? t.planner.addTaskTitle : t.planner.editTaskTitle}
              </Text>
              <Text style={[styles.subtitle, { color: palette.textMuted, textAlign }]}>
                {mode.columnName}
              </Text>
            </View>
            <Pressable onPress={onClose} hitSlop={8}>
              <X size={18} color={palette.textSecondary} />
            </Pressable>
          </View>

          <TextInput
            value={text}
            onChangeText={setText}
            multiline
            placeholder={t.planner.taskPlaceholder}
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
            {t.planner.statusLabel}
          </Text>

          <View style={[styles.statusRow, { flexDirection: rowDirection }]}>
            {STATUS_OPTIONS.map((st) => {
              const active = status === st;
              return (
                <Pressable
                  key={st}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    setStatus(st);
                  }}
                  style={[
                    styles.statusChip,
                    {
                      backgroundColor: active ? palette.primaryBg : palette.surface,
                      borderColor: active ? palette.primaryBg : palette.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.statusText,
                      { color: active ? palette.primaryText : palette.textPrimary },
                    ]}
                  >
                    {t.planner.statuses[st]}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={[styles.actionsRow, { flexDirection: rowDirection }]}>
            {mode.kind === 'edit' && onDelete && (
              <Pressable
                onPress={() => {
                  onDelete(mode.task.id);
                  onClose();
                }}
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
    gap: 11,
  },
  handle: { width: 40, height: 4, borderRadius: 99, alignSelf: 'center' },
  headerRow: { alignItems: 'center', justifyContent: 'space-between' },
  title: { fontSize: 16, fontWeight: '800' },
  subtitle: { fontSize: 11.5, fontWeight: '600' },
  input: {
    minHeight: 74,
    borderWidth: 1,
    borderRadius: 11,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13.5,
    fontWeight: '600',
    textAlignVertical: 'top',
  },
  label: { fontSize: 12, fontWeight: '700' },
  statusRow: { gap: 7 },
  statusChip: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
  },
  statusText: { fontSize: 11.5, fontWeight: '800' },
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
