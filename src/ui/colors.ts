import type { PlayerState } from '../types';

export const PURE_WHITE = '#fff';
export const PURE_BLACK = '#000';
export const PIP_COLOR = '#111';
/** The dice-roll die, facing the light and turned away from it (RGB). */
export const DIE_LIT = [255, 255, 255];
export const DIE_SHADED = [142, 148, 176];
export const TRANSPARENT = 'transparent';

/** "blue" → "Blue": how player colours are named in the UI. */
export const colorName = (color: string) =>
  color.charAt(0).toUpperCase() + color.slice(1);

type Named = Pick<PlayerState, 'color' | 'name'>;

/** What a player is called in a match: by name on a shared device, else by
 *  colour. */
export const playerName = (p: Named) => p.name ?? colorName(p.color);

/** For screen readers, which don't get the tile beside the name. */
export const playerLabel = (p: Named) =>
  p.name ? `${p.name}, ${colorName(p.color)}` : colorName(p.color);
