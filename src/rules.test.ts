import { BOARD_SIZE } from './constants';
import { isLegalMove, playableAnchors } from './rules';
import { buildPlayers, makeEmptyBoard } from './state/helpers';
import { GameState, PlayerId, PlayerState, Shape } from './types';

describe('isLegalMove', () => {
  const emptyBoard = (): (PlayerId | null)[][] =>
    Array.from({ length: BOARD_SIZE }, () => Array(BOARD_SIZE).fill(null));

  const makePlayers = (hasPlayed: boolean): PlayerState[] => [
    {
      id: 0,
      color: 'blue',
      remaining: [],
      hasPlayed,
      isBot: false,
      score: 0,
      active: true,
    },
    {
      id: 1,
      color: 'yellow',
      remaining: [],
      hasPlayed: false,
      isBot: false,
      score: 0,
      active: true,
    },
    {
      id: 2,
      color: 'red',
      remaining: [],
      hasPlayed: false,
      isBot: false,
      score: 0,
      active: true,
    },
    {
      id: 3,
      color: 'green',
      remaining: [],
      hasPlayed: false,
      isBot: false,
      score: 0,
      active: true,
    },
  ];

  it('allows first move covering corner', () => {
    const state: GameState = {
      board: emptyBoard(),
      players: makePlayers(false),
      current: 0,
      history: [],
      winnerIds: null,
    };
    const shape: Shape = [[1]];
    expect(isLegalMove(state, 0, shape, { x: 0, y: 0 })).toBe(true);
  });

  it('rejects move touching existing piece along side', () => {
    const board = emptyBoard();
    board[0][0] = 0;
    const state: GameState = {
      board,
      players: makePlayers(true),
      current: 0,
      history: [],
      winnerIds: null,
    };
    const shape: Shape = [[1]];
    expect(isLegalMove(state, 0, shape, { x: 1, y: 0 })).toBe(false);
  });
});

describe('playableAnchors', () => {
  it('is the starting corner before the first move', () => {
    const players = buildPlayers(4);
    expect(playableAnchors(players, 1, makeEmptyBoard())).toEqual([
      { x: 19, y: 0 },
    ]);
  });

  it('lists free corner contacts a remaining piece can use', () => {
    const board = makeEmptyBoard();
    board[0][0] = 0; // blue's monomino in its corner
    const players = buildPlayers(4).map((p) =>
      p.id === 0 ? { ...p, hasPlayed: true, remaining: ['P2' as const] } : p,
    );
    // The only diagonal from (0,0) on the board is (1,1).
    expect(playableAnchors(players, 0, board)).toEqual([{ x: 1, y: 1 }]);
  });

  it('drops corners no remaining piece fits and players who are out', () => {
    const board = makeEmptyBoard();
    board[0][0] = 0;
    board[1][2] = 1; // blocks the domino both ways from (1,1)
    board[2][1] = 1;
    const players = buildPlayers(4).map((p) =>
      p.id === 0 ? { ...p, hasPlayed: true, remaining: ['P2' as const] } : p,
    );
    expect(playableAnchors(players, 0, board)).toEqual([]);
    const out = players.map((p) => (p.id === 2 ? { ...p, active: false } : p));
    expect(playableAnchors(out, 2, board)).toEqual([]);
  });
});
