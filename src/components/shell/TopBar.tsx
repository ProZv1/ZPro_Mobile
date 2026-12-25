import React, { memo } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { SlidersHorizontal, Wifi, WifiOff } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../../theme/ThemeContext';
import { useI18n } from '../../i18n/I18nContext';
import type { NavTab, SyncConnectionState } from '../../types/theme';

interface TopBarProps {
  activeTab: NavTab;
  syncState: SyncConnectionState;
  hasConflict?: boolean;
  onPressSync?: () => void;
  onOpenUtilities: () => void;
}

export const TopBar: React.FC<TopBarProps> = memo(({
  activeTab,
  syncState,
  hasConflict = false,
  onPressSync,
  onOpenUtilities,
}) => {
  const { palette } = useTheme();
  const { rowDirection, textAlign, t } = useI18n();

  const isConnected = syncState === 'connected' || syncState === 'syncing';
  const isBusy = syncState === 'searching' || syncState === 'syncing';
  const dotColor = hasConflict
    ? palette.warning
    : isConnected
      ? palette.success
      : palette.textMuted;

  return (
    <View
      style={[
        styles.container,
        {
          flexDirection: rowDirection,
          backgroundColor: palette.canvas,
          borderBottomColor: palette.border,
        },
      ]}
    >
      <View style={[styles.brandRow, { flexDirection: rowDirection }]}>
        <View
          style={[
            styles.logoFrame,
            {
              backgroundColor: palette.card,
              borderColor: palette.borderStrong,
            },
          ]}
        >
          <Image
            source={require('../../../assets/zpro-icon.png')}
            style={[styles.logo, palette.isBw && styles.bwLogo]}
            resizeMode="contain"
          />
        </View>
        <Text
          numberOfLines={1}
          style={[styles.brandTitle, { color: palette.textPrimary, textAlign }]}
        >
          {t.tabTitles[activeTab]}
        </Text>
      </View>

      <View style={[styles.rightRow, { flexDirection: rowDirection }]}>
        <Pressable
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            (onPressSync ?? onOpenUtilities)();
          }}
          style={({ pressed }) => [
            styles.syncDotBtn,
            {
              backgroundColor: palette.card,
              borderColor: hasConflict ? palette.warning : palette.border,
              opacity: pressed ? 0.78 : 1,
            },
          ]}
          accessibilityLabel={t.syncPill[syncState]}
        >
          {isBusy ? (
            <ActivityIndicator size="small" color={palette.textPrimary} />
          ) : isConnected ? (
            <Wifi size={14} color={dotColor} />
          ) : (
            <WifiOff size={14} color={dotColor} />
          )}
          <View style={[styles.statusDot, { backgroundColor: dotColor }]} />
        </Pressable>

        <Pressable
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
            onOpenUtilities();
          }}
          style={({ pressed }) => [
            styles.utilBtn,
            {
              backgroundColor: palette.card,
              borderColor: palette.borderStrong,
              opacity: pressed ? 0.78 : 1,
            },
          ]}
          accessibilityLabel={t.utilities.title}
        >
          <SlidersHorizontal size={16} color={palette.textPrimary} />
        </Pressable>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  brandRow: {
    alignItems: 'center',
    gap: 9,
    flex: 1,
  },
  logoFrame: {
    width: 32,
    height: 32,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  logo: {
    width: 22,
    height: 22,
  },
  bwLogo: {
    tintColor: '#ffffff',
  },
  brandTitle: {
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  rightRow: {
    alignItems: 'center',
    gap: 8,
  },
  syncDotBtn: {
    width: 36,
    height: 36,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  statusDot: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 6,
    height: 6,
    borderRadius: 99,
  },
  utilBtn: {
    width: 36,
    height: 36,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
