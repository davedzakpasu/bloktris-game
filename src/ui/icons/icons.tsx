import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

export const RotateIcon: React.FC<{ size?: number; color?: string }> = ({
  size = 24,
  color = 'currentColor',
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    {/* circular refresh arc */}
    <Path
      d="M20 12a8 8 0 1 0-2.34 5.66"
      stroke={color}
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {/* arrow head */}
    <Path
      d="M20 6v6h-6"
      stroke={color}
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

export const CloseIcon: React.FC<{ size?: number; color?: string }> = ({
  size = 24,
  color = 'currentColor',
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M6 6l12 12M18 6L6 18"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
    />
  </Svg>
);

export const HomeIcon: React.FC<{ size?: number; color?: string }> = ({
  size = 24,
  color = 'currentColor',
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    {/* roof, then walls with a door */}
    <Path
      d="M3.5 11.5L12 4l8.5 7.5"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Path
      d="M6 10v9.5h4V14h4v5.5h4V10"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

export const PlayIcon: React.FC<{ size?: number; color?: string }> = ({
  size = 24,
  color = 'currentColor',
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M8 5.5v13L18.5 12z"
      fill={color}
      stroke={color}
      strokeWidth={2}
      strokeLinejoin="round"
    />
  </Svg>
);

export const PauseIcon: React.FC<{ size?: number; color?: string }> = ({
  size = 24,
  color = 'currentColor',
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M8 6v12M16 6v12"
      stroke={color}
      strokeWidth={3}
      strokeLinecap="round"
    />
  </Svg>
);

export const BotIcon: React.FC<{ size?: number; color?: string }> = ({
  size = 24,
  color = 'currentColor',
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    {/* head, antenna and ears, then the eyes */}
    <Rect
      x={5}
      y={8}
      width={14}
      height={11}
      rx={3}
      stroke={color}
      strokeWidth={2}
    />
    <Path
      d="M12 8V4.5M2 12.5v2.5M22 12.5v2.5"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
    />
    <Path
      d="M9.5 13v1M14.5 13v1"
      stroke={color}
      strokeWidth={2.2}
      strokeLinecap="round"
    />
  </Svg>
);

export const GlobeIcon: React.FC<{ size?: number; color?: string }> = ({
  size = 24,
  color = 'currentColor',
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    {/* the outline, a meridian on each side, and the equator */}
    <Circle cx={12} cy={12} r={9} stroke={color} strokeWidth={2} />
    <Path
      d="M12 3c-5 5.500-5 12.500 0 18M12 3c5 5.500 5 12.500 0 18M3 12h18"
      stroke={color}
      strokeWidth={2}
      strokeLinejoin="round"
    />
  </Svg>
);

export const HelpIcon: React.FC<{ size?: number; color?: string }> = ({
  size = 24,
  color = 'currentColor',
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Circle cx={12} cy={12} r={9} stroke={color} strokeWidth={2} />
    <Path
      d="M9.5 9.5a2.5 2.5 0 1 1 3.4 2.3c-.6.3-.9.7-.9 1.7M12 16.8v.1"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
    />
  </Svg>
);

export const SettingsIcon: React.FC<{ size?: number; color?: string }> = ({
  size = 24,
  color = 'currentColor',
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    {/* two sliders, their knobs apart */}
    <Path
      d="M4 8h8M18 8h2M4 16h2M12 16h8"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
    />
    <Circle cx={15} cy={8} r={3} stroke={color} strokeWidth={2} />
    <Circle cx={9} cy={16} r={3} stroke={color} strokeWidth={2} />
  </Svg>
);

export const ShareIcon: React.FC<{ size?: number; color?: string }> = ({
  size = 24,
  color = 'currentColor',
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    {/* one point linked to two others */}
    <Path
      d="M8.700 10.700l6.600-3.700M8.700 13.300l6.600 3.700"
      stroke={color}
      strokeWidth={2}
    />
    <Circle cx={6} cy={12} r={3} stroke={color} strokeWidth={2} />
    <Circle cx={18} cy={5.5} r={3} stroke={color} strokeWidth={2} />
    <Circle cx={18} cy={18.5} r={3} stroke={color} strokeWidth={2} />
  </Svg>
);

export const CrownIcon: React.FC<{ size?: number; color?: string }> = ({
  size = 24,
  color = 'currentColor',
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Path d="M3 7l4.6 4L12 4l4.4 7L21 7l-2 12H5z" fill={color} />
  </Svg>
);

/** A flame in three heats: the mark of Hard bots. */
export const FlameIcon: React.FC<{
  size?: number;
  outer: string;
  middle: string;
  core: string;
}> = ({ size = 24, outer, middle, core }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Path
      d="M12.6 1.2c.7 3.6 2.9 5 4.6 7.4 1.4 2 2.3 3.9 2.3 6.2a7.5 7.5 0 0 1-15 0c0-2.9 1.3-4.9 2.9-6.7.2 1.5.8 2.5 1.7 3 .2-4 1.1-7.3 3.5-9.900z"
      fill={outer}
    />
    <Path
      d="M12.4 8.300c.4 2.3 1.9 3.2 2.9 4.7.7 1 1.1 2 1.1 3.100a4.4 4.4 0 0 1-8.8 0c0-1.6.7-2.7 1.6-3.7.2.8.6 1.3 1.1 1.6.1-2.2.7-4.2 2.1-5.700z"
      fill={middle}
    />
    <Path
      d="M12.1 14c.3 1.1 1.9 1.7 1.9 3.300a2 2 0 0 1-4 0c0-1.4 1.5-2 2.1-3.300z"
      fill={core}
    />
  </Svg>
);
