/**
 * The app's colours. The game is dark-only for now: the light palette was
 * never finished (low-contrast palette tiles and labels, a dark logo tile on a
 * light page), so it was removed rather than shipped half-done.
 */
const DARK = {
  isDark: true,
  statusBarStyle: 'light' as const,
  text: '#f2f2f2',
  boardBg: '#0e0f14', // also in public/index.html and app.json
  cellBg: '#171923',
  grid: '#2a2f3a',
  ghostOk: '#3ddc91',
  ghostBad: '#f05a69',
  accent: '#7b5cff',
  card: '#1d2030',
  btnBg: '#21273a',
  btnText: '#fff',
  btnDisabled: '#2b2f3a',
  btnHover: '#2d2f42',
  btnBorder: '#3b4358', // secondary buttons on the home panel
  accentText: '#b9a4ff',
  homePanel: '#071426', // brand navy, the app icon's background (design/logo)
  felt: '#3a4265', // dice tray: lit middle and shaded rim
  feltEdge: '#1b2032',
  player: [
    { fill: '#3b82f6' },
    { fill: '#f59e0b' },
    { fill: '#ef4444' },
    { fill: '#10b981' },
  ],
  backdrop: '#0000008F',
};

export type Palette = typeof DARK;

export function usePalette(): Palette {
  return DARK;
}
