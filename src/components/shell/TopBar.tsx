import React from 'react';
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

export const TopBar: React.FC<TopBarProps> = ({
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
  const syncLabel = t.syncPill[syncState];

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
        <View>
          <Text style={[styles.brandTitle, { color: palette.textPrimary, textAlign }]}>
            {t.tabTitles[activeTab]}
          </Text>
          <Text style={[styles.brandSub, { color: palette.textMuted, textAlign }]}>
            {t.appName} · {t.appTagline}
          </Text>
        </View>
      </View>

      <View style={[styles.rightRow, { flexDirection: rowDirection }]}>
        <Pressable
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            (onPressSync ?? onOpenUtilities)();
          }}
          style={[
            styles.syncPill,
            {
              flexDirection: rowDirection,
              backgroundColor: palette.card,
              borderColor: hasConflict
                ? palette.warning
                : isConnected
                  ? palette.borderStrong
                  : palette.border,
            },
          ]}
          accessibilityLabel={syncLabel}
        >
          {isBusy ? (
            <ActivityIndicator size="small" color={palette.textPrimary} />
          ) : isConnected ? (
            <Wifi size={13} color={hasConflict ? palette.warning : palette.success} />
          ) : (
            <WifiOff size={13} color={palette.textMuted} />
          )}
          <Text
            style={[
              styles.syncText,
              {
                color: hasConflict
                  ? palette.warning
                  : isConnected
                    ? palette.textPrimary
                    : palette.textSecondary,
              },
            ]}
          >
            {syncLabel}
          </Text>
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
          <SlidersHorizontal size={17} color={palette.textPrimary} />
        </Pressable>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  brandRow: {
    alignItems: 'center',
    gap: 10,
  },
  logoFrame: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  logo: {
    width: 24,
    height: 24,
  },
  bwLogo: {
    tintColor: '#ffffff',
  },
  brandTitle: {
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  brandSub: {
    fontSize: 11,
    fontWeight: '500',
  },
  rightRow: {
    alignItems: 'center',
    gap: 8,
  },
  syncPill: {
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  syncText: {
    fontSize: 11,
    fontWeight: '600',
  },
  utilBtn: {
    width: 36,
    height: 36,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
