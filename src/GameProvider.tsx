import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useReducer,
} from 'react';
import { loadMatch, saveMatch } from './persist';
import { Action, inPreGame, initial, reducer } from './state/reducer';
import { GameState, PlayerId } from './types';

/** What a match in an online room has besides its state. */
export type Online = {
  /** The player at this device; by seat until the dice have settled. */
  you: PlayerId;
  /** People whose connection is lost. */
  away: PlayerId[];
  /** False while this device's own connection is lost. */
  connected: boolean;
  /** Who can start another match: a name, 'you', or null for nobody. */
  host: string | null;
  /** The player became the host, and hasn't started a match since. */
  newHost: boolean;
  /** Enough people are there for another match. */
  enough: boolean;
  /** Another match would have bots. */
  bots: boolean;
  /** Another room the player has just been invited to. */
  invited: string | null;
  /** Shows what is left of the match quickly. */
  hurry: () => void;
  rematch: () => void;
  /** Gives the seat up. */
  leave: () => void;
};

type Game = {
  state: GameState;
  dispatch: React.Dispatch<Action>;
  /** For a match played in an online room. */
  online?: Online;
};

/** ---------- Context ---------- */
const Ctx = createContext<Game | null>(null);
/** For a match that is kept elsewhere: on the room server. */
export const GameContext = Ctx.Provider;

export const GameProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [state, dispatch] = useReducer(reducer, initial);

  // Load a saved match once on mount. The load is async, so the user may have
  // already started a new match by the time it resolves; the reducer ignores
  // HYDRATE in that case, and sanitizes the untrusted payload otherwise.
  useEffect(() => {
    let cancelled = false;
    loadMatch().then((saved) => {
      if (!cancelled && saved) dispatch({ type: 'HYDRATE', payload: saved });
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Auto-save whenever a "real" game state exists
  useEffect(() => {
    if (state.players.length === 0) return; // skip initial empty
    // A dice roll can't be resumed: until it is done, keep the save of the
    // match it would replace.
    if (inPreGame(state)) return;
    // Save on next tick so heavy renders aren’t blocked
    const id = requestAnimationFrame(() => {
      saveMatch(state);
    });
    return () => cancelAnimationFrame(id);
  }, [
    state.board,
    state.players,
    state.current,
    state.history.length,
    state.winnerIds,
    state.meta,
  ]);

  const value = useMemo(() => ({ state, dispatch }), [state]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
};

export function useGame() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useGame outside provider');
  return ctx;
}
