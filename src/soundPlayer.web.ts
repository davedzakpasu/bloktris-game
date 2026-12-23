import { Asset } from 'expo-asset';
import type { PlaySound } from './soundPlayer';

// On the web, expo-audio plays through <audio> elements, and Safari takes so
// long to restart one that the dice stuttered at every knock. Web Audio plays
// sounds decoded ahead of time, which costs next to nothing. It also has a
// volume on iPhone and iPad, where that of <audio> can't be changed.
let context: AudioContext | undefined;

/** Browsers keep the sound off until the player does something. */
const GESTURES = ['pointerup', 'touchend', 'click', 'keydown'];

function getContext(): AudioContext {
  if (context) return context;
  const ctx = new AudioContext();
  context = ctx;
  // For good: iOS also stops the sound after a call or a change of app.
  const wake = () => {
    if (ctx.state !== 'running')
      ctx.resume().catch((e) => console.debug('[sfx] still off', e));
  };
  GESTURES.forEach((name) => window.addEventListener(name, wake, true));
  return ctx;
}

export function loadSound(source: number): PlaySound {
  const ctx = getContext();
  const loading = fetch(Asset.fromModule(source).uri)
    .then((response) => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return response.arrayBuffer();
    })
    .then((data) => ctx.decodeAudioData(data));
  let sound: AudioBuffer | undefined;
  loading.then(
    (decoded) => (sound = decoded),
    (e) => console.debug('[sfx] could not load a sound', e),
  );

  return async (volume) => {
    // Late is worse than never: sounds started while it is off would all be
    // heard at once when it comes back on.
    if (!sound || ctx.state !== 'running') return;
    const gain = ctx.createGain();
    gain.gain.value = volume;
    gain.connect(ctx.destination);
    const node = ctx.createBufferSource();
    node.buffer = sound;
    node.connect(gain);
    node.start();
  };
}
