import { getStrings } from '../../i18n';
import type { GameState } from '../../types';
import { colorName, playerName } from '../colors';

/** One line on the match Resume would open: whose turn, how far along. */
export function matchSummary({ players, current }: GameState): string {
  const cur = players[current];
  if (!cur) return '';
  const t = getStrings().summary;
  const human = players.filter((p) => !p.isBot);
  if (human.length > 1) return t.shared(players.length, playerName(cur));
  const left = human[0]?.remaining.length ?? 0;
  return (cur.isBot ? t.theirs : t.yours)(colorName(cur.color), left);
}
