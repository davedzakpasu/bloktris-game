import React, { useEffect, useRef } from 'react';
import { useGame } from '../../GameProvider';
import { rollValue } from '../../state/turnOrder';
import type { PlayerId } from '../../types';
import { DiceRollOverlay } from '../diceRoll/DiceRollOverlay';

/** How long a landed die stays on screen before the next step. */
const READ_MS = 1100;

/** "a bot", "2 bots", "Player 2", "Player 2 and Player 4"… */
function tiedWith(others: PlayerId[], isBot: (seat: PlayerId) => boolean) {
  if (others.every(isBot))
    return others.length === 1 ? 'a bot' : `${others.length} bots`;
  const names = others.map((seat) => `Player ${seat + 1}`);
  const last = names.pop();
  return names.length ? `${names.join(', ')} and ${last}` : `${last}`;
}

/**
 * The pre-game dice roll that decides turn order. Each human in
 * `meta.rollQueue` is prompted to roll; those who tie are queued and prompted
 * again (bots roll silently). Then the order is shown once, and dismissing it
 * dispatches MARK_ROLL_SHOWN, which starts the match.
 *
 * Returns whether an overlay is up (the match can't be played meanwhile) and
 * the overlay element to render. With `onExitHome`, the overlay also offers a
 * way back to the menu, which restores any match the new one would replace.
 */
export function useDiceRollFlow(
  onResultsDismissed: () => void,
  onExitHome?: () => void,
) {
  const { state, dispatch } = useGame();
  const { meta, players } = state;
  const rolls = meta?.rolls ?? [];
  const roller = meta?.rollPending ? meta.rollQueue?.[0] : undefined;
  const showResults =
    !meta?.rollPending && !!meta?.lastRoll && !meta.showedRollOnce;

  // Leaving mid-roll must not roll for the next match.
  const pendingRoll = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(pendingRoll.current), []);

  const isBot = (seat: PlayerId) => players[seat].isBot;
  const vsBots = players.some((p) => p.isBot);
  // How a seat is named on the dice screens: "You"/"Bot" against bots,
  // P1–P4 in hot-seat. `seat` is the original (pre-roll) seat.
  const seatLabel = (seat: PlayerId) =>
    vsBots ? (isBot(seat) ? 'Bot' : 'You') : `P${seat + 1}`;

  const onCancel =
    onExitHome &&
    (() => {
      dispatch({ type: 'CANCEL_ROLL' });
      onExitHome();
    });

  let overlay: React.ReactElement | null = null;
  if (roller !== undefined) {
    const round = rolls[roller].length;
    const group = meta?.ties?.find((g) => g.includes(roller));
    overlay = (
      <DiceRollOverlay
        visible
        onCancel={onCancel}
        mode="prompt"
        rollKey={`${roller}-${round}`}
        rollerLabel={vsBots ? 'You' : `Player ${roller + 1}`}
        rollValue={rollValue(meta?.rngSeed, roller, false, round)}
        tie={
          group && {
            value: rolls[roller][round - 1],
            withWhom: tiedWith(
              group.filter((s) => s !== roller),
              isBot,
            ),
          }
        }
        partial={players.map(({ id }) => {
          const tied = !!meta?.ties?.some((g) => g.includes(id));
          return {
            seat: id + 1,
            label: seatLabel(id),
            // Tied bots have already rolled again; that shows in the results.
            rolls: tied && isBot(id) ? rolls[id].slice(0, -1) : rolls[id],
            tied: !!group?.includes(id),
          };
        })}
        onRoll={() => {
          pendingRoll.current = setTimeout(
            () => dispatch({ type: 'HUMAN_ROLL' }),
            READ_MS,
          );
        }}
      />
    );
  } else if (showResults) {
    overlay = (
      <DiceRollOverlay
        visible
        onCancel={onCancel}
        mode="result"
        rolls={meta.lastRoll!.map((row, i) => ({
          ...row,
          who: meta.order && seatLabel(meta.order[i]),
        }))}
        onDone={() => {
          dispatch({ type: 'MARK_ROLL_SHOWN' });
          onResultsDismissed();
        }}
      />
    );
  }

  return { preGameOverlayUp: !!meta?.rollPending || showResults, overlay };
}
