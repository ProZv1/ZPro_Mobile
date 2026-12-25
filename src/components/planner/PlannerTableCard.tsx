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
import Animated, {
  Easing,
  FadeIn,
  useAnimatedStyle,
  withTiming,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Eraser,
  MoreVertical,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useI18n } from '../../i18n/I18nContext';
import { SurfaceCard } from '../common/SurfaceCard';
import { ActionMenuSheet, type ActionMenuItem } from '../common/ActionMenuSheet';
import { ColumnEditorModal, type ColumnEditorMode } from './ColumnEditorModal';
import { TaskEditorModal, type TaskEditorMode } from './TaskEditorModal';
import { hasArabicText } from '../../utils/nutritionUtils';
import {
  TABLE_TYPE_META,
  type AccentColorKey,
  type PlannerTable,
  type PlannerTask,
  type TaskStatus,
} from '../../types/models';

interface PlannerTableCardProps {
  table: PlannerTable;
  index: number;
  totalTables: number;
  onUpdateTable: (
    patch: Partial<Pick<PlannerTable, 'title' | 'subtitle' | 'collapsed'>>
  ) => void;
  onMoveTable: (direction: 'up' | 'down') => void;
  onClearTable: () => void;
  onDeleteTable: () => void;
  onAddColumn: (name: string, color: AccentColorKey) => void;
  onUpdateColumn: (colId: string, patch: { name?: string; color?: AccentColorKey }) => void;
  onDeleteColumn: (colId: string) => void;
  onAddRow: () => void;
  onAddTask: (rowId: string, colId: string, text: string, status: TaskStatus) => void;
  onUpdateTaskText: (rowId: string, colId: string, taskId: string, text: string) => void;
  onUpdateTaskStatus: (rowId: string, colId: string, taskId: string, status: TaskStatus) => void;
  onDeleteTask: (rowId: string, colId: string, taskId: string) => void;
}

const NEXT_STATUS: Record<TaskStatus, TaskStatus> = {
  not_started: 'in_progress',
  in_progress: 'finished',
  finished: 'not_started',
};

const TaskRowChip: React.FC<{
  task: PlannerTask;
  accentSolid: string;
  onCycleStatus: () => void;
  onPressEdit: () => void;
}> = ({ task, accentSolid, onCycleStatus, onPressEdit }) => {
  const { palette } = useTheme();
  const { rowDirection, textAlign } = useI18n();
  const isDone = task.status === 'finished';
  const isProg = task.status === 'in_progress';

  return (
    <View
      style={[
        styles.taskItem,
        {
          flexDirection: rowDirection,
          backgroundColor: palette.card,
          borderColor: isDone
            ? palette.border
            : isProg
              ? accentSolid
              : palette.borderStrong,
          opacity: isDone ? 0.65 : 1,
        },
      ]}
    >
      <Pressable
        onPress={() => {
          Haptics.selectionAsync().catch(() => {});
          onCycleStatus();
        }}
        hitSlop={6}
        style={[
          styles.statusBox,
          {
            backgroundColor: isDone
              ? accentSolid
              : isProg
                ? palette.surface
                : palette.canvas,
            borderColor: isDone || isProg ? accentSolid : palette.borderStrong,
          },
        ]}
      >
        {isDone && <Check size={11} strokeWidth={3} color={palette.primaryText} />}
        {isProg && <Clock size={10} strokeWidth={2.5} color={accentSolid} />}
      </Pressable>

      <Pressable onPress={onPressEdit} style={styles.taskTextPress}>
        <Text
          numberOfLines={3}
          style={[
            styles.taskText,
            {
              color: isDone ? palette.textMuted : palette.textPrimary,
              textDecorationLine: isDone ? 'line-through' : 'none',
              textAlign: hasArabicText(task.text) ? 'right' : textAlign,
            },
          ]}
        >
          {task.text}
        </Text>
      </Pressable>
    </View>
  );
};

export const PlannerTableCard: React.FC<PlannerTableCardProps> = ({
  table,
  index,
  totalTables,
  onUpdateTable,
  onMoveTable,
  onClearTable,
  onDeleteTable,
  onAddColumn,
  onUpdateColumn,
  onDeleteColumn,
  onAddRow,
  onAddTask,
  onUpdateTaskText,
  onUpdateTaskStatus,
  onDeleteTask,
}) => {
  const { palette } = useTheme();
  const { isRTL, rowDirection, textAlign, t } = useI18n();

  const [renaming, setRenaming] = useState(false);
  const [titleDraft, setTitleDraft] = useState(table.title);
  const [menuOpen, setMenuOpen] = useState(false);
  const [colEditor, setColEditor] = useState<ColumnEditorMode>(null);
  const [taskEditor, setTaskEditor] = useState<TaskEditorMode>(null);

  const meta = TABLE_TYPE_META[table.type];
  const tableAccent = palette.accents[meta.accentKey];
  const collapsed = Boolean(table.collapsed);

  const stats = useMemo(() => {
    let total = 0;
    let done = 0;
    for (const row of table.rows) {
      for (const col of table.columns) {
        const tasks = row.cells[col.id] ?? [];
        total += tasks.length;
        done += tasks.filter((tk) => tk.status === 'finished').length;
      }
    }
    return {
      total,
      done,
      pct: total > 0 ? Math.round((done / total) * 100) : 0,
    };
  }, [table.rows, table.columns]);

  const barStyle = useAnimatedStyle(() => ({
    width: withTiming(`${stats.pct}%`, {
      duration: 320,
      easing: Easing.out(Easing.cubic),
    }),
  }));

  const handleRenameSubmit = () => {
    const clean = titleDraft.trim();
    if (clean) {
      onUpdateTable({ title: clean });
    }
    setRenaming(false);
  };

  const confirmClear = () => {
    Alert.alert(
      t.planner.clearTableTitle,
      t.planner.clearTableBody.replace('{name}', table.title),
      [
        { text: t.nutrition.ocr.cancelBtn, style: 'cancel' },
        {
          text: t.planner.clearBtn,
          style: 'destructive',
          onPress: onClearTable,
        },
      ]
    );
  };

  const confirmDelete = () => {
    Alert.alert(
      t.planner.deleteTableTitle,
      t.planner.deleteTableBody.replace('{name}', table.title),
      [
        { text: t.nutrition.ocr.cancelBtn, style: 'cancel' },
        {
          text: t.nutrition.foodForm.deleteBtn,
          style: 'destructive',
          onPress: onDeleteTable,
        },
      ]
    );
  };

  return (
    <SurfaceCard padding={14} style={styles.card}>
      {/* Table Header */}
      <View style={[styles.headerRow, { flexDirection: rowDirection }]}>
        <Pressable
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            onUpdateTable({ collapsed: !collapsed });
          }}
          style={[styles.headerLeft, { flexDirection: rowDirection }]}
        >
          <View
            style={[
              styles.typeDot,
              { backgroundColor: tableAccent.solid },
            ]}
          />
          <View style={styles.titleCol}>
            {renaming ? (
              <TextInput
                value={titleDraft}
                onChangeText={setTitleDraft}
                onBlur={handleRenameSubmit}
                onSubmitEditing={handleRenameSubmit}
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
              {isRTL ? meta.shortLabelAr : meta.shortLabel} · {stats.done}/{stats.total}{' '}
              ({stats.pct}%)
            </Text>
          </View>
        </Pressable>

        {/* Action Buttons (Chevron + Clean Overflow Menu) */}
        <View style={[styles.headerActions, { flexDirection: rowDirection }]}>
          <Pressable
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              setMenuOpen(true);
            }}
            hitSlop={8}
            style={[styles.iconBtn, { backgroundColor: palette.surface }]}
            accessibilityLabel={t.planner.moreOptionsLabel}
          >
            <MoreVertical size={15} color={palette.textSecondary} />
          </Pressable>
          <Pressable
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              onUpdateTable({ collapsed: !collapsed });
            }}
            hitSlop={8}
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

      {/* Completion Bar */}
      <View style={[styles.progressTrack, { backgroundColor: palette.surface }]}>
        <Animated.View
          style={[styles.progressFill, { backgroundColor: tableAccent.solid }, barStyle]}
        />
      </View>

      {!collapsed && (
        <Animated.View entering={FadeIn.duration(180)} style={styles.bodyWrap}>
          {/* Subject Columns Strip */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.colsScroll}
          >
            {table.columns.map((col) => {
              const colAccent = palette.accents[col.color];
              let colTotal = 0;
              let colDone = 0;
              for (const row of table.rows) {
                const tasks = row.cells[col.id] ?? [];
                colTotal += tasks.length;
                colDone += tasks.filter((tk) => tk.status === 'finished').length;
              }

              return (
                <View
                  key={col.id}
                  style={[
                    styles.colLane,
                    {
                      backgroundColor: palette.surface,
                      borderColor: palette.border,
                    },
                  ]}
                >
                  {/* Column Header */}
                  <Pressable
                    onPress={() => setColEditor({ kind: 'edit', column: col })}
                    style={[
                      styles.colHeader,
                      {
                        flexDirection: rowDirection,
                        borderBottomColor: colAccent.border,
                        backgroundColor: colAccent.softBg,
                      },
                    ]}
                  >
                    <View
                      style={[styles.colDot, { backgroundColor: colAccent.solid }]}
                    />
                    <Text
                      numberOfLines={1}
                      style={[styles.colTitle, { color: colAccent.text }]}
                    >
                      {col.name}
                    </Text>
                    <Text style={[styles.colCount, { color: colAccent.text }]}>
                      {colDone}/{colTotal}
                    </Text>
                  </Pressable>

                  {/* Rows inside this subject column */}
                  <View style={styles.colRows}>
                    {table.rows.map((row) => {
                      const tasks = row.cells[col.id] ?? [];
                      return (
                        <View key={row.id} style={styles.rowBucket}>
                          {table.type === 'cycle' && (
                            <Text
                              style={[
                                styles.stepLabel,
                                { color: palette.textMuted, textAlign },
                              ]}
                            >
                              {t.planner.stepPrefix} {row.date || '•'}
                            </Text>
                          )}

                          {tasks.map((task) => (
                            <TaskRowChip
                              key={task.id}
                              task={task}
                              accentSolid={colAccent.solid}
                              onCycleStatus={() =>
                                onUpdateTaskStatus(
                                  row.id,
                                  col.id,
                                  task.id,
                                  NEXT_STATUS[task.status]
                                )
                              }
                              onPressEdit={() =>
                                setTaskEditor({
                                  kind: 'edit',
                                  rowId: row.id,
                                  colId: col.id,
                                  columnName: col.name,
                                  task,
                                })
                              }
                            />
                          ))}

                          <Pressable
                            onPress={() =>
                              setTaskEditor({
                                kind: 'add',
                                rowId: row.id,
                                colId: col.id,
                                columnName: col.name,
                              })
                            }
                            style={({ pressed }) => [
                              styles.addTaskBtn,
                              {
                                flexDirection: rowDirection,
                                borderColor: palette.border,
                                opacity: pressed ? 0.72 : 1,
                              },
                            ]}
                          >
                            <Plus size={11} color={palette.textMuted} />
                            <Text style={[styles.addTaskText, { color: palette.textMuted }]}>
                              {t.planner.addTaskShort}
                            </Text>
                          </Pressable>
                        </View>
                      );
                    })}
                  </View>
                </View>
              );
            })}

            {/* Add Subject Column Tile */}
            <Pressable
              onPress={() => setColEditor({ kind: 'add' })}
              style={[
                styles.addColTile,
                {
                  backgroundColor: palette.surface,
                  borderColor: palette.borderStrong,
                },
              ]}
            >
              <Plus size={18} color={palette.textSecondary} />
              <Text style={[styles.addColText, { color: palette.textSecondary }]}>
                {t.planner.addColumnShort}
              </Text>
            </Pressable>
          </ScrollView>

          {/* Table Footer Actions (Add Step for cycle tables only) */}
          {table.type === 'cycle' && (
            <View style={[styles.footerRow, { flexDirection: rowDirection }]}>
              <Pressable
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  onAddRow();
                }}
                style={[
                  styles.footerBtn,
                  {
                    flexDirection: rowDirection,
                    backgroundColor: palette.surface,
                    borderColor: palette.border,
                  },
                ]}
              >
                <Plus size={13} color={palette.textPrimary} />
                <Text style={[styles.footerBtnText, { color: palette.textPrimary }]}>
                  {t.planner.addStepBtn}
                </Text>
              </Pressable>
            </View>
          )}
        </Animated.View>
      )}

      <ActionMenuSheet
        visible={menuOpen}
        title={table.title}
        subtitle={`${isRTL ? meta.shortLabelAr : meta.shortLabel} · ${stats.done}/${stats.total} (${stats.pct}%)`}
        onClose={() => setMenuOpen(false)}
        items={[
          {
            id: 'rename',
            label: t.planner.renameTableLabel,
            Icon: Pencil,
            onPress: () => {
              setTitleDraft(table.title);
              setRenaming(true);
            },
          },
          ...(index > 0
            ? [
                {
                  id: 'up',
                  label: t.planner.moveUpLabel,
                  Icon: ArrowUp,
                  onPress: () => onMoveTable('up'),
                } satisfies ActionMenuItem,
              ]
            : []),
          ...(index < totalTables - 1
            ? [
                {
                  id: 'down',
                  label: t.planner.moveDownLabel,
                  Icon: ArrowDown,
                  onPress: () => onMoveTable('down'),
                } satisfies ActionMenuItem,
              ]
            : []),
          {
            id: 'clear',
            label: t.planner.clearBtn,
            Icon: Eraser,
            onPress: confirmClear,
          },
          {
            id: 'delete',
            label: t.nutrition.foodForm.deleteBtn,
            Icon: Trash2,
            destructive: true,
            onPress: confirmDelete,
          },
        ]}
      />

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
  progressTrack: { height: 5, borderRadius: 99, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 99 },
  bodyWrap: { gap: 10 },
  colsScroll: { gap: 9, paddingBottom: 2 },
  colLane: {
    width: 206,
    borderRadius: 13,
    borderWidth: 1,
    overflow: 'hidden',
  },
  colHeader: {
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderBottomWidth: 1,
  },
  colDot: { width: 7, height: 7, borderRadius: 99 },
  colTitle: { flex: 1, fontSize: 12.5, fontWeight: '800' },
  colCount: { fontSize: 10.5, fontWeight: '800' },
  colRows: { padding: 8, gap: 8 },
  rowBucket: { gap: 5 },
  stepLabel: { fontSize: 10, fontWeight: '800', letterSpacing: 0.3 },
  taskItem: {
    alignItems: 'flex-start',
    gap: 7,
    paddingHorizontal: 8,
    paddingVertical: 7,
    borderRadius: 9,
    borderWidth: 1,
  },
  statusBox: {
    width: 18,
    height: 18,
    borderRadius: 5,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  taskTextPress: { flex: 1 },
  taskText: { fontSize: 12, fontWeight: '600', lineHeight: 16 },
  addTaskBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderStyle: 'dashed',
  },
  addTaskText: { fontSize: 10.5, fontWeight: '700' },
  addColTile: {
    width: 84,
    minHeight: 120,
    borderRadius: 13,
    borderWidth: 1,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 8,
  },
  addColText: { fontSize: 11, fontWeight: '700', textAlign: 'center' },
  footerRow: { alignItems: 'center', gap: 6 },
  footerBtn: {
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 9,
    borderWidth: 1,
  },
  footerBtnText: { fontSize: 11.5, fontWeight: '700' },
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
