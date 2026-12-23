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
  // Behind white text: `accent` itself is just short of AA contrast there.
  accentFill: '#6a4af0',
  accentFillSide: '#3f2a9c', // the edge of a thick violet button
  accentFillLit: '#a08bff',
  card: '#1d2030',
  btnBg: '#21273a',
  btnText: '#fff',
  btnDisabled: '#2b2f3a',
  btnHover: '#2d2f42',
  btnBorder: '#3b4358',
  tile: '#2b3350', // thick secondary buttons on the home screen
  tileSide: '#171c2e',
  tileLit: '#46507a',
  accentText: '#b9a4ff',
  feltEdge: '#1b2032', // the table, away from the light
  tableLit: '#2d3452', // the home screen's table, under the light
  boardRim: '#2a2f3f', // the home screen's board, seen from an angle
  boardLine: '#10121a',
  boardCell: '#1b1e2b',
  boardRimLit: '#5a6382', // the match board's rim, seen from above
  boardRimFace: '#262b3b',
  boardRimSide: '#11141d',
  boardGap: '#0d0f16', // between the sunken cells
  plate: '#151926', // player plates and score rows on the table
  groove: '#0c0e15', // the empty part of a progress bar
  tray: '#10131d',
  tileOff: '#1d2233', // a thick button that can't be pressed
  tileOffText: '#8d94a8',
  crown: '#ffc94d',
  cardEdge: '#a9adbb', // under a white card on the board
  dangerFill: '#c93545', // behind white text
  flame: '#f0442e', // Hard bots
  flameLit: '#ff8a2b',
  flameCore: '#ffd75e',
  quiet: '#b9bfd0', // small links on the table
  player: [
    // side: the shaded edge of a thick tile; ring: marks where it can go
    { fill: '#3b82f6', side: '#234f97', ring: '#7fb0ff' },
    { fill: '#f59e0b', side: '#96600a', ring: '#ffc861' },
    { fill: '#ef4444', side: '#912a2a', ring: '#ff9a9a' },
    { fill: '#10b981', side: '#0a7050', ring: '#5fe0b4' },
  ],
  backdrop: '#0000008F',
};

export type Palette = typeof DARK;

export function usePalette(): Palette {
  return DARK;
}
