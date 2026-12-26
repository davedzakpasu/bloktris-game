// Exports the app for Pi Network to dist-pi/ (npm run build:pi).
//
//   PI_SITE_URL         its address, for link previews
//   PI_VALIDATION_KEY   the key Pi asks the site to show at
//                       /validation-key.txt (not a secret)
//   EXPO_PUBLIC_ROOMS_URL, EXPO_PUBLIC_PI_SANDBOX   see README.md
import { execFileSync } from 'node:child_process';
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';

const OUT = 'dist-pi';
const site = (process.env.PI_SITE_URL ?? '').trim().replace(/\/+$/, '');
const key = (process.env.PI_VALIDATION_KEY ?? '').trim();

execFileSync(
  process.execPath,
  ['node_modules/expo/bin/cli', 'export', '-p', 'web', '--output-dir', OUT],
  // PI_APP: metro.config.js then takes `x.pi.ts` over `x.ts`.
  { stdio: 'inherit', env: { ...process.env, PI_APP: '1' } },
);

// The page's own words come from public/index.html, shared with the website.
const page = `${OUT}/index.html`;
let html = readFileSync(page, 'utf8');
for (const [from, to] of [
  ['https://bloktris.expo.app', site],
  ['or friends on one device', 'or friends online'],
  ['Bloktris', 'Biskorna'], // `name` in src/edition.pi.ts
]) {
  if (!html.includes(from)) {
    throw new Error(`"${from}" is no longer in public/index.html`);
  }
  html = html.replaceAll(from, to);
}
writeFileSync(page, html);
copyFileSync('assets/pi/og-image.png', `${OUT}/og-image.png`);

// The privacy policy and the terms, at /privacy and /terms.
const PAGES = 'server/pi/pages';
const details = JSON.parse(readFileSync(`${PAGES}/details.json`, 'utf8'));
const MISSING = {
  operator: 'name to be added',
  contact: 'email address to be added',
  country: 'country to be added',
};
const escape = (text) =>
  text.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
for (const name of ['privacy', 'terms']) {
  const text = readFileSync(`${PAGES}/${name}.html`, 'utf8').replace(
    /\{\{(\w+)\}\}/g,
    (_, detail) => {
      if (!(detail in MISSING)) throw new Error(`No such detail: ${detail}`);
      if (!details[detail]) return `<mark>[${MISSING[detail]}]</mark>`;
      const value = escape(details[detail]);
      return detail === 'contact'
        ? `<a href="mailto:${value}">${value}</a>`
        : value;
    },
  );
  writeFileSync(`${OUT}/${name}.html`, text);
}
copyFileSync(`${PAGES}/legal.css`, `${OUT}/legal.css`);
for (const detail of Object.keys(MISSING)) {
  if (!details[detail]) {
    console.warn(`Missing from ${PAGES}/details.json: ${detail}`);
  }
}

if (key) writeFileSync(`${OUT}/validation-key.txt`, key);
