# Biskorna: the game on Pi Network

The same game, built a second time for the Pi Browser and served from an address
of its own by a Cloudflare Worker. It is called **Biskorna** there (the website
and the phone apps are still Bloktris), and differs in four more ways:
**Sign in with Pi**, a 1 Pi tip, no "4 players on one device", and no links to
other sites in About (Pi's listing rules). The website and the phone apps contain
none of it. Online rooms are shared: Pi players and others can meet by code.

- `../../src/edition.pi.ts`: what differs. In this build, `x.pi.ts` takes the
  place of `x.ts` (`metro.config.js`).
- `../../assets/pi/`: the logo and the link-preview card with that name, from
  `design/logo/final.mjs`. The emblem is still Bloktris's.
- `../../src/pi/`: Pi's SDK, loaded at the first sign-in.
- `pages/`: the privacy policy and the terms, at `/privacy` and `/terms` (About
  links to them, and Pi's listing asks for both addresses). Who runs the game, the
  contact address and the country come from `pages/details.json`; one left empty
  shows highlighted on the pages. Change the text, and its date, when the app starts
  to do something else with data.
- `worker.ts`: approves and completes payments (`/pay/…`), with the secret API key.

## Why not in the room server

It could hold these two endpoints, but it would then keep a payment key beside
the live online play, and each would be redeployed with the other. The Pi app
needs a site anyway: with its payments at the same address there is one thing to
deploy, no permission for other sites to call it, and one key per app.

## Going live on Testnet

CI already has what it needs for Cloudflare (`../README.md`, step 4). Variables are
in the GitHub repository, under Settings > Secrets and variables > Actions >
Variables.

1. **Publish.** Add the variable `PI_SITE_URL` with
   `https://biskorna-testnet.daved7.workers.dev`, then run CI on `master`
   (Actions > CI > Run workflow). It publishes the website again too, unchanged.
2. **Register.** In the Pi Browser, open `pi://develop.pinet.com`, tap **New App**
   name it Biskorna and choose **Pi Testnet** (it can't be changed later). In its checklist, give the
   address above and connect a wallet.
3. **Prove the address is yours.** The checklist shows a validation key. Add it as
   the variable `PI_VALIDATION_KEY`, run CI again, see that
   `/validation-key.txt` at the address shows it, and verify in the portal.
4. **Payments.** Get the app's API key in the portal. In the Cloudflare dashboard,
   open Workers & Pages > `biskorna-testnet` > Settings > Variables and Secrets,
   and add `PI_API_KEY` with the type **Secret**. Paste it nowhere else. Deploys
   keep it.
5. **Try it** in the Pi Browser: sign in, send a tip. Pi asks for one such payment
   before an app can go further.

To stop publishing it, delete `PI_SITE_URL`. The site stays up until
`npx wrangler delete -c pi/wrangler.jsonc`.

**Mainnet** is a second app for Pi, with another address and API key. Pi refuses
domains that start with "pi" or misuse its brand. It will need a second Worker
(a Wrangler environment) and its own deploy step.

## On a computer

From the repository's root, with PowerShell:

```powershell
$env:EXPO_PUBLIC_ROOMS_URL = 'https://rooms.daved7.workers.dev'
$env:EXPO_PUBLIC_PI_SANDBOX = '1'   # only for Pi's sandbox
npm run build:pi
cd server
npm run dev:pi                      # http://localhost:8788
```

For Pi to answer, set `http://localhost:8788` as the app's development URL in the
portal and open the sandbox URL it shows. For payments, put
`PI_API_KEY=…` in `server/pi/.dev.vars` (git-ignored). Unset
`EXPO_PUBLIC_PI_SANDBOX` before building anything else.
