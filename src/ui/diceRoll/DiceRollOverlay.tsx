import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, Modal, View } from 'react-native';
import { usePalette } from '../theme';
import { Prompt } from './Prompt';
import { Result } from './Result';
import { diceRollStyles } from './diceRollStyles';

/** One colour's roll; `who` names the player who got it ("You", "P2"…). */
export type RollRow = {
  color: string;
  value: number;
  who?: string;
  /** Their first roll, when a tie made them roll again. */
  tiedOn?: number;
};
export type Mode = 'prompt' | 'result';
export type PartialSeat = {
  seat: number;
  /** Chip label, e.g. "You", "Bot" or "P2"; defaults to P<seat>. */
  label?: string;
  value: number | null;
};

export type DiceRollOverlayProps =
  | ({
      visible: boolean;
    } & {
      mode: 'prompt';
      rollerLabel?: string;
      onRoll?: () => void;
      /** What the roller's die will land on. */
      rollValue?: number;
      revealedValue?: number | null;
      lockRollButton?: boolean;
      partial: PartialSeat[];
      rollerKey?: number | string;
      autoPlay?: boolean;
      onAutoDone?: () => void;
      visible: boolean;
    })
  | ({
      visible: boolean;
    } & {
      mode: 'result';
      rolls: RollRow[];
      onDone?: () => void;
    });

export const DiceRollOverlay: React.FC<DiceRollOverlayProps> = (props) => {
  const pal = usePalette();
  const styles = useMemo(() => diceRollStyles(pal), [pal]);

  // Entry spring animation
  const scaleIn = useRef(new Animated.Value(0.94)).current;
  useEffect(() => {
    const anim = Animated.spring(scaleIn, {
      toValue: 1,
      useNativeDriver: true,
      friction: 7,
    });
    anim.start();
    return () => anim.stop();
  }, [scaleIn]);

  return (
    <Modal
      transparent
      visible={props.visible}
      animationType="fade"
      statusBarTranslucent
    >
      <View style={[styles.backdrop, { backgroundColor: pal.backdrop }]}>
        <Animated.View
          style={[
            styles.card,
            {
              backgroundColor: pal.card,
              borderColor: pal.grid,
              transform: [{ scale: scaleIn }],
            },
          ]}
        >
          {props.mode === 'prompt' ? (
            <Prompt {...props} />
          ) : (
            <Result rolls={props.rolls} onDone={props.onDone} />
          )}
        </Animated.View>
      </View>
    </Modal>
  );
};
