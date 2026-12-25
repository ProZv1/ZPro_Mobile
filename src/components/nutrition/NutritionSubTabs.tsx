import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import {
  BookOpen,
  Calendar,
  ClipboardList,
  ScanBarcode,
  ShoppingBag,
} from 'lucide-react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useI18n } from '../../i18n/I18nContext';

export type NutritionSubTabId = 'plan' | 'log' | 'foods' | 'scan' | 'budget';

interface NutritionSubTabsProps {
  activeSubTab: NutritionSubTabId;
  onSelectSubTab: (tab: NutritionSubTabId) => void;
}

const SUB_TABS: Array<{
  id: NutritionSubTabId;
  Icon: React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;
  upcomingBadge?: string;
}> = [
  { id: 'plan', Icon: Calendar },
  { id: 'log', Icon: ClipboardList },
  { id: 'foods', Icon: BookOpen },
  { id: 'scan', Icon: ScanBarcode },
  { id: 'budget', Icon: ShoppingBag },
];

export const NutritionSubTabs: React.FC<NutritionSubTabsProps> = ({
  activeSubTab,
  onSelectSubTab,
}) => {
  const { palette } = useTheme();
  const { isRTL, rowDirection, t } = useI18n();

  const orderedTabs = isRTL ? [...SUB_TABS].reverse() : SUB_TABS;

  return (
    <View style={styles.wrapper}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {orderedTabs.map(({ id, Icon, upcomingBadge }) => {
          const active = activeSubTab === id;
          return (
            <Pressable
              key={id}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                onSelectSubTab(id);
              }}
              style={({ pressed }) => [
                styles.pill,
                {
                  flexDirection: rowDirection,
                  backgroundColor: active ? palette.primaryBg : palette.card,
                  borderColor: active ? palette.primaryBg : palette.border,
                  opacity: pressed ? 0.8 : 1,
                },
              ]}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
            >
              <Icon
                size={14}
                strokeWidth={active ? 2.2 : 1.8}
                color={active ? palette.primaryText : palette.textSecondary}
              />
              <Text
                style={[
                  styles.pillLabel,
                  {
                    color: active ? palette.primaryText : palette.textPrimary,
                    fontWeight: active ? '800' : '600',
                  },
                ]}
              >
                {t.nutrition.subTabs[id]}
              </Text>
              {upcomingBadge && !active && (
                <View
                  style={[
                    styles.partTag,
                    {
                      backgroundColor: palette.surface,
                      borderColor: palette.border,
                    },
                  ]}
                >
                  <Text style={[styles.partTagText, { color: palette.textMuted }]}>
                    {upcomingBadge}
                  </Text>
                </View>
              )}
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    marginBottom: 2,
  },
  scrollContent: {
    gap: 8,
    paddingHorizontal: 2,
    paddingVertical: 2,
  },
  pill: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  pillLabel: {
    fontSize: 12.5,
  },
  partTag: {
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 999,
    borderWidth: 1,
  },
  partTagText: {
    fontSize: 9.5,
    fontWeight: '700',
  },
});
