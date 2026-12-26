import type { Edition } from './edition';

/** The app for Pi Network. It is only ever a website, inside the Pi Browser. */
export const edition: Edition = {
  siteUrl: globalThis.location?.origin ?? '',
  fourOnDevice: false,
  // Pi's listing rules: an app doesn't send its players to other sites.
  outsideLinks: false,
};
