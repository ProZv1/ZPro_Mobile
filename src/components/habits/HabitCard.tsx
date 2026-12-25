import React, { memo, useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import {
  BarChart2,
  BookOpen,
  Brain,
  Calendar,
  CheckCircle2,
  Code2,
  Droplets,
  Dumbbell,
  Flame,
  Link2,
  Moon,
  MoreVertical,
  Sparkles,
} from 'lucide-react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useI18n } from '../../i18n/I18nContext';
import { SurfaceCard } from '../common/SurfaceCard';
import { addDaysISO, getTodayISO, parseISODate } from '../../utils/dateUtils';
import { hasArabicText } from '../../utils/nutritionUtils';
import type { Habit } from '../../types/models';

const SHORT_WEEKDAYS_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const SHORT_WEEKDAYS_AR = ['أحد', 'إثن', 'ثلا', 'أرب', 'خمي', 'جمع', 'سبت'];

function getHabitBadgeIcon(category: string, name: string): React.ComponentType<any> {
  const s = `${category} ${name}`.toLowerCase();
  if (/(pray|quran|meditat|mind|sleep|نوم|قرآن|صلاة|تأمل)/.test(s)) return Moon;
  if (/(read|book|study|learn|lang|kanji|anki|قراءة|مذاكرة|دراسة)/.test(s)) return BookOpen;
  if (/(code|dev|leet|work|project|برمجة|شغل)/.test(s)) return Code2;
  if (/(fit|gym|run|walk|sport|strength|workout|رياضة|جيم|تمرين)/.test(s)) return Dumbbell;
  if (/(water|drink|hydrat|ماء|شرب)/.test(s)) return Droplets;
  if (/(brain|focus|deep|تركيز)/.test(s)) return Brain;
  return Sparkles;
}

export function computeHabitStreak(habit: Habit, todayISO: string): number {
  let streak = 0;
  let cursor = todayISO;
  if (!habit.logs[cursor]?.completed) {
    cursor = addDaysISO(cursor, -1);
  }
  while (habit.logs[cursor]?.completed) {
    streak += 1;
    cursor = addDaysISO(cursor, -1);
    if (streak > 365) break;
  }
  return streak;
}

export function computeHabitRate(habit: Habit, todayISO: string): number {
  let done = 0;
  for (let i = -29; i <= 0; i += 1) {
    const iso = addDaysISO(todayISO, i);
    if (habit.logs[iso]?.completed) done += 1;
  }
  return Math.min(100, Math.round((done / 30) * 100));
}

const DayPillButton: React.FC<{
  weekday: string;
  dayNum: number;
  done: boolean;
  isToday: boolean;
  accentSolid: string;
  onPress: () => void;
}> = memo(({ weekday, dayNum, done, isToday, accentSolid, onPress }) => {
  const { palette } = useTheme();
  const scale = useSharedValue(1);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePress = () => {
    Haptics.selectionAsync().catch(() => {});
    scale.value = withSequence(
      withSpring(0.86, { stiffness: 600, damping: 20 }),
      withSpring(1, { stiffness: 420, damping: 18 })
    );
    onPress();
  };

  const outlineColor = isToday
    ? palette.isDark
      ? '#ffffff'
      : palette.primaryBg
    : palette.isBw
      ? palette.borderStrong
      : palette.accents.amber.border;

  const pillBg = done ? accentSolid : palette.surface;
  const pillText = done
    ? palette.primaryText
    : isToday
      ? palette.textPrimary
      : palette.textSecondary;

  return (
    <Pressable onPress={handlePress} style={styles.dayCol} hitSlop={4}>
      <Text
        style={[
          styles.weekdayLabel,
          { color: isToday ? palette.textPrimary : palette.textMuted },
        ]}
      >
        {weekday}
      </Text>
      <Animated.View
        style={[
          styles.daySquircle,
          {
            backgroundColor: pillBg,
            borderColor: done ? accentSolid : outlineColor,
            borderWidth: isToday && !done ? 1.8 : 1.2,
          },
          animStyle,
        ]}
      >
        <Text
          style={[
            styles.dayNumText,
            {
              color: pillText,
              fontWeight: done || isToday ? '900' : '700',
            },
          ]}
        >
          {dayNum}
        </Text>
      </Animated.View>
    </Pressable>
  );
});

interface HabitCardProps {
  habit: Habit;
  todayISO?: string;
  onToggleDate: (iso: string) => void;
  onOpenCalendar: () => void;
  onOpenStats: () => void;
  onOpenMenu: () => void;
  onEdit: () => void;
}

export const HabitCard: React.FC<HabitCardProps> = memo(({
  habit,
  todayISO = getTodayISO(),
  onToggleDate,
  onOpenCalendar,
  onOpenStats,
  onOpenMenu,
  onEdit,
}) => {
  const { palette } = useTheme();
  const { isRTL, rowDirection, textAlign, t } = useI18n();

  const accent = palette.accents[habit.color];
  const BadgeIcon = useMemo(
    () => getHabitBadgeIcon(habit.category, habit.name),
    [habit.category, habit.name]
  );

  const streak = useMemo(
    () => computeHabitStreak(habit, todayISO),
    [habit, todayISO]
  );
  const rate = useMemo(
    () => computeHabitRate(habit, todayISO),
    [habit, todayISO]
  );

  const last7Days = useMemo(() => {
    const arr: Array<{
      iso: string;
      weekday: string;
      dayNum: number;
      done: boolean;
      isToday: boolean;
    }> = [];
    for (let i = -6; i <= 0; i += 1) {
      const iso = addDaysISO(todayISO, i);
      const dt = parseISODate(iso);
      const wdIdx = dt ? dt.getDay() : 0;
      arr.push({
        iso,
        weekday: isRTL ? SHORT_WEEKDAYS_AR[wdIdx] : SHORT_WEEKDAYS_EN[wdIdx],
        dayNum: dt ? dt.getDate() : Number(iso.slice(8, 10)),
        done: Boolean(habit.logs[iso]?.completed),
        isToday: i === 0,
      });
    }
    return arr;
  }, [habit.logs, todayISO, isRTL]);

  return (
    <SurfaceCard padding={14} style={styles.card}>
      {/* Row 1: Untruncated Title + Frequency Pill + Accent Icon Badge */}
      <View style={[styles.headerRow, { flexDirection: rowDirection }]}>
        <Pressable onPress={onEdit} style={styles.headerLeft}>
          <Text
            numberOfLines={2}
            style={[
              styles.habitTitle,
              {
                color: palette.textPrimary,
                textAlign: hasArabicText(habit.name) ? 'right' : textAlign,
              },
            ]}
          >
            {habit.name}
          </Text>
          <View style={[styles.pillsRow, { flexDirection: rowDirection }]}>
            <View
              style={[
                styles.freqPill,
                {
                  backgroundColor: accent.softBg,
                  borderColor: accent.border,
                },
              ]}
            >
              <Text style={[styles.freqPillText, { color: accent.text }]}>
                {habit.frequency === 'daily'
                  ? t.habits.everyDayLabel
                  : `${habit.weeklyTarget}×/${t.habits.weekShort}`}
                {streak > 0 ? ` · ${streak}` : ''}
              </Text>
            </View>
          </View>
        </Pressable>

        <Pressable
          onPress={onEdit}
          style={[
            styles.iconBadge,
            { backgroundColor: accent.solid },
          ]}
        >
          <BadgeIcon size={18} strokeWidth={2.2} color={palette.primaryText} />
        </Pressable>
      </View>

      {/* Row 2: Interactive 7-Day Strip Ending on Today */}
      <View style={[styles.stripRow, { flexDirection: rowDirection }]}>
        {last7Days.map((d) => (
          <DayPillButton
            key={d.iso}
            weekday={d.weekday}
            dayNum={d.dayNum}
            done={d.done}
            isToday={d.isToday}
            accentSolid={accent.solid}
            onPress={() => onToggleDate(d.iso)}
          />
        ))}
      </View>

      {/* Row 3: Minimal Footer (Streak + % on left, Calendar / Stats / ⋮ on right) */}
      <View style={[styles.footerRow, { flexDirection: rowDirection }]}>
        <View style={[styles.metricsGroup, { flexDirection: rowDirection }]}>
          <View style={[styles.metricItem, { flexDirection: rowDirection }]}>
            {streak > 0 ? (
              <Flame size={13} color={accent.text} />
            ) : (
              <Link2 size={13} color={accent.text} />
            )}
            <Text style={[styles.metricVal, { color: palette.textPrimary }]}>
              {streak}
            </Text>
          </View>

          <View style={[styles.metricItem, { flexDirection: rowDirection }]}>
            <CheckCircle2 size={13} color={accent.text} />
            <Text style={[styles.metricVal, { color: palette.textPrimary }]}>
              {rate}%
            </Text>
          </View>
        </View>

        <View style={[styles.footerIcons, { flexDirection: rowDirection }]}>
          <Pressable
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              onOpenCalendar();
            }}
            hitSlop={8}
            style={styles.quietBtn}
          >
            <Calendar size={16} color={palette.textMuted} />
          </Pressable>
          <Pressable
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              onOpenStats();
            }}
            hitSlop={8}
            style={styles.quietBtn}
          >
            <BarChart2 size={16} color={palette.textMuted} />
          </Pressable>
          <Pressable
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              onOpenMenu();
            }}
            hitSlop={8}
            style={styles.quietBtn}
          >
            <MoreVertical size={16} color={palette.textMuted} />
          </Pressable>
        </View>
      </View>
    </SurfaceCard>
  );
});

const styles = StyleSheet.create({
  card: { gap: 12 },
  headerRow: {
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  headerLeft: {
    flex: 1,
    gap: 5,
  },
  habitTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    lineHeight: 21,
  },
  pillsRow: {
    alignItems: 'center',
    gap: 6,
  },
  freqPill: {
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: 7,
    borderWidth: 1,
  },
  freqPillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  iconBadge: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stripRow: {
    justifyContent: 'space-between',
    gap: 4,
  },
  dayCol: {
    flex: 1,
    alignItems: 'center',
    gap: 5,
  },
  weekdayLabel: {
    fontSize: 10.5,
    fontWeight: '600',
  },
  daySquircle: {
    width: 36,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayNumText: {
    fontSize: 13,
  },
  footerRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 2,
  },
  metricsGroup: {
    alignItems: 'center',
    gap: 12,
  },
  metricItem: {
    alignItems: 'center',
    gap: 4,
  },
  metricVal: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  footerIcons: {
    alignItems: 'center',
    gap: 12,
  },
  quietBtn: {
    padding: 3,
  },
});
