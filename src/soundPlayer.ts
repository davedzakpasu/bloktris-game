import { createAudioPlayer } from 'expo-audio';

/** Starts a sound from its beginning, at a volume from 0 to 1. */
export type PlaySound = (volume: number) => Promise<void>;

/**
 * Loads a sound of the app (what `require` gives) to be played many times.
 * The web has its own version of this file.
 */
export function loadSound(source: number): PlaySound {
  const player = createAudioPlayer(source);
  return async (volume) => {
    if (player.volume !== volume) player.volume = volume;
    await player.seekTo(0);
    player.play();
  };
}
