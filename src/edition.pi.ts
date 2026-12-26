import type { Edition } from './edition';

/** The app for Pi Network. It is only ever a website, inside the Pi Browser. */
export const edition: Edition = {
  name: 'Biskorna',
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- Metro bundles assets via require()
  logo: require('../assets/pi/logo-stacked.png'),
  siteUrl: globalThis.location?.origin ?? '',
  fourOnDevice: false,
  // Pi's listing rules: an app doesn't send its players to other sites.
  outsideLinks: false,
  legalPages: true, // server/pi/pages/
};
