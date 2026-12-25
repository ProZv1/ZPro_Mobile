import React, { memo, useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useTheme } from '../../theme/ThemeContext';
import { useNavState } from '../../context/AppDataContext';
import { useSync } from '../../context/SyncContext';
import { TopBar } from './TopBar';
import { FloatingDock } from './FloatingDock';
import { TopUtilitiesSheet } from './TopUtilitiesSheet';
import { LanSyncModal } from './LanSyncModal';
import { AiFloatingButton } from './AiFloatingButton';
import { PlannerTabScreen } from '../../screens/PlannerTabScreen';
import { TodayTabScreen } from '../../screens/TodayTabScreen';
import { HabitsTabScreen } from '../../screens/HabitsTabScreen';
import { NutritionTabScreen } from '../../screens/NutritionTabScreen';
import { AnalyticsTabScreen } from '../../screens/AnalyticsTabScreen';
import type { NavTab } from '../../types/theme';

const MemoPlanner = memo(PlannerTabScreen);
const MemoToday = memo(TodayTabScreen);
const MemoHabits = memo(HabitsTabScreen);
const MemoNutrition = memo(NutritionTabScreen);
const MemoAnalytics = memo(AnalyticsTabScreen);

const TabPane: React.FC<{ active: boolean; children: React.ReactNode }> = memo(
  ({ active, children }) => {
    const progress = useSharedValue(active ? 1 : 0);

    useEffect(() => {
      progress.value = withTiming(active ? 1 : 0, {
        duration: active ? 170 : 110,
        easing: Easing.out(Easing.cubic),
      });
    }, [active, progress]);

    const animatedStyle = useAnimatedStyle(() => ({
      opacity: progress.value,
      transform: [{ translateY: (1 - progress.value) * 6 }],
    }));

    return (
      <Animated.View
        pointerEvents={active ? 'auto' : 'none'}
        collapsable={false}
        style={[
          styles.tabPane,
          { zIndex: active ? 2 : 0 },
          animatedStyle,
        ]}
      >
        {children}
      </Animated.View>
    );
  }
);

export const AppShell: React.FC = () => {
  const { palette } = useTheme();
  const { activeTab, setActiveTab } = useNavState();
  const { syncState, pendingConflict } = useSync();
  const [utilitiesOpen, setUtilitiesOpen] = useState(false);
  const [lanSyncOpen, setLanSyncOpen] = useState(false);

  // Lazy-mount tabs on first visit so initial render & taps stay instant
  const [visitedTabs, setVisitedTabs] = useState<Record<NavTab, boolean>>(() => ({
    planner: activeTab === 'planner',
    today: activeTab === 'today',
    habits: activeTab === 'habits',
    nutrition: activeTab === 'nutrition',
    analytics: activeTab === 'analytics',
  }));

  useEffect(() => {
    setVisitedTabs((prev) =>
      prev[activeTab] ? prev : { ...prev, [activeTab]: true }
    );
  }, [activeTab]);

  const handleOpenUtilities = useCallback(() => setUtilitiesOpen(true), []);
  const handleCloseUtilities = useCallback(() => setUtilitiesOpen(false), []);
  const handleOpenLanSync = useCallback(() => setLanSyncOpen(true), []);
  const handleCloseLanSync = useCallback(() => setLanSyncOpen(false), []);
  const handleSwitchToLanSync = useCallback(() => {
    setUtilitiesOpen(false);
    setTimeout(() => setLanSyncOpen(true), 180);
  }, []);

  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={[styles.safeRoot, { backgroundColor: palette.canvas }]}
    >
      <StatusBar
        style={palette.isDark ? 'light' : 'dark'}
        backgroundColor={palette.canvas}
      />

      <TopBar
        activeTab={activeTab}
        syncState={syncState}
        hasConflict={Boolean(pendingConflict)}
        onPressSync={handleOpenLanSync}
        onOpenUtilities={handleOpenUtilities}
      />

      <View style={styles.contentHost}>
        {visitedTabs.planner && (
          <TabPane active={activeTab === 'planner'}>
            <MemoPlanner />
          </TabPane>
        )}
        {visitedTabs.today && (
          <TabPane active={activeTab === 'today'}>
            <MemoToday />
          </TabPane>
        )}
        {visitedTabs.habits && (
          <TabPane active={activeTab === 'habits'}>
            <MemoHabits />
          </TabPane>
        )}
        {visitedTabs.nutrition && (
          <TabPane active={activeTab === 'nutrition'}>
            <MemoNutrition />
          </TabPane>
        )}
        {visitedTabs.analytics && (
          <TabPane active={activeTab === 'analytics'}>
            <MemoAnalytics />
          </TabPane>
        )}
      </View>

      <AiFloatingButton />
      <FloatingDock activeTab={activeTab} onSelectTab={setActiveTab} />

      <TopUtilitiesSheet
        visible={utilitiesOpen}
        onClose={handleCloseUtilities}
        onOpenLanSync={handleSwitchToLanSync}
      />

      <LanSyncModal
        visible={lanSyncOpen}
        onClose={handleCloseLanSync}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeRoot: {
    flex: 1,
  },
  contentHost: {
    flex: 1,
    overflow: 'hidden',
  },
  tabPane: {
    ...StyleSheet.absoluteFillObject,
  },
});
