import React, { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import {
  Database,
  Layers,
  RotateCcw,
  ShoppingBag,
  Trash2,
} from 'lucide-react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useI18n } from '../../i18n/I18nContext';
import { useAppData } from '../../context/AppDataContext';
import { SurfaceCard } from '../common/SurfaceCard';
import { PlanOverviewCard } from './PlanOverviewCard';
import { ShoppingBudgetView } from './ShoppingBudgetView';
import { PlanFoodDbView } from './PlanFoodDbView';

type BudgetMode = 'overview' | 'shopping' | 'db';

interface BudgetHubViewProps {
  onJumpToPlanDay: (dayNumber: number) => void;
}

export const BudgetHubView: React.FC<BudgetHubViewProps> = ({
  onJumpToPlanDay,
}) => {
  const { palette } = useTheme();
  const { rowDirection, textAlign, t } = useI18n();
  const { state, resetNutritionPlan, resetWorkspaceToDemo } = useAppData();

  const [mode, setMode] = useState<BudgetMode>('overview');

  const handleResetPlan = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(
      () => {}
    );
    Alert.alert(
      t.nutrition.budget.resetPlanTitle,
      t.nutrition.budget.resetPlanBody,
      [
        { text: t.nutrition.ocr.cancelBtn, style: 'cancel' },
        {
          text: t.nutrition.budget.resetPlanConfirm,
          style: 'destructive',
          onPress: () => {
            resetNutritionPlan();
            Haptics.notificationAsync(
              Haptics.NotificationFeedbackType.Success
            ).catch(() => {});
          },
        },
      ]
    );
  };

  const handleResetAll = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(
      () => {}
    );
    Alert.alert(
      t.nutrition.budget.resetAllTitle,
      t.nutrition.budget.resetAllBody,
      [
        { text: t.nutrition.ocr.cancelBtn, style: 'cancel' },
        {
          text: t.nutrition.budget.resetAllConfirm,
          style: 'destructive',
          onPress: async () => {
            await resetWorkspaceToDemo();
            Haptics.notificationAsync(
              Haptics.NotificationFeedbackType.Success
            ).catch(() => {});
          },
        },
      ]
    );
  };

  const tabs: Array<{
    id: BudgetMode;
    label: string;
    Icon: React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;
  }> = [
    { id: 'overview', label: t.nutrition.budget.tabOverview, Icon: Layers },
    { id: 'shopping', label: t.nutrition.budget.tabShopping, Icon: ShoppingBag },
    { id: 'db', label: t.nutrition.budget.tabDb, Icon: Database },
  ];

  return (
    <View style={styles.root}>
      {/* Segmented Switch */}
      <View
        style={[
          styles.modeSwitch,
          {
            flexDirection: rowDirection,
            backgroundColor: palette.card,
            borderColor: palette.border,
          },
        ]}
      >
        {tabs.map(({ id, label, Icon }) => {
          const active = mode === id;
          return (
            <Pressable
              key={id}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                setMode(id);
              }}
              style={[
                styles.modeBtn,
                {
                  flexDirection: rowDirection,
                  backgroundColor: active ? palette.primaryBg : 'transparent',
                },
              ]}
            >
              <Icon
                size={14}
                strokeWidth={active ? 2.3 : 1.9}
                color={active ? palette.primaryText : palette.textSecondary}
              />
              <Text
                numberOfLines={1}
                style={[
                  styles.modeText,
                  {
                    color: active ? palette.primaryText : palette.textSecondary,
                    fontWeight: active ? '800' : '600',
                  },
                ]}
              >
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {mode === 'overview' && (
        <PlanOverviewCard
          plan={state.nutrition}
          onJumpToDay={onJumpToPlanDay}
        />
      )}

      {mode === 'shopping' && <ShoppingBudgetView />}

      {mode === 'db' && <PlanFoodDbView />}

      {/* Safe Double-Confirmed Data Reset Card */}
      <SurfaceCard padding={14} style={styles.resetCard}>
        <Text style={[styles.resetTitle, { color: palette.textPrimary, textAlign }]}>
          {t.nutrition.budget.resetSectionTitle}
        </Text>
        <Text style={[styles.resetDesc, { color: palette.textSecondary, textAlign }]}>
          {t.nutrition.budget.resetSectionDesc}
        </Text>

        <View style={styles.resetActions}>
          <Pressable
            onPress={handleResetPlan}
            style={({ pressed }) => [
              styles.resetBtn,
              {
                flexDirection: rowDirection,
                backgroundColor: palette.surface,
                borderColor: palette.borderStrong,
                opacity: pressed ? 0.8 : 1,
              },
            ]}
          >
            <RotateCcw size={15} color={palette.textPrimary} />
            <Text style={[styles.resetBtnText, { color: palette.textPrimary }]}>
              {t.nutrition.budget.resetPlanBtn}
            </Text>
          </Pressable>

          <Pressable
            onPress={handleResetAll}
            style={({ pressed }) => [
              styles.resetBtn,
              {
                flexDirection: rowDirection,
                backgroundColor: palette.surface,
                borderColor: palette.textPrimary,
                opacity: pressed ? 0.8 : 1,
              },
            ]}
          >
            <Trash2 size={15} color={palette.textPrimary} />
            <Text style={[styles.resetBtnText, { color: palette.textPrimary }]}>
              {t.nutrition.budget.resetAllBtn}
            </Text>
          </Pressable>
        </View>
      </SurfaceCard>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { gap: 12 },
  modeSwitch: {
    padding: 4,
    borderRadius: 14,
    borderWidth: 1,
    gap: 4,
  },
  modeBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 10,
    paddingHorizontal: 4,
    borderRadius: 10,
  },
  modeText: { fontSize: 11.5 },
  resetCard: { gap: 8, marginTop: 4 },
  resetTitle: { fontSize: 14, fontWeight: '800' },
  resetDesc: { fontSize: 12, lineHeight: 17 },
  resetActions: { gap: 8, marginTop: 2 },
  resetBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1,
  },
  resetBtnText: { fontSize: 12.5, fontWeight: '800' },
});
