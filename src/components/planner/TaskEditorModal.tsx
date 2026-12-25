import React, { useEffect, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { Trash2, X } from 'lucide-react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useI18n } from '../../i18n/I18nContext';
import { AppModalShell } from '../common/AppModalShell';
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
    <AppModalShell visible={Boolean(mode)} onClose={onClose} sheetStyle={styles.sheetOuter}>
          <View style={[styles.headerRow, { flexDirection: rowDirection }]}>
            <View>
              <Text style={[styles.title, { color: palette.textPrimary }]}>
                {mode?.kind === 'add' ? t.planner.addTaskTitle : t.planner.editTaskTitle}
              </Text>
              <Text style={[styles.subtitle, { color: palette.textMuted, textAlign }]}>
                {mode?.columnName ?? ''}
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
            {mode?.kind === 'edit' && onDelete && (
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
    </AppModalShell>
  );
};

const styles = StyleSheet.create({
  sheetOuter: { gap: 11 },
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
