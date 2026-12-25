import {
  evictDurableObject,
  runDurableObjectAlarm,
  runInDurableObject,
} from 'cloudflare:test';
import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';
import { CLOSE, PING } from '../../src/online/protocol';
import { rollValue } from '../../src/state/turnOrder';
import { AWAY_MS, SILENT_MS, type Room } from '../src/room';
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
  it('takes the host and a second person', async () => {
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
      { type: 'start', botLevel: 'genius' },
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

describe('bots', () => {
  /** Ann, Bo and Cy, without Bo: seats 0 and 2, so there are gaps. */
  async function pair() {
    const code = await createRoom();
    const [ann, bo, cy] = [
      await Client.join(code, 'Ann'),
      await Client.join(code, 'Bo'),
      await Client.join(code, 'Cy'),
    ];
    bo.close();
    await ann.next('room', (m) => m.seats[1]?.connected === false);
    return { code, bo, clients: [ann, cy] };
  }

  /** The last of the states sent at once: where a person has to act. */
  async function settled(clients: Client[]) {
    let game = await everyone(clients);
    while (
      !game.state.winnerIds &&
      !game.state.meta?.rollPending &&
      game.state.players[game.state.current].isBot
    ) {
      game = await everyone(clients);
    }
    return game;
  }

  async function rolled(clients: Client[]) {
    clients[0].send({ type: 'start', botLevel: 'easy' });
    let game = await settled(clients);
    while (game.state.meta?.rollPending) {
      const seat = game.state.meta.rollQueue![0];
      clients.find((c) => c.seat === seat)!.send({ type: 'roll' });
      game = await settled(clients);
    }
    return game;
  }

  it('take the seats nobody is in, and those of people away', async () => {
    const { code, bo, clients } = await pair();
    clients[0].send({ type: 'start', botLevel: 'hard' });
    const { state } = await everyone(clients);
    expect(state.players.map((p) => p.isBot)).toEqual([
      false,
      true,
      false,
      true,
    ]);
    expect(state.players.map((p) => p.name)).toEqual([
      'Ann',
      undefined,
      'Cy',
      undefined,
    ]);
    expect(state.meta?.botLevel).toBe('hard');
    expect(state.meta?.rollQueue).toEqual([0, 2]);
    const room = await clients[0].next('room', (m) => !m.seats[1]);
    expect(room.seats.map((s) => s?.name)).toEqual([
      'Ann',
      undefined,
      'Cy',
      undefined,
    ]);

    const late = await Client.open(code);
    expect(
      await late.refused({ type: 'join', v: 1, name: '', token: bo.token }),
    ).toBe('started');
  });

  it('play their turns right after a person, move by move', async () => {
    const { clients } = await pair();
    let game = await rolled(clients);
    for (let i = 0; i < 6; i++) {
      const before = game.state.history.length;
      mover(clients, game).send(legalMove(game));
      let next = await everyone(clients);
      expect(next.state.history).toHaveLength(before + 1);
      while (next.state.players[next.state.current].isBot) {
        const moves = next.state.history.length;
        next = await everyone(clients);
        expect(next.state.history).toHaveLength(moves + 1);
      }
      game = next;
    }
  });

  it('finish the match once the people are out', async () => {
    const { clients } = await pair();
    let game = await rolled(clients);
    while (!game.state.winnerIds) {
      mover(clients, game).send({ type: 'skip' });
      game = await settled(clients);
    }
    const bots = game.state.players.filter((p) => p.isBot);
    expect(bots.every((p) => p.hasPlayed && !p.active)).toBe(true);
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
    ).toBe('started');
    expect(await thief.closed).toBe(CLOSE.started);

    const back = await Client.join(code, 'Other name', away.token);
    expect(back.seat).toBe(away.seat);
    const room = await back.next('room');
    expect(room.seats[back.seat]).toEqual({
      name: NAMES[back.seat],
      connected: true,
    });
    expect(await back.next('game')).toEqual(now);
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

describe('people who go', () => {
  type Inside = {
    room: { away: (number | null)[] };
    ctx: DurableObjectState;
  };
  const inside = <T>(code: string, fn: (room: Inside) => T) =>
    runInDurableObject(env.ROOMS.getByName(code), (room: Room) =>
      fn(room as unknown as Inside),
    );
  const alarm = (code: string) =>
    runDurableObjectAlarm(env.ROOMS.getByName(code));
  /** As if this seat had been away for so much longer. */
  const pass = (code: string, seat: number, ms: number) =>
    inside(code, ({ room }) => {
      room.away[seat]! -= ms;
    });
  const isGone = (seat: number) => (m: { seats: unknown[] }) =>
    (m.seats[seat] as { connected: boolean } | null)?.connected !== true;

  it('are replaced by a bot at once when they leave', async () => {
    const { code, clients, game } = await match();
    const leaver = mover(clients, game);
    const others = clients.filter((c) => c !== leaver);
    leaver.send({ type: 'leave' });
    const left = await everyone(others);
    expect(left.state.history).toHaveLength(0);
    const { isBot, name } = left.state.players[0];
    expect([isBot, name]).toEqual([true, NAMES[leaver.seat]]);
    // It was their turn: the bot plays it.
    expect((await everyone(others)).state.history).toHaveLength(1);
    // For good: the seat is not theirs any more.
    const back = await Client.open(code);
    expect(
      await back.refused({ type: 'join', v: 1, name: '', token: leaver.token }),
    ).toBe('started');
  });

  it('have their dice rolled', async () => {
    const { clients } = await fullRoom();
    clients[0].send({ type: 'start' });
    await everyone(clients);
    clients[0].send({ type: 'leave' });
    const others = clients.slice(1);
    await everyone(others);
    const { state } = await everyone(others);
    const { rngSeed, rolls, rollQueue } = state.meta!;
    expect(rolls![0]).toEqual([rollValue(rngSeed, 0, false, 0)]);
    expect(rollQueue).toEqual([1, 2, 3]);
    // To the end, with someone else gone who isn't next to roll.
    clients[2].send({ type: 'leave' });
    const two = [clients[1], clients[3]];
    let game = await everyone(two);
    while (game.state.meta?.rollPending) {
      const seat = game.state.meta.rollQueue![0];
      if (!game.state.players[seat].isBot) clients[seat].send({ type: 'roll' });
      game = await everyone(two);
    }
    expect(game.state.players[game.players[2]]).toMatchObject({
      isBot: true,
      name: 'Cy',
    });
  });

  it('are waited for a while, then a bot plays until they are back', async () => {
    const { code, clients, game } = await match();
    const away = mover(clients, game);
    const others = clients.filter((c) => c !== away);
    const pid = game.players[away.seat];
    away.close();
    await others[0].next('room', isGone(away.seat));
    await alarm(code);
    expect((await others[0].unread()).filter((m) => m.type === 'game')).toEqual(
      [],
    );

    await pass(code, away.seat, AWAY_MS);
    await alarm(code);
    await others[0].next('game', (m) => m.state.players[pid].isBot);
    const played = await others[0].next('game');
    expect(played.state.history).toHaveLength(1);

    const back = await Client.join(code, '', away.token);
    const now = await back.next('game');
    expect(now.state.players[pid].isBot).toBe(false);
    expect(now.state.history).toHaveLength(1);
    expect(await others[0].next('game')).toEqual(now);
  });

  it('are not played for while nobody is there', async () => {
    const { code, clients, game } = await match();
    const [last, ...rest] = [...clients].reverse();
    for (const c of rest) {
      c.close();
      await last.next('room', isGone(c.seat));
    }
    last.close();
    const none = () => inside(code, ({ room }) => room.away.join() === ',,,');
    await expect.poll(none).toBe(true);
    await alarm(code);
    // The first one back waits for the others from then on.
    const back = await Client.join(code, '', last.token);
    const { state } = await back.next('game');
    expect(state.history).toEqual(game.state.history);
    expect(state.players.some((p) => p.isBot)).toBe(false);
    const away = await inside(code, ({ room }) => [...room.away]);
    expect(away.filter((t) => t !== null)).toHaveLength(3);
  });

  it('leave a room that can be used again once all have left', async () => {
    const { code, clients } = await match();
    for (const c of clients) {
      c.send({ type: 'leave' });
      await c.closed;
    }
    expect((await Client.join(code, 'Ed')).seat).toBe(0);
  });

  it('are noticed when their connection falls silent', async () => {
    const { code, clients, game } = await match();
    const lost = mover(clients, game);
    const other = clients.find((c) => c !== lost)!;
    const pid = game.players[lost.seat];
    for (const c of clients) c.send(PING); // answered without the room
    await inside(code, ({ ctx }) => {
      for (const ws of ctx.getWebSockets()) {
        const joined = ws.deserializeAttachment() as { seat: number };
        if (joined.seat !== lost.seat) continue;
        ws.serializeAttachment({ ...joined, since: 0 });
        const real = ctx.getWebSocketAutoResponseTimestamp.bind(ctx);
        ctx.getWebSocketAutoResponseTimestamp = (w) =>
          (w.deserializeAttachment() as typeof joined | null)?.seat ===
          lost.seat
            ? new Date(Date.now() - SILENT_MS)
            : real(w);
      }
    });
    await alarm(code);
    await other.next('room', isGone(lost.seat));
    await other.next('game', (m) => m.state.players[pid].isBot);
    const after = await other.next('game');
    expect(after.state.history).toHaveLength(1);
    expect(after.state.players.filter((p) => p.isBot)).toHaveLength(1);
  });

  it('answers a ping', async () => {
    const { clients } = await match();
    clients[0].send(PING);
    await expect.poll(() => clients[0].pongs).toBe(1);
  });
});
