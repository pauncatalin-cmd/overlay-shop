import { createServer } from 'node:http';
import { readFileSync, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { handle } from '../lib/studio-handler.js';
import { handleOrders } from '../lib/orders-handler.js';

if (!process.env.UPSTASH_REDIS_REST_URL) process.env.KIP_ORDER_STORE = process.env.KIP_ORDER_STORE || 'memory';

const root = join(import.meta.dirname, '..');
const port = Number(process.env.PORT || 8787);
const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf'
};

if (!process.env.OVERLAY_SIGNING_SECRET || !process.env.ADMIN_PASSWORD) {
  console.error('Setează OVERLAY_SIGNING_SECRET și ADMIN_PASSWORD în mediu, nu în repo.');
  process.exit(1);
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://127.0.0.1:${port}`);
  if (url.pathname === '/api/studio' || url.pathname === '/api/sign' || url.pathname === '/api/overlay' || url.pathname === '/overlay') {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const body = Buffer.concat(chunks);
    if (!url.searchParams.get('route')) {
      url.searchParams.set('route', url.pathname.includes('sign') ? 'sign' : 'overlay');
    }
    const request = new Request(`http://127.0.0.1:${port}/api/studio?${url.searchParams}`, {
      method: req.method,
      headers: { 'content-type': req.headers['content-type'] || '' },
      body: req.method === 'GET' || req.method === 'HEAD' ? undefined : body
    });
    const response = await handle(request);
    res.statusCode = response.status;
    response.headers.forEach((value, key) => res.setHeader(key, value));
    res.end(Buffer.from(await response.arrayBuffer()));
    return;
  }
  if (url.pathname === '/api/orders') {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const body = Buffer.concat(chunks);
    const request = new Request(`http://127.0.0.1:${port}/api/orders?${url.searchParams}`, {
      method: req.method,
      headers: {
        'content-type': req.headers['content-type'] || '',
        origin: req.headers.origin || '',
        'x-forwarded-for': req.headers['x-forwarded-for'] || ''
      },
      body: req.method === 'GET' || req.method === 'HEAD' ? undefined : body
    });
    const response = await handleOrders(request);
    res.statusCode = response.status;
    response.headers.forEach((value, key) => res.setHeader(key, value));
    res.end(Buffer.from(await response.arrayBuffer()));
    return;
  }

  let pathname = decodeURIComponent(url.pathname);
  if (pathname.endsWith('/')) pathname += 'index.html';
  if (/^\/(?:lib|_overlay|test|scripts)(?:\/|$)/.test(pathname) || /^\/v2\/live\.(?:js|css)$/.test(pathname)) {
    res.statusCode = 404;
    res.end('Nu există.');
    return;
  }
  const file = normalize(join(root, pathname));
  if (!file.startsWith(root)) {
    res.statusCode = 403;
    res.end('Nu.');
    return;
  }
  try {
    if (!statSync(file).isFile()) throw new Error('dir');
    res.setHeader('content-type', types[extname(file)] || 'application/octet-stream');
    res.end(readFileSync(file));
  } catch {
    res.statusCode = 404;
    res.end('Nu există.');
  }
});

server.listen(port, '127.0.0.1', () => {
  console.log(`http://127.0.0.1:${port}`);
});
