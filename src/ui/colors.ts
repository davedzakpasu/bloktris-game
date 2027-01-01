import { getStrings } from '../i18n';
import { defaultNumber } from '../names';
import type { PlayerColor, PlayerState } from '../types';

export const PURE_WHITE = '#fff';
export const PURE_BLACK = '#000';
export const PIP_COLOR = '#111';
/** The dice-roll die, facing the light and turned away from it (RGB). */
export const DIE_LIT = [255, 255, 255];
export const DIE_SHADED = [142, 148, 176];
export const TRANSPARENT = 'transparent';

/** "blue" → "Blue", or "Bleu": how player colours are named in the UI. */
export const colorName = (color: PlayerColor) => getStrings().color[color];

/** A name as it is shown: "Player 2", when none was given, is translated. */
export const shownName = (name: string) => {
  const n = defaultNumber(name);
  return n === null ? name : getStrings().player(n);
};

type Named = Pick<PlayerState, 'color' | 'name'>;

/** What a player is called in a match: by name on a shared device, else by
 *  colour. */
export const playerName = (p: Named) =>
  p.name ? shownName(p.name) : colorName(p.color);

/** For screen readers, which don't get the tile beside the name. */
export const playerLabel = (p: Named) =>
  p.name ? `${shownName(p.name)}, ${colorName(p.color)}` : colorName(p.color);
