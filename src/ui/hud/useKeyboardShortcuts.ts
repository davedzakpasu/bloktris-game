import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';

type Shortcuts = {
  /** Shortcuts do nothing while false (not the human's turn, overlay up…). */
  enabled: boolean;
  hasPiece: boolean;
  hasGhost: boolean;
  onRotate: () => void;
  onFlip: () => void;
  onPlace: () => void;
  onCancel: () => void;
  onMove: (dx: number, dy: number) => void;
};

const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

/**
 * Web keyboard shortcuts: arrows move, R rotate, F flip, Enter/Space place,
 * Esc cancel. Enter and Space are left to a button the keyboard went to; one
 * that was only clicked doesn't count, nor does it after an arrow key.
 * Subscribes once; the listener reads the latest handlers from a ref, so it
 * never acts on a stale piece, ghost position or game state.
 */
export function useKeyboardShortcuts(shortcuts: Shortcuts) {
  const latest = useRef(shortcuts);
  latest.current = shortcuts;

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    let clicked = false;
    const onPointer = () => {
      clicked = true;
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Tab') clicked = false;
      const s = latest.current;
      if (!s.enabled || !s.hasPiece) return;

      const t = e.target as HTMLElement | null;
      const tag = t?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || t?.isContentEditable) {
        return;
      }

      const button = t?.closest?.<HTMLElement>('button, a, [role="button"]');
      if (button && !clicked && (e.key === 'Enter' || e.key === ' ')) return;
      // Back to the board: the next Enter places the piece.
      if (button && ARROWS[e.key]) button.blur();

      let action: (() => void) | null = null;
      if (e.key === 'r' || e.key === 'R') action = s.onRotate;
      else if (e.key === 'f' || e.key === 'F') action = s.onFlip;
      else if ((e.key === 'Enter' || e.key === ' ') && s.hasGhost)
        action = s.onPlace;
      else if (e.key === 'Escape') action = s.onCancel;
      else if (ARROWS[e.key]) action = () => s.onMove(...ARROWS[e.key]);

      if (action) {
        e.preventDefault();
        action();
      }
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onPointer, true);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onPointer, true);
    };
  }, []);
}
