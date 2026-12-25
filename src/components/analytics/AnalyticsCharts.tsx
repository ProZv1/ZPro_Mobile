import React, { useEffect } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedProps,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import Svg, {
  Circle,
  Defs,
  Line,
  LinearGradient,
  Path,
  Rect,
  Stop,
  Text as SvgText,
} from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../../theme/ThemeContext';
import type { HeatmapCell } from '../../utils/analyticsUtils';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

interface DayCompletionRingProps {
  rate: number;
  completed: number;
  total: number;
  doneLabel: string;
}

export const DayCompletionRing: React.FC<DayCompletionRingProps> = ({
  rate,
  completed,
  total,
  doneLabel,
}) => {
  const { palette } = useTheme();
  const radius = 58;
  const strokeWidth = 11;
  const circ = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, rate));
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = withTiming(clamped / 100, {
      duration: 520,
      easing: Easing.out(Easing.cubic),
    });
  }, [clamped, progress]);

  const animProps = useAnimatedProps(() => ({
    strokeDashoffset: circ * (1 - progress.value),
  }));

  const startColor = palette.isBw ? '#ffffff' : palette.accents.teal.solid;
  const endColor = palette.isBw ? '#a3a3a3' : palette.accents.emerald.solid;

  return (
    <View style={styles.ringHost}>
      <Svg width={148} height={148} viewBox="0 0 148 148">
        <Defs>
          <LinearGradient id="dayRingGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <Stop offset="0%" stopColor={startColor} />
            <Stop offset="100%" stopColor={endColor} />
          </LinearGradient>
        </Defs>
        <Circle
          cx={74}
          cy={74}
          r={radius}
          fill="none"
          stroke={palette.ringTrack}
          strokeWidth={strokeWidth}
        />
        <AnimatedCircle
          cx={74}
          cy={74}
          r={radius}
          fill="none"
          stroke="url(#dayRingGrad)"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circ}
          rotation={-90}
          origin="74, 74"
          animatedProps={animProps}
        />
      </Svg>
      <View style={styles.ringCenter} pointerEvents="none">
        <Text style={[styles.ringPct, { color: palette.textPrimary }]}>{clamped}%</Text>
        <Text style={[styles.ringSub, { color: palette.textMuted }]}>
          {completed}/{total} {doneLabel}
        </Text>
      </View>
    </View>
  );
};

interface TrendLineAreaSvgProps {
  points: Array<{ key: string; label: string; value: number }>;
  strokeColor: string;
  height?: number;
  selectedIdx: number | null;
  onSelectPoint: (idx: number) => void;
}

export const TrendLineAreaSvg: React.FC<TrendLineAreaSvgProps> = ({
  points,
  strokeColor,
  height = 160,
  selectedIdx,
  onSelectPoint,
}) => {
  const { palette } = useTheme();
  if (points.length === 0) return null;

  const width = 316;
  const padX = 14;
  const padTop = 18;
  const padBottom = 24;
  const innerW = width - padX * 2;
  const innerH = height - padTop - padBottom;

  const coords = points.map((p, i) => {
    const x =
      points.length === 1
        ? padX + innerW / 2
        : padX + (i / (points.length - 1)) * innerW;
    const y = padTop + innerH - (Math.max(0, Math.min(100, p.value)) / 100) * innerH;
    return { x, y, ...p };
  });

  const linePath = coords
    .map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(
    padTop + innerH
  ).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padTop + innerH).toFixed(1)} Z`;

  return (
    <View style={styles.chartWrap}>
      <Svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`}>
        <Defs>
          <LinearGradient id="trendAreaFill" x1="0%" y1="0%" x2="0%" y2="100%">
            <Stop offset="0%" stopColor={strokeColor} stopOpacity={0.34} />
            <Stop offset="100%" stopColor={strokeColor} stopOpacity={0.02} />
          </LinearGradient>
        </Defs>

        <Line
          x1={padX}
          y1={padTop + innerH}
          x2={width - padX}
          y2={padTop + innerH}
          stroke={palette.borderStrong}
          strokeWidth={1}
        />

        <Path d={areaPath} fill="url(#trendAreaFill)" />
        <Path
          d={linePath}
          fill="none"
          stroke={strokeColor}
          strokeWidth={2.5}
          strokeLinejoin="round"
          strokeLinecap="round"
        />

        {coords.map((c, i) => {
          const showLabel = points.length <= 8 || i % 5 === 0 || i === points.length - 1;
          const isSel = selectedIdx === i;
          return (
            <React.Fragment key={c.key}>
              {(points.length <= 10 || isSel) && (
                <Circle
                  cx={c.x}
                  cy={c.y}
                  r={isSel ? 5 : 3}
                  fill={strokeColor}
                  stroke={palette.card}
                  strokeWidth={1.5}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    onSelectPoint(i);
                  }}
                />
              )}
              {showLabel && (
                <SvgText
                  x={c.x}
                  y={height - 6}
                  fontSize={9.5}
                  fontWeight="700"
                  fill={palette.textMuted}
                  textAnchor="middle"
                >
                  {c.label}
                </SvgText>
              )}
            </React.Fragment>
          );
        })}
      </Svg>

      {/* Transparent touch strip for smooth scrubbing/tapping on 30-day charts */}
      <View style={styles.touchStrip}>
        {coords.map((c, i) => (
          <Pressable
            key={`hit-${c.key}`}
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              onSelectPoint(i);
            }}
            style={styles.touchSlice}
          />
        ))}
      </View>
    </View>
  );
};

interface AnnualHeatmapGridProps {
  weeks: HeatmapCell[][];
  selectedCell: HeatmapCell | null;
  onSelectCell: (cell: HeatmapCell) => void;
}

export const AnnualHeatmapGrid: React.FC<AnnualHeatmapGridProps> = ({
  weeks,
  selectedCell,
  onSelectCell,
}) => {
  const { palette } = useTheme();

  const levelColors: Record<0 | 1 | 2 | 3 | 4, string> = palette.isBw
    ? {
        0: '#161616',
        1: '#404040',
        2: '#737373',
        3: '#b5b5b5',
        4: '#ffffff',
      }
    : palette.isDark
      ? {
          0: '#1a1d1c',
          1: '#115e59',
          2: '#0d9488',
          3: '#2dd4bf',
          4: '#34d399',
        }
      : {
          0: '#e5e7eb',
          1: '#99f6e4',
          2: '#2dd4bf',
          3: '#0d9488',
          4: '#059669',
        };

  return (
    <View style={styles.heatmapHost}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.heatmapScroll}
      >
        <Svg width={weeks.length * 13} height={7 * 13}>
          {weeks.map((week, wIdx) =>
            week.map((cell, dIdx) => {
              const isSel = selectedCell?.iso === cell.iso;
              return (
                <Rect
                  key={cell.iso}
                  x={wIdx * 13}
                  y={dIdx * 13}
                  width={10}
                  height={10}
                  rx={2.5}
                  fill={levelColors[cell.level]}
                  stroke={isSel ? palette.textPrimary : 'none'}
                  strokeWidth={isSel ? 1.5 : 0}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    onSelectCell(cell);
                  }}
                />
              );
            })
          )}
        </Svg>
      </ScrollView>

      <View style={styles.legendRow}>
        {([0, 1, 2, 3, 4] as const).map((lvl) => (
          <View
            key={lvl}
            style={[styles.legendDot, { backgroundColor: levelColors[lvl] }]}
          />
        ))}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  ringHost: {
    width: 148,
    height: 148,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
  },
  ringCenter: {
    position: 'absolute',
    alignItems: 'center',
  },
  ringPct: {
    fontSize: 26,
    fontWeight: '900',
  },
  ringSub: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  chartWrap: {
    position: 'relative',
    width: '100%',
  },
  touchStrip: {
    ...StyleSheet.absoluteFillObject,
    flexDirection: 'row',
  },
  touchSlice: {
    flex: 1,
  },
  heatmapHost: {
    gap: 8,
  },
  heatmapScroll: {
    paddingVertical: 2,
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 4,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 2.5,
  },
});
