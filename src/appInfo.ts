import { Platform } from 'react-native';
import { expo } from '../app.json';
import { edition } from './edition';

/** The release version, from app.json. */
export const APP_VERSION = expo.version;

/** Where the game is played on the web: what people share. */
export const SITE_URL = edition.siteUrl;

export const SHARE_TEXT =
  'Play Bloktris with me: fit your pieces on the board, corner to corner.';

const REPO_URL = 'https://github.com/davedzakpasu/bloktris-game';

export const RELEASES_URL = `${REPO_URL}/releases`;

/** A new GitHub issue with the version and platform filled in. */
export const FEEDBACK_URL = `${REPO_URL}/issues/new?body=${encodeURIComponent(
  `\n\n---\nBloktris v${APP_VERSION} (${Platform.OS})`,
)}`;
