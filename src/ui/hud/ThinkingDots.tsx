import React, { useEffect, useRef } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Platform,
  StyleProp,
  TextStyle,
} from 'react-native';

const PULSE_MS = 600;

/** A "…" that pulses gently while a bot thinks; still under reduced motion. */
export const ThinkingDots: React.FC<{ style?: StyleProp<TextStyle> }> = ({
  style,
}) => {
  const opacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    let cancelled = false;
    const fadeTo = (toValue: number) =>
      Animated.timing(opacity, {
        toValue,
        duration: PULSE_MS,
        useNativeDriver: Platform.OS !== 'web',
      });
    const pulse = Animated.loop(Animated.sequence([fadeTo(0.25), fadeTo(1)]));
    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((reduce) => {
        if (!cancelled && !reduce) pulse.start();
      });
    return () => {
      cancelled = true;
      pulse.stop();
    };
  }, [opacity]);

  return <Animated.Text style={[style, { opacity }]}>…</Animated.Text>;
};
