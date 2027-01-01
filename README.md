<p align="center">
  <img src="assets/logo.png" width="120" alt="Bloktris logo">
</p>

<h1 align="center">Bloktris</h1>

<p align="center">
  <b>Claim the board, one corner at a time.</b><br>
  A Blokus-style polyomino game for Android, iOS and the web, built with Expo.
</p>

Four colours race to claim a 20×20 board. Every piece has to kiss one of
your own at a corner, never along an edge, so each move opens new lanes for
you and closes them for everyone else. Play against three bots, online with
friends, or pass the device around for a four-player hot-seat game.

![A match in progress on desktop: the held piece on the board, with rings on the corners it can reach](docs/screenshots/desktop-match.png)

- 🎲 **Dice roll for turn order**: the dice tumble across the board and
  bounce like real ones; the highest roll plays blue and goes first.
- 🤖 **Three bots** at three levels (Easy, Normal, Hard), or **four-player
  hot-seat**, each player with their own name.
- 🌐 **Online with friends**: open a room and send its link or code, no account
  needed. Bots take the free seats, and play on for anyone who has to go.
- 🖱️ **Mouse, touch and keyboard**: a live preview shows where the piece lands,
  and you can line up your next one while the bots play.
- 💾 **Auto-save**: close the tab or the app and pick the match up again.
- 🗣️ **Four languages**: English, French, Spanish and Brazilian Portuguese,
  following the device or chosen in Settings.
- ♿ **Not colour-only**: every colour also has a shape (blue ●, yellow ▲,
  red ✕, green ◆).

Built on Expo SDK 58, React Native 0.88, React 19.3 and TypeScript.

## Screenshots

| Dice roll                                                       | How to play                                                         | Game over                                               |
| --------------------------------------------------------------- | ------------------------------------------------------------------- | ------------------------------------------------------- |
| ![Turn-order dice roll](docs/screenshots/desktop-dice-roll.png) | ![The How to play dialog](docs/screenshots/desktop-how-to-play.png) | ![Final scores](docs/screenshots/desktop-game-over.png) |

On a phone the pieces lie in a tray under the board:

| Home                                                                                 | Your turn                                                                              | How to play                                                                                 | Dice roll                                                                               |
| ------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| <img src="docs/screenshots/phone-home.png" width="200" alt="Home screen on a phone"> | <img src="docs/screenshots/phone-match.png" width="200" alt="A held piece on a phone"> | <img src="docs/screenshots/phone-how-to-play.png" width="200" alt="How to play on a phone"> | <img src="docs/screenshots/phone-dice-roll.png" width="200" alt="Dice roll on a phone"> |

## How to play

| Rule             | What it means                                                                                                            |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------ |
| **Pieces**       | Everyone has the same 21 pieces, 1 to 5 squares each.                                                                    |
| **Turn order**   | A dice roll decides it: highest plays blue and goes first, then yellow, red and green. Tied players roll again.          |
| **First move**   | Your first piece must cover your corner of the board.                                                                    |
| **Corners only** | Every later piece must touch one of yours **corner to corner**, never along an edge.                                     |
| **Others**       | Other colours may touch yours anywhere.                                                                                  |
| **Out**          | If no piece fits, you are out. You can also pass for the rest of the game.                                               |
| **End**          | The game ends when nobody can move.                                                                                      |
| **Scoring**      | −1 per square you still hold, +15 for placing all 21 pieces, +5 more if the single square went last. Highest score wins. |

The in-game **How to play** screen (the ? button) shows the rules with
diagrams; it opens by itself on your first game.

### Controls

| Action        | Mouse (web)                     | Touch                                                     | Keyboard (web)    |
| ------------- | ------------------------------- | --------------------------------------------------------- | ----------------- |
| Pick a piece  | Click it in the tray            | Tap it in the tray, or drag it onto the board             |                   |
| Move it       | The preview follows the cursor  | Tap a spot to move the preview there, or drag to slide it | Arrow keys        |
| Place it      | Click the preview, or **Place** | Tap the preview, or **Place**                             | `Enter` / `Space` |
| Rotate / flip | **Rotate** / **Flip**           | **Rotate** / **Flip**                                     | `R` / `F`         |
| Put it back   | **Put it back**                 | **Put it back**                                           | `Esc`             |

Rings mark the corners where the piece in your hand can go: tap or click one
and the piece moves there, turned if it has to be. Faded pieces in the tray fit
nowhere any more.

**Easy**, **Normal** or **Hard** bots are chosen on the home menu, under _Play vs
3 bots_, or after a match. A match keeps the level it began with; a saved one
against Hard bots has a flame on its **Resume** button.

**Play online**, on the home menu, opens a room for two to four people: **Invite**
sends its link, or friends type its five-letter code. The host starts the match,
and bots take the seats left. If your connection drops, you get your seat back as
soon as it returns; a bot plays for you if that takes long. Leaving a match is
for good, and a bot finishes it.

A match on one device is saved there automatically once the dice roll is done. The
house button goes back to the home screen, where **Resume
match** picks it up again. Starting a new game asks before replacing a saved
match, and **Back to menu** during the dice roll keeps the old one.

**Settings** (the sliders), on the home menu and at the top of a match, turns sound and (on
phones) vibration on or off, and changes the language. Until you choose one, the
game follows the device's.

**Share**, an icon at the foot of the home menu, sends the game's address to a friend; after
a match it sends the result too. It opens the system's share sheet, or copies the
text in browsers that have none.

The version is shown in **About** (what's new, send feedback), which opens from the foot of the home menu.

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

### Publishing the web build (EAS Hosting)

The web build is a static site (`npx expo export -p web` writes it to
`dist/`), hosted for free on [EAS Hosting](https://docs.expo.dev/eas/hosting/introduction/)
at <https://bloktris.expo.app>.

**Automatic:** every merge into `master` publishes it. CI's `deploy-web` job
runs once the checks pass; running the CI workflow by hand on `master`
(Actions → CI → Run workflow) redeploys. It signs in with an Expo access
token: create one on expo.dev (Account settings → Access tokens) and add it to
the GitHub repository as the `EXPO_TOKEN` secret (Settings → Secrets and
variables → Actions).

**By hand:** sign in once with `npx eas-cli login`, then:

```powershell
npm run deploy:web   # export dist/ and publish it to the production URL
```

Each deploy is also kept at its own preview URL; `npm run build:web` alone
only exports. To check the export locally before publishing, serve `dist/`
(for example `python -m http.server 8082 --directory dist`).

### Online matches

They go through a small server of their own, in [`server/`](server/README.md):
how to run it while developing, and how it is deployed. CI deploys it with the
website.

### Pi Network

The app for the Pi Browser, **Biskorna**, is a separate build of the same code, with an
address of its own: `npm run build:pi` writes it to `dist-pi/`. What it changes, how it is
deployed and how to set it up: [`server/pi/`](server/pi/README.md).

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
npm run android                 # npx expo run:android, on the running emulator
npx expo run:android --device   # pick a connected phone
```

The first build takes several minutes. It generates the `android/` folder
(git-ignored; native config lives in `app.json`). Rebuild only when native
config or a native package changes; otherwise `npm start` is enough and the
installed app reloads as you edit.

### iOS

`npm run ios` (`npx expo run:ios`) builds on a Mac with Xcode. On Windows, use EAS Build
(`eas build --platform ios`), which needs an Apple developer account.

## Development

Every pull request and push to `master` runs the checks below on GitHub
Actions ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)).

```powershell
npm test                 # Jest (jest-expo preset)
npx tsc --noEmit         # type-check
npm run lint             # ESLint
npm run format           # Prettier
```

### Releases

```powershell
npm run version:bump     # after committing, before opening the pull request
```

It works out the version from the commits since the last release (`feat:` a
minor one, `fix:` or `perf:` a patch, `feat!:` a major one, anything else none)
and writes it to `app.json`, `package.json` and `package-lock.json`. CI fails a
pull request whose version is behind. When a new version reaches `master` and the website is
deployed, CI sees that the version has no tag yet and runs
[`release.yml`](.github/workflows/release.yml), which creates the tag
(`v1.2.0`) and its GitHub release with the web bundle attached. Merges that
keep the version don't release anything.

Keep Expo packages on the versions matched to the SDK:
`npx expo install --check` (and `--fix`). See [CLAUDE.md](CLAUDE.md) for the
architecture, testing conventions and SDK upgrade notes.

## Project layout

```text
.
├── index.ts                  # Registers App
├── App.tsx                   # Providers, fonts, home / game switch
├── app.json                  # Expo config (icons, splash plugin, permissions)
├── public/index.html         # Web page template (dark background, no white flash)
├── src/
│   ├── types.ts              # Game state, players, pieces
│   ├── pieces.ts             # The 21 pieces and their orientations
│   ├── shape.ts              # Rotate / flip / normalise piece shapes
│   ├── rules.ts              # Legal moves, corners, game over
│   ├── bots.ts               # The bots and their three levels
│   ├── placements.ts         # Every legal placement, fast (bots, hints)
│   ├── bestScore.ts          # Best score per bot level, saved per device
│   ├── GameProvider.tsx      # useReducer store, auto-save and load
│   ├── state/                # Reducer (all actions) and scoring helpers
│   ├── appInfo.ts            # Version (from app.json), feedback, release and site links
│   ├── share.ts              # Share sheet, or copying where there is none
│   ├── persist.ts            # Saved match (AsyncStorage / localStorage)
│   ├── settings.ts           # Sound, vibration, bot level and language, saved per device
│   ├── i18n/                 # Every text players read, one file per language
│   ├── edition.ts            # What differs in the Pi build (edition.pi.ts)
│   ├── pi/                   # Pi Network sign-in and tip (Pi build only)
│   ├── online/               # Online play: the connection, invitations, messages
│   ├── sfx.ts, haptics.ts    # Sound (expo-audio, Web Audio) and vibration (expo-haptics)
│   └── ui/
│       ├── HUD.tsx           # Game screen
│       ├── Board.tsx         # The match board and its input
│       ├── board/            # Placed and flying pieces, preview
│       ├── Tray.tsx          # The pieces in hand
│       ├── HelpModal.tsx     # "How to play"
│       ├── home/             # Home screen and its 3D board
│       ├── diceRoll/         # Turn-order dice, thrown on the board
│       ├── hud/              # Game-screen hooks and components
│       ├── online/           # The room (create, join, lobby) and the online match
│       └── theme.ts, colors.ts, fonts.ts
├── server/                   # The room server for online matches (Cloudflare Worker)
│   └── pi/                   # The Pi app's site and payments (Cloudflare Worker)
├── tests/                    # Component tests (HUD, dice roll, save/resume, home menu, About, settings, sharing)
├── assets/                   # Icons, splash, sounds
└── docs/screenshots/         # README images
```

Logic tests sit next to their source (`src/**/*.test.ts`).
