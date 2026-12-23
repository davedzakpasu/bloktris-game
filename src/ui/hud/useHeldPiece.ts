import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { placementsFor } from '../../placements';
import { isLegalMove, playableAnchors } from '../../rules';
import { flipH, rotate90 } from '../../shape';
import type { Coord, GameState, PieceId, PlayerId, Shape } from '../../types';
import {
  clampToBoard,
  cornerSpot,
  firstSpot,
  nearest,
  spotCovers,
  turnedAs,
  turnSpot,
} from '../hudUtils';

export type Held = { pieceId: PieceId; shape: Shape; at: Coord };

/** Close to a legal spot, the piece settles into it (in cells). */
const MAGNET = 1.2;

/**
 * The piece in the player's hand: picking it up, turning it and moving it
 * over the board. `me` is the player at the device. Against bots a piece can
 * be lined up during their turns, so it stays in hand; on a shared device it
 * goes back when the turn passes on.
 */
export function useHeldPiece(state: GameState, me: PlayerId, enabled: boolean) {
  const [held, setHeld] = useState<Held | null>(null);
  const { board, players } = state;
  const hand = players[me]?.remaining;

  // Another player's turn on this device, or the piece is gone.
  useEffect(() => setHeld(null), [me, enabled]);
  const has = !!held && !!hand?.includes(held.pieceId);
  const piece = has && enabled ? held : null;

  const pieceId = piece?.pieceId;
  const fits = useMemo(
    () => (pieceId ? placementsFor({ board, players }, me, pieceId) : []),
    [pieceId, board, players, me],
  );
  /** Corners a move can start from: with a piece in hand, only its own. */
  const corners = useMemo(() => {
    if (!enabled || !players[me]) return [];
    const all = playableAnchors(players, me, board);
    return pieceId
      ? all.filter((c) => fits.some((f) => spotCovers(f, c)))
      : all;
  }, [enabled, players, me, board, pieceId, fits]);

  const latest = useRef({ state, me, piece, fits, corners });
  latest.current = { state, me, piece, fits, corners };

  const put = (spot: { shape: Shape; at: Coord }) =>
    setHeld(
      (h) =>
        h &&
        (h.at.x === spot.at.x && h.at.y === spot.at.y && h.shape === spot.shape
          ? h
          : { pieceId: h.pieceId, shape: spot.shape, at: spot.at }),
    );

  const pick = useCallback((id: PieceId, shape: Shape) => {
    const { state: s, me: pid } = latest.current;
    const spot = firstSpot(placementsFor(s, pid, id), shape);
    setHeld({ pieceId: id, shape: spot.shape, at: spot.at });
  }, []);

  const turn = (fn: (s: Shape) => Shape) => {
    if (piece) put(turnSpot(piece, fn(piece.shape), fits, corners));
  };

  /** Over this top-left cell, or in the legal spot right beside it. */
  const moveTo = useCallback((at: Coord) => {
    const { state: s, me: pid, piece: p, fits: f } = latest.current;
    if (!p) return;
    const { shape } = p;
    if (isLegalMove(s, pid, shape, at)) {
      put({ shape, at });
      return;
    }
    const near = nearest(
      turnedAs(f, shape),
      { x: at.x + shape[0].length / 2, y: at.y + shape.length / 2 },
      MAGNET,
    );
    put({ shape, at: near?.at ?? at });
  }, []);

  /** One step at a time (arrow keys), with no magnet to step out of. */
  const nudge = (dx: number, dy: number) => {
    if (!piece) return;
    const { shape, at } = piece;
    put({ shape, at: clampToBoard(shape, { x: at.x + dx, y: at.y + dy }) });
  };

  /** A tap at this point: true when there was a ring to go to. */
  const toCorner = useCallback((point: Coord) => {
    const { piece: p, fits: f, corners: c } = latest.current;
    const spot = p && cornerSpot(p, point, f, c);
    if (spot) put(spot);
    return !!spot;
  }, []);

  return {
    held: piece,
    corners,
    legal: !!piece && isLegalMove(state, me, piece.shape, piece.at),
    pick,
    rotate: () => turn(rotate90),
    flip: () => turn(flipH),
    moveTo,
    nudge,
    toCorner,
    drop: useCallback(() => setHeld(null), []),
  };
}
