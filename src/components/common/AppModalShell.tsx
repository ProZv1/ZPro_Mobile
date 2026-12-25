import React, { useCallback, useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  View,
  type ViewStyle,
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
import { useTheme } from '../../theme/ThemeContext';

interface AppModalShellProps {
  visible: boolean;
  onClose: () => void;
  variant?: 'sheet' | 'center';
  maxHeightPercent?: `${number}%`;
  sheetStyle?: ViewStyle;
  children: React.ReactNode;
}

/**
 * Unified, Fabric/New-Architecture-safe Modal & Bottom Sheet container.
 * Uses pure UI-thread shared values (no Reanimated layout `entering`/`exiting`
 * inside Android `<Modal>`, eliminating the stuck top-left `X` collapse bug).
 */
export const AppModalShell: React.FC<AppModalShellProps> = ({
  visible,
  onClose,
  variant = 'sheet',
  maxHeightPercent = '90%',
  sheetStyle,
  children,
}) => {
  const { palette } = useTheme();
  const insets = useSafeAreaInsets();
  const [mounted, setMounted] = useState(visible);

  const progress = useSharedValue(0);

  const finishClose = useCallback(() => {
    setMounted(false);
  }, []);

  useEffect(() => {
    if (visible) {
      setMounted(true);
      progress.value = 0;
      progress.value =
        variant === 'sheet'
          ? withSpring(1, { stiffness: 360, damping: 30, mass: 0.85 })
          : withTiming(1, { duration: 180, easing: Easing.out(Easing.cubic) });
    } else if (mounted) {
      progress.value = withTiming(
        0,
        { duration: 160, easing: Easing.in(Easing.cubic) },
        (finished) => {
          if (finished) {
            runOnJS(finishClose)();
          }
        }
      );
    }
  }, [visible, variant, mounted, progress, finishClose]);

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
  }));

  const containerStyle = useAnimatedStyle(() => {
    if (variant === 'center') {
      return {
        opacity: progress.value,
        transform: [{ scale: 0.94 + progress.value * 0.06 }],
      };
    }
    return {
      transform: [{ translateY: (1 - progress.value) * 380 }],
    };
  });

  if (!mounted) return null;

  return (
    <Modal
      visible={mounted}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <View
          style={[
            styles.root,
            variant === 'center' ? styles.centerAlign : styles.sheetAlign,
          ]}
        >
          <Animated.View
            collapsable={false}
            style={[
              StyleSheet.absoluteFillObject,
              { backgroundColor: palette.overlay },
              backdropStyle,
            ]}
          >
            <Pressable
              style={StyleSheet.absoluteFill}
              onPress={onClose}
              accessibilityLabel="Close modal backdrop"
            />
          </Animated.View>

          <Animated.View
            collapsable={false}
            style={[
              variant === 'sheet' ? styles.sheet : styles.centerCard,
              {
                backgroundColor: palette.card,
                borderColor: palette.borderStrong,
                maxHeight: maxHeightPercent,
                paddingBottom:
                  variant === 'sheet' ? Math.max(16, insets.bottom + 12) : 18,
              },
              sheetStyle,
              containerStyle,
            ]}
          >
            {variant === 'sheet' && (
              <View
                style={[styles.handle, { backgroundColor: palette.borderStrong }]}
              />
            )}
            {children}
          </Animated.View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  root: {
    flex: 1,
  },
  sheetAlign: {
    justifyContent: 'flex-end',
  },
  centerAlign: {
    justifyContent: 'center',
    paddingHorizontal: 18,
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
    overflow: 'hidden',
  },
  centerCard: {
    width: '100%',
    borderRadius: 22,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingTop: 16,
    overflow: 'hidden',
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 99,
    alignSelf: 'center',
    marginBottom: 8,
  },
});
