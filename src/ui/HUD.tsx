import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Animated,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useGame } from '../GameProvider';
import { clearMatch } from '../persist';
import { BOARD_SIZE } from '../constants';
import { isLegalMove, playableAnchors } from '../rules';
import { playInvalid, playPlace, playStart } from '../sfx';
import { flipH, rotate90 } from '../shape';
import type { PieceId, PlayerId, Shape } from '../types';
import { Board } from './Board';
import { BottomSheet } from './BottomSheet';
import { PaletteFab } from './buttons/PaletteFab';
import { HelpModal } from './HelpModal';
import { GameOverModal } from './hud/GameOverModal';
import { hudStyles } from './hud/hudStyles';
import { ConfirmModal } from './hud/ConfirmModal';
import { PaletteRail } from './hud/PaletteRail';
import { PieceControls } from './hud/PieceControls';
import { PlayerStrip } from './hud/PlayerStrip';
import { MIN_CELL, useBoardLayout } from './hud/useBoardLayout';
import { useBotTurns } from './hud/useBotTurns';
import { useDiceRollFlow } from './hud/useDiceRollFlow';
import { useExitGuard } from './hud/useExitGuard';
import { useKeyboardShortcuts } from './hud/useKeyboardShortcuts';
import { centerCellFor, clampToBoard, firstLegalNear } from './hudUtils';
import { PiecePalette } from './PiecePalette';
import { usePalette } from './theme';
import { TopBar } from './TopBar';

type Cell = { x: number; y: number };
type Pending = { pieceId: PieceId; shape: Shape };

/**
 * The game screen: wires the board, the piece palette and the controls to
 * the game state. Bot turns, the dice roll, leaving and keyboard shortcuts
 * live in hooks under ./hud.
 */
export const HUD: React.FC<{ onExitHome?: () => void }> = ({ onExitHome }) => {
  const { state, dispatch } = useGame();
  const pal = usePalette();

  const [pending, setPending] = useState<Pending | null>(null);
  const [ghostCell, setGhostCell] = useState<Cell | null>(null);
  const [railOpen, setRailOpen] = useState(true);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [confirmPassOpen, setConfirmPassOpen] = useState(false);

  const { isWide, cell, boardPx, paddingTop, hudHeight, onBoardAreaLayout } =
    useBoardLayout();
  const botThinking = useBotTurns(state, dispatch);

  // Board/controls fade-and-scale in.
  const introA = React.useRef(new Animated.Value(0)).current;
  const playIntro = useCallback(() => {
    introA.setValue(0);
    Animated.timing(introA, {
      toValue: 1,
      duration: 420,
      useNativeDriver: Platform.OS !== 'web',
    }).start();
  }, [introA]);

  const { preGameOverlayUp, overlay: rollOverlay } = useDiceRollFlow(() => {
    playStart();
    playIntro();
  });

  const { confirmExitOpen, requestExit, confirmExit, cancelExit } =
    useExitGuard(state, onExitHome);

  const cur = state.players[state.current];
  const isVsBots = state.players.some((p) => p.isBot);
  // Whose pieces the palette shows: against bots always the human's (greyed
  // out on a bot's turn); in hot-seat whoever's turn it is.
  const paletteOwner: PlayerId | null = isVsBots
    ? (state.players.find((p) => !p.isBot)?.id ?? null)
    : (cur?.id ?? null);

  // Humans may only pick, move, place or skip on their own turn of a live match.
  const inputLocked = preGameOverlayUp || !!cur?.isBot || !!state.winnerIds;
  const inputLockedRef = React.useRef(inputLocked);
  inputLockedRef.current = inputLocked;

  // A piece picked on one turn must not carry over to the next player.
  useEffect(() => {
    setPending(null);
  }, [state.current]);

  // Mount-only: fade the board in when the HUD opens on a live match (Resume,
  // or returning from Home). A fresh match fades in when its dice results are
  // dismissed instead.
  useEffect(() => {
    if (!preGameOverlayUp) playIntro();
  }, []);

  // --- piece selection and placement ---
  const handleChoose = useCallback(
    (pieceId: PieceId, shape: Shape) => {
      setPending({ pieceId, shape });
      setGhostCell(
        firstLegalNear(state, state.current, shape, centerCellFor(shape)),
      );
    },
    [state],
  );

  const transform = (fn: (s: Shape) => Shape) =>
    setPending((p) => {
      if (!p) return p;
      const shape = fn(p.shape);
      setGhostCell((gc) => gc && clampToBoard(shape, gc));
      return { ...p, shape };
    });
  const rotate = () => transform(rotate90);
  const flip = () => transform(flipH);
  const cancel = () => setPending(null);
  const chooseFromSheet = useCallback(
    (pieceId: PieceId, shape: Shape) => {
      handleChoose(pieceId, shape);
      setSheetOpen(false);
    },
    [handleChoose],
  );

  // Pointer moves arrive on every mouse/finger move; only re-render when the
  // ghost actually lands on another cell.
  const onGhostMove = useCallback((c: Cell) => {
    if (inputLockedRef.current) return;
    setGhostCell((prev) =>
      prev && prev.x === c.x && prev.y === c.y ? prev : c,
    );
  }, []);

  const ghost = useMemo(
    () =>
      pending && ghostCell ? { shape: pending.shape, at: ghostCell } : null,
    [pending, ghostCell],
  );

  const canPlaceHere =
    !!ghost && isLegalMove(state, state.current, ghost.shape, ghost.at);

  // Dots on the cells where the player can start a move, on their turn.
  const hints = useMemo(
    () =>
      inputLocked
        ? undefined
        : playableAnchors(state.players, state.current, state.board),
    [inputLocked, state.players, state.current, state.board],
  );

  const placeAtGhost = () => {
    if (!pending || !ghostCell || inputLocked || !canPlaceHere) {
      playInvalid();
      return;
    }
    dispatch({
      type: 'PLACE',
      pid: state.current,
      pieceId: pending.pieceId,
      shape: pending.shape,
      at: ghostCell,
    });
    playPlace();
    setPending(null);
  };

  // Board clicks on the preview place it; the Board is memoized, so it gets
  // a stable callback that calls the latest placeAtGhost.
  const placeRef = React.useRef(placeAtGhost);
  placeRef.current = placeAtGhost;
  const onGhostConfirm = useCallback(() => placeRef.current(), []);

  useKeyboardShortcuts({
    enabled: !inputLocked,
    hasPiece: !!pending,
    hasGhost: !!ghostCell,
    onRotate: rotate,
    onFlip: flip,
    onPlace: placeAtGhost,
    onCancel: cancel,
  });

  // Passing is permanent (the player is out for the rest of the match), so it
  // asks first.
  const confirmPass = () => {
    setConfirmPassOpen(false);
    if (inputLockedRef.current) return;
    setPending(null);
    dispatch({ type: 'SKIP', pid: state.current });
  };

  // --- end of match ---
  const restart = async () => {
    try {
      await clearMatch();
    } catch (e) {
      console.debug('[HUD] clearMatch failed:', e);
    }
    const humans = state.players.filter((p) => !p.isBot).length as 1 | 4;
    dispatch({ type: 'START', humans });
    setPending(null);
  };

  const goToMainMenu = onExitHome
    ? async () => {
        try {
          await clearMatch();
        } catch (e) {
          console.debug('[HUD] clearMatch failed:', e);
        }
        onExitHome();
      }
    : undefined;

  // Web: stop the page scrolling behind overlays.
  const anyOverlayUp =
    preGameOverlayUp ||
    confirmExitOpen ||
    confirmPassOpen ||
    sheetOpen ||
    !!state.winnerIds;
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = anyOverlayUp ? 'hidden' : prev;
    return () => {
      document.body.style.overflow = prev;
    };
  }, [anyOverlayUp]);

  const closeHelp = () => {
    setHelpOpen(false);
    if (Platform.OS === 'web')
      try {
        window.localStorage.setItem('bloktris.shortcuts.hidden', '1');
      } catch (e) {
        console.debug('[HUD] localStorage.setItem failed:', e);
      }
  };

  const owner = paletteOwner === null ? undefined : state.players[paletteOwner];
  const paletteTitle = () => {
    if (preGameOverlayUp || !owner) return 'Rolling…';
    const who = isVsBots
      ? 'Your pieces'
      : `${owner.color.charAt(0).toUpperCase()}${owner.color.slice(1)}'s pieces`;
    return `${who} · ${owner.remaining.length} left`;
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

  const board = (
    <Board
      cellSize={cell}
      ghost={ghost}
      onGhostMove={onGhostMove}
      onGhostConfirm={onGhostConfirm}
      hints={hints}
    />
  );
  const controls = (
    <PieceControls
      hasPiece={!!pending}
      canPlace={canPlaceHere}
      onRotate={rotate}
      onFlip={flip}
      onPlace={placeAtGhost}
      onCancel={cancel}
      pointVerb={isWide ? 'Click' : 'Tap'}
    />
  );
  // The board takes whatever space is left; useBoardLayout sizes it to fit.
  const boardArea = (
    <View style={styles.boardArea} onLayout={onBoardAreaLayout}>
      <Animated.View style={introStyle}>{board}</Animated.View>
    </View>
  );
  const turnName = cur
    ? cur.color.charAt(0).toUpperCase() + cur.color.slice(1)
    : '';

  return (
    <View
      style={[
        styles.container,
        { paddingTop, height: hudHeight },
        !isWide && styles.narrowBottom,
      ]}
    >
      <TopBar
        botThinking={botThinking}
        onHelpPress={() => setHelpOpen(true)}
        onHomePress={requestExit}
      />
      <View style={styles.turnRow}>
        {preGameOverlayUp || !cur ? (
          <Text style={[styles.turnText, { color: pal.text }]}>
            Rolling for order…
          </Text>
        ) : (
          <Text style={[styles.turnText, { color: pal.text }]}>
            <Text style={[{ color: pal.player[cur.id].fill }, hudStyles.bold9]}>
              {turnName}
            </Text>
            {isVsBots
              ? cur.isBot
                ? ' (bot) is playing'
                : ' (you): your turn'
              : "'s turn"}
          </Text>
        )}
        {!inputLocked && (
          <Pressable
            onPress={() => setConfirmPassOpen(true)}
            accessibilityRole="button"
            accessibilityLabel="Pass: sit out the rest of the game"
            style={[styles.passButton, { borderColor: pal.ghostBad }]}
          >
            <Text style={[styles.passText, { color: pal.ghostBad }]}>Pass</Text>
          </Pressable>
        )}
      </View>
      {!preGameOverlayUp && <PlayerStrip />}

      {isWide ? (
        /* Wide: board and controls, with the palette rail beside them */
        <View style={styles.wideLayout}>
          <View style={styles.boardColumn}>
            {boardArea}
            {controls}
          </View>
          <PaletteRail
            open={railOpen}
            onToggle={() => setRailOpen((v) => !v)}
            title={paletteTitle()}
            height={boardPx}
          >
            <PiecePalette
              playerId={paletteOwner}
              onChoose={handleChoose}
              selectedId={pending?.pieceId ?? null}
              disabled={inputLocked}
            />
          </PaletteRail>
        </View>
      ) : (
        /* Narrow: board, controls, and the palette in a bottom sheet */
        <>
          {boardArea}
          {controls}
          <PaletteFab onPress={() => setSheetOpen(true)} />
          <BottomSheet
            open={sheetOpen}
            onClose={() => setSheetOpen(false)}
            title={paletteTitle()}
          >
            <PiecePalette
              playerId={paletteOwner}
              onChoose={chooseFromSheet}
              selectedId={pending?.pieceId ?? null}
              disabled={inputLocked}
            />
          </BottomSheet>
        </>
      )}

      <ConfirmModal
        open={confirmExitOpen}
        title="Leave this game?"
        message="Your match is saved. Resume it from the home screen."
        cancelLabel="Stay"
        confirmLabel="Leave game"
        onCancel={cancelExit}
        onConfirm={confirmExit}
      />

      <ConfirmModal
        open={confirmPassOpen}
        title="Pass for the rest of the game?"
        message="You won't get another turn this match, and the pieces you still hold count against your score."
        cancelLabel="Keep playing"
        confirmLabel="Pass"
        confirmColor={pal.ghostBad}
        onCancel={() => setConfirmPassOpen(false)}
        onConfirm={confirmPass}
      />

      <HelpModal open={helpOpen} onClose={closeHelp} canPlace={canPlaceHere} />

      {rollOverlay}

      <GameOverModal onPlayAgain={restart} onMainMenu={goToMainMenu} />
    </View>
  );
};

const styles = StyleSheet.create({
  boardArea: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    // Below this the board would be too small to use: let the page scroll.
    minHeight: MIN_CELL * BOARD_SIZE,
  },
  boardColumn: {
    flex: 1,
    gap: 12,
  },
  container: {
    alignItems: 'stretch',
    flex: 1,
    gap: 12,
  },
  // Keep the floating Palette button clear of the controls.
  narrowBottom: { paddingBottom: 64 },
  passButton: {
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  passText: { fontWeight: '700' },
  turnRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 12,
    justifyContent: 'center',
    minHeight: 32,
  },
  turnText: {
    fontSize: 18,
    fontWeight: '700',
  },
  wideLayout: {
    flex: 1,
    flexDirection: 'row',
    gap: 16,
  },
});
