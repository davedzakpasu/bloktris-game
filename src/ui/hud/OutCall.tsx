import React, { useEffect, useRef } from 'react';
import { Animated, Platform, StyleSheet, Text, View } from 'react-native';
import { useGame } from '../../GameProvider';
import { scoreForRemaining } from '../../state/helpers';
import type { PlayerId } from '../../types';
import { playerName } from '../colors';
import { FONTS } from '../fonts';
import { PlayerSwatch } from '../PlayerSwatch';
import { usePalette } from '../theme';
import { CALL_MS } from './useOuts';

/** A card over the board: "Red is out, 19 squares left". */
export const OutCall: React.FC<{
  outs: PlayerId[];
  you: PlayerId | null;
  still: boolean;
}> = ({ outs, you, still }) => {
  const { state } = useGame();
  const pal = usePalette();
  const t = useRef(new Animated.Value(still ? 0.5 : 0)).current;
  useEffect(() => {
    if (still) return;
    Animated.timing(t, {
      toValue: 1,
      duration: CALL_MS - 60,
      useNativeDriver: Platform.OS !== 'web',
    }).start();
  }, [t, still]);
  const left = scoreForRemaining(state.players[outs[0]].remaining);

  return (
    <View style={styles.over}>
      <Animated.View
        accessibilityLiveRegion="polite"
        style={[
          styles.card,
          {
            backgroundColor: pal.text,
            borderBottomColor: pal.cardEdge,
            opacity: t.interpolate({
              inputRange: [0, 0.12, 0.85, 1],
              outputRange: [0, 1, 1, 0],
            }),
            transform: [
              {
                scale: t.interpolate({
                  inputRange: [0, 0.12, 1],
                  outputRange: [1.35, 1, 1],
                }),
              },
            ],
          },
        ]}
      >
        {outs.map((id) => (
          <View key={id} style={styles.who}>
            <PlayerSwatch player={id} size={20} />
            <Text style={[styles.name, { color: pal.boardBg }]}>
              {id === you
                ? 'You’re out'
                : `${playerName(state.players[id])} is out`}
            </Text>
          </View>
        ))}
        {outs.length === 1 && (
          <Text style={[styles.left, { color: pal.boardBg }]}>
            {left} {left === 1 ? 'square' : 'squares'} left
          </Text>
        )}
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    alignItems: 'center',
    borderBottomWidth: 6,
    borderRadius: 9,
    boxShadow: '0 16px 30px rgba(0,0,0,0.6)',
    paddingHorizontal: 22,
    paddingVertical: 12,
  },
  left: { fontSize: 15, lineHeight: 21 },
  name: { fontFamily: FONTS.display, fontSize: 20, lineHeight: 25 },
  over: {
    alignItems: 'center',
    bottom: 0,
    justifyContent: 'center',
    left: 0,
    pointerEvents: 'none',
    position: 'absolute',
    right: 0,
    top: 0,
  },
  who: { alignItems: 'center', flexDirection: 'row', gap: 8 },
});
