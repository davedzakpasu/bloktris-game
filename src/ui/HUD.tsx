import React, { useEffect, useState } from 'react';
import {
  Animated,
  BackHandler,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { botMove } from '../bots';
import { BOARD_SIZE } from '../constants';
import { useGame } from '../GameProvider';
import { shadow } from '../helpers/shadow';
import { clearMatch, saveMatch } from '../persist';
import { isLegalMove } from '../rules';
import type { PieceId, PlayerId, Shape } from '../types';
import { Board } from './Board';
import { BottomSheet } from './BottomSheet';
import { PaletteFab } from './buttons/PaletteFab';
import { Confetti } from './Confetti';
import { DiceRollOverlay } from './diceRoll/DiceRollOverlay';
import { HelpModal } from './HelpModal';
import { centerCellFor, firstLegalNear, flipH, rotate90 } from './hudUtils';
import { PlaceIcon, RotateIcon } from './icons/icons';
import { PlaceIconFilled, RotateIconFilled } from './icons/iconsFilled';
import { FlipIcon, FlipIconFilled } from './icons/iconsFlip';
import { PiecePalette } from './PiecePalette';
import { usePalette } from './theme';
import { TopBar } from './TopBar';

const MIN_CELL = 16;
const MAX_CELL = 34;
const RAIL_W_OPEN = 380;
const RAIL_W_CLOSED = 48;
const H_GAP = 16; // gap between board and rail in wide layout
const H_PAD = 24;

const COLORS = {
  white: '#fff',
  overlayDim: 'rgba(0,0,0,0.55)',
  disabled: '#9993',
  winnerBg: '#ffffff10',
  transparent: 'transparent',
} as const;

export const HUD: React.FC<{ onExitHome?: () => void }> = ({ onExitHome }) => {
  const { state, dispatch } = useGame();
  const pal = usePalette();
  const { width: vw, height: vh } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const isWide = Platform.OS === 'web' && vw >= 1024;
  // const TOPBAR_H = 48;
  const introA = React.useRef(new Animated.Value(0)).current;
  const [pending, setPending] = useState<{
    pieceId: PieceId;
    shape: Shape;
  } | null>(null);
  const [confettiOn, setConfettiOn] = useState(false);
  const [railOpen, setRailOpen] = useState(true); // ← collapsible rail
  const [sheetOpen, setSheetOpen] = useState(false);

  // ---- optional SFX without require() ----
  type SfxModule = {
    playStart?: () => void;
    playPlace?: () => void;
    playInvalid?: () => void;
  };
  const sfxRef = React.useRef<SfxModule | null>(null);

  useEffect(() => {
    let mounted = true;
    // Optional dependency (web/CI may not have native sound)
    import('../sfx')
      .then((mod) => {
        if (!mounted) return;
        sfxRef.current = mod;
      })
      .catch((err) => {
        // best-effort: sounds are optional
        console.debug('[HUD] sfx module unavailable:', err);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const playStart = () => sfxRef.current?.playStart?.();
  const playPlace = () => sfxRef.current?.playPlace?.();
  const playInvalid = () => sfxRef.current?.playInvalid?.();

  // === Responsive board sizing (width AND height clamps) ===
  const railW = isWide ? (railOpen ? RAIL_W_OPEN : RAIL_W_CLOSED) : 0;

  // width-driven cell size
  const availableW = isWide
    ? Math.max(240, vw - H_PAD * 2 - railW - H_GAP)
    : Math.max(240, vw - H_PAD * 2);
  const cellFromWidth = Math.floor(availableW / BOARD_SIZE);

  // height-driven cell size (subtract chrome above/below the board)
  const TOPBAR_H = 56; // TopBar
  const TURN_LABEL_H = 28; // "Turn: ..."
  const CONTROLS_H = isWide ? 110 : 160; // Rotate/Flip/Place + hint
  const BOTTOM_PAD = 40; // breathing room
  const chromeH =
    insets.top +
    TOPBAR_H +
    TURN_LABEL_H +
    CONTROLS_H +
    BOTTOM_PAD +
    insets.bottom;
  const availableH = Math.max(240, vh - chromeH);
  const cellFromHeight = Math.floor(availableH / BOARD_SIZE);

  // final cell size (clamped)
  const cell = Math.max(
    MIN_CELL,
    Math.min(MAX_CELL, Math.min(cellFromWidth, cellFromHeight)),
  );

  // pixel board size for matching the rail’s height
  const boardPx = cell * BOARD_SIZE;

  const [ghostCell, setGhostCell] = useState<{ x: number; y: number } | null>(
    null,
  );

  const BOT_BASE_DELAY_MS = 850; // was 220
  const BOT_JITTER_MS = 250; // +- random jitter
  const botDelay = () =>
    BOT_BASE_DELAY_MS + (Math.random() * 2 - 1) * BOT_JITTER_MS;
  const [botThinking, setBotThinking] = useState(false);

  const cur = state.players[state.current];
  const isVsBots = state.players.some((p) => p.isBot);
  const who = isVsBots ? (cur?.isBot ? 'bot' : 'you') : null;
  const curColorHex = cur ? pal.player[cur.id].fill : pal.text;

  // Show prompt if we need the human to roll
  const rollPending = !!state.meta?.rollPending;
  const rollQueue = state.meta?.rollQueue ?? [];
  const nextRollerId = rollQueue[0];
  const [botShowcaseSeat, setBotShowcaseSeat] = React.useState<PlayerId | null>(
    null,
  );
  // one-time guard so the showcase can't restart while results are open
  const showcaseStartedRef = React.useRef(false);

  // convenience: are there any bots in this match?
  const botsInMatch = React.useMemo(
    () => state.players.some((p) => p.isBot),
    [state.players],
  );
  const [showRollResults, setShowRollResults] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  // Human roll “freeze” to avoid tap-spam and to keep the prompt up while value reveals
  const [rollFreezeSeat, setRollFreezeSeat] = React.useState<number | null>(
    null,
  );
  const overlaySeatId = rollFreezeSeat ?? botShowcaseSeat ?? nextRollerId;
  const nextRollerLabel =
    overlaySeatId != null
      ? (() => {
          const humans = state.players.filter((p) => !p.isBot).length;
          if (botShowcaseSeat !== null) return `Bot ${overlaySeatId + 1}`;
          return humans === 1 ? 'You' : `Player ${overlaySeatId + 1}`;
        })()
      : undefined;

  const currentRollValue =
    overlaySeatId != null
      ? (state.meta?.rolls?.find((r) => r.id === overlaySeatId)?.value ?? null)
      : null;

  const botQueue = state.meta?.botQueue ?? [];

  // 1) Sort rolls once
  const rollsSorted = React.useMemo(
    () => (state.meta?.rolls ?? []).slice().sort((a, b) => a.id - b.id),
    [state.meta?.rolls],
  );

  // 2) Chips while HUMANS are rolling: hide bots after the last human has rolled
  const partialHuman = React.useMemo(() => {
    const anyBots = state.players.some((p) => p.isBot);
    const maskBotsNow = anyBots && !rollPending && !state.meta?.showedRollOnce;
    return (state.meta?.rolls ?? [])
      .slice()
      .sort((a, b) => a.id - b.id)
      .map((r) => ({
        seat: r.id + 1,
        value: maskBotsNow && state.players[r.id].isBot ? null : r.value,
      }));
  }, [
    state.players,
    state.meta?.rolls,
    rollPending,
    state.meta?.showedRollOnce,
  ]);

  // 4) Chips during BOT SHOWCASE: reveal up to current showcased bot
  const partialBot = React.useMemo(
    () =>
      rollsSorted.map((r) => {
        const isBot = state.players[r.id].isBot;
        return {
          seat: r.id + 1,
          value: isBot && botQueue.includes(r.id) ? null : r.value,
        };
      }),
    [rollsSorted, state.players, botQueue],
  );

  // Start bot showcase exactly once when the reducer publishes a botQueue
  useEffect(() => {
    if (rollPending) return; // still rolling humans
    if (!botsInMatch) return; // no bots → nothing to show
    if (showRollResults) return; // don't restart while results are open
    if (showcaseStartedRef.current) return;

    if (
      !rollPending &&
      botsInMatch &&
      botQueue.length > 0 &&
      !showcaseStartedRef.current
    ) {
      showcaseStartedRef.current = true;
      setBotShowcaseSeat(botQueue[0]);
    }
  }, [rollPending, botsInMatch, showRollResults, botQueue.length]);

  useEffect(() => {
    if (!showcaseStartedRef.current) return;
    if (botQueue.length === 0) {
      setBotShowcaseSeat(null);
      setShowRollResults(true);
    } else if (botShowcaseSeat !== botQueue[0]) setBotShowcaseSeat(botQueue[0]);
  }, [botQueue, botShowcaseSeat]);

  // Unfreeze when the head of the roll queue moves past the frozen seat
  React.useEffect(() => {
    if (rollFreezeSeat == null) return;
    const head = state.meta?.rollQueue?.[0];
    if (head !== rollFreezeSeat) {
      setRollFreezeSeat(null);
    }
  }, [state.meta?.rollQueue, rollFreezeSeat]);

  useEffect(() => {
    if (state.meta?.rollPending) {
      // new roll phase (or new match) begins
      showcaseStartedRef.current = false;
      setBotShowcaseSeat(null);
      setShowRollResults(false);
    }
  }, [state.meta?.rollPending, state.meta?.matchId]);

  // Any pre-game overlay active? (rolling to determine seats or showing results once)
  const preGameOverlayUp =
    !!state.meta?.rollPending ||
    botShowcaseSeat !== null ||
    (!!state.meta?.lastRoll && !state.meta?.showedRollOnce);

  // Humans may only pick, move, place or skip on their own turn of a live match.
  const inputLocked = preGameOverlayUp || !!cur?.isBot || !!state.winnerIds;

  // A piece picked on one turn must not carry over to the next player.
  useEffect(() => {
    setPending(null);
  }, [state.current]);

  const dismissRollResults = () => {
    // SFX
    playStart();
    // Animate board/controls in
    introA.setValue(0);
    Animated.timing(introA, {
      toValue: 1,
      duration: 420,
      useNativeDriver: Platform.OS !== 'web',
    }).start();

    setShowRollResults(false);
    dispatch({ type: 'MARK_ROLL_SHOWN' });
    showcaseStartedRef.current = false;
  };

  // After roll resolves, show results once. HUMAN_ROLL fills in bot rolls
  // itself, so this must fire with or without bots — otherwise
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

  // Phase-aware key so human→bot transitions always remount prompt
  const phaseKey =
    (rollPending && nextRollerLabel && 'human') ||
    (botShowcaseSeat !== null && 'bot') ||
    (showRollResults && state.meta?.lastRoll && 'result') ||
    'none';
  const rollerKey = `${phaseKey}:${overlaySeatId ?? -1}`;

  // Auto-play bots when it's their turn. There is deliberately no "thinking"
  // lock: if state changes mid-think, the cleanup cancels the pending move and
  // the rerun schedules a fresh one from the new state, so a bot can't be left
  // stuck and never plays a move computed from stale state.
  useEffect(() => {
    const cur = state.current;
    const p = state.players[cur];

    // Don’t think/place while any pre-game overlay is up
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

  // choose from palette -> spawn ghost centered
  const handleChoose = (pieceId: PieceId, shape: Shape) => {
    setPending({ pieceId, shape });
    const seed = centerCellFor(shape);
    const at = firstLegalNear(state, state.current, shape, seed);
    setGhostCell(at);
  };

  // rotate/flip controls under board
  const clampGhost = (shape: Shape, cell: { x: number; y: number } | null) => {
    if (!cell) return null;
    const h = shape.length,
      w = shape[0].length;
    return {
      x: Math.max(0, Math.min(BOARD_SIZE - w, cell.x)),
      y: Math.max(0, Math.min(BOARD_SIZE - h, cell.y)),
    };
  };

  const rotate = () =>
    setPending((p) => {
      if (!p) return p;
      const nextShape = rotate90(p.shape);
      setGhostCell((gc) => clampGhost(nextShape, gc));
      return { ...p, shape: nextShape };
    });

  const flip = () =>
    setPending((p) => {
      if (!p) return p;
      const nextShape = flipH(p.shape);
      setGhostCell((gc) => clampGhost(nextShape, gc));
      return { ...p, shape: nextShape };
    });

  const placeAt = (x: number, y: number) => {
    if (!pending || inputLocked) return;
    if (!isLegalMove(state, state.current, pending.shape, { x, y })) {
      playInvalid();
      return;
    }
    dispatch({
      type: 'PLACE',
      pid: state.current,
      pieceId: pending.pieceId,
      shape: pending.shape,
      at: { x, y },
    });
    playPlace();
    setPending(null);
  };

  // place uses the ghost cell
  const canPlaceHere =
    !!(pending && ghostCell) &&
    isLegalMove(state, state.current, pending.shape, ghostCell);

  const placeAtHover = () => {
    if (!pending || !ghostCell || inputLocked) {
      playInvalid();
      return;
    }
    if (!canPlaceHere) {
      playInvalid();
      return;
    }
    placeAt(ghostCell.x, ghostCell.y);
  };

  // confetti when game ends
  useEffect(() => {
    if (state.winnerIds && !confettiOn) setConfettiOn(true);
  }, [state.winnerIds]);

  const restart = async () => {
    // Clear the finished match before starting a new one
    try {
      await clearMatch();
    } catch (e) {
      console.debug('[HUD] clearMatch failed:', e);
    }
    const humans = state.players.filter((p) => !p.isBot).length as 1 | 4;
    dispatch({ type: 'START', humans });
    setPending(null);
    setConfettiOn(false);
  };

  // --- mid-game exit guard ---
  const isMidGame = !!(
    !state.winnerIds &&
    (state.history.length > 0 || state.players.some((p) => p.hasPlayed))
  );

  const [confirmExitOpen, setConfirmExitOpen] = useState(false);
  const requestExit = () => {
    if (!onExitHome) return;
    if (isMidGame) setConfirmExitOpen(true);
    else onExitHome();
  };

  const anyOverlayUp =
    !!state.meta?.rollPending ||
    !!botShowcaseSeat ||
    (!!state.meta?.lastRoll && !state.meta?.showedRollOnce) ||
    confirmExitOpen ||
    sheetOpen ||
    !!state.winnerIds;

  const curPlayer = state.players[state.current];
  const paletteTitleShort =
    preGameOverlayUp || !curPlayer
      ? 'Rolling…'
      : `${curPlayer.color.toUpperCase()} • ${curPlayer.remaining.length} left`;

  const paletteTitle =
    preGameOverlayUp || !curPlayer
      ? 'Rolling for order…'
      : `${curPlayer.color.toUpperCase()} • ${curPlayer.remaining.length} left (Choose a piece)`;

  // keep the latest onExitHome in a ref to avoid stale closures
  const onExitHomeRef = React.useRef<undefined | (() => void)>(onExitHome);
  React.useEffect(() => {
    onExitHomeRef.current = onExitHome;
  }, [onExitHome]);

  const confirmExit = () => {
    setConfirmExitOpen(false);
    // call on the next tick to let the overlay close cleanly
    requestAnimationFrame(() => {
      if (onExitHomeRef.current) {
        try {
          saveMatch(state);
          onExitHomeRef.current();
        } catch (e) {
          console.error('onExitHome threw:', e);
        }
      } else {
        // helpful during dev if the prop wasn't passed
        console.warn(
          '[HUD] onExitHome is undefined. Did you pass <HUD onExitHome={...} /> from your App/Home navigator?',
        );
      }
    });
  };

  const cancelExit = () => setConfirmExitOpen(false);

  // Android hardware back → confirm
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (isMidGame && !confirmExitOpen) {
        setConfirmExitOpen(true);
        return true; // prevent default
      }
      return false;
    });
    return () => sub.remove();
  }, [isMidGame, confirmExitOpen]);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = anyOverlayUp ? 'hidden' : prev;
    return () => {
      document.body.style.overflow = prev;
    };
  }, [anyOverlayUp]);

  // Web: warn on refresh/close if mid-game
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const handler = (e: BeforeUnloadEvent) => {
      if (isMidGame) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [isMidGame]);

  // Shortcuts (web)
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const onKey = (e: KeyboardEvent) => {
      // Only on a human's own turn of a live match
      if (inputLocked) return;

      const t = e.target as HTMLElement | null;
      const tag = t?.tagName?.toLowerCase();
      const editing =
        tag === 'input' ||
        tag === 'textarea' ||
        (t?.isContentEditable ?? false);
      if (editing) return;

      if (e.key === 'r' || e.key === 'R') {
        if (pending) {
          e.preventDefault();
          rotate();
        }
      } else if (e.key === 'f' || e.key === 'F') {
        if (pending) {
          e.preventDefault();
          flip();
        }
      } else if (e.key === 'Enter' || e.key === ' ') {
        if (pending && ghostCell) {
          e.preventDefault();
          placeAtHover();
        }
      } else if (e.key === 'Escape') {
        if (pending) {
          e.preventDefault();
          setPending(null);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // No deps: re-subscribe each render so the handler never sees a stale
    // ghostCell, pending piece or game state.
  });

  const introScale = introA.interpolate({
    inputRange: [0, 1],
    outputRange: [0.96, 1],
  });
  const introOpacity = introA.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 1],
  });

  // Mount-only: fade the board in when the HUD opens on a live match (Resume,
  // or returning from Home). A fresh match fades in from dismissRollResults
  // instead, once its dice results are acknowledged.
  React.useEffect(() => {
    if (!preGameOverlayUp) {
      introA.setValue(0);
      Animated.timing(introA, {
        toValue: 1,
        duration: 420,
        useNativeDriver: Platform.OS !== 'web',
      }).start();
    }
  }, []);

  return (
    <View style={[styles.container, { paddingTop: insets.top + TOPBAR_H + 8 }]}>
      <TopBar
        botThinking={botThinking}
        onHelpPress={() => setHelpOpen(true)}
        onHomePress={requestExit}
      />
      <View style={styles.center}>
        {preGameOverlayUp ? (
          <Text style={[styles.turnText, { color: pal.text }]}>
            Rolling for order…
          </Text>
        ) : (
          <Text style={[styles.turnText, { color: pal.text }]}>
            Turn:{' '}
            <Text style={[{ color: curColorHex }, styles.bold9]}>
              {cur?.color.toUpperCase()}
            </Text>
            {who && <> [{who}]</>}
          </Text>
        )}
      </View>

      {/* ====== Wide layout: Board (center) + Right palette rail (collapsible) ====== */}
      {isWide ? (
        <View style={styles.wideLayout}>
          {/* Left column: board + control row */}
          <View style={styles.center}>
            <Animated.View
              style={{
                transform: [{ scale: introScale }],
                opacity: introOpacity,
              }}
            >
              <Board
                cellSize={cell}
                ghost={
                  pending && ghostCell
                    ? { shape: pending.shape, at: ghostCell }
                    : null
                }
                onGhostMove={(cell) => {
                  if (inputLocked) return;
                  setGhostCell(cell);
                }}
              />

              {/* Controls under the board */}
              <View style={[styles.center, styles.mt12]}>
                <View style={styles.row}>
                  <ControlButton
                    label="Rotate"
                    onPress={rotate}
                    bg={pal.btnBg}
                    activeBg={pal.accent}
                    textColor={pal.btnText}
                    textColorActive="#fff"
                    Icon={RotateIcon}
                    IconActive={RotateIconFilled}
                    disabled={!pending}
                  />
                  <ControlButton
                    label="Flip"
                    onPress={flip}
                    bg={pal.btnBg}
                    activeBg={pal.accent}
                    textColor={pal.btnText}
                    textColorActive="#fff"
                    Icon={FlipIcon}
                    IconActive={FlipIconFilled}
                    disabled={!pending}
                  />
                  <ControlButton
                    label="Pick & Place"
                    onPress={placeAtHover}
                    bg={pal.accent}
                    activeBg={pal.accent}
                    textColor="#fff"
                    textColorActive="#fff"
                    Icon={PlaceIcon}
                    IconActive={PlaceIconFilled}
                    disabled={!canPlaceHere}
                  />
                </View>
                <Text style={[styles.helperText, { color: pal.text }]}>
                  {pending
                    ? canPlaceHere
                      ? 'Rotate/Flip then press Pick & Place (or click a legal cell).'
                      : 'Rotate/Flip and hover a legal cell to enable Pick & Place.'
                    : 'Pick a piece from the palette to begin.'}
                </Text>
              </View>
            </Animated.View>
          </View>

          {/* Right column: collapsible palette rail (same visual height as board) */}
          <View
            style={[
              styles.rail,
              railOpen ? styles.railOpen : styles.railClosed,
              {
                height: boardPx,
                backgroundColor: pal.card,
                borderColor: pal.grid,
              },
            ]}
          >
            {/* Rail header (collapse) */}
            <View style={[styles.railHeader, { borderBottomColor: pal.grid }]}>
              <Text style={[{ color: pal.text }, styles.bold8]}>
                {railOpen ? paletteTitleShort : ''}
              </Text>
              <Pressable
                onPress={() => setRailOpen((v) => !v)}
                style={[styles.railToggle, { backgroundColor: pal.btnBg }]}
              >
                <Text
                  style={[
                    styles.buttonText,
                    { color: pal.btnText },
                    styles.bold9,
                  ]}
                >
                  {railOpen ? '»' : '«'}
                </Text>
              </Pressable>
            </View>

            {/* Scrollable content */}
            {railOpen ? (
              <ScrollView
                style={styles.flex1}
                contentContainerStyle={styles.scrollContent}
              >
                <PiecePalette
                  onChoose={handleChoose}
                  disabled={inputLocked}
                />
              </ScrollView>
            ) : (
              <View style={styles.flex1} />
            )}
          </View>
        </View>
      ) : (
        /* ====== Narrow layout: board top, controls, then palette below ====== */
        <>
          <View style={styles.center}>
            <Animated.View
              style={{
                transform: [{ scale: introScale }],
                opacity: introOpacity,
              }}
            >
              <Board
                cellSize={cell}
                ghost={
                  pending && ghostCell
                    ? { shape: pending.shape, at: ghostCell }
                    : null
                }
                onGhostMove={(cell) => {
                  if (inputLocked) return;
                  setGhostCell(cell);
                }}
              />
            </Animated.View>
          </View>

          {/* Controls under the board */}
          <View style={styles.center}>
            <View style={styles.row}>
              <ControlButton
                label="Rotate"
                onPress={rotate}
                bg={pal.btnBg}
                activeBg={pal.accent}
                textColor={pal.btnText}
                textColorActive="#fff"
                Icon={RotateIcon}
                IconActive={RotateIconFilled}
                disabled={!pending}
              />
              <ControlButton
                label="Flip"
                onPress={flip}
                bg={pal.btnBg}
                activeBg={pal.accent}
                textColor={pal.btnText}
                textColorActive="#fff"
                Icon={FlipIcon}
                IconActive={FlipIconFilled}
                disabled={!pending}
              />
              <ControlButton
                label="Pick & Place"
                onPress={placeAtHover}
                bg={pal.accent}
                activeBg={pal.accent}
                textColor="#fff"
                textColorActive="#fff"
                Icon={PlaceIcon}
                IconActive={PlaceIconFilled}
                disabled={!canPlaceHere}
              />
            </View>
            <Text style={[styles.helperText, { color: pal.text }]}>
              {pending
                ? canPlaceHere
                  ? 'Rotate/Flip then press Pick & Place (or tap a legal cell).'
                  : 'Rotate/Flip and hover a legal cell to enable Pick & Place.'
                : 'Pick a piece from the palette to begin.'}
            </Text>
          </View>

          {/* Palette drawer trigger */}
          <PaletteFab onPress={() => setSheetOpen(true)} />

          {/* Bottom sheet palette */}
          <BottomSheet
            open={sheetOpen}
            onClose={() => setSheetOpen(false)}
            title={paletteTitle}
          >
            <PiecePalette
              onChoose={(id, shape) => {
                handleChoose(id, shape);
                setSheetOpen(false);
              }}
              disabled={inputLocked}
            />
          </BottomSheet>
        </>
      )}

      {/* Confirm leave mid-game */}
      {confirmExitOpen && (
        <Modal
          transparent
          visible
          onRequestClose={cancelExit}
          animationType="fade"
          statusBarTranslucent
        >
          <View style={[styles.overlay, styles.overlayDim]}>
            <View
              style={[
                styles.modal,
                { backgroundColor: pal.card, borderColor: pal.grid },
              ]}
            >
              <Text style={[styles.modalTitle, { color: pal.text }]}>
                Leave this game?
              </Text>
              <Text style={[styles.modalText, { color: pal.text }]}>
                Your match is saved. Resume it from the home screen.
              </Text>
              <View style={styles.row}>
                <Pressable
                  onPress={cancelExit}
                  style={[
                    styles.button,
                    styles.outlinedButton,
                    { backgroundColor: pal.btnBg, borderColor: pal.grid },
                  ]}
                >
                  <Text style={[styles.buttonText, { color: pal.btnText }]}>
                    Stay
                  </Text>
                </Pressable>
                <Pressable
                  onPress={confirmExit}
                  style={[styles.button, { backgroundColor: pal.accent }]}
                >
                  <Text style={[styles.buttonText, styles.whiteText]}>
                    Leave game
                  </Text>
                </Pressable>
              </View>
            </View>
          </View>
        </Modal>
      )}

      <HelpModal
        open={helpOpen}
        onClose={() => {
          setHelpOpen(false);
          if (Platform.OS === 'web')
            try {
              window.localStorage.setItem('bloktris.shortcuts.hidden', '1');
            } catch (e) {
              console.debug('[HUD] localStorage.setItem failed:', e);
            }
        }}
        canPlace={canPlaceHere}
      />

      {/* Cancel / Skip row */}
      <View style={styles.row}>
        <Pressable
          onPress={() => setPending(null)}
          style={[styles.smallButton, { backgroundColor: pal.btnBg }]}
        >
          <Text style={{ color: pal.btnText }}>Cancel</Text>
        </Pressable>
        <Pressable
          onPress={() => dispatch({ type: 'SKIP', pid: state.current })}
          disabled={inputLocked}
          accessibilityState={{ disabled: inputLocked }}
          style={[
            styles.smallButton,
            { backgroundColor: pal.btnBg },
            inputLocked && styles.ctrlDisabled,
          ]}
        >
          <Text style={{ color: pal.btnText }}>Skip</Text>
        </Pressable>
      </View>

      {/* ==== Single-overlay switch to prevent double-mounts ==== */}
      {(() => {
        type OverlayPhase =
          | 'humanPrompt'
          | 'botShowcase'
          | 'finalResults'
          | null;
        let phase: OverlayPhase = null;
        if (rollPending && nextRollerLabel) phase = 'humanPrompt';
        else if (botShowcaseSeat !== null) phase = 'botShowcase';
        else if (showRollResults && state.meta?.lastRoll)
          phase = 'finalResults';

        switch (phase) {
          case 'humanPrompt': {
            // LOCK the button if: still frozen OR the queue head hasn't advanced yet after clicking.
            const lock =
              rollFreezeSeat != null ||
              (rollPending && nextRollerId === rollFreezeSeat) ||
              nextRollerId == null;
            return (
              <DiceRollOverlay
                visible={rollPending || showRollResults}
                key={`overlay-human-${overlaySeatId ?? -1}`}
                mode="prompt"
                rollerLabel={nextRollerLabel!}
                onRoll={() => {
                  const justRolled = nextRollerId;
                  if (justRolled == null) return;
                  setRollFreezeSeat(justRolled);
                  setTimeout(() => {
                    dispatch({ type: 'HUMAN_ROLL' });
                    setTimeout(() => setRollFreezeSeat(null), 1500);
                  }, 900);
                }}
                revealedValue={currentRollValue}
                partial={partialHuman}
                rollerKey={rollerKey}
                lockRollButton={lock}
              />
            );
          }
          case 'botShowcase': {
            const revealed =
              state.meta?.rolls?.find((r) => r.id === botShowcaseSeat)?.value ??
              null;
            return (
              <DiceRollOverlay
                visible={rollPending || showRollResults}
                mode="prompt"
                rollerLabel={`Bot ${botShowcaseSeat! + 1}`}
                autoPlay
                revealedValue={revealed}
                partial={partialBot}
                rollerKey={rollerKey}
                onAutoDone={() =>
                  dispatch({ type: 'BOT_ROLL', pid: botShowcaseSeat! })
                }
              />
            );
          }
          case 'finalResults': {
            return (
              <DiceRollOverlay
                visible={rollPending || showRollResults}
                key="overlay-result"
                mode="result"
                rolls={state.meta!.lastRoll ?? []}
                tieBreaks={state.meta?.tieBreaks || {}}
                onDone={dismissRollResults}
              />
            );
          }
          default:
            return null;
        }
      })()}

      {/* End-game overlay with confetti */}
      {state.winnerIds && (
        <Modal transparent visible animationType="fade" statusBarTranslucent>
          <View style={[styles.overlay, styles.overlayDim]}>
            {confettiOn && <Confetti count={160} />}
            <View
              style={[
                styles.endGameContainer,
                { backgroundColor: pal.card, ...shadow(10) },
              ]}
            >
              <Text style={[styles.endGameTitle, { color: pal.text }]}>
                Game Over 🎉
              </Text>
              <Text style={[styles.endGameText, { color: pal.text }]}>
                Winner{state.winnerIds.length > 1 ? 's' : ''}:{' '}
                <Text
                  style={[
                    { color: pal.player[state.winnerIds![0]].fill },
                    styles.bold9,
                  ]}
                >
                  {state.players[state.winnerIds![0]].color.toUpperCase()}
                </Text>
              </Text>
              <View style={styles.winnersList}>
                {state.players.map((p) => {
                  const isWinner = state.winnerIds?.includes(p.id);
                  const colorHex = pal.player[p.id].fill;
                  const weight = isWinner ? ('800' as const) : ('600' as const);
                  // Plain object, not a hook: this block only renders once
                  // winnerIds is set, so a hook here changes the hook count.
                  const scoreRowDyn = {
                    backgroundColor: isWinner
                      ? COLORS.winnerBg
                      : COLORS.transparent,
                    borderColor: isWinner ? pal.accent : COLORS.transparent,
                  };

                  return (
                    <View
                      key={p.id}
                      style={[
                        styles.scoreRow,
                        isWinner && styles.scoreRowWinner,
                        scoreRowDyn,
                      ]}
                    >
                      <Text style={{ color: colorHex, fontWeight: weight }}>
                        {p.color.toUpperCase()}
                      </Text>
                      <Text
                        style={[
                          { color: pal.text },
                          styles.op90,
                          isWinner ? styles.bold8 : styles.w600,
                        ]}
                      >
                        score: {p.score}
                      </Text>
                    </View>
                  );
                })}
              </View>
              <View style={styles.row}>
                <Pressable
                  onPress={restart}
                  style={[styles.button, { backgroundColor: pal.accent }]}
                >
                  <Text style={[styles.buttonText, styles.whiteText]}>
                    Play again
                  </Text>
                </Pressable>
                {onExitHome && (
                  <Pressable
                    onPress={async () => {
                      try {
                        await clearMatch();
                      } catch (e) {
                        console.debug('[HUD] clearMatch failed:', e);
                      }
                      onExitHome();
                    }}
                    style={[
                      styles.button,
                      styles.outlinedButton,
                      { backgroundColor: pal.btnBg, borderColor: pal.grid },
                    ]}
                  >
                    <Text style={[styles.buttonText, { color: pal.btnText }]}>
                      Main menu
                    </Text>
                  </Pressable>
                )}
              </View>
            </View>
          </View>
        </Modal>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  bold7: { fontWeight: '700' },
  bold8: { fontWeight: '800' },
  bold9: { fontWeight: '900' },
  button: {
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  buttonText: {
    fontWeight: '700',
  },
  center: {
    alignItems: 'center',
  },
  container: {
    alignItems: 'stretch',
    gap: 16,
  },
  // ControlButton base styles
  ctrlButtonBase: {
    alignItems: 'center',
    borderRadius: 8,
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  ctrlDisabled: { opacity: 0.6 },
  endGameContainer: {
    borderRadius: 12,
    maxWidth: '90%',
    padding: 24,
    width: 520,
  },
  endGameText: {
    marginBottom: 16,
    textAlign: 'center',
  },
  endGameTitle: {
    fontSize: 22,
    fontWeight: '800',
    marginBottom: 8,
    textAlign: 'center',
  },
  flex1: {
    flex: 1,
  },
  helperText: {
    marginTop: 6,
    opacity: 0.7,
    textAlign: 'center',
  },
  modal: {
    borderRadius: 12,
    borderWidth: 1,
    maxWidth: '92%',
    padding: 20,
    width: 480,
  },
  modalText: {
    marginBottom: 16,
    opacity: 0.85,
    textAlign: 'center',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 8,
    textAlign: 'center',
  },
  mt12: { marginTop: 12 },
  op90: { opacity: 0.9 },
  outlinedButton: { borderWidth: 1 },
  overlay: {
    alignItems: 'center',
    bottom: 0,
    justifyContent: 'center',
    left: 0,
    padding: 24,
    position: 'absolute',
    right: 0,
    top: 0,
  },
  overlayDim: { backgroundColor: COLORS.overlayDim },
  rail: {
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
  },
  railClosed: { width: 48 },
  railHeader: {
    alignItems: 'center',
    borderBottomWidth: 1,
    flexDirection: 'row',
    height: 44,
    justifyContent: 'space-between',
    paddingHorizontal: 8,
  },
  railOpen: { width: 380 },
  railToggle: {
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  row: {
    flexDirection: 'row',
    gap: 12,
    justifyContent: 'center',
  },
  scoreRow: {
    alignItems: 'center',
    borderRadius: 8,
    flexDirection: 'row',
    gap: 12,
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  scoreRowWinner: { borderWidth: 1 },
  scrollContent: { gap: 8, padding: 8 },
  smallButton: {
    borderRadius: 6,
    padding: 10,
  },
  turnText: {
    fontSize: 18,
    fontWeight: '700',
  },
  w600: { fontWeight: '600' },
  whiteText: { color: COLORS.white },
  wideLayout: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: 16,
    justifyContent: 'center',
  },
  winnersList: { gap: 6, marginBottom: 16 },
});

/** Small reusable button with press feedback */
const ControlButton: React.FC<{
  label: string;
  onPress: () => void;
  bg: string;
  activeBg: string;
  textColor: string;
  textColorActive: string;
  Icon: React.FC<{ size?: number; color?: string }>;
  IconActive: React.FC<{ size?: number; color?: string }>;
  disabled?: boolean;
}> = ({
  label,
  onPress,
  bg,
  activeBg,
  textColor,
  textColorActive,
  Icon,
  IconActive,
  disabled,
}) => {
  const [pressed, setPressed] = useState(false);

  const containerStyle = React.useMemo(
    () => [
      styles.ctrlButtonBase,
      disabled && styles.ctrlDisabled,
      {
        backgroundColor: disabled ? COLORS.disabled : pressed ? activeBg : bg,
      },
    ],
    [disabled, pressed, activeBg, bg],
  );

  const labelStyle = React.useMemo(
    () => [styles.bold7, { color: pressed ? textColorActive : textColor }],
    [pressed, textColor, textColorActive],
  );

  const iconColor = pressed ? textColorActive : textColor;
  const IconCmp = pressed ? IconActive : Icon;

  return (
    <Pressable
      disabled={disabled}
      onPress={onPress}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      style={containerStyle}
    >
      <IconCmp size={18} color={iconColor} />
      <Text style={labelStyle}>{label}</Text>
    </Pressable>
  );
};
