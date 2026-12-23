import React, { useEffect } from 'react';
import { botMove } from '../../bots';
import { inPreGame, type Action } from '../../state/reducer';
import type { GameState } from '../../types';
import { FLIGHT_MS } from '../board/flights';
import { CALL_MS } from './useOuts';

const THINK_MS = 420;
const JITTER_MS = 160; // so bots don't feel mechanical
const FAST_MS = 90;

type Options = {
  /** The player is out and doesn't want to watch. */
  fast: boolean;
  /** Someone's exit is being announced: wait for it. */
  calling: React.RefObject<boolean>;
  /** The player is reading the help: bots don't play behind it. */
  paused: boolean;
};

/**
 * Plays bot turns: when it is a bot's turn of a live match, waits for the
 * last piece to land and a short, human-like while, then dispatches the bot's
 * move (or a SKIP when it has none).
 *
 * There is deliberately no "thinking" lock: if state changes mid-think, the
 * cleanup cancels the pending move and the rerun schedules a fresh one from
 * the new state, so a bot can't be left stuck and never plays a move computed
 * from stale state.
 */
export function useBotTurns(
  state: GameState,
  dispatch: React.Dispatch<Action>,
  { fast, calling, paused }: Options,
) {
  useEffect(() => {
    const cur = state.current;
    // Don't think or place while a pre-game overlay is up.
    if (paused || inPreGame(state)) return;
    if (!state.players[cur]?.isBot || state.winnerIds) return;

    const wait = fast
      ? FAST_MS
      : FLIGHT_MS +
        THINK_MS +
        (Math.random() * 2 - 1) * JITTER_MS +
        (calling.current ? CALL_MS - THINK_MS : 0);
    const t = setTimeout(() => {
      const best = botMove(state, cur);
      dispatch(
        best
          ? { type: 'PLACE', pid: cur, ...best }
          : { type: 'SKIP', pid: cur },
      );
    }, wait);

    return () => clearTimeout(t);
  }, [state, dispatch, fast, calling, paused]);
}
