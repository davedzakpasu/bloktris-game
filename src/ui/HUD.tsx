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
import { isLegalMove } from '../rules';
import { playInvalid, playPlace, playStart } from '../sfx';
import { flipH, rotate90 } from '../shape';
import type { PieceId, Shape } from '../types';
import { Board } from './Board';
import { BottomSheet } from './BottomSheet';
import { PaletteFab } from './buttons/PaletteFab';
import { HelpModal } from './HelpModal';
import { GameOverModal } from './hud/GameOverModal';
import { hudStyles } from './hud/hudStyles';
import { LeaveGameModal } from './hud/LeaveGameModal';
import { PaletteRail } from './hud/PaletteRail';
import { PieceControls } from './hud/PieceControls';
import { useBoardLayout } from './hud/useBoardLayout';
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

  const { isWide, cell, boardPx, paddingTop } = useBoardLayout(railOpen);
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
  const who = isVsBots ? (cur?.isBot ? 'bot' : 'you') : null;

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

  useKeyboardShortcuts({
    enabled: !inputLocked,
    hasPiece: !!pending,
    hasGhost: !!ghostCell,
    onRotate: rotate,
    onFlip: flip,
    onPlace: placeAtGhost,
    onCancel: cancel,
  });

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
    preGameOverlayUp || confirmExitOpen || sheetOpen || !!state.winnerIds;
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

  const paletteTitle = (long: boolean) => {
    if (preGameOverlayUp || !cur)
      return long ? 'Rolling for order…' : 'Rolling…';
    const base = `${cur.color.toUpperCase()} • ${cur.remaining.length} left`;
    return long ? `${base} (Choose a piece)` : base;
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
    <Board cellSize={cell} ghost={ghost} onGhostMove={onGhostMove} />
  );
  const controls = (
    <PieceControls
      hasPiece={!!pending}
      canPlace={canPlaceHere}
      onRotate={rotate}
      onFlip={flip}
      onPlace={placeAtGhost}
      pointVerb={isWide ? 'click' : 'tap'}
      style={isWide && styles.mt12}
    />
  );

  return (
    <View style={[styles.container, { paddingTop }]}>
      <TopBar
        botThinking={botThinking}
        onHelpPress={() => setHelpOpen(true)}
        onHomePress={requestExit}
      />
      <View style={hudStyles.center}>
        {preGameOverlayUp ? (
          <Text style={[styles.turnText, { color: pal.text }]}>
            Rolling for order…
          </Text>
        ) : (
          <Text style={[styles.turnText, { color: pal.text }]}>
            Turn:{' '}
            <Text
              style={[
                { color: cur ? pal.player[cur.id].fill : pal.text },
                hudStyles.bold9,
              ]}
            >
              {cur?.color.toUpperCase()}
            </Text>
            {who && <> [{who}]</>}
          </Text>
        )}
      </View>

      {isWide ? (
        /* Wide: board and controls, with the palette rail beside them */
        <View style={styles.wideLayout}>
          <View style={hudStyles.center}>
            <Animated.View style={introStyle}>
              {board}
              {controls}
            </Animated.View>
          </View>
          <PaletteRail
            open={railOpen}
            onToggle={() => setRailOpen((v) => !v)}
            title={paletteTitle(false)}
            height={boardPx}
          >
            <PiecePalette
              onChoose={handleChoose}
              selectedId={pending?.pieceId ?? null}
              disabled={inputLocked}
            />
          </PaletteRail>
        </View>
      ) : (
        /* Narrow: board, controls, and the palette in a bottom sheet */
        <>
          <View style={hudStyles.center}>
            <Animated.View style={introStyle}>{board}</Animated.View>
          </View>
          {controls}
          <PaletteFab onPress={() => setSheetOpen(true)} />
          <BottomSheet
            open={sheetOpen}
            onClose={() => setSheetOpen(false)}
            title={paletteTitle(true)}
          >
            <PiecePalette
              onChoose={chooseFromSheet}
              selectedId={pending?.pieceId ?? null}
              disabled={inputLocked}
            />
          </BottomSheet>
        </>
      )}

      <LeaveGameModal
        open={confirmExitOpen}
        onStay={cancelExit}
        onLeave={confirmExit}
      />

      <HelpModal open={helpOpen} onClose={closeHelp} canPlace={canPlaceHere} />

      {/* Cancel / Skip row */}
      <View style={hudStyles.row}>
        <Pressable
          onPress={cancel}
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
            inputLocked && hudStyles.ctrlDisabled,
          ]}
        >
          <Text style={{ color: pal.btnText }}>Skip</Text>
        </Pressable>
      </View>

      {rollOverlay}

      <GameOverModal onPlayAgain={restart} onMainMenu={goToMainMenu} />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'stretch',
    gap: 16,
  },
  mt12: { marginTop: 12 },
  smallButton: {
    borderRadius: 6,
    padding: 10,
  },
  turnText: {
    fontSize: 18,
    fontWeight: '700',
  },
  wideLayout: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: 16,
    justifyContent: 'center',
  },
});
