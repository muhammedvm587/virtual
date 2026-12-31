import { randomUUID, timingSafeEqual } from 'node:crypto';

import { videoBytes as maxVideo, chunkBytes as maxPart, maxParts, videoLimitMessage } from '../site/src/video-limits.js';
const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
const headers = {
  'Cache-Control': 'private, no-store',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
};

function json(data, status = 200) {
  return Response.json(data, { status, headers });
}

class StageError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function requireAdmin(request, key) {
  if (!key) throw new StageError(503, 'Set ADMIN_KEY on the server to enable screen controls.');
  const supplied = Buffer.from(request.headers.get('authorization') || '');
  const expected = Buffer.from('Bearer ' + key);
  if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) {
    throw new StageError(401, 'Enter the correct admin key.');
  }
}

async function readBody(request, limit) {
  const tooBig = new StageError(413, 'Request exceeds ' + limit + ' bytes.');
  if (Number(request.headers.get('content-length')) > limit) throw tooBig;
  const chunks = [];
  let bytes = 0;
  const reader = request.body?.getReader();
  if (reader) {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > limit) {
        await reader.cancel();
        throw tooBig;
      }
      chunks.push(value);
    }
  }
  if (!bytes) throw new StageError(400, 'Empty request.');
  return Buffer.concat(chunks, bytes);
}

function readPart(params) {
  if (!params.size) return null;
  const id = params.get('id');
  const part = params.get('part');
  if (params.size !== 2 || !uuid.test(id) || !/^(0|[1-9]\d?)$/.test(part) || +part >= maxParts) {
    throw new StageError(400, 'Invalid video ID or part number.');
  }
  return { id, part: +part };
}

async function readCommand(request, target, prefix='part-') {
  if (target) {
    const bytes = await readBody(request, maxPart);
    return { action: 'chunk', ...target, bytes, key: prefix + randomUUID() };
  }
  const body = await readBody(request, 8192);
  let command;
  try { command = JSON.parse(body.toString('utf8')); } catch { /* invalid command below */ }
  if (!command || typeof command.action !== 'string' || command.action === 'chunk') {
    throw new StageError(400, 'Send a valid JSON screen command.');
  }
  return command;
}

function idle(updatedAt = 0) {
  return { id: null, kind: 'idle', playing: false, offset: 0, updatedAt };
}

function snapshot(screen) {
  return { ...screen, now: Date.now() };
}

function linkURL(value) {
  let parsed;
  if (typeof value === 'string' && /^https:\/\//i.test(value) && !/[\s\\]/.test(value)) {
    try { parsed = new URL(value); } catch { /* invalid URL below */ }
  }
  if (!parsed || parsed.username || parsed.password) {
    throw new StageError(400, 'Use a direct HTTPS video link without credentials.');
  }
  // The server never opens an external URL.
  return parsed.href;
}

function addPart(previous, { id, part, key, bytes }) {
  if (id === previous.screen.id) throw new StageError(409, 'Use a new ID for the next video.');
  // Only one upload is in progress. A new ID supersedes any unfinished upload.
  const oldParts = previous.draft?.id === id ? previous.draft.parts : {};
  const parts = { ...oldParts, [part]: { key, size: bytes.byteLength } };
  if (Object.values(parts).reduce((n, p) => n + p.size, 0) > maxVideo) {
    throw new StageError(413, videoLimitMessage);
  }
  return { ...previous, draft: { id, parts } };
}

async function publish(store, draft, { id, parts, type }) {
  if (typeof id !== 'string' || !uuid.test(id) || !Number.isInteger(parts) || parts < 1 || parts > maxParts) {
    throw new StageError(400, 'Invalid video ID or part count.');
  }
  if (type !== 'video/mp4' && type !== 'video/webm') throw new StageError(415, 'Choose MP4 or WebM.');
  if (draft?.id !== id || Object.keys(draft.parts).length !== parts) {
    throw new StageError(409, 'Incomplete upload. Upload the whole video again.');
  }
  const files = Array.from({ length: parts }, (_, i) => draft.parts[i]);
  // Inspect every part, retaining only the first 256 bytes across boundaries.
  // This also keeps the previous video available while a replacement is checked.
  let size = 0;
  const header = Buffer.alloc(256);
  // Check in bounded batches so large uploads don't require 34 serial round trips.
  for (let start=0;start<files.length;start+=4) {
    const batch=files.slice(start,start+4);
    const chunks=await Promise.all(batch.map(file=>file && store.get(file.key)));
    for (const [index,bytes] of chunks.entries()) {
      const file=batch[index];
      if (!bytes || !bytes.byteLength || file.size !== bytes.byteLength || bytes.byteLength > maxPart) {
        throw new StageError(409, 'A video part is missing or damaged. Upload again.');
      }
      if (size < header.length) {
        const view = ArrayBuffer.isView(bytes) ? bytes : new Uint8Array(bytes);
        header.set(view.subarray(0, header.length - size), size);
      }
      size += bytes.byteLength;
      if (size > maxVideo) throw new StageError(413, videoLimitMessage);
    }
  }
  const prefix = header.subarray(0, size);
  const mp4 = prefix.length >= 16 && prefix.toString('latin1', 4, 8) === 'ftyp'
    && prefix.readUInt32BE() >= 16 && prefix.readUInt32BE() <= size;
  const webm = prefix.length >= 12 && prefix.readUInt32BE() === 0x1a45dfa3
    && prefix.includes(Buffer.from([0x42, 0x82, 0x84, 0x77, 0x65, 0x62, 0x6d]));
  if (!(type === 'video/mp4' ? mp4 : webm)) throw new StageError(415, 'File header does not match the video type.');
  return {
    screen: { id, kind: 'upload', type, parts, playing: true, offset: 0, updatedAt: Date.now() },
    keys: files.map(file => file.key),
  };
}

function control(previous, command) {
  const { screen } = previous;
  const now = Date.now();
  switch (command.action) {
    case 'clear': return { screen: {...idle(now),cleared:true} };
    case 'link':
      return { screen: {
        id: randomUUID(), kind: 'link', url: linkURL(command.url),
        playing: true, offset: 0, updatedAt: now,
      } };
    case 'pause':
    case 'play':
    case 'restart': {
      if (screen.kind === 'idle') throw new StageError(409, 'Choose a video first.');
      const elapsed = screen.playing ? Math.max(0, now - screen.updatedAt) / 1000 : 0;
      const offset = command.action === 'restart' ? 0 : screen.offset + elapsed;
      return { ...previous, screen: { ...screen, restart:command.action==='restart'?now:screen.restart, offset, playing: command.action !== 'pause', updatedAt: now } };
    }
    default: throw new StageError(400, 'Unknown screen command.');
  }
}

function referenced(state) {
  return [...(state.keys || []), ...Object.values(state.draft?.parts || {}).map(file => file.key)];
}

function withDefault(store,data){
  const screen=data?.screen;
  if(store.defaultScreen && (!screen || (screen.kind==='idle' && !screen.cleared))){
    return {...data,screen:store.defaultScreen};
  }
  return data || {screen:idle()};
}
async function update(store, command) {
  // Immutable files and one conditional manifest write keep the previous video
  // live until every part of its replacement has been checked.
  let staged = false;
  for (let attempt = 0; attempt < 12; attempt++) {
    const entry = await store.load();
    const previous = withDefault(store,entry?.data);
    let next;
    if (command.action === 'chunk') {
      next = addPart(previous, command);
      if (!staged) {
        await store.put(command.key, command.bytes);
        staged = true;
      }
    } else if (command.action === 'default') {
      if(!store.defaultScreen)throw new StageError(404,'The default video is available on the campus PC.');
      next={screen:{...store.defaultScreen,updatedAt:Date.now()}};
    } else if (command.action === 'publish') {
      next = await publish(store, previous.draft, command);
    } else {
      next = control(previous, command);
    }
    if (await store.commit(next, entry?.etag)) {
      const keep = new Set(referenced(next));
      const obsolete = referenced(previous).filter(key => !keep.has(key));
      await Promise.allSettled(obsolete.map(key => store.remove(key)));
      return staged ? json({ ok: true }) : json(snapshot(next.screen));
    }
  }
  if (staged) await store.remove(command.key);
  throw new StageError(409, 'Screen changed during the request. Please retry.');
}

export async function handleStage(request, store, key) {
  try {
    if (request.method === 'POST') {
      requireAdmin(request, key);
      const command = await readCommand(request, readPart(new URL(request.url).searchParams), store.partPrefix);
      if(command.action==='resetVehicles'){
        if(command.confirm!=='vehicles-only'||!store.resetVehicles)throw new StageError(400,'Confirm the vehicle reset.');
        return json({ok:true,fleetAt:await store.resetVehicles()});
      }
      if (command.action === 'check') return json({ ok: true });
      return await update(store, command);
    }
    if (request.method !== 'GET') throw new StageError(405, 'Use GET or POST.');
    const target = readPart(new URL(request.url).searchParams);
    const current = (await store.load())?.data;
    if (!target) return json({...snapshot(withDefault(store,current).screen),hasDefault:!!store.defaultScreen});
    const { screen, keys } = current || {};
    if (screen?.kind === 'upload' && target.id === screen.id && target.part < screen.parts) {
      const bytes = await store.get(keys[target.part]);
      if (bytes) return new Response(bytes, { headers: { ...headers, 'Content-Type': 'application/octet-stream' } });
    }
    throw new StageError(404, 'This video part is unavailable.');
  } catch (error) {
    if (error instanceof StageError) return json({ error: error.message }, error.status);
    return json({ error: 'The stage storage is temporarily unavailable.' }, 503);
  }
}
