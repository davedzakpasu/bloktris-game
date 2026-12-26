import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import worker from '../pi/worker';

const payment = (over = {}, status = {}) => ({
  amount: 1,
  direction: 'user_to_app',
  metadata: { product: 'tip' },
  status: {
    developer_approved: false,
    developer_completed: false,
    cancelled: false,
    user_cancelled: false,
    ...status,
  },
  ...over,
});

// Stands in for Pi's servers.
const pi = vi.fn<(url: string, init: RequestInit) => Promise<Response>>();
beforeEach(() => {
  pi.mockReset();
  vi.stubGlobal('fetch', pi);
});
afterEach(() => vi.unstubAllGlobals());

const answers = (...replies: [number, object][]) =>
  replies.forEach(([status, body]) =>
    pi.mockResolvedValueOnce(Response.json(body, { status })),
  );

const call = (
  path: string,
  body: unknown,
  { method = 'POST', key = 'the-key' } = {},
) =>
  worker.fetch(
    new Request(`https://site.test${path}`, {
      method,
      body: method === 'POST' ? JSON.stringify(body) : undefined,
    }),
    { PI_API_KEY: key },
  );
const approve = (body: unknown = { paymentId: 'p1' }) =>
  call('/pay/approve', body);
const complete = (body: unknown = { paymentId: 'p1', txid: 't1' }) =>
  call('/pay/complete', body);

describe('Pi payments', () => {
  it('approves a tip with the app’s key', async () => {
    answers([200, payment()], [200, {}]);
    expect((await approve()).status).toBe(200);
    const [url, init] = pi.mock.calls[1];
    expect(url).toBe('https://api.minepi.com/v2/payments/p1/approve');
    expect(init).toMatchObject({
      method: 'POST',
      headers: { Authorization: 'Key the-key' },
    });
  });

  it.each([
    ['another amount', payment({ amount: 0.01 })],
    ['another product', payment({ metadata: { product: 'x' } })],
    ['no metadata', payment({ metadata: null })],
    ['money going out', payment({ direction: 'app_to_user' })],
    ['a cancelled payment', payment({}, { user_cancelled: true })],
  ])('refuses to approve %s', async (_, wrong) => {
    answers([200, wrong]);
    expect((await approve()).status).toBe(400);
    expect(pi).toHaveBeenCalledTimes(1);
  });

  it('completes with the transaction id', async () => {
    answers([200, payment()], [200, {}]);
    expect((await complete()).status).toBe(200);
    expect(pi.mock.calls[1][1].body).toBe('{"txid":"t1"}');
  });

  it('is not done when Pi refuses to complete, or can’t be reached', async () => {
    answers([200, payment()], [400, {}]);
    expect((await complete()).status).toBe(502);
    pi.mockRejectedValueOnce(new Error('offline'));
    expect((await complete()).status).toBe(502);
  });

  it('accepts repeated calls', async () => {
    answers([200, payment({}, { developer_completed: true })]);
    expect((await complete()).status).toBe(200);
    expect(pi).toHaveBeenCalledTimes(1);
  });

  it('turns away the rest without asking Pi', async () => {
    expect((await approve({ paymentId: '../me' })).status).toBe(400);
    expect((await approve(null)).status).toBe(400);
    expect((await complete({ paymentId: 'p1' })).status).toBe(400);
    expect((await call('/pay/cancel', {})).status).toBe(404);
    expect((await call('/anything', {})).status).toBe(404);
    expect((await call('/pay/approve', {}, { method: 'GET' })).status).toBe(
      405,
    );
    expect((await call('/pay/approve', {}, { key: '' })).status).toBe(503);
    expect(pi).not.toHaveBeenCalled();
  });
});
