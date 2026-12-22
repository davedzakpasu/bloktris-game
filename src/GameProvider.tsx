import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useReducer,
} from 'react';
import { loadMatch, saveMatch } from './persist';
import { Action, inPreGame, initial, reducer } from './state/reducer';
import { GameState } from './types';

/** ---------- Context ---------- */
const Ctx = createContext<{
  state: GameState;
  dispatch: React.Dispatch<Action>;
} | null>(null);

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
