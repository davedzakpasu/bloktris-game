import React from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { ALL_PIECE_IDS } from '../../pieces';
import { scoreForRemaining } from '../../state/helpers';
import type { GameState, PlayerId } from '../../types';
import { playerLabel, playerName } from '../colors';
import { FONTS } from '../fonts';
import { BotIcon, CrownIcon } from '../icons/icons';
import { PlayerSwatch } from '../PlayerSwatch';
import { usePalette } from '../theme';
import { plateArrives } from './deal';

const ALL_SQUARES = scoreForRemaining([...ALL_PIECE_IDS]);
/** Before this many moves everyone is about level: no crown yet. */
const CROWN_FROM = 8;

/**
 * One plate per player: squares still in hand (what the score counts), how
 * much is on the board, who leads and who is out. Lit when it is their turn.
 */
export const PlayerPlates: React.FC<{
  /** The match as it looks on the board: a piece in the air isn't in yet. */
  state: GameState;
  /** The player at this device; null on a shared one. */
  you: PlayerId | null;
  /** People online whose connection is lost. */
  away?: PlayerId[];
  /** Who is playing, or null when nobody is. */
  turn: PlayerId | null;
  wide: boolean;
  tight?: boolean;
  hidden?: boolean;
  deal: Animated.Value;
}> = ({
  state,
  you,
  away = [],
  turn: playing,
  wide,
  tight = false,
  hidden = false,
  deal,
}) => {
  const pal = usePalette();
  const best = Math.max(...state.players.map((p) => p.score));
  const leaders = state.players.filter((p) => p.score === best);
  const crowned = state.history.length >= CROWN_FROM && leaders.length < 3;

  return (
    <View
      aria-hidden={hidden}
      importantForAccessibility={hidden ? 'no-hide-descendants' : 'auto'}
      style={[
        styles.plates,
        wide && styles.platesWide,
        hidden && styles.hidden,
      ]}
    >
      {state.players.map((p) => {
        const left = scoreForRemaining(p.remaining);
        const turn = p.id === playing;
        const leads = crowned && p.score === best;
        const gone = away.includes(p.id) && !p.isBot;
        const who = p.isBot
          ? ', bot'
          : p.id === you
            ? ', you'
            : gone
              ? ', away'
              : '';
        // For a moment only: then they are back, or a bot plays.
        const count = gone ? (
          <Text numberOfLines={1} style={[styles.count, { color: pal.text }]}>
            Away
          </Text>
        ) : (
          <Text numberOfLines={1} style={[styles.count, { color: pal.quiet }]}>
            <Text
              style={[
                styles.left,
                tight && styles.leftTight,
                { color: pal.text },
              ]}
            >
              {left}
            </Text>
            {p.active ? ' left' : ' out'}
          </Text>
        );
        return (
          <Animated.View
            key={p.id}
            accessible
            accessibilityLabel={
              `${playerLabel(p)}${who}: ${p.active ? '' : 'out, '}` +
              `${left} ${left === 1 ? 'square' : 'squares'} left` +
              `${leads ? ', leading' : ''}${turn ? ', playing now' : ''}`
            }
            style={[
              styles.plate,
              wide && styles.plateWide,
              tight && styles.plateTight,
              {
                backgroundColor: turn ? pal.tile : pal.plate,
                borderColor: turn ? pal.player[p.id].fill : pal.plate,
              },
              plateArrives(deal, p.id, wide),
            ]}
          >
            <View style={[styles.line, tight && styles.lineTight]}>
              {wide && <PlayerSwatch player={p.id} size={17} />}
              <Text
                numberOfLines={1}
                style={[
                  styles.name,
                  wide && styles.nameWide,
                  tight && styles.nameTight,
                  { color: p.active && !gone ? pal.text : pal.quiet },
                ]}
              >
                {p.id === you ? 'You' : playerName(p)}
              </Text>
              {p.isBot && (
                <View aria-hidden>
                  <BotIcon size={wide ? 17 : 14} color={pal.quiet} />
                </View>
              )}
              {leads && (
                <View aria-hidden style={!wide && styles.crown}>
                  <CrownIcon size={wide ? 17 : 14} color={pal.crown} />
                </View>
              )}
              {wide && <View style={styles.push}>{count}</View>}
            </View>
            {/* Phones: beside the count, as the name needs the room. */}
            {!wide && (
              <View style={[styles.line, tight && styles.lineTight]}>
                <PlayerSwatch player={p.id} size={tight ? 12 : 14} />
                {count}
              </View>
            )}
            <View style={[styles.bar, { backgroundColor: pal.groove }]}>
              <View
                style={[
                  styles.fill,
                  !p.active && styles.fillOut,
                  {
                    backgroundColor: pal.player[p.id].fill,
                    width: `${(100 * (ALL_SQUARES - left)) / ALL_SQUARES}%`,
                  },
                ]}
              />
            </View>
          </Animated.View>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  bar: { borderRadius: 2, height: 4, marginTop: 4, overflow: 'hidden' },
  count: { fontSize: 13, lineHeight: 21 },
  // Phones: on the plate's corner, as the name needs the room.
  crown: { position: 'absolute', right: 0, top: -12 },
  fill: { height: '100%' },
  fillOut: { opacity: 0.45 },
  hidden: { opacity: 0 },
  left: { fontFamily: FONTS.display, fontSize: 17 },
  leftTight: { fontSize: 15 },
  line: { alignItems: 'center', flexDirection: 'row', gap: 5 },
  lineTight: { gap: 3 },
  name: { flexShrink: 1, fontFamily: FONTS.heading, fontSize: 13 },
  nameTight: { fontSize: 11.5 },
  nameWide: { fontSize: 15 },
  plate: {
    borderRadius: 8,
    borderWidth: 2,
    flexBasis: 0,
    flexGrow: 1,
    paddingBottom: 6,
    paddingHorizontal: 6,
    paddingTop: 4,
  },
  plateTight: { paddingHorizontal: 3 },
  plateWide: {
    flexBasis: '45%',
    paddingBottom: 9,
    paddingHorizontal: 11,
    paddingTop: 7,
  },
  plates: { flexDirection: 'row', gap: 6 },
  platesWide: { flexWrap: 'wrap', gap: 8 },
  push: { marginLeft: 'auto' },
});
