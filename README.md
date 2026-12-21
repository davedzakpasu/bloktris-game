# Bloktris

A Blokus-style polyomino game for Android, iOS and the web, built with Expo.
Four colours race to claim a 20×20 board, one corner at a time: play against
three bots, or pass the device around for a four-player hot-seat game.

Built on Expo SDK 58, React Native 0.88, React 19.3 and TypeScript.

## How to play

- Each player has the same 21 pieces (1 to 5 squares). A dice roll sets the
  turn order: the highest roll plays blue and goes first, then yellow, red
  and green.
- Your first piece must cover your corner of the board.
- Every later piece must touch one of your own pieces **corner to corner**,
  and may never share an edge with your own pieces. Other colours can touch
  yours anywhere.
- If no piece fits, you are out. You can also pass for the rest of the game.
  The game ends when nobody can move.
- **Scoring:** −1 for every square you still hold, +15 for placing all 21
  pieces, and +5 more if the single square was your last piece. Highest
  score wins.

The in-game **How to play** screen (the ⓘ button) shows the rules with
diagrams; it opens by itself on your first game.

### Controls

- Pick a piece from the palette, then:
  - **Mouse:** the preview follows the cursor; click it to place it.
  - **Touch:** tap a spot to move the preview there, drag it to slide it,
    tap the preview to place it.
- **Rotate** and **Flip** turn the held piece; **Cancel** puts it back.
- Keyboard (web): `R` rotate, `F` flip, `Enter`/`Space` place, `Esc`
  cancel.
- Rings on the board mark the spots where a piece can go on your turn.

Each colour also has a shape on its squares (blue ●, yellow ▲, red ✕,
green ◆) so players can be told apart without relying on colour.

A match in progress is saved on the device automatically; **Resume match**
on the home screen picks it up again.

## Getting started

Requirements: Node.js 22.13+ or 24.3+ (odd-numbered lines such as 23 and 25
are not supported) and npm.

```powershell
npm install
npm start          # Expo dev server; press w to open the web build
```

### Web

```powershell
npm run web        # http://localhost:8081
```

To try it on a phone's browser, open `http://<your PC's LAN IP>:8081` on the
same Wi-Fi.

### Android

The app needs a **development build** (`npx expo run:android`) rather than
Expo Go. Once Expo Go for SDK 58 is on Google Play, `npm start` and scanning
the QR code with Expo Go also works, with no build needed.

One-time setup on Windows:

1. **JDK 17**: `winget install Microsoft.OpenJDK.17`, and let the installer
   set `JAVA_HOME`. Check with `java -version` in a new terminal.
2. **Android Studio** with, in its SDK Manager, the Android SDK Platform
   required by the current Expo SDK (see Expo's
   [environment setup](https://docs.expo.dev/get-started/set-up-your-environment/)),
   recent Build-Tools, and an emulator image. `ANDROID_HOME` should point to
   `%LOCALAPPDATA%\Android\Sdk`, with its `platform-tools` on `PATH`.
3. For a phone: turn on **Developer options** (tap _Build number_ 7 times
   under _About phone_), enable **USB debugging**, plug it in and accept the
   prompt. `adb devices` should list it as `device`.

Then build, install and start it:

```powershell
npx expo run:android            # on the running emulator
npx expo run:android --device   # pick a connected phone
```

The first build takes several minutes. It generates the `android/` folder
(git-ignored; native config lives in `app.json`). Rebuild only when native
config or a native package changes; otherwise `npm start` is enough and the
installed app reloads as you edit.

### iOS

`npx expo run:ios` builds on a Mac with Xcode. On Windows, use EAS Build
(`eas build --platform ios`), which needs an Apple developer account.

## Development

```powershell
npm test                 # Jest (jest-expo preset)
npx tsc --noEmit         # type-check
npm run format           # Prettier
```

Lint uses a POSIX environment prefix in `npm run lint`, which fails in
PowerShell; run it directly instead:

```powershell
$env:ESLINT_USE_FLAT_CONFIG='false'; npx eslint . --ext .ts,.tsx
```

Keep Expo packages on the versions matched to the SDK:
`npx expo install --check` (and `--fix`). See [CLAUDE.md](CLAUDE.md) for the
architecture, testing conventions and SDK upgrade notes.

## Project layout

```text
.
├── index.ts                  # Registers App
├── App.tsx                   # Providers, fonts, home screen (New game / Resume)
├── app.json                  # Expo config (icons, splash plugin, permissions)
├── public/index.html         # Web page template (dark background, no white flash)
├── src/
│   ├── types.ts              # Game state, players, pieces
│   ├── pieces.ts             # The 21 pieces and their orientations
│   ├── shape.ts              # Rotate / flip / normalise piece shapes
│   ├── rules.ts              # Legal moves, corners, game over
│   ├── bots.ts               # Bot move search and scoring heuristics
│   ├── GameProvider.tsx      # useReducer store, auto-save and load
│   ├── state/                # Reducer (all actions) and scoring helpers
│   ├── persist.ts            # Saved match (AsyncStorage / localStorage)
│   ├── sfx.ts, haptics.ts    # Sound (expo-audio) and vibration (expo-haptics)
│   └── ui/
│       ├── HUD.tsx           # Game screen
│       ├── Board.tsx         # Board, ghost preview, legal-spot hints
│       ├── PiecePalette.tsx  # Piece picker
│       ├── HelpModal.tsx     # "How to play"
│       ├── diceRoll/         # Turn-order dice overlay
│       ├── hud/              # Game-screen hooks and components
│       └── theme.ts, colors.ts, fonts.ts
├── tests/                    # Component tests (HUD, dice prompt, save/resume)
└── assets/                   # Icons, splash, sounds
```

Logic tests sit next to their source (`src/**/*.test.ts`).
