# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Bloktris is an Expo (SDK 58) / React Native 0.88 / React 19.3 game (TypeScript 6, Jest 30; Node 22.13+ or 24.3+): Blokus-style polyomino placement on a 20×20 board for 4 seats (1 human + 3 bots, or 4 humans hot-seat). Runs on Android, iOS and web (react-native-web).

## Commands

```powershell
npm start            # Expo dev server (also: npm run web)
npm run android      # development build on an emulator or phone (expo run:android; npm run ios on a Mac)
npx tsc --noEmit     # type-check (strict, extends expo/tsconfig.base; `types: ["jest"]` since TS 6 no longer loads every @types package)
npm run format       # Prettier: single quotes, semicolons, trailing commas
npm run deploy:web   # static web export to dist/, published to EAS Hosting (needs `npx eas-cli login`; CI also deploys on every merge to master)
```

- **CI** (`.github/workflows/ci.yml`): every PR and push to `master` runs, on Ubuntu with Node 22, `npm ci`, `tsc --noEmit`, `npm run lint`, `npx expo install --check` and `jest --ci`. On `master` (each merge, or a manual run) its `deploy-web` job then publishes the web build to EAS Hosting with the `EXPO_TOKEN` repository secret; master runs queue rather than cancel, so a deploy is never cut off. Keep `package-lock.json` in sync (`npm ci` fails otherwise) and make the same checks pass locally before pushing.
- **Android native build on Windows**: needs JDK 17+ (`JAVA_HOME`, e.g. Android Studio's `jbr`). The default CMake 3.22.1 ships ninja 1.10, which fails on paths over 260 characters (deep folders such as `.claude/worktrees/…`: "Filename longer than 260 characters", "build.ninja still dirty after 100 tries"). Point the build at a newer SDK CMake in `android/local.properties` (`cmake.dir=…\\Sdk\\cmake\\3.31.6`; `android/` is generated, so redo it after `expo prebuild --clean`) and delete the stale `.cxx` folders (`android/app/.cxx`, `node_modules/expo-modules-core/android/.cxx`).
- **Metro** (`metro.config.js`): blocks `.claude/` (Claude Code worktrees, each a full repo copy with its own node_modules). Without watchman, Metro's fallback watcher walks every folder it doesn't block, and crawling those copies overruns its start-up timeout ("Failed to start watch mode").
- **Lint**: `npm run lint` uses POSIX env-prefix syntax (`ESLINT_USE_FLAT_CONFIG=false eslint ...`), which fails in PowerShell/cmd. On Windows run `$env:ESLINT_USE_FLAT_CONFIG='false'; npx eslint . --ext .ts,.tsx`. Config is legacy `.eslintrc.cjs` (TS + react + `react-native/all`).
- **Tests**: Jest with the `jest-expo` preset (`jest.config.js`; keep Jest config there only, not in `package.json`). Component tests use `@testing-library/react-native` v13, whose matchers (`toBeOnTheScreen`, …) register automatically on import. `jest.setupAfterEnv.js` raises Testing Library's `findBy*`/`waitFor` timeout to 5 s, since a cold run (as on CI) can miss the 1 s default. `jest.setup.js` mocks AsyncStorage (official in-memory mock) and `src/sfx` (native audio). Logic tests sit next to the source (`src/**/*.test.ts`), component tests in `tests/`. Tests that render `App` also mock `react-native-safe-area-context` (its `jest/mock` default export). Keep Expo packages on SDK-matched versions (`npx expo install --check`): a too-new `react-native-svg` fails to load under jest. Upgrade an SDK with `npx expo install expo@^N.0.0 --fix`, then `npx expo-doctor@latest`; `jest-expo` and `react-test-renderer` may need bumping by hand (npm can stop on an ERESOLVE for `jest-expo`'s `@react-native/jest-preset` peer: installing that preset once, then uninstalling it, unsticks the lockfile). `expo-asset` is a direct dependency because `expo-audio` and `expo-font` declare it as a peer: without it npm installs the newest, non-matching one.
  ```powershell
  npm test
  npx jest src/rules.test.ts      # one file
  npx jest -t "first move"        # one test by name
  ```
  Components that animate (e.g. the dice `Prompt`) need `jest.useFakeTimers()` + `act(() => jest.runAllTimers())` to finish `Animated` callbacks. `react-test-renderer` must stay pinned to the exact `react` version. Jest runs as iOS, so `useNativeDriver: true` animations never change JS-side styles: assert that `Animated.timing` was called rather than on opacity.

## Architecture

**Entry**: `index.ts` registers `App.tsx`, which wraps everything in `SafeAreaProvider` + `GameProvider`, shows the home screen (`src/ui/home/HomeScreen.tsx`: Resume match when `isResumable`, Play vs 3 bots, 4 players on one device), then renders `src/ui/HUD.tsx` for gameplay. The home screen's backdrop (`HomeBoard`) is a board filling the window with each colour's opening in its corner; `homeLayout.ts` holds the openings (legal Blokus starts, checked by its test) and the grid maths. The menu sits on a panel of whole cells (`menuPanel`, in the brand navy `homePanel`, the app icon's background), and each corner keeps only the pieces that stay a cell clear of it, so small windows show shorter openings; short windows get a denser menu, which scrolls if it still doesn't fit. The pieces land once in turn order, or instantly under reduced motion.

**State** — a single `useReducer` exposed through `useGame()` (`src/GameProvider.tsx`):
- `src/state/reducer.ts` holds all actions: `START`, `HUMAN_ROLL`, `BOT_ROLL`, `PLACE`, `SKIP`, `MARK_ROLL_SHOWN`, `HYDRATE`. `src/state/helpers.ts` builds the board/players and scores.
- `GameState` (`src/types.ts`): `board[y][x]` holds `PlayerId | null`; `players` is indexed by `PlayerId` (0..3 = blue, yellow, red, green; corners TL, TR, BR, BL per `PLAYER_CORNERS` in `rules.ts`). `meta: MatchMeta` carries pre-game/UI state (seed, roll queue, rolls, tie-breaks, `order`, overlay flags).
- **Pre-game dice roll decides turn order**. Rolls are deterministic from `meta.rngSeed` (mulberry32 seeded by strings like `${seed}-H-${id}`, `-B-`, `-TB-` for tie-breaks). Once order is resolved, players are **re-seated** so that `players[i]` is the i-th to move and takes color/corner i — seat ids in `meta.rolls` refer to the *original* seats, `meta.order` maps new position → old seat. Keep this remapping in mind when touching roll or player code.
- The reducer is the rules authority: `PLACE`/`SKIP` are ignored unless it is that player's turn of a live match (`canAct`), and `PLACE` also needs a held piece, a real orientation of it and a legal cell (`isValidPlacement`). After each one it recomputes scores and `active` (has any legal move), then picks winners once via `pickWinners` when `isGameOver`. Scoring is standard Blokus (`scoreBreakdown` in `state/helpers.ts`): −1 per square left, +15 for placing every piece, +5 more if the single square (`P1`) was the player's last piece; highest wins. Recompute scores with `withScores(players, history)`, since the +5 depends on history. `applyMove` (`rules.ts`) only paints; it never decides winners. `SKIP` is a permanent pass and hands the turn to `nextPlayer`.
- **Persistence** (`src/persist.ts`): the provider auto-saves the whole `GameState` as JSON (key `bloktris.match.v1`) via AsyncStorage (native storage on device, `localStorage` on web) and loads it once on mount. `loadMatch` returns `unknown`: the save is untrusted and only becomes state through `HYDRATE`, whose `sanitizeSavedState` clamps everything, recomputes scores and winners (never trusting the saved ones), and rejects saves made mid dice-roll. `HYDRATE` is ignored once a match is in the provider (the async load can resolve after `START`). The home screen shows **Resume** when `isResumable(state)`. Changing the `GameState` shape affects saved matches; bump the key if it's incompatible.

**Game logic (pure, framework-free, unit-testable)**:
- `src/pieces.ts` — the 21 piece definitions (`PIECES`), sizes, and precomputed `ORIENTATIONS`.
- `src/shape.ts` — `Shape` (2D 0/1 matrix) utilities: `rotate90`, `flipH`, `normalize`, `orientationsOf`. The HUD's rotate/flip buttons use these same functions, so its shapes always match a precomputed orientation. Placement is `shape` + top-left `at` coordinate.
- `src/rules.ts` — bounds, overlap, same-color side-contact ban, corner-contact requirement, first-move-covers-corner, `isLegalMove`, `applyMove`, `hasAnyLegalMove`, `isGameOver`.
- `src/bots.ts` — `botMove` brute-forces every remaining piece × orientation × cell and scores by diagonal mobility, outward distance and piece size; returns `null` when the bot must skip.

**UI** (`src/ui/`):
- `HUD.tsx` is the game screen: it owns the held piece (`pending`) and the ghost position, and wires `Board.tsx`, `PiecePalette.tsx` and the controls together. Its logic lives in `src/ui/hud/`:
  - `useBotTurns` plays bots on a timer (`botMove` → `PLACE`/`SKIP`); `useDiceRollFlow` runs the pre-game roll (human prompt → bot showcase → results → `MARK_ROLL_SHOWN`) and returns `preGameOverlayUp` plus the overlay to render; `useExitGuard` (leave confirmation, Android Back, web `beforeunload`); `useKeyboardShortcuts` (web R/F/Enter/Esc); `useBoardLayout` sizes the board to fit the window with no page scroll: the HUD gets a fixed `hudHeight`, its flexible board area reports its size via `onBoardAreaLayout`, and the cell is the largest that fits both ways (clamped to `MIN_CELL`..34).
  - Components: `PieceControls` (with the Cancel link while a piece is held), `ControlButton`, `PaletteRail`, `GameOverModal` ("You win/You lose" when one human plays bots; confetti only if the human won, or in hot-seat), `ConfirmModal` (generic dialog used for Leave and Pass); shared styles in `hudStyles.ts`. `hudUtils.ts` holds pure helpers.
  - The player's **Pass** (the reducer's `SKIP`) always goes through a confirm dialog, since it is permanent.
  - `HelpModal` is "How to play" (rules with small diagrams, scoring from the bonus constants in `state/helpers.ts`, controls). `useFirstRunHelp` opens it once on the first live match per device; closing it stores `bloktris.help.seen.v1` in AsyncStorage.
  - `PlayerStrip` is the status row (one chip per player: You/colour, pieces left, Out, current turn outlined). Against bots the palette always shows the human's pieces (`PiecePalette`'s `playerId`), greyed out on bot turns.
  - Layouts: wide (web ≥ 1024 px) puts the palette in a side `PaletteRail` as a 4-column grid; everything else (phones, native tablets) shows it as a sideways tray under the controls (`PiecePalette layout="row"`).
  - The board: the preview is centred on the pointer (`ghostTopLeft` in `hudUtils.ts`). Mouse (web): it follows the cursor (`onPointerMove`) and a click on it places it. Touch: a tap on the preview places it, a tap elsewhere moves it there, and a drag carries it lifted above the finger (`dragLift`) and never places. An overlay draws each player's last move (from `history`), unplayed starting corners, and dots on `playableAnchors` (`rules.ts`) during the player's turn.
- `Board` and `PiecePalette` are `React.memo`'d and the board's empty grid is memoized: pointer moves only re-render when the ghost changes cell. Keep the props passed to them stable (`useCallback`/`useMemo`). The palette's selection outline comes from the HUD (`selectedId`), not local state.
- **Fonts** (`src/ui/fonts.ts`): Montserrat (the logo wordmark's typeface) for the wordmark, titles, names and buttons via `FONTS.display` / `FONTS.heading`; body text stays on the system font. `App` waits for `useAppFonts()` (or its failure) before the first render. Styles with a custom font set `fontFamily`, not `fontWeight` (Android ignores weights on custom fonts).
- **Accessibility marks**: each player has a shape (`PlayerSymbol`: blue ●, yellow ▲, red ✕, green ◆) drawn on their board cells and status-row swatch, so colours aren't told apart by hue alone. Legal-spot hints are hollow rings so they don't read as blue's ●. Player colours are written "Blue", not "BLUE" (`colorName` in `colors.ts`); the app's name is "Bloktris" (wordmark "BLOKTRIS").
- **Haptics** (`src/haptics.ts`): a light tap on placing and an error buzz on an invalid move, phones only; failures are swallowed. Mocked in `jest.setup.js`.
- Theming via `usePalette()` in `theme.ts`: the app is **dark-only** (`app.json` `userInterfaceStyle: dark`). The board background colour is repeated in `app.json` and `public/index.html` (Expo's web template, customised so the page has no white flash); keep them in sync. `public/index.html` also carries the link-preview (Open Graph) tags, whose `og:url` and `og:image` are absolute URLs on the EAS Hosting address `https://bloktris.expo.app`: change them if the site moves. Player colors live there too; `colors.ts` for shared constants. Sound via `src/sfx.ts` (expo-audio, one preloaded player per cue; failures are swallowed so audio never breaks play; assets in `assets/sfx/`). The splash screen is configured through the `expo-splash-screen` plugin in `app.json` (the top-level and `ios.splash` fields are gone since SDK 58); edge-to-edge is always on, so `<StatusBar>` takes only `style`. The app needs only `VIBRATE` (haptics) and the no-prompt `INTERNET` / `MODIFY_AUDIO_SETTINGS`: `app.json` turns off expo-audio's microphone and background playback (`microphonePermission: false`, `recordAudioAndroid: false`, `enableBackgroundPlayback: false`; the first only covers iOS) and lists the rest in `android.blockedPermissions` (storage, `SYSTEM_ALERT_WINDOW`, `RECORD_AUDIO`, foreground service). Check the result with `npx expo config --type introspect`. Don't keep an `android.permissions` list in `app.json`: EAS commands may write the plugins' permissions there, which would bring them back. Shadows via `src/helpers/shadow.ts` for cross-platform shadow styles.

`res/` contains design/reference images, not app assets (the app uses `assets/`).

**Logo**: the icon, adaptive icon (foreground + `monochromeImage`), favicon, splash and the home-screen lockup (`assets/logo-stacked.png`, shown by `src/ui/AppLogo.tsx`) are generated by `node design/logo/final.mjs --png` (no dependencies; PNGs via headless Chrome/Edge) into `design/logo/final/png/app/`, then copied to `assets/`; its `og-image.png` and `apple-touch-icon.png` go to `public/` instead. Spec and colours: `design/logo/final/BRAND.md`. Edit the script, not the images. Only the scripts, the font, `BRAND.md` and `final/svg/` are committed: the PNG exports, the final set's `preview.html`, the exploration drafts (`build.mjs`, `drafts/`, `design/logo/preview.html`) and the old-logo backup (`legacy-assets/`) are local-only and git-ignored.

## Design direction

Read this before designing or restyling any screen (including with a design skill such as frontend-design). Bold choices are welcome inside these limits; change this section when the direction itself changes.

**Character**: a dark, tactile board game. The board and its coloured tiles are the hero; the chrome around them (header, status row, controls, dialogs) stays quiet so the four player colours carry the energy. Big moments (dice roll, last move, game over) may be louder: motion, confetti, sound, haptics.

**Fixed (don't change without asking)**:
- **Dark-only.** All colours come from `usePalette()` (`theme.ts`) and `colors.ts`; add tokens there rather than hard-coding hex values in components. The board background `#0e0f14` is repeated in `app.json` and `public/index.html`.
- **Player colours and symbols**: blue `#3b82f6` ●, yellow `#f59e0b` ▲, red `#ef4444` ✕, green `#10b981` ◆, in that seat order. Every place a player is shown by colour also shows the symbol or the name, never hue alone. Legal-spot hints stay hollow rings, so they never read as blue's ●.
- **Ghost preview** reads at a glance: green outline (`ghostOk`) when legal, red hatching (`ghostBad`) when not.
- **Accent** violet `#7b5cff` (`accent`, text on dark `accentText`) marks the primary action and the current selection; one primary button per dialog.
- **Type**: Montserrat (`FONTS.display` 800 for the wordmark and big titles, `FONTS.heading` 700 for titles, names and buttons); body text stays on the system font. Set `fontFamily`, never `fontWeight`, on Montserrat text. The app is "Bloktris", the wordmark "BLOKTRIS"; colours are written "Blue", not "BLUE".
- **Logo**: the identity in `design/logo/` (see **Logo** above): generated files, never edited by hand; changes to it follow `design/logo/final/BRAND.md`. The header mark is the four-square colour grid.

**Free to evolve**: layout and spacing of the home screen and dialogs, backgrounds and surfaces (gradients, texture, depth via `src/helpers/shadow.ts`), corner radii (8–14 today), motion and transitions, iconography, empty and loading states, copy tone (short, friendly, plain English).

**Constraints that come from the platform and the code**:
- Everything must render on Android, iOS and react-native-web: use `StyleSheet`, `Animated` and `react-native-svg`, no CSS-only effects or web-only libraries unless guarded by `Platform.OS`.
- Animate with `useNativeDriver: true` (transform and opacity) wherever possible; Jest can't see native-driver style changes, so tests assert that `Animated.timing` was called.
- Keep `Board` and `PiecePalette` cheap to re-render: no new per-render props, no per-cell animations on the 20×20 grid.
- The game screen must fit the window with no page scroll on any size (`useBoardLayout`); decorations around the board can't steal the height it needs.
- Touch targets at least 44 pt; text contrast at least WCAG AA against its background.
- Check changes at desktop 1280×800 and a phone (375×812) in the web build; README screenshots live in `docs/screenshots/` and should be retaken when a pictured screen changes.
