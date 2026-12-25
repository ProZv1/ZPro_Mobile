import React, { useEffect, useMemo, useRef, useState } from 'react';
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
import {
  ArrowLeftRight,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Pencil,
  X,
} from 'lucide-react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useI18n } from '../../i18n/I18nContext';
import { SurfaceCard } from '../common/SurfaceCard';
import {
  computeDaySummary,
  formatNum,
  getEffectiveNutritionStartDate,
  getNutritionDayDateISO,
  hasArabicText,
} from '../../utils/nutritionUtils';
import {
  addDaysISO,
  formatFriendlyDate,
  formatShortDate,
  getTodayISO,
  parseISODate,
} from '../../utils/dateUtils';
import type {
  NutritionDayPlan,
  NutritionFoodItem,
  NutritionPlan,
} from '../../types/models';

const SHORT_WEEKDAYS_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const SHORT_WEEKDAYS_AR = ['أحد', 'إثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'];
const SHORT_MONTHS_AR = [
  'يناير',
  'فبراير',
  'مارس',
  'أبريل',
  'مايو',
  'يونيو',
  'يوليو',
  'أغسطس',
  'سبتمبر',
  'أكتوبر',
  'نوفمبر',
  'ديسمبر',
];

function formatCompactDayDate(iso: string, isArabic: boolean): { weekday: string; dayMonth: string } {
  const dt = parseISODate(iso);
  if (!dt) return { weekday: '', dayMonth: iso };
  if (isArabic) {
    return {
      weekday: SHORT_WEEKDAYS_AR[dt.getDay()],
      dayMonth: `${dt.getDate()} ${SHORT_MONTHS_AR[dt.getMonth()]}`,
    };
  }
  return {
    weekday: SHORT_WEEKDAYS_EN[dt.getDay()],
    dayMonth: formatShortDate(iso),
  };
}

function getStartOfWeekISO(): string {
  const today = new Date();
  // Saturday start for Egypt/Arabic week or Monday for EN; use Saturday (getDay()===6) or Sunday cleanly
  const diff = today.getDay();
  return addDaysISO(getTodayISO(), -diff);
}

const CHIP_WIDTH = 86;
const CHIP_GAP = 8;

interface NutritionCalendarStripProps {
  plan: NutritionPlan;
  activeDay: NutritionDayPlan;
  foodMap: Map<string, NutritionFoodItem>;
  onSelectDay: (dayNumber: number) => void;
  onChangeStartDate: (iso: string) => void;
  onUpdateDayTitle: (dayNumber: number, title: string) => void;
  onOpenDaySwap: () => void;
}

export const NutritionCalendarStrip: React.FC<NutritionCalendarStripProps> = ({
  plan,
  activeDay,
  foodMap,
  onSelectDay,
  onChangeStartDate,
  onUpdateDayTitle,
  onOpenDaySwap,
}) => {
  const { palette } = useTheme();
  const { isRTL, rowDirection, textAlign, t } = useI18n();
  const insets = useSafeAreaInsets();

  const scrollRef = useRef<ScrollView | null>(null);
  const [windowMode, setWindowMode] = useState<7 | 15>(7);
  const [windowOffset, setWindowOffset] = useState(0);

  // Start Date modal state
  const [dateModalOpen, setDateModalOpen] = useState(false);
  const [dateDraft, setDateDraft] = useState('');
  const [dateError, setDateError] = useState<string | null>(null);

  // Active Day Title inline editor state
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(activeDay.title);

  const effectiveStartDate = getEffectiveNutritionStartDate(plan);

  useEffect(() => {
    setTitleDraft(activeDay.title);
    setEditingTitle(false);
  }, [activeDay.dayNumber, activeDay.title]);

  // Keep 7-day window aligned with activeDay when activeDay changes externally
  useEffect(() => {
    if (windowMode === 7) {
      const activeIdx = Math.max(
        0,
        plan.days.findIndex((d) => d.dayNumber === activeDay.dayNumber)
      );
      const maxStart = Math.max(0, plan.days.length - 7);
      if (activeIdx < windowOffset || activeIdx >= windowOffset + 7) {
        setWindowOffset(Math.min(maxStart, Math.floor(activeIdx / 7) * 7));
      }
    }
  }, [activeDay.dayNumber, plan.days, windowMode, windowOffset]);

  const visibleDays = useMemo(() => {
    if (windowMode === 15) return plan.days;
    return plan.days.slice(windowOffset, windowOffset + 7);
  }, [plan.days, windowMode, windowOffset]);

  // Auto-scroll horizontally to keep active day centered/visible
  useEffect(() => {
    const idx = visibleDays.findIndex((d) => d.dayNumber === activeDay.dayNumber);
    if (idx >= 0 && scrollRef.current) {
      const targetX = Math.max(0, idx * (CHIP_WIDTH + CHIP_GAP) - 48);
      scrollRef.current.scrollTo({ x: targetX, animated: true });
    }
  }, [activeDay.dayNumber, visibleDays]);

  const activeDayDateISO = getNutritionDayDateISO(effectiveStartDate, activeDay.dayNumber);
  const titleIsArabic = hasArabicText(activeDay.title) || isRTL;

  const canPagePrev = windowMode === 7 && windowOffset > 0;
  const canPageNext = windowMode === 7 && windowOffset + 7 < plan.days.length;

  const openStartDateModal = () => {
    Haptics.selectionAsync().catch(() => {});
    setDateDraft(effectiveStartDate);
    setDateError(null);
    setDateModalOpen(true);
  };

  const applyManualDate = () => {
    const trimmed = dateDraft.trim();
    if (!parseISODate(trimmed)) {
      setDateError(t.nutrition.calendar.invalidDate);
      return;
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    onChangeStartDate(trimmed);
    setDateModalOpen(false);
  };

  const applyPresetDate = (iso: string) => {
    Haptics.selectionAsync().catch(() => {});
    setDateDraft(iso);
    setDateError(null);
    onChangeStartDate(iso);
    setDateModalOpen(false);
  };

  const commitTitleEdit = () => {
    const cleaned = titleDraft.trim();
    if (cleaned && cleaned !== activeDay.title) {
      onUpdateDayTitle(activeDay.dayNumber, cleaned);
      Haptics.selectionAsync().catch(() => {});
    }
    setEditingTitle(false);
  };

  return (
    <SurfaceCard padding={14} style={styles.card}>
      {/* Controls Bar: 7/15 toggle + Start Date + Swap/Manage */}
      <View style={[styles.controlsRow, { flexDirection: rowDirection }]}>
        <View
          style={[
            styles.segmentWrap,
            {
              flexDirection: rowDirection,
              backgroundColor: palette.surface,
              borderColor: palette.border,
            },
          ]}
        >
          {([7, 15] as const).map((modeVal) => {
            const active = windowMode === modeVal;
            return (
              <Pressable
                key={modeVal}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setWindowMode(modeVal);
                }}
                style={[
                  styles.segmentPill,
                  {
                    backgroundColor: active ? palette.primaryBg : 'transparent',
                  },
                ]}
              >
                <Text
                  style={[
                    styles.segmentText,
                    { color: active ? palette.primaryText : palette.textSecondary },
                  ]}
                >
                  {modeVal === 7 ? t.nutrition.calendar.view7 : t.nutrition.calendar.view15}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={[styles.actionsRight, { flexDirection: rowDirection }]}>
          <Pressable
            onPress={openStartDateModal}
            style={({ pressed }) => [
              styles.toolBtn,
              {
                flexDirection: rowDirection,
                backgroundColor: palette.surface,
                borderColor: palette.border,
                opacity: pressed ? 0.78 : 1,
              },
            ]}
          >
            <Calendar size={13} color={palette.textSecondary} />
            <Text style={[styles.toolBtnText, { color: palette.textPrimary }]}>
              {formatShortDate(effectiveStartDate)}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              onOpenDaySwap();
            }}
            style={({ pressed }) => [
              styles.toolBtn,
              {
                flexDirection: rowDirection,
                backgroundColor: palette.surface,
                borderColor: palette.borderStrong,
                opacity: pressed ? 0.78 : 1,
              },
            ]}
          >
            <ArrowLeftRight size={13} color={palette.textPrimary} />
            <Text style={[styles.toolBtnText, { color: palette.textPrimary }]}>
              {t.nutrition.calendar.manageDays}
            </Text>
          </Pressable>
        </View>
      </View>

      {/* 7-Day Window Pager (when in 7-day mode) */}
      {windowMode === 7 && plan.days.length > 7 && (
        <View style={[styles.pagerRow, { flexDirection: rowDirection }]}>
          <Pressable
            disabled={!canPagePrev}
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              setWindowOffset((prev) => Math.max(0, prev - 7));
            }}
            style={[
              styles.pagerBtn,
              {
                backgroundColor: palette.surface,
                borderColor: palette.border,
                opacity: canPagePrev ? 1 : 0.35,
              },
            ]}
          >
            <ChevronLeft size={14} color={palette.textPrimary} />
          </Pressable>
          <Text style={[styles.pagerRange, { color: palette.textSecondary }]}>
            {t.nutrition.calendar.dayPrefix} {visibleDays[0]?.dayNumber ?? 1}–
            {visibleDays[visibleDays.length - 1]?.dayNumber ?? 7} / {plan.days.length}
          </Text>
          <Pressable
            disabled={!canPageNext}
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              setWindowOffset((prev) => Math.min(Math.max(0, plan.days.length - 7), prev + 7));
            }}
            style={[
              styles.pagerBtn,
              {
                backgroundColor: palette.surface,
                borderColor: palette.border,
                opacity: canPageNext ? 1 : 0.35,
              },
            ]}
          >
            <ChevronRight size={14} color={palette.textPrimary} />
          </Pressable>
        </View>
      )}

      {/* Horizontal Day Chips Strip */}
      <ScrollView
        ref={scrollRef}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chipsScroll}
      >
        {visibleDays.map((day) => {
          const isSelected = day.dayNumber === activeDay.dayNumber;
          const dayISO = getNutritionDayDateISO(effectiveStartDate, day.dayNumber);
          const { weekday, dayMonth } = formatCompactDayDate(dayISO, isRTL);
          const daySummary = computeDaySummary(day, foodMap);
          const ratio =
            daySummary.totalCount > 0
              ? daySummary.completedCount / daySummary.totalCount
              : 0;

          return (
            <Pressable
              key={day.dayNumber}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                onSelectDay(day.dayNumber);
              }}
              style={({ pressed }) => [
                styles.dayChip,
                {
                  backgroundColor: isSelected ? palette.primaryBg : palette.surface,
                  borderColor: isSelected
                    ? palette.primaryBg
                    : daySummary.isComplete
                      ? palette.borderStrong
                      : palette.border,
                  opacity: pressed ? 0.84 : 1,
                },
              ]}
            >
              <View style={[styles.chipTopRow, { flexDirection: rowDirection }]}>
                <Text
                  style={[
                    styles.chipDayNum,
                    { color: isSelected ? palette.primaryText : palette.textPrimary },
                  ]}
                >
                  {t.nutrition.calendar.dayPrefix} {day.dayNumber}
                </Text>
                {daySummary.isComplete && (
                  <Check
                    size={12}
                    strokeWidth={2.8}
                    color={isSelected ? palette.primaryText : palette.success}
                  />
                )}
              </View>

              <Text
                numberOfLines={1}
                style={[
                  styles.chipDate,
                  {
                    color: isSelected
                      ? palette.primaryText
                      : palette.textSecondary,
                    opacity: isSelected ? 0.88 : 1,
                  },
                ]}
              >
                {weekday} · {dayMonth}
              </Text>

              <Text
                style={[
                  styles.chipKcal,
                  { color: isSelected ? palette.primaryText : palette.textMuted },
                ]}
              >
                {formatNum(Math.round(daySummary.calories))} {t.nutrition.rings.kcal}
              </Text>

              <View
                style={[
                  styles.miniTrack,
                  {
                    backgroundColor: isSelected
                      ? 'rgba(0,0,0,0.22)'
                      : palette.ringTrack,
                  },
                ]}
              >
                <View
                  style={[
                    styles.miniFill,
                    {
                      width: `${Math.round(ratio * 100)}%`,
                      backgroundColor: isSelected
                        ? palette.primaryText
                        : palette.caloriesRing,
                    },
                  ]}
                />
              </View>
            </Pressable>
          );
        })}
      </ScrollView>

      {/* Active Day Header & Inline Editable Title */}
      <View
        style={[
          styles.activeDayBar,
          {
            backgroundColor: palette.surface,
            borderColor: palette.border,
          },
        ]}
      >
        {editingTitle ? (
          <View style={[styles.titleEditRow, { flexDirection: rowDirection }]}>
            <TextInput
              value={titleDraft}
              onChangeText={setTitleDraft}
              placeholder={t.nutrition.calendar.dayTitlePlaceholder}
              placeholderTextColor={palette.textMuted}
              autoFocus
              returnKeyType="done"
              onSubmitEditing={commitTitleEdit}
              style={[
                styles.titleInput,
                {
                  color: palette.textPrimary,
                  backgroundColor: palette.card,
                  borderColor: palette.borderStrong,
                  textAlign: hasArabicText(titleDraft) || isRTL ? 'right' : 'left',
                },
              ]}
            />
            <Pressable
              onPress={commitTitleEdit}
              style={[styles.saveTitleBtn, { backgroundColor: palette.primaryBg }]}
            >
              <Text style={[styles.saveTitleText, { color: palette.primaryText }]}>
                {t.nutrition.calendar.saveTitle}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => {
                setTitleDraft(activeDay.title);
                setEditingTitle(false);
              }}
              style={[
                styles.cancelTitleBtn,
                { backgroundColor: palette.card, borderColor: palette.border },
              ]}
            >
              <X size={14} color={palette.textSecondary} />
            </Pressable>
          </View>
        ) : (
          <Pressable
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              setEditingTitle(true);
            }}
            style={[styles.activeDayRow, { flexDirection: rowDirection }]}
          >
            <View style={{ flex: 1 }}>
              <Text
                style={[
                  styles.activeDayTitle,
                  {
                    color: palette.textPrimary,
                    textAlign: titleIsArabic ? 'right' : 'left',
                  },
                ]}
              >
                {activeDay.title}
              </Text>
              <Text
                style={[
                  styles.activeDayDate,
                  { color: palette.textMuted, textAlign },
                ]}
              >
                {t.nutrition.calendar.dayPrefix} {activeDay.dayNumber} ·{' '}
                {formatFriendlyDate(activeDayDateISO)}
              </Text>
            </View>
            <View
              style={[
                styles.editIconPill,
                { backgroundColor: palette.card, borderColor: palette.border },
              ]}
            >
              <Pencil size={13} color={palette.textSecondary} />
            </View>
          </Pressable>
        )}
      </View>

      {/* Start Date Editor Modal */}
      <Modal
        visible={dateModalOpen}
        transparent
        animationType="none"
        statusBarTranslucent
        onRequestClose={() => setDateModalOpen(false)}
      >
        <Animated.View
          entering={FadeIn.duration(150)}
          exiting={FadeOut.duration(130)}
          style={[styles.modalBackdrop, { backgroundColor: palette.overlay }]}
        >
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setDateModalOpen(false)}
          />
          <Animated.View
            entering={SlideInDown.springify().damping(28).stiffness(340)}
            exiting={SlideOutDown.duration(160)}
            style={[
              styles.modalSheet,
              {
                backgroundColor: palette.card,
                borderColor: palette.borderStrong,
                paddingBottom: Math.max(insets.bottom, 16) + 12,
              },
            ]}
          >
            <View style={[styles.handle, { backgroundColor: palette.borderStrong }]} />
            <View style={[styles.modalHeader, { flexDirection: rowDirection }]}>
              <Text style={[styles.modalTitle, { color: palette.textPrimary, textAlign }]}>
                {t.nutrition.calendar.editStartTitle}
              </Text>
              <Pressable
                onPress={() => setDateModalOpen(false)}
                style={[
                  styles.closeBtn,
                  { backgroundColor: palette.surface, borderColor: palette.border },
                ]}
              >
                <X size={16} color={palette.textPrimary} />
              </Pressable>
            </View>

            <View style={[styles.presetRow, { flexDirection: rowDirection }]}>
              {[
                { label: t.nutrition.calendar.presetToday, iso: getTodayISO() },
                {
                  label: t.nutrition.calendar.presetTomorrow,
                  iso: addDaysISO(getTodayISO(), 1),
                },
                {
                  label: t.nutrition.calendar.presetWeekStart,
                  iso: getStartOfWeekISO(),
                },
              ].map((p) => (
                <Pressable
                  key={p.label}
                  onPress={() => applyPresetDate(p.iso)}
                  style={[
                    styles.presetBtn,
                    {
                      backgroundColor: palette.surface,
                      borderColor:
                        effectiveStartDate === p.iso
                          ? palette.borderStrong
                          : palette.border,
                    },
                  ]}
                >
                  <Text style={[styles.presetLabel, { color: palette.textPrimary }]}>
                    {p.label}
                  </Text>
                  <Text style={[styles.presetIso, { color: palette.textMuted }]}>
                    {p.iso}
                  </Text>
                </Pressable>
              ))}
            </View>

            <View style={styles.manualField}>
              <Text style={[styles.fieldLabel, { color: palette.textSecondary, textAlign }]}>
                {t.nutrition.calendar.manualDateLabel}
              </Text>
              <TextInput
                value={dateDraft}
                onChangeText={(txt) => {
                  setDateDraft(txt);
                  if (dateError) setDateError(null);
                }}
                placeholder="YYYY-MM-DD"
                placeholderTextColor={palette.textMuted}
                autoCapitalize="none"
                autoCorrect={false}
                style={[
                  styles.dateInput,
                  {
                    color: palette.textPrimary,
                    backgroundColor: palette.surface,
                    borderColor: dateError ? palette.danger : palette.borderStrong,
                  },
                ]}
              />
              {dateError && (
                <Text style={[styles.errText, { color: palette.danger, textAlign }]}>
                  {dateError}
                </Text>
              )}
            </View>

            <Pressable
              onPress={applyManualDate}
              style={({ pressed }) => [
                styles.applyBtn,
                {
                  backgroundColor: palette.primaryBg,
                  opacity: pressed ? 0.84 : 1,
                },
              ]}
            >
              <Text style={[styles.applyBtnText, { color: palette.primaryText }]}>
                {t.nutrition.calendar.applyDate}
              </Text>
            </Pressable>
          </Animated.View>
        </Animated.View>
      </Modal>
    </SurfaceCard>
  );
};

const styles = StyleSheet.create({
  card: {
    gap: 11,
  },
  controlsRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    flexWrap: 'wrap',
  },
  segmentWrap: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 3,
    gap: 3,
  },
  segmentPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 9,
  },
  segmentText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  actionsRight: {
    alignItems: 'center',
    gap: 6,
  },
  toolBtn: {
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
  },
  toolBtnText: {
    fontSize: 11,
    fontWeight: '700',
  },
  pagerRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  pagerBtn: {
    width: 28,
    height: 28,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pagerRange: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  chipsScroll: {
    gap: CHIP_GAP,
    paddingVertical: 2,
  },
  dayChip: {
    width: CHIP_WIDTH,
    paddingHorizontal: 9,
    paddingVertical: 9,
    borderRadius: 15,
    borderWidth: 1,
    gap: 4,
  },
  chipTopRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  chipDayNum: {
    fontSize: 12,
    fontWeight: '800',
  },
  chipDate: {
    fontSize: 10,
    fontWeight: '600',
  },
  chipKcal: {
    fontSize: 10,
    fontWeight: '700',
  },
  miniTrack: {
    height: 4,
    borderRadius: 999,
    overflow: 'hidden',
    marginTop: 2,
  },
  miniFill: {
    height: '100%',
    borderRadius: 999,
  },
  activeDayBar: {
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  activeDayRow: {
    alignItems: 'center',
    gap: 10,
  },
  activeDayTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    lineHeight: 19,
  },
  activeDayDate: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
  },
  editIconPill: {
    width: 30,
    height: 30,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleEditRow: {
    alignItems: 'center',
    gap: 6,
  },
  titleInput: {
    flex: 1,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 7,
    fontSize: 13,
    fontWeight: '600',
  },
  saveTitleBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  saveTitleText: {
    fontSize: 12,
    fontWeight: '800',
  },
  cancelTitleBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  modalSheet: {
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderWidth: 1,
    borderBottomWidth: 0,
    paddingHorizontal: 18,
    paddingTop: 10,
    gap: 14,
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 999,
  },
  modalHeader: {
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  modalTitle: {
    flex: 1,
    fontSize: 16,
    fontWeight: '800',
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  presetRow: {
    gap: 8,
  },
  presetBtn: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    gap: 2,
  },
  presetLabel: {
    fontSize: 12,
    fontWeight: '700',
  },
  presetIso: {
    fontSize: 10,
    fontWeight: '600',
  },
  manualField: {
    gap: 6,
  },
  fieldLabel: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  dateInput: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    fontWeight: '700',
  },
  errText: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  applyBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 14,
  },
  applyBtnText: {
    fontSize: 13.5,
    fontWeight: '800',
  },
});
