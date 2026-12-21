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
        : [1, 2, 3, 4].map((n): PartialSeat => ({ seat: n, value: null }))
      ).map((r, i) => (
        <View key={i} style={styles.chip}>
          <Text style={styles.smallText}>{r.label ?? `P${r.seat}`}</Text>
          <Text style={[styles.regularText, styles.strongText]}>
            {r.value == null ? '—' : r.value}
          </Text>
        </View>
      ))}
    </View>
  );
};
