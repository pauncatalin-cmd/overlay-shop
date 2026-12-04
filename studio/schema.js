const TEXT_MAX = 48;
const NAME_MAX = 18;
const HANDLE_MAX = 24;
const NOTE_MAX = 400;

export const PRICE_LABEL = '15,00 €';
export const EXTRA_LABEL = '5,00 €';
export const WHATSAPP_NUMBER = '491794487220';

export const PRESETS = [
  { id: 'kip', label: 'KipZone negru și auriu', c1: '#ffd34f', c2: '#ff9b35', c3: '#fff0a1', bg: '#000000', title: '#fff0a1', lightStyle: 'brand' },
  { id: 'cyan', label: 'Cyan și mov', c1: '#67efff', c2: '#d86dff', c3: '#ffffff', bg: '#070814', title: '#d8fbff', lightStyle: 'brand' },
  { id: 'pink', label: 'Roz și mov', c1: '#ff4fd8', c2: '#b44bff', c3: '#ffd6f6', bg: '#140814', title: '#ffd6f6', lightStyle: 'brand' },
  { id: 'green', label: 'Verde și cyan', c1: '#39ff14', c2: '#00eaff', c3: '#e8ffe8', bg: '#04140c', title: '#d8ffe4', lightStyle: 'brand' },
  { id: 'redblue', label: 'Roșu și albastru', c1: '#ff1744', c2: '#2f80ff', c3: '#ffffff', bg: '#0a0614', title: '#ffd0d8', lightStyle: 'brand' },
  { id: 'ice', label: 'Gheață', c1: '#d7ecff', c2: '#7ec8ff', c3: '#ffffff', bg: '#071018', title: '#f4fbff', lightStyle: 'brand' },
  { id: 'xmas', label: 'Crăciun', c1: '#ff2c2c', c2: '#22d14e', c3: '#ffc42e', bg: '#07080a', title: '#fff1c4', lightStyle: 'xmas' }
];

const FRAMES = {
  1: ['raised', 'line', 'round', 'corners'],
  2: ['raised', 'line', 'round', 'corners', 'double']
};
const ZONES = {
  1: ['webcam', 'game', 'none'],
  2: ['webcam', 'game', 'bottom', 'center', 'none']
};
const LIGHT_MODES = ['cycle', 'chase', 'alt', 'twinkle', 'fade'];
const LIGHT_STYLES = ['brand', 'xmas'];
const PLATFORMS = ['TikTok Live Studio', 'OBS Studio'];

export function defaultVisual(version) {
  return normalizeVisual(version, {
    name: 'KIP',
    c1: '#ffd34f',
    c2: '#ff9b35',
    c3: '#fff0a1',
    bg: '#000000',
    title: '#fff0a1',
    frame: 'raised',
    zone: 'webcam',
    texts: ['MULȚUMESC PENTRU APRECIERI!', 'POATE NU DAI FOLLOW', 'LIVE PE TIKTOK', '', '', ''],
    particles: true,
    particleAmount: 70,
    particleSpeed: 1,
    glow: true,
    glowAmount: 75,
    animText: true,
    gradient: true,
    gradientSpeed: 1,
    textSpeed: 1,
    lights: version === 2,
    lightAmount: 85,
    lightSpeed: 1,
    lightMode: 'cycle',
    lightStyle: 'brand',
    socials: { tiktok: '', instagram: '', discord: '', kick: '', youtube: '' }
  });
}

export function defaultContact() {
  return normalizeContact({});
}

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

function num(value, fallback, min, max) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  const clamped = Math.min(max, Math.max(min, n));
  return Math.round(clamped * 100) / 100;
}

function oneOf(value, allowed, fallback) {
  return allowed.includes(value) ? value : fallback;
}

function handle(value) {
  return clip(String(value ?? '').replace(/^@+/, '').replace(/[^\p{L}\p{N}._-]/gu, ''), HANDLE_MAX);
}

export function normalizeVisual(version, input) {
  const v = version === 2 ? 2 : 1;
  const src = input && typeof input === 'object' ? input : {};
  const socialsIn = src.socials && typeof src.socials === 'object' ? src.socials : {};
  const textsIn = Array.isArray(src.texts) ? src.texts : [];
  const texts = Array.from({ length: 6 }, (_, i) => clip(textsIn[i], TEXT_MAX));
  const visual = {
    name: clip(src.name, NAME_MAX),
    c1: color(src.c1, '#ffd34f'),
    c2: color(src.c2, '#ff9b35'),
    c3: color(src.c3, '#fff0a1'),
    bg: color(src.bg, '#000000'),
    title: color(src.title, '#fff0a1'),
    frame: oneOf(src.frame, FRAMES[v], 'raised'),
    zone: oneOf(src.zone, ZONES[v], 'webcam'),
    texts,
    particles: flag(src.particles, true),
    particleAmount: num(src.particleAmount, 70, 0, 100),
    particleSpeed: num(src.particleSpeed, 1, 0.5, 2),
    glow: flag(src.glow, true),
    glowAmount: num(src.glowAmount, 75, 0, 100),
    animText: flag(src.animText, true),
    gradient: flag(src.gradient, true),
    gradientSpeed: num(src.gradientSpeed, 1, 0.5, 2),
    textSpeed: num(src.textSpeed, 1, 0.5, 2)
  };
  if (v === 2) {
    visual.lights = flag(src.lights, true);
    visual.lightAmount = num(src.lightAmount, 85, 0, 100);
    visual.lightSpeed = num(src.lightSpeed, 1, 0.5, 2);
    visual.lightMode = oneOf(src.lightMode, LIGHT_MODES, 'cycle');
    visual.lightStyle = oneOf(src.lightStyle, LIGHT_STYLES, 'brand');
    visual.socials = {
      tiktok: handle(socialsIn.tiktok),
      instagram: handle(socialsIn.instagram),
      discord: handle(socialsIn.discord),
      kick: handle(socialsIn.kick),
      youtube: handle(socialsIn.youtube)
    };
  }
  return visual;
}

export function normalizeContact(input) {
  const src = input && typeof input === 'object' ? input : {};
  return {
    customerName: clip(src.customerName, 40),
    phone: clip(src.phone, 24),
    discord: clip(src.discord, 32),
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
  const v = version === 2 ? 2 : 1;
  const order = {
    v,
    visual: normalizeVisual(v, visual),
    contact: normalizeContact(contact)
  };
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

const FRAME_LABEL = {
  raised: 'Ridicat în centru',
  line: 'Linie dreaptă',
  round: 'Rotunjit',
  corners: 'Colțuri',
  double: 'Dublu chenar'
};
const ZONE_LABEL = {
  webcam: 'Sus, webcam',
  game: 'Sus, gameplay',
  bottom: 'Jos, webcam',
  center: 'Centru',
  none: 'Fără zonă decupată'
};
const MODE_LABEL = {
  cycle: 'Ciclu automat',
  chase: 'Urmărire',
  alt: 'Alternant',
  twinkle: 'Sclipire',
  fade: 'Estompare'
};

function yesNo(value) {
  return value ? 'Da' : 'Nu';
}

export function summaryRows(version, visual, contact) {
  const v = version === 2 ? 2 : 1;
  const clean = normalizeVisual(v, visual);
  const who = normalizeContact(contact);
  const texts = clean.texts.map((t) => t.trim()).filter(Boolean);
  const rows = [
    ['Versiune', v === 2 ? 'V2 · Cadru live' : 'V1 · Clasic'],
    ['Nume', who.customerName || '—'],
    ['Telefon', who.phone || '—'],
    ['Discord', who.discord || '—'],
    ['Platformă', who.platform],
    ['Text principal', clean.name || 'KIP'],
    ['Culoare principală', clean.c1],
    ['Culoare secundară', clean.c2],
    ['Culoare accent', clean.c3],
    ['Fundal', clean.bg],
    ['Culoare nume', clean.title],
    ['Chenar', FRAME_LABEL[clean.frame] || clean.frame],
    ['Zonă', ZONE_LABEL[clean.zone] || clean.zone],
    ['Texte în bară', texts.join(' | ') || '—'],
    ['Particule', `${yesNo(clean.particles)} · ${Math.round(clean.particleAmount)} · viteză ${clean.particleSpeed}`],
    ['Glow', `${yesNo(clean.glow)} · ${Math.round(clean.glowAmount)}`],
    ['Gradient pe nume', `${yesNo(clean.gradient)} · viteză ${clean.gradientSpeed}`],
    ['Animație texte', `${yesNo(clean.animText)} · viteză ${clean.textSpeed}`]
  ];
  if (v === 2) {
    const socials = Object.entries(clean.socials).filter(([, value]) => value).map(([key, value]) => `${key} @${value}`);
    rows.push(
      ['Lumini pe cadru', `${yesNo(clean.lights)} · ${Math.round(clean.lightAmount)} · viteză ${clean.lightSpeed}`],
      ['Mod lumini', MODE_LABEL[clean.lightMode] || clean.lightMode],
      ['Stil lumini', clean.lightStyle === 'xmas' ? 'Sărbătoare' : 'Culorile alese'],
      ['Rețele pe overlay', socials.join(', ') || '—']
    );
  }
  rows.push(['Alte cerințe', who.notes || '—'], ['Preț', PRICE_LABEL], ['Modificare ulterioară', EXTRA_LABEL]);
  return rows;
}
