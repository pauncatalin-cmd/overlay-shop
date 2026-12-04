import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { decodeOrder, summaryRows } from '../studio/schema.js';
import { safeEqual, signVisual, verifyVisual } from './overlay-token.js';

function readProject(rel) {
  const candidates = [
    join(process.cwd(), rel),
    join(dirname(fileURLToPath(import.meta.url)), '..', rel)
  ];
  for (const path of candidates) {
    try {
      return readFileSync(path, 'utf8');
    } catch { /* încearcă următorul loc */ }
  }
  throw new Error(`Lipsește ${rel}`);
}

function signingSecret() {
  const value = String(process.env.OVERLAY_SIGNING_SECRET || '').trim();
  return value.length >= 16 ? value : '';
}

function adminPassword() {
  const value = String(process.env.ADMIN_PASSWORD || '').trim();
  return value.length >= 8 ? value : '';
}

function originOf(request) {
  const configured = String(process.env.OVERLAY_PUBLIC_ORIGIN || '').trim().replace(/\/$/, '');
  if (configured) return configured;
  return new URL(request.url).origin;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

function json(data, status) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff'
    }
  });
}

function html(body, status, cache = 'no-store') {
  return new Response(body, {
    status,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': cache,
      'x-content-type-options': 'nosniff',
      'referrer-policy': 'no-referrer'
    }
  });
}

function messagePage(message) {
  return `<!DOCTYPE html><html lang="ro"><meta charset="utf-8"><title>KIP Overlay</title><body style="margin:0;background:#080a0b;color:#f6f3e9;font-family:Arial,sans-serif;display:grid;place-items:center;min-height:100vh"><p>${escapeHtml(message)}</p></body></html>`;
}

async function readJson(request) {
  const raw = await request.text();
  if (raw.length > 20000) {
    const error = new Error('large');
    error.status = 413;
    throw error;
  }
  try {
    return JSON.parse(raw || '{}');
  } catch {
    const error = new Error('json');
    error.status = 400;
    throw error;
  }
}

function embed(value) {
  return JSON.stringify(value).replace(/</g, '\\u003c');
}

function cleanDocument(file, settings, origin) {
  let source = readProject(file);
  const marker = '<script type="application/json" id="kip-data">null</script>';
  if (!source.includes('data-public-preview="1"') || !source.includes(marker) || !source.includes('class="wm"')) {
    throw new Error(`Șablonul ${file} nu are marcajele așteptate.`);
  }
  source = source.replace('data-public-preview="1"', 'data-public-preview="0"');
  source = source.replace('data-asset-base="assets/"', `data-asset-base=${JSON.stringify(`${origin}/v2/assets/`)}`);
  source = source.replace('href="live.css"', `href=${JSON.stringify(`${origin}/v2/live.css`)}`);
  source = source.replace('src="live.js"', `src=${JSON.stringify(`${origin}/v2/live.js`)}`);
  source = source.replaceAll('href="../assets/kip-emblem.png"', `href=${JSON.stringify(`${origin}/assets/kip-emblem.png`)}`);
  source = source.replaceAll('src="../assets/kip-emblem.png"', `src=${JSON.stringify(`${origin}/assets/kip-emblem.png`)}`);
  source = source.replace(/<div class="wm"[\s\S]*?<\/div>/, '');
  source = source.replace(/<style>\s*\.wm\{[\s\S]*?<\/style>\s*/, '');
  const payload = file.startsWith('v1/')
    ? { type: 'updateOverlayPreview', brand: settings.brand, color1: settings.c1, color2: settings.c2, backgroundColor: settings.bg, titleColor: settings.title, titleGradientEnabled: settings.gradient, messages: settings.texts.filter(Boolean).length ? settings.texts.filter(Boolean) : ['MULȚUMESC PENTRU APRECIERI!'], particlesEnabled: settings.particles }
    : settings;
  source = source.replace(marker, `<script type="application/json" id="kip-data">${embed(payload)}</script>`);
  return source;
}

async function sign(request) {
  if (request.method !== 'POST') return json({ error: 'Metoda nu este permisă.' }, 405);
  if (!signingSecret() || !adminPassword()) return json({ error: 'Generatorul nu este configurat.' }, 503);
  let body;
  try {
    body = await readJson(request);
  } catch (error) {
    const status = error.status || 400;
    return json({ error: status === 413 ? 'Mesajul este prea mare.' : 'Mesajul nu este valid.' }, status);
  }
  if (!safeEqual(String(body.password ?? ''), adminPassword())) return json({ error: 'Parolă incorectă.' }, 401);
  const order = decodeOrder(body.order);
  if (!order) return json({ error: 'Codul comenzii nu poate fi citit. Lipește mesajul întreg sau codul KIP1 / KIP2.' }, 400);
  const signed = signVisual(signingSecret(), order.version, order.visual);
  const url = new URL('/api/studio', originOf(request));
  url.searchParams.set('route', 'overlay');
  url.searchParams.set('v', String(signed.version));
  url.searchParams.set('p', signed.payload);
  url.searchParams.set('s', signed.sig);
  return json({
    url: url.toString(),
    version: signed.version,
    summary: summaryRows(order.version, signed.visual, order.contact)
  }, 200);
}

function overlay(request) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return html(messagePage('Metoda nu este permisă.'), 405);
  if (!signingSecret()) return html(messagePage('Generatorul nu este configurat.'), 503);
  const url = new URL(request.url);
  const visual = verifyVisual(signingSecret(), url.searchParams.get('v'), url.searchParams.get('p'), url.searchParams.get('s'));
  if (!visual) return html(messagePage('Linkul nu este valid.'), 403);
  const version = Number(url.searchParams.get('v'));
  const body = cleanDocument(version === 1 ? 'v1/overlay.html' : 'v2/overlay.html', visual, originOf(request));
  if (request.method === 'HEAD') return html('', 200, 'public, max-age=60');
  return html(body, 200, 'public, max-age=60');
}

export async function handle(request) {
  const route = new URL(request.url).searchParams.get('route') || '';
  try {
    if (route === 'sign') return await sign(request);
    if (route === 'overlay') return overlay(request);
    return json({ error: 'Nu există.' }, 404);
  } catch (error) {
    console.error(error instanceof Error ? error.message : 'Eroare internă');
    return json({ error: 'Eroare internă.' }, 500);
  }
}
