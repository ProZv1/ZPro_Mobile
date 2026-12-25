import React, { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import {
  BarChart3,
  CheckSquare,
  LayoutGrid,
  Sparkles,
  Utensils,
} from 'lucide-react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useI18n } from '../../i18n/I18nContext';
import type { NavTab } from '../../types/theme';

interface FloatingDockProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
}

const DOCK_ITEMS: Array<{
  id: NavTab;
  Icon: React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;
}> = [
  { id: 'planner', Icon: LayoutGrid },
  { id: 'today', Icon: Sparkles },
  { id: 'habits', Icon: CheckSquare },
  { id: 'nutrition', Icon: Utensils },
  { id: 'analytics', Icon: BarChart3 },
];

const DockItemButton: React.FC<{
  id: NavTab;
  label: string;
  active: boolean;
  Icon: React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;
  onPress: () => void;
}> = ({ label, active, Icon, onPress }) => {
  const { palette } = useTheme();
  const scale = useSharedValue(1);
  const activeProgress = useSharedValue(active ? 1 : 0);

  useEffect(() => {
    activeProgress.value = withSpring(active ? 1 : 0, {
      stiffness: 420,
      damping: 30,
      mass: 0.7,
    });
  }, [active, activeProgress]);

  const animatedContainer = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const animatedPill = useAnimatedStyle(() => ({
    opacity: activeProgress.value,
    transform: [{ scale: 0.88 + activeProgress.value * 0.12 }],
  }));

  return (
    <Pressable
      onPress={() => {
        Haptics.selectionAsync().catch(() => {});
        onPress();
      }}
      onPressIn={() => {
        scale.value = withSpring(0.92, { stiffness: 520, damping: 28 });
      }}
      onPressOut={() => {
        scale.value = withSpring(1, { stiffness: 420, damping: 26 });
      }}
      style={styles.itemPressable}
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      accessibilityLabel={label}
    >
      <Animated.View style={[styles.itemInner, animatedContainer]}>
        <Animated.View
          style={[
            styles.activePill,
            { backgroundColor: palette.activeTabBg },
            animatedPill,
          ]}
        />
        <Icon
          size={19}
          strokeWidth={active ? 2.2 : 1.8}
          color={active ? palette.activeTabIcon : palette.inactiveTabIcon}
        />
        <Text
          numberOfLines={1}
          style={[
            styles.itemLabel,
            {
              color: active ? palette.activeTabIcon : palette.inactiveTabIcon,
              fontWeight: active ? '700' : '500',
            },
          ]}
        >
          {label}
        </Text>
      </Animated.View>
    </Pressable>
  );
};

export const FloatingDock: React.FC<FloatingDockProps> = ({
  activeTab,
  onSelectTab,
}) => {
  const { palette } = useTheme();
  const { rowDirection, t } = useI18n();
  const insets = useSafeAreaInsets();

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.wrapper,
        { bottom: Math.max(insets.bottom, 10) + 6 },
      ]}
    >
      <View
        style={[
          styles.dock,
          {
            flexDirection: rowDirection,
            backgroundColor: palette.dockBg,
            borderColor: palette.borderStrong,
          },
        ]}
      >
        {DOCK_ITEMS.map(({ id, Icon }) => (
          <DockItemButton
            key={id}
            id={id}
            label={t.tabs[id]}
            active={activeTab === id}
            Icon={Icon}
            onPress={() => onSelectTab(id)}
          />
        ))}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: 14,
    right: 14,
    alignItems: 'center',
  },
  dock: {
    width: '100%',
    maxWidth: 460,
    borderRadius: 24,
    borderWidth: 1,
    paddingHorizontal: 6,
    paddingVertical: 6,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.35,
    shadowRadius: 20,
    elevation: 14,
  },
  itemPressable: {
    flex: 1,
  },
  itemInner: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 7,
    borderRadius: 18,
    gap: 3,
  },
  activePill: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 18,
  },
  itemLabel: {
    fontSize: 10,
    letterSpacing: 0.1,
  },
});
