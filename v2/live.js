import { fontById, normalizeVisual } from '../studio/schema.js';

const normalizeLive = (raw) => normalizeVisual(2, raw);
const scene = document.getElementById('scene');
const promo = document.querySelector('.promo');
const labelEl = document.getElementById('promo-label');
const handleEl = document.getElementById('promo-handle');
const iconEl = document.getElementById('platform-icon');
const marquee = document.getElementById('marquee');
const marqueeText = document.getElementById('marquee-text');
const socialsEl = document.getElementById('socials');
const logoSlot = document.getElementById('logo-slot');
const logoImg = document.getElementById('chat-logo');
const backdropEl = document.getElementById('backdrop');
const guidesEl = document.getElementById('guides');
const screenEl = document.getElementById('screen');
const assetBase = document.documentElement.dataset.assetBase || 'assets/';
const pub = document.documentElement.dataset.publicPreview === '1';

const SOCIALS = [
  ['tiktok', 'TikTok'],
  ['instagram', 'Instagram'],
  ['discord', 'Discord'],
  ['kick', 'Kick'],
  ['youtube', 'YouTube']
];

const ZONES = {
  tiktok: {
    top: { x: 0, y: 0, w: 1080, h: 168, name: 'UI TikTok' },
    right: { x: 980, y: 168, w: 100, h: 1280, name: 'Butoane' },
    bottom: { x: 0, y: 1620, w: 1080, h: 300, name: 'Descriere' },
    chat: { x: 36, y: 1180, w: 640, h: 400 }
  },
  kick: {
    top: { x: 0, y: 0, w: 1080, h: 120, name: 'UI Kick' },
    right: { x: 760, y: 120, w: 320, h: 1500, name: 'Chat Kick' },
    bottom: { x: 0, y: 1760, w: 1080, h: 160, name: 'Bara de jos' },
    chat: { x: 776, y: 180, w: 280, h: 1320 }
  },
  youtube: {
    top: { x: 0, y: 0, w: 1080, h: 180, name: 'UI YouTube' },
    right: { x: 990, y: 180, w: 90, h: 1200, name: 'Butoane' },
    bottom: { x: 0, y: 1580, w: 1080, h: 340, name: 'Comentarii' },
    chat: { x: 36, y: 1220, w: 700, h: 320 }
  }
};

const SCENES = {
  start: ['STARTING SOON', 'ÎNCEPÂND ÎN CÂTEVA MINUTE'],
  pause: ['PAUZĂ', 'REVIN ÎN CÂTEVA MINUTE'],
  ending: ['ENDING', 'MULȚUMESC CĂ AI FOST AICI']
};

function fit() {
  const scale = Math.min(innerWidth / 1080, innerHeight / 1920);
  scene.style.transform = `translate(${(innerWidth - 1080 * scale) / 2}px,${(innerHeight - 1920 * scale) / 2}px) scale(${scale})`;
}
fit();
addEventListener('resize', fit);

function srcFor(icon) {
  return `${assetBase}${icon}.svg`;
}

function atHandle(value) {
  const text = String(value || '').trim();
  if (!text) return '';
  return text.startsWith('@') ? text : `@${text}`;
}

function lineOf(item) {
  if (typeof item === 'string') return item.trim();
  if (item && typeof item === 'object') return String(item.handle || item.label || '').trim();
  return '';
}

function textLines(settings) {
  const lines = (settings.texts || []).map(lineOf).filter(Boolean);
  return lines.length ? lines : ['LIVE'];
}

function applyChrome(settings) {
  const brand = document.querySelector('.brand');
  brand.firstChild.nodeValue = settings.brand;
  brand.querySelector('span').textContent = settings.suffix;
  brand.querySelector('small').textContent = settings.tagline;
  document.querySelector('.site').textContent = `${settings.site} ↗`;
  document.documentElement.classList.toggle('kip-no-glint', !settings.glint);
  document.documentElement.classList.toggle('kip-no-motion', !settings.motion);
  document.documentElement.classList.toggle('kip-no-pulse', !settings.pulse);
  document.documentElement.classList.toggle('kip-no-cam', !settings.webcam);
  document.documentElement.style.setProperty('--display', fontById(settings.font).family);
  document.documentElement.style.setProperty('--c1', settings.c1);
  document.documentElement.style.setProperty('--c2', settings.c2);
  document.documentElement.style.setProperty('--c3', settings.c3);
  document.documentElement.style.setProperty('--bg', settings.bg);
  document.documentElement.style.setProperty('--logo-opacity', String(settings.logo.opacity));
  document.documentElement.style.setProperty('--logo-size', `${settings.logo.size}px`);
  document.documentElement.style.setProperty('--screen-bg', `radial-gradient(ellipse at 18% 16%, ${settings.c2}47, transparent 42%), radial-gradient(ellipse at 84% 86%, ${settings.c3}4d, transparent 46%), ${settings.bg}`);
  let style = document.getElementById('kip-color');
  if (!style) {
    style = document.createElement('style');
    style.id = 'kip-color';
    document.head.append(style);
  }
  const gold = settings.c1;
  const cyan = settings.c2;
  const orange = settings.c3;
  const bg = settings.bg;
  style.textContent = `.lower{background:radial-gradient(ellipse at 100% 50%,${orange}1c,transparent 65%),radial-gradient(ellipse at 0% 30%,${cyan}09,transparent 65%),${bg}}.band{background:${bg}f5;border-top-color:${gold};border-bottom-color:${gold}66}.brand span,.live,.site,.promo.is-thanks strong,.promo.is-sponsor strong,.marquee span{color:${gold}}.dot{background:${gold};box-shadow:0 0 12px ${gold}77}.rule{background:${gold}4d}.capture-line{background:linear-gradient(90deg,${cyan},${gold} 25%,${gold} 80%,${orange})}.site{border-left-color:${gold};background:${bg}dd}.corner{background:${gold}55}.side{background:linear-gradient(${gold}22,transparent)}.glint.cyan{background-image:linear-gradient(90deg,transparent,${cyan}55,${cyan},#fff,${cyan},transparent);box-shadow:0 0 9px ${cyan}55}.glint.orange{background-image:linear-gradient(90deg,transparent,${orange}55,${orange},#fff,${orange},transparent);box-shadow:0 0 9px ${orange}55}.screen-title{color:${gold}}`;
}

function renderSocials(settings) {
  socialsEl.replaceChildren();
  for (const [key] of SOCIALS) {
    const handle = String(settings[key] || '').trim();
    if (!handle) continue;
    const row = document.createElement('span');
    const img = document.createElement('img');
    img.src = srcFor(key);
    img.alt = '';
    img.width = 22;
    img.height = 22;
    const text = document.createElement('b');
    text.textContent = key === 'discord' ? handle : atHandle(handle);
    row.append(img, text);
    socialsEl.append(row);
  }
  socialsEl.hidden = socialsEl.childElementCount === 0;
  document.documentElement.classList.toggle('kip-has-socials', socialsEl.childElementCount > 0);
}

function renderLogo(settings) {
  const data = settings.logo?.dataUrl || '';
  logoSlot.hidden = !data;
  logoSlot.classList.remove('pos-sus', 'pos-mijloc', 'pos-jos');
  logoSlot.classList.add(`pos-${settings.logo?.position || 'mijloc'}`);
  if (data) logoImg.src = data;
  else logoImg.removeAttribute('src');
}

function renderBackdrop(settings) {
  const kind = pub ? settings.backdrop : 'none';
  backdropEl.hidden = !kind || kind === 'none';
  backdropEl.dataset.kind = kind || 'none';
}

function renderGuides(settings, sceneId) {
  const show = pub && !sceneId;
  guidesEl.hidden = !show;
  if (!show) return;
  const zone = ZONES[settings.stream] || ZONES.tiktok;
  for (const key of ['top', 'right', 'bottom', 'chat']) {
    const node = guidesEl.querySelector(`[data-safe="${key}"]`);
    const box = zone[key];
    node.style.left = `${box.x}px`;
    node.style.top = `${box.y}px`;
    node.style.width = `${box.w}px`;
    node.style.height = `${box.h}px`;
    const label = node.querySelector('span');
    if (key !== 'chat') label.textContent = box.name;
  }
}

function renderScene(settings, sceneId) {
  const active = SCENES[sceneId] ? sceneId : '';
  screenEl.hidden = !active;
  scene.classList.toggle('is-scene', Boolean(active));
  if (!active) return;
  const [title, tag] = SCENES[active];
  document.getElementById('screen-kicker').textContent = settings.brand;
  document.getElementById('screen-title').textContent = title;
  document.getElementById('screen-brand').textContent = `${settings.brand}${settings.suffix}`;
  document.getElementById('screen-tag').textContent = settings.tagline || tag;
}

let lines = ['LIVE'];
let index = 0;
let timer = 0;
let mode = 'rotate';

function renderLine() {
  const item = lines[index] || '';
  promo.classList.add('is-thanks');
  promo.classList.remove('is-account', 'is-sponsor');
  labelEl.textContent = '';
  handleEl.textContent = item;
  promo.classList.remove('leaving');
  promo.classList.add('entering');
}

function startRotation() {
  clearInterval(timer);
  promo.hidden = mode === 'scroll';
  marquee.hidden = mode !== 'scroll';
  if (mode === 'scroll') {
    const text = lines.join('    ·    ');
    marqueeText.textContent = `${text}    ·    ${text}    ·    `;
    return;
  }
  index = 0;
  renderLine();
  if (mode !== 'rotate' || lines.length < 2) return;
  const started = performance.now();
  let last = 0;
  timer = setInterval(() => {
    const next = Math.floor((performance.now() - started) / 4500) % lines.length;
    if (next === last) return;
    last = next;
    promo.classList.remove('entering');
    promo.classList.add('leaving');
    setTimeout(() => {
      index = last;
      renderLine();
    }, 300);
  }, 100);
}

function sceneAsked(settings, requested) {
  const name = String(requested || new URLSearchParams(location.search).get('scene') || '');
  if (settings.scenes?.[name]) return name;
  return '';
}

let current = normalizeLive({});
let introPlayed = false;

function boot(raw, options = {}) {
  const settings = normalizeLive(raw || {});
  current = settings;
  applyChrome(settings);
  renderSocials(settings);
  renderLogo(settings);
  renderBackdrop(settings);
  const sceneId = sceneAsked(settings, options.scene);
  renderGuides(settings, sceneId);
  renderScene(settings, sceneId);
  lines = textLines(settings);
  mode = settings.textMode;
  for (const [name] of SOCIALS) {
    const image = new Image();
    image.src = srcFor(name);
  }
  startRotation();
  const playIntro = Boolean(settings.intro) && (options.replayIntro || !introPlayed);
  scene.classList.remove('is-intro');
  if (playIntro) {
    void scene.offsetWidth;
    scene.classList.add('is-intro');
    introPlayed = true;
  }
}

function loadImage(src) {
  return new Promise((resolve) => {
    if (!src) {
      resolve(null);
      return;
    }
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = src;
  });
}

async function exportPng() {
  await document.fonts.ready;
  const settings = current;
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1920;
  const ctx = canvas.getContext('2d');
  const webcam = settings.webcam !== false;
  const socialLine = SOCIALS.map(([key]) => String(settings[key] || '').trim()).filter(Boolean).join('   ');
  const bandTop = webcam ? 585 : 673;
  const bandH = socialLine ? 132 : 88;
  const captureH = webcam ? 618 : 520;
  const captureBottom = bandTop + bandH + captureH;
  const family = fontById(settings.font).family.split(',')[0].replace(/['"]/g, '').trim();
  const sceneId = scene.classList.contains('is-scene') ? (document.getElementById('screen-title').textContent || '') : '';

  if (pub && settings.backdrop && settings.backdrop !== 'none' && !sceneId) {
    const file = settings.backdrop === 'fc' ? 'pitch.svg' : settings.backdrop === 'fortnite' ? 'island.svg' : 'city.svg';
    const bg = await loadImage(`${assetBase}backdrops/${file}`);
    if (bg) ctx.drawImage(bg, 0, 0, 1080, 1920);
  }

  if (sceneId) {
    ctx.fillStyle = settings.bg;
    ctx.fillRect(0, 0, 1080, 1920);
    ctx.fillStyle = settings.c2;
    ctx.globalAlpha = 0.18;
    ctx.beginPath();
    ctx.ellipse(200, 280, 420, 260, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#d5d7d2';
    ctx.font = `700 22px Barlow, Arial, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(settings.brand, 540, 760);
    ctx.fillStyle = settings.c1;
    ctx.font = `900 italic 96px ${family}, Impact, sans-serif`;
    ctx.fillText(sceneId, 540, 980);
    ctx.fillStyle = '#f6f3e9';
    ctx.font = `800 36px ${family}, Impact, sans-serif`;
    ctx.fillText(`${settings.brand}${settings.suffix}`, 540, 1100);
    ctx.fillStyle = '#c8cdc6';
    ctx.font = '700 22px Barlow, Arial, sans-serif';
    ctx.fillText(settings.tagline || '', 540, 1160);
  } else {
    const panelBottom = webcam ? 1920 : captureBottom;
    ctx.fillStyle = settings.bg;
    ctx.fillRect(0, bandTop, 1080, panelBottom - bandTop);
    ctx.fillStyle = settings.bg;
    ctx.fillRect(0, bandTop, 1080, bandH);
    ctx.strokeStyle = settings.c1;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, bandTop + 1);
    ctx.lineTo(1080, bandTop + 1);
    ctx.stroke();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.font = `900 italic 42px ${family}, Impact, sans-serif`;
    ctx.fillStyle = '#f6f3e9';
    ctx.fillText(settings.brand, 28, bandTop + 46);
    const brandW = ctx.measureText(settings.brand).width;
    ctx.fillStyle = settings.c1;
    ctx.fillText(settings.suffix, 28 + brandW, bandTop + 46);
    const line = mode === 'scroll' ? lines.join(' · ') : (lines[index] || lines[0] || '');
    ctx.font = `800 italic 28px ${family}, Impact, sans-serif`;
    ctx.fillText(line.slice(0, 42), 250, bandTop + 50);
    if (socialLine) {
      ctx.font = '700 20px Barlow, Arial, sans-serif';
      ctx.fillStyle = '#f6f3e9';
      ctx.fillText(socialLine.slice(0, 90), 28, bandTop + 108);
    }
    if (settings.logo?.dataUrl) {
      const logo = await loadImage(settings.logo.dataUrl);
      if (logo) {
        const size = settings.logo.size || 220;
        const ratio = logo.width ? logo.height / logo.width : 1;
        const h = Math.min(size * ratio, captureH - 48);
        const w = h / (ratio || 1);
        let y = bandTop + bandH + 28;
        if (settings.logo.position === 'mijloc') y = bandTop + bandH + (captureH - h) / 2;
        if (settings.logo.position === 'jos') y = captureBottom - h - 28;
        ctx.globalAlpha = settings.logo.opacity || 0.18;
        ctx.drawImage(logo, (1080 - w) / 2, y, w, h);
        ctx.globalAlpha = 1;
      }
    }
    const grad = ctx.createLinearGradient(0, 0, 1080, 0);
    grad.addColorStop(0, settings.c2);
    grad.addColorStop(0.5, settings.c1);
    grad.addColorStop(1, settings.c3);
    ctx.fillStyle = grad;
    ctx.fillRect(0, captureBottom, 1080, 3);
    if (webcam) {
      ctx.fillStyle = settings.c1;
      ctx.font = `800 italic 19px ${family}, Impact, sans-serif`;
      ctx.textAlign = 'right';
      ctx.fillText(`${settings.site} ↗`, 1048, captureBottom + 36);
      ctx.textAlign = 'left';
    }
  }

  if (pub) {
    ctx.globalAlpha = 0.45;
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 28px Barlow, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('WATERMARK', 540, 990);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';
  }
  return canvas.toDataURL('image/png');
}

let initial = null;
try {
  initial = JSON.parse(document.getElementById('kip-data').textContent);
} catch { initial = null; }
boot(initial);

if (pub) {
  addEventListener('message', (event) => {
    if (event.origin !== location.origin) return;
    const data = event.data;
    if (!data) return;
    if (data.type === 'kip-preview') {
      boot(data.visual, { scene: data.scene || '', replayIntro: Boolean(data.replayIntro) });
      return;
    }
    if (data.type === 'kip-export') {
      exportPng().then((dataUrl) => {
        parent.postMessage({ type: 'kip-png', dataUrl }, location.origin);
      }).catch(() => {
        parent.postMessage({ type: 'kip-png', error: true }, location.origin);
      });
    }
  });
  parent.postMessage({ type: 'kip-preview-ready', version: 2 }, location.origin);
}
