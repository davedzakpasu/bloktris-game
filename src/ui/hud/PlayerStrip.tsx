import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useGame } from '../../GameProvider';
import Svg, { Rect } from 'react-native-svg';
import { colorName as capitalize, PURE_BLACK } from '../colors';
import { PlayerSymbol } from '../PlayerSymbol';

const SWATCH = 12;
import { FONTS } from '../fonts';
import { usePalette } from '../theme';

/**
 * One chip per player: colour, who they are, pieces left, and whether they
 * are out. The player whose turn it is gets an outline in their colour.
 */
export const PlayerStrip: React.FC = () => {
  const { state } = useGame();
  const pal = usePalette();
  const isVsBots = state.players.some((p) => p.isBot);
  const live = !state.winnerIds;

  return (
    <View style={styles.row} accessibilityRole="summary">
      {state.players.map((p) => {
        const name = isVsBots && !p.isBot ? 'You' : capitalize(p.color);
        const turn = live && p.id === state.current && p.active;
        const left = p.remaining.length;
        const status = !p.active
          ? 'Out'
          : `${left} ${left === 1 ? 'piece' : 'pieces'}`;
        return (
          <View
            key={p.id}
            accessibilityLabel={`${capitalize(p.color)}${
              isVsBots ? (p.isBot ? ', bot' : ', you') : ''
            }: ${status}${turn ? ', playing now' : ''}`}
            style={[
              styles.chip,
              {
                backgroundColor: pal.card,
                borderColor: turn ? pal.player[p.id].fill : pal.grid,
              },
              turn && styles.chipTurn,
              !p.active && styles.chipOut,
            ]}
          >
            <View style={styles.nameRow}>
              <Svg width={SWATCH} height={SWATCH}>
                <Rect
                  width={SWATCH}
                  height={SWATCH}
                  rx={3}
                  fill={pal.player[p.id].fill}
                />
                <PlayerSymbol
                  id={p.id}
                  cx={SWATCH / 2}
                  cy={SWATCH / 2}
                  cell={SWATCH}
                  color={PURE_BLACK}
                  opacity={0.45}
                />
              </Svg>
              <Text
                numberOfLines={1}
                style={[styles.name, { color: pal.text }]}
              >
                {name}
              </Text>
            </View>
            <Text
              numberOfLines={1}
              style={[
                styles.status,
                { color: p.active ? pal.text : pal.ghostBad },
              ]}
            >
              {status}
            </Text>
          </View>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  chip: {
    borderRadius: 10,
    borderWidth: 1,
    flexBasis: 0,
    flexGrow: 1,
    maxWidth: 140,
    paddingHorizontal: 6,
    paddingVertical: 4,
  },
  chipOut: { opacity: 0.6 },
  chipTurn: { borderWidth: 2, paddingHorizontal: 5, paddingVertical: 3 },
  name: { flexShrink: 1, fontFamily: FONTS.heading, fontSize: 12 },
  nameRow: { alignItems: 'center', flexDirection: 'row', gap: 4 },
  row: {
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'center',
  },
  status: { fontSize: 12, opacity: 0.85 },
});
