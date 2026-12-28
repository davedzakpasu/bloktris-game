import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Platform, StyleSheet } from 'react-native';

const useNativeDriver = Platform.OS !== 'web';

const POP_MS = 420;
const CROWN_WAIT_MS = 450;
const CROWN_MS = 520;
const CROWN_DROP = 46;

/** 0 to 1 once, from the moment it is on screen; 1 at once if `run` is off. */
function useOnce(
  run: boolean,
  config: { duration: number; delay?: number; easing: (t: number) => number },
) {
  const value = useRef(new Animated.Value(run ? 0 : 1)).current;
  useEffect(() => {
    if (!run) return;
    const timing = Animated.timing(value, {
      toValue: 1,
      useNativeDriver,
      ...config,
    });
    timing.start();
    return () => timing.stop();
  }, []);
  return value;
}

/** Falls, then bounces once. */
const bounceOnce = (t: number) =>
  t < 0.55
    ? (t / 0.55) ** 2
    : 1 - 0.22 * Math.sin((Math.PI * (t - 0.55)) / 0.45);

type Props = { run: boolean; children: React.ReactNode };

/** "You win!" pops up, from its left edge. */
export const PopIn: React.FC<Props> = ({ run, children }) => {
  const pop = useOnce(run, {
    duration: POP_MS,
    easing: Easing.out(Easing.back(1.7)),
  });
  return (
    <Animated.View
      style={[
        styles.pop,
        {
          opacity: pop.interpolate({
            inputRange: [0, 0.7],
            outputRange: [0, 1],
            extrapolate: 'clamp',
          }),
          transform: [
            {
              scale: pop.interpolate({
                inputRange: [0, 1],
                outputRange: [0.6, 1],
              }),
            },
          ],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
};

/** The crown drops onto the winner's score. */
export const CrownDrop: React.FC<Props> = ({ run, children }) => {
  const drop = useOnce(run, {
    delay: CROWN_WAIT_MS,
    duration: CROWN_MS,
    easing: bounceOnce,
  });
  return (
    <Animated.View
      style={{
        opacity: drop.interpolate({
          inputRange: [0, 0.15],
          outputRange: [0, 1],
          extrapolate: 'clamp',
        }),
        transform: [
          {
            translateY: drop.interpolate({
              inputRange: [0, 1],
              outputRange: [-CROWN_DROP, 0],
            }),
          },
          {
            rotate: drop.interpolate({
              inputRange: [0, 1],
              outputRange: ['-20deg', '0deg'],
            }),
          },
        ],
      }}
    >
      {children}
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  pop: { transformOrigin: 'left center' },
});
