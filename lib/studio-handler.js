import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { decodeOrder, summaryRows } from '../studio/schema.js';
import { revokeKeyFromUrl, safeEqual, signLink, verifyLink } from './overlay-token.js';
import { isRevoked, revokeId, revokeStoreKind } from './revoke-store.js';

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

function stripModule(source) {
  return source
    .replace(/^import\s+[\s\S]*?from\s+['"][^'"]+['"];?\s*/gm, '')
    .replace(/^export\s+/gm, '');
}

function absAssetUrls(css, origin) {
  return css
    .replace(/url\((['"]?)assets\//g, `url($1${origin}/v2/assets/`)
    .replace(/url\((['"]?)\.\.\/assets\//g, `url($1${origin}/assets/`);
}

function runtimeCss(origin) {
  const fonts = readProject('v2/fonts.css');
  const live = readProject('_overlay/live.css').replace(/@import url\(fonts\.css(?:\?[^)]*)?\);?/, fonts);
  return absAssetUrls(live, origin);
}

function runtimeJs() {
  const bundle = [
    stripModule(readProject('studio/deflate.js')),
    stripModule(readProject('studio/schema.js')),
    stripModule(readProject('_overlay/live.js'))
  ].join('\n');
  return `(() => {\n${bundle}\n})();`.replace(/<\/script/gi, '<\\/script');
}

function cleanDocument(settings, origin) {
  let source = readProject('_overlay/overlay.html');
  const marker = '<script type="application/json" id="kip-data">null</script>';
  if (!source.includes('/* kip-runtime-css */') || !source.includes('/* kip-runtime-js */') || !source.includes(marker)) {
    throw new Error('Șablonul overlay curat nu are marcajele așteptate.');
  }
  if (source.includes('WATERMARK') || source.includes('PREVIEW') || source.includes('data-public-preview') || source.includes('preview-mark')) {
    throw new Error('Șablonul overlay curat conține marcaje de preview.');
  }
  source = source.replace('data-asset-base="assets/"', `data-asset-base=${JSON.stringify(`${origin}/v2/assets/`)}`);
  source = source.replace('<link rel="stylesheet" href="live.css">', '');
  source = source.replace('/* kip-runtime-css */', runtimeCss(origin));
  source = source.replace('<script>/* kip-runtime-js */</script>', `<script>${runtimeJs()}</script>`);
  source = source.replaceAll('href="../assets/kip-emblem.png"', `href=${JSON.stringify(`${origin}/assets/kip-emblem.png`)}`);
  source = source.replace(marker, `<script type="application/json" id="kip-data">${embed(settings)}</script>`);
  return source;
}

function authorizedPassword(password) {
  if (!signingSecret() || !adminPassword()) return 'off';
  if (!safeEqual(String(password ?? ''), adminPassword())) return 'no';
  return 'ok';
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
  if (!order) return json({ error: 'Codul comenzii nu poate fi citit. Lipește mesajul întreg sau codul KIP2.' }, 400);
  const signed = signedOverlay(request, order.visual, order.contact);
  if (!signed) return json({ error: 'Generatorul nu este configurat.' }, 503);
  return json(signed, 200);
}

async function revoke(request) {
  if (request.method !== 'POST') return json({ error: 'Metoda nu este permisă.' }, 405);
  let body;
  try {
    body = await readJson(request);
  } catch (error) {
    const status = error.status || 400;
    return json({ error: status === 413 ? 'Mesajul este prea mare.' : 'Mesajul nu este valid.' }, status);
  }
  const access = authorizedPassword(body.password);
  if (access === 'off') return json({ error: 'Generatorul nu este configurat.' }, 503);
  if (access !== 'ok') return json({ error: 'Parolă incorectă.' }, 401);
  const key = String(body.id || '').trim() || revokeKeyFromUrl(body.url);
  if (!key) return json({ error: 'Lipește linkul curat sau id-ul lui.' }, 400);
  const stored = await revokeId(key);
  if (!stored) {
    return json({
      error: 'Revocarea are nevoie de Upstash Redis sau de KIP_ORDER_STORE=memory. Fără ele, adaugă id-ul în OVERLAY_REVOKED_IDS.',
      id: key,
      store: revokeStoreKind()
    }, 503);
  }
  return json({ ok: true, id: key, store: revokeStoreKind() }, 200);
}

export function signedOverlay(request, visual, contact) {
  if (!signingSecret()) return null;
  const signed = signLink(signingSecret(), visual);
  if (!signed) return null;
  const url = new URL('/api/studio', originOf(request));
  url.searchParams.set('route', 'overlay');
  url.searchParams.set('v', String(signed.version));
  url.searchParams.set('id', signed.id);
  url.searchParams.set('p', signed.payload);
  url.searchParams.set('s', signed.sig);
  return {
    url: url.toString(),
    id: signed.id,
    version: signed.version,
    summary: summaryRows(2, signed.visual, contact || {}),
    visual: signed.visual
  };
}

async function overlay(request) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return html(messagePage('Metoda nu este permisă.'), 405);
  if (!signingSecret()) return html(messagePage('Generatorul nu este configurat.'), 503);
  const url = new URL(request.url);
  const link = verifyLink(
    signingSecret(),
    url.searchParams.get('v'),
    url.searchParams.get('p'),
    url.searchParams.get('s'),
    url.searchParams.get('id')
  );
  if (!link) return html(messagePage('Linkul nu este valid.'), 403);
  if (await isRevoked(link.id)) return html(messagePage('Linkul a fost revocat.'), 403);
  const body = cleanDocument(link.visual, originOf(request));
  if (request.method === 'HEAD') return html('', 200);
  return html(body, 200);
}

export async function handle(request) {
  const route = new URL(request.url).searchParams.get('route') || '';
  try {
    if (route === 'sign') return await sign(request);
    if (route === 'revoke') return await revoke(request);
    if (route === 'overlay') return await overlay(request);
    return json({ error: 'Nu există.' }, 404);
  } catch (error) {
    console.error(error instanceof Error ? error.message : 'Eroare internă');
    return json({ error: 'Eroare internă.' }, 500);
  }
}
