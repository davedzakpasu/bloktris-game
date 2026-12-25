import { inPreGame, reducer, type Action } from '../../state/reducer';
import type { GameState } from '../../types';
import { FLIGHT_MS } from '../board/flights';
import { DEAL_MS } from '../hud/deal';
import { CALL_MS } from '../hud/useOuts';

const THINK_MS = 420;
const FAST_MS = 90;

/** Grows with every move and every pass. */
const progress = (s: GameState) =>
  s.history.length + s.players.filter((p) => !p.active).length;

/** Whether `next` can come after `now` (or is the same position). */
function follows(now: GameState, next: GameState) {
  const n = now.history.length;
  const [a, b] = [now.history[n - 1], next.history[n - 1]];
  return (
    progress(next) >= progress(now) &&
    (!n ||
      (!!b &&
        a.player === b.player &&
        a.pieceId === b.pieceId &&
        a.at.x === b.at.x &&
        a.at.y === b.at.y))
  );
}

/** The same position, with who is a bot now. The board keeps its pieces, as
 *  the last one may still be in the air. */
function withPlayersOf(now: GameState, next: GameState): GameState {
  return now.players.some((p, i) => p.isBot !== next.players[i].isBot)
    ? { ...now, players: next.players }
    : now;
}

/** The end of the dice roll. The rolls are fixed by the match's seed, so this
 *  comes to the same order as on the server, which goes straight on. */
function settle(state: GameState) {
  let s = state;
  while (s.meta?.rollPending) s = reducer(s, { type: 'HUMAN_ROLL' });
  return s;
}

/**
 * Shows an online match at the pace of the table. The server sends the bots'
 * moves all at once and never waits for a piece to land or for the player to
 * have read the dice, so what it sends queues up here. The player's own moves
 * show at once, before the server has answered.
 */
export class Replay {
  private shown: GameState | null = null;
  private queue: GameState[] = [];
  private timer: ReturnType<typeof setTimeout> | undefined;
  /** Until then, the last thing shown is still going on. */
  private busyUntil = 0;
  private fast = false;

  constructor(private onShow: (state: GameState) => void) {}

  receive(state: GameState) {
    const { shown } = this;
    if (!shown || shown.meta?.matchId !== state.meta?.matchId) {
      this.fast = false;
      return this.jump(state);
    }
    // While dice are thrown, the stage itself catches up with the rolls.
    if (inPreGame(state)) return this.show(state);
    if (inPreGame(shown)) {
      this.queue.push(state);
      if (shown.meta?.rollPending) this.show(settle(shown));
      return;
    }
    const last = this.queue[this.queue.length - 1] ?? shown;
    if (!follows(last, state)) return this.jump(state);
    this.queue.push(state);
    this.next();
  }

  /** The player has seen the order: the match can begin. */
  begin() {
    const { shown } = this;
    if (!shown || shown.meta?.rollPending || !inPreGame(shown)) return;
    this.busyUntil = Date.now() + DEAL_MS;
    this.show(reducer(shown, { type: 'MARK_ROLL_SHOWN' }));
    this.next();
  }

  /** The player's own move, if it can be sent. */
  act(action: Action, send: () => boolean) {
    const { shown } = this;
    if (!shown || this.queue.length) return;
    const next = reducer(shown, action);
    if (next !== shown && send()) this.advance(next);
  }

  hurry() {
    this.fast = true;
    this.busyUntil = 0;
    clearTimeout(this.timer);
    this.timer = undefined;
    this.next();
  }

  stop() {
    clearTimeout(this.timer);
    this.timer = undefined;
  }

  private show(state: GameState) {
    this.shown = state;
    this.onShow(state);
  }

  private jump(state: GameState) {
    this.stop();
    this.queue = [];
    this.busyUntil = 0;
    this.show(state);
  }

  /** Shows a move or a pass, and gives it its time. */
  private advance(state: GameState) {
    const before = this.shown!;
    const out = state.players.some(
      (p, i) => before.players[i].active && !p.active,
    );
    const flew = state.history.length > before.history.length;
    this.busyUntil =
      Date.now() +
      (this.fast ? FAST_MS : (flew ? FLIGHT_MS : 0) + (out ? CALL_MS : 0));
    this.show(state);
  }

  private next() {
    const { shown, queue } = this;
    if (this.timer !== undefined || !shown || inPreGame(shown)) return;
    // What is already on the board, such as the player's own move.
    while (queue.length && progress(queue[0]) === progress(shown)) {
      const same = withPlayersOf(this.shown!, queue.shift()!);
      if (same !== this.shown) this.show(same);
    }
    if (!queue.length) return;
    const { current, players } = this.shown!;
    const think = players[current].isBot && !this.fast ? THINK_MS : 0;
    this.timer = setTimeout(
      () => {
        this.timer = undefined;
        this.advance(this.queue.shift()!);
        this.next();
      },
      Math.max(0, this.busyUntil - Date.now()) + think,
    );
  }
}
