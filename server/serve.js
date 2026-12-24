// Serves the built site and the reading route with nothing but Node. Usage: npm run build && npm start
import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { GET, POST } from '../api/read.js';
import { LIMITS } from './reader.js';

const DIST = fileURLToPath(new URL('../dist', import.meta.url));
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.webp': 'image/webp', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.woff': 'font/woff',
  '.txt': 'text/plain; charset=utf-8', '.webmanifest': 'application/manifest+json', '.mp4': 'video/mp4',
};

/** The file a path names inside root, or null if it points outside it or cannot be decoded. */
export function locate(root, pathname) {
  let path;
  try { path = decodeURIComponent(pathname); } catch { return null; }
  if (path.includes('\0') || path.includes('\\')) return null;
  const file = resolve(join(root, path));
  return file === root || file.startsWith(root + sep) ? file : null;
}

const isFile = async (f) => { try { return (await stat(f)).isFile(); } catch { return false; } };

function plain(res, status, text, extra) {
  res.writeHead(status, { 'content-type': 'text/plain; charset=utf-8', ...extra }).end(text);
}

async function read(req, res, handler) {
  if (req.method === 'GET') {
    const answer = GET();
    return void res.writeHead(answer.status, Object.fromEntries(answer.headers)).end(await answer.text());
  }
  if (req.method !== 'POST') return plain(res, 405, 'Send this address a POST request.', { allow: 'GET, POST' });
  const chunks = [];
  let size = 0;
  for await (const c of req) {
    size += c.length;
    if (size <= LIMITS.bodyBytes + 1) chunks.push(c); // over the limit: keep one byte too many, so the handler refuses it
    else if (chunks.length && size > LIMITS.bodyBytes * 20) return req.destroy();
  }
  const body = size > LIMITS.bodyBytes ? Buffer.alloc(LIMITS.bodyBytes + 1) : Buffer.concat(chunks);
  // Behind a proxy that sets X-Forwarded-For, start with TRUST_PROXY=1. Otherwise the header could be made up.
  const forwarded = process.env.TRUST_PROXY === '1' && String(req.headers['x-forwarded-for'] ?? '').split(',').at(-1).trim();
  const answer = await handler(new Request('http://localhost/api/read', {
    method: 'POST', body,
    headers: { 'content-type': req.headers['content-type'] ?? '', 'x-real-ip': forwarded || req.socket.remoteAddress || 'unknown' },
  }));
  res.writeHead(answer.status, Object.fromEntries(answer.headers)).end(await answer.text());
}

export function createApp({ root = DIST, handler = POST } = {}) {
  root = resolve(root);
  return createServer(async (req, res) => {
    res.setHeader('x-content-type-options', 'nosniff');
    res.setHeader('referrer-policy', 'strict-origin-when-cross-origin');
    try {
      const pathname = req.url.split(/[?#]/)[0];
      if (pathname === '/api/read') return await read(req, res, handler);
      if (pathname.startsWith('/api/')) return plain(res, 404, 'Not found.');
      if (req.method !== 'GET' && req.method !== 'HEAD') return plain(res, 405, 'Not allowed.', { allow: 'GET, HEAD' });
      let file = locate(root, pathname);
      if (!file) return plain(res, 400, 'Bad address.');
      if (!await isFile(file)) {
        if (extname(file) || /^\/(assets|data)\//.test(pathname)) return plain(res, 404, 'Not found.');
        file = join(root, 'index.html');
        if (!await isFile(file)) return plain(res, 503, 'The site is not built yet. Run "npm run build" first.');
      }
      // Vite puts a hash in the names under /assets, so those never change.
      const cache = pathname.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache';
      res.writeHead(200, { 'content-type': TYPES[extname(file).toLowerCase()] ?? 'application/octet-stream', 'cache-control': cache, 'content-length': (await stat(file)).size });
      if (req.method === 'HEAD') return res.end();
      createReadStream(file).on('error', () => res.destroy()).pipe(res);
    } catch {
      console.error('serve: unexpected');
      if (res.headersSent) res.destroy(); else plain(res, 500, 'Something went wrong. Try again.');
    }
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT) || 4173;
  createApp().listen(port, () => console.log(`Open http://localhost:${port}`));
}
