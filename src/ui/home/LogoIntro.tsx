import React, { useEffect, useRef, useState } from 'react';
import { Animated, Image, Platform, StyleSheet, View } from 'react-native';
import { APP_NAME } from '../../appInfo';
import { AppLogo, LOGO_ASPECT, LOGO_SOURCE } from '../AppLogo';

/**
 * The parts of the stacked logo as boxes in its own drawing (980 units wide,
 * see design/logo/final/svg): the emblem's five pieces in the order they
 * land, then the wordmark. Each is a window onto the one logo image, so the
 * artwork stays in a single generated file.
 */
const WIDTH = 980;
const PARTS = [
  { x: 290, y: 600, w: 400, h: 100 }, // green floor
  { x: 190, y: 100, w: 100, h: 500 }, // blue stem
  { x: 390, y: 400, w: 200, h: 100 }, // white middle
  { x: 690, y: 300, w: 100, h: 300 }, // red wall
  { x: 390, y: 100, w: 300, h: 200 }, // yellow cap
  { x: 0, y: 700, w: WIDTH, h: WIDTH * LOGO_ASPECT - 700 }, // wordmark
];
const STAGGER_MS = 170;
const LAND_MS = 420;
const DROP = 260;
/** How long the logo takes to come together. */
export const LOGO_INTRO_MS = STAGGER_MS * (PARTS.length - 1) + LAND_MS;

/** The logo dropping into place piece by piece, once; then a plain image. */
export const LogoIntro: React.FC<{ size: number }> = ({ size }) => {
  const [done, setDone] = useState(false);
  const progress = useRef(PARTS.map(() => new Animated.Value(0))).current;

  useEffect(() => {
    const anim = Animated.stagger(
      STAGGER_MS,
      progress.map((p) =>
        Animated.timing(p, {
          toValue: 1,
          duration: LAND_MS,
          useNativeDriver: Platform.OS !== 'web',
        }),
      ),
    );
    anim.start(({ finished }) => finished && setDone(true));
    return () => anim.stop();
  }, [progress]);

  if (done) return <AppLogo size={size} />;

  const k = size / WIDTH;
  const height = Math.round(size * LOGO_ASPECT);
  return (
    <View
      accessible
      accessibilityLabel={APP_NAME}
      role="img"
      style={{ width: size, height }}
    >
      {PARTS.map((part, i) => {
        const word = i === PARTS.length - 1;
        return (
          <Animated.View
            key={i}
            style={[
              styles.part,
              {
                left: part.x * k,
                top: part.y * k,
                width: part.w * k,
                height: part.h * k,
                opacity: progress[i].interpolate({
                  inputRange: word ? [0, 1] : [0, 0.3],
                  outputRange: [0, 1],
                  extrapolate: 'clamp',
                }),
                transform: [
                  {
                    // Falls, then settles with one small bounce.
                    translateY: progress[i].interpolate({
                      inputRange: [0, 0.35, 0.65, 0.82, 1],
                      outputRange: word
                        ? [0, 0, 0, 0, 0]
                        : [-DROP, -DROP * 0.7, 0, -7, 0],
                    }),
                  },
                ],
              },
            ]}
          >
            <Image
              source={LOGO_SOURCE}
              resizeMode="stretch"
              style={{
                width: size,
                height,
                marginLeft: -part.x * k,
                marginTop: -part.y * k,
              }}
            />
          </Animated.View>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  part: {
    overflow: 'hidden',
    position: 'absolute',
  },
});
