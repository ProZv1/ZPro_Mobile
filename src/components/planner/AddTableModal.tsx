import React, { useEffect, useState } from 'react';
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
import { CalendarDays, Check, Layers, LayoutGrid, Repeat, X } from 'lucide-react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useI18n } from '../../i18n/I18nContext';
import { TABLE_TYPE_META, type TableType } from '../../types/models';

interface AddTableModalProps {
  visible: boolean;
  onClose: () => void;
  onCreateTable: (options: {
    type: TableType;
    title: string;
    subtitle?: string;
  }) => void;
}

const TEMPLATE_LIST: Array<{
  type: TableType;
  Icon: React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;
  p9Badge?: boolean;
}> = [
  { type: 'cycle', Icon: Repeat },
  { type: 'weekly_overview', Icon: LayoutGrid },
  { type: 'rolling_deadlines', Icon: CalendarDays },
  { type: 'classic_schedule', Icon: Layers },
];

export const AddTableModal: React.FC<AddTableModalProps> = ({
  visible,
  onClose,
  onCreateTable,
}) => {
  const { palette } = useTheme();
  const { isRTL, rowDirection, textAlign, t } = useI18n();
  const insets = useSafeAreaInsets();

  const [selectedType, setSelectedType] = useState<TableType>('cycle');
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');

  useEffect(() => {
    if (!visible) return;
    setSelectedType('cycle');
    setTitle('');
    setSubtitle('');
  }, [visible]);

  if (!visible) return null;

  const handleSubmit = () => {
    const meta = TABLE_TYPE_META[selectedType];
    const finalTitle = title.trim() || (isRTL ? meta.shortLabelAr : meta.shortLabel);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
      () => {}
    );
    onCreateTable({
      type: selectedType,
      title: finalTitle,
      subtitle: subtitle.trim() || undefined,
    });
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
            <Text style={[styles.title, { color: palette.textPrimary }]}>
              {t.planner.addTableTitle}
            </Text>
            <Pressable onPress={onClose} hitSlop={8}>
              <X size={18} color={palette.textSecondary} />
            </Pressable>
          </View>

          <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
            <Text style={[styles.sectionLabel, { color: palette.textSecondary, textAlign }]}>
              {t.planner.selectTemplateLabel}
            </Text>

            <View style={styles.templatesList}>
              {TEMPLATE_LIST.map(({ type, Icon, p9Badge }) => {
                const meta = TABLE_TYPE_META[type];
                const accent = palette.accents[meta.accentKey];
                const active = selectedType === type;
                return (
                  <Pressable
                    key={type}
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      setSelectedType(type);
                    }}
                    style={[
                      styles.tplCard,
                      {
                        flexDirection: rowDirection,
                        backgroundColor: active ? accent.softBg : palette.surface,
                        borderColor: active ? accent.solid : palette.border,
                        borderWidth: active ? 1.5 : 1,
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.tplIconBox,
                        { backgroundColor: accent.softBg, borderColor: accent.border },
                      ]}
                    >
                      <Icon size={16} color={accent.text} />
                    </View>
                    <View style={styles.tplTextCol}>
                      <View style={[styles.tplTitleRow, { flexDirection: rowDirection }]}>
                        <Text
                          style={[
                            styles.tplTitle,
                            { color: palette.textPrimary, textAlign },
                          ]}
                        >
                          {isRTL ? meta.shortLabelAr : meta.shortLabel}
                        </Text>
                        {p9Badge && (
                          <View
                            style={[
                              styles.p9Pill,
                              { backgroundColor: palette.card, borderColor: palette.border },
                            ]}
                          >
                            <Text style={[styles.p9Text, { color: palette.textMuted }]}>
                              P9
                            </Text>
                          </View>
                        )}
                      </View>
                      <Text
                        numberOfLines={2}
                        style={[
                          styles.tplDesc,
                          { color: palette.textSecondary, textAlign },
                        ]}
                      >
                        {isRTL ? meta.nameAr : meta.name}
                      </Text>
                    </View>
                    {active && <Check size={16} strokeWidth={2.6} color={accent.solid} />}
                  </Pressable>
                );
              })}
            </View>

            <Text style={[styles.sectionLabel, { color: palette.textSecondary, textAlign }]}>
              {t.planner.tableNameLabel}
            </Text>
            <TextInput
              value={title}
              onChangeText={setTitle}
              placeholder={
                isRTL
                  ? TABLE_TYPE_META[selectedType].shortLabelAr
                  : TABLE_TYPE_META[selectedType].shortLabel
              }
              placeholderTextColor={palette.textMuted}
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

            <TextInput
              value={subtitle}
              onChangeText={setSubtitle}
              placeholder={t.planner.tableSubtitlePlaceholder}
              placeholderTextColor={palette.textMuted}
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
          </ScrollView>

          <Pressable
            onPress={handleSubmit}
            style={({ pressed }) => [
              styles.createBtn,
              {
                backgroundColor: palette.primaryBg,
                opacity: pressed ? 0.82 : 1,
              },
            ]}
          >
            <Text style={[styles.createBtnText, { color: palette.primaryText }]}>
              {t.planner.createTableBtn}
            </Text>
          </Pressable>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    maxHeight: '86%',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    paddingHorizontal: 16,
    paddingTop: 10,
    gap: 10,
  },
  handle: { width: 40, height: 4, borderRadius: 99, alignSelf: 'center', marginBottom: 2 },
  headerRow: { alignItems: 'center', justifyContent: 'space-between' },
  title: { fontSize: 16, fontWeight: '800' },
  scroll: { maxHeight: 420 },
  scrollContent: { gap: 10, paddingBottom: 8 },
  sectionLabel: { fontSize: 12, fontWeight: '700' },
  templatesList: { gap: 8 },
  tplCard: {
    alignItems: 'center',
    gap: 10,
    padding: 11,
    borderRadius: 13,
  },
  tplIconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tplTextCol: { flex: 1, gap: 2 },
  tplTitleRow: { alignItems: 'center', gap: 6 },
  tplTitle: { fontSize: 13.5, fontWeight: '800' },
  tplDesc: { fontSize: 11.5, lineHeight: 15 },
  p9Pill: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 999,
    borderWidth: 1,
  },
  p9Text: { fontSize: 9.5, fontWeight: '800' },
  input: {
    borderWidth: 1,
    borderRadius: 11,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13.5,
    fontWeight: '600',
  },
  createBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 12,
    marginTop: 4,
  },
  createBtnText: { fontSize: 13.5, fontWeight: '800' },
});
