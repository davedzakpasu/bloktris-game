import { Platform } from 'react-native';
import { SITE_URL } from '../appInfo';
import { readCode } from './protocol';

const onWeb = Platform.OS === 'web';

/** The address that opens the game at this room's door. */
export const inviteUrl = (code: string) =>
  `${onWeb ? window.location.origin : SITE_URL}/?room=${code}`;

export const inviteText = (code: string) =>
  `Play Bloktris with me online. The room is ${code}.`;

/** The room named in the page's address, if any. */
export function invitedTo(): string | null {
  if (!onWeb) return null;
  const { searchParams } = new URL(window.location.href);
  return readCode(searchParams.get('room') ?? '');
}

/** Keeps the address in step with the room, so that a reload comes back. */
export function showInAddress(code: string | null) {
  if (!onWeb) return;
  const url = new URL(window.location.href);
  if (code) url.searchParams.set('room', code);
  else url.searchParams.delete('room');
  window.history.replaceState(window.history.state, '', url);
}
