import { Platform } from 'react-native';
import { expo } from '../app.json';

/** The release version, from app.json. */
export const APP_VERSION = expo.version;

const REPO_URL = 'https://github.com/davedzakpasu/bloktris-game';

export const RELEASES_URL = `${REPO_URL}/releases`;

/** A new GitHub issue with the version and platform filled in. */
export const FEEDBACK_URL = `${REPO_URL}/issues/new?body=${encodeURIComponent(
  `\n\n---\nBloktris v${APP_VERSION} (${Platform.OS})`,
)}`;
