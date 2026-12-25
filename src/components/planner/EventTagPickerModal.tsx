import React, { useState } from 'react';
import {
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
import { Check, Clock, Plus, Trash2, X } from 'lucide-react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useI18n } from '../../i18n/I18nContext';
import type {
  AccentColorKey,
  CellEventEntry,
  EventTagChoice,
  TaskStatus,
} from '../../types/models';

const ACCENT_KEYS: AccentColorKey[] = [
  'amber',
  'coral',
  'teal',
  'sky',
  'violet',
  'emerald',
  'pink',
  'orange',
  'slate',
];

const NEXT_STATUS: Record<TaskStatus, TaskStatus> = {
  not_started: 'in_progress',
  in_progress: 'finished',
  finished: 'not_started',
};

export interface EventCellTarget {
  rowId: string;
  colId: string;
  dateLabel: string;
  columnName: string;
}

interface EventTagPickerModalProps {
  target: EventCellTarget | null;
  choices: EventTagChoice[];
  entries: CellEventEntry[];
  onClose: () => void;
  onToggleChoice: (choiceId: string) => void;
  onUpdateEntryStatus: (entryId: string, status: TaskStatus) => void;
  onDeleteEntry: (entryId: string) => void;
  onAddCustomChoice: (label: string, color: AccentColorKey) => void;
  onDeleteCustomChoice: (choiceId: string) => void;
}

export const EventTagPickerModal: React.FC<EventTagPickerModalProps> = ({
  target,
  choices,
  entries,
  onClose,
  onToggleChoice,
  onUpdateEntryStatus,
  onDeleteEntry,
  onAddCustomChoice,
  onDeleteCustomChoice,
}) => {
  const { palette } = useTheme();
  const { isRTL, rowDirection, textAlign, t } = useI18n();
  const insets = useSafeAreaInsets();

  const [newLabel, setNewLabel] = useState('');
  const [newColor, setNewColor] = useState<AccentColorKey>('amber');

  if (!target) return null;

  const choiceMap = new Map(choices.map((c) => [c.id, c]));
  const activeChoiceIds = new Set(entries.map((e) => e.choiceId));

  const handleCreateChoice = () => {
    const clean = newLabel.trim();
    if (!clean) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
      () => {}
    );
    onAddCustomChoice(clean, newColor);
    setNewLabel('');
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
                {t.planner.eventPickerTitle}
              </Text>
              <Text style={[styles.subtitle, { color: palette.textMuted, textAlign }]}>
                {target.columnName} · {target.dateLabel}
              </Text>
            </View>
            <Pressable onPress={onClose} hitSlop={8}>
              <X size={18} color={palette.textSecondary} />
            </Pressable>
          </View>

          <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
            {/* Toggle Available Tags */}
            <Text style={[styles.sectionLabel, { color: palette.textSecondary, textAlign }]}>
              {t.planner.toggleTagsLabel}
            </Text>
            <View style={[styles.choicesWrap, { flexDirection: rowDirection }]}>
              {choices.map((choice) => {
                const accent = palette.accents[choice.color];
                const selected = activeChoiceIds.has(choice.id);
                return (
                  <View key={choice.id} style={[styles.choicePillWrap, { flexDirection: rowDirection }]}>
                    <Pressable
                      onPress={() => {
                        Haptics.selectionAsync().catch(() => {});
                        onToggleChoice(choice.id);
                      }}
                      style={[
                        styles.choicePill,
                        {
                          flexDirection: rowDirection,
                          backgroundColor: selected ? accent.solid : accent.softBg,
                          borderColor: selected ? accent.solid : accent.border,
                        },
                      ]}
                    >
                      {selected && (
                        <Check size={12} strokeWidth={2.8} color={palette.primaryText} />
                      )}
                      <Text
                        style={[
                          styles.choiceText,
                          { color: selected ? palette.primaryText : accent.text },
                        ]}
                      >
                        {choice.label}
                      </Text>
                    </Pressable>
                    {!choice.builtIn && (
                      <Pressable
                        onPress={() => onDeleteCustomChoice(choice.id)}
                        hitSlop={6}
                        style={[styles.choiceDelBtn, { backgroundColor: palette.surface }]}
                      >
                        <X size={11} color={palette.textMuted} />
                      </Pressable>
                    )}
                  </View>
                );
              })}
            </View>

            {/* Selected Entries & Status Toggles */}
            {entries.length > 0 && (
              <View style={styles.entriesBlock}>
                <Text style={[styles.sectionLabel, { color: palette.textSecondary, textAlign }]}>
                  {t.planner.selectedEventsLabel}
                </Text>
                {entries.map((entry) => {
                  const choice = choiceMap.get(entry.choiceId);
                  if (!choice) return null;
                  const accent = palette.accents[choice.color];
                  const isDone = entry.status === 'finished';
                  const isProg = entry.status === 'in_progress';
                  return (
                    <View
                      key={entry.id}
                      style={[
                        styles.entryRow,
                        {
                          flexDirection: rowDirection,
                          backgroundColor: palette.surface,
                          borderColor: accent.border,
                          opacity: isDone ? 0.65 : 1,
                        },
                      ]}
                    >
                      <Pressable
                        onPress={() => {
                          Haptics.selectionAsync().catch(() => {});
                          onUpdateEntryStatus(entry.id, NEXT_STATUS[entry.status]);
                        }}
                        style={[
                          styles.statusBox,
                          {
                            backgroundColor: isDone ? accent.solid : palette.card,
                            borderColor: accent.solid,
                          },
                        ]}
                      >
                        {isDone && (
                          <Check size={11} strokeWidth={3} color={palette.primaryText} />
                        )}
                        {isProg && <Clock size={10} color={accent.solid} />}
                      </Pressable>
                      <Text
                        style={[
                          styles.entryLabel,
                          {
                            color: palette.textPrimary,
                            textDecorationLine: isDone ? 'line-through' : 'none',
                            textAlign,
                          },
                        ]}
                      >
                        {choice.label}
                      </Text>
                      <Text style={[styles.entryStatusText, { color: palette.textMuted }]}>
                        {t.planner.statuses[entry.status]}
                      </Text>
                      <Pressable onPress={() => onDeleteEntry(entry.id)} hitSlop={6}>
                        <Trash2 size={14} color={palette.textMuted} />
                      </Pressable>
                    </View>
                  );
                })}
              </View>
            )}

            {/* Create Custom Tag */}
            <View
              style={[
                styles.createBox,
                { backgroundColor: palette.surface, borderColor: palette.border },
              ]}
            >
              <Text style={[styles.sectionLabel, { color: palette.textSecondary, textAlign }]}>
                {t.planner.createCustomTagLabel}
              </Text>
              <View style={[styles.createRow, { flexDirection: rowDirection }]}>
                <TextInput
                  value={newLabel}
                  onChangeText={setNewLabel}
                  placeholder={t.planner.customTagPlaceholder}
                  placeholderTextColor={palette.textMuted}
                  style={[
                    styles.input,
                    {
                      backgroundColor: palette.card,
                      borderColor: palette.borderStrong,
                      color: palette.textPrimary,
                      textAlign: isRTL ? 'right' : 'left',
                    },
                  ]}
                />
                <Pressable
                  onPress={handleCreateChoice}
                  style={[styles.addBtn, { backgroundColor: palette.primaryBg }]}
                >
                  <Plus size={16} color={palette.primaryText} />
                </Pressable>
              </View>
              <View style={[styles.swatchRow, { flexDirection: rowDirection }]}>
                {ACCENT_KEYS.map((key) => {
                  const token = palette.accents[key];
                  const active = newColor === key;
                  return (
                    <Pressable
                      key={key}
                      onPress={() => setNewColor(key)}
                      style={[
                        styles.swatch,
                        {
                          backgroundColor: token.solid,
                          borderColor: active ? palette.textPrimary : 'transparent',
                          borderWidth: active ? 2 : 0,
                        },
                      ]}
                    />
                  );
                })}
              </View>
            </View>
          </ScrollView>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    maxHeight: '82%',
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
  subtitle: { fontSize: 11.5, fontWeight: '600' },
  scroll: { maxHeight: 420 },
  scrollContent: { gap: 12, paddingBottom: 8 },
  sectionLabel: { fontSize: 12, fontWeight: '700' },
  choicesWrap: { flexWrap: 'wrap', gap: 7 },
  choicePillWrap: { alignItems: 'center', gap: 3 },
  choicePill: {
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  choiceText: { fontSize: 12, fontWeight: '700' },
  choiceDelBtn: {
    width: 18,
    height: 18,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  entriesBlock: { gap: 7 },
  entryRow: {
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  statusBox: {
    width: 18,
    height: 18,
    borderRadius: 5,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  entryLabel: { flex: 1, fontSize: 12.5, fontWeight: '700' },
  entryStatusText: { fontSize: 10.5, fontWeight: '600' },
  createBox: { padding: 10, borderRadius: 12, borderWidth: 1, gap: 8 },
  createRow: { gap: 8, alignItems: 'center' },
  input: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 13,
    fontWeight: '600',
  },
  addBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatchRow: { flexWrap: 'wrap', gap: 8 },
  swatch: { width: 22, height: 22, borderRadius: 999 },
});
