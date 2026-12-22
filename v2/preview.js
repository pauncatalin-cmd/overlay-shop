import { fontById, normalizeVisual } from '../studio/schema.js?v=20261207-mark';

const canvas = document.getElementById('preview');
const ctx = canvas.getContext('2d');
const emblem = document.getElementById('wm-emblem');
const assetBase = document.documentElement.dataset.assetBase || 'assets/';
const ACCOUNTS = ['tiktok', 'instagram', 'discord', 'kick', 'youtube'];
const BAND_H = 88;
const LINE_WITH_CAM = 585 + BAND_H + 618;

const icons = new Map();
const logoImage = { src: '', image: null };
let current = normalizeVisual(2, {});
let items = [];
let index = 0;
let introAt = 0;
let drag = null;
let exporting = false;
let logoBox = { left: 0, top: 0, width: 180, height: 180 };

function fit() {
  const scale = Math.min(innerWidth / 1080, innerHeight / 1920) || 1;
  canvas.style.transform = `translate(-50%,-50%) scale(${scale})`;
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
  const list = [...thanks.slice(0, 1), ...accounts, ...thanks.slice(1)];
  return list.length ? list : thanks;
}

function loadIcon(name) {
  if (icons.has(name)) return icons.get(name);
  const image = new Image();
  image.src = srcFor(name);
  icons.set(name, image);
  image.onload = () => paint();
  return image;
}

function loadLogo(src) {
  if (!src) {
    logoImage.src = '';
    logoImage.image = null;
    return;
  }
  if (logoImage.src === src && logoImage.image) return;
  const image = new Image();
  logoImage.src = src;
  logoImage.image = image;
  image.onload = () => paint();
  image.src = src;
}

const FONT_FACE = {
  barlow: { family: "'Barlow Condensed', Impact, sans-serif", weight: 900, style: 'italic' },
  oswald: { family: "'Oswald', Impact, sans-serif", weight: 600, style: 'normal' },
  rajdhani: { family: "'Rajdhani', sans-serif", weight: 700, style: 'normal' },
  russo: { family: "'Russo One', sans-serif", weight: 400, style: 'normal' },
  orbitron: { family: "'Orbitron', sans-serif", weight: 700, style: 'normal' },
  teko: { family: "'Teko', sans-serif", weight: 600, style: 'normal' }
};

function faceOf(settings) {
  return FONT_FACE[settings.font] || FONT_FACE.barlow;
}

function familyOf(settings) {
  return faceOf(settings).family;
}

function displayFont(settings, size) {
  const face = faceOf(settings);
  return `${face.style} ${face.weight} ${size}px ${face.family}`;
}

function fitSize(text, settings, start, min, maxWidth) {
  let size = start;
  ctx.font = displayFont(settings, size);
  while (size > min && ctx.measureText(text).width > maxWidth) {
    size -= 1;
    ctx.font = displayFont(settings, size);
  }
  return size;
}

function clipText(text, maxWidth) {
  const value = String(text || '');
  if (ctx.measureText(value).width <= maxWidth) return value;
  let cut = value;
  while (cut.length > 1 && ctx.measureText(`${cut}…`).width > maxWidth) cut = cut.slice(0, -1);
  return `${cut}…`;
}

async function ensureDisplayFont(settings) {
  const face = faceOf(settings);
  try {
    await document.fonts.load(`${face.style} ${face.weight} 42px ${face.family}`);
  } catch { /* fallback măsurabil */ }
}

function chatBox(settings) {
  const off = settings.webcam === false;
  const top = off ? LINE_WITH_CAM + BAND_H + 24 : LINE_WITH_CAM + 24;
  return { left: 36, top, right: 1044, bottom: 1868 };
}

function layoutLogo(settings) {
  const box = chatBox(settings);
  const width = settings.logo.size || 180;
  const image = logoImage.image;
  const height = image && image.width ? width * (image.height / image.width) : width;
  const cx = box.left + settings.logo.x * (box.right - box.left);
  const cy = box.top + settings.logo.y * (box.bottom - box.top);
  const left = Math.min(box.right - width, Math.max(box.left, cx - width / 2));
  const top = Math.min(box.bottom - height, Math.max(box.top, cy - height / 2));
  logoBox = { left, top, width, height };
  return logoBox;
}

function drawWatermark(bandTop) {
  const cy = Math.round((bandTop + 1868) / 2);
  ctx.save();
  ctx.globalAlpha = 0.5;
  if (emblem.complete && emblem.naturalWidth) {
    const width = 300;
    const height = width * (emblem.naturalHeight / emblem.naturalWidth);
    ctx.drawImage(emblem, 540 - width / 2, cy - 60 - height / 2, width, height);
  }
  ctx.globalAlpha = 0.72;
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = "800 28px 'Barlow Condensed', Impact, sans-serif";
  ctx.fillText('WATERMARK', 540, cy + 110);
  ctx.restore();

  ctx.save();
  ctx.translate(540, cy);
  ctx.rotate(-28 * Math.PI / 180);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(246,243,233,0.22)';
  ctx.font = "900 italic 128px 'Barlow Condensed', Impact, sans-serif";
  ctx.fillText('PREVIEW', 0, 0);
  ctx.restore();
}

function paint() {
  const settings = current;
  const webcam = settings.webcam !== false;
  const bandTop = webcam ? 585 : 1291;
  const line = bandTop + BAND_H;
  const now = performance.now();

  ctx.clearRect(0, 0, 1080, 1920);
  ctx.fillStyle = settings.bg;
  ctx.fillRect(0, bandTop, 1080, 1920 - bandTop);

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, bandTop, 1080, 1920 - bandTop);
  ctx.clip();
  ctx.strokeStyle = 'rgba(255,255,255,0.016)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= 1080; x += 80) {
    ctx.beginPath();
    ctx.moveTo(x, bandTop);
    ctx.lineTo(x, 1920);
    ctx.stroke();
  }
  for (let y = bandTop; y <= 1920; y += 80) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(1080, y);
    ctx.stroke();
  }
  ctx.restore();

  const intro = settings.intro && introAt && now - introAt < 700 ? Math.min(1, (now - introAt) / 700) : 1;
  ctx.save();
  ctx.globalAlpha = intro;
  ctx.fillStyle = settings.bg;
  ctx.fillRect(0, bandTop, 1080, BAND_H);
  ctx.fillStyle = settings.c1;
  ctx.fillRect(0, bandTop, 1080, 2);
  ctx.fillStyle = `${settings.c1}66`;
  ctx.fillRect(0, bandTop + BAND_H - 1, 1080, 1);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  const liveLeft = 980;
  const brandMax = 300;
  const brand = `${settings.brand}${settings.suffix || ''}`;
  const brandSize = fitSize(brand, settings, 42, 16, brandMax);
  ctx.font = displayFont(settings, brandSize);
  const brandW = Math.min(brandMax, ctx.measureText(brand).width);
  ctx.save();
  ctx.beginPath();
  ctx.rect(28, bandTop, brandMax, BAND_H);
  ctx.clip();
  ctx.fillStyle = '#f6f3e9';
  ctx.fillText(settings.brand, 28, bandTop + 48);
  const nameW = ctx.measureText(settings.brand).width;
  ctx.fillStyle = settings.c1;
  ctx.fillText(settings.suffix || '', 28 + nameW, bandTop + 48);
  ctx.restore();
  ctx.fillStyle = '#a6a8a6';
  ctx.font = `700 7px Barlow, Arial, sans-serif`;
  ctx.fillText(settings.tagline, 28, bandTop + 64);

  const ruleX = 28 + brandW + 18;
  ctx.fillStyle = `${settings.c1}4d`;
  ctx.fillRect(ruleX, bandTop + 24, 1, 40);

  const item = items[index] || { thanks: true, handle: '' };
  let textX = ruleX + 18;
  if (item.icon) {
    const icon = loadIcon(item.icon);
    if (icon.complete && icon.naturalWidth) ctx.drawImage(icon, textX, bandTop + 24, 40, 40);
    textX += 56;
  }
  const promoMax = Math.max(48, liveLeft - textX - 12);
  const promoSize = fitSize(String(item.handle || ''), settings, item.account ? 34 : 30, 14, promoMax);
  ctx.fillStyle = item.thanks ? settings.c1 : '#f6f3e9';
  ctx.font = displayFont(settings, promoSize);
  const label = String(item.handle || '');
  ctx.save();
  ctx.beginPath();
  ctx.rect(textX, bandTop, promoMax, BAND_H);
  ctx.clip();
  if (item.scroll && settings.motion) {
    const cycle = ((now / 14000) % 1) * ctx.measureText(label).width / 2;
    ctx.fillText(label, textX - cycle, bandTop + 54);
  } else {
    ctx.fillText(clipText(label, promoMax), textX, bandTop + 54);
  }
  ctx.restore();

  ctx.fillStyle = settings.c1;
  ctx.font = `800 10px Barlow, Arial, sans-serif`;
  ctx.textAlign = 'right';
  const pulse = settings.pulse && settings.motion ? 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(now / 480)) : 1;
  ctx.globalAlpha = intro * pulse;
  ctx.beginPath();
  ctx.arc(1008, bandTop + 44, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = intro;
  ctx.fillText('LIVE', 1048, bandTop + 48);
  ctx.textAlign = 'left';
  ctx.restore();

  const grad = ctx.createLinearGradient(0, 0, 1080, 0);
  grad.addColorStop(0, settings.c2);
  grad.addColorStop(0.25, settings.c1);
  grad.addColorStop(0.8, settings.c1);
  grad.addColorStop(1, settings.c3);
  ctx.fillStyle = grad;
  ctx.fillRect(0, line, 1080, 3);

  if (webcam) {
    ctx.fillStyle = settings.c1;
    ctx.font = displayFont(settings, 19);
    ctx.textAlign = 'right';
    ctx.fillText(`${settings.site} ↗`, 1048, line + 36);
    ctx.textAlign = 'left';
    ctx.fillStyle = `${settings.c1}22`;
    ctx.fillRect(24, line + 25, 1, 1920 - (line + 25) - 26);
    ctx.fillRect(1055, line + 25, 1, 1920 - (line + 25) - 26);
    ctx.fillStyle = `${settings.c1}55`;
    ctx.fillRect(24, 1892, 45, 3);
    ctx.fillRect(1011, 1892, 45, 3);
  }

  if (settings.glint && webcam) {
    const t = settings.motion ? now / 1000 : 0;
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.strokeStyle = settings.c2;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(40 + Math.sin(t) * 20, line + 145);
    ctx.lineTo(160 + Math.sin(t) * 20, line + 55);
    ctx.stroke();
    ctx.strokeStyle = settings.c3;
    ctx.beginPath();
    ctx.moveTo(920 - Math.sin(t) * 20, line + 375);
    ctx.lineTo(1040 - Math.sin(t) * 20, line + 285);
    ctx.stroke();
    ctx.restore();
  }

  if (settings.logo?.dataUrl) {
    loadLogo(settings.logo.dataUrl);
    const box = drag ? logoBox : layoutLogo(settings);
    if (logoImage.image && logoImage.image.complete && logoImage.image.naturalWidth) {
      ctx.save();
      ctx.globalAlpha = settings.logo.opacity || 0.18;
      ctx.drawImage(logoImage.image, box.left, box.top, box.width, box.height);
      ctx.restore();
    }
    if (!exporting && (drag || canvas.dataset.logoOn === '1')) {
      ctx.save();
      ctx.strokeStyle = '#ffd34f';
      ctx.setLineDash([6, 4]);
      ctx.strokeRect(box.left - 5, box.top - 5, box.width + 10, box.height + 10);
      ctx.setLineDash([]);
      ctx.fillStyle = '#ffd34f';
      ctx.fillRect(box.left + box.width - 14, box.top + box.height - 14, 28, 28);
      ctx.restore();
    }
  }

  drawWatermark(bandTop);
}

function tick() {
  if (items.length > 1 && !items[0]?.scroll) {
    const next = Math.floor(performance.now() / 4500) % items.length;
    if (next !== index) index = next;
  }
  paint();
  requestAnimationFrame(tick);
}

function boot(raw, options = {}) {
  current = normalizeVisual(2, raw || {});
  items = itemsFrom(current);
  index = 0;
  for (const name of ACCOUNTS) loadIcon(name);
  loadLogo(current.logo?.dataUrl || '');
  if (current.intro && (options.replayIntro || !introAt)) introAt = performance.now();
  ensureDisplayFont(current).then(() => paint());
  document.fonts.ready.then(() => paint());
  paint();
}

function scenePoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (1080 / rect.width),
    y: (event.clientY - rect.top) * (1920 / rect.height)
  };
}

function hitLogo(point) {
  if (!current.logo?.dataUrl) return '';
  const box = logoBox;
  if (point.x >= box.left + box.width - 28 && point.x <= box.left + box.width + 18 && point.y >= box.top + box.height - 28 && point.y <= box.top + box.height + 18) {
    return 'resize';
  }
  if (point.x >= box.left && point.x <= box.left + box.width && point.y >= box.top && point.y <= box.top + box.height) {
    return 'move';
  }
  return '';
}

function rememberLogo() {
  const box = chatBox(current);
  const spanX = Math.max(1, box.right - box.left);
  const spanY = Math.max(1, box.bottom - box.top);
  current.logo = {
    ...current.logo,
    x: Math.min(1, Math.max(0, (logoBox.left + logoBox.width / 2 - box.left) / spanX)),
    y: Math.min(1, Math.max(0, (logoBox.top + logoBox.height / 2 - box.top) / spanY)),
    size: Math.round(logoBox.width)
  };
  parent.postMessage({
    type: 'kip-logo',
    logo: { x: current.logo.x, y: current.logo.y, size: current.logo.size }
  }, location.origin);
}

canvas.addEventListener('pointerdown', (event) => {
  const point = scenePoint(event);
  const hit = hitLogo(point);
  if (!hit) {
    canvas.dataset.logoOn = '0';
    canvas.style.cursor = 'default';
    return;
  }
  canvas.dataset.logoOn = '1';
  canvas.style.cursor = hit === 'resize' ? 'nwse-resize' : 'grab';
  try { canvas.setPointerCapture(event.pointerId); } catch { /* pointer sintetic */ }
  drag = {
    resize: hit === 'resize',
    dx: point.x - logoBox.left,
    dy: point.y - logoBox.top,
    start: point,
    width: logoBox.width
  };
});
canvas.addEventListener('pointermove', (event) => {
  if (!drag) return;
  const point = scenePoint(event);
  const box = chatBox(current);
  if (drag.resize) {
    logoBox.width = Math.max(64, Math.min(480, drag.width + (point.x - drag.start.x)));
    const image = logoImage.image;
    logoBox.height = image && image.width ? logoBox.width * (image.height / image.width) : logoBox.width;
    logoBox.left = Math.min(box.right - logoBox.width, Math.max(box.left, logoBox.left));
    logoBox.top = Math.min(box.bottom - logoBox.height, Math.max(box.top, logoBox.top));
    current.logo.size = Math.round(logoBox.width);
  } else {
    logoBox.left = Math.min(box.right - logoBox.width, Math.max(box.left, point.x - drag.dx));
    logoBox.top = Math.min(box.bottom - logoBox.height, Math.max(box.top, point.y - drag.dy));
  }
  rememberLogo();
});
function endDrag() {
  if (!drag) return;
  drag = null;
  canvas.style.cursor = 'default';
  rememberLogo();
}
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);

function exportPng() {
  exporting = true;
  try {
    paint();
    return canvas.toDataURL('image/png');
  } finally {
    exporting = false;
    paint();
  }
}

let initial = null;
try {
  initial = JSON.parse(document.getElementById('kip-data').textContent);
} catch { initial = null; }
boot(initial);
requestAnimationFrame(tick);

addEventListener('message', (event) => {
  if (event.origin !== location.origin) return;
  const data = event.data;
  if (!data) return;
  if (data.type === 'kip-preview') {
    boot(data.visual, { replayIntro: Boolean(data.replayIntro) });
    return;
  }
  if (data.type === 'kip-export') {
    try {
      parent.postMessage({ type: 'kip-png', dataUrl: exportPng() }, location.origin);
    } catch {
      parent.postMessage({ type: 'kip-png', error: true }, location.origin);
    }
  }
});
parent.postMessage({ type: 'kip-preview-ready', version: 2 }, location.origin);
