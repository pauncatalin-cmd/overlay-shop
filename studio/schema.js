const LINE_MAX = 64;
const NOTE_MAX = 400;

export const PRICE_LABEL = '15,00 €';
export const EXTRA_LABEL = '5,00 €';
export const WHATSAPP_NUMBER = '491794487220';

export const V1_PRESETS = [
  { id: 'kip', label: 'Negru și auriu / KIP', c1: '#ffd34f', c2: '#ff9b35', bg: '#000000', title: '#fff0a1' },
  { id: 'neon', label: 'Neon gaming', c1: '#67efff', c2: '#d86dff', bg: '#070814', title: '#ffffff' },
  { id: 'cyan', label: 'Cyan și mov', c1: '#67efff', c2: '#b44bff', bg: '#070814', title: '#e8fbff' },
  { id: 'pink', label: 'Roz și mov', c1: '#ff4fd8', c2: '#b44bff', bg: '#140814', title: '#ffd6f6' },
  { id: 'green', label: 'Verde și cyan', c1: '#39ff14', c2: '#00eaff', bg: '#04140c', title: '#e8ffe8' },
  { id: 'red', label: 'Roșu și albastru', c1: '#ff1744', c2: '#2f80ff', bg: '#0a0614', title: '#ffffff' },
  { id: 'min', label: 'Minimalist', c1: '#f6f3e9', c2: '#a6ada7', bg: '#080a0b', title: '#ffffff' }
];

export const V1_FRAMES = [
  'Chenar ridicat în centru(fara nume)',
  'Linie dreaptă',
  'Chenar rotunjit',
  'Altă formă'
];

export const V1_ZONES = [
  'Sus, pentru webcam',
  'Sus, pentru gameplay',
  'Fără zonă transparentă'
];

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
  const src = input && typeof input === 'object' ? input : {};
  if (version === 1) {
    const textsIn = Array.isArray(src.texts) ? src.texts : [];
    return {
      brand: clip(src.brand, 18) || 'KIP',
      c1: color(src.c1, '#ffd34f'),
      c2: color(src.c2, '#ff9b35'),
      bg: color(src.bg, '#000000'),
      title: color(src.title, '#fff0a1'),
      style: oneOf(src.style, V1_PRESETS.map((item) => item.label).concat('Alt stil'), 'Negru și auriu / KIP'),
      frame: oneOf(src.frame, V1_FRAMES, V1_FRAMES[0]),
      zone: oneOf(src.zone, V1_ZONES, V1_ZONES[0]),
      texts: Array.from({ length: 6 }, (_, index) => clip(textsIn[index], LINE_MAX)),
      particles: flag(src.particles, true),
      glow: flag(src.glow, true),
      animText: flag(src.animText, true),
      gradient: flag(src.gradient, true)
    };
  }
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
  const v = version === 1 ? 1 : 2;
  const order = { v, visual: normalizeVisual(v, visual), contact: normalizeContact(contact) };
  return `KIP${v}.${b64urlEncode(canonicalString(order))}`;
}

export function decodeOrder(text) {
  const compact = String(text ?? '').replace(/\s+/g, '');
  const start = compact.search(/KIP[12]\./);
  if (start < 0) return null;
  const version = Number(compact[start + 3]);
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
  const v = version === 1 ? 1 : 2;
  const clean = normalizeVisual(v, visual);
  const who = normalizeContact(contact);
  const rows = [
    ['Versiune', v === 1 ? 'V1 · Clasic' : 'V2 · Overlay live'],
    ['Nume', who.customerName || '—'],
    ['Telefon', who.phone || '—'],
    ['Discord', who.discord || '—'],
    ['Instagram', who.instagram || '—'],
    ['Platformă', who.platform]
  ];
  if (v === 1) {
    const texts = clean.texts.filter(Boolean);
    rows.push(
      ['Text principal', clean.brand],
      ['Stil', clean.style],
      ['Forma chenarului', clean.frame],
      ['Culoare principală', clean.c1],
      ['Culoare secundară', clean.c2],
      ['Culoare fundal', clean.bg],
      ['Culoarea numelui', clean.title],
      ['Zonă transparentă', clean.zone],
      ['Texte în bară', texts.join(' | ') || '—'],
      ['Particule animate', yesNo(clean.particles)],
      ['Glow neon', yesNo(clean.glow)],
      ['Animație text central', yesNo(clean.animText)],
      ['Gradient animat pe nume', yesNo(clean.gradient)]
    );
  } else {
    const texts = clean.texts.filter((item) => item.label || item.handle).map((item) => [item.label, item.handle].filter(Boolean).join(' · '));
    const socials = [clean.tiktok && `TikTok ${clean.tiktok}`, clean.discord && `Discord ${clean.discord}`, clean.kick && `Kick ${clean.kick}`, clean.youtube && `YouTube ${clean.youtube}`].filter(Boolean);
    rows.push(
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
      ['Puls LIVE', yesNo(clean.pulse)]
    );
  }
  rows.push(['Alte cerințe', who.notes || '—'], ['Preț', PRICE_LABEL], ['Modificare ulterioară', EXTRA_LABEL]);
  return rows;
}

export function v1PreviewPayload(visual) {
  const clean = normalizeVisual(1, visual);
  const messages = clean.texts.map((item) => item.trim()).filter(Boolean);
  return {
    type: 'updateOverlayPreview',
    brand: clean.brand,
    color1: clean.c1,
    color2: clean.c2,
    backgroundColor: clean.bg,
    titleColor: clean.title,
    titleGradientEnabled: clean.gradient,
    messages: messages.length ? messages : ['MULȚUMESC PENTRU APRECIERI!'],
    particlesEnabled: clean.particles
  };
}
