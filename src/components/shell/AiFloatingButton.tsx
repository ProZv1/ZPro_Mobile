import React, { memo, useState } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Sparkles } from 'lucide-react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useI18n } from '../../i18n/I18nContext';
import { AiCopilotModal } from '../ai/AiCopilotModal';

export const AiFloatingButton: React.FC = memo(() => {
  const { palette } = useTheme();
  const { isRTL, t } = useI18n();
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  const scale = useSharedValue(1);

  const animatedBtn = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <>
      <Animated.View
        style={[
          styles.fabWrap,
          {
            // Clean 16px gap above FloatingDock (~66px tall + bottom inset)
            bottom: Math.max(insets.bottom, 10) + 86,
            right: isRTL ? undefined : 16,
            left: isRTL ? 16 : undefined,
          },
          animatedBtn,
        ]}
      >
        <Pressable
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
            setOpen(true);
          }}
          onPressIn={() => {
            scale.value = withSpring(0.9, { stiffness: 520, damping: 26 });
          }}
          onPressOut={() => {
            scale.value = withSpring(1, { stiffness: 420, damping: 24 });
          }}
          style={[
            styles.fab,
            {
              backgroundColor: palette.primaryBg,
              borderColor: palette.borderStrong,
            },
          ]}
          accessibilityLabel={t.ai.modalTitle}
        >
          <Sparkles size={16} color={palette.primaryText} />
          <Text style={[styles.fabText, { color: palette.primaryText }]}>
            {t.ai.buttonLabel}
          </Text>
        </Pressable>
      </Animated.View>

      <AiCopilotModal visible={open} onClose={() => setOpen(false)} />
    </>
  );
});

const styles = StyleSheet.create({
  fabWrap: {
    position: 'absolute',
    zIndex: 30,
  },
  fab: {
    width: 48,
    height: 48,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 10,
  },
  fabText: {
    fontSize: 9.5,
    fontWeight: '900',
    letterSpacing: 0.3,
    marginTop: 1,
  },
});
