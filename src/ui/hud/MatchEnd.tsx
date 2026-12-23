import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { recordScore } from '../../bestScore';
import { useGame } from '../../GameProvider';
import type { PlayerId } from '../../types';
import { FONTS } from '../fonts';
import { LevelPicker } from '../LevelPicker';
import { PlayerSwatch } from '../PlayerSwatch';
import { usePalette } from '../theme';
import { TileButton } from '../TileButton';
import { describeBest, describeResult, signed } from './results';

const COUNT_MS = 1100;

/** 0..1 over the time the scores take to count up. */
function useCount(run: boolean) {
  const [t, setT] = useState(run ? 0 : 1);
  useEffect(() => {
    if (!run) return;
    const start = Date.now();
    const timer = setInterval(() => {
      const k = Math.min(1, (Date.now() - start) / COUNT_MS);
      setT(1 - (1 - k) ** 3);
      if (k === 1) clearInterval(timer);
    }, 33);
    return () => clearInterval(timer);
  }, []);
  return t;
}

/**
 * The end of a match, where the pieces were: the board stays in view. Against
 * bots it also tells the player's best score and offers another level.
 */
export const MatchEnd: React.FC<{
  you: PlayerId | null;
  wide: boolean;
  animate: boolean;
  onRematch: () => void;
  onHome?: () => void;
}> = ({ you, wide, animate, onRematch, onHome }) => {
  const { state } = useGame();
  const pal = usePalette();
  const { ranked, title, line } = useMemo(
    () => describeResult(state, you),
    [state, you],
  );
  const t = useCount(animate);

  const [best, setBest] = useState('');
  useEffect(() => {
    if (you === null) return;
    let gone = false;
    const level = state.meta?.botLevel ?? 'normal';
    const { score } = state.players[you];
    void recordScore(level, score).then((before) => {
      if (!gone) setBest(describeBest(level, score, before));
    });
    return () => {
      gone = true;
    };
  }, []);

  return (
    <View style={[styles.end, wide && styles.endWide]}>
      <View>
        <Text
          accessibilityRole="header"
          accessibilityLiveRegion="polite"
          style={[styles.title, wide && styles.titleWide, { color: pal.text }]}
        >
          {title}
        </Text>
        <Text style={[styles.line, { color: pal.quiet }]}>
          {[line, best].filter(Boolean).join(' ')}
        </Text>
      </View>
      <View style={[styles.rows, !wide && styles.rowsTwo]}>
        {ranked.map((r) => (
          <View
            key={r.id}
            accessible
            accessibilityLabel={`${r.id === you ? 'You' : r.color}: ${signed(r.score)}, ${r.detail}`}
            style={[
              styles.row,
              wide ? styles.rowWide : styles.rowHalf,
              { backgroundColor: r.id === you ? pal.tile : pal.plate },
            ]}
          >
            <PlayerSwatch player={r.id} size={wide ? 22 : 18} />
            <View style={styles.words}>
              <Text style={[styles.name, { color: pal.text }]}>
                {r.id === you ? 'You' : r.color}
              </Text>
              <Text
                numberOfLines={1}
                style={[styles.detail, { color: pal.quiet }]}
              >
                {wide ? r.detail : r.short}
              </Text>
            </View>
            <Text
              style={[
                styles.score,
                wide && styles.scoreWide,
                { color: pal.text },
              ]}
            >
              {signed(Math.round(r.score * t))}
            </Text>
          </View>
        ))}
      </View>
      {you !== null && <LevelPicker />}
      <View style={styles.buttons}>
        <TileButton primary label="Rematch" grow={1.4} onPress={onRematch} />
        {onHome && <TileButton label="Home" onPress={onHome} />}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  buttons: { flexDirection: 'row', gap: 10 },
  detail: { fontSize: 13, lineHeight: 17 },
  end: { gap: 10 },
  endWide: { flex: 1, gap: 16, justifyContent: 'center' },
  line: { fontSize: 15, lineHeight: 21, marginTop: 2 },
  name: { fontFamily: FONTS.heading, fontSize: 15, lineHeight: 20 },
  row: {
    alignItems: 'center',
    borderRadius: 8,
    flexDirection: 'row',
    gap: 9,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  rowHalf: { flexBasis: '45%', flexGrow: 1 },
  rowWide: { paddingHorizontal: 12 },
  rows: { gap: 6 },
  rowsTwo: { flexDirection: 'row', flexWrap: 'wrap' },
  score: {
    fontFamily: FONTS.display,
    fontSize: 20,
    fontVariant: ['tabular-nums'],
  },
  scoreWide: { fontSize: 24 },
  title: { fontFamily: FONTS.display, fontSize: 26, lineHeight: 31 },
  titleWide: { fontSize: 40, lineHeight: 46 },
  words: { flex: 1 },
});
