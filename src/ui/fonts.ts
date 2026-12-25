// One by one: the package's index would bring all 18 styles into the build.
import { Montserrat_700Bold } from '@expo-google-fonts/montserrat/700Bold';
import { Montserrat_800ExtraBold } from '@expo-google-fonts/montserrat/800ExtraBold';
import { useFonts } from 'expo-font';

/**
 * Display font for the wordmark, titles and buttons: Montserrat, the
 * geometric sans the logo's wordmark is drawn in. Body text stays on the
 * system font. A custom font carries its own weight, so styles that use
 * these set `fontFamily` instead of `fontWeight` (Android ignores weights
 * on custom fonts).
 */
export const FONTS = {
  /** Wordmark and big titles. */
  display: 'Montserrat_800ExtraBold',
  /** Section titles, turn line, names and buttons. */
  heading: 'Montserrat_700Bold',
} as const;

/**
 * Loads the display fonts. True once they are ready, or if loading failed:
 * text then falls back to the system font rather than blocking the app.
 */
export function useAppFonts(): boolean {
  const [loaded, error] = useFonts({
    [FONTS.display]: Montserrat_800ExtraBold,
    [FONTS.heading]: Montserrat_700Bold,
  });
  return loaded || !!error;
}
