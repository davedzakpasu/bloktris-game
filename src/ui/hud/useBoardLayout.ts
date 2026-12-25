import { useCallback, useState } from 'react';
import {
  LayoutChangeEvent,
  PixelRatio,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BOARD_SIZE } from '../../constants';
import { RIM_DEPTH } from '../Board';

export const MIN_CELL = 13;
const MAX_CELL = 48;
/** The board's rim on each side, in cells. */
const RIM_WIDE = 0.7;
const RIM_NARROW = 0.35;
// Without the phone's own bars. Below these the match stops shrinking and the page scrolls instead.
const MIN_H_WIDE = 340;
const MIN_H_NARROW = 560;
/** On a phone the result takes more room than the controls. */
const MIN_H_RESULT = 645;
// Below these everything around the board closes up.
const LOW_WIDE = 480;
const LOW_NARROW = 620;
/** Between the board and the column beside it. */
export const COLUMN_GAP = 36;

type Size = { width: number; height: number };

/**
 * Picks the layout (wide: the board with everything else in a column beside
 * it; otherwise all in one column) and sizes the board to the space it has.
 *
 * The match gets a fixed height (`hudHeight`, the window), so its flexible
 * board area can only take what the other rows leave; it reports that through
 * `onBoardAreaLayout`, and the cell is the largest that fits both ways.
 * Without a fixed height the match (inside a ScrollView) would grow with the
 * board, and each measurement would make the board bigger still. Until the
 * first measurement arrives, the window size is used as a guess.
 */
export function useBoardLayout() {
  const { width: vw, height: vh } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const isWide = vw >= 760 && vw > vh;
  const bars = insets.top + insets.bottom;
  const room = vh - bars;
  const low = room < (isWide ? LOW_WIDE : LOW_NARROW);
  const [area, setArea] = useState<Size | null>(null);

  const onBoardAreaLayout = useCallback((e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setArea((prev) =>
      prev && prev.width === width && prev.height === height
        ? prev
        : { width, height },
    );
  }, []);

  const sideWidth = vw >= 960 ? 408 : 340;
  // The board is about as wide as it is high: keep the column next to it.
  const boardMax = MAX_CELL * (BOARD_SIZE + RIM_WIDE * 2);
  const content = Math.min(vh, boardMax) + COLUMN_GAP + sideWidth;

  const rimCells = isWide ? RIM_WIDE : RIM_NARROW;
  const fit = area ?? { width: vw * 0.6, height: vh * 0.6 };
  // Round down to whole device pixels, not whole points: on a phone's dense
  // screen that keeps lines crisp without giving away up to a point per cell.
  const density = PixelRatio.get();
  const largest =
    Math.min(fit.width, fit.height - RIM_DEPTH) / (BOARD_SIZE + rimCells * 2);
  const cell = Math.max(
    MIN_CELL,
    Math.min(MAX_CELL, Math.floor(largest * density) / density),
  );

  return {
    isWide,
    /** Little height: the phone tray keeps to one row. */
    short: room < 700,
    /** Even less: less air, and phone-sized parts beside the board. */
    low,
    /** Little width for the title and the players' plates. */
    tight: isWide ? sideWidth < 400 : vw < 350,
    width: vw,
    cell,
    rim: Math.round(cell * rimCells),
    padding: {
      paddingTop: insets.top + (isWide ? (low ? 6 : 14) : 4),
      paddingBottom: insets.bottom + (isWide ? (low ? 10 : 22) : low ? 4 : 10),
      paddingHorizontal: isWide ? Math.max(24, (vw - content) / 2) : 10,
    },
    sideWidth,
    hudHeight: Math.max((isWide ? MIN_H_WIDE : MIN_H_NARROW) + bars, vh),
    resultHeight: Math.max((isWide ? MIN_H_WIDE : MIN_H_RESULT) + bars, vh),
    onBoardAreaLayout,
  };
}
