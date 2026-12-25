import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useTheme } from '../../theme/ThemeContext';
import { useAppData } from '../../context/AppDataContext';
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

const TabPane: React.FC<{ active: boolean; children: React.ReactNode }> = ({
  active,
  children,
}) => {
  const opacity = useSharedValue(active ? 1 : 0);
  const translateY = useSharedValue(active ? 0 : 8);

  useEffect(() => {
    if (active) {
      opacity.value = withSpring(1, { stiffness: 360, damping: 32 });
      translateY.value = withSpring(0, { stiffness: 360, damping: 32 });
    } else {
      opacity.value = 0;
      translateY.value = 8;
    }
  }, [active, opacity, translateY]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }],
  }));

  return (
    <Animated.View
      pointerEvents={active ? 'auto' : 'none'}
      style={[
        styles.tabPane,
        !active && styles.hiddenPane,
        animatedStyle,
      ]}
    >
      {children}
    </Animated.View>
  );
};

export const AppShell: React.FC = () => {
  const { palette } = useTheme();
  const { state, setActiveTab } = useAppData();
  const { syncState, pendingConflict } = useSync();
  const [utilitiesOpen, setUtilitiesOpen] = useState(false);
  const [lanSyncOpen, setLanSyncOpen] = useState(false);

  const activeTab = state.activeTab;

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
        onPressSync={() => setLanSyncOpen(true)}
        onOpenUtilities={() => setUtilitiesOpen(true)}
      />

      {/* Keep-alive mounted panes preserve scroll position & eliminate tab-switch stutter */}
      <View style={styles.contentHost}>
        <TabPane active={activeTab === 'planner'}>
          <PlannerTabScreen />
        </TabPane>
        <TabPane active={activeTab === 'today'}>
          <TodayTabScreen />
        </TabPane>
        <TabPane active={activeTab === 'habits'}>
          <HabitsTabScreen />
        </TabPane>
        <TabPane active={activeTab === 'nutrition'}>
          <NutritionTabScreen />
        </TabPane>
        <TabPane active={activeTab === 'analytics'}>
          <AnalyticsTabScreen />
        </TabPane>
      </View>

      <AiFloatingButton />
      <FloatingDock activeTab={activeTab} onSelectTab={setActiveTab} />

      <TopUtilitiesSheet
        visible={utilitiesOpen}
        onClose={() => setUtilitiesOpen(false)}
        onOpenLanSync={() => {
          setUtilitiesOpen(false);
          setLanSyncOpen(true);
        }}
      />

      <LanSyncModal
        visible={lanSyncOpen}
        onClose={() => setLanSyncOpen(false)}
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
  },
  tabPane: {
    ...StyleSheet.absoluteFillObject,
  },
  hiddenPane: {
    display: 'none',
  },
});
