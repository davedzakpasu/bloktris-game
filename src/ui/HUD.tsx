import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  Animated,
  GestureResponderEvent,
  Platform,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { BOARD_SIZE } from '../constants';
import { useGame } from '../GameProvider';
import { hapticInvalid, hapticPlace } from '../haptics';
import { useReducedMotion } from '../helpers/useReducedMotion';
import { forgetInvitation } from '../online/invite';
import { clearMatch } from '../persist';
import { stuckPieces } from '../placements';
import { getSettings } from '../settings';
import {
  playInvalid,
  playOut,
  playPlace,
  playStart,
  playTurn,
  playWin,
} from '../sfx';
import type { Coord, PieceId, PlacedPiece, PlayerId, Shape } from '../types';
import { Board } from './Board';
import { FLIGHT_MS } from './board/flights';
import { playerName } from './colors';
import { Confetti } from './Confetti';
import { DiceStage } from './diceRoll/DiceStage';
import { RollPanel } from './diceRoll/RollPanel';
import { HelpModal } from './HelpModal';
import { ConfirmModal } from './hud/ConfirmModal';
import { buttonsArrive, CornerPulse, trayArrives, useDeal } from './hud/deal';
import { MatchEnd } from './hud/MatchEnd';
import { MatchHeader } from './hud/MatchHeader';
import { MatchMode } from './hud/MatchMode';
import { MoveCall } from './hud/MoveCall';
import { OutCall } from './hud/OutCall';
import { PlayerPlates } from './hud/PlayerPlates';
import { describeResult } from './hud/results';
import { COLUMN_GAP, MIN_CELL, useBoardLayout } from './hud/useBoardLayout';
import { useBotTurns } from './hud/useBotTurns';
import { useDiceRollFlow } from './hud/useDiceRollFlow';
import { useExitGuard } from './hud/useExitGuard';
import { markHelpSeen, useFirstRunHelp } from './hud/useFirstRunHelp';
import { useHeldPiece } from './hud/useHeldPiece';
import { useKeyboardShortcuts } from './hud/useKeyboardShortcuts';
import { useOuts } from './hud/useOuts';
import { dragLift, ghostTopLeft } from './hudUtils';
import { FlipIcon } from './icons/iconsFlip';
import { RotateIcon } from './icons/icons';
import { LinkButton } from './LinkButton';
import { SettingsModal } from './SettingsModal';
import { Table } from './Table';
import { usePalette } from './theme';
import { TileButton } from './TileButton';
import { Tray } from './Tray';

/** The last piece is seen on the board before the result comes up. */
const END_PAUSE_MS = 500;
const NO_PIECES: PieceId[] = [];

/**
 * The game screen: wires the board, the tray and the controls to the game
 * state. Bot turns, the held piece, the dice roll, leaving and keyboard
 * shortcuts live in hooks under ./hud.
 */
export const HUD: React.FC<{ onExitHome?: () => void }> = ({ onExitHome }) => {
  const { state, dispatch, online } = useGame();
  const pal = usePalette();
  const reduceMotion = useReducedMotion();
  const matchId = state.meta?.matchId;

  const [helpOpen, setHelpOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  /** Something to read or set: the bots and the keys wait. */
  const reading = helpOpen || settingsOpen;
  const [confirmPassOpen, setConfirmPassOpen] = useState(false);
  /** The player is out and went straight to the result. */
  const [skipping, setSkipping] = useState(false);
  /** A line that stays until the player does something else. */
  const [note, setNote] = useState('');

  const layout = useBoardLayout();
  const { isWide, cell, rim, onBoardAreaLayout } = layout;
  /** Room beside the board for the large plates and result. */
  const roomy = isWide && !layout.low;

  const { confirmExitOpen, requestExit, confirmExit, cancelExit } =
    useExitGuard(state, online ? online.leave : onExitHome, !!online);
  const dice = useDiceRollFlow({
    still: !!reduceMotion,
    blocked: reading || confirmExitOpen,
    onStart: playStart,
    onLeave: online ? requestExit : onExitHome,
  });
  const { deal, dealing } = useDeal(!!dice, !!reduceMotion);

  // A match under way eases in when it opens. A new one is there at once: the
  // empty board the home camera moved over, with the dice on it.
  const introA = useRef(new Animated.Value(dice ? 1 : 0)).current;
  useEffect(() => {
    if (dice) return;
    Animated.timing(introA, {
      toValue: 1,
      duration: 420,
      useNativeDriver: Platform.OS !== 'web',
    }).start();
  }, []);

  // ---------- who plays ----------
  const cur = state.players[state.current];
  const isVsBots = !online && state.players.some((p) => p.isBot);
  /** The one person at this device; nobody in particular on a shared one. */
  const you: PlayerId | null = online
    ? online.you
    : isVsBots
      ? (state.players.find((p) => !p.isBot)?.id ?? null)
      : null;
  /** Their pieces come from their corner, not from a hand at this device. */
  const isRemote = (id: PlayerId) =>
    online ? id !== online.you : !!state.players[id]?.isBot;
  /** Whose pieces are in the tray. */
  const me = you ?? state.current;
  const mine = state.players[me];
  const live = !dice && !state.winnerIds;
  const playing = live && !!mine?.active;
  const myTurn = playing && state.current === me;
  const cutOff = !!online && !online.connected;
  const animate = reduceMotion === false && !skipping;

  // Until a piece from elsewhere is down it is still their turn on screen.
  const [landed, setLanded] = useState(state.history.length);
  const last = state.history[state.history.length - 1];
  const inAir =
    animate && state.history.length > landed && isRemote(last.player)
      ? last.player
      : null;
  const shown = inAir ?? state.current;
  // Their count and "Out" wait for it too.
  const seen = useRef(state);
  if (inAir === null) seen.current = state;

  const { outs, calling } = useOuts(state, live, inAir === null);
  useBotTurns(state, dispatch, {
    fast: skipping,
    calling,
    paused: reading || dealing || !!online, // online, the server plays them
  });
  useEffect(() => {
    setSkipping(false);
    setNote('');
    setLanded(state.history.length);
  }, [matchId]);
  useEffect(() => {
    if (outs.length && !skipping) playOut();
  }, [outs]);

  useEffect(() => setNote(''), [state.current]);

  // ---------- the held piece ----------
  const hand = useHeldPiece(state, me, playing);
  const { held, corners, legal, pick, drop, moveTo, toCorner } = hand;
  const stuck = useMemo(
    () => (live && state.players[me] ? stuckPieces(state, me) : NO_PIECES),
    [live, state.players, state.board, me],
  );
  const ghost = useMemo(
    () => held && { shape: held.shape, at: held.at },
    [held],
  );
  // While a bot plays, only the corners for the piece being lined up show.
  const hints = held || myTurn ? corners : undefined;

  const place = () => {
    // Lined up for the next turn, or nowhere to send it.
    if (!held || (legal && (!myTurn || cutOff))) return;
    if (!legal) {
      playInvalid();
      hapticInvalid();
      return;
    }
    dispatch({ type: 'PLACE', pid: me, ...held });
    setNote('');
    drop();
  };

  // The board and the tray are memoized, so they get callbacks that stay the
  // same and look up what is current.
  const latest = useRef({
    place,
    held,
    legal,
    stuck,
    playing,
    cell,
    skipping,
    moves: state.history.length,
  });
  latest.current = {
    place,
    held,
    legal,
    stuck,
    playing,
    cell,
    skipping,
    moves: state.history.length,
  };

  const onGhostConfirm = useCallback(
    (point: Coord) => {
      const { legal: ok, place: put } = latest.current;
      if (ok || !toCorner(point)) put();
    },
    [toCorner],
  );
  const onPick = useCallback(
    (id: PieceId, shape: Shape) => {
      const now = latest.current;
      if (!now.playing) return;
      if (now.stuck.includes(id)) {
        playInvalid();
        setNote('That piece fits nowhere any more.');
        return;
      }
      setNote('');
      pick(id, shape);
    },
    [pick],
  );

  // A piece pulled out of the tray follows the finger over the board.
  const cells = useRef<React.ComponentRef<typeof View>>(null);
  const origin = useRef<Coord | null>(null);
  const measureBoard = () =>
    cells.current?.measure((_x, _y, _w, _h, x, y) => {
      origin.current = { x: x + rim, y: y + rim };
    });
  const onDrag = useCallback(
    ({ pageX, pageY }: { pageX: number; pageY: number }, touch: boolean) => {
      const { held: h, cell: c } = latest.current;
      const o = origin.current;
      if (!h || !o) return;
      const lift = touch ? dragLift(h.shape, c) : 0;
      moveTo(ghostTopLeft(h.shape, pageX - o.x, pageY - o.y - lift, c));
    },
    [moveTo],
  );

  const onLand = useCallback((move: PlacedPiece) => {
    setLanded(latest.current.moves);
    if (latest.current.skipping) return;
    playPlace();
    if (!isRemoteRef.current(move.player)) hapticPlace();
  }, []);
  const isRemoteRef = useRef(isRemote);
  isRemoteRef.current = isRemote;

  // A chime when the others are done.
  const called = myTurn && inAir === null;
  const wasMyTurn = useRef(called);
  useEffect(() => {
    if (called && !wasMyTurn.current && you !== null && state.history.length)
      playTurn();
    wasMyTurn.current = called;
  }, [called]);

  // With a dialog open, keys such as Enter belong to its buttons.
  useKeyboardShortcuts({
    enabled: playing && !reading && !confirmExitOpen && !confirmPassOpen,
    hasPiece: !!held,
    hasGhost: !!held,
    onRotate: hand.rotate,
    onFlip: hand.flip,
    onPlace: place,
    onCancel: drop,
    onMove: hand.nudge,
  });

  // Passing is permanent (the player is out for the rest of the match), so it
  // asks first.
  const confirmPass = () => {
    setConfirmPassOpen(false);
    if (!myTurn || cutOff) return;
    drop();
    dispatch({ type: 'SKIP', pid: me });
  };

  // ---------- the end ----------
  const [ended, setEnded] = useState(!!state.winnerIds);
  useEffect(() => {
    const finish = () => {
      setEnded(true);
      if (you === null || describeResult(state, you).won) playWin();
    };
    if (!state.winnerIds) {
      setEnded(false);
    } else if (!ended) {
      if (!animate) finish();
      else {
        const t = setTimeout(finish, FLIGHT_MS + END_PAUSE_MS);
        return () => clearTimeout(t);
      }
    }
  }, [state.winnerIds]);

  // No party for losing to a bot.
  const party =
    ended &&
    reduceMotion === false &&
    !!state.winnerIds &&
    (you === null || state.winnerIds.includes(you));

  const height = ended ? layout.resultHeight : layout.hudHeight;

  const forget = async () => {
    try {
      await clearMatch();
    } catch (e) {
      console.debug('[HUD] clearMatch failed:', e);
    }
  };
  const rematch = async () => {
    await forget();
    dispatch({
      type: 'START',
      humans: isVsBots ? 1 : 4,
      botLevel: getSettings().botLevel,
      names: state.players.map((p) => p.name ?? ''),
    });
  };
  // Online that is the room, for another match or more people.
  const goHome = online
    ? onExitHome
    : onExitHome
      ? async () => {
          await forget();
          onExitHome();
        }
      : undefined;

  // A link to another room, tapped during this match: ask before leaving it.
  // After the match, the room asks.
  const invited = online?.invited;
  useEffect(() => {
    if (!invited) return;
    setHelpOpen(false);
    setSettingsOpen(false);
    setConfirmPassOpen(false);
    if (state.winnerIds) goHome?.();
    else requestExit();
  }, [invited]);
  const stay = () => {
    cancelExit();
    if (invited) forgetInvitation();
  };

  // Web: stop the page scrolling behind overlays.
  const anyOverlayUp = confirmExitOpen || confirmPassOpen;
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = anyOverlayUp ? 'hidden' : prev;
    return () => {
      document.body.style.overflow = prev;
    };
  }, [anyOverlayUp]);

  // First game on this device: explain the rules once the match is live.
  useFirstRunHelp(live && !dealing, () => setHelpOpen(true));
  const closeHelp = () => {
    setHelpOpen(false);
    markHelpSeen();
  };

  // ---------- words ----------
  const title =
    dice || !cur
      ? 'Who goes first?'
      : state.winnerIds
        ? 'Final scores'
        : shown === you
          ? 'Your turn'
          : `${playerName(state.players[shown])}’s turn`;
  const hint = () => {
    if (!live) return '';
    if (cutOff) return 'Connection lost. Trying again…';
    if (online?.away.includes(shown) && !state.players[shown].isBot)
      return `${playerName(state.players[shown])} is away. A bot steps in if they don’t come back.`;
    if (!mine?.active)
      return !onlyBots
        ? 'You are out. The others play on.'
        : 'You are out. The bots play on.';
    if (held) {
      if (legal)
        return myTurn
          ? isWide
            ? 'Click to put it down.'
            : 'Tap the piece to put it down.'
          : 'Ready for your next turn.';
      return corners.length
        ? 'It doesn’t fit there. Try one of the rings.'
        : 'It fits nowhere any more.';
    }
    if (note) return note;
    return myTurn
      ? 'Lift a piece from the tray.'
      : 'You can line up your next piece now.';
  };

  const introStyle = {
    opacity: introA,
    transform: [
      {
        scale: introA.interpolate({
          inputRange: [0, 1],
          outputRange: [0.96, 1],
        }),
      },
    ],
  };

  const botLevel = state.players.some((p) => p.isBot)
    ? (state.meta?.botLevel ?? 'normal')
    : null;
  // A bot may have ended the match for the player, while they were away.
  const people =
    online &&
    state.players.filter((p) => !p.isBot || p.id === online.you).length;
  const mode = { botLevel, people };
  /** Nobody else is left to watch, so what remains can go quickly. */
  const onlyBots = state.players.every((p) => p.isBot || !p.active);
  const top = (
    <>
      <MatchHeader
        title={title}
        player={live ? shown : undefined}
        mode={!dice && <MatchMode small {...mode} />}
        wide={isWide}
        tight={layout.tight}
        low={layout.low}
        onHelp={() => setHelpOpen(true)}
        onSettings={() => setSettingsOpen(true)}
        leaveLabel={online && ended ? 'Back to the room' : undefined}
        onLeave={dice?.cancel ?? (ended && goHome ? goHome : requestExit)}
      />
      {/* Phones keep the room for them, so the board stays where it is. */}
      {!ended && !(dice && isWide) && (
        <View>
          <PlayerPlates
            state={seen.current}
            you={you}
            away={online?.away}
            turn={live && !dealing ? shown : null}
            wide={roomy}
            tight={!roomy && layout.tight}
            hidden={!!dice}
            deal={deal}
          />
          {dice && (
            <View style={[StyleSheet.absoluteFill, styles.mode]}>
              <MatchMode {...mode} />
            </View>
          )}
        </View>
      )}
      {dice && isWide && <MatchMode {...mode} />}
    </>
  );
  const controls = (
    <>
      <Animated.View style={[styles.hintRow, trayArrives(deal, isWide)]}>
        <Text
          accessibilityLiveRegion="polite"
          style={[styles.hint, { color: pal.quiet }]}
        >
          {hint()}
        </Text>
        {held ? (
          <LinkButton label="Put it back" onPress={drop} />
        ) : (
          myTurn &&
          !cutOff && (
            <LinkButton
              label="Pass"
              hint="Sit out the rest of the match"
              onPress={() => setConfirmPassOpen(true)}
            />
          )
        )}
      </Animated.View>
      <Animated.View
        style={[isWide && styles.trayWide, trayArrives(deal, isWide)]}
      >
        <Tray
          player={me}
          // Before the roll nobody has a colour yet.
          pieces={(!dice && mine?.remaining) || NO_PIECES}
          stuck={stuck}
          heldId={held?.pieceId ?? null}
          layout={isWide ? 'grid' : layout.short ? 1 : 2}
          low={layout.low}
          onPick={onPick}
          onPutBack={drop}
          onDrag={onDrag}
          deal={deal}
        />
      </Animated.View>
      <Animated.View style={[styles.buttons, buttonsArrive(deal, isWide)]}>
        {live && !mine?.active && !onlyBots ? (
          <TileButton label="Leave the match" onPress={requestExit} />
        ) : live && !mine?.active ? (
          <TileButton
            label={skipping ? 'Playing it out…' : 'Skip to the result'}
            disabled={skipping}
            onPress={() => {
              setSkipping(true);
              online?.hurry();
            }}
          />
        ) : (
          <>
            <TileButton
              label="Rotate"
              disabled={!held}
              icon={
                layout.tight
                  ? undefined // the word needs the room
                  : (color) => <RotateIcon size={20} color={color} />
              }
              onPress={hand.rotate}
            />
            <TileButton
              label="Flip"
              disabled={!held}
              icon={
                layout.tight
                  ? undefined // the word needs the room
                  : (color) => <FlipIcon size={20} color={color} />
              }
              onPress={hand.flip}
            />
            <TileButton
              primary
              grow={1.35}
              label="Place"
              disabled={!legal || !myTurn || cutOff}
              onPress={place}
            />
          </>
        )}
      </Animated.View>
    </>
  );

  return (
    <View
      style={[
        styles.screen,
        layout.low && styles.low,
        isWide && styles.screenWide,
        layout.padding,
        { height },
      ]}
      onStartShouldSetResponderCapture={(e: GestureResponderEvent) => {
        // Know where the board is before a piece can be pulled over it.
        if (e.nativeEvent) measureBoard();
        return false;
      }}
    >
      <MoveCall
        key={matchId}
        state={seen.current}
        you={you}
        silent={skipping}
      />
      <View style={styles.table}>
        <Table width={layout.width} height={height} />
      </View>
      {!isWide && (
        <View style={[styles.stack, layout.low && styles.low]}>{top}</View>
      )}
      {/* The board takes whatever space is left; useBoardLayout fits it. */}
      <View
        style={[styles.boardArea, !isWide && styles.boardAreaNarrow]}
        onLayout={onBoardAreaLayout}
      >
        <Animated.View style={introStyle}>
          <View ref={cells} collapsable={false}>
            <Board
              cellSize={cell}
              rim={rim}
              me={me}
              ghost={ghost}
              onGhostMove={moveTo}
              onGhostConfirm={onGhostConfirm}
              onSpot={toCorner}
              hints={hints}
              animate={animate}
              onLand={onLand}
              winners={ended ? state.winnerIds : null}
              party={party}
            />
            {dealing && live && !reduceMotion && (
              <View style={[styles.dice, { left: rim, top: rim }]}>
                <CornerPulse deal={deal} player={me} cell={cell} />
              </View>
            )}
            {dice && (
              <View style={[styles.dice, { left: rim, top: rim }]}>
                <DiceStage
                  key={matchId}
                  size={cell * BOARD_SIZE}
                  cell={cell}
                  {...dice.stage}
                />
              </View>
            )}
          </View>
          {!!outs.length && !skipping && live && (
            <OutCall key={outs.join()} outs={outs} you={you} still={!animate} />
          )}
        </Animated.View>
      </View>
      <View
        style={[
          styles.stack,
          isWide && [styles.side, { width: layout.sideWidth }],
          layout.low && styles.low,
          ended && styles.result,
        ]}
      >
        {isWide && top}
        {ended ? (
          <MatchEnd
            key={matchId}
            you={you}
            wide={roomy}
            animate={reduceMotion === false}
            party={party}
            onRematch={online ? online.rematch : rematch}
            onHome={goHome}
          />
        ) : dice && isWide ? (
          <RollPanel wide short={layout.low} {...dice.panel} />
        ) : dice ? (
          <View>
            {/* As above: the room the controls will take. */}
            <View
              aria-hidden
              importantForAccessibility="no-hide-descendants"
              style={[styles.later, layout.low && styles.low]}
            >
              {controls}
            </View>
            <View style={StyleSheet.absoluteFill}>
              <RollPanel wide={false} short={layout.short} {...dice.panel} />
            </View>
          </View>
        ) : (
          controls
        )}
      </View>

      {/* Over the board, behind the result. */}
      {party && (
        <View style={styles.party}>
          <Confetti count={120} />
        </View>
      )}

      <ConfirmModal
        open={confirmExitOpen}
        title={online ? 'Leave this match?' : 'Leave this game?'}
        message={
          online
            ? `${invited ? `You’re invited to room ${invited}. If you go, a` : 'A'} bot plays on for you, and you can’t come back to this match.`
            : 'Your match is saved. Resume it from the home screen.'
        }
        cancelLabel="Stay"
        confirmLabel={online ? 'Leave match' : 'Leave game'}
        onCancel={stay}
        onConfirm={confirmExit}
      />
      <ConfirmModal
        open={confirmPassOpen}
        title="Pass for the rest of the game?"
        message="You won't get another turn this match, and the pieces you still hold count against your score."
        cancelLabel="Keep playing"
        confirmLabel="Pass"
        confirmColor={pal.dangerFill}
        onCancel={() => setConfirmPassOpen(false)}
        onConfirm={confirmPass}
      />
      <HelpModal open={helpOpen} onClose={closeHelp} />
      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  boardArea: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    // Below this the board would be too small to use: let the page scroll.
    minHeight: MIN_CELL * (BOARD_SIZE + 1),
    zIndex: 2, // pieces fly in over the plates and the tray
  },
  // Nearly edge to edge: on a phone the width is what limits the board.
  boardAreaNarrow: { marginHorizontal: -6 },
  buttons: { flexDirection: 'row', gap: 10 },
  dice: { position: 'absolute' },
  hint: { flex: 1, fontSize: 15, lineHeight: 20 },
  hintRow: { alignItems: 'center', flexDirection: 'row', minHeight: 44 },
  later: { gap: 8, opacity: 0, pointerEvents: 'none' },
  low: { gap: 4 },
  mode: { alignItems: 'center', justifyContent: 'center' },
  party: { ...StyleSheet.absoluteFill, pointerEvents: 'none', zIndex: 3 },
  result: { zIndex: 4 },
  // No `flex: 1` here: its zero flex-basis would override the fixed height
  // the screen is given, and it would grow to its content (board area
  // included), so the board would never shrink to fit the window.
  screen: { gap: 8, overflow: 'hidden' },
  screenWide: { flexDirection: 'row', gap: COLUMN_GAP },
  side: { gap: 12 },
  stack: { gap: 8 },
  table: { left: 0, position: 'absolute', top: 0 },
  trayWide: { flex: 1 },
});
