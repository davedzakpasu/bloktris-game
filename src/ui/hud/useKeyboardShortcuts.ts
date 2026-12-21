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
};

/**
 * Web keyboard shortcuts: R rotate, F flip, Enter/Space place, Esc cancel.
 * Subscribes once; the listener reads the latest handlers from a ref, so it
 * never acts on a stale piece, ghost position or game state.
 */
export function useKeyboardShortcuts(shortcuts: Shortcuts) {
  const latest = useRef(shortcuts);
  latest.current = shortcuts;

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const onKey = (e: KeyboardEvent) => {
      const s = latest.current;
      if (!s.enabled || !s.hasPiece) return;

      const t = e.target as HTMLElement | null;
      const tag = t?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || t?.isContentEditable) {
        return;
      }

      let action: (() => void) | null = null;
      if (e.key === 'r' || e.key === 'R') action = s.onRotate;
      else if (e.key === 'f' || e.key === 'F') action = s.onFlip;
      else if ((e.key === 'Enter' || e.key === ' ') && s.hasGhost)
        action = s.onPlace;
      else if (e.key === 'Escape') action = s.onCancel;

      if (action) {
        e.preventDefault();
        action();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}
