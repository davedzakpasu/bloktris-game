import { Platform, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BOARD_SIZE } from '../../constants';
import { RAIL_W_CLOSED, RAIL_W_OPEN } from './PaletteRail';

const MIN_CELL = 16;
const MAX_CELL = 34;
const H_GAP = 16; // gap between board and rail in the wide layout
const H_PAD = 24;

// Chrome above and below the board, used to fit it to the window height.
export const TOPBAR_H = 56;
const TURN_LABEL_H = 28;
const BOTTOM_PAD = 40;

/**
 * Picks the layout (wide = web ≥ 1024px: board with a palette rail beside it;
 * otherwise board with a palette sheet) and the board's cell size, so the
 * board fits both the window's width and its height.
 */
export function useBoardLayout(railOpen: boolean) {
  const { width: vw, height: vh } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const isWide = Platform.OS === 'web' && vw >= 1024;

  const railW = isWide ? (railOpen ? RAIL_W_OPEN : RAIL_W_CLOSED) : 0;
  const availableW = isWide
    ? Math.max(240, vw - H_PAD * 2 - railW - H_GAP)
    : Math.max(240, vw - H_PAD * 2);

  const controlsH = isWide ? 110 : 160; // Rotate/Flip/Place + hint
  const chromeH =
    insets.top +
    TOPBAR_H +
    TURN_LABEL_H +
    controlsH +
    BOTTOM_PAD +
    insets.bottom;
  const availableH = Math.max(240, vh - chromeH);

  const cell = Math.max(
    MIN_CELL,
    Math.min(
      MAX_CELL,
      Math.floor(availableW / BOARD_SIZE),
      Math.floor(availableH / BOARD_SIZE),
    ),
  );

  return {
    isWide,
    cell,
    boardPx: cell * BOARD_SIZE,
    paddingTop: insets.top + TOPBAR_H + 8,
  };
}
