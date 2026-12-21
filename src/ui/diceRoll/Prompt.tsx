import React, { useRef, useState } from 'react';
import { Animated, Easing, Pressable, Text, View } from 'react-native';
import { usePalette } from '../theme';
import { Chips } from './Chips';
import { PartialSeat } from './DiceRollOverlay';
import { diceRollStyles } from './diceRollStyles';

const MAX_SPIN_MS = 900;

type PromptProps = {
  onRoll?: () => void;
  partial: PartialSeat[];
  /** Who rolls now: "You", or "Player 2" etc. in hot-seat. */
  rollerLabel?: string;
};

export const Prompt: React.FC<PromptProps> = ({
  onRoll,
  partial,
  rollerLabel,
}) => {
  const pal = usePalette();
  const styles = diceRollStyles(pal);

  const [spinning, setSpinning] = useState(false);
  const spinAnim = useRef(new Animated.Value(0)).current;

  const startRoll = () => {
    if (spinning) return;
    setSpinning(true);

    spinAnim.setValue(0);
    Animated.timing(spinAnim, {
      toValue: 1,
      duration: MAX_SPIN_MS,
      easing: Easing.linear,
      useNativeDriver: true,
    }).start(() => {
      setSpinning(false);
      if (onRoll) onRoll();
    });
  };

  const spin = spinAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  return (
    <View style={styles.centeredGap}>
      <Text style={styles.boldText}>
        {rollerLabel && rollerLabel !== 'You'
          ? `${rollerLabel}: tap to roll the die`
          : 'Tap to roll the die'}
      </Text>
      <Pressable onPress={startRoll} style={[styles.button, styles.rollButton]}>
        <Animated.View style={{ transform: [{ rotate: spin }] }}>
          <Text style={styles.diceEmoji}>🎲</Text>
        </Animated.View>
      </Pressable>
      <Text style={styles.infoText}>
        Highest roll plays <Text style={styles.strongText}>Blue</Text> and goes
        first, then Yellow, Red and Green.
      </Text>

      {/* Progress chips */}
      <Chips partial={partial} />
    </View>
  );
};
