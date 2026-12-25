/**
 * A bare page to try the room server by hand, one tab per player:
 * `npm run dev` and `npm run playground`. Never published.
 */
import { botMove } from '../../src/bots';
import {
  PING,
  PING_MS,
  PONG,
  PROTOCOL_VERSION,
  type ClientMessage,
  type Seat,
  type ServerMessage,
} from '../../src/online/protocol';

const HOST = 'localhost:8787';
const COLORS = ['#3b82f6', '#f59e0b', '#ef4444', '#10b981'];
const NAMES = ['Blue', 'Yellow', 'Red', 'Green'];

const $ = (id: string) => document.getElementById(id)!;
const field = (id: string) => $(id) as HTMLInputElement;

let ws: WebSocket | undefined;
let me: { seat: Seat; token: string } | undefined;
let game: Extract<ServerMessage, { type: 'game' }> | undefined;

function log(text: string) {
  $('log').prepend(`${new Date().toLocaleTimeString()}  ${text}\n`);
}

const send = (msg: ClientMessage) => {
  if (ws?.readyState !== WebSocket.OPEN) return log('not connected');
  ws.send(JSON.stringify(msg));
};

function connect(token?: string) {
  ws?.close();
  const socket = new WebSocket(`ws://${HOST}/rooms/${field('code').value}/ws`);
  ws = socket;
  socket.onopen = () =>
    send({
      type: 'join',
      v: PROTOCOL_VERSION,
      name: field('name').value,
      token,
    });
  socket.onmessage = (e) => {
    if (e.data !== PONG) receive(JSON.parse(e.data));
  };
  const beat = setInterval(() => {
    if (socket.readyState === WebSocket.OPEN) socket.send(PING);
  }, PING_MS);
  socket.onclose = (e) => {
    clearInterval(beat);
    log(`closed: ${e.code} ${e.reason}`);
  };
}

function receive(msg: ServerMessage) {
  switch (msg.type) {
    case 'welcome':
      me = msg;
      return log(`you have seat ${msg.seat + 1}`);
    case 'room':
      $('room').textContent = msg.seats
        .map((s, i) => {
          const marks = [
            i === msg.host && 'host',
            i === me?.seat && 'you',
            s && !s.connected && 'away',
          ].filter(Boolean);
          const name = s?.name ?? 'empty';
          return `${i + 1}. ${name}${marks.length ? ` (${marks.join(', ')})` : ''}`;
        })
        .join('   ');
      return log('room changed');
    case 'error':
      return log(`refused: ${msg.code}`);
    case 'game':
      game = msg;
      log(`match: ${msg.state.history.length} moves`);
      return draw();
  }
}

function draw() {
  if (!game || !me) return;
  const { state, players } = game;
  const pid = players[me.seat];
  const { rollPending, rollQueue, rolls } = state.meta ?? {};
  $('turn').textContent = rollPending
    ? `Dice: ${JSON.stringify(rolls)}, seat ${rollQueue![0] + 1} rolls`
    : state.winnerIds
      ? `Over. Won by ${state.winnerIds.map((w) => NAMES[w]).join(', ')}`
      : `You play ${NAMES[pid]}. ${
          state.current === pid
            ? 'Your turn'
            : `${NAMES[state.current]} to move`
        }`;
  $('board').replaceChildren(
    ...state.board.flat().map((cell) => {
      const square = document.createElement('i');
      if (cell !== null) square.style.background = COLORS[cell];
      return square;
    }),
  );
}

/** A real move for whoever is to play, even out of turn: the server decides. */
function move(shift: number) {
  if (!game) return log('no match');
  const found = botMove(game.state, game.state.current);
  if (!found) return log('nothing fits: pass');
  const { pieceId, shape, at } = found;
  send({ type: 'place', pieceId, shape, at: { x: at.x + shift, y: at.y } });
}

$('create').onclick = async () => {
  const res = await fetch(`http://${HOST}/rooms`, { method: 'POST' });
  field('code').value = ((await res.json()) as { code: string }).code;
  connect();
};
$('join').onclick = () => connect();
$('back').onclick = () => connect(me?.token);
$('drop').onclick = () => ws?.close();
$('start').onclick = () => send({ type: 'start' });
$('roll').onclick = () => send({ type: 'roll' });
$('skip').onclick = () => send({ type: 'skip' });
$('leave').onclick = () => send({ type: 'leave' });
$('legal').onclick = () => move(0);
$('illegal').onclick = () => move(50); // off the board
