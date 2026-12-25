import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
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
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import {
  AlertTriangle,
  ArrowDownToLine,
  ArrowUpFromLine,
  CheckCircle2,
  Laptop,
  QrCode,
  RefreshCw,
  Smartphone,
  Unlink,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useI18n } from '../../i18n/I18nContext';
import { useSync } from '../../context/SyncContext';
import { DEFAULT_LAN_SYNC_PORT } from '../../types/sync';

interface LanSyncModalProps {
  visible: boolean;
  onClose: () => void;
}

export const LanSyncModal: React.FC<LanSyncModalProps> = ({ visible, onClose }) => {
  const { palette } = useTheme();
  const { language, rowDirection, textAlign, t } = useI18n();
  const {
    config,
    isPaired,
    syncState,
    lastError,
    pendingConflict,
    pairFromQrString,
    pairManually,
    testConnection,
    syncNow,
    pullFromDesktop,
    pushToDesktop,
    resolveConflict,
    setAutoSync,
    unpair,
    clearError,
  } = useSync();
  const insets = useSafeAreaInsets();
  const [permission, requestPermission] = useCameraPermissions();

  const [scannerOpen, setScannerOpen] = useState(false);
  const [scanLocked, setScanLocked] = useState(false);
  const [hostInput, setHostInput] = useState('');
  const [portInput, setPortInput] = useState(String(DEFAULT_LAN_SYNC_PORT));
  const [tokenInput, setTokenInput] = useState('');
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (config) {
      setHostInput(config.host);
      setPortInput(String(config.port));
      setTokenInput(config.token);
    }
  }, [config]);

  useEffect(() => {
    if (!visible) {
      setScannerOpen(false);
      setScanLocked(false);
    }
  }, [visible]);

  const runSyncAction = async (
    key: string,
    fn: () => Promise<{ ok: boolean; message: string }>
  ) => {
    if (busyKey) return;
    Haptics.selectionAsync().catch(() => {});
    clearError();
    setBusyKey(key);
    setFeedback(null);
    try {
      const res = await fn();
      setFeedback({ ok: res.ok, text: res.message });
      if (res.ok) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      }
    } finally {
      setBusyKey(null);
    }
  };

  const handleOpenScanner = async () => {
    Haptics.selectionAsync().catch(() => {});
    clearError();
    setFeedback(null);
    if (!permission?.granted) {
      const req = await requestPermission();
      if (!req.granted) {
        setFeedback({ ok: false, text: t.lanSync.cameraPermissionDenied });
        return;
      }
    }
    setScanLocked(false);
    setScannerOpen(true);
  };

  const handleBarcodeScanned = async (result: { data: string }) => {
    if (scanLocked || !result.data) return;
    setScanLocked(true);
    setScannerOpen(false);
    await runSyncAction('qr', () => pairFromQrString(result.data));
  };

  const handleManualPair = async () => {
    await runSyncAction('pair', () =>
      pairManually({
        host: hostInput,
        port: Number(portInput) || DEFAULT_LAN_SYNC_PORT,
        token: tokenInput,
      })
    );
  };

  const handleConfirmUnpair = () => {
    Alert.alert(t.lanSync.unpairConfirmTitle, t.lanSync.unpairConfirmBody, [
      { text: t.utilities.cancel, style: 'cancel' },
      {
        text: t.lanSync.unpairBtn,
        style: 'destructive',
        onPress: async () => {
          await unpair();
          setHostInput('');
          setPortInput(String(DEFAULT_LAN_SYNC_PORT));
          setTokenInput('');
          setFeedback({ ok: true, text: t.lanSync.unpairedDone });
        },
      },
    ]);
  };

  const formatTimestamp = (iso: string | null | undefined) => {
    if (!iso) return t.lanSync.never;
    try {
      return new Date(iso).toLocaleString(language === 'ar' ? 'ar-EG' : undefined);
    } catch {
      return iso;
    }
  };

  const isConnected = syncState === 'connected' || syncState === 'syncing';
  const statusColor = isConnected ? palette.success : palette.textMuted;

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

          {/* Header */}
          <View style={[styles.header, { flexDirection: rowDirection }]}>
            <View style={[styles.headerLeft, { flexDirection: rowDirection }]}>
              <View
                style={[
                  styles.iconBadge,
                  { backgroundColor: palette.surface, borderColor: palette.borderStrong },
                ]}
              >
                {isConnected ? (
                  <Wifi size={18} color={palette.success} />
                ) : (
                  <WifiOff size={18} color={palette.textMuted} />
                )}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.title, { color: palette.textPrimary, textAlign }]}>
                  {t.lanSync.title}
                </Text>
                <Text style={[styles.subtitle, { color: palette.textSecondary, textAlign }]}>
                  {t.lanSync.subtitle}
                </Text>
              </View>
            </View>
            <Pressable
              onPress={onClose}
              style={[
                styles.closeBtn,
                { backgroundColor: palette.surface, borderColor: palette.border },
              ]}
            >
              <X size={18} color={palette.textPrimary} />
            </Pressable>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollBody}
            keyboardShouldPersistTaps="handled"
          >
            {/* Active Conflict Resolution Card */}
            {pendingConflict && (
              <View
                style={[
                  styles.card,
                  {
                    backgroundColor: palette.surface,
                    borderColor: palette.warning,
                  },
                ]}
              >
                <View style={[styles.cardHeader, { flexDirection: rowDirection }]}>
                  <AlertTriangle size={17} color={palette.warning} />
                  <Text style={[styles.cardTitle, { color: palette.textPrimary, flex: 1, textAlign }]}>
                    {t.lanSync.conflictTitle}
                  </Text>
                </View>
                <Text style={[styles.descText, { color: palette.textSecondary, textAlign }]}>
                  {t.lanSync.conflictDesc}
                </Text>

                <View style={[styles.compareRow, { flexDirection: rowDirection }]}>
                  {/* Desktop Side */}
                  <View
                    style={[
                      styles.compareBox,
                      { backgroundColor: palette.card, borderColor: palette.border },
                    ]}
                  >
                    <View style={[styles.compareHead, { flexDirection: rowDirection }]}>
                      <Laptop size={14} color={palette.textPrimary} />
                      <Text style={[styles.compareTitle, { color: palette.textPrimary }]}>
                        {t.lanSync.desktopCopy}
                      </Text>
                    </View>
                    <Text style={[styles.metaSmall, { color: palette.textMuted, textAlign }]}>
                      {formatTimestamp(pendingConflict.desktopUpdatedAt)}
                    </Text>
                    <Text style={[styles.metaStat, { color: palette.textSecondary, textAlign }]}>
                      {pendingConflict.desktopSummary.tables} {t.utilities.statTables} ·{' '}
                      {pendingConflict.desktopSummary.habits} {t.utilities.statHabits}
                    </Text>
                    <Text style={[styles.metaStat, { color: palette.textSecondary, textAlign }]}>
                      {pendingConflict.desktopSummary.foods} {t.utilities.statFoods} ·{' '}
                      {pendingConflict.desktopSummary.logs} {t.utilities.statLogs}
                    </Text>
                  </View>

                  {/* Mobile Side */}
                  <View
                    style={[
                      styles.compareBox,
                      { backgroundColor: palette.card, borderColor: palette.border },
                    ]}
                  >
                    <View style={[styles.compareHead, { flexDirection: rowDirection }]}>
                      <Smartphone size={14} color={palette.textPrimary} />
                      <Text style={[styles.compareTitle, { color: palette.textPrimary }]}>
                        {t.lanSync.mobileCopy}
                      </Text>
                    </View>
                    <Text style={[styles.metaSmall, { color: palette.textMuted, textAlign }]}>
                      {formatTimestamp(pendingConflict.localUpdatedAt)}
                    </Text>
                    <Text style={[styles.metaStat, { color: palette.textSecondary, textAlign }]}>
                      {pendingConflict.localSummary.tables} {t.utilities.statTables} ·{' '}
                      {pendingConflict.localSummary.habits} {t.utilities.statHabits}
                    </Text>
                    <Text style={[styles.metaStat, { color: palette.textSecondary, textAlign }]}>
                      {pendingConflict.localSummary.foods} {t.utilities.statFoods} ·{' '}
                      {pendingConflict.localSummary.logs} {t.utilities.statLogs}
                    </Text>
                  </View>
                </View>

                <View style={[styles.actionRow, { flexDirection: rowDirection }]}>
                  <Pressable
                    disabled={busyKey !== null}
                    onPress={() => runSyncAction('res-desk', () => resolveConflict('desktop'))}
                    style={[
                      styles.primaryBtn,
                      { backgroundColor: palette.primaryBg, borderColor: palette.primaryBg },
                    ]}
                  >
                    <Text style={[styles.primaryBtnText, { color: palette.primaryText }]}>
                      {t.lanSync.useDesktop}
                    </Text>
                  </Pressable>
                  <Pressable
                    disabled={busyKey !== null}
                    onPress={() => runSyncAction('res-mob', () => resolveConflict('mobile'))}
                    style={[
                      styles.secondaryBtn,
                      { backgroundColor: palette.card, borderColor: palette.borderStrong },
                    ]}
                  >
                    <Text style={[styles.secondaryBtnText, { color: palette.textPrimary }]}>
                      {t.lanSync.useMobile}
                    </Text>
                  </Pressable>
                </View>
                <Pressable
                  disabled={busyKey !== null}
                  onPress={() => runSyncAction('res-cancel', () => resolveConflict('cancel'))}
                  style={styles.cancelLink}
                >
                  <Text style={[styles.cancelLinkText, { color: palette.textMuted }]}>
                    {t.utilities.cancel}
                  </Text>
                </Pressable>
              </View>
            )}

            {/* Inline QR Camera Scanner */}
            {scannerOpen && (
              <View
                style={[
                  styles.scannerCard,
                  { backgroundColor: palette.surface, borderColor: palette.borderStrong },
                ]}
              >
                <View style={[styles.scannerHeader, { flexDirection: rowDirection }]}>
                  <Text style={[styles.cardTitle, { color: palette.textPrimary, flex: 1, textAlign }]}>
                    {t.lanSync.scanQrTitle}
                  </Text>
                  <Pressable onPress={() => setScannerOpen(false)}>
                    <X size={18} color={palette.textSecondary} />
                  </Pressable>
                </View>
                <View style={styles.cameraFrame}>
                  <CameraView
                    style={StyleSheet.absoluteFill}
                    facing="back"
                    barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
                    onBarcodeScanned={handleBarcodeScanned}
                  />
                  <View style={[styles.reticle, { borderColor: palette.primaryBg }]} />
                </View>
                <Text style={[styles.descText, { color: palette.textMuted, textAlign: 'center' }]}>
                  {t.lanSync.scanQrHint}
                </Text>
              </View>
            )}

            {/* Paired Status & Controls */}
            {isPaired && config && (
              <View
                style={[
                  styles.card,
                  { backgroundColor: palette.surface, borderColor: palette.border },
                ]}
              >
                <View style={[styles.cardHeader, { flexDirection: rowDirection }]}>
                  <Laptop size={16} color={statusColor} />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.cardTitle, { color: palette.textPrimary, textAlign }]}>
                      {config.deviceName}
                    </Text>
                    <Text style={[styles.monoSub, { color: palette.textMuted, textAlign }]}>
                      http://{config.host}:{config.port}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.statusBadge,
                      { backgroundColor: palette.card, borderColor: palette.borderStrong },
                    ]}
                  >
                    <Text style={[styles.statusBadgeText, { color: statusColor }]}>
                      {t.syncPill[syncState]}
                    </Text>
                  </View>
                </View>

                <View style={[styles.metaRow, { flexDirection: rowDirection }]}>
                  <Text style={[styles.metaLabel, { color: palette.textMuted }]}>
                    {t.lanSync.lastSyncLabel}
                  </Text>
                  <Text style={[styles.metaValue, { color: palette.textSecondary }]}>
                    {formatTimestamp(config.lastSyncAt)}
                  </Text>
                </View>

                <View style={[styles.switchRow, { flexDirection: rowDirection }]}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.switchTitle, { color: palette.textPrimary, textAlign }]}>
                      {t.lanSync.autoSyncTitle}
                    </Text>
                    <Text style={[styles.descText, { color: palette.textMuted, textAlign }]}>
                      {t.lanSync.autoSyncDesc}
                    </Text>
                  </View>
                  <Switch
                    value={config.autoSync}
                    onValueChange={(val) => {
                      Haptics.selectionAsync().catch(() => {});
                      setAutoSync(val).catch(() => {});
                    }}
                    trackColor={{ false: palette.borderStrong, true: palette.primaryBg }}
                    thumbColor={palette.isBw ? '#ffffff' : palette.card}
                  />
                </View>

                {/* Primary Sync Now + Test Ping */}
                <View style={[styles.actionRow, { flexDirection: rowDirection }]}>
                  <Pressable
                    disabled={busyKey !== null}
                    onPress={() => runSyncAction('sync', syncNow)}
                    style={({ pressed }) => [
                      styles.primaryBtn,
                      {
                        flexDirection: rowDirection,
                        backgroundColor: palette.primaryBg,
                        borderColor: palette.primaryBg,
                        opacity: pressed || busyKey ? 0.78 : 1,
                      },
                    ]}
                  >
                    {busyKey === 'sync' ? (
                      <ActivityIndicator size="small" color={palette.primaryText} />
                    ) : (
                      <RefreshCw size={14} color={palette.primaryText} />
                    )}
                    <Text style={[styles.primaryBtnText, { color: palette.primaryText }]}>
                      {t.lanSync.syncNow}
                    </Text>
                  </Pressable>

                  <Pressable
                    disabled={busyKey !== null}
                    onPress={() => runSyncAction('ping', testConnection)}
                    style={({ pressed }) => [
                      styles.secondaryBtn,
                      {
                        flexDirection: rowDirection,
                        backgroundColor: palette.card,
                        borderColor: palette.borderStrong,
                        opacity: pressed || busyKey ? 0.78 : 1,
                      },
                    ]}
                  >
                    {busyKey === 'ping' ? (
                      <ActivityIndicator size="small" color={palette.textPrimary} />
                    ) : (
                      <Wifi size={14} color={palette.textPrimary} />
                    )}
                    <Text style={[styles.secondaryBtnText, { color: palette.textPrimary }]}>
                      {t.lanSync.testPing}
                    </Text>
                  </Pressable>
                </View>

                {/* Explicit Pull / Push Controls */}
                <View style={[styles.actionRow, { flexDirection: rowDirection }]}>
                  <Pressable
                    disabled={busyKey !== null}
                    onPress={() => runSyncAction('pull', pullFromDesktop)}
                    style={({ pressed }) => [
                      styles.secondaryBtn,
                      {
                        flexDirection: rowDirection,
                        backgroundColor: palette.card,
                        borderColor: palette.border,
                        opacity: pressed || busyKey ? 0.78 : 1,
                      },
                    ]}
                  >
                    {busyKey === 'pull' ? (
                      <ActivityIndicator size="small" color={palette.textSecondary} />
                    ) : (
                      <ArrowDownToLine size={13} color={palette.textSecondary} />
                    )}
                    <Text style={[styles.smallBtnText, { color: palette.textSecondary }]}>
                      {t.lanSync.pullDesktop}
                    </Text>
                  </Pressable>

                  <Pressable
                    disabled={busyKey !== null}
                    onPress={() => runSyncAction('push', () => pushToDesktop(false))}
                    style={({ pressed }) => [
                      styles.secondaryBtn,
                      {
                        flexDirection: rowDirection,
                        backgroundColor: palette.card,
                        borderColor: palette.border,
                        opacity: pressed || busyKey ? 0.78 : 1,
                      },
                    ]}
                  >
                    {busyKey === 'push' ? (
                      <ActivityIndicator size="small" color={palette.textSecondary} />
                    ) : (
                      <ArrowUpFromLine size={13} color={palette.textSecondary} />
                    )}
                    <Text style={[styles.smallBtnText, { color: palette.textSecondary }]}>
                      {t.lanSync.pushDesktop}
                    </Text>
                  </Pressable>
                </View>

                <Pressable
                  disabled={busyKey !== null}
                  onPress={handleConfirmUnpair}
                  style={[
                    styles.unpairBtn,
                    { flexDirection: rowDirection, borderColor: palette.danger },
                  ]}
                >
                  <Unlink size={13} color={palette.danger} />
                  <Text style={[styles.unpairText, { color: palette.danger }]}>
                    {t.lanSync.unpairBtn}
                  </Text>
                </Pressable>
              </View>
            )}

            {/* Pair via QR or Manual Entry Card */}
            <View
              style={[
                styles.card,
                { backgroundColor: palette.surface, borderColor: palette.border },
              ]}
            >
              <Text style={[styles.sectionLabel, { color: palette.textSecondary, textAlign }]}>
                {isPaired ? t.lanSync.rePairHeading : t.lanSync.pairHeading}
              </Text>

              <Pressable
                disabled={busyKey !== null}
                onPress={handleOpenScanner}
                style={({ pressed }) => [
                  styles.primaryBtn,
                  {
                    flexDirection: rowDirection,
                    backgroundColor: palette.primaryBg,
                    borderColor: palette.primaryBg,
                    opacity: pressed || busyKey ? 0.8 : 1,
                  },
                ]}
              >
                <QrCode size={16} color={palette.primaryText} />
                <Text style={[styles.primaryBtnText, { color: palette.primaryText }]}>
                  {t.lanSync.scanQrBtn}
                </Text>
              </Pressable>

              <Text style={[styles.orDivider, { color: palette.textMuted }]}>
                {t.lanSync.orManual}
              </Text>

              <View style={[styles.inputRow, { flexDirection: rowDirection }]}>
                <View style={{ flex: 2 }}>
                  <Text style={[styles.inputLabel, { color: palette.textMuted, textAlign }]}>
                    {t.lanSync.hostLabel}
                  </Text>
                  <TextInput
                    value={hostInput}
                    onChangeText={setHostInput}
                    placeholder="192.168.1.12"
                    placeholderTextColor={palette.textMuted}
                    autoCapitalize="none"
                    autoCorrect={false}
                    keyboardType="numbers-and-punctuation"
                    style={[
                      styles.input,
                      {
                        backgroundColor: palette.card,
                        borderColor: palette.borderStrong,
                        color: palette.textPrimary,
                      },
                    ]}
                  />
                </View>

                <View style={{ flex: 1 }}>
                  <Text style={[styles.inputLabel, { color: palette.textMuted, textAlign }]}>
                    {t.lanSync.portLabel}
                  </Text>
                  <TextInput
                    value={portInput}
                    onChangeText={setPortInput}
                    placeholder={String(DEFAULT_LAN_SYNC_PORT)}
                    placeholderTextColor={palette.textMuted}
                    keyboardType="number-pad"
                    style={[
                      styles.input,
                      {
                        backgroundColor: palette.card,
                        borderColor: palette.borderStrong,
                        color: palette.textPrimary,
                      },
                    ]}
                  />
                </View>
              </View>

              <View>
                <Text style={[styles.inputLabel, { color: palette.textMuted, textAlign }]}>
                  {t.lanSync.tokenLabel}
                </Text>
                <TextInput
                  value={tokenInput}
                  onChangeText={setTokenInput}
                  placeholder={t.lanSync.tokenPlaceholder}
                  placeholderTextColor={palette.textMuted}
                  autoCapitalize="none"
                  autoCorrect={false}
                  style={[
                    styles.input,
                    {
                      backgroundColor: palette.card,
                      borderColor: palette.borderStrong,
                      color: palette.textPrimary,
                    },
                  ]}
                />
              </View>

              <Pressable
                disabled={busyKey !== null}
                onPress={handleManualPair}
                style={({ pressed }) => [
                  styles.secondaryBtn,
                  {
                    flexDirection: rowDirection,
                    backgroundColor: palette.card,
                    borderColor: palette.borderStrong,
                    opacity: pressed || busyKey ? 0.78 : 1,
                  },
                ]}
              >
                {busyKey === 'pair' ? (
                  <ActivityIndicator size="small" color={palette.textPrimary} />
                ) : (
                  <Wifi size={14} color={palette.textPrimary} />
                )}
                <Text style={[styles.secondaryBtnText, { color: palette.textPrimary }]}>
                  {t.lanSync.connectPairBtn}
                </Text>
              </Pressable>
            </View>

            {/* Feedback / Error Banner */}
            {(feedback || lastError) && (
              <View
                style={[
                  styles.feedbackBanner,
                  {
                    flexDirection: rowDirection,
                    backgroundColor: palette.surface,
                    borderColor:
                      feedback && feedback.ok && !lastError
                        ? palette.success
                        : palette.danger,
                  },
                ]}
              >
                <CheckCircle2
                  size={15}
                  color={
                    feedback && feedback.ok && !lastError ? palette.success : palette.danger
                  }
                />
                <Text
                  style={[
                    styles.feedbackText,
                    {
                      color:
                        feedback && feedback.ok && !lastError
                          ? palette.textPrimary
                          : palette.danger,
                      textAlign,
                    },
                  ]}
                >
                  {lastError || feedback?.text}
                </Text>
              </View>
            )}

            <Text style={[styles.footnote, { color: palette.textMuted, textAlign }]}>
              {t.lanSync.lanNote}
            </Text>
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
    maxHeight: '92%',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: 1,
    borderBottomWidth: 0,
    paddingHorizontal: 20,
    paddingTop: 10,
    gap: 12,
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
  headerLeft: {
    flex: 1,
    alignItems: 'center',
    gap: 10,
  },
  iconBadge: {
    width: 38,
    height: 38,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  subtitle: {
    fontSize: 11.5,
    marginTop: 2,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollBody: {
    gap: 12,
    paddingBottom: 10,
  },
  card: {
    padding: 14,
    borderRadius: 18,
    borderWidth: 1,
    gap: 10,
  },
  cardHeader: {
    alignItems: 'center',
    gap: 10,
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  monoSub: {
    fontSize: 11.5,
    marginTop: 1,
  },
  statusBadge: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  statusBadgeText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  metaRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  metaLabel: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  metaValue: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  switchRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 2,
  },
  switchTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  descText: {
    fontSize: 11.5,
    lineHeight: 16,
  },
  actionRow: {
    gap: 8,
  },
  primaryBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 11,
    paddingHorizontal: 12,
    borderRadius: 13,
    borderWidth: 1,
  },
  primaryBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  secondaryBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  secondaryBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  smallBtnText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  unpairBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    borderRadius: 11,
    borderWidth: 1,
  },
  unpairText: {
    fontSize: 12,
    fontWeight: '700',
  },
  sectionLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  orDivider: {
    textAlign: 'center',
    fontSize: 11,
    fontWeight: '600',
    marginVertical: 2,
  },
  inputRow: {
    gap: 8,
  },
  inputLabel: {
    fontSize: 11,
    fontWeight: '600',
    marginBottom: 4,
  },
  input: {
    borderWidth: 1,
    borderRadius: 11,
    paddingHorizontal: 11,
    paddingVertical: 9,
    fontSize: 13,
    fontWeight: '600',
  },
  scannerCard: {
    padding: 12,
    borderRadius: 18,
    borderWidth: 1,
    gap: 10,
  },
  scannerHeader: {
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cameraFrame: {
    height: 230,
    borderRadius: 14,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  reticle: {
    width: 150,
    height: 150,
    borderRadius: 16,
    borderWidth: 2,
  },
  compareRow: {
    gap: 8,
  },
  compareBox: {
    flex: 1,
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    gap: 4,
  },
  compareHead: {
    alignItems: 'center',
    gap: 6,
  },
  compareTitle: {
    fontSize: 12,
    fontWeight: '800',
  },
  metaSmall: {
    fontSize: 10.5,
  },
  metaStat: {
    fontSize: 11,
    fontWeight: '600',
  },
  cancelLink: {
    alignItems: 'center',
    paddingVertical: 4,
  },
  cancelLinkText: {
    fontSize: 12,
    fontWeight: '700',
  },
  feedbackBanner: {
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  feedbackText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
  },
  footnote: {
    fontSize: 11,
    lineHeight: 16,
    paddingHorizontal: 2,
  },
});
