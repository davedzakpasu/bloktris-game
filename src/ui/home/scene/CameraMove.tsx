import React from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { Camera, mixCamera, Size } from './camera';

/** Enough steps for the tilt, which doesn't change evenly. */
const STEPS = Array.from({ length: 11 }, (_, i) => i / 10);

type Props = Size & {
  /** The camera the children were drawn with. */
  drawn: Camera;
  /** The move, 0..1 (`progress`), from one camera to another. */
  from: Camera;
  to: Camera;
  progress: Animated.Value;
  opacity: Animated.AnimatedInterpolation<number>;
  children: React.ReactNode;
};

/**
 * A drawing of the board that follows the camera without being drawn again:
 * it is turned, tilted and zoomed as a picture, by the native driver. Phones
 * need this, as react-native-svg repaints a whole bitmap for every change.
 * The perspective stays that of `drawn`, so a long move cross-fades from a
 * drawing made at one end to one made at the other.
 */
export const CameraMove: React.FC<Props> = ({
  width,
  height,
  drawn,
  from,
  to,
  progress,
  opacity,
  children,
}) => {
  const cams = STEPS.map((t) => mixCamera(from, to, t));
  const over = (value: (c: Camera) => number) =>
    progress.interpolate({ inputRange: STEPS, outputRange: cams.map(value) });
  // Views turn around their middle: centre this one on the board's middle.
  const half = Math.max(width, height);
  const left = drawn.cx - half;
  const top = drawn.cy - half;
  // One view per step, from the outside in: together, a turn between two
  // tilts is a skew, which Android drops from a single view's transform.
  return (
    <Animated.View
      style={[
        styles.layer,
        {
          left,
          top,
          width: half * 2,
          height: half * 2,
          opacity,
          transform: [
            { translateX: over((c) => c.cx - drawn.cx) },
            { translateY: over((c) => c.cy - drawn.cy) },
            { scale: over((c) => c.unit / drawn.unit) },
            { scaleY: over((c) => Math.cos(c.pitch)) },
          ],
        },
      ]}
    >
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          {
            transform: [
              {
                rotate: progress.interpolate({
                  inputRange: STEPS,
                  outputRange: cams.map((c) => `${c.yaw - drawn.yaw}rad`),
                }),
              },
            ],
          },
        ]}
      >
        <View
          style={[
            StyleSheet.absoluteFill,
            { transform: [{ scaleY: 1 / Math.cos(drawn.pitch) }] },
          ]}
        >
          <View
            style={[styles.layer, { left: -left, top: -top, width, height }]}
          >
            {children}
          </View>
        </View>
      </Animated.View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  layer: { position: 'absolute' },
});
