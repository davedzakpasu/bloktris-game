import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { colorName, YELLOW_TEXT } from '../colors';
import { usePalette } from '../theme';
import { RollRow } from './DiceRollOverlay';
import { DiePips } from './DiePips';
import { diceRollStyles } from './diceRollStyles';

type ResultProps = {
  rolls: RollRow[];
  onDone?: () => void;
};

export const Result: React.FC<ResultProps> = ({ rolls, onDone }) => {
  const pal = usePalette();
  const styles = diceRollStyles(pal);

  return (
    <>
      <Text style={styles.title}>Dice roll — order set</Text>

      <View style={styles.row}>
        {rolls.map((r, i) => (
          <View key={i} style={styles.item}>
            <DiePips face={r.value} />
            <Text
              style={[
                styles.colorText,
                {
                  color:
                    r.color === 'yellow' ? YELLOW_TEXT : pal.player[i].fill,
                },
              ]}
            >
              {colorName(r.color)}
            </Text>
            <Text style={styles.rollText}>
              rolled <Text style={styles.rollStrong}>{r.value}</Text>
            </Text>
            {r.tiedOn != null && (
              <Text style={styles.tieText}>tied on {r.tiedOn}</Text>
            )}
            {r.who && (
              <Text
                style={[
                  styles.whoText,
                  r.who === 'You' && { color: pal.accentText },
                ]}
              >
                {r.who}
              </Text>
            )}
          </View>
        ))}
      </View>

      {rolls.some((r) => r.tiedOn != null) && (
        <Text style={styles.tieText}>Players who tied rolled again.</Text>
      )}

      <Pressable
        onPress={onDone}
        accessibilityRole="button"
        style={[styles.doneButton, { backgroundColor: pal.accent }]}
      >
        <Text style={styles.doneButtonText}>Start game</Text>
      </Pressable>
    </>
  );
};
