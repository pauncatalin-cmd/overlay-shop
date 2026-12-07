import { compressRaw, decompressRaw } from './deflate.js';

const LINE_MAX = 64;
const NOTE_MAX = 400;

// PREȚ — singurul loc de modificat. Tot overlay-ul costă atât.
export const PRICE_EUR = 15;

export const EXTRA_LABEL = '5,00 €';
export const WHATSAPP_NUMBER = '491794487220';
export const LOGO_ORDER_MAX = 24000;
export const LOGO_PREVIEW_MAX = 160000;

export function formatEuro(amount) {
  const n = Number(amount);
  const safe = Number.isFinite(n) ? n : 0;
  const euros = Math.trunc(safe);
  const cents = Math.abs(Math.round((safe - euros) * 100));
  return `${euros},${String(cents).padStart(2, '0')} €`;
}

export const PRICE_LABEL = formatEuro(PRICE_EUR);

export function priceLabel() {
  return PRICE_LABEL;
}

export const V2_PRESETS = [
  { id: 'live', label: 'Ca pe live', c1: '#ffd34f', c2: '#00d9f5', c3: '#ff7a26', bg: '#080a0b' },
  { id: 'kip', label: 'KipZone auriu', c1: '#ffd34f', c2: '#ffd34f', c3: '#ff9b35', bg: '#080a0b' },
  { id: 'cyan', label: 'Cyan și mov', c1: '#d86dff', c2: '#67efff', c3: '#d86dff', bg: '#070814' },
  { id: 'pink', label: 'Roz și mov', c1: '#ff4fd8', c2: '#b44bff', c3: '#ff4fd8', bg: '#140814' },
  { id: 'green', label: 'Verde și cyan', c1: '#39ff14', c2: '#00eaff', c3: '#39ff14', bg: '#04140c' },
  { id: 'ember', label: 'Roșu și portocaliu', c1: '#ff4d4d', c2: '#ffb020', c3: '#ff5a1f', bg: '#140806' }
];

export const FONTS = [
  { id: 'barlow', label: 'KipZone', family: "'Barlow Condensed', Impact, sans-serif" },
  { id: 'oswald', label: 'Oswald', family: "'Oswald', Impact, sans-serif" },
  { id: 'rajdhani', label: 'Rajdhani', family: "'Rajdhani', sans-serif" },
  { id: 'russo', label: 'Russo', family: "'Russo One', sans-serif" },
  { id: 'orbitron', label: 'Orbitron', family: "'Orbitron', sans-serif" },
  { id: 'teko', label: 'Teko', family: "'Teko', sans-serif" }
];

export const COLOR_FIELDS = [
  ['c1', 'Textul din bandă', 'Mesajele, sufixul, bulina LIVE și bordura benzii.'],
  ['c2', 'Linia de accent', 'Capătul din stânga al liniei de sub chat și strălucirea din stânga.'],
  ['c3', 'Strălucirea laterală', 'Capătul din dreapta al liniei și lumina din marginea dreaptă.'],
  ['bg', 'Fundal', 'Umplerea benzii și a panoului de sub webcam.']
];

const PLATFORMS = ['TikTok Live Studio', 'OBS Studio'];
const FONT_IDS = FONTS.map((item) => item.id);
const TEXT_MODES = ['rotate', 'scroll', 'fixed'];

export const DEFAULT_TEXTS = [
  'LIVE PE TOATE PLATFORMELE',
  'LINK ÎN BIO',
  'HAI ÎN COMUNITATE!',
  'POATE NU DAI FOLLOW 😄',
  'ENERGIA LIVE-ULUI EȘTI TU',
  'MULȚUMESC PENTRU APRECIERI!'
];

const TEXT_LIMIT = 12;

function clip(value, max) {
  return String(value ?? '').replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, max);
}

function color(value, fallback) {
  const v = String(value ?? '').trim().toLowerCase();
  return /^#[0-9a-f]{6}$/.test(v) ? v : fallback;
}

function flag(value, fallback) {
  if (value === true || value === false) return value;
  if (value === '1' || value === 'true' || value === 'on') return true;
  if (value === '0' || value === 'false' || value === 'off') return false;
  return fallback;
}

function oneOf(value, allowed, fallback) {
  return allowed.includes(value) ? value : fallback;
}

function num(value, min, max, fallback) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  const clamped = Math.min(max, Math.max(min, n));
  return Math.round(clamped * 100) / 100;
}

function normalizeTexts(input) {
  if (!Array.isArray(input)) return DEFAULT_TEXTS.slice();
  const lines = [];
  for (const item of input) {
    if (lines.length >= TEXT_LIMIT) break;
    if (item == null || typeof item !== 'object') {
      lines.push(clip(item, LINE_MAX));
      continue;
    }
    const label = clip(item.label, LINE_MAX);
    const handle = clip(item.handle, LINE_MAX);
    if (label) lines.push(label);
    if (handle && lines.length < TEXT_LIMIT) lines.push(handle);
  }
  return lines.length ? lines : [''];
}

function unit(value, min, max, fallback) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n * 1000) / 1000));
}

function normalizeLogo(input) {
  const src = input && typeof input === 'object' ? input : {};
  const raw = String(src.dataUrl || '').replace(/\s+/g, '');
  const dataUrl = /^data:image\/(png|jpeg|webp);base64,[a-z0-9+/=]+$/i.test(raw) && raw.length <= LOGO_PREVIEW_MAX ? raw : '';
  const presetY = src.position === 'sus' ? 0.16 : src.position === 'jos' ? 0.82 : 0.4;
  return {
    dataUrl,
    opacity: num(src.opacity, 0.05, 0.8, 0.18),
    size: Math.round(num(src.size, 64, 480, 180)),
    x: unit(src.x, 0, 1, 0.5),
    y: unit(src.y, 0, 1, presetY),
    pending: !dataUrl && flag(src.pending, false)
  };
}

export function defaultVisual(version) {
  return normalizeVisual(version, {});
}

export function normalizeVisual(version, input) {
  const src = (version && typeof version === 'object') ? version : (input && typeof input === 'object' ? input : {});
  return {
    brand: clip(src.brand, 18) || 'KIPZONE',
    suffix: src.suffix == null ? '.RO' : clip(src.suffix, 8),
    tagline: clip(src.tagline, 32) || 'GAMING & COMMUNITY',
    site: clip(src.site, 32) || 'KIPZONE.RO',
    c1: color(src.c1, '#ffd34f'),
    c2: color(src.c2, '#00d9f5'),
    c3: color(src.c3, '#ff7a26'),
    bg: color(src.bg, '#080a0b'),
    texts: normalizeTexts(Array.isArray(src.texts) ? src.texts : undefined),
    tiktok: src.tiktok == null ? '@kipzone.ro' : clip(src.tiktok, 32),
    instagram: clip(src.instagram, 32),
    discord: src.discord == null ? 'KIP Gaming' : clip(src.discord, 32),
    kick: clip(src.kick, 32),
    youtube: clip(src.youtube, 32),
    glint: flag(src.glint, true),
    motion: flag(src.motion, true),
    pulse: flag(src.pulse, true),
    font: oneOf(src.font, FONT_IDS, 'barlow'),
    webcam: flag(src.webcam, true),
    textMode: oneOf(src.textMode, TEXT_MODES, 'rotate'),
    intro: flag(src.intro, false),
    logo: normalizeLogo(src.logo)
  };
}

export function defaultContact() {
  return normalizeContact({});
}

export function normalizeContact(input) {
  const src = input && typeof input === 'object' ? input : {};
  return {
    customerName: clip(src.customerName, 40),
    phone: clip(src.phone, 24),
    discord: clip(src.discord, 32),
    instagram: clip(src.instagram, 32),
    platform: oneOf(src.platform, PLATFORMS, 'TikTok Live Studio'),
    notes: clip(src.notes, NOTE_MAX)
  };
}

export function contactErrors(contact) {
  const errors = {};
  if (clip(contact.customerName, 40).length < 2) errors.customerName = 'Scrie numele tău, cel puțin 2 caractere.';
  const digits = String(contact.phone || '').replace(/\D/g, '');
  if (digits.length < 8) errors.phone = 'Scrie un număr de telefon valid.';
  return errors;
}

export function fontById(id) {
  return FONTS.find((item) => item.id === id) || FONTS[0];
}

function sortify(value) {
  if (Array.isArray(value)) return value.map(sortify);
  if (value && typeof value === 'object') {
    const out = {};
    for (const key of Object.keys(value).sort()) out[key] = sortify(value[key]);
    return out;
  }
  return value;
}

export function canonicalString(value) {
  return JSON.stringify(sortify(value));
}

export function b64urlEncode(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 1) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/g, '');
}

export function b64urlDecode(str) {
  const pad = str.length % 4 === 0 ? '' : '='.repeat(4 - (str.length % 4));
  const bin = atob(String(str).replaceAll('-', '+').replaceAll('_', '/') + pad);
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

export function encodeOrder(version, visual, contact) {
  const picture = version && typeof version === 'object' ? version : visual;
  const who = version && typeof version === 'object' ? visual : contact;
  const order = { v: 2, visual: normalizeVisual(2, picture), contact: normalizeContact(who) };
  return `KIP2.${b64urlEncode(canonicalString(order))}`;
}

export function decodeOrder(text) {
  const compact = String(text ?? '').replace(/\s+/g, '');
  const start = compact.search(/KIP2\./);
  if (start < 0) return null;
  const version = 2;
  const body = (compact.slice(start + 5).match(/^[A-Za-z0-9_-]+/) || [''])[0];
  for (let end = body.length; end > 8; end -= 1) {
    try {
      const parsed = JSON.parse(b64urlDecode(body.slice(0, end)));
      if (!parsed || parsed.v !== version || !parsed.visual) continue;
      return {
        version,
        visual: normalizeVisual(version, parsed.visual),
        contact: normalizeContact(parsed.contact)
      };
    } catch { /* încă nu e un JSON întreg */ }
  }
  return null;
}

export function designVisual(visual) {
  const clean = normalizeVisual(2, visual);
  const pending = Boolean(clean.logo.dataUrl) || clean.logo.pending;
  return normalizeVisual(2, {
    ...clean,
    logo: { ...clean.logo, dataUrl: '', pending }
  });
}

export function encodeDesign(visual) {
  return b64urlEncode(canonicalString({ v: 2, visual: designVisual(visual) }));
}

export function decodeDesign(text) {
  const raw = String(text ?? '').trim();
  if (!raw || raw.length > 8000) return null;
  try {
    const parsed = JSON.parse(b64urlDecode(raw));
    if (!parsed || parsed.v !== 2 || !parsed.visual) return null;
    return normalizeVisual(2, parsed.visual);
  } catch {
    return null;
  }
}

export function clientDesignToken(text) {
  const raw = String(text ?? '').trim();
  if (!raw) return null;
  const urlMatch = raw.match(/https?:\/\/[^\s]+/i);
  if (urlMatch) {
    let url;
    try {
      url = new URL(urlMatch[0].replace(/[),.;]+$/g, ''));
    } catch {
      return null;
    }
    const kind = url.searchParams.has('c') ? 'c' : (url.searchParams.has('d') ? 'd' : '');
    if (!kind) return null;
    const value = url.searchParams.get(kind) || '';
    if (!value || value.length > 8000) return null;
    return { kind, value };
  }
  const value = raw.replace(/\s+/g, '');
  if (!value || value.length > 8000) return null;
  return { kind: 'c', value };
}

export async function decodeClientDesign(text) {
  const token = clientDesignToken(text);
  if (!token) return null;
  if (token.kind === 'd') return decodeDesign(token.value);
  return decodeCompact(token.value);
}

export function visualForCleanLink(visual, logoDataUrl) {
  const base = normalizeVisual(2, visual);
  const dataUrl = String(logoDataUrl || '').replace(/\s+/g, '');
  if (!dataUrl) return linkVisual(base);
  return linkVisual({
    ...base,
    logo: { ...base.logo, dataUrl, pending: false }
  });
}

export const PUBLIC_STUDIO = 'https://pauncatalin-cmd.github.io/overlay-shop/';

const SHORT_FIELDS = [
  ['brand', 'b'],
  ['suffix', 's'],
  ['tagline', 't'],
  ['site', 'u'],
  ['c1', '1'],
  ['c2', '2'],
  ['c3', '3'],
  ['bg', 'g'],
  ['texts', 'x'],
  ['tiktok', 'tk'],
  ['instagram', 'ig'],
  ['discord', 'dc'],
  ['kick', 'k'],
  ['youtube', 'y'],
  ['glint', 'gl'],
  ['motion', 'mo'],
  ['pulse', 'pu'],
  ['font', 'f'],
  ['webcam', 'w'],
  ['textMode', 'm'],
  ['intro', 'i']
];

const MODE_SHORT = { scroll: 's', fixed: 'f' };
const MODE_LONG = { s: 'scroll', f: 'fixed', rotate: 'rotate' };

function sameValue(left, right) {
  return JSON.stringify(left) === JSON.stringify(right);
}

function bit(value) {
  return value ? 1 : 0;
}

export function publicStudioUrl(href) {
  try {
    const url = new URL(href);
    if (url.hostname === 'pauncatalin-cmd.github.io') {
      url.search = '';
      url.hash = '';
      return url.href;
    }
  } catch { /* adresa publică */ }
  return PUBLIC_STUDIO;
}

function designBase(visual) {
  const preset = V2_PRESETS.find((item) => item.c1 === visual.c1 && item.c2 === visual.c2 && item.c3 === visual.c3 && item.bg === visual.bg);
  const base = defaultVisual(2);
  if (preset && preset.id !== 'live') {
    base.c1 = preset.c1;
    base.c2 = preset.c2;
    base.c3 = preset.c3;
    base.bg = preset.bg;
  }
  return { preset: preset && preset.id !== 'live' ? preset.id : '', base };
}

export function designDiff(visual) {
  const clean = designVisual(visual);
  const { preset, base } = designBase(clean);
  const diff = {};
  if (preset) diff.p = preset;
  for (const [key, short] of SHORT_FIELDS) {
    if (sameValue(clean[key], base[key])) continue;
    if (key === 'glint' || key === 'motion' || key === 'pulse' || key === 'webcam' || key === 'intro') {
      diff[short] = bit(clean[key]);
    } else if (key === 'textMode') {
      diff[short] = MODE_SHORT[clean[key]] || clean[key];
    } else {
      diff[short] = clean[key];
    }
  }
  const logo = {};
  if (clean.logo.opacity !== base.logo.opacity) logo.o = clean.logo.opacity;
  if (clean.logo.size !== base.logo.size) logo.z = clean.logo.size;
  if (clean.logo.x !== base.logo.x) logo.x = clean.logo.x;
  if (clean.logo.y !== base.logo.y) logo.y = clean.logo.y;
  if (clean.logo.pending) logo.p = 1;
  if (Object.keys(logo).length) diff.l = logo;
  return diff;
}

function expandDiff(diff) {
  const visual = {};
  if (diff && typeof diff.p === 'string') {
    const preset = V2_PRESETS.find((item) => item.id === diff.p);
    if (preset) {
      visual.c1 = preset.c1;
      visual.c2 = preset.c2;
      visual.c3 = preset.c3;
      visual.bg = preset.bg;
    }
  }
  for (const [key, short] of SHORT_FIELDS) {
    if (!diff || !Object.prototype.hasOwnProperty.call(diff, short)) continue;
    const value = diff[short];
    if (key === 'glint' || key === 'motion' || key === 'pulse' || key === 'webcam' || key === 'intro') {
      visual[key] = value === 1 || value === true;
    } else if (key === 'textMode') {
      visual[key] = MODE_LONG[value] || value;
    } else {
      visual[key] = value;
    }
  }
  if (diff && diff.l && typeof diff.l === 'object') {
    visual.logo = {
      opacity: diff.l.o,
      size: diff.l.z,
      x: diff.l.x,
      y: diff.l.y,
      pending: diff.l.p === 1 || diff.l.p === true
    };
  }
  return normalizeVisual(2, visual);
}

function bytesToB64url(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 1) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/g, '');
}

function b64urlToBytes(text) {
  const pad = text.length % 4 === 0 ? '' : '='.repeat(4 - (text.length % 4));
  const bin = atob(String(text).replaceAll('-', '+').replaceAll('_', '/') + pad);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

export async function encodeCompact(visual) {
  const json = JSON.stringify(designDiff(visual));
  const packed = await compressRaw(new TextEncoder().encode(json));
  return bytesToB64url(packed);
}

export async function decodeCompact(text) {
  const raw = String(text ?? '').trim();
  if (!raw || raw.length > 8000) return null;
  try {
    const packed = b64urlToBytes(raw);
    const json = new TextDecoder().decode(await decompressRaw(packed));
    const diff = JSON.parse(json);
    if (!diff || typeof diff !== 'object' || Array.isArray(diff)) return null;
    return expandDiff(diff);
  } catch {
    return null;
  }
}

export function designCode(visual) {
  const basis = canonicalString(designVisual(visual));
  let hash = 2166136261;
  for (let i = 0; i < basis.length; i += 1) {
    hash ^= basis.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let n = hash >>> 0;
  let out = '';
  for (let i = 0; i < 4; i += 1) {
    out += alphabet[n % alphabet.length];
    n = Math.floor(n / alphabet.length);
  }
  return `KZ-${out}`;
}

export async function compactDesignUrl(visual, pageHref) {
  const page = new URL(publicStudioUrl(pageHref));
  page.searchParams.set('c', await encodeCompact(visual));
  return page.toString();
}

export function linkVisual(visual) {
  const clean = normalizeVisual(2, visual);
  if (!clean.logo.dataUrl) return clean;
  if (b64urlEncode(canonicalString(clean)).length <= 9000) return clean;
  return normalizeVisual(2, {
    ...clean,
    logo: { ...clean.logo, dataUrl: '', pending: true }
  });
}

export function orderVisual(visual) {
  const clean = normalizeVisual(2, visual);
  if (clean.logo.dataUrl.length <= LOGO_ORDER_MAX) return { visual: clean, logoStored: Boolean(clean.logo.dataUrl) };
  return {
    visual: normalizeVisual(2, { ...clean, logo: { ...clean.logo, dataUrl: '', pending: true } }),
    logoStored: false
  };
}

function yesNo(value) {
  return value ? 'Da' : 'Nu';
}

export function themeLabel(visual) {
  const clean = normalizeVisual(2, visual);
  const preset = V2_PRESETS.find((item) => item.c1 === clean.c1 && item.c2 === clean.c2 && item.c3 === clean.c3 && item.bg === clean.bg);
  return preset ? preset.label : 'Personalizat';
}

export function textCount(visual) {
  return normalizeVisual(2, visual).texts.map((item) => item.trim()).filter(Boolean).length;
}

const MODE_LABEL = { rotate: 'Se rotesc', scroll: 'Derulare', fixed: 'Fix' };

export function summaryRows(version, visual, contact) {
  const picture = version && typeof version === 'object' ? version : visual;
  const whoIn = version && typeof version === 'object' ? visual : contact;
  const clean = normalizeVisual(2, picture);
  const who = normalizeContact(whoIn);
  const texts = clean.texts.map((item) => item.trim()).filter(Boolean);
  const socials = [
    clean.tiktok && `TikTok ${clean.tiktok}`,
    clean.instagram && `Instagram ${clean.instagram}`,
    clean.discord && `Discord ${clean.discord}`,
    clean.kick && `Kick ${clean.kick}`,
    clean.youtube && `YouTube ${clean.youtube}`
  ].filter(Boolean);
  const logo = clean.logo.dataUrl
    ? `Da · ${Math.round(clean.logo.opacity * 100)}% · ${clean.logo.size}px`
    : (clean.logo.pending ? 'Pe WhatsApp' : 'Nu');
  return [
    ['Versiune', 'V2 · Overlay live'],
    ['Nume', who.customerName || '—'],
    ['Telefon', who.phone || '—'],
    ['Discord', who.discord || '—'],
    ['Instagram', who.instagram || '—'],
    ['Platformă', who.platform],
    ['Nume în bandă', `${clean.brand}${clean.suffix}`],
    ['Slogan', clean.tagline],
    ['Text site', clean.site],
    ['Font', fontById(clean.font).label],
    ['Webcam', yesNo(clean.webcam)],
    ['Textul din bandă', clean.c1],
    ['Linia de accent', clean.c2],
    ['Strălucirea laterală', clean.c3],
    ['Fundal', clean.bg],
    ['Texte în bară', texts.join(' | ') || '—'],
    ['Mod texte', MODE_LABEL[clean.textMode]],
    ['Rețele', socials.join(', ') || '—'],
    ['Logo', logo],
    ['Animație intrare', yesNo(clean.intro)],
    ['Linii animate', yesNo(clean.glint)],
    ['Animație texte', yesNo(clean.motion)],
    ['Puls LIVE', yesNo(clean.pulse)],
    ['Alte cerințe', who.notes || '—'],
    ['Preț', PRICE_LABEL],
    ['Modificare ulterioară', EXTRA_LABEL]
  ];
}
