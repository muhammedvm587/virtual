import { createServer } from 'node:http';
import { randomBytes, randomUUID } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { mkdir, readFile, realpath, rename, stat, unlink, writeFile } from 'node:fs/promises';
import { extname, join, relative, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { pipeline } from 'node:stream/promises';
import { execFile } from 'node:child_process';
import { handleStage } from './stage.mjs';
import { handleChat, localChat } from './chat.mjs';
import { handlePlayers, localPlayers } from './players.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const host = '127.0.0.1';
const port = 8061;
const lobbies=new Map();
function lobby(site,code){
  if(!/^(room-[A-F0-9]{12}|solo-[a-f0-9]{32})$/.test(code))return;
  const key=site+'#'+code, now=Date.now();
  for(const [id,r] of lobbies)if(now-r.last>1800000)lobbies.delete(id);
  if(!lobbies.has(key)){
    if(lobbies.size>=128)return;
    lobbies.set(key,{chat:localChat(key),players:localPlayers(site,code)});
  }
  const r=lobbies.get(key);r.last=now;return r;
}
const defaultPath='/media/malayalam.mp4';
const startedAt=Date.now();

// Serve only the bundled film. Byte ranges allow a visitor to join mid-loop.
async function sendFilm(req,res,file,size){
  if(!['GET','HEAD'].includes(req.method))return errorReply(res,405,'Use GET or HEAD.');
  const range=req.headers.range;
  let start=0,end=size-1;
  if(range){
    const match=/^bytes=(\d*)-(\d*)$/.exec(range);
    if(!match || (!match[1] && !match[2]))start=size;
    else if(!match[1])start=Math.max(0,size-Number(match[2]));
    else{
      start=Number(match[1]);
      if(match[2])end=Math.min(end,Number(match[2]));
    }
    if(start>end){res.writeHead(416,{'Content-Range':'bytes */'+size});res.end();return}
    res.setHeader('Content-Range','bytes '+start+'-'+end+'/'+size);
  }
  res.writeHead(range?206:200,{'Content-Type':'video/mp4','Accept-Ranges':'bytes',
    'Content-Length':end-start+1,'Cache-Control':'private, no-cache','Cross-Origin-Resource-Policy':'same-origin'});
  if(req.method==='HEAD')return res.end();
  await pipeline(createReadStream(file,{start,end}),res);
}
const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml',
  '.mp4': 'video/mp4', '.webm': 'video/webm', '.woff2': 'font/woff2',
};

async function readOptional(filename) {
  try { return await readFile(filename); }
  catch (error) { if (error.code !== 'ENOENT') throw error; return null; }
}

async function localKey(filename) {
  try {
    await writeFile(filename, randomBytes(32).toString('base64url') + '\n', { flag: 'wx', mode: 0o600 });
  } catch (error) { if (error.code !== 'EEXIST') throw error; }
  const key = (await readFile(filename, 'utf8')).trim();
  if (!key) throw new Error('admin-key.txt is empty. Remove it and start Campus again to generate a key.');
  return key;
}

async function diskStore(folder) {
  await mkdir(folder, { recursive: true, mode: 0o700 });
  const manifest = join(folder, 'stage.json');
  const load = async () => JSON.parse(await readOptional(manifest));
  // Serialize compare-and-swap operations inside this one localhost server.
  let queue = Promise.resolve();
  function commit(data, etag) {
    const result = queue.then(async () => {
      if ((await load())?.etag !== etag) return false;
      const temp = manifest + '.tmp';
      await writeFile(temp, JSON.stringify({ data, etag: randomUUID() }), { mode: 0o600 });
      await rename(temp, manifest);
      return true;
    });
    queue = result.catch(() => {});
    return result;
  }
  return {
    load, commit,
    get: key => readOptional(join(folder, key)),
    put: (key, data) => writeFile(join(folder, key), data, { flag: 'wx', mode: 0o600 }),
    remove: key => unlink(join(folder, key)),
  };
}

function errorReply(res, status, error) {
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify({ error }));
}

async function sendStatic(req, res, site, path) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return errorReply(res, 405, 'Use GET or HEAD.');
  let name;
  try { name = decodeURIComponent(path === '/' ? '/index.html' : path); }
  catch { return errorReply(res, 400, 'Invalid URL.'); }
  if (/[\\:\x00]/.test(name) || name.split('/').some(segment => segment.startsWith('.'))) {
    return errorReply(res, 404, 'File unavailable.');
  }
  // Resolve symlinks before allowing a file to leave the public site folder.
  const file = await realpath(join(site, name)).catch(() => null);
  if (!file || !file.startsWith(site + sep) || relative(site, file).split(sep).some(s => s.startsWith('.'))) {
    return errorReply(res, 404, 'File unavailable.');
  }
  const info = await stat(file);
  if (!info.isFile()) return errorReply(res, 404, 'File unavailable.');
  res.writeHead(200, {
    'Content-Type': types[extname(file).toLowerCase()] || 'application/octet-stream',
    'Content-Length': info.size,
    'Cache-Control': 'no-cache',
  });
  if (req.method === 'HEAD') return res.end();
  await pipeline(createReadStream(file), res);
}

export async function campusServer(directory = root, guest = null) {
  const site = await realpath(join(directory, 'site'));
  const chat = localChat(site);
  const players = localPlayers(site);
  const key = guest ? null : await localKey(join(directory, 'admin-key.txt'));
  const store = await diskStore(join(directory, '.stage-data'));
  const film=join(directory,'media','malayalam.mp4');
  const info=await stat(film).catch(()=>null);
  if(info?.isFile() && info.size)store.defaultScreen={id:'malayalam',kind:'default',url:defaultPath,
    playing:true,offset:0,updatedAt:startedAt};
  return createServer(async (req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Referrer-Policy', 'no-referrer');
    try {
      const authority = req.headers.host;
      const origin = 'http://' + authority;
      const names = guest ? [guest.address] : [host, 'localhost'];
      if (!names.some(name => authority === name + ':' + req.socket.localPort)
        || (guest && !guest.allows(req.socket.remoteAddress))
        || (req.headers.origin && req.headers.origin !== origin)) {
        return errorReply(res, 403, 'Use the local campus address.');
      }
      if (!req.url.startsWith('/') || req.url.startsWith('//')) return errorReply(res, 400, 'Invalid URL.');
      const url = new URL(origin + req.url);
      const isChat = url.pathname === '/api/chat';
      const isPlayers = url.pathname === '/api/players';
      if (guest && !isChat && !isPlayers) {
        if (req.method !== 'GET' && req.method !== 'HEAD') {
          return errorReply(res, 403, 'Stage control is available only on the host PC.');
        }
        if (url.pathname !== '/api/stage' && !guest.files.has(url.pathname)) {
          return errorReply(res, 404, 'File unavailable.');
        }
      }
      if(url.pathname===defaultPath && store.defaultScreen)return await sendFilm(req,res,film,info.size);
      if (!isPlayers && !isChat && url.pathname !== '/api/stage') return await sendStatic(req, res, site, url.pathname);
      const request = new Request(url, {
        method: req.method, headers: req.headers,
        ...(req.method === 'POST' && { body: req, duplex: 'half' }),
      });
      const code=url.searchParams.get('room');
      const group=code && (isPlayers||isChat)?lobby(site,code):{players,chat};
      if(!group)return errorReply(res,400,'Room unavailable.');
      const response = isPlayers ? await handlePlayers(request, group.players)
        : isChat ? await handleChat(request, group.chat) : await handleStage(request, store, key);
      res.writeHead(response.status, Object.fromEntries(response.headers));
      res.end(Buffer.from(await response.arrayBuffer()));
    } catch {
      if (res.headersSent) res.destroy();
      else errorReply(res, 500, 'Unable to handle this request.');
    }
  });
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const server = await campusServer();
  const url = 'http://' + host + ':' + port + '/';
  server.on('error', error => {
    console.error(error.code === 'EADDRINUSE'
      ? 'Port 8061 is busy. If Campus is already open, visit ' + url
      : 'Unable to start Campus. ' + error.message);
    process.exitCode = 1;
  });
  server.listen(port, host, () => {
    console.log('Darul Falah Campus is running at ' + url);
    console.log('Open admin-key.txt next to Start Campus.cmd for your screen admin key.');
    console.log('Keep the key private. Leave this window open to play. Press Ctrl+C to stop.');
    if (process.argv.includes('--open') && process.platform === 'win32') {
      execFile('rundll32.exe', ['url.dll,FileProtocolHandler', url], { windowsHide: true }, error => {
        if (error) console.log('Open ' + url + ' in a browser.');
      });
    }
  });
}
