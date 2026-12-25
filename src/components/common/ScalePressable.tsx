import React, { useState } from 'react';
import { Pressable, StyleSheet, type ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

interface ScalePressableProps {
  onPress?: () => void;
  onLongPress?: () => void;
  disabled?: boolean;
  scaleTo?: number;
  style?: ViewStyle | ViewStyle[];
  hitSlop?: number;
  accessibilityLabel?: string;
  children: React.ReactNode;
}

/**
 * 60/90fps native-thread spring pressable for instant tactile feedback.
 */
export const ScalePressable: React.FC<ScalePressableProps> = ({
  onPress,
  onLongPress,
  disabled,
  scaleTo = 0.96,
  style,
  hitSlop,
  accessibilityLabel,
  children,
}) => {
  const scale = useSharedValue(1);
  const [, setDummy] = useState(false);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  void setDummy;

  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      disabled={disabled}
      hitSlop={hitSlop}
      accessibilityLabel={accessibilityLabel}
      onPressIn={() => {
        scale.value = withSpring(scaleTo, { stiffness: 520, damping: 28, mass: 0.6 });
      }}
      onPressOut={() => {
        scale.value = withSpring(1, { stiffness: 440, damping: 26, mass: 0.6 });
      }}
    >
      <Animated.View style={[style, animStyle]}>{children}</Animated.View>
    </Pressable>
  );
};

const styles = StyleSheet.create({});
void styles;
