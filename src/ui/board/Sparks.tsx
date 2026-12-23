import React, { useEffect, useRef } from 'react';
import { Animated, Platform, StyleSheet } from 'react-native';
import { PURE_WHITE } from '../colors';

const SPARK_MS = 520;

/** A flash on each corner where the piece that just landed joins its own. */
export const Sparks: React.FC<{ at: [number, number][]; cell: number }> = ({
  at,
  cell,
}) => {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(t, {
      toValue: 1,
      duration: SPARK_MS,
      useNativeDriver: Platform.OS !== 'web',
    }).start();
  }, [t]);
  const size = cell * 0.56;
  const scale = t.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1.6] });
  const opacity = t.interpolate({ inputRange: [0, 1], outputRange: [1, 0] });
  return at.map(([x, y]) => (
    <Animated.View
      key={`${x}-${y}`}
      style={[
        styles.spark,
        {
          height: size,
          left: x * cell - size / 2,
          opacity,
          top: y * cell - size / 2,
          transform: [{ rotate: '45deg' }, { scale }],
          width: size,
        },
      ]}
    />
  ));
};

const styles = StyleSheet.create({
  spark: {
    backgroundColor: PURE_WHITE,
    pointerEvents: 'none',
    position: 'absolute',
  },
});
