import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { recordScore } from '../../bestScore';
import { useGame } from '../../GameProvider';
import { useStrings } from '../../i18n';
import { useShare } from '../../share';
import type { PlayerId } from '../../types';
import { FONTS } from '../fonts';
import { CrownIcon, ShareIcon } from '../icons/icons';
import { LevelPicker } from '../LevelPicker';
import { PlayerSwatch } from '../PlayerSwatch';
import { Said } from '../Said';
import { usePalette } from '../theme';
import { TileButton } from '../TileButton';
import { CrownDrop, PopIn } from './winning';
import { shownName } from '../colors';
import { describeBest, describeResult, resultMessage, signed } from './results';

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
 * bots it also tells the player's best score and offers another level. Online,
 * the room's host starts the next match, and the others wait. The
 * crown marks who won, the outline which row is the player's.
 */
export const MatchEnd: React.FC<{
  you: PlayerId | null;
  wide: boolean;
  animate: boolean;
  /** Something to celebrate: the title pops up and the crown drops. */
  party: boolean;
  onRematch: () => void;
  onHome?: () => void;
}> = ({ you, wide, animate, party, onRematch, onHome }) => {
  const { state, online } = useGame();
  const pal = usePalette();
  const words = useStrings();
  const t = words.result;
  const { ranked, title, line } = useMemo(
    () => describeResult(state, you),
    [state, you, words],
  );
  const counted = useCount(animate);
  const { said, share } = useShare();

  /** The best score before this match, once it is known. */
  const [before, setBefore] = useState<number | null>();
  const level = state.meta?.botLevel ?? 'normal';
  useEffect(() => {
    if (you === null || online) return; // a record is against 3 bots
    let gone = false;
    void recordScore(level, state.players[you].score).then((old) => {
      if (!gone) setBefore(old);
    });
    return () => {
      gone = true;
    };
  }, []);

  const best =
    you === null ? '' : describeBest(level, state.players[you].score, before);

  const hosting = !online || online.host === 'you';
  const waiting = !online
    ? ''
    : !online.connected
      ? words.lostConnection
      : !online.enough
        ? t.everyoneLeft
        : hosting
          ? online.newHost
            ? t.newHost
            : ''
          : t.hostCan(shownName(online.host ?? ''));

  return (
    <View style={[styles.end, wide && styles.endWide]}>
      <View>
        <PopIn run={party}>
          <Text
            accessibilityRole="header"
            accessibilityLiveRegion="polite"
            style={[
              styles.title,
              wide && styles.titleWide,
              { color: pal.text },
            ]}
          >
            {title}
          </Text>
        </PopIn>
        <Text style={[styles.line, { color: pal.quiet }]}>
          {[line, best, waiting].filter(Boolean).join(' ')}
        </Text>
      </View>
      <View style={[styles.rows, !wide && styles.rowsTwo]}>
        {ranked.map((r) => (
          <View
            key={r.id}
            accessible
            accessibilityLabel={t.spoken(
              r.id === you ? words.you : r.label,
              r.winner,
              signed(r.score),
              r.detail,
            )}
            style={[
              styles.row,
              wide ? styles.rowWide : styles.rowHalf,
              r.id === you
                ? {
                    backgroundColor: pal.tile,
                    borderColor: pal.player[r.id].fill,
                  }
                : { backgroundColor: pal.plate, borderColor: pal.plate },
            ]}
          >
            <PlayerSwatch player={r.id} size={wide ? 22 : 18} />
            <View style={styles.words}>
              <View style={styles.nameLine}>
                <Text
                  numberOfLines={1}
                  style={[styles.name, { color: pal.text }]}
                >
                  {r.id === you ? words.you : r.name}
                </Text>
                {r.winner && wide && (
                  <CrownDrop run={party}>
                    <CrownIcon size={18} color={pal.crown} />
                  </CrownDrop>
                )}
              </View>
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
              {signed(Math.round(r.score * counted))}
            </Text>
            {r.winner && !wide && (
              <View aria-hidden style={styles.crown}>
                <CrownDrop run={party}>
                  <CrownIcon size={18} color={pal.crown} />
                </CrownDrop>
              </View>
            )}
          </View>
        ))}
      </View>
      {you !== null &&
        hosting &&
        (!online || (online.enough && online.bots)) && <LevelPicker />}
      <View style={styles.buttons}>
        {hosting && (
          <TileButton
            primary
            label={t.rematch}
            grow={1.4}
            disabled={!!online && !(online.enough && online.connected)}
            onPress={onRematch}
          />
        )}
        <View>
          <TileButton
            square
            label={t.share}
            icon={(color) => <ShareIcon size={22} color={color} />}
            onPress={() => void share(resultMessage(state, you, !!online))}
          />
          <Said words={said} />
        </View>
        {onHome && (
          <TileButton
            label={!online ? t.home : hosting ? t.room : words.backToRoom}
            onPress={onHome}
          />
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  buttons: { flexDirection: 'row', gap: 10, zIndex: 1 },
  // Phones: on the row's corner, as on the plates.
  crown: { position: 'absolute', right: 6, top: -12 },
  detail: { fontSize: 13, lineHeight: 17 },
  end: { gap: 10 },
  endWide: { flex: 1, gap: 16, justifyContent: 'center' },
  line: { fontSize: 15, lineHeight: 21, marginTop: 2 },
  name: {
    flexShrink: 1,
    fontFamily: FONTS.heading,
    fontSize: 15,
    lineHeight: 20,
  },
  nameLine: { alignItems: 'center', flexDirection: 'row', gap: 6 },
  row: {
    alignItems: 'center',
    borderRadius: 8,
    borderWidth: 2,
    flexDirection: 'row',
    gap: 9,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  // "Vermelho" just fits beside a score on a 360 px phone.
  rowHalf: { flexBasis: '45%', flexGrow: 1, gap: 7, paddingHorizontal: 7 },
  rowWide: { paddingHorizontal: 10 },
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
