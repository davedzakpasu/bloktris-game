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
