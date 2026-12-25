import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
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
  CheckCircle2,
  Contrast,
  Database,
  Download,
  HardDrive,
  Languages,
  Moon,
  RotateCcw,
  Scale,
  Sun,
  RefreshCw,
  Upload,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useI18n } from '../../i18n/I18nContext';
import { useAppData } from '../../context/AppDataContext';
import { useSync } from '../../context/SyncContext';
import type { AppLanguage, ThemeMode } from '../../types/theme';

interface TopUtilitiesSheetProps {
  visible: boolean;
  onClose: () => void;
  onOpenLanSync: () => void;
}

export const TopUtilitiesSheet: React.FC<TopUtilitiesSheetProps> = ({
  visible,
  onClose,
  onOpenLanSync,
}) => {
  const { mode, palette, setTheme } = useTheme();
  const { language, rowDirection, textAlign, setLanguage, t } = useI18n();
  const {
    state,
    saveStatus,
    trackedFoods,
    allLogEntries,
    dailyMacroGoal,
    exportWorkspaceBackup,
    importWorkspaceBackup,
    exportNutritionPlan,
    importNutritionPlan,
    resetWorkspaceToDemo,
  } = useAppData();
  const { config: lanConfig, isPaired, syncState, pendingConflict, syncNow } = useSync();
  const insets = useSafeAreaInsets();

  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [statusFeedback, setStatusFeedback] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);

  const themeOptions: Array<{
    id: ThemeMode;
    label: string;
    Icon: React.ComponentType<{ size?: number; color?: string }>;
  }> = [
    { id: 'dark', label: t.themes.dark, Icon: Moon },
    { id: 'bw-dark', label: t.themes.bwDark, Icon: Contrast },
    { id: 'light', label: t.themes.light, Icon: Sun },
  ];

  const langOptions: Array<{ id: AppLanguage; label: string }> = [
    { id: 'en', label: t.language.en },
    { id: 'ar', label: t.language.ar },
  ];

  const runAction = async (
    key: string,
    fn: () => Promise<{ ok: boolean; cancelled?: boolean; message: string }>
  ) => {
    if (busyAction) return;
    Haptics.selectionAsync().catch(() => {});
    setBusyAction(key);
    setStatusFeedback(null);
    try {
      const res = await fn();
      if (!res.cancelled) {
        setStatusFeedback({ ok: res.ok, text: res.message });
        if (res.ok) {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        }
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleConfirmReset = () => {
    if (busyAction) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    Alert.alert(t.utilities.resetConfirmTitle, t.utilities.resetConfirmBody, [
      { text: t.utilities.cancel, style: 'cancel' },
      {
        text: t.utilities.confirmReset,
        style: 'destructive',
        onPress: async () => {
          setBusyAction('reset');
          try {
            await resetWorkspaceToDemo();
            setStatusFeedback({
              ok: true,
              text:
                language === 'ar'
                  ? 'تمت استعادة البيانات التجريبية بنجاح.'
                  : 'Workspace reset to default demo data.',
            });
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
              () => {}
            );
          } finally {
            setBusyAction(null);
          }
        },
      },
    ]);
  };

  const saveLabel =
    saveStatus === 'saving'
      ? t.utilities.storageSaving
      : saveStatus === 'error'
        ? t.utilities.storageError
        : t.utilities.storageSaved;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <Animated.View
        entering={FadeIn.duration(160)}
        exiting={FadeOut.duration(140)}
        style={[styles.backdrop, { backgroundColor: palette.overlay }]}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />

        <Animated.View
          entering={SlideInDown.springify().damping(28).stiffness(340)}
          exiting={SlideOutDown.duration(180)}
          style={[
            styles.sheet,
            {
              backgroundColor: palette.card,
              borderColor: palette.borderStrong,
              paddingBottom: Math.max(insets.bottom, 16) + 12,
            },
          ]}
        >
          <View style={[styles.handle, { backgroundColor: palette.borderStrong }]} />

          <View style={[styles.header, { flexDirection: rowDirection }]}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.title, { color: palette.textPrimary, textAlign }]}>
                {t.utilities.title}
              </Text>
              <Text style={[styles.subtitle, { color: palette.textSecondary, textAlign }]}>
                {t.utilities.subtitle}
              </Text>
            </View>
            <Pressable
              onPress={onClose}
              style={[
                styles.closeIconBtn,
                { backgroundColor: palette.surface, borderColor: palette.border },
              ]}
            >
              <X size={18} color={palette.textPrimary} />
            </Pressable>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollBody}
          >
            {/* 3-Way Theme Switcher */}
            <View style={styles.section}>
              <Text style={[styles.sectionLabel, { color: palette.textSecondary, textAlign }]}>
                {t.themes.title}
              </Text>
              <View style={[styles.segmentRow, { flexDirection: rowDirection }]}>
                {themeOptions.map(({ id, label, Icon }) => {
                  const active = mode === id;
                  return (
                    <Pressable
                      key={id}
                      onPress={() => setTheme(id)}
                      style={[
                        styles.segmentBtn,
                        {
                          flexDirection: rowDirection,
                          backgroundColor: active ? palette.primaryBg : palette.surface,
                          borderColor: active ? palette.primaryBg : palette.border,
                        },
                      ]}
                    >
                      <Icon
                        size={15}
                        color={active ? palette.primaryText : palette.textSecondary}
                      />
                      <Text
                        style={[
                          styles.segmentText,
                          { color: active ? palette.primaryText : palette.textPrimary },
                        ]}
                      >
                        {label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Language & RTL Switcher */}
            <View style={styles.section}>
              <Text style={[styles.sectionLabel, { color: palette.textSecondary, textAlign }]}>
                {t.language.title}
              </Text>
              <View style={[styles.segmentRow, { flexDirection: rowDirection }]}>
                {langOptions.map(({ id, label }) => {
                  const active = language === id;
                  return (
                    <Pressable
                      key={id}
                      onPress={() => setLanguage(id)}
                      style={[
                        styles.segmentBtn,
                        {
                          flexDirection: rowDirection,
                          backgroundColor: active ? palette.primaryBg : palette.surface,
                          borderColor: active ? palette.primaryBg : palette.border,
                        },
                      ]}
                    >
                      <Languages
                        size={15}
                        color={active ? palette.primaryText : palette.textSecondary}
                      />
                      <Text
                        style={[
                          styles.segmentText,
                          { color: active ? palette.primaryText : palette.textPrimary },
                        ]}
                      >
                        {label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Live SQLite Storage Health & Counts */}
            <View
              style={[
                styles.storageCard,
                {
                  backgroundColor: palette.surface,
                  borderColor: palette.border,
                },
              ]}
            >
              <View style={[styles.storageHeader, { flexDirection: rowDirection }]}>
                <Database size={16} color={palette.success} />
                <Text style={[styles.infoTitle, { color: palette.textPrimary, flex: 1, textAlign }]}>
                  {t.utilities.storageTitle}
                </Text>
                <Text
                  style={[
                    styles.savePill,
                    {
                      color: saveStatus === 'error' ? palette.danger : palette.success,
                    },
                  ]}
                >
                  {saveLabel}
                </Text>
              </View>

              <View style={[styles.statsGrid, { flexDirection: rowDirection }]}>
                {[
                  { label: t.utilities.statTables, value: state.tables.length },
                  { label: t.utilities.statHabits, value: state.habits.length },
                  { label: t.utilities.statFoods, value: trackedFoods.length },
                  { label: t.utilities.statLogs, value: allLogEntries.length },
                ].map((stat) => (
                  <View
                    key={stat.label}
                    style={[
                      styles.statCell,
                      {
                        backgroundColor: palette.card,
                        borderColor: palette.border,
                      },
                    ]}
                  >
                    <Text style={[styles.statValue, { color: palette.textPrimary }]}>
                      {stat.value}
                    </Text>
                    <Text style={[styles.statLabel, { color: palette.textMuted }]}>
                      {stat.label}
                    </Text>
                  </View>
                ))}
              </View>
            </View>

            {/* Live Backup & Restore Actions */}
            <View
              style={[
                styles.storageCard,
                {
                  backgroundColor: palette.surface,
                  borderColor: palette.border,
                },
              ]}
            >
              <View style={[styles.storageHeader, { flexDirection: rowDirection }]}>
                <HardDrive size={16} color={palette.textSecondary} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.infoTitle, { color: palette.textPrimary, textAlign }]}>
                    {t.utilities.backupTitle}
                  </Text>
                  <Text style={[styles.infoDesc, { color: palette.textMuted, textAlign }]}>
                    {t.utilities.backupDesc}
                  </Text>
                </View>
              </View>

              <View style={[styles.actionRow, { flexDirection: rowDirection }]}>
                <Pressable
                  disabled={busyAction !== null}
                  onPress={() => runAction('export-all', exportWorkspaceBackup)}
                  style={({ pressed }) => [
                    styles.actionBtn,
                    {
                      flexDirection: rowDirection,
                      backgroundColor: palette.primaryBg,
                      borderColor: palette.primaryBg,
                      opacity: pressed || busyAction ? 0.78 : 1,
                    },
                  ]}
                >
                  {busyAction === 'export-all' ? (
                    <ActivityIndicator size="small" color={palette.primaryText} />
                  ) : (
                    <Download size={14} color={palette.primaryText} />
                  )}
                  <Text style={[styles.actionBtnText, { color: palette.primaryText }]}>
                    {t.utilities.exportBackup}
                  </Text>
                </Pressable>

                <Pressable
                  disabled={busyAction !== null}
                  onPress={() => runAction('import-all', importWorkspaceBackup)}
                  style={({ pressed }) => [
                    styles.actionBtn,
                    {
                      flexDirection: rowDirection,
                      backgroundColor: palette.card,
                      borderColor: palette.borderStrong,
                      opacity: pressed || busyAction ? 0.78 : 1,
                    },
                  ]}
                >
                  {busyAction === 'import-all' ? (
                    <ActivityIndicator size="small" color={palette.textPrimary} />
                  ) : (
                    <Upload size={14} color={palette.textPrimary} />
                  )}
                  <Text style={[styles.actionBtnText, { color: palette.textPrimary }]}>
                    {t.utilities.importBackup}
                  </Text>
                </Pressable>
              </View>

              <View style={[styles.actionRow, { flexDirection: rowDirection }]}>
                <Pressable
                  disabled={busyAction !== null}
                  onPress={() => runAction('export-plan', exportNutritionPlan)}
                  style={({ pressed }) => [
                    styles.secondaryBtn,
                    {
                      flexDirection: rowDirection,
                      backgroundColor: palette.card,
                      borderColor: palette.border,
                      opacity: pressed || busyAction ? 0.78 : 1,
                    },
                  ]}
                >
                  <Download size={13} color={palette.textSecondary} />
                  <Text style={[styles.secondaryBtnText, { color: palette.textSecondary }]}>
                    {t.utilities.exportPlan}
                  </Text>
                </Pressable>

                <Pressable
                  disabled={busyAction !== null}
                  onPress={() => runAction('import-plan', importNutritionPlan)}
                  style={({ pressed }) => [
                    styles.secondaryBtn,
                    {
                      flexDirection: rowDirection,
                      backgroundColor: palette.card,
                      borderColor: palette.border,
                      opacity: pressed || busyAction ? 0.78 : 1,
                    },
                  ]}
                >
                  <Upload size={13} color={palette.textSecondary} />
                  <Text style={[styles.secondaryBtnText, { color: palette.textSecondary }]}>
                    {t.utilities.importPlan}
                  </Text>
                </Pressable>
              </View>

              {statusFeedback && (
                <View
                  style={[
                    styles.feedbackBanner,
                    {
                      flexDirection: rowDirection,
                      backgroundColor: palette.card,
                      borderColor: statusFeedback.ok ? palette.success : palette.danger,
                    },
                  ]}
                >
                  <CheckCircle2
                    size={14}
                    color={statusFeedback.ok ? palette.success : palette.danger}
                  />
                  <Text
                    style={[
                      styles.feedbackText,
                      {
                        color: statusFeedback.ok ? palette.textPrimary : palette.danger,
                        textAlign,
                      },
                    ]}
                  >
                    {statusFeedback.text}
                  </Text>
                </View>
              )}
            </View>

            {/* Status Cards: Goals, LAN Sync & Reset */}
            <View style={styles.infoStack}>
              <View
                style={[
                  styles.infoRow,
                  {
                    flexDirection: rowDirection,
                    backgroundColor: palette.surface,
                    borderColor: palette.border,
                  },
                ]}
              >
                <Scale size={17} color={palette.textSecondary} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.infoTitle, { color: palette.textPrimary, textAlign }]}>
                    {t.utilities.goalsTitle} · {Math.round(dailyMacroGoal.calorieGoal)} kcal
                  </Text>
                  <Text style={[styles.infoDesc, { color: palette.textMuted, textAlign }]}>
                    {t.utilities.goalsDesc} · P {dailyMacroGoal.proteinGoalGrams} جم / C{' '}
                    {dailyMacroGoal.carbsGoalGrams} جم / F {dailyMacroGoal.fatGoalGrams} جم
                  </Text>
                </View>
              </View>

              <View
                style={[
                  styles.infoRow,
                  {
                    flexDirection: rowDirection,
                    backgroundColor: palette.surface,
                    borderColor: pendingConflict ? palette.warning : palette.border,
                  },
                ]}
              >
                <Pressable
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    onOpenLanSync();
                  }}
                  style={({ pressed }) => [
                    styles.lanInfoTouch,
                    {
                      flexDirection: rowDirection,
                      opacity: pressed ? 0.78 : 1,
                    },
                  ]}
                >
                  {syncState === 'connected' || syncState === 'syncing' ? (
                    <Wifi size={17} color={pendingConflict ? palette.warning : palette.success} />
                  ) : (
                    <WifiOff size={17} color={palette.textSecondary} />
                  )}
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.infoTitle, { color: palette.textPrimary, textAlign }]}>
                      {t.utilities.lanSyncTitle}
                      {isPaired && lanConfig ? ` · ${lanConfig.deviceName}` : ''}
                    </Text>
                    <Text style={[styles.infoDesc, { color: palette.textMuted, textAlign }]}>
                      {isPaired && lanConfig
                        ? `${t.syncPill[syncState]} · ${lanConfig.host}:${lanConfig.port}`
                        : t.utilities.lanSyncOffline}
                    </Text>
                  </View>
                </Pressable>
                {isPaired ? (
                  <Pressable
                    disabled={busyAction !== null}
                    onPress={() => {
                      runAction('lan-quick-sync', async () => {
                        const res = await syncNow();
                        return { ok: res.ok, message: res.message };
                      });
                    }}
                    style={({ pressed }) => [
                      styles.lanActionBtn,
                      {
                        flexDirection: rowDirection,
                        backgroundColor: palette.primaryBg,
                        borderColor: palette.primaryBg,
                        opacity: pressed || busyAction ? 0.78 : 1,
                      },
                    ]}
                  >
                    {busyAction === 'lan-quick-sync' ? (
                      <ActivityIndicator size="small" color={palette.primaryText} />
                    ) : (
                      <RefreshCw size={12} color={palette.primaryText} />
                    )}
                    <Text style={[styles.lanActionText, { color: palette.primaryText }]}>
                      {t.lanSync.syncNow}
                    </Text>
                  </Pressable>
                ) : (
                  <Pressable
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      onOpenLanSync();
                    }}
                    style={({ pressed }) => [
                      styles.lanActionBtn,
                      {
                        backgroundColor: palette.card,
                        borderColor: palette.borderStrong,
                        opacity: pressed ? 0.78 : 1,
                      },
                    ]}
                  >
                    <Text style={[styles.lanActionText, { color: palette.textPrimary }]}>
                      {t.utilities.lanSyncPairBtn}
                    </Text>
                  </Pressable>
                )}
              </View>

              <View
                style={[
                  styles.infoRow,
                  {
                    flexDirection: rowDirection,
                    backgroundColor: palette.surface,
                    borderColor: palette.border,
                  },
                ]}
              >
                <RotateCcw size={17} color={palette.danger} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.infoTitle, { color: palette.textPrimary, textAlign }]}>
                    {t.utilities.resetTitle}
                  </Text>
                  <Text style={[styles.infoDesc, { color: palette.textMuted, textAlign }]}>
                    {t.utilities.resetDesc}
                  </Text>
                </View>
                <Pressable
                  disabled={busyAction !== null}
                  onPress={handleConfirmReset}
                  style={({ pressed }) => [
                    styles.resetBtn,
                    {
                      borderColor: palette.danger,
                      opacity: pressed || busyAction ? 0.7 : 1,
                    },
                  ]}
                >
                  <Text style={[styles.resetBtnText, { color: palette.danger }]}>
                    {t.utilities.resetButton}
                  </Text>
                </Pressable>
              </View>
            </View>
          </ScrollView>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '88%',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: 1,
    borderBottomWidth: 0,
    paddingHorizontal: 20,
    paddingTop: 10,
    gap: 14,
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 999,
    marginBottom: 2,
  },
  header: {
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  title: {
    fontSize: 19,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: 12,
    marginTop: 2,
  },
  closeIconBtn: {
    width: 34,
    height: 34,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollBody: {
    gap: 14,
    paddingBottom: 8,
  },
  section: {
    gap: 8,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.3,
    textTransform: 'uppercase',
  },
  segmentRow: {
    gap: 8,
  },
  segmentBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    paddingHorizontal: 8,
    borderRadius: 14,
    borderWidth: 1,
  },
  segmentText: {
    fontSize: 12,
    fontWeight: '700',
  },
  storageCard: {
    padding: 13,
    borderRadius: 16,
    borderWidth: 1,
    gap: 10,
  },
  storageHeader: {
    alignItems: 'center',
    gap: 10,
  },
  savePill: {
    fontSize: 11,
    fontWeight: '700',
  },
  statsGrid: {
    gap: 8,
  },
  statCell: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
  },
  statValue: {
    fontSize: 15,
    fontWeight: '800',
  },
  statLabel: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 1,
  },
  actionRow: {
    gap: 8,
  },
  actionBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  actionBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  secondaryBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  secondaryBtnText: {
    fontSize: 11,
    fontWeight: '700',
  },
  feedbackBanner: {
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  feedbackText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
  },
  infoStack: {
    gap: 8,
  },
  infoRow: {
    alignItems: 'center',
    gap: 12,
    padding: 13,
    borderRadius: 16,
    borderWidth: 1,
  },
  infoTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  infoDesc: {
    fontSize: 12,
    marginTop: 2,
  },
  resetBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
  },
  resetBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  lanInfoTouch: {
    flex: 1,
    alignItems: 'center',
    gap: 12,
  },
  lanActionBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
  },
  lanActionText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
});
