const authenticate = jest.fn();
const createPayment = jest.fn();
const init = jest.fn();
const post = jest.fn();
const realFetch = globalThis.fetch;

/** The module loads the SDK once, so load it anew for each test. */
const load = () => {
  let pi!: typeof import('./pi');
  jest.isolateModules(() => {
    pi = jest.requireActual('./pi');
  });
  return pi;
};

beforeEach(() => {
  jest.resetAllMocks();
  Object.assign(globalThis, { Pi: { init, authenticate, createPayment } });
  globalThis.fetch = post;
  post.mockResolvedValue({ ok: true });
  authenticate.mockResolvedValue({ user: { username: 'someone' } });
});
afterAll(() => {
  delete (globalThis as { Pi?: unknown }).Pi;
  globalThis.fetch = realFetch;
});

describe('Pi', () => {
  it('asks for the name and for payments', async () => {
    await load().signIn();
    expect(init).toHaveBeenCalledWith({ version: '2.0', sandbox: false });
    expect(authenticate.mock.calls[0][0]).toEqual(['username', 'payments']);
  });

  it('completes a payment left unfinished', async () => {
    await load().signIn();
    await authenticate.mock.calls[0][1]({
      identifier: 'p1',
      transaction: { txid: 't1' },
    });
    expect(post).toHaveBeenCalledWith(
      '/pay/complete',
      expect.objectContaining({ body: '{"paymentId":"p1","txid":"t1"}' }),
    );
  });

  it('counts a tip as paid only once the server has completed it', async () => {
    const settled = jest.fn<void, [string]>();
    const tip = load().tip().then(settled);
    await Promise.resolve();
    await new Promise<void>((r) => setTimeout(r, 0));
    const calls = createPayment.mock.calls[0][1];

    await calls.onReadyForServerApproval('p1');
    post.mockResolvedValueOnce({ ok: false, status: 502 });
    await expect(
      calls.onReadyForServerCompletion('p1', 't1'),
    ).rejects.toThrow();
    expect(settled).not.toHaveBeenCalled();

    await calls.onReadyForServerCompletion('p1', 't1'); // Pi tries again
    await tip;
    expect(settled).toHaveBeenCalledWith('paid');
  });
});
