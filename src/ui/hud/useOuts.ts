import { useEffect, useRef, useState } from 'react';
import type { GameState, PlayerId } from '../../types';

export const CALL_MS = 1700;
const NOBODY: PlayerId[] = [];

/**
 * Who has just gone out of a running match, for as long as it is announced.
 * It waits until their last piece has landed (`settled`).
 * `calling` is current as soon as the state changes, for the bots' timer.
 */
export function useOuts(state: GameState, live: boolean, settled: boolean) {
  const [outs, setOuts] = useState<PlayerId[]>([]);
  const calling = useRef(false);
  const before = useRef<{ matchId?: string; active: boolean[] } | null>(null);
  const matchId = state.meta?.matchId;

  useEffect(() => {
    const active = state.players.map((p) => p.active);
    const was = before.current;
    before.current = live ? { matchId, active } : null;
    if (!live || !was || was.matchId !== matchId) {
      setOuts((o) => (o.length ? [] : o));
      calling.current = false;
      return;
    }
    const gone = state.players
      .filter((p) => was.active[p.id] && !p.active)
      .map((p) => p.id);
    calling.current = gone.length > 0;
    if (gone.length) setOuts(gone);
  }, [state.players, matchId, live]);

  useEffect(() => {
    if (!outs.length || !settled) return;
    const t = setTimeout(() => setOuts([]), CALL_MS);
    return () => clearTimeout(t);
  }, [outs, settled]);

  return { outs: settled ? outs : NOBODY, calling };
}
