import React from 'react';
import { Text, View } from 'react-native';
import { usePalette } from '../theme';
import { PartialSeat } from './DiceRollOverlay';
import { diceRollStyles } from './diceRollStyles';

type ChipsProps = { partial: PartialSeat[] };

export const Chips: React.FC<ChipsProps> = ({ partial }) => {
  const pal = usePalette();
  const styles = diceRollStyles(pal);

  return (
    <View style={styles.chipRow}>
      {(partial.length
        ? partial
        : [1, 2, 3, 4].map((n): PartialSeat => ({ seat: n, rolls: [] }))
      ).map((r, i) => (
        <View key={i} style={[styles.chip, r.tied && styles.chipTied]}>
          <Text style={styles.smallText}>{r.label ?? `P${r.seat}`}</Text>
          <Text style={[styles.regularText, styles.strongText]}>
            {r.rolls.length ? r.rolls.join(' › ') : '—'}
          </Text>
        </View>
      ))}
    </View>
  );
};
