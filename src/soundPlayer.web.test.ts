import { loadSound } from './soundPlayer.web';

jest.mock('expo-asset', () => ({
  Asset: { fromModule: (id: number) => ({ uri: `/sound-${id}.wav` }) },
}));

const flush = () => new Promise((r) => setTimeout(r, 0));
const started: { buffer: unknown; volume: number }[] = [];
const gestures: Record<string, () => void> = {};
const ctx = {
  state: 'suspended',
  destination: {},
  resume: jest.fn(async () => {
    ctx.state = 'running';
  }),
  decodeAudioData: jest.fn(async (data: unknown) => data),
  createGain: () => ({ gain: { value: 1 }, connect: jest.fn() }),
  createBufferSource: () => {
    let out: { gain: { value: number } };
    return {
      buffer: null as unknown,
      connect: (to: typeof out) => (out = to),
      start() {
        started.push({ buffer: this.buffer, volume: out.gain.value });
      },
    };
  },
};

beforeAll(() => {
  Object.assign(globalThis, {
    AudioContext: jest.fn(() => ctx),
    fetch: jest.fn(async (uri: string) => ({
      ok: !uri.includes('404'),
      status: 404,
      arrayBuffer: async () => uri,
    })),
  });
  window.addEventListener = ((name: string, run: () => void) => {
    gestures[name] = run;
  }) as never;
});

it('plays decoded sounds, once a gesture has turned the sound on', async () => {
  const play = loadSound(7);
  await flush();
  await play(1);
  expect(started).toEqual([]); // not kept for later either

  gestures.pointerup();
  await flush();
  expect(started).toEqual([]);
  await play(0.4);
  await play(1);
  expect(started).toEqual([
    { buffer: '/sound-7.wav', volume: 0.4 },
    { buffer: '/sound-7.wav', volume: 1 },
  ]);
  expect(ctx.decodeAudioData).toHaveBeenCalledTimes(1);

  // iOS stops it for a phone call: the next gesture brings it back.
  ctx.state = 'interrupted';
  await play(1);
  expect(started).toHaveLength(2);
  gestures.touchend();
  await play(1);
  expect(started).toHaveLength(3);
});

it('stays silent when a sound cannot be loaded', async () => {
  const debug = jest.spyOn(console, 'debug').mockImplementation(() => {});
  started.length = 0;
  const play = loadSound(404);
  await flush();
  await play(1);
  expect(started).toEqual([]);
  expect(debug).toHaveBeenCalled();
});
