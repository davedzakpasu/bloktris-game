import { runDurableObjectAlarm, runInDurableObject } from 'cloudflare:test';
import { env, exports } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';
import { CLOSE, readCode } from '../../src/online/protocol';
import { addressOf } from '../src/address';
import { ROOM_TTL_MS, type Room } from '../src/room';
import { Client, createRoom, fullRoom } from './client';

describe('creating a room', () => {
  it('gives a code to share', async () => {
    const code = await createRoom();
    expect(readCode(code)).toBe(code);
    expect(await createRoom()).not.toBe(code);
  });

  it('lets pages of other sites ask, and nothing but POST', async () => {
    const ask = (method: string) =>
      exports.default.fetch('https://rooms.test/rooms', { method });
    const options = await ask('OPTIONS');
    expect(options.status).toBe(204);
    expect(options.headers.get('Access-Control-Allow-Origin')).toBe('*');
    const get = await ask('GET');
    expect(get.status).toBe(405);
    await get.text();
  });

  it('stops someone who opens too many, and nobody else', async () => {
    const ask = async (ip: string) => {
      const res = await exports.default.fetch('https://rooms.test/rooms', {
        method: 'POST',
        headers: { 'CF-Connecting-IP': ip },
      });
      await res.text();
      return res;
    };
    for (let i = 0; i < 10; i++)
      expect((await ask('192.0.2.1')).status).toBe(201);
    // A new minute may have begun meanwhile.
    let refused = await ask('192.0.2.1');
    for (let i = 0; i < 10 && refused.ok; i++) refused = await ask('192.0.2.1');
    expect(refused.status).toBe(429);
    // Without this, a page can't tell it from a lost connection.
    expect(refused.headers.get('Access-Control-Allow-Origin')).toBe('*');
    expect((await ask('192.0.2.2')).status).toBe(201);
  });

  it('turns away an address that tries too many codes', async () => {
    const code = await createRoom();
    const from = (ip: string) => Client.open(code, { 'CF-Connecting-IP': ip });
    const answer = (client: Client) =>
      Promise.race([
        client.closed,
        // Let in: the room answers whatever is sent.
        client.next('error').then(() => 'in'),
      ]);
    const knock = async (ip: string) => {
      const client = await from(ip);
      client.send('hello');
      return answer(client);
    };
    for (let i = 0; i < 60; i++) expect(await knock('192.0.2.3')).toBe('in');
    // A new minute may have begun meanwhile.
    let last = await knock('192.0.2.3');
    for (let i = 0; i < 60 && last === 'in'; i++)
      last = await knock('192.0.2.3');
    expect(last).toBe(CLOSE.tooMany);
    expect(await knock('192.0.2.4')).toBe('in');
  });

  it('counts the addresses of one IPv6 connection as one', () => {
    const home = addressOf('2001:db8:0:7:1:2:3:4');
    expect(home).toBe('2001:db8:0:7');
    expect(addressOf('2001:0db8::7:a:b:c:d')).toBe(home);
    expect(addressOf('2001:db8:0:8::1')).not.toBe(home);
    expect(addressOf('2001:db8::1')).toBe('2001:db8:0:0');
    expect(addressOf('192.0.2.1')).toBe('192.0.2.1');
  });

  it('never opens the same code twice', async () => {
    const code = await createRoom();
    expect(await env.ROOMS.getByName(code).create(code)).toBe(false);
  });
});

describe('joining', () => {
  it('gives each player a seat, and tells the others', async () => {
    const code = await createRoom();
    const ann = await Client.join(code, '  Ann ');
    const alone = await ann.next('room');
    expect(alone).toEqual({
      type: 'room',
      seats: [{ name: 'Ann', connected: true }, null, null, null],
      host: 0,
    });

    const guest = await Client.join(code.toLowerCase());
    expect([ann.seat, guest.seat]).toEqual([0, 1]);
    expect(guest.token).not.toBe(ann.token);
    const both = await ann.next('room');
    expect(both.seats[1]).toEqual({ name: 'Player 2', connected: true });
    expect(await guest.next('room')).toEqual(both);
    // Tokens open other people's seats: they are for their owner only.
    expect(JSON.stringify(both)).not.toContain(ann.token);
  });

  it('turns a fifth player away', async () => {
    const { code, clients } = await fullRoom();
    const fifth = await Client.open(code);
    expect(await fifth.refused({ type: 'join', v: 1, name: 'Ed' })).toBe(
      'full',
    );
    expect(await fifth.closed).toBe(CLOSE.full);
    const rooms = (await clients[3].unread()).filter((m) => m.type === 'room');
    expect(rooms).toHaveLength(1); // only its own arrival
  });

  it('says so when there is no such room', async () => {
    const lost = await Client.open('AAAAA');
    expect((await lost.next('error')).code).toBe('no-room');
    expect(await lost.closed).toBe(CLOSE.noRoom);
  });

  it('asks an app of another version to update', async () => {
    const old = await Client.open(await createRoom());
    expect(await old.refused({ type: 'join', v: 0, name: '' })).toBe(
      'old-version',
    );
    expect(await old.closed).toBe(CLOSE.oldVersion);
  });

  it('refuses addresses that are not a room socket', async () => {
    const get = async (path: string) => {
      const res = await exports.default.fetch(`https://rooms.test${path}`);
      await res.text();
      return res.status;
    };
    expect(await get('/rooms/nope/ws')).toBe(404);
    expect(await get('/')).toBe(404);
    expect(await get(`/rooms/${await createRoom()}/ws`)).toBe(426);
  });
});

describe('leaving before a match', () => {
  it('frees the seat at once, and the next player hosts', async () => {
    const { code, clients } = await fullRoom();
    clients[0].send({ type: 'leave' });
    expect(await clients[0].closed).toBe(1000);
    const room = await clients[1].next('room', (m) => !m.seats[0]);
    expect(room.host).toBe(1);
    expect((await Client.join(code, 'Ed')).seat).toBe(0);
  });

  it('keeps the seat of a lost connection until someone needs it', async () => {
    const { code, clients } = await fullRoom();
    clients[2].close();
    const room = await clients[0].next(
      'room',
      (m) => m.seats[2]?.connected === false,
    );
    expect(room.seats[2]).toEqual({ name: 'Cy', connected: false });

    const back = await Client.join(code, '', clients[2].token);
    expect(back.seat).toBe(2);

    back.close();
    await clients[0].next('room', (m) => m.seats[2]?.connected === true);
    await clients[0].next('room', (m) => m.seats[2]?.connected === false);
    const ed = await Client.join(code, 'Ed');
    expect(ed.seat).toBe(2);
    expect(ed.token).not.toBe(back.token);
  });
});

describe('an unused room', () => {
  const setLastUsed = (code: string, lastUsed: number) =>
    runInDurableObject(env.ROOMS.getByName(code), (room: Room) => {
      (room as unknown as { room: { lastUsed: number } }).room.lastUsed =
        lastUsed;
    });

  it('is deleted after a day', async () => {
    const code = await createRoom();
    const ann = await Client.join(code);
    const stub = env.ROOMS.getByName(code);

    // Used lately: the alarm only sets itself again.
    expect(await runDurableObjectAlarm(stub)).toBe(true);
    expect(await ann.refused('?')).toBe('bad-message');

    await setLastUsed(code, Date.now() - ROOM_TTL_MS - 1);
    expect(await runDurableObjectAlarm(stub)).toBe(true);
    expect(await ann.closed).toBe(CLOSE.noRoom);
    const late = await Client.open(code);
    expect((await late.next('error')).code).toBe('no-room');
    expect(await runDurableObjectAlarm(stub)).toBe(false);
  });
});
