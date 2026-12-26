# To-do

## Repo

- [ ] **Require CI before merging into `master`.** On GitHub, go to Settings → Branches
  and add a branch protection rule (or ruleset) for `master` that requires the
  **Type-check, lint and test** status check to pass. This is a repository setting,
  so it has to be changed on GitHub by the repo owner.
- [x] **Make `npm run lint` work in PowerShell.** ESLint now uses a flat
  config, so no variable is needed. (#19)
- [x] **Attach the web build to GitHub releases.** Pushing a `v*` tag runs `release.yml`.
  First used for v1.1.0. (#19)
- [ ] **Attach an Android APK to releases too** (EAS Build or Gradle). For each release,
  bump `version` in `app.json` and `package.json` together (the workflow checks they
  match the tag), plus `android.versionCode` / `ios.buildNumber` before a store build.

## Testing on devices

- [ ] **Try the app on a real phone.** Neither the iOS nor the Android app has been
  built and played yet. Check haptics (a light tap on placing, a buzz on an invalid
  move, a faint knock when the die hits the tray), sound, how smoothly the die rolls,
  and the SDK 58 upgrade.

## Dependencies

- [x] **Replace `@expo/vector-icons`.** Removed instead: the two icons in use are now SVGs
  in `src/ui/icons/`. (#19)
- [x] **Move ESLint from 8 to 9 or later.** On 9. Version 10 has to wait for
  `eslint-plugin-react` and `eslint-plugin-react-native`. (#19)
- [ ] **Review the `npm audit` warnings** (39 moderate, all in build and test tools).
  `npm audit fix --force` would downgrade Expo, so these wait for upstream fixes.

## Gameplay and UI

- [x] **Keep the palette's piece slots fixed.** Tried and dropped: used slots
  could confuse players and made for a lot of scrolling late in a game. (#19)
- [x] **Let the board grow when the desktop palette is collapsed.** The controls move
  into the collapsed rail, so the board gets their height too. (#19)
- [x] **Bigger board cells on phones.** About 18 px now, with the board almost edge to
  edge. Much bigger would need zooming. (#19)
- [x] **Say which match "Resume match" would resume.** For example
  "4 players · Green's turn". (#19)
- [x] **Fix the React warnings from the How to play diagrams.** (#19)
- [x] **More realistic die roll.** A 3D die that tumbles, bounces and lands on the rolled
  number. (#19)
- [x] **Visible tie re-rolls.** Tied players roll again themselves; only bots re-roll
  silently. (#19)
- [ ] **Name the bots.** In matches against bots, give each one a short random name that
  is common where the player lives ("Steve is thinking…").
  - Guess the region from the device's region setting and time zone: no location
    permission, no network call. Bundle name lists for a few regions, plus an
    international mix for everywhere else.
  - Names of up to 6 letters, to fit the status row on phones, and never the same one
    twice in a match. "Bot Steve" only where there is room.
  - Keep the colour and symbol next to the name, and "bot" for screen readers.
  - Names follow their bot when the dice roll re-seats players, and are saved with the
    match. Saves without names fall back to the colour.
