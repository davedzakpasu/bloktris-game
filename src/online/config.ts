/**
 * Where the room server is (`server/`), without a slash at the end; '' hides
 * online play. CI gives a release the ROOMS_URL repository variable; while
 * developing it is the one `npm run dev` starts in `server/`. A phone or an
 * emulator needs EXPO_PUBLIC_ROOMS_URL to find that computer.
 */
export const ROOMS_URL: string =
  process.env.EXPO_PUBLIC_ROOMS_URL ?? (__DEV__ ? 'http://localhost:8787' : '');
