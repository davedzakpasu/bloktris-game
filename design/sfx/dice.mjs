// Writes the knocks of the dice on the board: node design/sfx/dice.mjs
// Six of them, a little different, so that a throw never repeats itself.
import { writeFileSync } from 'node:fs';

const RATE = 44100;
const SECONDS = 0.12;
const PEAK = 0.5;
const PITCHES = [1, 1.09, 0.93, 1.16, 0.97, 1.05];
// What rings when a die lands on a felt-lined board: Hz, loudness, decay (s).
// Low and short, as felt swallows the bright part of the knock.
const MODES = [
  [210, 0.9, 0.02],
  [540, 0.4, 0.011],
  [1150, 0.15, 0.006],
];

/** Seeded, so that the files come out the same every time. */
function random(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

PITCHES.forEach((pitch, n) => {
  const rand = random(n + 1);
  const modes = MODES.map(([hz, gain, decay]) => ({
    hz: hz * pitch * (0.97 + rand() * 0.06),
    gain: gain * (0.75 + rand() * 0.5),
    decay,
  }));
  const length = Math.round(RATE * SECONDS);
  const samples = Array.from({ length }, (_, i) => {
    const t = i / RATE;
    let v = (rand() * 2 - 1) * 0.12 * Math.exp(-t / 0.0015); // the click
    for (const m of modes)
      v += m.gain * Math.sin(2 * Math.PI * m.hz * t) * Math.exp(-t / m.decay);
    // No clicks at either end.
    return v * Math.min(1, t / 0.0004) * Math.min(1, (length - 1 - i) / 400);
  });
  const loudest = samples.reduce((m, v) => Math.max(m, Math.abs(v)), 0);

  const wav = Buffer.alloc(44 + length * 2);
  wav.write('RIFF', 0);
  wav.writeUInt32LE(36 + length * 2, 4);
  wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20); // PCM
  wav.writeUInt16LE(1, 22); // mono
  wav.writeUInt32LE(RATE, 24);
  wav.writeUInt32LE(RATE * 2, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write('data', 36);
  wav.writeUInt32LE(length * 2, 40);
  samples.forEach((v, i) =>
    wav.writeInt16LE(Math.round((v / loudest) * PEAK * 32767), 44 + i * 2),
  );
  writeFileSync(
    new URL(`../../assets/sfx/die${n + 1}.wav`, import.meta.url),
    wav,
  );
});
