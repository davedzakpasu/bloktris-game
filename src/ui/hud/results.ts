import { APP_NAME } from '../../appInfo';
import { scoreBreakdown } from '../../state/helpers';
import type { BotLevel, GameState, PlayerId } from '../../types';
import { playerLabel, playerName } from '../colors';
import { LEVEL_NAME } from '../LevelPicker';

/** A score as it is shown: "+15", "0", "−14". */
export const signed = (n: number) =>
  n > 0 ? `+${n}` : n < 0 ? `\u2212${-n}` : '0';

const NTH = ['', '1st', '2nd', '3rd', '4th'];
const points = (n: number) => `${n} ${n === 1 ? 'point' : 'points'}`;

/** Final places, best first (seat order between equals), and what to say. */
export function describeResult(
  { players, history }: GameState,
  you: PlayerId | null,
) {
  const ranked = players
    .map((p) => {
      const b = scoreBreakdown(p, history);
      return {
        id: p.id,
        score: b.total,
        name: playerName(p),
        label: playerLabel(p),
        short: b.allPlaced ? 'All placed' : `${b.squaresLeft} left`,
        detail: b.allPlaced
          ? b.monominoLast
            ? 'All placed, single square last'
            : 'All pieces placed'
          : `${b.squaresLeft} ${b.squaresLeft === 1 ? 'square' : 'squares'} left`,
      };
    })
    .sort((a, z) => z.score - a.score || a.id - z.id)
    .map((r, _, all) => ({ ...r, winner: r.score === all[0].score }));
  const best = ranked[0].score;
  const first = ranked.filter((r) => r.winner);
  const names = first.map((r) => r.name);
  const me = ranked.find((r) => r.id === you);
  const next = ranked.find((r) => r.score < best);
  const clear = next && `${points(best - next.score)} clear of the rest.`;

  if (me && me.score < best) {
    const level = ranked.filter((r) => r.score === me.score).length > 1;
    const place = 1 + ranked.filter((r) => r.score > me.score).length;
    return {
      ranked,
      won: false,
      title: `You ${level ? 'tied for' : 'came'} ${NTH[place]}`,
      line: `${points(best - me.score)} behind ${names.join(' and ')}.`,
    };
  }
  const tie = first.length > 1;
  return {
    ranked,
    won: true,
    title: me
      ? tie
        ? 'You tied for first'
        : 'You win!'
      : tie
        ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]} tie`
        : `${names[0]} wins`,
    line: tie ? 'Nothing between you.' : (clear ?? ''),
  };
}

const iDid = (title: string) =>
  title === 'You win!' ? 'I won' : title.replace(/^You/, 'I');

/** The result as a message to send: "I won ..." against bots, else by name. */
export function resultMessage(
  state: GameState,
  you: PlayerId | null,
  online = false,
) {
  const { ranked, title } = describeResult(state, you);
  const me = ranked.find((r) => r.id === you);
  if (!me || online) {
    const scores = ranked.map((r) => `${r.name} ${signed(r.score)}`).join(', ');
    const says = me ? iDid(title) : title;
    return `${says} at ${APP_NAME}${online ? ' online' : ''}! ${scores}.`;
  }
  const bots = `3 ${LEVEL_NAME[state.meta?.botLevel ?? 'normal']} bots`;
  return `${iDid(title)} at ${APP_NAME} against ${bots}, with a score of ${signed(me.score)}. Can you do better?`;
}

/** How the score compares with the best one before it. */
export function describeBest(
  level: BotLevel,
  score: number,
  before: number | null | undefined,
) {
  if (before === undefined || before === null) return '';
  const bots = `against ${LEVEL_NAME[level]} bots`;
  return score > before
    ? `Your new best ${bots}, up from ${signed(before)}.`
    : `Your best ${bots} is ${signed(before)}.`;
}
