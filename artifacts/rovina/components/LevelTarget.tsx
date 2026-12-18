import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, G } from 'react-native-svg';
import { useColors } from '@/hooks/useColors';

export type LevelState = 'level' | 'close' | 'steep';

interface LevelTargetProps {
  /** Calibrated pitch in degrees (forward / backward) */
  pitch: number;
  /** Calibrated roll in degrees (left / right) */
  roll: number;
  /** Current level status derived from < 1.0° threshold */
  levelState: LevelState;
  /** Diameter of the circular target in px */
  size?: number;
}

const MAX_DISPLAY_ANGLE = 10; // Degrees mapped to the outer edge
const PRECISION_EXPONENT = 0.72; // Gives extra visual resolution near 0°–2°

export function LevelTarget({
  pitch,
  roll,
  levelState,
  size = 264,
}: LevelTargetProps) {
  const colors = useColors();

  const center = size / 2;
  const outerRadius = center - 10;
  const bubbleRadius = 17;
  const maxBubbleTravel = outerRadius - bubbleRadius - 4;

  // Inner 1.0° ring radius matches the exact visual threshold for 1.0°
  const oneDegreeRatio = Math.pow(1 / MAX_DISPLAY_ANGLE, PRECISION_EXPONENT);
  const innerRingRadius = Math.max(24, oneDegreeRatio * maxBubbleTravel);
  const midRingRadius =
    Math.pow(3 / MAX_DISPLAY_ANGLE, PRECISION_EXPONENT) * maxBubbleTravel;
  const outerGuideRadius =
    Math.pow(6 / MAX_DISPLAY_ANGLE, PRECISION_EXPONENT) * maxBubbleTravel;

  // Compute radial distance with smooth non-linear sensitivity near center
  const magnitude = Math.sqrt(pitch * pitch + roll * roll);
  let dx = 0;
  let dy = 0;
  if (magnitude > 0.0001) {
    const clampedNorm = Math.min(1, magnitude / MAX_DISPLAY_ANGLE);
    const travel = Math.pow(clampedNorm, PRECISION_EXPONENT) * maxBubbleTravel;
    dx = (roll / magnitude) * travel;
    dy = (-pitch / magnitude) * travel;
  }

  const bubbleX = center + dx;
  const bubbleY = center + dy;

  const activeColor =
    levelState === 'level'
      ? colors.levelGreen
      : levelState === 'close'
        ? colors.levelAmber
        : colors.levelRed;

  const activeDim =
    levelState === 'level'
      ? colors.levelGreenDim
      : levelState === 'close'
        ? colors.levelAmberDim
        : colors.levelRedDim;

  const activeGlow =
    levelState === 'level'
      ? colors.levelGreenGlow
      : levelState === 'close'
        ? colors.levelAmberGlow
        : colors.levelRedGlow;

  // Perimeter ticks every 15 degrees
  const ticks = Array.from({ length: 24 }, (_, idx) => {
    const angleRad = (idx * 15 * Math.PI) / 180;
    const isCardinal = idx % 6 === 0;
    const isMajor = idx % 3 === 0;
    const tickLength = isCardinal ? 11 : isMajor ? 7 : 4;
    const x1 = center + Math.cos(angleRad) * (outerRadius - tickLength);
    const y1 = center + Math.sin(angleRad) * (outerRadius - tickLength);
    const x2 = center + Math.cos(angleRad) * outerRadius;
    const y2 = center + Math.sin(angleRad) * outerRadius;
    return { idx, x1, y1, x2, y2, isCardinal };
  });

  return (
    <View
      style={[
        styles.wrapper,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          borderColor: activeColor,
          backgroundColor: colors.card,
        },
      ]}
      testID="level-target"
    >
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        {/* Outer subtle glow ring */}
        <Circle
          cx={center}
          cy={center}
          r={outerRadius}
          fill={colors.background}
          stroke={activeColor}
          strokeWidth={3}
        />

        {/* 6° reference ring */}
        <Circle
          cx={center}
          cy={center}
          r={outerGuideRadius}
          fill="none"
          stroke={colors.ringStroke}
          strokeWidth={1}
          strokeDasharray="4 4"
        />

        {/* 3° reference ring */}
        <Circle
          cx={center}
          cy={center}
          r={midRingRadius}
          fill="none"
          stroke={colors.ringStroke}
          strokeWidth={1.25}
        />

        {/* Ideal 1.0° target zone */}
        <Circle
          cx={center}
          cy={center}
          r={innerRingRadius}
          fill={activeDim}
          stroke={activeColor}
          strokeWidth={levelState === 'level' ? 2.5 : 1.75}
        />

        {/* Perimeter precision ticks */}
        <G>
          {ticks.map((t) => (
            <Line
              key={t.idx}
              x1={t.x1}
              y1={t.y1}
              x2={t.x2}
              y2={t.y2}
              stroke={t.isCardinal ? activeColor : colors.crosshair}
              strokeWidth={t.isCardinal ? 2 : 1}
              strokeLinecap="round"
            />
          ))}
        </G>

        {/* Full-diameter crosshairs */}
        <Line
          x1={center - outerRadius + 14}
          y1={center}
          x2={center + outerRadius - 14}
          y2={center}
          stroke={levelState === 'level' ? activeColor : colors.crosshair}
          strokeWidth={levelState === 'level' ? 1.5 : 1}
          strokeOpacity={levelState === 'level' ? 0.7 : 0.85}
        />
        <Line
          x1={center}
          y1={center - outerRadius + 14}
          x2={center}
          y2={center + outerRadius - 14}
          stroke={levelState === 'level' ? activeColor : colors.crosshair}
          strokeWidth={levelState === 'level' ? 1.5 : 1}
          strokeOpacity={levelState === 'level' ? 0.7 : 0.85}
        />

        {/* Center pinpoint */}
        <Circle
          cx={center}
          cy={center}
          r={3}
          fill={levelState === 'level' ? activeColor : colors.mutedForeground}
        />

        {/* Bubble outer halo */}
        <Circle
          cx={bubbleX}
          cy={bubbleY}
          r={bubbleRadius + 7}
          fill={activeGlow}
        />

        {/* Movable bubble */}
        <Circle
          cx={bubbleX}
          cy={bubbleY}
          r={bubbleRadius}
          fill={activeColor}
          stroke={colors.foreground}
          strokeWidth={2}
        />

        {/* Crisp inner highlight dot on bubble */}
        <Circle
          cx={bubbleX - 4}
          cy={bubbleY - 4}
          r={4}
          fill={colors.foreground}
          fillOpacity={0.65}
        />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
});
