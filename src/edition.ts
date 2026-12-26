import type { ImageSourcePropType } from 'react-native';

export type Edition = {
  /** What the game is called. */
  name: string;
  /** The stacked logo with that name: 1200×1174, as `LogoIntro` cuts it up. */
  logo: ImageSourcePropType;
  /** Where this edition is played on the web: what people share. */
  siteUrl: string;
  /** Four people taking turns on one device. */
  fourOnDevice: boolean;
  /** Links that lead out of the app. */
  outsideLinks: boolean;
  /** A privacy policy and terms at /privacy and /terms of its site. */
  legalPages: boolean;
};

/**
 * What differs between the website and the phone apps (this file) and the app
 * for Pi Network (`edition.pi.ts`, which takes this one's place in the Pi
 * build: see metro.config.js).
 */
export const edition: Edition = {
  name: 'Bloktris',
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- Metro bundles assets via require()
  logo: require('../assets/logo-stacked.png'),
  siteUrl: 'https://bloktris.expo.app',
  fourOnDevice: true,
  outsideLinks: true,
  legalPages: false,
};
