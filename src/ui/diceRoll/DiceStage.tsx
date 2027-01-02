import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { hapticDie } from '../../haptics';
import { playDie } from '../../sfx';
import { FONTS } from '../fonts';
import { BotIcon } from '../icons/icons';
import { usePalette } from '../theme';
import { Die, DieShadow, project } from './Die';
import { FRAME_RATE, type DieFrame, type Hit, type Place } from './dicePhysics';

/** The dice's edge, in cells of the board. */
const EDGE = 2.5;
/** Between two dice that lie in a row. */
const LANE = 1.88;
const laneX = (seat: number) => (seat - 1.5) * LANE;
/** Where a seat's die waits to be thrown, in front of its player. */
export const frontOf = (seat: number): Place => [laneX(seat) * 0.8, 2.55];
/** Where it comes to rest, above its player's name. */
export const restOf = (seat: number): Place => [laneX(seat), -0.65];
const NAMES_Z = 0.28;
export const LEAVE_MS = 200;

export type StageDie = {
  name: string;
  bot: boolean;
  /** Under the name: what they rolled, while it still matters. */
  rolled?: string;
  /** Then who they play, in that player's colour. */
  plays?: string;
  color?: string;
  /** The whole of it for screen readers. */
  label: string;
  /** The die when nothing moves. */
  pose: DieFrame;
  /** Not theirs to throw yet. */
  dim: boolean;
};

/** Dice on the move, each along its own frames. */
export type Clip = {
  parts: {
    seat: number;
    frames: DieFrame[];
    hits: Hit[];
    /** Frames it starts after the first one. */
    delay: number;
  }[];
};

/** The dice and the words beside them go together. */
export function useLeave(leaving: boolean) {
  const fade = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (!leaving) return;
    Animated.timing(fade, {
      toValue: 0,
      duration: LEAVE_MS,
      useNativeDriver: Platform.OS !== 'web',
    }).start();
  }, [leaving, fade]);
  return fade;
}

/**
 * Four dice on the empty board, with their players' names. It keeps the frame
 * being shown to itself, so that a throw redraws only the dice.
 */
export const DiceStage: React.FC<{
  /** Width of the board's cells together, in px. */
  size: number;
  cell: number;
  dice: StageDie[];
  clip: Clip | null;
  onClipEnd: () => void;
  /** A tap anywhere on the board throws, when it is a person's turn to. */
  onPress?: () => void;
  leaving: boolean;
}> = ({ size, cell, dice, clip, onClipEnd, onPress, leaving }) => {
  const pal = usePalette();
  const edge = cell * EDGE;

  const playhead = useRef(new Animated.Value(0)).current;
  const [shown, setShown] = useState<{ clip: Clip | null; at: number }>({
    clip: null,
    at: 0,
  });
  const at = shown.clip === clip ? shown.at : 0;
  const end = useRef(onClipEnd);
  end.current = onClipEnd;

  // Every pose is redrawn from the simulation, so this one can't run on the
  // native driver.
  useEffect(() => {
    if (!clip) return;
    let last = 0;
    playhead.setValue(0);
    const id = playhead.addListener(({ value }) => {
      const next = Math.round(value);
      if (next === last) return;
      // One knock per step, the hardest: dice landing together sound as one.
      const forces = clip.parts.flatMap((p) =>
        p.hits
          .filter((h) => h.at + p.delay > last && h.at + p.delay <= next)
          .map((h) => h.force),
      );
      if (forces.length) {
        hapticDie();
        playDie(Math.max(...forces));
      }
      last = next;
      setShown({ clip, at: next });
    });
    const frames = Math.max(
      ...clip.parts.map((p) => p.delay + p.frames.length - 1),
    );
    const run = Animated.timing(playhead, {
      toValue: frames,
      duration: (frames / FRAME_RATE) * 1000,
      easing: Easing.linear,
      useNativeDriver: false,
    });
    run.start(({ finished }) => finished && end.current());
    return () => {
      playhead.removeListener(id);
      run.stop();
    };
  }, [clip, playhead]);

  const fade = useLeave(leaving);

  const poseOf = (seat: number) => {
    const part = clip?.parts.find((p) => p.seat === seat);
    if (!part) return dice[seat].pose;
    const i = Math.max(0, Math.min(part.frames.length - 1, at - part.delay));
    return part.frames[i];
  };
  const middle = { left: size / 2, top: size / 2 };
  const width = LANE * edge;

  return (
    <Animated.View
      style={[styles.stage, { height: size, opacity: fade, width: size }]}
    >
      {/* The button beside the board does the same for everyone who can't tap
          the dice. */}
      <Pressable
        accessible={false}
        aria-hidden
        focusable={false}
        tabIndex={-1}
        disabled={!onPress}
        onPress={onPress}
        style={StyleSheet.absoluteFill}
        testID="dice-stage"
      />
      <View style={[styles.layer, middle]}>
        {dice.map((d, seat) => (
          <DieShadow
            key={seat}
            frame={poseOf(seat)}
            edge={edge}
            opacity={d.dim ? 0.4 : 1}
          />
        ))}
      </View>
      {dice.map((d, seat) => {
        // Under the die as it is seen: its top is nearer the eye than the board.
        const [x] = project([laneX(seat), 0.5, restOf(seat)[1]]);
        const [, y] = project([0, 0, NAMES_Z]);
        return (
          <View
            key={seat}
            accessible
            accessibilityLabel={d.label}
            style={[
              styles.who,
              {
                left: size / 2 + x * edge - width / 2,
                top: size / 2 + y * edge,
                width,
              },
            ]}
          >
            <View style={styles.nameLine}>
              {d.bot && (
                <View style={styles.bot}>
                  <BotIcon size={cell > 24 ? 20 : 16} color={pal.quiet} />
                </View>
              )}
              <Text
                numberOfLines={1}
                style={[
                  styles.name,
                  cell > 24 && styles.nameBig,
                  { color: pal.text },
                ]}
              >
                {d.name}
              </Text>
            </View>
            {[
              [d.plays, d.color],
              [d.rolled, pal.quiet],
            ].map(
              ([words, color], i) =>
                !!words && (
                  <Text
                    key={i}
                    // Long words and several rolls wrap on small boards.
                    numberOfLines={2}
                    style={[
                      styles.detail,
                      cell > 24 && styles.detailBig,
                      { color },
                    ]}
                  >
                    {words}
                  </Text>
                ),
            )}
          </View>
        );
      })}
      <View style={[styles.layer, middle]}>
        {dice.map((d, seat) => (
          <Die
            key={seat}
            frame={poseOf(seat)}
            edge={edge}
            opacity={d.dim ? 0.4 : 1}
          />
        ))}
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  bot: { flexShrink: 0 }, // a long name gives way instead
  detail: { fontSize: 13, lineHeight: 17, textAlign: 'center' },
  detailBig: { fontSize: 16, lineHeight: 21 },
  layer: { pointerEvents: 'none', position: 'absolute' },
  name: {
    flexShrink: 1,
    fontFamily: FONTS.heading,
    fontSize: 14,
    lineHeight: 18,
  },
  nameBig: { fontSize: 18, lineHeight: 24 },
  nameLine: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 3, // "Bot 2" just fits on a small phone
    maxWidth: '100%',
    paddingHorizontal: 1,
  },
  stage: { position: 'absolute' },
  who: {
    alignItems: 'center',
    pointerEvents: 'none',
    position: 'absolute',
  },
});
