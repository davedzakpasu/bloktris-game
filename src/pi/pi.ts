import { useSyncExternalStore } from 'react';
import { TIP } from './tip';

// Pi Network: sign-in and payments. Only the Pi build has this (`PiMenu.pi.tsx`
// is what imports it), and Pi only answers inside the Pi Browser.
// SDK: https://github.com/pi-apps/pi-platform-docs/blob/master/SDK_reference.md

type Payment = { identifier: string; transaction: null | { txid: string } };

type PiSdk = {
  init: (config: { version: string; sandbox: boolean }) => unknown;
  authenticate: (
    scopes: string[],
    onIncompletePaymentFound: (payment: Payment) => unknown,
  ) => Promise<{ user: { username: string } }>;
  createPayment: (
    data: { amount: number; memo: string; metadata: object },
    callbacks: {
      onReadyForServerApproval: (paymentId: string) => unknown;
      onReadyForServerCompletion: (paymentId: string, txid: string) => unknown;
      onCancel: () => void;
      onError: (error: Error) => void;
    },
  ) => void;
};

const SDK_URL = 'https://sdk.minepi.com/pi-sdk.js';
/** Pi leaves a sign-in unanswered outside the Pi Browser, or on a site it
 *  doesn't know. Someone in the Pi Browser may be reading what it asks. */
const SIGN_IN_MS = 60_000;

/** Set to 1 to try Pi from sandbox.minepi.com on a computer. */
const SANDBOX = process.env.EXPO_PUBLIC_PI_SANDBOX === '1';

const sdk = () => (globalThis as { Pi?: PiSdk }).Pi;

let loading: Promise<PiSdk> | null = null;

function loadSdk() {
  loading ??= (async () => {
    if (!sdk()) {
      await new Promise<void>((resolve, reject) => {
        const script = document.createElement('script');
        script.src = SDK_URL;
        script.onload = () => resolve();
        script.onerror = () => {
          script.remove();
          reject(new Error('The Pi SDK did not load'));
        };
        document.head.appendChild(script);
      });
    }
    const pi = sdk();
    if (!pi) throw new Error('The Pi SDK is missing');
    await pi.init({ version: '2.0', sandbox: SANDBOX });
    return pi;
  })().catch((e) => {
    loading = null; // the next try starts afresh
    throw e;
  });
  return loading;
}

/** To the site's own Worker (`server/pi`), which holds the API key. */
async function post(path: 'approve' | 'complete', body: object) {
  const response = await fetch(`/pay/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`Pi ${path}: ${response.status}`);
}

/** Paid for, but never completed (the app was closed, say): complete it now. */
const finish = async ({ identifier, transaction }: Payment) => {
  if (!transaction) return;
  try {
    await post('complete', { paymentId: identifier, txid: transaction.txid });
  } catch (e) {
    console.warn('[pi] could not finish an earlier payment', e);
  }
};

let username: string | null = null;
const listeners = new Set<() => void>();
const subscribe = (notify: () => void) => {
  listeners.add(notify);
  return () => {
    listeners.delete(notify);
  };
};
const getUsername = () => username;

/** The signed-in player's name. For show only: nothing may depend on it. */
export const usePiUsername = () =>
  useSyncExternalStore(subscribe, getUsername, getUsername);

export async function signIn() {
  const pi = await loadSdk();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const { user } = await Promise.race([
      pi.authenticate(['username', 'payments'], finish),
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(new Error('Pi did not answer')),
          SIGN_IN_MS,
        );
      }),
    ]);
    username = user.username;
    listeners.forEach((notify) => notify());
  } finally {
    clearTimeout(timer);
  }
}

/** Opens Pi's payment sheet. 'paid' only once the server has completed it. */
export async function tip(): Promise<'paid' | 'cancelled'> {
  const pi = await loadSdk();
  return new Promise((resolve, reject) => {
    pi.createPayment(TIP, {
      // Pi calls these two again when they fail, so failures aren't final.
      onReadyForServerApproval: (paymentId) => post('approve', { paymentId }),
      onReadyForServerCompletion: async (paymentId, txid) => {
        await post('complete', { paymentId, txid });
        resolve('paid');
      },
      onCancel: () => resolve('cancelled'),
      onError: reject,
    });
  });
}
