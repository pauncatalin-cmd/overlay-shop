const LINE_MAX = 64;
const NOTE_MAX = 400;

// PREȚURI — singurul loc de modificat.
// Basic = overlay-ul (stil, culori, texte cu rotire, webcam, font, rețele).
// Pro = Basic + logo în zona de chat, derularea textului și animația de intrare.
// Full = Pro + scenele Starting soon, Pauză și Ending.
// Valorile sunt placeholder până le confirmi.
export const PACKAGE_PRICES = {
  basic: { id: 'basic', label: 'Basic', euros: 15, blurb: 'Overlay' },
  pro: { id: 'pro', label: 'Pro', euros: 25, blurb: 'Logo și animații' },
  full: { id: 'full', label: 'Full', euros: 40, blurb: 'Scene start, pauză, ending' }
};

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

export const PRICE_LABEL = formatEuro(PACKAGE_PRICES.basic.euros);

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
const PACKAGES = ['basic', 'pro', 'full'];
const PACKAGE_RANK = { basic: 0, pro: 1, full: 2 };
const FONT_IDS = FONTS.map((item) => item.id);
const STREAMS = ['tiktok', 'kick', 'youtube'];
const BACKDROPS = ['none', 'gta', 'fc', 'fortnite'];
const TEXT_MODES = ['rotate', 'scroll', 'fixed'];
const LOGO_POSITIONS = ['sus', 'mijloc', 'jos'];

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

function normalizeLogo(input) {
  const src = input && typeof input === 'object' ? input : {};
  const raw = String(src.dataUrl || '').replace(/\s+/g, '');
  const dataUrl = /^data:image\/(png|jpeg|webp);base64,[a-z0-9+/=]+$/i.test(raw) && raw.length <= LOGO_PREVIEW_MAX ? raw : '';
  return {
    dataUrl,
    opacity: num(src.opacity, 0.05, 0.8, 0.18),
    size: Math.round(num(src.size, 80, 460, 220)),
    position: oneOf(src.position, LOGO_POSITIONS, 'mijloc'),
    pending: !dataUrl && flag(src.pending, false)
  };
}

function normalizeScenes(input) {
  const src = input && typeof input === 'object' ? input : {};
  return {
    start: flag(src.start, false),
    pause: flag(src.pause, false),
    ending: flag(src.ending, false)
  };
}

export function defaultVisual(version) {
  return normalizeVisual(version, {});
}

export function normalizeVisual(version, input) {
  const src = (version && typeof version === 'object') ? version : (input && typeof input === 'object' ? input : {});
  return {
    brand: clip(src.brand, 18) || 'KIPZONE',
    suffix: clip(src.suffix, 8) || '.RO',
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
    stream: oneOf(src.stream, STREAMS, 'tiktok'),
    backdrop: oneOf(src.backdrop, BACKDROPS, 'none'),
    package: oneOf(src.package, PACKAGES, 'basic'),
    logo: normalizeLogo(src.logo),
    scenes: normalizeScenes(src.scenes)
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

export function requiredPackage(visual) {
  const clean = normalizeVisual(2, visual);
  if (clean.scenes.start || clean.scenes.pause || clean.scenes.ending) return 'full';
  if (clean.logo.dataUrl || clean.logo.pending || clean.intro || clean.textMode === 'scroll') return 'pro';
  return 'basic';
}

export function resolvedPackage(visual) {
  const clean = normalizeVisual(2, visual);
  const need = requiredPackage(clean);
  return PACKAGE_RANK[clean.package] >= PACKAGE_RANK[need] ? clean.package : need;
}

export function priceLabel(visual) {
  return formatEuro(PACKAGE_PRICES[resolvedPackage(visual)].euros);
}

export function packageChoice(id) {
  return PACKAGE_PRICES[oneOf(id, PACKAGES, 'basic')];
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

export function linkVisual(visual) {
  const clean = normalizeVisual(2, visual);
  if (!clean.logo.dataUrl) return clean;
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

const STREAM_LABEL = { tiktok: 'TikTok', kick: 'Kick', youtube: 'YouTube' };
const MODE_LABEL = { rotate: 'Se rotesc', scroll: 'Derulare', fixed: 'Fix' };
const BACKDROP_LABEL = { none: 'Fără', gta: 'Oraș (stil GTA)', fc: 'Teren (stil FC)', fortnite: 'Insulă (stil Fortnite)' };
const SCENE_LABEL = { start: 'Starting soon', pause: 'Pauză', ending: 'Ending' };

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
  const scenes = ['start', 'pause', 'ending'].filter((key) => clean.scenes[key]).map((key) => SCENE_LABEL[key]);
  const pack = PACKAGE_PRICES[resolvedPackage(clean)];
  const logo = clean.logo.dataUrl
    ? `Da · ${Math.round(clean.logo.opacity * 100)}% · ${clean.logo.position}`
    : (clean.logo.pending ? 'Pe WhatsApp' : 'Nu');
  return [
    ['Versiune', 'V2 · Overlay live'],
    ['Nume', who.customerName || '—'],
    ['Telefon', who.phone || '—'],
    ['Discord', who.discord || '—'],
    ['Instagram', who.instagram || '—'],
    ['Platformă', who.platform],
    ['Pachet', `${pack.label} · ${formatEuro(pack.euros)}`],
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
    ['Platformă live', STREAM_LABEL[clean.stream]],
    ['Fundal demo', BACKDROP_LABEL[clean.backdrop]],
    ['Rețele', socials.join(', ') || '—'],
    ['Logo', logo],
    ['Animație intrare', yesNo(clean.intro)],
    ['Scene', scenes.join(', ') || '—'],
    ['Linii animate', yesNo(clean.glint)],
    ['Animație texte', yesNo(clean.motion)],
    ['Puls LIVE', yesNo(clean.pulse)],
    ['Alte cerințe', who.notes || '—'],
    ['Preț', priceLabel(clean)],
    ['Modificare ulterioară', EXTRA_LABEL]
  ];
}
