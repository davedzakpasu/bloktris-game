# Bloktris room server

A Cloudflare Worker with one Durable Object per room: two to four people join
by code and play a match, with bots in the free seats, that the server referees
with the app's own rules (`../src`). A bot plays on for anyone who leaves or stays
away. Not deployed yet, so the app offers it in development only.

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

- `src/index.ts`: opening rooms, and the way to a room's WebSocket.
- `src/room.ts`: a room: seats, the match, what is refused, sleep and clean-up.
- `../src/online/protocol.ts`: the messages, shared with the app.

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
