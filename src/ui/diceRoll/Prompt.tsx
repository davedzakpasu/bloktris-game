import React, { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Pressable,
  Text,
  View,
} from 'react-native';
import { hapticDie } from '../../haptics';
import { usePalette } from '../theme';
import { Chips } from './Chips';
import { PartialSeat } from './DiceRollOverlay';
import { FRAME_RATE, throwDie } from './dicePhysics';
import { diceRollStyles } from './diceRollStyles';
import { RollingDie } from './RollingDie';

export type PromptProps = {
  /** Called once, when the die has come to rest. */
  onRoll?: () => void;
  /** What the die will show (1–6). Read once, when the prompt mounts. */
  rollValue?: number;
  partial: PartialSeat[];
  /** Set when the roller tied: on what, and with whom ("a bot", "Player 3"). */
  tie?: { value: number; withWhom: string };
  /** Who rolls now: "You", or "Player 2" etc. in hot-seat. */
  rollerLabel?: string;
};

export const Prompt: React.FC<PromptProps> = ({
  onRoll,
  rollValue,
  partial,
  tie,
  rollerLabel = 'You',
}) => {
  const pal = usePalette();
  const styles = diceRollStyles(pal);

  const [value] = useState(
    () => rollValue ?? 1 + Math.floor(Math.random() * 6),
  );
  // Worked out before the tap, so the waiting die is the throw's first frame.
  const [roll] = useState(() => throwDie(value));
  const [frame, setFrame] = useState(0);
  const [phase, setPhase] = useState<'ready' | 'rolling' | 'landed'>('ready');
  const playhead = useRef(new Animated.Value(0)).current;

  const reduceMotion = useRef(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled()
      .then((reduce) => {
        reduceMotion.current = reduce;
      })
      .catch(() => {});
  }, []);

  // Every pose is redrawn from the simulation, so this one can't run on the
  // native driver.
  useEffect(() => {
    let shown = 0;
    const id = playhead.addListener(({ value: at }) => {
      const next = Math.round(at);
      if (next === shown) return;
      if (roll.hits.some((h) => h > shown && h <= next)) hapticDie();
      shown = next;
      setFrame(next);
    });
    return () => {
      playhead.removeListener(id);
      playhead.stopAnimation();
    };
  }, [playhead, roll]);

  const startRoll = () => {
    if (phase !== 'ready') return;
    const last = roll.frames.length - 1;
    const land = () => {
      setFrame(last);
      setPhase('landed');
      onRoll?.();
    };
    if (reduceMotion.current) {
      land();
      return;
    }
    setPhase('rolling');
    Animated.timing(playhead, {
      toValue: last,
      duration: (last / FRAME_RATE) * 1000,
      easing: Easing.linear,
      useNativeDriver: false,
    }).start(({ finished }) => {
      if (finished) land();
    });
  };

  const isYou = rollerLabel === 'You';
  const heading = {
    ready: tie
      ? `${rollerLabel} tied! Tap to roll again`
      : isYou
        ? 'Tap to roll the die'
        : `${rollerLabel}: tap to roll the die`,
    rolling: 'Rolling…',
    landed: `${rollerLabel} rolled a ${value}`,
  }[phase];

  return (
    <View style={styles.centeredGap}>
      <Text style={styles.heading} accessibilityLiveRegion="polite">
        {heading}
      </Text>
      <Pressable
        onPress={startRoll}
        // Not `disabled`: on web that drops keyboard focus onto "Back to
        // menu", where a second press would leave. startRoll ignores repeats.
        aria-disabled={phase !== 'ready'}
        accessibilityRole="button"
        accessibilityLabel="Roll the die"
        style={({ pressed }) => [styles.tray, pressed && styles.trayPressed]}
      >
        <RollingDie frame={roll.frames[frame]} />
      </Pressable>
      <Text style={styles.infoText}>
        {tie ? (
          `Tied on ${tie.value} with ${tie.withWhom}. Whoever rolls higher goes ahead.`
        ) : (
          <>
            Highest roll plays <Text style={styles.strongText}>Blue</Text> and
            goes first, then Yellow, Red and Green.
          </>
        )}
      </Text>

      {/* Progress chips */}
      <Chips partial={partial} />
    </View>
  );
};
