import { useCallback, useState } from 'react';
import { LayoutChangeEvent, Platform, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BOARD_SIZE } from '../../constants';

export const MIN_CELL = 16;
const MAX_CELL = 34;

// The top bar floats above the content; the HUD pads its top by this much.
export const TOPBAR_H = 56;
// App.tsx's game container padding (top + bottom) around the HUD.
const OUTER_PAD = 32;
// Below this the HUD stops shrinking and the page scrolls instead.
const MIN_HUD_H = 560;

type Size = { width: number; height: number };

/**
 * Picks the layout (wide = web ≥ 1024px: board with a palette rail beside it;
 * otherwise board with a palette sheet) and sizes the board to the space it
 * actually has.
 *
 * The HUD is given a fixed height (`hudHeight`, the window minus safe areas
 * and padding), so its flexible board area can only take the space left by
 * the other rows; it reports that size through `onBoardAreaLayout`, and the
 * cell size is the largest that fits it in both directions. Without a fixed
 * height the HUD (inside a ScrollView) would grow with the board, and each
 * measurement would make the board bigger still.
 * Until the first measurement arrives, the window size is used as a guess.
 */
export function useBoardLayout() {
  const { width: vw, height: vh } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const isWide = Platform.OS === 'web' && vw >= 1024;
  const [area, setArea] = useState<Size | null>(null);

  const onBoardAreaLayout = useCallback((e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setArea((prev) =>
      prev && prev.width === width && prev.height === height
        ? prev
        : { width, height },
    );
  }, []);

  const fit = area ?? { width: vw * 0.6, height: vh * 0.6 };
  const cell = Math.max(
    MIN_CELL,
    Math.min(
      MAX_CELL,
      Math.floor(fit.width / BOARD_SIZE),
      Math.floor(fit.height / BOARD_SIZE),
    ),
  );

  return {
    isWide,
    cell,
    boardPx: cell * BOARD_SIZE,
    paddingTop: insets.top + TOPBAR_H + 8,
    hudHeight: Math.max(MIN_HUD_H, vh - insets.top - insets.bottom - OUTER_PAD),
    onBoardAreaLayout,
  };
}
