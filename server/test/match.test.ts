import { evictDurableObject } from 'cloudflare:test';
import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';
import { CLOSE } from '../../src/online/protocol';
import { rollValue } from '../../src/state/turnOrder';
import {
  Client,
  createRoom,
  everyone,
  fullRoom,
  legalMove,
  match,
  mover,
} from './client';

const NAMES = ['Ann', 'Bo', 'Cy', 'Di'];

describe('starting', () => {
  it('takes the host and four players', async () => {
    const code = await createRoom();
    const ann = await Client.join(code);
    expect(await ann.refused({ type: 'start' })).toBe('not-ready');
    const bo = await Client.join(code);
    expect(await bo.refused({ type: 'start' })).toBe('not-host');
    expect(await ann.refused({ type: 'roll' })).toBe('no-match');
  });

  it('has each player roll in turn, then moves them to their colours', async () => {
    const { clients } = await fullRoom();
    clients[0].send({ type: 'start' });
    let game = await everyone(clients);
    expect(game.players).toEqual([0, 1, 2, 3]);
    expect(game.state.meta?.rollQueue).toEqual([0, 1, 2, 3]);

    expect(await clients[1].refused({ type: 'roll' })).toBe('not-your-turn');
    expect(
      await clients[0].refused({
        type: 'place',
        pieceId: 'P1',
        shape: [[1]],
        at: { x: 0, y: 0 },
      }),
    ).toBe('not-your-turn');

    clients[0].send({ type: 'roll' });
    game = await everyone(clients);
    const { rngSeed, rolls } = game.state.meta!;
    expect(rolls![0]).toEqual([rollValue(rngSeed, 0, false, 0)]);
  });

  it('knows who plays what after the roll', async () => {
    const { clients, game } = await match();
    const { state, players } = game;
    expect([...players].sort()).toEqual([0, 1, 2, 3]);
    // Each seat's player carries the name given on that seat...
    for (const { seat } of clients) {
      expect(state.players[players[seat]].name).toBe(NAMES[seat]);
    }
    // ...and the highest first roll starts.
    const first = state.meta!.rolls!.map((r) => r[0]);
    expect(first[mover(clients, game).seat]).toBe(Math.max(...first));
  });
});

describe('playing', () => {
  it('sends a legal move to everyone', async () => {
    const { clients, game } = await match();
    const move = legalMove(game);
    mover(clients, game).send(move);
    const { state } = await everyone(clients);
    expect(state.history).toEqual([
      { player: 0, pieceId: move.pieceId, shape: move.shape, at: move.at },
    ]);
    expect(state.current).toBe(1);
  });

  it('refuses an illegal move and tells nobody else', async () => {
    const { clients, game } = await match();
    const player = mover(clients, game);
    const place = (over: object) =>
      player.refused({ ...legalMove(game), ...over });
    // Away from the corner, off the board, and a shape no piece has.
    expect(await place({ at: { x: 9, y: 9 } })).toBe('illegal-move');
    expect(await place({ at: { x: -1, y: 0 } })).toBe('illegal-move');
    expect(await place({ shape: [[1, 0, 1]] })).toBe('illegal-move');
    expect(await place({ pieceId: 'nope' })).toBe('illegal-move');

    const others = clients.filter((c) => c !== player);
    for (const other of others) {
      const seen = await other.unread();
      expect(seen.filter((m) => m.type !== 'room')).toEqual([]);
    }
    player.send(legalMove(game)); // nothing was lost
    expect((await everyone(clients)).state.history).toHaveLength(1);
  });

  it('refuses a legal move from anyone but the player to move', async () => {
    const { clients, game } = await match();
    const move = legalMove(game);
    for (const other of clients) {
      if (other === mover(clients, game)) continue;
      expect(await other.refused(move)).toBe('not-your-turn');
      expect(await other.refused({ type: 'skip' })).toBe('not-your-turn');
    }
  });

  it('survives anything a client may send', async () => {
    const { code, clients, game } = await match();
    const player = mover(clients, game);
    const move = legalMove(game);
    for (const junk of [
      'not json',
      'null',
      '[]',
      { type: 'nope' },
      { ...move, at: null },
      { ...move, at: { x: '0', y: 0 } },
      { ...move, at: { x: 0.5, y: 0 } },
      { ...move, shape: [] },
      { ...move, shape: [null] },
      { ...move, shape: [[2]] },
      { ...move, shape: [[1], [1, 1]] },
      { type: 'join', v: 1, name: 'again' },
      { type: 'join', v: 1, name: 'x'.repeat(2000) },
    ]) {
      expect(await player.refused(junk)).toBe('bad-message');
    }
    const stranger = await Client.open(code);
    expect(await stranger.refused(move)).toBe('not-joined');
  });

  it('plays a match to its end, then another one', async () => {
    const { clients, game: first } = await match();
    let game = first;
    // A few moves each, then everybody passes for good.
    for (let i = 0; i < 12; i++) {
      mover(clients, game).send(legalMove(game));
      game = await everyone(clients);
    }
    while (!game.state.winnerIds) {
      expect(await clients[0].refused({ type: 'start' })).toBe('not-ready');
      mover(clients, game).send({ type: 'skip' });
      game = await everyone(clients);
    }
    expect(await clients[0].refused(legalMove(first))).toBe('no-match');

    clients[0].send({ type: 'start' });
    game = await everyone(clients);
    expect(game.players).toEqual([0, 1, 2, 3]);
    expect(game.state.history).toEqual([]);
    expect(game.state.meta?.rngSeed).not.toBe(first.state.meta?.rngSeed);
  });
});

describe('coming back', () => {
  it('gives the same seat back, with the match as it is now', async () => {
    const { code, clients, game } = await match();
    const away = clients.find((c) => c !== mover(clients, game))!;
    away.close();
    const others = clients.filter((c) => c !== away);
    await others[0].next(
      'room',
      (m) => m.seats[away.seat]?.connected === false,
    );

    // The match goes on without them, and nobody can take their place.
    mover(clients, game).send(legalMove(game));
    const now = await everyone(others);
    const thief = await Client.open(code);
    expect(
      await thief.refused({ type: 'join', v: 1, name: '', token: 'guess' }),
    ).toBe('full');

    const back = await Client.join(code, 'Other name', away.token);
    expect(back.seat).toBe(away.seat);
    const room = await back.next('room');
    expect(room.seats[back.seat]).toEqual({
      name: NAMES[back.seat],
      connected: true,
    });
    expect(await back.next('game')).toEqual(now);
  });

  it('keeps the seat of someone who leaves during a match', async () => {
    const { code, clients } = await match();
    clients[3].send({ type: 'leave' });
    await clients[3].closed;
    const back = await Client.join(code, '', clients[3].token);
    expect(back.seat).toBe(3);
  });

  it('closes the older of two connections of a player', async () => {
    const { code, clients } = await match();
    const back = await Client.join(code, '', clients[1].token);
    expect(await clients[1].closed).toBe(CLOSE.replaced);
    const room = await back.next('room');
    expect(room.seats.every((s) => s?.connected)).toBe(true);
    // Closing the old one doesn't make the player look gone.
    expect((await back.unread()).filter((m) => m.type === 'room')).toEqual([]);
  });

  it('carries on after the room has slept', async () => {
    const { code, clients, game } = await match();
    await evictDurableObject(env.ROOMS.getByName(code));
    mover(clients, game).send(legalMove(game));
    const next = await everyone(clients);
    expect(next.state.history).toHaveLength(1);
    expect(next.players).toEqual(game.players);
  });
});
