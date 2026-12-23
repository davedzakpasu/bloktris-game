import { createAudioPlayer, type AudioPlayer } from 'expo-audio';
import { getSettings } from './settings';

/* eslint-disable @typescript-eslint/no-require-imports -- Metro bundles assets via require() */
const SOURCES = {
  place: require('../assets/sfx/place.mp3'),
  invalid: require('../assets/sfx/invalid.mp3'),
  start: require('../assets/sfx/start.wav'),
  turn: require('../assets/sfx/turn.wav'),
  out: require('../assets/sfx/out.wav'),
  win: require('../assets/sfx/win.wav'),
  die1: require('../assets/sfx/die1.wav'),
  die2: require('../assets/sfx/die2.wav'),
  die3: require('../assets/sfx/die3.wav'),
  die4: require('../assets/sfx/die4.wav'),
  die5: require('../assets/sfx/die5.wav'),
  die6: require('../assets/sfx/die6.wav'),
} as const;
/* eslint-enable @typescript-eslint/no-require-imports */

type Cue = keyof typeof SOURCES;

// One reusable player per cue: created once, rewound on every play.
const players: Partial<Record<Cue, AudioPlayer | null>> = {};

function playerFor(cue: Cue): AudioPlayer | null {
  if (players[cue] === undefined) {
    try {
      players[cue] = createAudioPlayer(SOURCES[cue]);
    } catch (e) {
      // Sound is optional: never let audio failures break the game.
      console.debug(`[sfx] could not load "${cue}"`, e);
      players[cue] = null;
    }
  }
  return players[cue] ?? null;
}

async function play(cue: Cue, volume = 1) {
  if (!getSettings().sound) return;
  const player = playerFor(cue);
  if (!player) return;
  try {
    if (player.volume !== volume) player.volume = volume;
    await player.seekTo(0);
    player.play();
  } catch (e) {
    console.debug(`[sfx] could not play "${cue}"`, e);
  }
}

/** Preload every cue so the first play has no delay. Safe to call repeatedly. */
export function initSfx() {
  (Object.keys(SOURCES) as Cue[]).forEach(playerFor);
}

export function playPlace() {
  void play('place');
}

export function playInvalid() {
  void play('invalid');
}

export function playStart() {
  void play('start');
}

/** The bots are done: it is the player's turn. */
export function playTurn() {
  void play('turn');
}

/** A player can't move any more. */
export function playOut() {
  void play('out');
}

export function playWin() {
  void play('win');
}

// Knocks come faster than one of them lasts, so they take turns.
const KNOCKS = ['die1', 'die2', 'die3', 'die4', 'die5', 'die6'] as const;
let knock = 0;

/** A die hits the board, as hard as `force` (0 to 1). */
export function playDie(force: number) {
  knock = (knock + 1) % KNOCKS.length;
  void play(KNOCKS[knock], 0.15 + 0.85 * force);
}
