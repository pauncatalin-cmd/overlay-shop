import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { b64urlDecode, b64urlEncode, canonicalString, linkVisual, normalizeVisual } from '../studio/schema.js';

export function safeEqual(a, b) {
  const left = Buffer.from(String(a));
  const right = Buffer.from(String(b));
  if (left.length !== right.length) {
    timingSafeEqual(left, Buffer.alloc(left.length));
    return false;
  }
  return timingSafeEqual(left, right);
}

function hmac(secret, message) {
  return createHmac('sha256', secret).update(message).digest('base64url');
}

function parseVisual(payload) {
  let parsed;
  try {
    parsed = JSON.parse(b64urlDecode(payload));
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== 'object') return null;
  const clean = normalizeVisual(2, parsed);
  if (b64urlEncode(canonicalString(clean)) !== payload && typeof parsed.brand !== 'string') return null;
  return clean;
}

export function newLinkId() {
  return randomBytes(16).toString('base64url');
}

export function signVisual(secret, version, visual) {
  const picture = version && typeof version === 'object' ? version : visual;
  const v = 2;
  const clean = linkVisual(picture);
  const payload = b64urlEncode(canonicalString(clean));
  const message = `v${v}.${payload}`;
  const sig = hmac(secret, message);
  return { version: v, payload, sig, visual: clean };
}

export function signLink(secret, visual, id = newLinkId()) {
  const clean = linkVisual(visual);
  const payload = b64urlEncode(canonicalString(clean));
  const linkId = String(id || '').trim();
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(linkId)) return null;
  const message = `v3.${linkId}.${payload}`;
  return { version: 3, id: linkId, payload, sig: hmac(secret, message), visual: clean };
}

export function verifyVisual(secret, version, payload, sig) {
  const v = Number(version);
  if (v !== 2) return null;
  if (!payload || !sig || String(payload).length > 12000 || String(sig).length > 200) return null;
  const expected = hmac(secret, `v${v}.${payload}`);
  if (!safeEqual(expected, sig)) return null;
  return parseVisual(payload);
}

export function verifyLink(secret, version, payload, sig, id) {
  const v = Number(version);
  if (v === 2) {
    const visual = verifyVisual(secret, version, payload, sig);
    if (!visual) return null;
    return { version: 2, id: `v2:${sig}`, visual, legacy: true };
  }
  if (v !== 3) return null;
  const linkId = String(id || '');
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(linkId)) return null;
  if (!payload || !sig || String(payload).length > 12000 || String(sig).length > 200) return null;
  const expected = hmac(secret, `v3.${linkId}.${payload}`);
  if (!safeEqual(expected, sig)) return null;
  const visual = parseVisual(payload);
  if (!visual) return null;
  return { version: 3, id: linkId, visual, legacy: false };
}

export function revokeKeyFromUrl(value) {
  try {
    const url = new URL(String(value || ''), 'http://overlay.test');
    const version = url.searchParams.get('v');
    const sig = url.searchParams.get('s') || '';
    if (version === '3') {
      const id = url.searchParams.get('id') || '';
      return /^[A-Za-z0-9_-]{16,64}$/.test(id) ? id : '';
    }
    if (version === '2' && sig) return `v2:${sig}`;
    return '';
  } catch {
    return '';
  }
}
