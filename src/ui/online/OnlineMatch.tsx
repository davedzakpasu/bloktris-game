import React, { useEffect, useMemo, useState } from 'react';
import { GameContext, type Online } from '../../GameProvider';
import { leftRoom, useInvitation } from '../../online/invite';
import { MIN_PEOPLE } from '../../online/protocol';
import { roomLink, type RoomView } from '../../online/roomLink';
import { getSettings } from '../../settings';
import { inPreGame, type Action } from '../../state/reducer';
import type { GameState, PlayerId } from '../../types';
import { Replay } from './replay';
import { useRoom, useWakeRoom } from './useRoom';

type InRoom = Extract<RoomView, { at: 'room' }>;

const matchOf = () => {
  const view = roomLink.getView();
  return view.at === 'room' ? view.match : null;
};

/**
 * The room's match, for the game screen inside: the same `useGame` as for a
 * match on this device, but moves go to the server and come from it (`Replay`
 * sets the pace). `onGone` is called once the player isn't in the room.
 */
export const OnlineMatch: React.FC<{
  onGone: () => void;
  children: React.ReactNode;
}> = ({ onGone, children }) => {
  const view = useRoom();
  useWakeRoom(true);
  const invited = useInvitation();

  const [state, setState] = useState<GameState | null>(
    () => matchOf()?.state ?? null,
  );
  const [replay] = useState(() => new Replay(setState));
  // Straight from the connection: React would skip all but the last of the
  // states that come at once.
  useEffect(() => {
    let before: ReturnType<typeof matchOf> = null;
    const take = () => {
      const match = matchOf();
      if (match && match !== before) replay.receive(match.state);
      before = match;
    };
    take();
    const unsubscribe = roomLink.subscribe(take);
    return () => {
      unsubscribe();
      replay.stop();
    };
  }, [replay]);

  const gone = view.at === 'door';
  useEffect(() => {
    if (gone) onGone();
  }, [gone]);

  const dispatch = useMemo(
    () => (action: Action) => {
      switch (action.type) {
        case 'HUMAN_ROLL':
          roomLink.roll();
          return;
        case 'MARK_ROLL_SHOWN':
          return replay.begin();
        case 'PLACE': {
          const { pieceId, shape, at } = action;
          return replay.act(action, () => roomLink.place(pieceId, shape, at));
        }
        case 'SKIP':
          return replay.act(action, () => roomLink.skip());
        // The rest is for matches on this device.
      }
    },
    [replay],
  );
  const online = useMemo(
    () =>
      view.at === 'room' && state
        ? describe(view, state, replay, invited)
        : null,
    [view, state, replay, invited],
  );
  const value = useMemo(
    () => (state && online ? { state, dispatch, online } : null),
    [state, dispatch, online],
  );
  return value && <GameContext value={value}>{children}</GameContext>;
};

function describe(
  room: InRoom,
  state: GameState,
  replay: Replay,
  invited: string | null,
): Online {
  const { code, seat, seats, host, connected, match } = room;
  // Until the order is seen here, everyone is still in their seat.
  const playerOf = (s: number) =>
    (inPreGame(state) ? s : (match?.players[s] ?? s)) as PlayerId;
  const here = seats.filter((s) => s?.connected).length;
  return {
    you: playerOf(seat),
    away: seats.flatMap((s, i) => (s && !s.connected ? [playerOf(i)] : [])),
    connected,
    host:
      host === null
        ? null
        : host === seat
          ? 'you'
          : (seats[host]?.name ?? null),
    newHost: !!room.tookOverFrom,
    enough: here >= MIN_PEOPLE,
    bots: here < seats.length,
    invited: invited !== code ? invited : null,
    hurry: () => replay.hurry(),
    rematch: () => roomLink.start(getSettings().botLevel),
    leave: () => {
      roomLink.leave();
      leftRoom(code);
    },
  };
}
