import { TIP } from '../../src/pi/tip';

// The Pi app's site: Cloudflare serves the files of the Pi build, and whatever
// isn't one of them comes here. This approves and completes payments, as only
// a holder of the app's secret API key can.
// API: https://github.com/pi-apps/pi-platform-docs/blob/master/platform_API.md

export type PiEnv = {
  /** Server API key of the app, from the Pi Developer Portal (a secret). */
  PI_API_KEY?: string;
};

type Payment = {
  amount: number;
  direction: string;
  metadata: { product?: unknown } | null;
  status: {
    developer_approved: boolean;
    developer_completed: boolean;
    cancelled: boolean;
    user_cancelled: boolean;
  };
};

const API = 'https://api.minepi.com/v2/payments';
const ID = /^[\w-]{1,128}$/;

const reply = (status: number, message: string) =>
  Response.json({ message }, { status });

const isTip = ({ amount, direction, metadata, status }: Payment) =>
  direction === 'user_to_app' &&
  amount === TIP.amount &&
  metadata?.product === TIP.metadata.product &&
  !status.cancelled &&
  !status.user_cancelled;

/**
 * POST /pay/approve   { paymentId }
 * POST /pay/complete  { paymentId, txid }
 */
export default {
  async fetch(request: Request, env: PiEnv): Promise<Response> {
    const { pathname } = new URL(request.url);
    const action = /^\/pay\/(approve|complete)$/.exec(pathname)?.[1];
    if (!action) return new Response('Not found', { status: 404 });
    if (request.method !== 'POST') return reply(405, 'Use POST');
    if (!env.PI_API_KEY) return reply(503, 'PI_API_KEY is not set');

    const body = (await request.json().catch(() => null)) as {
      paymentId?: unknown;
      txid?: unknown;
    } | null;
    const paymentId = body?.paymentId;
    const txid = body?.txid;
    if (typeof paymentId !== 'string' || !ID.test(paymentId)) {
      return reply(400, 'Bad paymentId');
    }
    if (action === 'complete' && (typeof txid !== 'string' || !ID.test(txid))) {
      return reply(400, 'Bad txid');
    }

    const pi = (path: string, init?: RequestInit) =>
      fetch(`${API}/${paymentId}${path}`, {
        ...init,
        headers: {
          Authorization: `Key ${env.PI_API_KEY}`,
          'Content-Type': 'application/json',
        },
      });

    try {
      // Ask Pi what this payment is, never the browser.
      const found = await pi('');
      if (!found.ok) return reply(502, `Pi answered ${found.status}`);
      const payment = (await found.json()) as Payment;

      // Pi's SDK repeats its calls, so a second one is not an error.
      if (action === 'approve') {
        if (payment.status.developer_approved) return reply(200, 'approved');
        if (!isTip(payment)) return reply(400, 'Not a payment we offer');
      } else if (payment.status.developer_completed) {
        return reply(200, 'completed');
      }

      const done = await pi(`/${action}`, {
        method: 'POST',
        body: action === 'complete' ? JSON.stringify({ txid }) : undefined,
      });
      if (!done.ok) return reply(502, `Pi answered ${done.status}`);
      return reply(200, `${action}d`);
    } catch {
      return reply(502, 'Could not reach Pi');
    }
  },
};
