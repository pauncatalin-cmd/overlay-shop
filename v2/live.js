import { fontById, normalizeVisual } from '../studio/schema.js?v=20261207-zoom';

const scene = document.getElementById('scene');
const promo = document.querySelector('.promo');
const labelEl = document.getElementById('promo-label');
const handleEl = document.getElementById('promo-handle');
const iconEl = document.getElementById('platform-icon');
const logoSlot = document.getElementById('logo-slot');
const logoImg = document.getElementById('chat-logo');
const assetBase = document.documentElement.dataset.assetBase || 'assets/';
const pub = document.documentElement.dataset.publicPreview === '1';

const ACCOUNTS = ['tiktok', 'instagram', 'discord', 'kick', 'youtube'];
const BAND_H = 88;
const LINE_WITH_CAM = 585 + BAND_H + 618;

let zoomMode = 'fit';
let manualScale = 1;
let panX = 0;
let panY = 0;

function fitScale() {
  return Math.min(innerWidth / 1080, innerHeight / 1920) || 1;
}

function viewScale() {
  return zoomMode === 'fit' ? fitScale() : manualScale;
}

function fit() {
  const scale = viewScale();
  const sw = 1080 * scale;
  const sh = 1920 * scale;
  const maxX = Math.max(0, (sw - innerWidth) / 2);
  const maxY = Math.max(0, (sh - innerHeight) / 2);
  if (zoomMode === 'fit') {
    panX = 0;
    panY = 0;
  } else {
    panX = Math.min(maxX, Math.max(-maxX, panX));
    panY = Math.min(maxY, Math.max(-maxY, panY));
  }
  const tx = (innerWidth - sw) / 2 + panX;
  const ty = (innerHeight - sh) / 2 + panY;
  scene.style.transform = `translate(${tx}px,${ty}px) scale(${scale})`;
  scene.dataset.viewScale = String(scale);
  const overflow = zoomMode !== 'fit' && (sw > innerWidth + 1 || sh > innerHeight + 1);
  scene.style.touchAction = overflow ? 'none' : '';
}
fit();
addEventListener('resize', fit);

function setZoom(zoom) {
  if (zoom === 'fit') {
    zoomMode = 'fit';
    panX = 0;
    panY = 0;
  } else if (zoom === 'in' || zoom === 'out') {
    const base = viewScale();
    const next = zoom === 'in' ? base * 1.25 : base / 1.25;
    manualScale = Math.min(4, Math.max(0.25, Math.round(next * 100) / 100));
    zoomMode = 'manual';
  } else if (Number.isFinite(Number(zoom)) && Number(zoom) > 0) {
    manualScale = Number(zoom);
    zoomMode = 'manual';
  }
  fit();
  if (pub) {
    parent.postMessage({
      type: 'kip-view-state',
      zoom: zoomMode === 'fit' ? 'fit' : manualScale
    }, location.origin);
  }
}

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

function itemsFrom(settings) {
  const thanks = textLines(settings).map((text) => ({ thanks: true, label: '', handle: text }));
  const accounts = [];
  for (const key of ACCOUNTS) {
    const handle = String(settings[key] || '').trim();
    if (!handle) continue;
    accounts.push({
      icon: key,
      account: true,
      label: '',
      handle: key === 'discord' ? handle : atHandle(handle)
    });
  }
  if (settings.textMode === 'fixed') return [thanks[0]];
  if (settings.textMode === 'scroll') {
    const socials = accounts.map((item) => item.handle).join('    ·    ');
    const body = [...thanks.map((item) => item.handle), socials].filter(Boolean).join('    ·    ');
    return [{ thanks: true, scroll: true, label: '', handle: `${body}    ·    ${body}    ·    ` }];
  }
  const items = [...thanks.slice(0, 1), ...accounts, ...thanks.slice(1)];
  return items.length ? items : thanks;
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
  document.documentElement.style.setProperty('--logo-opacity', String(settings.logo.opacity));
  let style = document.getElementById('kip-color');
  if (!style) {
    style = document.createElement('style');
    style.id = 'kip-color';
    document.head.append(style);
  }
  const stock = settings.c1 === '#ffd34f' && settings.c2 === '#00d9f5' && settings.c3 === '#ff7a26' && settings.bg === '#080a0b';
  if (stock) {
    style.textContent = '';
  } else {
    const gold = settings.c1;
    const cyan = settings.c2;
    const orange = settings.c3;
    const bg = settings.bg;
    style.textContent = `.lower{background:radial-gradient(ellipse at 100% 50%,${orange}1c,transparent 65%),radial-gradient(ellipse at 0% 30%,${cyan}09,transparent 65%),${bg}}.band{background:${bg}f5;border-top-color:${gold};border-bottom-color:${gold}66}.brand span,.live,.site,.promo.is-thanks strong{color:${gold}}.dot{background:${gold};box-shadow:0 0 12px ${gold}77}.rule{background:${gold}4d}.capture-line{background:linear-gradient(90deg,${cyan},${gold} 25%,${gold} 80%,${orange})}.site{border-left-color:${gold};background:${bg}dd}.corner{background:${gold}55}.side{background:linear-gradient(${gold}22,transparent)}.glint.cyan{background-image:linear-gradient(90deg,transparent,${cyan}55,${cyan},#fff,${cyan},transparent);box-shadow:0 0 9px ${cyan}55}.glint.orange{background-image:linear-gradient(90deg,transparent,${orange}55,${orange},#fff,${orange},transparent);box-shadow:0 0 9px ${orange}55}`;
  }
  fitBrand();
}

function textWidth(text, font) {
  const canvas = textWidth.canvas || (textWidth.canvas = document.createElement('canvas'));
  const ctx = canvas.getContext('2d');
  ctx.font = font;
  return ctx.measureText(text).width;
}

function fitBrand() {
  const brand = document.querySelector('.brand');
  const name = `${brand.firstChild?.nodeValue || ''}${brand.querySelector('span')?.textContent || ''}`;
  const family = getComputedStyle(brand).fontFamily;
  let size = 42;
  while (size > 16 && textWidth(name, `italic 900 ${size}px ${family}`) > 500) size -= 1;
  brand.style.fontSize = size === 42 ? '' : `${size}px`;
}

function fitPromo() {
  if (promo.classList.contains('is-scroll')) {
    handleEl.style.fontSize = '';
    return;
  }
  const family = getComputedStyle(handleEl).fontFamily;
  const base = promo.classList.contains('is-account') ? 34 : 30;
  const icon = getComputedStyle(iconEl).display === 'none' ? 0 : 56;
  const limit = Math.max(48, promo.clientWidth - icon - 8);
  let size = base;
  while (size > 14 && textWidth(handleEl.textContent, `italic 800 ${size}px ${family}`) > limit) size -= 1;
  handleEl.style.fontSize = size === base ? '' : `${size}px`;
}

let items = [];
let index = 0;
let timer = 0;
const seen = new Set();

function preload(icon) {
  if (!icon || seen.has(icon)) return;
  seen.add(icon);
  const image = new Image();
  image.src = srcFor(icon);
}

function renderLine() {
  const item = items[index] || { thanks: true, handle: '' };
  promo.classList.toggle('is-account', !!item.account);
  promo.classList.toggle('is-thanks', !!item.thanks);
  promo.classList.toggle('is-scroll', !!item.scroll);
  promo.classList.remove('is-sponsor');
  if (item.icon) {
    preload(item.icon);
    iconEl.src = srcFor(item.icon);
  }
  labelEl.textContent = item.label || '';
  handleEl.textContent = item.handle || '';
  promo.classList.remove('leaving');
  promo.classList.add('entering');
  fitPromo();
}

function startRotation() {
  clearInterval(timer);
  index = 0;
  renderLine();
  if (items.length < 2 || items[0]?.scroll) return;
  const started = performance.now();
  let last = 0;
  timer = setInterval(() => {
    const next = Math.floor((performance.now() - started) / 4500) % items.length;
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

function chatBox() {
  const off = document.documentElement.classList.contains('kip-no-cam');
  const top = off ? LINE_WITH_CAM + BAND_H + 24 : LINE_WITH_CAM + 24;
  return { left: 36, top, right: 1044, bottom: 1868 };
}

function placeLogo() {
  if (logoSlot.hidden) return;
  const box = chatBox();
  const width = logoSlot.offsetWidth || current.logo.size || 180;
  const height = logoImg.offsetHeight || width;
  const cx = box.left + current.logo.x * (box.right - box.left);
  const cy = box.top + current.logo.y * (box.bottom - box.top);
  const left = Math.min(box.right - width, Math.max(box.left, cx - width / 2));
  const top = Math.min(box.bottom - height, Math.max(box.top, cy - height / 2));
  logoSlot.style.left = `${left}px`;
  logoSlot.style.top = `${top}px`;
  logoSlot.style.width = `${current.logo.size}px`;
}

function renderLogo(settings) {
  const data = settings.logo?.dataUrl || '';
  logoSlot.hidden = !data;
  logoSlot.style.width = `${settings.logo.size}px`;
  if (data && logoImg.getAttribute('src') !== data) logoImg.src = data;
  if (!data) logoImg.removeAttribute('src');
  if (!pub) logoSlot.classList.remove('is-on');
  placeLogo();
}

function scenePoint(event) {
  const rect = scene.getBoundingClientRect();
  const scaleX = rect.width / 1080 || viewScale() || 1;
  const scaleY = rect.height / 1920 || viewScale() || 1;
  return {
    x: (event.clientX - rect.left) / scaleX,
    y: (event.clientY - rect.top) / scaleY
  };
}

function rememberLogo() {
  const box = chatBox();
  const width = logoSlot.offsetWidth || current.logo.size;
  const height = logoImg.offsetHeight || width;
  const left = parseFloat(logoSlot.style.left) || box.left;
  const top = parseFloat(logoSlot.style.top) || box.top;
  const spanX = Math.max(1, box.right - box.left);
  const spanY = Math.max(1, box.bottom - box.top);
  current.logo = {
    ...current.logo,
    x: Math.min(1, Math.max(0, (left + width / 2 - box.left) / spanX)),
    y: Math.min(1, Math.max(0, (top + height / 2 - box.top) / spanY)),
    size: Math.round(width)
  };
  if (pub) {
    parent.postMessage({
      type: 'kip-logo',
      logo: { x: current.logo.x, y: current.logo.y, size: current.logo.size }
    }, location.origin);
  }
}

let drag = null;
if (pub) {
  logoSlot.addEventListener('pointerdown', (event) => {
    if (logoSlot.hidden) return;
    event.stopPropagation();
    logoSlot.classList.add('is-on');
    try { logoSlot.setPointerCapture(event.pointerId); } catch { /* pointer sintetic */ }
    const point = scenePoint(event);
    const left = parseFloat(logoSlot.style.left) || 0;
    const top = parseFloat(logoSlot.style.top) || 0;
    drag = {
      resize: event.target.classList.contains('logo-handle'),
      dx: point.x - left,
      dy: point.y - top,
      start: point,
      width: logoSlot.offsetWidth
    };
  });
  logoSlot.addEventListener('pointermove', (event) => {
    if (!drag) return;
    const point = scenePoint(event);
    const box = chatBox();
    if (drag.resize) {
      const next = Math.max(64, Math.min(480, drag.width + (point.x - drag.start.x)));
      logoSlot.style.width = `${next}px`;
    } else {
      const width = logoSlot.offsetWidth;
      const height = logoImg.offsetHeight || width;
      const left = Math.min(box.right - width, Math.max(box.left, point.x - drag.dx));
      const top = Math.min(box.bottom - height, Math.max(box.top, point.y - drag.dy));
      logoSlot.style.left = `${left}px`;
      logoSlot.style.top = `${top}px`;
    }
  });
  const endDrag = () => {
    if (!drag) return;
    drag = null;
    rememberLogo();
  };
  logoSlot.addEventListener('pointerup', endDrag);
  logoSlot.addEventListener('pointercancel', endDrag);
  let panDrag = null;
  scene.addEventListener('pointerdown', (event) => {
    if (logoSlot.contains(event.target)) return;
    logoSlot.classList.remove('is-on');
    const scale = viewScale();
    const canPan = 1080 * scale > innerWidth + 1 || 1920 * scale > innerHeight + 1;
    if (!canPan) return;
    panDrag = { x: event.clientX, y: event.clientY, panX, panY };
    try { scene.setPointerCapture(event.pointerId); } catch { /* pointer sintetic */ }
  });
  scene.addEventListener('pointermove', (event) => {
    if (!panDrag) return;
    panX = panDrag.panX + (event.clientX - panDrag.x);
    panY = panDrag.panY + (event.clientY - panDrag.y);
    fit();
  });
  const endPan = () => { panDrag = null; };
  scene.addEventListener('pointerup', endPan);
  scene.addEventListener('pointercancel', endPan);
}

let current = normalizeVisual(2, {});
let introPlayed = false;

function boot(raw, options = {}) {
  const settings = normalizeVisual(2, raw || {});
  current = settings;
  applyChrome(settings);
  renderLogo(settings);
  items = itemsFrom(settings);
  for (const name of ACCOUNTS) preload(name);
  startRotation();
  document.fonts.ready.then(() => {
    fitBrand();
    fitPromo();
  });
  const playIntro = Boolean(settings.intro) && (options.replayIntro || !introPlayed);
  scene.classList.remove('is-intro');
  if (playIntro) {
    void scene.offsetWidth;
    scene.classList.add('is-intro');
    introPlayed = true;
  }
}

logoImg.addEventListener('load', placeLogo);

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
  await Promise.race([document.fonts.ready, new Promise((resolve) => setTimeout(resolve, 1200))]);
  const settings = current;
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1920;
  const ctx = canvas.getContext('2d');
  const webcam = settings.webcam !== false;
  const bandTop = webcam ? 585 : LINE_WITH_CAM;
  const line = webcam ? LINE_WITH_CAM : LINE_WITH_CAM + BAND_H;
  const family = fontById(settings.font).family.split(',')[0].replace(/['"]/g, '').trim();
  ctx.fillStyle = settings.bg;
  ctx.fillRect(0, bandTop, 1080, 1920 - bandTop);
  ctx.fillStyle = settings.bg;
  ctx.fillRect(0, bandTop, 1080, BAND_H);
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
  ctx.fillText(settings.brand, 28, bandTop + 48);
  const brandW = ctx.measureText(settings.brand).width;
  ctx.fillStyle = settings.c1;
  ctx.fillText(settings.suffix, 28 + brandW, bandTop + 48);
  const lineText = (items[index]?.handle || textLines(settings)[0] || '').replace(/\s+/g, ' ').trim();
  ctx.font = `800 italic 28px ${family}, Impact, sans-serif`;
  ctx.fillText(lineText.slice(0, 42), 280, bandTop + 50);
  const grad = ctx.createLinearGradient(0, 0, 1080, 0);
  grad.addColorStop(0, settings.c2);
  grad.addColorStop(0.5, settings.c1);
  grad.addColorStop(1, settings.c3);
  ctx.fillStyle = grad;
  ctx.fillRect(0, line, 1080, 3);
  if (webcam) {
    ctx.fillStyle = settings.c1;
    ctx.font = `800 italic 19px ${family}, Impact, sans-serif`;
    ctx.textAlign = 'right';
    ctx.fillText(`${settings.site} ↗`, 1048, line + 36);
    ctx.textAlign = 'left';
  }
  if (settings.logo?.dataUrl) {
    const image = await loadImage(settings.logo.dataUrl);
    if (image) {
      const boxTop = line + 24;
      const boxH = 1868 - boxTop;
      const boxW = 1008;
      const width = settings.logo.size || 180;
      const height = image.width ? width * (image.height / image.width) : width;
      const left = 36 + settings.logo.x * boxW - width / 2;
      const top = boxTop + settings.logo.y * boxH - height / 2;
      ctx.globalAlpha = settings.logo.opacity || 0.18;
      ctx.drawImage(image, left, top, width, height);
      ctx.globalAlpha = 1;
    }
  }
  if (pub && webcam) {
    ctx.globalAlpha = 0.45;
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 28px Barlow, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('WATERMARK', 540, 990);
    ctx.globalAlpha = 1;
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
      boot(data.visual, { replayIntro: Boolean(data.replayIntro) });
      return;
    }
    if (data.type === 'kip-view') {
      setZoom(data.zoom);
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
