import { useEffect, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { roomLink, type RoomView } from '../../online/roomLink';

export const useRoom = () =>
  useSyncExternalStore(roomLink.subscribe, roomLink.getView, roomLink.getView);

/** The match to be played in the room, if one is on. */
export const liveMatch = (view: RoomView) =>
  view.at === 'room' && view.match && !view.match.state.winnerIds
    ? view.match
    : null;

/** Coming back to the app, the connection is tried at once. */
export function useWakeRoom(active: boolean) {
  useEffect(() => {
    if (!active) return;
    const sub = AppState.addEventListener('change', (now) => {
      if (now === 'active') roomLink.wake();
    });
    return () => sub.remove();
  }, [active]);
}
