# Bloktris room server

A Cloudflare Worker with one Durable Object per room: two to four people join
by code and play a match, with bots in the free seats, that the server referees
with the app's own rules (`../src`). A bot plays on for anyone who leaves or stays
away. It runs at https://rooms.daved7.workers.dev, and every merge to
`master` deploys it, just before the website.

```powershell
npm ci               # in this folder: it has its own packages
npm test             # in Cloudflare's runtime, no account needed
npm run typecheck
npm run dev          # the server, on http://localhost:8787
npm run playground   # with the server running: a test page, http://localhost:5173
```

To play, run `npm run dev` here and `npm run web` in the folder above,
then **Play online** in two tabs. On a phone, start the app with
`EXPO_PUBLIC_ROOMS_URL` set to this computer's address (`http://192.168.x.x:8787`,
with `npm run dev -- --ip 0.0.0.0` here).

The test page shows the bare messages, and sends illegal moves. In two to four
tabs: **Create room** in the first, copy its code to the others and **Join**,
then **Start** and **Roll** in seat order. **Lose connection** and **Come back** try reconnecting.

- `src/index.ts`: opening rooms (ten a minute from one address), and the way to a
  room's WebSocket (60 a minute).
- `src/room.ts`: a room: seats, the match, what is refused, sleep and clean-up.
- `../src/online/protocol.ts`: the messages, shared with the app.

## Going live

Cloudflare's free plan is enough to start: when a day's allowance is used up,
online play stops until midnight UTC, and nothing is charged. The steps
below were followed for version 2.5.0; they are here to do it again elsewhere.

1. **Account.** Sign up at https://dash.cloudflare.com and confirm the e-mail
   address. Stay on the free plan.
2. **First deploy, by hand**, in this folder:

   ```powershell
   npm ci
   npx wrangler login     # opens the browser; --device gives a code for a phone
   npm run deploy
   ```

   It asks for a `workers.dev` name the first time; players' apps will use it, so
   pick one you like. It ends with the server's address, such as
   `https://rooms.NAME.workers.dev`. A new name can take a few minutes to answer
   ("handshake failure" until then).

3. **Try it** before anyone else can, from the folder above:

   ```powershell
   $env:EXPO_PUBLIC_ROOMS_URL = 'https://rooms.NAME.workers.dev'
   npm run web
   ```

   Then **Play online**, with a phone on another network if possible.

4. **Let GitHub deploy it from now on**, as the server and the app must have the
   same rules. In the Cloudflare dashboard, create an account API token from the
   **Edit Cloudflare Workers** template, for this account only. In the
   repository, under Settings > Secrets and variables > Actions, add two
   _secrets_: `CLOUDFLARE_API_TOKEN`, and `CLOUDFLARE_ACCOUNT_ID` (shown under
   Workers & Pages).
5. **Turn it on.** In the same place, add a _variable_, `ROOMS_URL`, with the
   server's address and no slash at the end. The next merge to `master` (or CI
   run by hand on `master`) deploys the server, then the site with "Play online".
   Make that merge a `feat:`, so that players get a new version.

**To turn it off**, delete the `ROOMS_URL` variable and run CI on `master`: the
site no longer offers it. `npx wrangler delete` removes the server and its rooms.

**To see what it does**: `npx wrangler tail`, or Workers & Pages in the dashboard.

## Invitation links in the phone app

An invitation is a link to the website (`https://bloktris.expo.app/?room=CODE`).
The app can open it too, once the site says that the app is its own. Until then,
and for anyone without the app, it opens the website.

**Android**: `app.json` already asks for these links. Add
`public/.well-known/assetlinks.json` with the SHA-256 fingerprint of the key that
signs the app people install (Play Console > App integrity > App signing key, or
`npx eas-cli credentials`), then merge, so that the site is deployed:

```json
[
  {
    "relation": ["delegate_permission/common.handle_all_urls"],
    "target": {
      "namespace": "android_app",
      "package_name": "com.daved7.bloktris",
      "sha256_cert_fingerprints": ["AA:BB:…"]
    }
  }
]
```

Never list the debug key: everyone has it. `adb shell pm get-app-links
com.daved7.bloktris` says `verified` on a phone where it works.

**iOS** needs a paid Apple developer account: `ios.bundleIdentifier` and
`"associatedDomains": ["applinks:bloktris.expo.app"]` in `app.json`, and an
`apple-app-site-association` file beside the one for Android, with the team's ID.
