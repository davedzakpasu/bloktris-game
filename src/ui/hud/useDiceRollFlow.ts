import { useEffect, useRef, useState } from 'react';
import { BackHandler, Platform } from 'react-native';
import { useGame } from '../../GameProvider';
import { rollValue } from '../../state/turnOrder';
import type { PlayerId } from '../../types';
import { colorName } from '../colors';
import {
  hop,
  throwDie,
  type DieFrame,
  type DieThrow,
} from '../diceRoll/dicePhysics';
import {
  frontOf,
  LEAVE_MS,
  restOf,
  type Clip,
  type StageDie,
} from '../diceRoll/DiceStage';
import type { RollWords } from '../diceRoll/RollPanel';
import { defaultName } from '../../names';
import { usePalette } from '../theme';

/** How long the dice lie there before the next step. */
const READ_MS = 700;
/** Frames between the dice of one throw. */
const STAGGER = 5;

const SEATS: PlayerId[] = [0, 1, 2, 3];
const NTH = ['1st', '2nd', '3rd', '4th'];
const CORNERS = ['top left', 'top right', 'bottom right', 'bottom left'];

const list = (names: string[]) =>
  names.length < 2
    ? names.join()
    : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;

/** What is on the table: how often each die was thrown, and where it lies. */
type OnTable = {
  matchId?: string;
  thrown: number[];
  /** In front of its player, ready to be thrown. */
  front: boolean[];
};
type Move = Clip & { matchId?: string; done: () => void };

/**
 * The pre-game dice roll that decides turn order, on the match's own board.
 * Each person in `meta.rollQueue` throws their die (the bots throw along);
 * those who tie get their dice back and throw again, and so do tied bots, by
 * themselves. Then everyone's place shows, and starting the match dispatches
 * MARK_ROLL_SHOWN.
 *
 * The rolls are known before a throw (`rollValue`), so this keeps count of
 * the ones that have been seen. Returns what to draw, or null when there is
 * nothing to roll.
 */
export function useDiceRollFlow({
  still,
  blocked,
  onStart,
  onExitHome,
}: {
  /** Reduced motion: the dice are just there. */
  still: boolean;
  /** A dialog is open: keys are not for the dice. */
  blocked: boolean;
  onStart: () => void;
  onExitHome?: () => void;
}) {
  const { state, dispatch } = useGame();
  const pal = usePalette();
  const { meta, players } = state;
  const matchId = meta?.matchId;
  const rolling = !!meta?.rollPending;
  const up = rolling || (!!meta?.lastRoll && !meta.showedRollOnce);

  const [kept, setTable] = useState<OnTable | null>(null);
  const table: OnTable =
    kept && kept.matchId === matchId
      ? kept
      : {
          matchId,
          thrown: SEATS.map(() => 0),
          front: SEATS.map(() => true),
        };
  const [move, setMove] = useState<Move | null>(null);
  const clip = move?.matchId === matchId ? move : null;
  // Kept with its match: a rematch's dice must never start out leaving, not
  // even for one render, or they fade out and stay gone.
  const [left, setLeft] = useState<string>();
  const leaving = left !== undefined && left === matchId;
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => {
    setMove(null);
    return () => clearTimeout(timer.current);
  }, [matchId]);

  // ---------- whose dice ----------
  const { thrown, front } = table;
  const rolls = meta?.rolls ?? SEATS.map(() => []);
  const queue = meta?.rollQueue ?? [];
  const isBot = (seat: PlayerId) => !!players[seat]?.isBot;
  const vsBots = players.some((p) => p.isBot);
  const nameOf = (seat: PlayerId) =>
    vsBots
      ? isBot(seat)
        ? `Bot ${seat}`
        : 'You'
      : (players[seat]?.name ?? defaultName(seat));

  /** Has to be thrown (again). */
  const due = (seat: PlayerId) =>
    thrown[seat] === 0 ||
    rolls[seat].length > thrown[seat] ||
    (queue.includes(seat) && rolls[seat].length === thrown[seat]);
  const back = SEATS.filter((s) => due(s) && !front[s]);
  const botsDue = SEATS.filter((s) => isBot(s) && due(s));
  /** The next person to throw; not once they have, until that is recorded. */
  const roller =
    rolling && queue.length && due(queue[0]) ? queue[0] : undefined;
  const settled = up && !rolling && !clip && !SEATS.some(due);
  const ready = up && roller !== undefined && !clip && !back.length;

  // A throw is worked out before it is made, so a waiting die is its first
  // frame.
  const throws = useRef(new Map<string, DieThrow>()).current;
  const throwOf = (seat: PlayerId, round: number) => {
    const key = `${matchId}-${seat}-${round}`;
    let t = throws.get(key);
    if (!t) {
      const value =
        rolls[seat][round] ??
        rollValue(meta?.rngSeed, seat, isBot(seat), round);
      t = throwDie(value, frontOf(seat), restOf(seat));
      throws.set(key, t);
    }
    return t;
  };
  const poseOf = (seat: PlayerId): DieFrame => {
    if (front[seat]) return throwOf(seat, thrown[seat]).frames[0];
    const { frames } = throwOf(seat, thrown[seat] - 1);
    return frames[frames.length - 1];
  };

  // ---------- moving them ----------
  const play = (parts: Clip['parts'], next: OnTable, then?: () => void) => {
    const done = () => {
      setMove(null);
      setTable(next);
      then?.();
    };
    if (still) done();
    else setMove({ matchId, parts, done });
  };
  const toss = (seats: PlayerId[], then?: () => void) =>
    play(
      seats.map((seat, i) => ({
        ...throwOf(seat, thrown[seat]),
        seat,
        delay: i * STAGGER,
      })),
      {
        matchId,
        thrown: thrown.map((n, s) =>
          seats.includes(s as PlayerId) ? n + 1 : n,
        ),
        front: front.map((f, s) => f && !seats.includes(s as PlayerId)),
      },
      then,
    );
  const roll = () => {
    if (!ready) return;
    toss([roller, ...botsDue], () => {
      timer.current = setTimeout(
        () => dispatch({ type: 'HUMAN_ROLL' }),
        READ_MS,
      );
    });
  };
  // Tied dice go back to their players, and tied bots throw by themselves.
  useEffect(() => {
    if (!up || clip) return;
    if (back.length) {
      const t = setTimeout(
        () =>
          play(
            back.map((seat) => ({
              seat,
              frames: hop(poseOf(seat), throwOf(seat, thrown[seat]).frames[0]),
              hits: [],
              delay: 0,
            })),
            {
              matchId,
              thrown,
              front: front.map((f, s) => f || due(s as PlayerId)),
            },
          ),
        READ_MS / 2,
      );
      return () => clearTimeout(t);
    }
    if (!rolling && botsDue.length) {
      const t = setTimeout(() => toss(botsDue), READ_MS);
      return () => clearTimeout(t);
    }
  }, [up, clip, back.join(), rolling, botsDue.join(), kept]);

  const start = () => {
    if (!settled || leaving) return;
    onStart();
    const go = () => dispatch({ type: 'MARK_ROLL_SHOWN' });
    if (still) {
      go();
      return;
    }
    setLeft(matchId);
    timer.current = setTimeout(go, LEAVE_MS);
  };
  const cancel =
    onExitHome &&
    (() => {
      dispatch({ type: 'CANCEL_ROLL' });
      onExitHome();
    });
  const next = ready ? roll : settled && !leaving ? start : undefined;

  // ---------- keys and Android's Back ----------
  const latest = useRef({ cancel, next, blocked });
  latest.current = { cancel, next, blocked };
  useEffect(() => {
    if (!up) return;
    if (Platform.OS === 'android') {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        latest.current.cancel?.();
        return !!latest.current.cancel;
      });
      return () => sub.remove();
    }
    if (Platform.OS !== 'web') return;
    const onKey = (e: KeyboardEvent) => {
      const now = latest.current;
      if (now.blocked || e.repeat) return;
      if (e.key === 'Escape') now.cancel?.();
      // A focused button gets its own Enter.
      else if (
        (e.key === 'Enter' || e.key === ' ') &&
        document.activeElement === document.body
      ) {
        e.preventDefault();
        now.next?.();
      }
    };
    // Before a dialog hears the key and closes, which would unblock us.
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [up]);

  if (!up) return null;

  // ---------- words ----------
  const words = (): RollWords => {
    const button = vsBots ? 'Roll the dice' : 'Roll the die';
    const [first, ...others] = meta.order ?? [];
    if (settled && first !== undefined) {
      const you = vsBots ? SEATS.find((s) => !isBot(s)) : undefined;
      const place = you === undefined ? 0 : meta.order!.indexOf(you);
      const color = colorName(meta.lastRoll![place].color);
      return {
        title:
          you === undefined
            ? `${nameOf(first)} goes first, as ${color}`
            : `You go ${place ? NTH[place] : 'first'}, as ${color}`,
        line:
          you === undefined
            ? `Then ${list(others.map(nameOf))}.`
            : `You start in the ${CORNERS[place]} corner.`,
        button: 'Start game',
      };
    }
    if (clip?.parts[0].hits.length)
      return { title: 'Rolling…', line: '', button };
    if (roller !== undefined) {
      const who = nameOf(roller);
      const tied = thrown[roller]
        ? meta.ties?.find((g) => g.includes(roller))
        : undefined;
      if (tied) {
        const others = list(tied.filter((s) => s !== roller).map(nameOf));
        const value = rolls[roller][thrown[roller] - 1];
        return {
          title: vsBots ? `You tied with ${others}` : `${who}, roll again`,
          line: vsBots
            ? `You each rolled a ${value}. Roll again: the higher one goes ahead.`
            : `You tied on ${value} with ${others}. The higher one goes ahead.`,
          button: 'Roll again',
        };
      }
      return {
        title: vsBots ? 'Roll for your turn' : `${who}, your roll`,
        line: 'The highest plays Blue and goes first, then Yellow, Red and Green.',
        button,
      };
    }
    if (!rolling && botsDue.length)
      return {
        title: `${list(botsDue.map(nameOf))} tied`,
        line: 'They roll again.',
        button: 'Start game',
      };
    // Just landed: the one who threw it is still first in the queue.
    const who = queue[0];
    return {
      title:
        who === undefined
          ? 'Rolling…'
          : `${nameOf(who)} rolled a ${rollValue(meta.rngSeed, who, false, thrown[who] - 1)}`,
      line: '',
      button,
    };
  };

  const dice = SEATS.map((seat): StageDie => {
    const name = nameOf(seat);

    const values = Array.from(
      { length: thrown[seat] },
      (_, round) =>
        rolls[seat][round] ?? rollValue(meta.rngSeed, seat, isBot(seat), round),
    );
    const place = settled && meta.order ? meta.order.indexOf(seat) : -1;
    const plays =
      place < 0
        ? undefined
        : `${colorName(meta.lastRoll![place].color)}, ${NTH[place]}`;
    return {
      name,
      bot: isBot(seat),
      plays,
      color: pal.player[place]?.ring,
      // The die shows a single roll; after a tie, the first ones count too.
      rolled:
        values.length > 1 || (values.length === 1 && due(seat))
          ? `Rolled ${values.join(', ')}`
          : undefined,
      label: [
        name,
        values.length && `rolled ${values.join(', then ')}`,
        plays && `plays ${plays}`,
      ]
        .filter(Boolean)
        .join(', '),
      pose: poseOf(seat),
      dim: rolling && !clip && front[seat] && !isBot(seat) && seat !== queue[0],
    };
  });

  return {
    stage: {
      dice,
      clip,
      leaving,
      onClipEnd: () => clip?.done(),
      onPress: ready ? roll : undefined,
    },
    panel: { ...words(), leaving, onPress: next, onCancel: cancel },
    cancel,
  };
}
