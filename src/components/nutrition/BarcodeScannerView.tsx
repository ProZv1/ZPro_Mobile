import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AppState,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import {
  Camera,
  CheckCircle2,
  Flashlight,
  FlashlightOff,
  History,
  Pause,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  ScanBarcode,
  ScanText,
  Search,
  Settings,
} from 'lucide-react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useI18n } from '../../i18n/I18nContext';
import { useAppData } from '../../context/AppDataContext';
import { WorkspaceRepository } from '../../db/repositories';
import { SurfaceCard } from '../common/SurfaceCard';
import { hasArabicText, normalizeMetricUnit } from '../../utils/nutritionUtils';
import type { TrackedFoodItem } from '../../types/models';

const RECENT_SCANS_KV_KEY = 'zpro_recent_barcode_scans_v1';
const MAX_RECENT_SCANS = 8;

interface RecentScanEntry {
  barcode: string;
  foundName?: string | null;
  scannedAt: string;
}

interface BarcodeScannerViewProps {
  isActive: boolean;
  onLogFood: (food: TrackedFoodItem) => void;
  onEditFood: (food: TrackedFoodItem) => void;
  onAddManualBarcode: (barcode: string) => void;
  onSendBarcodeToOcr: (barcode: string) => void;
}

type LookupState =
  | { kind: 'idle' }
  | { kind: 'match'; barcode: string; food: TrackedFoodItem }
  | { kind: 'miss'; barcode: string };

const SCAN_BOX_HEIGHT = 186;

export const BarcodeScannerView: React.FC<BarcodeScannerViewProps> = ({
  isActive,
  onLogFood,
  onEditFood,
  onAddManualBarcode,
  onSendBarcodeToOcr,
}) => {
  const { palette, mode: theme } = useTheme();
  const { isRTL, rowDirection, textAlign, t } = useI18n();
  const { findTrackedFoodByBarcode } = useAppData();

  const [permission, requestPermission] = useCameraPermissions();
  const [torch, setTorch] = useState(false);
  const [paused, setPaused] = useState(false);
  const [appIsForeground, setAppIsForeground] = useState(
    AppState.currentState === 'active'
  );
  const [manualBarcode, setManualBarcode] = useState('');
  const [lookup, setLookup] = useState<LookupState>({ kind: 'idle' });
  const [recentScans, setRecentScans] = useState<RecentScanEntry[]>([]);

  const lastScanRef = useRef<{ code: string; at: number }>({ code: '', at: 0 });

  // Track app foreground/background so camera unmounts safely on Helio G99
  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => {
      setAppIsForeground(next === 'active');
    });
    return () => sub.remove();
  }, []);

  // Load recent scans from lightweight app_kv (keeps 4-table SQLite schema unchanged)
  useEffect(() => {
    let mounted = true;
    WorkspaceRepository.getKV(RECENT_SCANS_KV_KEY)
      .then((raw) => {
        if (!mounted || !raw) return;
        const parsed = JSON.parse(raw) as RecentScanEntry[];
        if (Array.isArray(parsed)) {
          setRecentScans(parsed.slice(0, MAX_RECENT_SCANS));
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const persistRecentScan = useCallback(
    async (barcode: string, foundName?: string | null) => {
      setRecentScans((prev) => {
        const next: RecentScanEntry[] = [
          { barcode, foundName: foundName ?? null, scannedAt: new Date().toISOString() },
          ...prev.filter((item) => item.barcode !== barcode),
        ].slice(0, MAX_RECENT_SCANS);
        WorkspaceRepository.setKV(RECENT_SCANS_KV_KEY, JSON.stringify(next)).catch(
          () => {}
        );
        return next;
      });
    },
    []
  );

  // 90Hz Reanimated scan laser (pure monochrome in bw-dark)
  const laserY = useSharedValue(0);
  const cameraActive = isActive && appIsForeground && Boolean(permission?.granted) && !paused && lookup.kind === 'idle';

  useEffect(() => {
    if (cameraActive) {
      laserY.value = 0;
      laserY.value = withRepeat(
        withTiming(SCAN_BOX_HEIGHT - 4, {
          duration: 1800,
          easing: Easing.inOut(Easing.ease),
        }),
        -1,
        true
      );
    } else {
      laserY.value = 0;
    }
  }, [cameraActive, laserY]);

  const laserAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: laserY.value }],
  }));

  const isBwDark = theme === 'bw-dark';
  const reticleColor = isBwDark ? palette.textPrimary : palette.primaryBg;
  const laserColor = isBwDark ? palette.textPrimary : palette.primaryBg;

  const performOfflineLookup = useCallback(
    async (rawCode: string) => {
      const cleaned = rawCode.trim();
      if (!cleaned) return;
      const found = await findTrackedFoodByBarcode(cleaned);
      if (found) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
          () => {}
        );
        setLookup({ kind: 'match', barcode: cleaned, food: found });
        persistRecentScan(cleaned, found.name);
      } else {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(
          () => {}
        );
        setLookup({ kind: 'miss', barcode: cleaned });
        persistRecentScan(cleaned, null);
      }
    },
    [findTrackedFoodByBarcode, persistRecentScan]
  );

  const handleBarcodeScanned = useCallback(
    (result: BarcodeScanningResult) => {
      if (paused || lookup.kind !== 'idle') return;
      const raw = (result.data ?? '').trim();
      if (!raw) return;

      const now = Date.now();
      if (lastScanRef.current.code === raw && now - lastScanRef.current.at < 2000) {
        return;
      }
      lastScanRef.current = { code: raw, at: now };
      performOfflineLookup(raw);
    },
    [paused, lookup.kind, performOfflineLookup]
  );

  const handleManualSubmit = () => {
    const cleaned = manualBarcode.trim();
    if (!cleaned) return;
    Haptics.selectionAsync().catch(() => {});
    performOfflineLookup(cleaned);
  };

  const handleResetScan = () => {
    Haptics.selectionAsync().catch(() => {});
    lastScanRef.current = { code: '', at: 0 };
    setLookup({ kind: 'idle' });
    setPaused(false);
  };

  return (
    <View style={styles.root}>
      {/* Offline Viewfinder Card */}
      <SurfaceCard padding={12} style={styles.cameraCard}>
        {!permission?.granted ? (
          <View
            style={[
              styles.permissionBox,
              {
                backgroundColor: palette.surface,
                borderColor: palette.border,
              },
            ]}
          >
            <Camera size={28} color={palette.textPrimary} />
            <Text style={[styles.permTitle, { color: palette.textPrimary }]}>
              {t.nutrition.scan.cameraPermTitle}
            </Text>
            <Text style={[styles.permDesc, { color: palette.textSecondary }]}>
              {t.nutrition.scan.cameraPermDesc}
            </Text>
            <View style={[styles.permActions, { flexDirection: rowDirection }]}>
              {permission?.canAskAgain !== false ? (
                <Pressable
                  onPress={() => requestPermission()}
                  style={({ pressed }) => [
                    styles.primaryBtn,
                    {
                      backgroundColor: palette.primaryBg,
                      opacity: pressed ? 0.8 : 1,
                    },
                  ]}
                >
                  <Text style={[styles.primaryBtnText, { color: palette.primaryText }]}>
                    {t.nutrition.scan.grantCameraBtn}
                  </Text>
                </Pressable>
              ) : (
                <Pressable
                  onPress={() => Linking.openSettings().catch(() => {})}
                  style={({ pressed }) => [
                    styles.primaryBtn,
                    {
                      flexDirection: rowDirection,
                      backgroundColor: palette.primaryBg,
                      opacity: pressed ? 0.8 : 1,
                    },
                  ]}
                >
                  <Settings size={14} color={palette.primaryText} />
                  <Text style={[styles.primaryBtnText, { color: palette.primaryText }]}>
                    {t.nutrition.scan.openSettingsBtn}
                  </Text>
                </Pressable>
              )}
            </View>
          </View>
        ) : (
          <View style={styles.cameraWrap}>
            {isActive && appIsForeground ? (
              <CameraView
                style={styles.cameraView}
                facing="back"
                enableTorch={torch && !paused && lookup.kind === 'idle'}
                barcodeScannerSettings={{
                  barcodeTypes: [
                    'ean13',
                    'ean8',
                    'upc_a',
                    'upc_e',
                    'code128',
                    'code39',
                    'code93',
                    'itf14',
                    'codabar',
                    'qr',
                  ],
                }}
                onBarcodeScanned={
                  paused || lookup.kind !== 'idle' ? undefined : handleBarcodeScanned
                }
              />
            ) : (
              <View style={[styles.cameraPausedPlaceholder, { backgroundColor: palette.canvas }]} />
            )}

            {/* Viewfinder Overlay + Reticle */}
            <View style={styles.overlayWrap} pointerEvents="none">
              <View
                style={[
                  styles.reticleBox,
                  { borderColor: palette.borderStrong },
                ]}
              >
                <View style={[styles.corner, styles.cTL, { borderColor: reticleColor }]} />
                <View style={[styles.corner, styles.cTR, { borderColor: reticleColor }]} />
                <View style={[styles.corner, styles.cBL, { borderColor: reticleColor }]} />
                <View style={[styles.corner, styles.cBR, { borderColor: reticleColor }]} />

                {cameraActive && (
                  <Animated.View
                    style={[
                      styles.scanLaser,
                      { backgroundColor: laserColor },
                      laserAnimatedStyle,
                    ]}
                  />
                )}
              </View>

              <View
                style={[
                  styles.statusChip,
                  {
                    backgroundColor: palette.overlay,
                    borderColor: palette.borderStrong,
                  },
                ]}
              >
                <Text style={[styles.statusChipText, { color: palette.textPrimary }]}>
                  {lookup.kind !== 'idle'
                    ? t.nutrition.scan.statusLocked
                    : paused
                      ? t.nutrition.scan.statusPaused
                      : t.nutrition.scan.statusReady}
                </Text>
              </View>
            </View>
          </View>
        )}

        {/* Camera Controls */}
        <View style={[styles.controlsRow, { flexDirection: rowDirection }]}>
          <Pressable
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              setTorch((prev) => !prev);
            }}
            style={({ pressed }) => [
              styles.controlBtn,
              {
                flexDirection: rowDirection,
                backgroundColor: torch ? palette.primaryBg : palette.surface,
                borderColor: torch ? palette.primaryBg : palette.border,
                opacity: pressed ? 0.8 : 1,
              },
            ]}
          >
            {torch ? (
              <Flashlight size={15} color={palette.primaryText} />
            ) : (
              <FlashlightOff size={15} color={palette.textPrimary} />
            )}
            <Text
              style={[
                styles.controlText,
                { color: torch ? palette.primaryText : palette.textPrimary },
              ]}
            >
              {torch ? t.nutrition.scan.torchOn : t.nutrition.scan.torchOff}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              if (lookup.kind !== 'idle') {
                handleResetScan();
              } else {
                setPaused((prev) => !prev);
              }
            }}
            style={({ pressed }) => [
              styles.controlBtn,
              {
                flexDirection: rowDirection,
                backgroundColor: palette.surface,
                borderColor: palette.border,
                opacity: pressed ? 0.8 : 1,
              },
            ]}
          >
            {lookup.kind !== 'idle' ? (
              <RotateCcw size={15} color={palette.textPrimary} />
            ) : paused ? (
              <Play size={15} color={palette.textPrimary} />
            ) : (
              <Pause size={15} color={palette.textPrimary} />
            )}
            <Text style={[styles.controlText, { color: palette.textPrimary }]}>
              {lookup.kind !== 'idle'
                ? t.nutrition.scan.scanAnotherBtn
                : paused
                  ? t.nutrition.scan.resumeBtn
                  : t.nutrition.scan.pauseBtn}
            </Text>
          </Pressable>
        </View>
      </SurfaceCard>

      {/* Match Found Card */}
      {lookup.kind === 'match' && (
        <SurfaceCard padding={14} style={styles.resultCard}>
          <View style={[styles.resultHeader, { flexDirection: rowDirection }]}>
            <View style={[styles.resultBadgeRow, { flexDirection: rowDirection }]}>
              <CheckCircle2 size={17} color={palette.textPrimary} />
              <Text style={[styles.resultHeading, { color: palette.textPrimary }]}>
                {t.nutrition.scan.matchTitle}
              </Text>
            </View>
            <View
              style={[
                styles.barcodePill,
                { backgroundColor: palette.surface, borderColor: palette.border },
              ]}
            >
              <Text style={[styles.barcodePillText, { color: palette.textSecondary }]}>
                {lookup.barcode}
              </Text>
            </View>
          </View>

          <View style={styles.matchBody}>
            <Text
              style={[
                styles.matchName,
                {
                  color: palette.textPrimary,
                  textAlign: hasArabicText(lookup.food.name) ? 'right' : textAlign,
                },
              ]}
            >
              {lookup.food.name}
            </Text>
            <Text style={[styles.matchMeta, { color: palette.textSecondary, textAlign }]}>
              {lookup.food.brand ? `${lookup.food.brand} · ` : ''}
              {lookup.food.servingSize} {normalizeMetricUnit(lookup.food.servingUnit)}
            </Text>

            <View style={[styles.macroRow, { flexDirection: rowDirection }]}>
              <View
                style={[
                  styles.macroChip,
                  { backgroundColor: palette.surface, borderColor: palette.border },
                ]}
              >
                <Text style={[styles.macroVal, { color: palette.textPrimary }]}>
                  {Math.round(lookup.food.calories)} kcal
                </Text>
              </View>
              <Text style={[styles.macroDetail, { color: palette.textSecondary }]}>
                P {lookup.food.proteinGrams} · C {lookup.food.carbsGrams} · F{' '}
                {lookup.food.fatGrams}
              </Text>
            </View>
          </View>

          <View style={[styles.resultActions, { flexDirection: rowDirection }]}>
            <Pressable
              onPress={() => onLogFood(lookup.food)}
              style={({ pressed }) => [
                styles.actionPrimary,
                {
                  flexDirection: rowDirection,
                  backgroundColor: palette.primaryBg,
                  opacity: pressed ? 0.8 : 1,
                },
              ]}
            >
              <Plus size={15} strokeWidth={2.4} color={palette.primaryText} />
              <Text style={[styles.actionPrimaryText, { color: palette.primaryText }]}>
                {t.nutrition.scan.logNowBtn}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => onEditFood(lookup.food)}
              style={({ pressed }) => [
                styles.actionSecondary,
                {
                  flexDirection: rowDirection,
                  backgroundColor: palette.surface,
                  borderColor: palette.borderStrong,
                  opacity: pressed ? 0.8 : 1,
                },
              ]}
            >
              <Pencil size={14} color={palette.textPrimary} />
              <Text style={[styles.actionSecondaryText, { color: palette.textPrimary }]}>
                {t.nutrition.scan.editFoodBtn}
              </Text>
            </Pressable>
          </View>
        </SurfaceCard>
      )}

      {/* Not Found Card */}
      {lookup.kind === 'miss' && (
        <SurfaceCard padding={14} style={styles.resultCard}>
          <View style={[styles.resultHeader, { flexDirection: rowDirection }]}>
            <View style={[styles.resultBadgeRow, { flexDirection: rowDirection }]}>
              <ScanBarcode size={17} color={palette.textPrimary} />
              <Text style={[styles.resultHeading, { color: palette.textPrimary }]}>
                {t.nutrition.scan.missTitle}
              </Text>
            </View>
            <View
              style={[
                styles.barcodePill,
                { backgroundColor: palette.surface, borderColor: palette.border },
              ]}
            >
              <Text style={[styles.barcodePillText, { color: palette.textSecondary }]}>
                {lookup.barcode}
              </Text>
            </View>
          </View>

          <Text style={[styles.missDesc, { color: palette.textSecondary, textAlign }]}>
            {t.nutrition.scan.missDesc}
          </Text>

          <View style={[styles.resultActionsCol]}>
            <Pressable
              onPress={() => onSendBarcodeToOcr(lookup.barcode)}
              style={({ pressed }) => [
                styles.actionPrimaryFull,
                {
                  flexDirection: rowDirection,
                  backgroundColor: palette.primaryBg,
                  opacity: pressed ? 0.8 : 1,
                },
              ]}
            >
              <ScanText size={15} color={palette.primaryText} />
              <Text style={[styles.actionPrimaryText, { color: palette.primaryText }]}>
                {t.nutrition.scan.scanLabelOcrBtn}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => onAddManualBarcode(lookup.barcode)}
              style={({ pressed }) => [
                styles.actionSecondaryFull,
                {
                  flexDirection: rowDirection,
                  backgroundColor: palette.surface,
                  borderColor: palette.borderStrong,
                  opacity: pressed ? 0.8 : 1,
                },
              ]}
            >
              <Plus size={15} color={palette.textPrimary} />
              <Text style={[styles.actionSecondaryText, { color: palette.textPrimary }]}>
                {t.nutrition.scan.addManualBtn}
              </Text>
            </Pressable>
          </View>
        </SurfaceCard>
      )}

      {/* Manual Barcode Entry Bar */}
      <SurfaceCard padding={12} style={styles.manualCard}>
        <Text style={[styles.manualLabel, { color: palette.textSecondary, textAlign }]}>
          {t.nutrition.scan.manualLabel}
        </Text>
        <View style={[styles.manualRow, { flexDirection: rowDirection }]}>
          <TextInput
            value={manualBarcode}
            onChangeText={setManualBarcode}
            placeholder={t.nutrition.scan.manualPlaceholder}
            placeholderTextColor={palette.textMuted}
            returnKeyType="search"
            onSubmitEditing={handleManualSubmit}
            style={[
              styles.manualInput,
              {
                backgroundColor: palette.surface,
                borderColor: palette.borderStrong,
                color: palette.textPrimary,
                textAlign: isRTL ? 'right' : 'left',
              },
            ]}
          />
          <Pressable
            onPress={handleManualSubmit}
            style={({ pressed }) => [
              styles.lookupBtn,
              {
                flexDirection: rowDirection,
                backgroundColor: palette.primaryBg,
                opacity: pressed ? 0.8 : 1,
              },
            ]}
          >
            <Search size={14} color={palette.primaryText} />
            <Text style={[styles.lookupBtnText, { color: palette.primaryText }]}>
              {t.nutrition.scan.lookupBtn}
            </Text>
          </Pressable>
        </View>
      </SurfaceCard>

      {/* Recent Scans Strip */}
      {recentScans.length > 0 && (
        <SurfaceCard padding={12} style={styles.recentCard}>
          <View style={[styles.recentHeader, { flexDirection: rowDirection }]}>
            <History size={14} color={palette.textSecondary} />
            <Text style={[styles.recentTitle, { color: palette.textPrimary }]}>
              {t.nutrition.scan.recentTitle}
            </Text>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.recentList}
          >
            {recentScans.map((entry) => (
              <Pressable
                key={entry.barcode}
                onPress={() => performOfflineLookup(entry.barcode)}
                style={({ pressed }) => [
                  styles.recentChip,
                  {
                    backgroundColor: palette.surface,
                    borderColor: palette.border,
                    opacity: pressed ? 0.78 : 1,
                  },
                ]}
              >
                <Text style={[styles.recentChipCode, { color: palette.textPrimary }]}>
                  {entry.barcode}
                </Text>
                <Text
                  numberOfLines={1}
                  style={[styles.recentChipSub, { color: palette.textMuted }]}
                >
                  {entry.foundName || t.nutrition.scan.notSavedShort}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        </SurfaceCard>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    gap: 12,
  },
  cameraCard: {
    gap: 10,
  },
  cameraWrap: {
    height: 252,
    borderRadius: 16,
    overflow: 'hidden',
    position: 'relative',
  },
  cameraView: {
    ...StyleSheet.absoluteFillObject,
  },
  cameraPausedPlaceholder: {
    ...StyleSheet.absoluteFillObject,
  },
  overlayWrap: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  reticleBox: {
    width: '78%',
    height: SCAN_BOX_HEIGHT,
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
    position: 'relative',
  },
  corner: {
    position: 'absolute',
    width: 24,
    height: 24,
  },
  cTL: { top: 0, left: 0, borderTopWidth: 3, borderLeftWidth: 3, borderTopLeftRadius: 14 },
  cTR: { top: 0, right: 0, borderTopWidth: 3, borderRightWidth: 3, borderTopRightRadius: 14 },
  cBL: { bottom: 0, left: 0, borderBottomWidth: 3, borderLeftWidth: 3, borderBottomLeftRadius: 14 },
  cBR: { bottom: 0, right: 0, borderBottomWidth: 3, borderRightWidth: 3, borderBottomRightRadius: 14 },
  scanLaser: {
    position: 'absolute',
    left: 10,
    right: 10,
    top: 2,
    height: 2.5,
    borderRadius: 99,
  },
  statusChip: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  statusChipText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  permissionBox: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 20,
    alignItems: 'center',
    gap: 10,
  },
  permTitle: {
    fontSize: 15,
    fontWeight: '800',
    textAlign: 'center',
  },
  permDesc: {
    fontSize: 12.5,
    lineHeight: 18,
    textAlign: 'center',
  },
  permActions: {
    marginTop: 4,
    gap: 8,
  },
  primaryBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
  },
  primaryBtnText: {
    fontSize: 13,
    fontWeight: '800',
  },
  controlsRow: {
    gap: 8,
  },
  controlBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  controlText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  resultCard: {
    gap: 10,
  },
  resultHeader: {
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  resultBadgeRow: {
    alignItems: 'center',
    gap: 7,
  },
  resultHeading: {
    fontSize: 14,
    fontWeight: '800',
  },
  barcodePill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
  },
  barcodePillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  matchBody: {
    gap: 4,
  },
  matchName: {
    fontSize: 16,
    fontWeight: '800',
  },
  matchMeta: {
    fontSize: 12.5,
  },
  macroRow: {
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  macroChip: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
  },
  macroVal: {
    fontSize: 12,
    fontWeight: '800',
  },
  macroDetail: {
    fontSize: 12,
    fontWeight: '600',
  },
  resultActions: {
    gap: 8,
    marginTop: 2,
  },
  resultActionsCol: {
    gap: 8,
  },
  actionPrimary: {
    flex: 1.2,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: 12,
  },
  actionPrimaryFull: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: 12,
  },
  actionPrimaryText: {
    fontSize: 13,
    fontWeight: '800',
  },
  actionSecondary: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1,
  },
  actionSecondaryFull: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1,
  },
  actionSecondaryText: {
    fontSize: 13,
    fontWeight: '700',
  },
  missDesc: {
    fontSize: 12.5,
    lineHeight: 18,
  },
  manualCard: {
    gap: 8,
  },
  manualLabel: {
    fontSize: 12,
    fontWeight: '700',
  },
  manualRow: {
    gap: 8,
    alignItems: 'center',
  },
  manualInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13.5,
    fontWeight: '600',
  },
  lookupBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 12,
  },
  lookupBtnText: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  recentCard: {
    gap: 8,
  },
  recentHeader: {
    alignItems: 'center',
    gap: 6,
  },
  recentTitle: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  recentList: {
    gap: 8,
  },
  recentChip: {
    maxWidth: 150,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
    gap: 2,
  },
  recentChipCode: {
    fontSize: 11.5,
    fontWeight: '800',
  },
  recentChipSub: {
    fontSize: 10.5,
    fontWeight: '600',
  },
});
