import React from 'react';
import { View, ViewStyle } from 'react-native';
import { usePalette } from '../theme';
import { diceRollStyles } from './diceRollStyles';

type DiePipsProps = { face: number };

export const DiePips: React.FC<DiePipsProps> = ({ face }) => {
  const pal = usePalette();
  const styles = diceRollStyles(pal);

  // 56x56 die; face=0 ⇒ blank
  const size = 56;
  const dot = 8;
  const off = 12;
  const center = size / 2 - dot / 2;

  const TL = { left: off, top: off };
  const TR = { right: off, top: off };
  const BL = { left: off, bottom: off };
  const BR = { right: off, bottom: off };
  const ML = { left: off, top: center };
  const MR = { right: off, top: center };
  const C = { left: center, top: center };

  const pipsByFace: Record<number, Array<ViewStyle>> = {
    0: [],
    1: [C],
    2: [TL, BR],
    3: [TL, C, BR],
    4: [TL, TR, BL, BR],
    5: [TL, TR, C, BL, BR],
    6: [TL, TR, ML, MR, BL, BR],
  };

  return (
    <View style={styles.die}>
      {(pipsByFace[face] || []).map((pos, i) => (
        <View key={i} style={[styles.pip, pos]} />
      ))}
    </View>
  );
};
