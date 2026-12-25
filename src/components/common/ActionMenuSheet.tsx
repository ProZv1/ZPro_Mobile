import React, { useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { X } from 'lucide-react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useI18n } from '../../i18n/I18nContext';

export interface ActionMenuItem {
  id: string;
  label: string;
  Icon?: React.ComponentType<any>;
  destructive?: boolean;
  onPress: () => void;
}

interface ActionMenuSheetProps {
  visible: boolean;
  title: string;
  subtitle?: string;
  items: ActionMenuItem[];
  onClose: () => void;
}

/**
 * Lightweight, Fabric-safe action sheet for decluttered `⋮` / `⋯` overflow menus.
 */
export const ActionMenuSheet: React.FC<ActionMenuSheetProps> = ({
  visible,
  title,
  subtitle,
  items,
  onClose,
}) => {
  const { palette } = useTheme();
  const { rowDirection, textAlign } = useI18n();
  const insets = useSafeAreaInsets();
  const [mounted, setMounted] = useState(visible);
  const progress = useSharedValue(0);

  useEffect(() => {
    if (visible) {
      setMounted(true);
      progress.value = 0;
      progress.value = withSpring(1, { stiffness: 380, damping: 30, mass: 0.8 });
    } else if (mounted) {
      progress.value = withTiming(
        0,
        { duration: 150, easing: Easing.in(Easing.cubic) },
        (done) => {
          if (done) runOnJS(setMounted)(false);
        }
      );
    }
  }, [visible, mounted, progress]);

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
  }));

  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: (1 - progress.value) * 320 }],
  }));

  if (!mounted) return null;

  return (
    <Modal
      visible={mounted}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.root}>
        <Animated.View
          collapsable={false}
          style={[
            StyleSheet.absoluteFillObject,
            { backgroundColor: palette.overlay },
            backdropStyle,
          ]}
        >
          <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        </Animated.View>

        <Animated.View
          collapsable={false}
          style={[
            styles.sheet,
            {
              backgroundColor: palette.card,
              borderColor: palette.borderStrong,
              paddingBottom: Math.max(16, insets.bottom + 12),
            },
            sheetStyle,
          ]}
        >
          <View style={[styles.handle, { backgroundColor: palette.borderStrong }]} />
          <View style={[styles.headerRow, { flexDirection: rowDirection }]}>
            <View style={styles.titleCol}>
              <Text
                numberOfLines={1}
                style={[styles.title, { color: palette.textPrimary, textAlign }]}
              >
                {title}
              </Text>
              {subtitle ? (
                <Text
                  numberOfLines={1}
                  style={[styles.subtitle, { color: palette.textMuted, textAlign }]}
                >
                  {subtitle}
                </Text>
              ) : null}
            </View>
            <Pressable
              onPress={onClose}
              hitSlop={10}
              style={[styles.closeBtn, { backgroundColor: palette.surface }]}
            >
              <X size={16} color={palette.textPrimary} />
            </Pressable>
          </View>

          <View style={styles.itemsList}>
            {items.map((item) => {
              const Icon = item.Icon;
              const textColor =
                item.destructive && !palette.isBw
                  ? palette.danger
                  : palette.textPrimary;
              return (
                <Pressable
                  key={item.id}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    onClose();
                    setTimeout(() => item.onPress(), 90);
                  }}
                  style={({ pressed }) => [
                    styles.itemRow,
                    {
                      flexDirection: rowDirection,
                      backgroundColor: palette.surface,
                      borderColor: palette.border,
                      opacity: pressed ? 0.78 : 1,
                    },
                  ]}
                >
                  {Icon && <Icon size={16} color={textColor} />}
                  <Text style={[styles.itemLabel, { color: textColor, textAlign }]}>
                    {item.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    width: '100%',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    paddingHorizontal: 16,
    paddingTop: 10,
    gap: 10,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 99,
    alignSelf: 'center',
  },
  headerRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  titleCol: {
    flex: 1,
    gap: 1,
  },
  title: {
    fontSize: 15.5,
    fontWeight: '800',
  },
  subtitle: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemsList: {
    gap: 7,
  },
  itemRow: {
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 13,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  itemLabel: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '700',
  },
});
