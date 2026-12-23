import { useState } from 'react';
import { Platform } from 'react-native';

/**
 * Whether to mark a control as focused: only when the keyboard got there, as
 * browsers do themselves. (react-native-web's `focused` is also true after a
 * click.) Spread `props` on the Pressable.
 */
export function useFocusRing() {
  const [ring, setRing] = useState(false);
  const props =
    Platform.OS === 'web'
      ? {
          onFocus: (e: { target?: unknown }) =>
            setRing(
              !!(e.target as HTMLElement | null)?.matches?.(':focus-visible'),
            ),
          onBlur: () => setRing(false),
        }
      : {};
  return { ring, props };
}
