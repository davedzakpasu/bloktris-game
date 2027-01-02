import { getStrings } from '../../i18n';
import { scoreBreakdown } from '../../state/helpers';
import type { BotLevel, GameState, PlayerId } from '../../types';
import { playerLabel, playerName } from '../colors';

/** A score as it is shown: "+15", "0", "−14". */
export const signed = (n: number) =>
  n > 0 ? `+${n}` : n < 0 ? `\u2212${-n}` : '0';

/** Final places, best first (seat order between equals), and what to say:
 *  `title` to the player, `mine` the same in their own words. */
export function describeResult(
  { players, history }: GameState,
  you: PlayerId | null,
) {
  const t = getStrings().result;
  const ranked = players
    .map((p) => {
      const b = scoreBreakdown(p, history);
      return {
        id: p.id,
        score: b.total,
        name: playerName(p),
        label: playerLabel(p),
        short: b.allPlaced ? t.allPlacedShort : t.leftShort(b.squaresLeft),
        detail: b.allPlaced
          ? b.monominoLast
            ? t.singleLast
            : t.allPlaced
          : t.left(b.squaresLeft),
      };
    })
    .sort((a, z) => z.score - a.score || a.id - z.id)
    .map((r, _, all) => ({ ...r, winner: r.score === all[0].score }));
  const best = ranked[0].score;
  const first = ranked.filter((r) => r.winner);
  const names = first.map((r) => r.name);
  const me = ranked.find((r) => r.id === you);
  const next = ranked.find((r) => r.score < best);
  const clear = next && t.clear(best - next.score);

  if (me && me.score < best) {
    const level = ranked.filter((r) => r.score === me.score).length > 1;
    const place = 1 + ranked.filter((r) => r.score > me.score).length;
    const did = (level ? t.tiedFor : t.came)(place);
    return {
      ranked,
      won: false,
      title: did.you,
      mine: did.i,
      line: t.behind(best - me.score, names),
    };
  }
  const tie = first.length > 1;
  const did = tie ? t.tiedFirst : t.won;
  const theirs = tie ? t.tie(names) : t.wins(names[0]);
  return {
    ranked,
    won: true,
    title: me ? did.you : theirs,
    mine: me ? did.i : theirs,
    line: tie ? t.level : (clear ?? ''),
  };
}

/** The result as a message to send: "I won ..." against bots, else by name. */
export function resultMessage(
  state: GameState,
  you: PlayerId | null,
  online = false,
) {
  const t = getStrings().result;
  const { ranked, mine } = describeResult(state, you);
  const me = ranked.find((r) => r.id === you);
  if (!me || online) {
    const scores = ranked.map((r) => `${r.name} ${signed(r.score)}`).join(', ');
    return t.shareScores(mine, online, scores);
  }
  const level = state.meta?.botLevel ?? 'normal';
  return t.shareBots(mine, level, signed(me.score));
}

/** How the score compares with the best one before it. */
export function describeBest(
  level: BotLevel,
  score: number,
  before: number | null | undefined,
) {
  if (before === undefined || before === null) return '';
  const t = getStrings().result;
  return (score > before ? t.newBest : t.best)(level, signed(before));
}
