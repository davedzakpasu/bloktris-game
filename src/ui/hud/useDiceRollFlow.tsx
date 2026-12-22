import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useGame } from '../../GameProvider';
import { humanRollValue } from '../../state/reducer';
import type { PlayerId } from '../../types';
import { DiceRollOverlay } from '../diceRoll/DiceRollOverlay';

const NO_SEATS: PlayerId[] = [];

/**
 * The pre-game dice roll that decides turn order, in three phases:
 * 1. humanPrompt: each human taps to roll (the reducer queues them in
 *    `meta.rollQueue`);
 * 2. botShowcase: bots' rolls are revealed one by one (`meta.botQueue`);
 * 3. finalResults: the order is shown once; dismissing it dispatches
 *    MARK_ROLL_SHOWN, which starts the match.
 *
 * Returns whether any of these overlays is up (the match can't be played
 * meanwhile) and the overlay element to render.
 */
export function useDiceRollFlow(onResultsDismissed: () => void) {
  const { state, dispatch } = useGame();

  const rollPending = !!state.meta?.rollPending;
  const rollQueue = state.meta?.rollQueue ?? NO_SEATS;
  const botQueue = state.meta?.botQueue ?? NO_SEATS;
  const nextRollerId = rollQueue[0];

  const [botShowcaseSeat, setBotShowcaseSeat] = useState<PlayerId | null>(null);
  // one-time guard so the showcase can't restart while results are open
  const showcaseStartedRef = useRef(false);
  const [showRollResults, setShowRollResults] = useState(false);
  // Human roll "freeze": blocks tap-spam and keeps the prompt up while the
  // value is revealed.
  const [rollFreezeSeat, setRollFreezeSeat] = useState<number | null>(null);

  const botsInMatch = useMemo(
    () => state.players.some((p) => p.isBot),
    [state.players],
  );
  const humans = state.players.filter((p) => !p.isBot).length;
  // How a seat is named on the dice screens: "You"/"Bot" against bots,
  // P1–P4 in hot-seat. `seat` is the original (pre-roll) seat.
  const seatLabel = (seat: number, isBot: boolean) =>
    humans === 1 ? (isBot ? 'Bot' : 'You') : `P${seat + 1}`;

  const overlaySeatId = rollFreezeSeat ?? botShowcaseSeat ?? nextRollerId;
  const nextRollerLabel =
    overlaySeatId != null
      ? (() => {
          if (botShowcaseSeat !== null) return `Bot ${overlaySeatId + 1}`;
          return humans === 1 ? 'You' : `Player ${overlaySeatId + 1}`;
        })()
      : undefined;

  const currentRollValue =
    overlaySeatId != null
      ? (state.meta?.rolls?.find((r) => r.id === overlaySeatId)?.value ?? null)
      : null;

  const rollsSorted = useMemo(
    () => (state.meta?.rolls ?? []).slice().sort((a, b) => a.id - b.id),
    [state.meta?.rolls],
  );

  // Chips while HUMANS are rolling: hide bots after the last human has rolled
  const partialHuman = useMemo(() => {
    const maskBotsNow =
      botsInMatch && !rollPending && !state.meta?.showedRollOnce;
    return rollsSorted.map((r) => ({
      seat: r.id + 1,
      label: seatLabel(r.id, state.players[r.id].isBot),
      value: maskBotsNow && state.players[r.id].isBot ? null : r.value,
    }));
  }, [
    botsInMatch,
    rollsSorted,
    state.players,
    rollPending,
    state.meta?.showedRollOnce,
  ]);

  // Chips during the BOT SHOWCASE: reveal up to the current showcased bot
  const partialBot = useMemo(
    () =>
      rollsSorted.map((r) => ({
        seat: r.id + 1,
        label: seatLabel(r.id, state.players[r.id].isBot),
        value:
          state.players[r.id].isBot && botQueue.includes(r.id) ? null : r.value,
      })),
    [rollsSorted, state.players, botQueue],
  );

  // Start the bot showcase exactly once when the reducer publishes a botQueue
  useEffect(() => {
    if (rollPending || !botsInMatch || showRollResults) return;
    if (showcaseStartedRef.current || botQueue.length === 0) return;
    showcaseStartedRef.current = true;
    setBotShowcaseSeat(botQueue[0]);
  }, [rollPending, botsInMatch, showRollResults, botQueue]);

  // Follow the bot queue; once it empties, show the results
  useEffect(() => {
    if (!showcaseStartedRef.current) return;
    if (botQueue.length === 0) {
      setBotShowcaseSeat(null);
      setShowRollResults(true);
    } else if (botShowcaseSeat !== botQueue[0]) setBotShowcaseSeat(botQueue[0]);
  }, [botQueue, botShowcaseSeat]);

  // Unfreeze when the head of the roll queue moves past the frozen seat
  useEffect(() => {
    if (rollFreezeSeat == null) return;
    if (rollQueue[0] !== rollFreezeSeat) setRollFreezeSeat(null);
  }, [rollQueue, rollFreezeSeat]);

  // A new roll phase (or a new match) begins
  useEffect(() => {
    if (rollPending) {
      showcaseStartedRef.current = false;
      setBotShowcaseSeat(null);
      setShowRollResults(false);
    }
  }, [rollPending, state.meta?.matchId]);

  // After the roll resolves, show results once. HUMAN_ROLL fills in bot rolls
  // itself, so this must fire with or without bots; otherwise
  // MARK_ROLL_SHOWN is never dispatched and the match never starts.
  useEffect(() => {
    if (
      !rollPending &&
      botShowcaseSeat === null &&
      state.meta?.lastRoll &&
      !state.meta?.showedRollOnce
    ) {
      setShowRollResults(true);
    }
  }, [
    rollPending,
    botShowcaseSeat,
    state.meta?.lastRoll,
    state.meta?.showedRollOnce,
  ]);

  const dismissRollResults = () => {
    setShowRollResults(false);
    dispatch({ type: 'MARK_ROLL_SHOWN' });
    showcaseStartedRef.current = false;
    onResultsDismissed();
  };

  const preGameOverlayUp =
    rollPending ||
    botShowcaseSeat !== null ||
    (!!state.meta?.lastRoll && !state.meta?.showedRollOnce);

  // Phase-aware key so human→bot transitions always remount the prompt
  const phaseKey =
    (rollPending && nextRollerLabel && 'human') ||
    (botShowcaseSeat !== null && 'bot') ||
    (showRollResults && state.meta?.lastRoll && 'result') ||
    'none';
  const rollerKey = `${phaseKey}:${overlaySeatId ?? -1}`;
  const visible = rollPending || showRollResults;

  // Who ended up with the i-th colour. Before MARK_ROLL_SHOWN re-seats
  // players, `meta.order` maps colour → original seat; when bots rolled last
  // the reducer re-seats at once and `meta.rolls` is already in colour order.
  const whoGotColor = (i: number) => {
    const order = state.meta?.order;
    const seat = order ? order[i] : state.meta?.rolls?.[i]?.id;
    const player = order ? state.players[order[i]] : state.players[i];
    return seat == null || !player ? undefined : seatLabel(seat, player.isBot);
  };

  // The first roll of whoever got the i-th colour, if they tied and re-rolled.
  const tiedOn = (i: number) => {
    const seat = state.meta?.order?.[i];
    return seat == null ? undefined : state.meta?.tieBreaks?.[seat]?.from;
  };

  // Exactly one overlay at a time, to prevent double mounts.
  let overlay: React.ReactElement | null = null;
  if (rollPending && nextRollerLabel) {
    // Lock the button while frozen, or until the queue head advances.
    const lock =
      rollFreezeSeat != null ||
      (rollPending && nextRollerId === rollFreezeSeat) ||
      nextRollerId == null;
    overlay = (
      <DiceRollOverlay
        visible={visible}
        key={`overlay-human-${overlaySeatId ?? -1}`}
        mode="prompt"
        rollerLabel={nextRollerLabel}
        onRoll={() => {
          const justRolled = nextRollerId;
          if (justRolled == null) return;
          setRollFreezeSeat(justRolled);
          setTimeout(() => {
            dispatch({ type: 'HUMAN_ROLL' });
            setTimeout(() => setRollFreezeSeat(null), 1500);
          }, 900);
        }}
        // The seat on screen, not the queue's head: they differ for a moment
        // after a roll is recorded.
        rollValue={
          overlaySeatId == null
            ? undefined
            : humanRollValue(state.meta?.rngSeed, overlaySeatId as PlayerId)
        }
        revealedValue={currentRollValue}
        partial={partialHuman}
        rollerKey={rollerKey}
        lockRollButton={lock}
      />
    );
  } else if (botShowcaseSeat !== null) {
    const seat = botShowcaseSeat;
    overlay = (
      <DiceRollOverlay
        visible={visible}
        mode="prompt"
        rollerLabel={`Bot ${seat + 1}`}
        autoPlay
        revealedValue={
          state.meta?.rolls?.find((r) => r.id === seat)?.value ?? null
        }
        partial={partialBot}
        rollerKey={rollerKey}
        onAutoDone={() => dispatch({ type: 'BOT_ROLL', pid: seat })}
      />
    );
  } else if (showRollResults && state.meta?.lastRoll) {
    overlay = (
      <DiceRollOverlay
        visible={visible}
        key="overlay-result"
        mode="result"
        rolls={state.meta.lastRoll.map((row, i) => ({
          ...row,
          who: whoGotColor(i),
          tiedOn: tiedOn(i),
        }))}
        onDone={dismissRollResults}
      />
    );
  }

  return { preGameOverlayUp, overlay };
}
