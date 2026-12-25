import React from 'react';
import { StyleSheet, View, type ViewProps } from 'react-native';
import { useTheme } from '../../theme/ThemeContext';

interface SurfaceCardProps extends ViewProps {
  elevated?: boolean;
  padding?: number;
}

export const SurfaceCard: React.FC<SurfaceCardProps> = ({
  elevated = false,
  padding = 16,
  style,
  children,
  ...rest
}) => {
  const { palette } = useTheme();

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: elevated ? palette.elevated : palette.card,
          borderColor: palette.border,
          padding,
        },
        style,
      ]}
      {...rest}
    >
      {children}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: 20,
    borderWidth: 1,
  },
});
