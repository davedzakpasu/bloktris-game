import { useSyncExternalStore } from 'react';
import { Linking, Platform } from 'react-native';
import { APP_NAME, SITE_URL } from '../appInfo';
import { ROOMS_URL } from './config';
import { readCode } from './protocol';
import { loadSeat } from './savedSeat';

const onWeb = Platform.OS === 'web';

/** The address that opens the game at this room's door. */
export const inviteUrl = (code: string) =>
  `${onWeb ? window.location.origin : SITE_URL}/?room=${code}`;

export const inviteText = (code: string) =>
  `Play ${APP_NAME} with me online. The room is ${code}.`;

const roomIn = (url?: string | null) =>
  readCode(/[?&]room=([^&#]*)/.exec(url ?? '')?.[1] ?? '');

// The room the player is invited to: the one in the page's address or, on a
// phone, in the last link that opened the app. It is kept once they are in.
let invited = onWeb ? roomIn(window.location.href) : null;
const listeners = new Set<() => void>();

const invite = (code: string | null) => {
  invited = code;
  listeners.forEach((notify) => notify());
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const invitedTo = () => (ROOMS_URL ? invited : null);

export const useInvitation = () =>
  useSyncExternalStore(subscribe, invitedTo, invitedTo);

export const forgetInvitation = () => invite(null);

/** On phones: the link that opened the app, and those tapped while it runs. */
export function listenForInvitations() {
  if (onWeb) return;
  const take = (url?: string | null) => {
    const code = roomIn(url);
    if (!code) return;
    // Android's own replay of an old link (`plugins/withLinksOpenedOnce.js`)
    // only counts for someone who was still in that room.
    if (/[?&]again=/.test(url!))
      void loadSeat().then((seat) => {
        if (seat?.code === code) invite(code);
      });
    else invite(code);
  };
  Linking.getInitialURL().then(take, () => {});
  const sub = Linking.addEventListener('url', ({ url }) => take(url));
  return () => sub.remove();
}

/** Once out of a room. An invitation to another one still holds. */
export function leftRoom(code: string) {
  showInAddress(null);
  if (invited === code) forgetInvitation();
}

/** Keeps the address in step with the room, so that a reload comes back. */
export function showInAddress(code: string | null) {
  if (!onWeb) return;
  const url = new URL(window.location.href);
  if (code) url.searchParams.set('room', code);
  else url.searchParams.delete('room');
  window.history.replaceState(window.history.state, '', url);
}
