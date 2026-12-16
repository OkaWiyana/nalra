import React from 'react';
import Svg, { Path, Rect } from 'react-native-svg';
import { colors } from '../theme/tokens';

interface NalraLogoProps {
  size?: number;
  withBackground?: boolean;
  backgroundColor?: string;
}

const ARCH_PATH =
  'M 22.5 69.8 ' +
  'C 22.5 71.5 23.2 71.8 24.5 71.8 ' +
  'L 33.2 71.8 ' +
  'C 34.6 71.8 35.2 71.2 35.2 69.8 ' +
  'L 35.2 50.0 ' +
  'C 35.2 43.2 41.0 42.5 46.0 42.5 ' +
  'C 52.5 42.5 57.5 45.5 61.0 55.0 ' +
  'C 63.3 61.5 64.6 66.5 64.6 69.8 ' +
  'C 64.6 71.2 65.3 71.8 66.6 71.8 ' +
  'L 75.8 71.8 ' +
  'C 77.3 71.8 77.8 71.2 77.8 69.5 ' +
  'C 77.2 62.5 74.5 52.0 69.5 43.5 ' +
  'C 64.0 35.0 55.5 33.4 46.0 33.4 ' +
  'C 34.0 33.4 22.5 38.0 22.5 51.0 ' +
  'Z';

const ARROW_PATH =
  'M 82.2 23.4 ' +
  'L 64.2 29.9 ' +
  'L 72.0 33.6 ' +
  'L 75.2 41.5 ' +
  'Z';

export function NalraLogo({
  size = 32,
  withBackground = true,
  backgroundColor = colors.brand.primary,
}: NalraLogoProps) {
  const viewBox = withBackground ? '0 0 100 100' : '18 20 68 56';

  return (
    <Svg width={size} height={size} viewBox={viewBox}>
      {withBackground ? (
        <Rect x={0} y={0} width={100} height={100} rx={24} fill={backgroundColor} />
      ) : null}
      <Path d={ARCH_PATH} fill={colors.surface.background} />
      <Path
        d={ARROW_PATH}
        fill={colors.brand.accent}
        stroke={colors.brand.accent}
        strokeWidth={1.6}
        strokeLinejoin="round"
      />
    </Svg>
  );
}
