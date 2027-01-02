import { useEffect, useRef, useState } from 'react';
import { Platform, Share } from 'react-native';
import { APP_NAME, SITE_URL } from './appInfo';
import { useStrings } from './i18n';

export type ShareOutcome = 'shared' | 'cancelled' | 'copied' | 'failed';

/**
 * Hands a message and an address (the game's, or a room's) to the system's share sheet. Browsers
 * without one get both copied instead.
 */
export async function shareGame(
  message: string,
  url = SITE_URL,
): Promise<ShareOutcome> {
  const both = `${message}\n${url}`;
  if (Platform.OS !== 'web') {
    try {
      // Android has no field for the address, so it goes in the message.
      const { action } = await Share.share({ message: both });
      return action === Share.dismissedAction ? 'cancelled' : 'shared';
    } catch {
      return 'failed';
    }
  }
  if (typeof navigator.share === 'function') {
    try {
      await navigator.share({
        title: APP_NAME,
        text: message,
        url,
      });
      return 'shared';
    } catch (e) {
      // Closing the sheet is a choice; anything else falls back to copying.
      if ((e as Error | undefined)?.name === 'AbortError') return 'cancelled';
    }
  }
  try {
    await navigator.clipboard.writeText(both);
    return 'copied';
  } catch {
    return 'failed';
  }
}

const SAY_MS = 2500;

/** Shares, one at a time, and gives a button what to say for a moment after. */
export function useShare() {
  const [said, setSaid] = useState<'copied' | 'failed' | null>(null);
  const busy = useRef(false);
  const mounted = useRef(true);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (timer.current !== null) clearTimeout(timer.current);
    };
  }, []);

  const share = async (message: string, url?: string) => {
    if (busy.current) return;
    busy.current = true;
    const outcome = await shareGame(message, url);
    busy.current = false;
    if (!mounted.current) return;
    if (timer.current !== null) clearTimeout(timer.current);
    setSaid(outcome === 'copied' || outcome === 'failed' ? outcome : null);
    timer.current = setTimeout(() => setSaid(null), SAY_MS);
  };
  const t = useStrings();
  return {
    said: said && (said === 'copied' ? t.copied : t.cantShare),
    share,
  };
}
