import React, { useMemo, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Eraser,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useI18n } from '../../i18n/I18nContext';
import { SurfaceCard } from '../common/SurfaceCard';
import { ColumnEditorModal, type ColumnEditorMode } from './ColumnEditorModal';
import { TaskEditorModal, type TaskEditorMode } from './TaskEditorModal';
import { formatShortDate, getTodayISO, getWeekdayName } from '../../utils/dateUtils';
import { hasArabicText } from '../../utils/nutritionUtils';
import {
  TABLE_TYPE_META,
  type AccentColorKey,
  type PlannerTable,
  type TaskStatus,
} from '../../types/models';

const NEXT_STATUS: Record<TaskStatus, TaskStatus> = {
  not_started: 'in_progress',
  in_progress: 'finished',
  finished: 'not_started',
};

interface ClassicScheduleCardProps {
  table: PlannerTable;
  index: number;
  totalTables: number;
  onUpdateTable: (patch: Partial<Pick<PlannerTable, 'title' | 'collapsed'>>) => void;
  onMoveTable: (direction: 'up' | 'down') => void;
  onResetDates: () => void;
  onUpdateRowDate?: (rowId: string, dateISO: string) => void;
  onClearTable: () => void;
  onDeleteTable: () => void;
  onAddColumn: (name: string, color: AccentColorKey) => void;
  onUpdateColumn: (colId: string, patch: { name?: string; color?: AccentColorKey }) => void;
  onDeleteColumn: (colId: string) => void;
  onAddTask: (rowId: string, colId: string, text: string, status: TaskStatus) => void;
  onUpdateTaskText: (rowId: string, colId: string, taskId: string, text: string) => void;
  onUpdateTaskStatus: (rowId: string, colId: string, taskId: string, status: TaskStatus) => void;
  onDeleteTask: (rowId: string, colId: string, taskId: string) => void;
}

export const ClassicScheduleCard: React.FC<ClassicScheduleCardProps> = ({
  table,
  index,
  totalTables,
  onUpdateTable,
  onMoveTable,
  onResetDates,
  onUpdateRowDate,
  onClearTable,
  onDeleteTable,
  onAddColumn,
  onUpdateColumn,
  onDeleteColumn,
  onAddTask,
  onUpdateTaskText,
  onUpdateTaskStatus,
  onDeleteTask,
}) => {
  const { palette } = useTheme();
  const { isRTL, rowDirection, textAlign, t } = useI18n();

  const [renaming, setRenaming] = useState(false);
  const [titleDraft, setTitleDraft] = useState(table.title);
  const [editingDateRowId, setEditingDateRowId] = useState<string | null>(null);
  const [dateDraft, setDateDraft] = useState('');
  const [colEditor, setColEditor] = useState<ColumnEditorMode>(null);
  const [taskEditor, setTaskEditor] = useState<TaskEditorMode>(null);

  const meta = TABLE_TYPE_META.classic_schedule;
  const accent = palette.accents[meta.accentKey];
  const collapsed = Boolean(table.collapsed);
  const todayISO = getTodayISO();

  const stats = useMemo(() => {
    let total = 0;
    let done = 0;
    for (const r of table.rows) {
      for (const c of table.columns) {
        const list = r.cells[c.id] ?? [];
        total += list.length;
        done += list.filter((tk) => tk.status === 'finished').length;
      }
    }
    return { total, done };
  }, [table.rows, table.columns]);

  const confirmResetDates = () => {
    Alert.alert(
      t.planner.resetDatesTitle,
      t.planner.resetDatesBody,
      [
        { text: t.nutrition.ocr.cancelBtn, style: 'cancel' },
        {
          text: t.planner.resetDatesBtn,
          onPress: () => {
            onResetDates();
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
              () => {}
            );
          },
        },
      ]
    );
  };

  const confirmClear = () => {
    Alert.alert(
      t.planner.clearTableTitle,
      t.planner.clearTableBody.replace('{name}', table.title),
      [
        { text: t.nutrition.ocr.cancelBtn, style: 'cancel' },
        { text: t.planner.clearBtn, style: 'destructive', onPress: onClearTable },
      ]
    );
  };

  const confirmDelete = () => {
    Alert.alert(
      t.planner.deleteTableTitle,
      t.planner.deleteTableBody.replace('{name}', table.title),
      [
        { text: t.nutrition.ocr.cancelBtn, style: 'cancel' },
        { text: t.nutrition.foodForm.deleteBtn, style: 'destructive', onPress: onDeleteTable },
      ]
    );
  };

  return (
    <SurfaceCard padding={14} style={styles.card}>
      {/* Header */}
      <View style={[styles.headerRow, { flexDirection: rowDirection }]}>
        <Pressable
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            onUpdateTable({ collapsed: !collapsed });
          }}
          style={[styles.headerLeft, { flexDirection: rowDirection }]}
        >
          <View style={[styles.typeDot, { backgroundColor: accent.solid }]} />
          <View style={styles.titleCol}>
            {renaming ? (
              <TextInput
                value={titleDraft}
                onChangeText={setTitleDraft}
                onBlur={() => {
                  const clean = titleDraft.trim();
                  if (clean) onUpdateTable({ title: clean });
                  setRenaming(false);
                }}
                onSubmitEditing={() => {
                  const clean = titleDraft.trim();
                  if (clean) onUpdateTable({ title: clean });
                  setRenaming(false);
                }}
                autoFocus
                style={[
                  styles.renameInput,
                  {
                    color: palette.textPrimary,
                    borderColor: palette.borderStrong,
                    backgroundColor: palette.surface,
                  },
                ]}
              />
            ) : (
              <Text
                numberOfLines={1}
                style={[
                  styles.tableTitle,
                  {
                    color: palette.textPrimary,
                    textAlign: hasArabicText(table.title) ? 'right' : textAlign,
                  },
                ]}
              >
                {table.title}
              </Text>
            )}
            <Text style={[styles.tableMeta, { color: palette.textMuted, textAlign }]}>
              {isRTL ? meta.shortLabelAr : meta.shortLabel} · {stats.done}/{stats.total}
            </Text>
          </View>
        </Pressable>

        <View style={[styles.headerActions, { flexDirection: rowDirection }]}>
          <Pressable
            onPress={() => {
              setTitleDraft(table.title);
              setRenaming(true);
            }}
            style={[styles.iconBtn, { backgroundColor: palette.surface }]}
          >
            <Pencil size={13} color={palette.textSecondary} />
          </Pressable>
          {index > 0 && (
            <Pressable
              onPress={() => onMoveTable('up')}
              style={[styles.iconBtn, { backgroundColor: palette.surface }]}
            >
              <ArrowUp size={13} color={palette.textSecondary} />
            </Pressable>
          )}
          {index < totalTables - 1 && (
            <Pressable
              onPress={() => onMoveTable('down')}
              style={[styles.iconBtn, { backgroundColor: palette.surface }]}
            >
              <ArrowDown size={13} color={palette.textSecondary} />
            </Pressable>
          )}
          <Pressable
            onPress={() => onUpdateTable({ collapsed: !collapsed })}
            style={[styles.iconBtn, { backgroundColor: palette.surface }]}
          >
            {collapsed ? (
              <ChevronDown size={15} color={palette.textPrimary} />
            ) : (
              <ChevronUp size={15} color={palette.textPrimary} />
            )}
          </Pressable>
        </View>
      </View>

      {!collapsed && (
        <Animated.View entering={FadeIn.duration(180)} style={styles.bodyWrap}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.scrollContent}
          >
            <View style={styles.grid}>
              {/* Header Row */}
              <View style={[styles.gridRow, { flexDirection: rowDirection }]}>
                <View
                  style={[
                    styles.dateCellHeader,
                    { backgroundColor: palette.surface, borderColor: palette.border },
                  ]}
                >
                  <Text style={[styles.colHeaderText, { color: palette.textSecondary }]}>
                    {t.planner.dateColLabel}
                  </Text>
                </View>

                {table.columns.map((col) => {
                  const colAccent = palette.accents[col.color];
                  return (
                    <Pressable
                      key={col.id}
                      onPress={() => setColEditor({ kind: 'edit', column: col })}
                      style={[
                        styles.colHeaderCell,
                        {
                          backgroundColor: colAccent.softBg,
                          borderColor: colAccent.border,
                        },
                      ]}
                    >
                      <Text
                        numberOfLines={1}
                        style={[styles.colHeaderText, { color: colAccent.text }]}
                      >
                        {col.name}
                      </Text>
                    </Pressable>
                  );
                })}

                <Pressable
                  onPress={() => setColEditor({ kind: 'add' })}
                  style={[
                    styles.addColHeader,
                    { backgroundColor: palette.surface, borderColor: palette.borderStrong },
                  ]}
                >
                  <Plus size={14} color={palette.textSecondary} />
                </Pressable>
              </View>

              {/* 7 Classic Rows */}
              {table.rows.map((row) => {
                const isToday = row.date === todayISO;
                const dateLabel = row.date ? formatShortDate(row.date) : '—';
                const dayLabel =
                  row.dayLabel || (row.date ? getWeekdayName(row.date).slice(0, 3) : '');

                return (
                  <View
                    key={row.id}
                    style={[styles.gridRow, { flexDirection: rowDirection }]}
                  >
                    <Pressable
                      onPress={() => {
                        if (!onUpdateRowDate) return;
                        setDateDraft(row.date || todayISO);
                        setEditingDateRowId(row.id);
                      }}
                      style={[
                        styles.dateCell,
                        {
                          backgroundColor: isToday ? palette.primaryBg : palette.surface,
                          borderColor: isToday ? palette.primaryBg : palette.border,
                        },
                      ]}
                    >
                      {editingDateRowId === row.id ? (
                        <TextInput
                          value={dateDraft}
                          onChangeText={setDateDraft}
                          onBlur={() => {
                            const clean = dateDraft.trim();
                            if (/^\d{4}-\d{2}-\d{2}$/.test(clean) && onUpdateRowDate) {
                              onUpdateRowDate(row.id, clean);
                            }
                            setEditingDateRowId(null);
                          }}
                          onSubmitEditing={() => {
                            const clean = dateDraft.trim();
                            if (/^\d{4}-\d{2}-\d{2}$/.test(clean) && onUpdateRowDate) {
                              onUpdateRowDate(row.id, clean);
                            }
                            setEditingDateRowId(null);
                          }}
                          autoFocus
                          maxLength={10}
                          style={{
                            fontSize: 9.5,
                            fontWeight: '700',
                            color: isToday ? palette.primaryText : palette.textPrimary,
                            textAlign: 'center',
                            padding: 0,
                          }}
                        />
                      ) : (
                        <>
                          <Text
                            style={[
                              styles.dateText,
                              {
                                color: isToday
                                  ? palette.primaryText
                                  : palette.textPrimary,
                              },
                            ]}
                          >
                            {dateLabel}
                          </Text>
                          <Text
                            style={[
                              styles.dayText,
                              {
                                color: isToday
                                  ? palette.primaryText
                                  : palette.textMuted,
                              },
                            ]}
                          >
                            {isToday ? t.planner.todayTag : dayLabel}
                          </Text>
                        </>
                      )}
                    </Pressable>

                    {table.columns.map((col) => {
                      const colAccent = palette.accents[col.color];
                      const tasks = row.cells[col.id] ?? [];
                      return (
                        <View
                          key={col.id}
                          style={[
                            styles.taskCell,
                            { backgroundColor: palette.card, borderColor: palette.border },
                          ]}
                        >
                          {tasks.map((task) => {
                            const isDone = task.status === 'finished';
                            const isProg = task.status === 'in_progress';
                            return (
                              <View
                                key={task.id}
                                style={[
                                  styles.taskChip,
                                  {
                                    flexDirection: rowDirection,
                                    borderColor: isProg
                                      ? colAccent.solid
                                      : palette.border,
                                    opacity: isDone ? 0.62 : 1,
                                  },
                                ]}
                              >
                                <Pressable
                                  onPress={() => {
                                    Haptics.selectionAsync().catch(() => {});
                                    onUpdateTaskStatus(
                                      row.id,
                                      col.id,
                                      task.id,
                                      NEXT_STATUS[task.status]
                                    );
                                  }}
                                  hitSlop={4}
                                  style={[
                                    styles.statusDot,
                                    {
                                      backgroundColor: isDone
                                        ? colAccent.solid
                                        : palette.surface,
                                      borderColor: colAccent.solid,
                                    },
                                  ]}
                                >
                                  {isDone && (
                                    <Check
                                      size={9}
                                      strokeWidth={3}
                                      color={palette.primaryText}
                                    />
                                  )}
                                  {isProg && <Clock size={8} color={colAccent.solid} />}
                                </Pressable>
                                <Pressable
                                  onPress={() =>
                                    setTaskEditor({
                                      kind: 'edit',
                                      rowId: row.id,
                                      colId: col.id,
                                      columnName: col.name,
                                      task,
                                    })
                                  }
                                  style={styles.taskTextWrap}
                                >
                                  <Text
                                    numberOfLines={2}
                                    style={[
                                      styles.taskText,
                                      {
                                        color: palette.textPrimary,
                                        textDecorationLine: isDone
                                          ? 'line-through'
                                          : 'none',
                                        textAlign: hasArabicText(task.text)
                                          ? 'right'
                                          : textAlign,
                                      },
                                    ]}
                                  >
                                    {task.text}
                                  </Text>
                                </Pressable>
                              </View>
                            );
                          })}

                          <Pressable
                            onPress={() =>
                              setTaskEditor({
                                kind: 'add',
                                rowId: row.id,
                                colId: col.id,
                                columnName: col.name,
                              })
                            }
                            style={styles.addInlineBtn}
                          >
                            <Plus size={12} color={palette.textMuted} />
                          </Pressable>
                        </View>
                      );
                    })}
                  </View>
                );
              })}
            </View>
          </ScrollView>

          {/* Footer with 1-Click Reset Dates */}
          <View style={[styles.footerRow, { flexDirection: rowDirection }]}>
            <Pressable
              onPress={confirmResetDates}
              style={[
                styles.resetDatesBtn,
                {
                  flexDirection: rowDirection,
                  backgroundColor: palette.surface,
                  borderColor: palette.borderStrong,
                },
              ]}
            >
              <RotateCcw size={13} color={palette.textPrimary} />
              <Text style={[styles.resetDatesText, { color: palette.textPrimary }]}>
                {t.planner.resetDatesBtn}
              </Text>
            </Pressable>

            <View style={styles.spacer} />

            <Pressable
              onPress={confirmClear}
              style={[
                styles.footerIconBtn,
                { backgroundColor: palette.surface, borderColor: palette.border },
              ]}
            >
              <Eraser size={13} color={palette.textSecondary} />
            </Pressable>
            <Pressable
              onPress={confirmDelete}
              style={[
                styles.footerIconBtn,
                { backgroundColor: palette.surface, borderColor: palette.border },
              ]}
            >
              <Trash2 size={13} color={palette.textSecondary} />
            </Pressable>
          </View>
        </Animated.View>
      )}

      <ColumnEditorModal
        mode={colEditor}
        onClose={() => setColEditor(null)}
        onSave={(name, color) => {
          if (colEditor?.kind === 'add') {
            onAddColumn(name, color);
          } else if (colEditor?.kind === 'edit') {
            onUpdateColumn(colEditor.column.id, { name, color });
          }
        }}
        onDelete={onDeleteColumn}
      />

      <TaskEditorModal
        mode={taskEditor}
        onClose={() => setTaskEditor(null)}
        onSave={(text, status) => {
          if (!taskEditor) return;
          if (taskEditor.kind === 'add') {
            onAddTask(taskEditor.rowId, taskEditor.colId, text, status);
          } else {
            onUpdateTaskText(taskEditor.rowId, taskEditor.colId, taskEditor.task.id, text);
            onUpdateTaskStatus(taskEditor.rowId, taskEditor.colId, taskEditor.task.id, status);
          }
        }}
        onDelete={
          taskEditor?.kind === 'edit'
            ? (taskId) => onDeleteTask(taskEditor.rowId, taskEditor.colId, taskId)
            : undefined
        }
      />
    </SurfaceCard>
  );
};

const styles = StyleSheet.create({
  card: { gap: 10 },
  headerRow: { alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  headerLeft: { flex: 1, alignItems: 'center', gap: 9 },
  typeDot: { width: 10, height: 10, borderRadius: 99 },
  titleCol: { flex: 1, gap: 1 },
  tableTitle: { fontSize: 15, fontWeight: '800' },
  renameInput: {
    fontSize: 14,
    fontWeight: '700',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  tableMeta: { fontSize: 11, fontWeight: '600' },
  headerActions: { alignItems: 'center', gap: 5 },
  iconBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bodyWrap: { gap: 9 },
  scrollContent: { paddingBottom: 2 },
  grid: { gap: 6 },
  gridRow: { gap: 6, alignItems: 'stretch' },
  dateCellHeader: {
    width: 78,
    paddingVertical: 8,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  colHeaderCell: {
    width: 148,
    paddingVertical: 8,
    paddingHorizontal: 8,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addColHeader: {
    width: 40,
    borderRadius: 9,
    borderWidth: 1,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  colHeaderText: { fontSize: 11.5, fontWeight: '800' },
  dateCell: {
    width: 78,
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
  },
  dateText: { fontSize: 11, fontWeight: '800' },
  dayText: { fontSize: 9.5, fontWeight: '700' },
  taskCell: {
    width: 148,
    minHeight: 50,
    padding: 5,
    borderRadius: 10,
    borderWidth: 1,
    gap: 4,
  },
  taskChip: {
    alignItems: 'flex-start',
    gap: 5,
    paddingHorizontal: 6,
    paddingVertical: 4,
    borderRadius: 7,
    borderWidth: 1,
  },
  statusDot: {
    width: 15,
    height: 15,
    borderRadius: 4,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  taskTextWrap: { flex: 1 },
  taskText: { fontSize: 11, fontWeight: '600', lineHeight: 14 },
  addInlineBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 3,
  },
  footerRow: { alignItems: 'center', gap: 6 },
  resetDatesBtn: {
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 9,
    borderWidth: 1,
  },
  resetDatesText: { fontSize: 11.5, fontWeight: '700' },
  spacer: { flex: 1 },
  footerIconBtn: {
    width: 30,
    height: 30,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
