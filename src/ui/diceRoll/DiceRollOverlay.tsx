import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, Modal, View } from 'react-native';
import { LinkButton } from '../LinkButton';
import { usePalette } from '../theme';
import { Prompt, type PromptProps } from './Prompt';
import { Result } from './Result';
import { diceRollStyles } from './diceRollStyles';

/** One colour's result; `who` names the player who got it ("You", "P2"…). */
export type RollRow = {
  color: string;
  /** Their first roll, then one per tie. */
  rolls: number[];
  who?: string;
};
export type PartialSeat = {
  seat: number;
  /** Chip label, e.g. "You", "Bot" or "P2"; defaults to P<seat>. */
  label?: string;
  /** Rolls to show so far: the first, then one per tie. */
  rolls: number[];
  /** Outlined: this player is in the tie being settled. */
  tied?: boolean;
};

export type DiceRollOverlayProps = {
  visible: boolean;
  /** Back to the menu: the link, Android's Back and Esc on web. */
  onCancel?: () => void;
} & (
  | ({
      mode: 'prompt';
      /** Changes with every roll, to bring in a new die (the dialog stays). */
      rollKey: string;
    } & PromptProps)
  | { mode: 'result'; rolls: RollRow[]; onDone?: () => void }
);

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
      onRequestClose={props.onCancel}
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
            <Prompt key={props.rollKey} {...props} />
          ) : (
            <Result rolls={props.rolls} onDone={props.onDone} />
          )}
          {props.onCancel && (
            <LinkButton label="Back to menu" onPress={props.onCancel} />
          )}
        </Animated.View>
      </View>
    </Modal>
  );
};
