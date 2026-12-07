import { createHmac, timingSafeEqual } from 'node:crypto';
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

export function signVisual(secret, version, visual) {
  const picture = version && typeof version === 'object' ? version : visual;
  const v = 2;
  const clean = linkVisual(picture);
  const payload = b64urlEncode(canonicalString(clean));
  const message = `v${v}.${payload}`;
  const sig = createHmac('sha256', secret).update(message).digest('base64url');
  return { version: v, payload, sig, visual: clean };
}

export function verifyVisual(secret, version, payload, sig) {
  const v = Number(version);
  if (v !== 2) return null;
  if (!payload || !sig || String(payload).length > 12000 || String(sig).length > 200) return null;
  const message = `v${v}.${payload}`;
  const expected = createHmac('sha256', secret).update(message).digest('base64url');
  if (!safeEqual(expected, sig)) return null;
  let parsed;
  try {
    parsed = JSON.parse(b64urlDecode(payload));
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== 'object') return null;
  const clean = normalizeVisual(v, parsed);
  if (b64urlEncode(canonicalString(clean)) !== payload && typeof parsed.brand !== 'string') return null;
  return clean;
}
