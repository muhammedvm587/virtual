import { randomUUID } from 'node:crypto';

const lifetime = 15 * 60 * 1000;
const history = 60;
const maxBytes = 4096;
const rooms = new Map();
const recent = messages => {
  const cutoff = Date.now() - lifetime;
  return messages.filter(message => message.at > cutoff).slice(-history);
};

// Both listeners in the same process use the canonical site path as a room.
// Remove expired messages from memory even when everyone has left.
export function localChat(site) {
  function save(messages) {
    clearTimeout(rooms.get(site)?.timer);
    if (!messages.length) return rooms.delete(site);
    const delay = Math.max(1, messages[0].at + lifetime - Date.now());
    const timer = setTimeout(() => save(recent(messages)), delay).unref();
    rooms.set(site, { data: messages, etag: randomUUID(), timer });
  }
  return {
    load: () => rooms.get(site),
    commit(messages, etag) {
      if (rooms.get(site)?.etag !== etag) return false;
      save(messages);
      return true;
    },
  };
}

function reply(data, status = 200) {
  return Response.json(data, { status, headers: {
    'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff',
    'Cross-Origin-Resource-Policy': 'same-origin',
    'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
  } });
}

const fail = (status, error) => reply({ error }, status);

async function readMessage(request) {
  const type = request.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
  if (type !== 'application/json') return fail(415, 'Send a JSON message.');
  if (Number(request.headers.get('content-length')) > maxBytes) return fail(413, 'Message too large.');
  const reader = request.body?.getReader();
  if (!reader) return fail(400, 'Write a message first.');
  let raw;
  try {
    const chunks = [];
    let size = 0;
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) {
        reader.cancel().catch(() => {});
        return fail(413, 'Message too large.');
      }
      chunks.push(value);
    }
    raw = JSON.parse(Buffer.concat(chunks, size).toString('utf8'));
  } catch {
    return fail(400, 'Invalid JSON message.');
  }
  if (typeof raw?.sender !== 'string' || !/^[a-f0-9]{32}$/.test(raw.sender)) {
    return fail(400, 'Invalid chat sender.');
  }
  const clean = value => typeof value === 'string' ? value.replace(/\p{Cc}/gu, ' ').trim() : '';
  const name = clean(raw.name), text = clean(raw.text);
  if (!name || [...name].length > 28) return fail(400, 'Use a name of 1 to 28 characters.');
  if (!text || [...text].length > 240) return fail(400, 'Write a message of 1 to 240 characters.');
  return { sender: raw.sender, name, text };
}

export async function handleChat(request, store) {
  const post = request.method === 'POST';
  if (!post && request.method !== 'GET') return fail(405, 'Use GET or POST.');
  const origin = request.headers.get('origin');
  const site = request.headers.get('sec-fetch-site');
  if (((post || origin !== null) && origin !== new URL(request.url).origin)
    || (site && site !== 'same-origin' && site !== 'none')) {
    return fail(403, 'Use chat from this campus page.');
  }
  const message = post ? await readMessage(request) : null;
  if (message instanceof Response) return message;
  try {
    for (let attempt = 0; attempt < 10; attempt++) {
      const entry = await store.load();
      const previous = entry?.data || [];
      const messages = recent(previous);
      if (message) {
        const at = Date.now();
        if (messages.some(m => m.sender === message.sender && at - m.at < 1000)) {
          return fail(429, 'Wait a second before sending another message.');
        }
        messages.push({ id: randomUUID(), ...message, at });
        if (messages.length > history) messages.shift();
      } else if (messages.length === previous.length) {
        return reply({ messages });
      }
      // With hosted storage, the first read after expiry also prunes the blob.
      if (await store.commit(messages, entry?.etag)) return reply({ messages });
    }
    return fail(409, 'Chat is busy. Please retry.');
  } catch {
    return fail(503, 'Chat is temporarily unavailable.');
  }
}
