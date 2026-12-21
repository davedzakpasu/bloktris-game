import React, { useEffect, useState } from 'react';
import { botMove } from '../../bots';
import type { Action } from '../../state/reducer';
import type { GameState } from '../../types';

const BOT_BASE_DELAY_MS = 850;
const BOT_JITTER_MS = 250; // +- random jitter, so bots don't feel mechanical

const botDelay = () =>
  BOT_BASE_DELAY_MS + (Math.random() * 2 - 1) * BOT_JITTER_MS;

/**
 * Plays bot turns: when it is a bot's turn of a live match, waits a short
 * human-like delay, then dispatches the bot's move (or a SKIP when it has
 * none). Returns whether a bot is currently "thinking".
 *
 * There is deliberately no "thinking" lock: if state changes mid-think, the
 * cleanup cancels the pending move and the rerun schedules a fresh one from
 * the new state, so a bot can't be left stuck and never plays a move computed
 * from stale state.
 */
export function useBotTurns(
  state: GameState,
  dispatch: React.Dispatch<Action>,
): boolean {
  const [botThinking, setBotThinking] = useState(false);

  useEffect(() => {
    const cur = state.current;
    const p = state.players[cur];

    // Don't think or place while a pre-game overlay is up.
    if (
      state.meta?.rollPending ||
      (state.meta?.lastRoll && !state.meta?.showedRollOnce)
    ) {
      return;
    }
    if (!p?.isBot || state.winnerIds) return;

    setBotThinking(true);
    const t = setTimeout(() => {
      const best = botMove(state, cur);
      if (!best) {
        dispatch({ type: 'SKIP', pid: cur });
      } else {
        dispatch({
          type: 'PLACE',
          pid: cur,
          pieceId: best.pieceId,
          shape: best.shape,
          at: best.at,
        });
      }
      setBotThinking(false);
    }, botDelay());

    return () => {
      clearTimeout(t);
      setBotThinking(false);
    };
  }, [state, dispatch]);

  return botThinking;
}
