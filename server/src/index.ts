import { CODE_LENGTH, CODE_LETTERS, readCode } from '../../src/online/protocol';

export { Room } from './room';

/** Guests only and no cookies, so any page may ask. */
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST',
};

function randomCode() {
  let code = '';
  while (code.length < CODE_LENGTH) {
    const [byte] = crypto.getRandomValues(new Uint8Array(1));
    // Drop the bytes that would make some letters likelier than others.
    if (byte < 256 - (256 % CODE_LETTERS.length)) {
      code += CODE_LETTERS[byte % CODE_LETTERS.length];
    }
  }
  return code;
}

async function createRoom(env: Env) {
  // Codes are few enough to meet one in use now and then.
  for (let i = 0; i < 5; i++) {
    const code = randomCode();
    if (await env.ROOMS.getByName(code).create(code)) return code;
  }
  return null;
}

/**
 * POST /rooms           opens a room: { code }
 * GET  /rooms/CODE/ws   its WebSocket (messages: src/online/protocol.ts)
 */
export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);

    if (pathname === '/rooms') {
      if (request.method === 'OPTIONS') {
        return new Response(null, { status: 204, headers: CORS });
      }
      if (request.method !== 'POST') {
        return new Response('Use POST', { status: 405, headers: CORS });
      }
      const code = await createRoom(env);
      return code
        ? Response.json({ code }, { status: 201, headers: CORS })
        : new Response('Try again', { status: 503, headers: CORS });
    }

    const code = readCode(/^\/rooms\/([^/]+)\/ws$/.exec(pathname)?.[1] ?? '');
    if (!code) return new Response('Not found', { status: 404 });
    if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
      return new Response('Expected a WebSocket', { status: 426 });
    }
    return env.ROOMS.getByName(code).fetch(request);
  },
} satisfies ExportedHandler<Env>;
