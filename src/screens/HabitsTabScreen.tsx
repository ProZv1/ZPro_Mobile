import React, { useCallback, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import {
  ArrowDown,
  ArrowUp,
  Clock,
  Filter,
  Flame,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react-native';
import { useTheme } from '../theme/ThemeContext';
import { useI18n } from '../i18n/I18nContext';
import { useHabitsData } from '../context/AppDataContext';
import { SurfaceCard } from '../components/common/SurfaceCard';
import { ActionMenuSheet, type ActionMenuItem } from '../components/common/ActionMenuSheet';
import { HabitCard } from '../components/habits/HabitCard';
import {
  HabitFormModal,
  type HabitFormMode,
} from '../components/habits/HabitFormModal';
import {
  HabitCalendarModal,
  HabitStatsModal,
} from '../components/habits/HabitDetailModals';
import { getTodayISO } from '../utils/dateUtils';
import type { Habit, SessionSlot } from '../types/models';

const SESSION_CYCLE: Record<SessionSlot, SessionSlot> = {
  morning: 'afternoon',
  afternoon: 'evening',
  evening: 'night',
  night: 'morning',
};

export const HabitsTabScreen: React.FC = () => {
  const { palette } = useTheme();
  const { isRTL, rowDirection, t } = useI18n();
  const {
    habits,
    addHabit,
    updateHabit,
    deleteHabit,
    reorderHabits,
    toggleHabitCompletion,
  } = useHabitsData();

  const [formMode, setFormMode] = useState<HabitFormMode>(null);
  const [calendarHabitId, setCalendarHabitId] = useState<string | null>(null);
  const [statsHabitId, setStatsHabitId] = useState<string | null>(null);
  const [menuHabitId, setMenuHabitId] = useState<string | null>(null);

  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [onlyPending, setOnlyPending] = useState(false);

  const todayISO = getTodayISO();

  const filteredHabits = useMemo(() => {
    const q = query.trim().toLowerCase();
    return habits.filter((h) => {
      if (onlyPending && h.logs[todayISO]?.completed) return false;
      if (!q) return true;
      return (
        h.name.toLowerCase().includes(q) || h.category.toLowerCase().includes(q)
      );
    });
  }, [habits, query, onlyPending, todayISO]);

  const calendarHabit = useMemo(
    () => habits.find((h) => h.id === calendarHabitId) ?? null,
    [habits, calendarHabitId]
  );
  const statsHabit = useMemo(
    () => habits.find((h) => h.id === statsHabitId) ?? null,
    [habits, statsHabitId]
  );
  const menuHabit = useMemo(
    () => habits.find((h) => h.id === menuHabitId) ?? null,
    [habits, menuHabitId]
  );

  const handleMove = useCallback(
    (habitId: string, direction: 'up' | 'down') => {
      const idx = habits.findIndex((h) => h.id === habitId);
      const target = direction === 'up' ? idx - 1 : idx + 1;
      if (idx < 0 || target < 0 || target >= habits.length) return;
      Haptics.selectionAsync().catch(() => {});
      const copy = [...habits];
      const [item] = copy.splice(idx, 1);
      copy.splice(target, 0, item);
      reorderHabits(copy);
    },
    [habits, reorderHabits]
  );

  const menuItems = useMemo<ActionMenuItem[]>(() => {
    if (!menuHabit) return [];
    const idx = habits.findIndex((h) => h.id === menuHabit.id);
    const currentSession = menuHabit.logs[todayISO]?.session ?? 'morning';
    const nextSession = SESSION_CYCLE[currentSession];
    const list: ActionMenuItem[] = [
      {
        id: 'edit',
        label: t.habits.editTitle,
        Icon: Pencil,
        onPress: () => setFormMode({ kind: 'edit', habit: menuHabit }),
      },
      {
        id: 'session',
        label: `${t.habits.timeOfDayLabel}: ${t.habits.sessions[currentSession]} → ${t.habits.sessions[nextSession]}`,
        Icon: Clock,
        onPress: () => toggleHabitCompletion(menuHabit.id, todayISO, nextSession),
      },
    ];
    if (idx > 0) {
      list.push({
        id: 'up',
        label: t.habits.moveUpLabel,
        Icon: ArrowUp,
        onPress: () => handleMove(menuHabit.id, 'up'),
      });
    }
    if (idx >= 0 && idx < habits.length - 1) {
      list.push({
        id: 'down',
        label: t.habits.moveDownLabel,
        Icon: ArrowDown,
        onPress: () => handleMove(menuHabit.id, 'down'),
      });
    }
    list.push({
      id: 'delete',
      label: t.nutrition.foodForm.deleteBtn,
      Icon: Trash2,
      destructive: true,
      onPress: () => deleteHabit(menuHabit.id),
    });
    return list;
  }, [menuHabit, habits, todayISO, t, toggleHabitCompletion, handleMove, deleteHabit]);

  const renderHabitItem = useCallback(
    ({ item }: { item: Habit }) => (
      <HabitCard
        habit={item}
        todayISO={todayISO}
        onToggleDate={(iso) =>
          toggleHabitCompletion(
            item.id,
            iso,
            item.logs[iso]?.session ?? 'morning'
          )
        }
        onOpenCalendar={() => setCalendarHabitId(item.id)}
        onOpenStats={() => setStatsHabitId(item.id)}
        onOpenMenu={() => setMenuHabitId(item.id)}
        onEdit={() => setFormMode({ kind: 'edit', habit: item })}
      />
    ),
    [todayISO, toggleHabitCompletion]
  );

  return (
    <View style={[styles.screen, { backgroundColor: palette.canvas }]}>
      {/* Clean Minimal Header — Habit Cards Immediately Front & Center */}
      <View style={[styles.minimalHeader, { flexDirection: rowDirection }]}>
        <Text style={[styles.headerTitle, { color: palette.textPrimary }]}>
          {t.tabs.habits}
        </Text>

        <View style={[styles.headerIcons, { flexDirection: rowDirection }]}>
          <Pressable
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              setSearchOpen((prev) => !prev);
            }}
            style={[
              styles.iconBtn,
              {
                backgroundColor: searchOpen ? palette.primaryBg : palette.surface,
                borderColor: searchOpen ? palette.primaryBg : palette.border,
              },
            ]}
          >
            <Search
              size={16}
              color={searchOpen ? palette.primaryText : palette.textPrimary}
            />
          </Pressable>

          <Pressable
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              setOnlyPending((prev) => !prev);
            }}
            style={[
              styles.iconBtn,
              {
                backgroundColor: onlyPending ? palette.primaryBg : palette.surface,
                borderColor: onlyPending ? palette.primaryBg : palette.border,
              },
            ]}
          >
            <Filter
              size={16}
              color={onlyPending ? palette.primaryText : palette.textPrimary}
            />
          </Pressable>

          <Pressable
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              setFormMode({ kind: 'create' });
            }}
            style={({ pressed }) => [
              styles.addIconBtn,
              {
                backgroundColor: palette.primaryBg,
                opacity: pressed ? 0.8 : 1,
              },
            ]}
          >
            <Plus size={18} strokeWidth={2.5} color={palette.primaryText} />
          </Pressable>
        </View>
      </View>

      {searchOpen && (
        <View
          style={[
            styles.searchBar,
            {
              flexDirection: rowDirection,
              backgroundColor: palette.surface,
              borderColor: palette.borderStrong,
            },
          ]}
        >
          <Search size={14} color={palette.textMuted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={t.habits.searchPlaceholder}
            placeholderTextColor={palette.textMuted}
            autoFocus
            style={[
              styles.searchInput,
              { color: palette.textPrimary, textAlign: isRTL ? 'right' : 'left' },
            ]}
          />
          {query.length > 0 && (
            <Pressable onPress={() => setQuery('')} hitSlop={6}>
              <X size={14} color={palette.textMuted} />
            </Pressable>
          )}
        </View>
      )}

      <FlatList
        data={filteredHabits}
        keyExtractor={(item) => item.id}
        renderItem={renderHabitItem}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.listContent}
        initialNumToRender={8}
        maxToRenderPerBatch={6}
        windowSize={7}
        ListEmptyComponent={
          <SurfaceCard padding={22} style={styles.emptyCard}>
            <Flame size={26} color={palette.textMuted} />
            <Text style={[styles.emptyTitle, { color: palette.textPrimary }]}>
              {t.habits.emptyTitle}
            </Text>
            <Text style={[styles.emptyDesc, { color: palette.textSecondary }]}>
              {t.habits.emptyDesc}
            </Text>
          </SurfaceCard>
        }
      />

      <HabitFormModal
        mode={formMode}
        onClose={() => setFormMode(null)}
        onSave={(payload) => {
          if (formMode?.kind === 'edit') {
            updateHabit(formMode.habit.id, payload);
          } else {
            addHabit(payload);
          }
        }}
        onDelete={deleteHabit}
      />

      <HabitCalendarModal
        habit={calendarHabit}
        onClose={() => setCalendarHabitId(null)}
        onToggleDate={(id, iso, session) => toggleHabitCompletion(id, iso, session)}
      />

      <HabitStatsModal
        habit={statsHabit}
        onClose={() => setStatsHabitId(null)}
        onSelectSession={(id, session) => toggleHabitCompletion(id, todayISO, session)}
      />

      <ActionMenuSheet
        visible={Boolean(menuHabit)}
        title={menuHabit?.name ?? ''}
        subtitle={menuHabit?.category}
        items={menuItems}
        onClose={() => setMenuHabitId(null)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1 },
  minimalHeader: {
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 6,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: -0.4,
  },
  headerIcons: {
    alignItems: 'center',
    gap: 8,
  },
  iconBtn: {
    width: 34,
    height: 34,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addIconBtn: {
    width: 36,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchBar: {
    marginHorizontal: 14,
    marginBottom: 6,
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 11,
    borderWidth: 1,
  },
  searchInput: { flex: 1, fontSize: 13.5, paddingVertical: 0 },
  listContent: {
    paddingHorizontal: 14,
    paddingTop: 6,
    paddingBottom: 156,
    gap: 11,
  },
  emptyCard: { alignItems: 'center', gap: 8, marginTop: 12 },
  emptyTitle: { fontSize: 15, fontWeight: '800' },
  emptyDesc: { fontSize: 12.5, textAlign: 'center' },
});
