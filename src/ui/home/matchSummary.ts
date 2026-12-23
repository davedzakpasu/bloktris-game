import type { GameState } from '../../types';
import { colorName, playerName } from '../colors';

/** One line on the match Resume would open: whose turn, how far along. */
export function matchSummary({ players, current }: GameState): string {
  const cur = players[current];
  if (!cur) return '';
  const color = colorName(cur.color);
  const human = players.filter((p) => !p.isBot);
  if (human.length > 1)
    return `${players.length} players, ${playerName(cur)}’s turn`;
  const left = human[0]?.remaining.length ?? 0;
  // Kept together (no-break spaces) where the line wraps on phones.
  const pieces = `${left}\u00a0${left === 1 ? 'piece' : 'pieces'}\u00a0left`;
  return cur.isBot
    ? `${color}’s turn, you have ${pieces}`
    : `Your turn (${color}), ${pieces}`;
}
