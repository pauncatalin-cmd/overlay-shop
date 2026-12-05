const LINE_MAX = 64;
const NOTE_MAX = 400;

export const PRICE_LABEL = '15,00 €';
export const EXTRA_LABEL = '5,00 €';
export const WHATSAPP_NUMBER = '491794487220';

export const V2_PRESETS = [
  { id: 'live', label: 'Ca pe live', c1: '#ffd34f', c2: '#00d9f5', c3: '#ff7a26', bg: '#080a0b' },
  { id: 'kip', label: 'KipZone auriu', c1: '#ffd34f', c2: '#ffd34f', c3: '#ff9b35', bg: '#080a0b' },
  { id: 'cyan', label: 'Cyan și mov', c1: '#d86dff', c2: '#67efff', c3: '#d86dff', bg: '#070814' },
  { id: 'pink', label: 'Roz și mov', c1: '#ff4fd8', c2: '#b44bff', c3: '#ff4fd8', bg: '#140814' },
  { id: 'green', label: 'Verde și cyan', c1: '#39ff14', c2: '#00eaff', c3: '#39ff14', bg: '#04140c' }
];

const PLATFORMS = ['TikTok Live Studio', 'OBS Studio'];

export const DEFAULT_TEXTS = [
  { label: 'LIVE PE TOATE PLATFORMELE', handle: 'LINK ÎN BIO' },
  { label: 'HAI ÎN COMUNITATE!', handle: 'POATE NU DAI FOLLOW 😄' },
  { label: 'ENERGIA LIVE-ULUI EȘTI TU', handle: 'MULȚUMESC PENTRU APRECIERI!' },
  { label: '', handle: '' },
  { label: '', handle: '' },
  { label: '', handle: '' }
];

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

function textPair(value, fallback) {
  if (!value || typeof value !== 'object') return { ...fallback };
  return { label: clip(value.label, LINE_MAX), handle: clip(value.handle, LINE_MAX) };
}

export function defaultVisual(version) {
  return normalizeVisual(version, {});
}

export function normalizeVisual(version, input) {
  const src = (version && typeof version === 'object') ? version : (input && typeof input === 'object' ? input : {});
  const textsIn = Array.isArray(src.texts) ? src.texts : [];
  return {
    brand: clip(src.brand, 18) || 'KIPZONE',
    suffix: clip(src.suffix, 8) || '.RO',
    tagline: clip(src.tagline, 32) || 'GAMING & COMMUNITY',
    site: clip(src.site, 32) || 'KIPZONE.RO',
    c1: color(src.c1, '#ffd34f'),
    c2: color(src.c2, '#00d9f5'),
    c3: color(src.c3, '#ff7a26'),
    bg: color(src.bg, '#080a0b'),
    texts: DEFAULT_TEXTS.map((fallback, index) => textPair(textsIn[index], fallback)),
    tiktok: src.tiktok == null ? '@kipzone.ro' : clip(src.tiktok, 32),
    discord: src.discord == null ? 'KIP Gaming' : clip(src.discord, 32),
    kick: clip(src.kick, 32),
    youtube: clip(src.youtube, 32),
    sponsors: flag(src.sponsors, true),
    glint: flag(src.glint, true),
    motion: flag(src.motion, true),
    pulse: flag(src.pulse, true)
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

function yesNo(value) {
  return value ? 'Da' : 'Nu';
}

export function summaryRows(version, visual, contact) {
  const picture = version && typeof version === 'object' ? version : visual;
  const whoIn = version && typeof version === 'object' ? visual : contact;
  const clean = normalizeVisual(2, picture);
  const who = normalizeContact(whoIn);
  const texts = clean.texts.filter((item) => item.label || item.handle).map((item) => [item.label, item.handle].filter(Boolean).join(' · '));
  const socials = [clean.tiktok && `TikTok ${clean.tiktok}`, clean.discord && `Discord ${clean.discord}`, clean.kick && `Kick ${clean.kick}`, clean.youtube && `YouTube ${clean.youtube}`].filter(Boolean);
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
    ['Auriu', clean.c1],
    ['Cyan', clean.c2],
    ['Portocaliu', clean.c3],
    ['Fundal', clean.bg],
    ['Texte în bară', texts.join(' | ') || '—'],
    ['Rețele', socials.join(', ') || '—'],
    ['Reclame YST și TikStage', yesNo(clean.sponsors)],
    ['Linii animate', yesNo(clean.glint)],
    ['Animație texte', yesNo(clean.motion)],
    ['Puls LIVE', yesNo(clean.pulse)],
    ['Alte cerințe', who.notes || '—'],
    ['Preț', PRICE_LABEL],
    ['Modificare ulterioară', EXTRA_LABEL]
  ];
}
