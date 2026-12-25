# Bloktris room server

A Cloudflare Worker with one Durable Object per room: four people join by code
and play a match that the server referees with the app's own rules (`../src`).
Not deployed yet, and the app doesn't use it yet.

```powershell
npm ci               # in this folder: it has its own packages
npm test             # in Cloudflare's runtime, no account needed
npm run typecheck
npm run dev          # the server, on http://localhost:8787
npm run playground   # with the server running: a test page, http://localhost:5173
```

To try it by hand, open the test page in four tabs: **Create room** in the
first, copy its code to the others and **Join**, then **Start** and **Roll** in
seat order. **Lose connection** and **Come back** try reconnecting.

- `src/index.ts`: opening rooms, and the way to a room's WebSocket.
- `src/room.ts`: a room: seats, the match, what is refused, sleep and clean-up.
- `../src/online/protocol.ts`: the messages, shared with the app.
