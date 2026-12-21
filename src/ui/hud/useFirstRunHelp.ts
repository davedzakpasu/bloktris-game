import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useRef } from 'react';

/** Set once the player has closed "How to play"; per device. */
export const HELP_SEEN_KEY = 'bloktris.help.seen.v1';

/**
 * Opens "How to play" by itself the first time a match goes live on this
 * device (`ready`), until the player has closed it once (`markHelpSeen`).
 */
export function useFirstRunHelp(ready: boolean, open: () => void) {
  const checked = useRef(false);
  const mounted = useRef(true);
  const openRef = useRef(open);
  openRef.current = open;

  useEffect(
    () => () => {
      mounted.current = false;
    },
    [],
  );

  useEffect(() => {
    if (!ready || checked.current) return;
    checked.current = true;
    AsyncStorage.getItem(HELP_SEEN_KEY)
      .then((seen) => {
        if (mounted.current && !seen) openRef.current();
      })
      .catch((e) => console.debug('[help] read failed:', e));
  }, [ready]);
}

export function markHelpSeen() {
  AsyncStorage.setItem(HELP_SEEN_KEY, '1').catch((e) =>
    console.debug('[help] save failed:', e),
  );
}
