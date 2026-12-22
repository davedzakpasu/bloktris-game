import type { GameState } from '../../types';
import { colorName } from '../colors';

/** One line on the match Resume would open: who is playing, whose turn. */
export function matchSummary({ players, current }: GameState): string {
  const cur = players[current];
  if (!cur) return '';
  const color = colorName(cur.color);
  const bots = players.filter((p) => p.isBot).length;
  if (bots === 0) return `${players.length} players · ${color}’s turn`;
  const turn = cur.isBot ? `${color}’s turn (bot)` : `Your turn (${color})`;
  return `Vs ${bots} bots · ${turn}`;
}
