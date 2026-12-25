import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Line, Rect, Text as SvgText } from 'react-native-svg';
import { useTheme } from '../../theme/ThemeContext';
import type { ChartBucket } from '../../utils/analyticsUtils';

interface BarChartSvgProps {
  buckets: ChartBucket[];
  barColor: string;
  targetValue?: number;
  height?: number;
  unitSuffix?: string;
}

export const BarChartSvg: React.FC<BarChartSvgProps> = ({
  buckets,
  barColor,
  targetValue,
  height = 148,
  unitSuffix = '',
}) => {
  const { palette } = useTheme();

  if (buckets.length === 0) {
    return (
      <View style={[styles.emptyBox, { height }]}>
        <Text style={[styles.emptyText, { color: palette.textMuted }]}>—</Text>
      </View>
    );
  }

  const chartWidth = 316;
  const padTop = 18;
  const padBottom = 24;
  const padX = 10;
  const innerW = chartWidth - padX * 2;
  const innerH = height - padTop - padBottom;

  const rawMax = Math.max(
    targetValue ?? 0,
    ...buckets.map((b) => b.value),
    1
  );
  const maxVal = rawMax * 1.12;
  const slotW = innerW / buckets.length;
  const barW = Math.min(34, slotW * 0.56);

  const targetY =
    targetValue && targetValue > 0
      ? padTop + innerH - (targetValue / maxVal) * innerH
      : null;

  return (
    <View style={styles.wrap}>
      <Svg width="100%" height={height} viewBox={`0 0 ${chartWidth} ${height}`}>
        {/* Baseline */}
        <Line
          x1={padX}
          y1={padTop + innerH}
          x2={chartWidth - padX}
          y2={padTop + innerH}
          stroke={palette.borderStrong}
          strokeWidth={1}
        />

        {/* Optional Target Dashed Line */}
        {targetY !== null && (
          <Line
            x1={padX}
            y1={targetY}
            x2={chartWidth - padX}
            y2={targetY}
            stroke={palette.textMuted}
            strokeWidth={1}
            strokeDasharray="4,4"
          />
        )}

        {/* Bars */}
        {buckets.map((b, i) => {
          const cx = padX + slotW * i + slotW / 2;
          const x = cx - barW / 2;
          const barH = Math.max(b.value > 0 ? 4 : 0, (b.value / maxVal) * innerH);
          const y = padTop + innerH - barH;
          return (
            <React.Fragment key={b.key}>
              <Rect
                x={x}
                y={y}
                width={barW}
                height={barH}
                rx={5}
                ry={5}
                fill={barColor}
              />
              {b.value > 0 && (
                <SvgText
                  x={cx}
                  y={Math.max(11, y - 5)}
                  fontSize={9}
                  fontWeight="700"
                  fill={palette.textSecondary}
                  textAnchor="middle"
                >
                  {b.value}
                  {unitSuffix}
                </SvgText>
              )}
              <SvgText
                x={cx}
                y={height - 6}
                fontSize={10}
                fontWeight="700"
                fill={palette.textMuted}
                textAnchor="middle"
              >
                {b.label}
              </SvgText>
            </React.Fragment>
          );
        })}
      </Svg>
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    width: '100%',
  },
  emptyBox: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    fontSize: 13,
    fontWeight: '700',
  },
});
