import { renderHook } from '@testing-library/react-native';
import { Platform } from 'react-native';
import { useKeyboardShortcuts } from './useKeyboardShortcuts';

describe('useKeyboardShortcuts', () => {
  const os = Platform.OS;
  let press: (key: string, target?: unknown) => { preventDefault: jest.Mock };
  let click: () => void;

  beforeEach(() => {
    Platform.OS = 'web';
    // Not there under Jest; the file has a window of its own.
    window.removeEventListener = jest.fn();
    window.addEventListener = jest.fn((type, listener) => {
      if (type === 'pointerdown') {
        click = listener as () => void;
        return;
      }
      press = (key, target = null) => {
        const event = { key, target, preventDefault: jest.fn() };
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

  it('leaves Enter and Space to the button the keyboard is on', () => {
    const { onPlace, onMove } = setup(true);
    const button = { blur: jest.fn(), closest: () => button };
    press('Tab');
    expect(press('Enter', button).preventDefault).not.toHaveBeenCalled();
    expect(press(' ', button).preventDefault).not.toHaveBeenCalled();
    expect(onPlace).not.toHaveBeenCalled();

    // An arrow key goes back to the board.
    press('ArrowUp', button);
    expect(onMove).toHaveBeenCalledTimes(1);
    expect(button.blur).toHaveBeenCalled();
  });

  it('places the piece after a click on a button', () => {
    const { onPlace } = setup(true);
    const button = { blur: jest.fn(), closest: () => button };
    click();
    press('Enter', button);
    expect(onPlace).toHaveBeenCalledTimes(1);
  });

  it('leaves the keys alone with an empty hand', () => {
    const { onMove } = setup(false);
    expect(press('ArrowDown').preventDefault).not.toHaveBeenCalled();
    expect(onMove).not.toHaveBeenCalled();
  });
});
