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
import {
  EventTagPickerModal,
  type EventCellTarget,
} from './EventTagPickerModal';
import { formatShortDate, getTodayISO, getWeekdayName } from '../../utils/dateUtils';
import { hasArabicText } from '../../utils/nutritionUtils';
import {
  TABLE_TYPE_META,
  type AccentColorKey,
  type EventTagChoice,
  type PlannerTable,
  type TaskStatus,
} from '../../types/models';

interface RollingDeadlinesCardProps {
  table: PlannerTable;
  eventTagChoices: EventTagChoice[];
  index: number;
  totalTables: number;
  onUpdateTable: (patch: Partial<Pick<PlannerTable, 'title' | 'collapsed'>>) => void;
  onMoveTable: (direction: 'up' | 'down') => void;
  onClearTable: () => void;
  onDeleteTable: () => void;
  onAddColumn: (name: string, color: AccentColorKey) => void;
  onUpdateColumn: (colId: string, patch: { name?: string; color?: AccentColorKey }) => void;
  onDeleteColumn: (colId: string) => void;
  onToggleCellEventChoice: (rowId: string, colId: string, choiceId: string) => void;
  onUpdateCellEventStatus: (
    rowId: string,
    colId: string,
    entryId: string,
    status: TaskStatus
  ) => void;
  onDeleteCellEventEntry: (rowId: string, colId: string, entryId: string) => void;
  onAddEventTagChoice: (label: string, color: AccentColorKey) => void;
  onDeleteEventTagChoice: (choiceId: string) => void;
}

export const RollingDeadlinesCard: React.FC<RollingDeadlinesCardProps> = ({
  table,
  eventTagChoices,
  index,
  totalTables,
  onUpdateTable,
  onMoveTable,
  onClearTable,
  onDeleteTable,
  onAddColumn,
  onUpdateColumn,
  onDeleteColumn,
  onToggleCellEventChoice,
  onUpdateCellEventStatus,
  onDeleteCellEventEntry,
  onAddEventTagChoice,
  onDeleteEventTagChoice,
}) => {
  const { palette } = useTheme();
  const { isRTL, rowDirection, textAlign, t } = useI18n();

  const [renaming, setRenaming] = useState(false);
  const [titleDraft, setTitleDraft] = useState(table.title);
  const [menuOpen, setMenuOpen] = useState(false);
  const [colEditor, setColEditor] = useState<ColumnEditorMode>(null);
  const [pickerTarget, setPickerTarget] = useState<EventCellTarget | null>(null);

  const meta = TABLE_TYPE_META.rolling_deadlines;
  const accent = palette.accents[meta.accentKey];
  const collapsed = Boolean(table.collapsed);
  const todayISO = getTodayISO();

  const choiceMap = useMemo(
    () => new Map(eventTagChoices.map((c) => [c.id, c])),
    [eventTagChoices]
  );

  const eventCount = useMemo(() => {
    let total = 0;
    for (const r of table.rows) {
      for (const c of table.columns) {
        total += (r.eventCells?.[c.id] ?? []).length;
      }
    }
    return total;
  }, [table.rows, table.columns]);

  const activeEntries = useMemo(() => {
    if (!pickerTarget) return [];
    const row = table.rows.find((r) => r.id === pickerTarget.rowId);
    return row?.eventCells?.[pickerTarget.colId] ?? [];
  }, [pickerTarget, table.rows]);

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
              {isRTL ? meta.shortLabelAr : meta.shortLabel} · {eventCount}{' '}
              {t.planner.eventsLabel}
            </Text>
          </View>
        </Pressable>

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

              {/* 7 Rolling Day Rows */}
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
                    <View
                      style={[
                        styles.dateCell,
                        {
                          backgroundColor: isToday ? palette.primaryBg : palette.surface,
                          borderColor: isToday ? palette.primaryBg : palette.border,
                        },
                      ]}
                    >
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
                    </View>

                    {table.columns.map((col) => {
                      const entries = row.eventCells?.[col.id] ?? [];
                      return (
                        <Pressable
                          key={col.id}
                          onPress={() =>
                            setPickerTarget({
                              rowId: row.id,
                              colId: col.id,
                              dateLabel,
                              columnName: col.name,
                            })
                          }
                          style={[
                            styles.eventCell,
                            {
                              backgroundColor: palette.card,
                              borderColor: palette.border,
                            },
                          ]}
                        >
                          {entries.length === 0 ? (
                            <Plus size={13} color={palette.textMuted} />
                          ) : (
                            <View style={styles.tagStack}>
                              {entries.map((entry) => {
                                const choice = choiceMap.get(entry.choiceId);
                                if (!choice) return null;
                                const tagAccent = palette.accents[choice.color];
                                const isDone = entry.status === 'finished';
                                return (
                                  <View
                                    key={entry.id}
                                    style={[
                                      styles.eventTag,
                                      {
                                        backgroundColor: isDone
                                          ? palette.surface
                                          : tagAccent.softBg,
                                        borderColor: tagAccent.border,
                                        opacity: isDone ? 0.6 : 1,
                                      },
                                    ]}
                                  >
                                    {isDone && (
                                      <Check size={9} strokeWidth={3} color={tagAccent.text} />
                                    )}
                                    <Text
                                      numberOfLines={1}
                                      style={[
                                        styles.eventTagText,
                                        {
                                          color: tagAccent.text,
                                          textDecorationLine: isDone
                                            ? 'line-through'
                                            : 'none',
                                        },
                                      ]}
                                    >
                                      {choice.label}
                                    </Text>
                                  </View>
                                );
                              })}
                            </View>
                          )}
                        </Pressable>
                      );
                    })}
                  </View>
                );
              })}
            </View>
          </ScrollView>

          <View style={[styles.footerRow, { flexDirection: rowDirection }]}>
            <Text style={[styles.footerHint, { color: palette.textMuted }]}>
              {t.planner.rollingHint}
            </Text>
          </View>
        </Animated.View>
      )}

      <ActionMenuSheet
        visible={menuOpen}
        title={table.title}
        subtitle={`${isRTL ? meta.shortLabelAr : meta.shortLabel} · ${eventCount} ${t.planner.eventsLabel}`}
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

      <EventTagPickerModal
        target={pickerTarget}
        choices={eventTagChoices}
        entries={activeEntries}
        onClose={() => setPickerTarget(null)}
        onToggleChoice={(choiceId) => {
          if (!pickerTarget) return;
          onToggleCellEventChoice(pickerTarget.rowId, pickerTarget.colId, choiceId);
        }}
        onUpdateEntryStatus={(entryId, status) => {
          if (!pickerTarget) return;
          onUpdateCellEventStatus(pickerTarget.rowId, pickerTarget.colId, entryId, status);
        }}
        onDeleteEntry={(entryId) => {
          if (!pickerTarget) return;
          onDeleteCellEventEntry(pickerTarget.rowId, pickerTarget.colId, entryId);
        }}
        onAddCustomChoice={onAddEventTagChoice}
        onDeleteCustomChoice={onDeleteEventTagChoice}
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
    width: 118,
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
  eventCell: {
    width: 118,
    minHeight: 48,
    padding: 6,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tagStack: { width: '100%', gap: 4 },
  eventTag: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
  },
  eventTagText: { fontSize: 10.5, fontWeight: '700' },
  footerRow: { alignItems: 'center', gap: 6 },
  footerHint: { fontSize: 11, fontWeight: '600' },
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
