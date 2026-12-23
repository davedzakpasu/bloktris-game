import { renderHook } from '@testing-library/react-native';
import { Platform } from 'react-native';
import { useKeyboardShortcuts } from './useKeyboardShortcuts';

describe('useKeyboardShortcuts', () => {
  const os = Platform.OS;
  let press: (key: string) => { preventDefault: jest.Mock };

  beforeEach(() => {
    Platform.OS = 'web';
    // Not there under Jest; the file has a window of its own.
    window.removeEventListener = jest.fn();
    window.addEventListener = jest.fn((_type, listener) => {
      press = (key) => {
        const event = { key, target: null, preventDefault: jest.fn() };
        (listener as (e: unknown) => void)(event);
        return event;
      };
    }) as typeof window.addEventListener;
  });
  afterEach(() => {
    Platform.OS = os;
  });

  const setup = (hasPiece: boolean) => {
    const keys = {
      enabled: true,
      hasPiece,
      hasGhost: hasPiece,
      onRotate: jest.fn(),
      onFlip: jest.fn(),
      onPlace: jest.fn(),
      onCancel: jest.fn(),
      onMove: jest.fn(),
    };
    renderHook(() => useKeyboardShortcuts(keys));
    return keys;
  };

  it('moves the held piece with the arrow keys', () => {
    const { onMove, onPlace } = setup(true);
    for (const key of ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']) {
      expect(press(key).preventDefault).toHaveBeenCalled();
    }
    expect(onMove.mock.calls).toEqual([
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ]);
    press('Enter');
    expect(onPlace).toHaveBeenCalledTimes(1);
  });

  it('leaves the keys alone with an empty hand', () => {
    const { onMove } = setup(false);
    expect(press('ArrowDown').preventDefault).not.toHaveBeenCalled();
    expect(onMove).not.toHaveBeenCalled();
  });
});
