import { contactErrors, normalizeContact, normalizeVisual, orderVisual, priceLabel, summaryRows, textCount, themeLabel } from '../studio/schema.js';
import { safeEqual } from './overlay-token.js';
import { signedOverlay } from './studio-handler.js';
import {
  createOrder,
  findRecent,
  getOrder,
  listOrders,
  rememberLimit,
  rememberRecent,
  saveOrder,
  storeKind
} from './order-store.js';

const STATUSES = ['nou', 'platit', 'livrat'];

function adminPassword() {
  const value = String(process.env.ADMIN_PASSWORD || '').trim();
  return value.length >= 8 ? value : '';
}

function allowedOrigin(origin) {
  if (!origin) return '';
  const extra = String(process.env.OVERLAY_PUBLIC_ORIGIN || '').trim().replace(/\/$/, '');
  if (origin === 'https://pauncatalin-cmd.github.io') return origin;
  if (extra && origin === extra) return origin;
  if (/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(origin)) return origin;
  return '';
}

function json(request, data, status = 200) {
  const headers = {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff'
  };
  const origin = allowedOrigin(request.headers.get('origin') || '');
  if (origin) {
    headers['access-control-allow-origin'] = origin;
    headers['access-control-allow-methods'] = 'POST, OPTIONS';
    headers['access-control-allow-headers'] = 'content-type';
    headers.vary = 'origin';
  }
  return new Response(JSON.stringify(data), { status, headers });
}

async function readJson(request) {
  const raw = await request.text();
  if (raw.length > 80000) {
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

function clientIp(request) {
  const forwarded = request.headers.get('x-forwarded-for') || '';
  const ip = forwarded.split(',')[0].trim() || 'local';
  return ip.slice(0, 80);
}

function fingerprint(visual, contact) {
  const basis = `${contact.phone}|${JSON.stringify(visual)}`;
  let hash = 2166136261;
  for (let i = 0; i < basis.length; i += 1) {
    hash ^= basis.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16);
}

function cleanDesignUrl(value) {
  const text = String(value || '').trim();
  if (!text || text.length > 4000) return '';
  try {
    const url = new URL(text);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return '';
    return url.toString();
  } catch {
    return '';
  }
}

function publicOrder(order) {
  return {
    id: order.id,
    createdAt: order.createdAt,
    status: order.status,
    theme: themeLabel(order.visual),
    textCount: textCount(order.visual),
    price: priceLabel(order.visual),
    designUrl: order.designUrl || '',
    logoStored: Boolean(order.visual?.logo?.dataUrl),
    linkId: order.linkId || '',
    linkUrl: order.linkUrl || '',
    visual: order.visual,
    contact: order.contact,
    summary: summaryRows(2, order.visual, order.contact)
  };
}

function authorized(body) {
  const password = adminPassword();
  if (!password) return 'off';
  if (!safeEqual(String(body.password ?? ''), password)) return 'no';
  return 'ok';
}

async function create(request) {
  if (storeKind() === 'off') return json(request, { error: 'Comenzile nu sunt configurate.' }, 503);
  const count = await rememberLimit(clientIp(request));
  if (count > 8) return json(request, { error: 'Prea multe cereri. Încearcă din nou peste câteva minute.' }, 429);
  const body = await readJson(request);
  if (body.company) return json(request, { error: 'Mesajul nu este valid.' }, 400);
  const prepared = orderVisual(body.visual);
  const visual = prepared.visual;
  const contact = normalizeContact(body.contact);
  const designUrl = cleanDesignUrl(body.designUrl);
  const errors = contactErrors(contact);
  if (Object.keys(errors).length) return json(request, { error: 'Completează numele și telefonul.' }, 400);
  const seen = fingerprint(visual, contact);
  const recent = await findRecent(seen);
  if (recent) {
    const existing = await getOrder(recent);
    if (existing) return json(request, { id: existing.id, theme: themeLabel(existing.visual), textCount: textCount(existing.visual), price: priceLabel(existing.visual), logoStored: Boolean(existing.visual?.logo?.dataUrl) });
  }
  const stored = await createOrder({
    createdAt: new Date().toISOString(),
    status: 'nou',
    visual,
    contact,
    designUrl
  });
  await rememberRecent(seen, stored.id);
  return json(request, { id: stored.id, theme: themeLabel(visual), textCount: textCount(visual), price: priceLabel(visual), logoStored: prepared.logoStored, designUrl });
}

async function list(request) {
  const body = await readJson(request);
  const access = authorized(body);
  if (access === 'off') return json(request, { error: 'Generatorul nu este configurat.' }, 503);
  if (access !== 'ok') return json(request, { error: 'Parolă incorectă.' }, 401);
  if (storeKind() === 'off') return json(request, { error: 'Comenzile nu sunt configurate.' }, 503);
  const orders = await listOrders();
  return json(request, {
    store: storeKind(),
    orders: orders.map(publicOrder)
  });
}

async function updateStatus(request) {
  const body = await readJson(request);
  const access = authorized(body);
  if (access === 'off') return json(request, { error: 'Generatorul nu este configurat.' }, 503);
  if (access !== 'ok') return json(request, { error: 'Parolă incorectă.' }, 401);
  if (!STATUSES.includes(body.status)) return json(request, { error: 'Starea nu este validă.' }, 400);
  const order = await getOrder(String(body.id || ''));
  if (!order) return json(request, { error: 'Comanda nu există.' }, 404);
  order.status = body.status;
  await saveOrder(order);
  return json(request, { order: publicOrder(order) });
}

async function save(request) {
  const body = await readJson(request);
  const access = authorized(body);
  if (access === 'off') return json(request, { error: 'Generatorul nu este configurat.' }, 503);
  if (access !== 'ok') return json(request, { error: 'Parolă incorectă.' }, 401);
  const order = await getOrder(String(body.id || ''));
  if (!order) return json(request, { error: 'Comanda nu există.' }, 404);
  order.visual = normalizeVisual(2, body.visual);
  order.contact = normalizeContact(body.contact);
  const errors = contactErrors(order.contact);
  if (Object.keys(errors).length) return json(request, { error: 'Completează numele și telefonul.' }, 400);
  await saveOrder(order);
  return json(request, { order: publicOrder(order) });
}

async function sign(request) {
  const body = await readJson(request);
  const access = authorized(body);
  if (access === 'off') return json(request, { error: 'Generatorul nu este configurat.' }, 503);
  if (access !== 'ok') return json(request, { error: 'Parolă incorectă.' }, 401);
  const order = await getOrder(String(body.id || ''));
  if (!order) return json(request, { error: 'Comanda nu există.' }, 404);
  const signed = signedOverlay(request, order.visual, order.contact);
  if (!signed) return json(request, { error: 'Generatorul nu este configurat.' }, 503);
  order.linkId = signed.id;
  order.linkUrl = signed.url;
  await saveOrder(order);
  return json(request, { id: order.id, url: signed.url, linkId: signed.id, summary: signed.summary });
}

async function revoke(request) {
  const body = await readJson(request);
  const access = authorized(body);
  if (access === 'off') return json(request, { error: 'Generatorul nu este configurat.' }, 503);
  if (access !== 'ok') return json(request, { error: 'Parolă incorectă.' }, 401);
  const { handle } = await import('./studio-handler.js');
  const url = new URL(request.url);
  url.searchParams.set('route', 'revoke');
  return handle(new Request(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body)
  }));
}

export async function handleOrders(request) {
  if (request.method === 'OPTIONS') return json(request, {}, 204);
  if (request.method !== 'POST') return json(request, { error: 'Metoda nu este permisă.' }, 405);
  const route = new URL(request.url).searchParams.get('route') || 'create';
  try {
    if (route === 'create') return await create(request);
    if (route === 'list') return await list(request);
    if (route === 'status') return await updateStatus(request);
    if (route === 'save') return await save(request);
    if (route === 'sign') return await sign(request);
    if (route === 'revoke') return await revoke(request);
    return json(request, { error: 'Nu există.' }, 404);
  } catch (error) {
    const status = error.status || 500;
    if (status === 413) return json(request, { error: 'Mesajul este prea mare.' }, 413);
    if (status === 400) return json(request, { error: 'Mesajul nu este valid.' }, 400);
    console.error(error instanceof Error ? error.message : 'Eroare internă');
    return json(request, { error: 'Comanda nu a putut fi salvată.' }, 500);
  }
}
