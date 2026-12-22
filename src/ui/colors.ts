export const PURE_WHITE = '#fff';
export const PURE_BLACK = '#000';
export const CHIP_BG = '#0b0b0f';
export const PIP_COLOR = '#111';
/** The dice-roll die, facing the light and turned away from it (RGB). */
export const DIE_LIT = [255, 255, 255];
export const DIE_SHADED = [142, 148, 176];
export const YELLOW_TEXT = '#bfa500';
export const TRANSPARENT = 'transparent';

/** "blue" → "Blue": how player colours are named in the UI. */
export const colorName = (color: string) =>
  color.charAt(0).toUpperCase() + color.slice(1);
