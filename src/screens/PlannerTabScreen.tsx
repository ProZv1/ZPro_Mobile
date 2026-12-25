import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { LayoutGrid, Plus } from 'lucide-react-native';
import { useTheme } from '../theme/ThemeContext';
import { useI18n } from '../i18n/I18nContext';
import { useAppData } from '../context/AppDataContext';
import { SurfaceCard } from '../components/common/SurfaceCard';
import { PlannerTableCard } from '../components/planner/PlannerTableCard';
import { RollingDeadlinesCard } from '../components/planner/RollingDeadlinesCard';
import { ClassicScheduleCard } from '../components/planner/ClassicScheduleCard';
import { AddTableModal } from '../components/planner/AddTableModal';

export const PlannerTabScreen: React.FC = () => {
  const { palette } = useTheme();
  const { rowDirection, textAlign, t } = useI18n();
  const {
    state,
    addTable,
    updateTable,
    moveTable,
    deleteTable,
    clearTableContent,
    resetClassicScheduleTable,
    addColumn,
    updateColumn,
    deleteColumn,
    addRow,
    updateRowDate,
    addTask,
    updateTaskText,
    updateTaskStatus,
    deleteTask,
    addEventTagChoice,
    deleteEventTagChoice,
    toggleCellEventChoice,
    updateCellEventStatus,
    deleteCellEventEntry,
  } = useAppData();

  const [addOpen, setAddOpen] = useState(false);

  const summary = useMemo(() => {
    let totalItems = 0;
    let doneItems = 0;
    for (const tbl of state.tables) {
      for (const r of tbl.rows) {
        for (const c of tbl.columns) {
          if (tbl.type === 'rolling_deadlines') {
            const evs = r.eventCells?.[c.id] ?? [];
            totalItems += evs.length;
            doneItems += evs.filter((ev) => ev.status === 'finished').length;
          } else {
            const list = r.cells[c.id] ?? [];
            totalItems += list.length;
            doneItems += list.filter((tk) => tk.status === 'finished').length;
          }
        }
      }
    }
    return { tablesCount: state.tables.length, totalItems, doneItems };
  }, [state.tables]);

  return (
    <View style={[styles.screen, { backgroundColor: palette.canvas }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Planner Header & Summary Card */}
        <SurfaceCard padding={14} style={styles.headerCard}>
          <View style={[styles.headerRow, { flexDirection: rowDirection }]}>
            <View style={styles.headerTextCol}>
              <View style={[styles.titleRow, { flexDirection: rowDirection }]}>
                <LayoutGrid size={16} color={palette.textPrimary} />
                <Text style={[styles.title, { color: palette.textPrimary }]}>
                  {t.planner.screenTitle}
                </Text>
              </View>
              <Text style={[styles.subtitle, { color: palette.textSecondary, textAlign }]}>
                {summary.tablesCount} {t.planner.activeTablesLabel} ·{' '}
                {summary.doneItems}/{summary.totalItems}{' '}
                {t.planner.tasksDoneLabel}
              </Text>
            </View>

            <Pressable
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                setAddOpen(true);
              }}
              style={({ pressed }) => [
                styles.addBtn,
                {
                  flexDirection: rowDirection,
                  backgroundColor: palette.primaryBg,
                  opacity: pressed ? 0.8 : 1,
                },
              ]}
            >
              <Plus size={15} strokeWidth={2.5} color={palette.primaryText} />
              <Text style={[styles.addBtnText, { color: palette.primaryText }]}>
                {t.planner.newTableBtn}
              </Text>
            </Pressable>
          </View>
        </SurfaceCard>

        {/* All 4 Study Table Types Live */}
        {state.tables.length === 0 ? (
          <SurfaceCard padding={20} style={styles.emptyCard}>
            <Text style={[styles.emptyTitle, { color: palette.textPrimary }]}>
              {t.planner.emptyTitle}
            </Text>
            <Text style={[styles.emptyDesc, { color: palette.textSecondary }]}>
              {t.planner.emptyDesc}
            </Text>
          </SurfaceCard>
        ) : (
          state.tables.map((table, idx) => {
            if (table.type === 'rolling_deadlines') {
              return (
                <RollingDeadlinesCard
                  key={table.id}
                  table={table}
                  eventTagChoices={state.eventTagChoices}
                  index={idx}
                  totalTables={state.tables.length}
                  onUpdateTable={(patch) => updateTable(table.id, patch)}
                  onMoveTable={(dir) => moveTable(table.id, dir)}
                  onClearTable={() => clearTableContent(table.id)}
                  onDeleteTable={() => deleteTable(table.id)}
                  onAddColumn={(name, color) => addColumn(table.id, name, color)}
                  onUpdateColumn={(colId, patch) => updateColumn(table.id, colId, patch)}
                  onDeleteColumn={(colId) => deleteColumn(table.id, colId)}
                  onToggleCellEventChoice={(rowId, colId, choiceId) =>
                    toggleCellEventChoice(table.id, rowId, colId, choiceId)
                  }
                  onUpdateCellEventStatus={(rowId, colId, entryId, status) =>
                    updateCellEventStatus(table.id, rowId, colId, entryId, status)
                  }
                  onDeleteCellEventEntry={(rowId, colId, entryId) =>
                    deleteCellEventEntry(table.id, rowId, colId, entryId)
                  }
                  onAddEventTagChoice={addEventTagChoice}
                  onDeleteEventTagChoice={deleteEventTagChoice}
                />
              );
            }

            if (table.type === 'classic_schedule') {
              return (
                <ClassicScheduleCard
                  key={table.id}
                  table={table}
                  index={idx}
                  totalTables={state.tables.length}
                  onUpdateTable={(patch) => updateTable(table.id, patch)}
                  onMoveTable={(dir) => moveTable(table.id, dir)}
                  onResetDates={() => resetClassicScheduleTable(table.id)}
                  onUpdateRowDate={(rowId, dateISO) =>
                    updateRowDate(table.id, rowId, dateISO)
                  }
                  onClearTable={() => clearTableContent(table.id)}
                  onDeleteTable={() => deleteTable(table.id)}
                  onAddColumn={(name, color) => addColumn(table.id, name, color)}
                  onUpdateColumn={(colId, patch) => updateColumn(table.id, colId, patch)}
                  onDeleteColumn={(colId) => deleteColumn(table.id, colId)}
                  onAddTask={(rowId, colId, text, status) =>
                    addTask(table.id, rowId, colId, text, status)
                  }
                  onUpdateTaskText={(rowId, colId, taskId, text) =>
                    updateTaskText(table.id, rowId, colId, taskId, text)
                  }
                  onUpdateTaskStatus={(rowId, colId, taskId, status) =>
                    updateTaskStatus(table.id, rowId, colId, taskId, status)
                  }
                  onDeleteTask={(rowId, colId, taskId) =>
                    deleteTask(table.id, rowId, colId, taskId)
                  }
                />
              );
            }

            return (
              <PlannerTableCard
                key={table.id}
                table={table}
                index={idx}
                totalTables={state.tables.length}
                onUpdateTable={(patch) => updateTable(table.id, patch)}
                onMoveTable={(dir) => moveTable(table.id, dir)}
                onClearTable={() => clearTableContent(table.id)}
                onDeleteTable={() => deleteTable(table.id)}
                onAddColumn={(name, color) => addColumn(table.id, name, color)}
                onUpdateColumn={(colId, patch) => updateColumn(table.id, colId, patch)}
                onDeleteColumn={(colId) => deleteColumn(table.id, colId)}
                onAddRow={() => addRow(table.id)}
                onAddTask={(rowId, colId, text, status) =>
                  addTask(table.id, rowId, colId, text, status)
                }
                onUpdateTaskText={(rowId, colId, taskId, text) =>
                  updateTaskText(table.id, rowId, colId, taskId, text)
                }
                onUpdateTaskStatus={(rowId, colId, taskId, status) =>
                  updateTaskStatus(table.id, rowId, colId, taskId, status)
                }
                onDeleteTask={(rowId, colId, taskId) =>
                  deleteTask(table.id, rowId, colId, taskId)
                }
              />
            );
          })
        )}
      </ScrollView>

      <AddTableModal
        visible={addOpen}
        onClose={() => setAddOpen(false)}
        onCreateTable={addTable}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scrollContent: {
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 124,
    gap: 12,
  },
  headerCard: { gap: 8 },
  headerRow: { alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  headerTextCol: { flex: 1, gap: 3 },
  titleRow: { alignItems: 'center', gap: 7 },
  title: { fontSize: 16, fontWeight: '800' },
  subtitle: { fontSize: 12, fontWeight: '600' },
  addBtn: {
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 11,
  },
  addBtnText: { fontSize: 12.5, fontWeight: '800' },
  emptyCard: { alignItems: 'center', gap: 6 },
  emptyTitle: { fontSize: 15, fontWeight: '800' },
  emptyDesc: { fontSize: 12.5, textAlign: 'center' },
});
