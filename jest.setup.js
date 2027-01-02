/* global jest */
// Native modules have no implementation under jest: use the official
// in-memory AsyncStorage mock (persist.ts saves through it).
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual(
    '@react-native-async-storage/async-storage/jest/async-storage-mock',
  ),
);

// Sound needs native audio modules; no test checks it, so silence it.
jest.mock('./src/sfx', () => ({
  initSfx: jest.fn(),
  playPlace: jest.fn(),
  playInvalid: jest.fn(),
  playStart: jest.fn(),
  playTurn: jest.fn(),
  playOut: jest.fn(),
  playWin: jest.fn(),
  playDie: jest.fn(),
}));

// The device speaks English, so the tests read the same everywhere.
jest.mock('expo-localization', () => ({
  getLocales: jest.fn(() => [{ languageCode: 'en' }]),
}));

// Haptics call native modules; record the calls instead.
jest.mock('./src/haptics', () => ({
  hapticDie: jest.fn(),
  hapticPlace: jest.fn(),
  hapticInvalid: jest.fn(),
}));
