/* global jest */
// Native modules have no implementation under jest: use the official
// in-memory AsyncStorage mock (persist.ts saves through it).
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual(
    '@react-native-async-storage/async-storage/jest/async-storage-mock',
  ),
);

// react-native-svg 15.16 doesn't load under jest with RN 0.79 (Expo SDK 53
// expects 15.11.x). No test checks board graphics, so render SVG as Views.
jest.mock('react-native-svg', () => {
  const { createElement } = jest.requireActual('react');
  const { View } = jest.requireActual('react-native');
  const Stub = (props) => createElement(View, props);
  return new Proxy(
    { __esModule: true, default: Stub },
    { get: (target, key) => (key in target ? target[key] : Stub) },
  );
});
