export type Shape = number[][]; // 2D matrix, 1 = filled
export type Orientation = Shape;

export type Coord = { x: number; y: number };

export type PlayerId = 0 | 1 | 2 | 3;

export type PlayerColor = 'blue' | 'yellow' | 'red' | 'green';

export type PieceId =
  | 'P1'
  | 'P2'
  | 'I3'
  | 'L3'
  | 'I4'
  | 'O4'
  | 'L4'
  | 'T4'
  | 'S4'
  | 'F5'
  | 'I5'
  | 'L5'
  | 'P5'
  | 'N5'
  | 'T5'
  | 'U5'
  | 'V5'
  | 'W5'
  | 'X5'
  | 'Y5'
  | 'Z5';

/** How well the bots play. */
export type BotLevel = 'easy' | 'normal' | 'hard';

export interface PieceDef {
  id: PieceId;
  cells: Coord[]; // minimal footprint
  size: number; // number of squares
}

export interface PlacedPiece {
  pieceId: PieceId;
  player: PlayerId;
  at: Coord; // top-left on board grid
  shape: Shape; // orientation used
}

export interface PlayerState {
  id: PlayerId;
  color: PlayerColor;
  remaining: PieceId[];
  hasPlayed: boolean; // for corner rule
  isBot: boolean;
  /** What a person on a shared device is called; older saves have none. */
  name?: string;
  score: number; // -1 per square left; +15/+20 for placing every piece (higher wins)
  active: boolean; // eliminated (no legal moves) => false
}

/** Extra per-match info used by UI and pre-game flow */
export interface MatchMeta {
  /** Stable identifier for this match (e.g., "2025-08-09-ABCD"). */
  matchId?: string;

  /** Seed to drive deterministic RNG for dice animation & order resolution. */
  rngSeed?: string;

  /** How well this match's bots play; fixed when it starts. */
  botLevel?: BotLevel;

  /** True while we are in the interactive roll phase (before reordering players). */
  rollPending?: boolean;

  /** Human seats still to roll, in order; bots roll by themselves. */
  rollQueue?: PlayerId[];

  /**
   * Each original seat's rolls: the first, then one per tie they were in.
   * Empty until that seat has rolled.
   */
  rolls?: number[][];

  /** While tied humans roll again: the groups of seats that tied. */
  ties?: PlayerId[][];

  /** The settled result in color order (Blue→Yellow→Red→Green). */
  lastRoll?: { color: PlayerColor; rolls: number[] }[];

  /** Prevents re-showing the results overlay within the same match. */
  showedRollOnce?: boolean;

  /**
   * During the dice roll: the unfinished match this one would replace. It
   * comes back if the roll is cancelled and is dropped once play starts.
   */
  previous?: GameState;

  hydrated?: boolean;
  order?: PlayerId[];
}

export interface GameState {
  board: (PlayerId | null)[][];
  players: PlayerState[];
  current: PlayerId;
  history: PlacedPiece[];
  winnerIds: PlayerId[] | null;

  /** Optional per-match metadata used by UI (dice, seeds, overlays). */
  meta?: MatchMeta;
}
