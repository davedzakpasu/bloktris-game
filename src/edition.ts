export type Edition = {
  /** Where this edition is played on the web: what people share. */
  siteUrl: string;
  /** Four people taking turns on one device. */
  fourOnDevice: boolean;
  /** Links that lead out of the app. */
  outsideLinks: boolean;
};

/**
 * What differs between the website and the phone apps (this file) and the app
 * for Pi Network (`edition.pi.ts`, which takes this one's place in the Pi
 * build: see metro.config.js).
 */
export const edition: Edition = {
  siteUrl: 'https://bloktris.expo.app',
  fourOnDevice: true,
  outsideLinks: true,
};
