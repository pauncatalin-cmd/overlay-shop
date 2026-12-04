import { normalizeVisual } from '../studio/schema.js';
const normalizeLive = (raw) => normalizeVisual(2, raw);

const scene = document.getElementById('scene');
const promo = document.querySelector('.promo');
const labelEl = document.getElementById('promo-label');
const handleEl = document.getElementById('promo-handle');
const iconEl = document.getElementById('platform-icon');
const assetBase = document.documentElement.dataset.assetBase || 'assets/';
const pub = document.documentElement.dataset.publicPreview === '1';

function fit() {
  const scale = Math.min(innerWidth / 1080, innerHeight / 1920);
  scene.style.transform = `translate(${(innerWidth - 1080 * scale) / 2}px,${(innerHeight - 1920 * scale) / 2}px) scale(${scale})`;
}
fit();
addEventListener('resize', fit);

function srcFor(icon) {
  return `${assetBase}${icon === 'yst' ? 'yst.png' : `${icon}.svg`}`;
}

function defaultItems() {
  return [
    { thanks: true, label: 'LIVE PE TOATE PLATFORMELE', handle: 'LINK ÎN BIO' },
    { icon: 'tiktok', account: true, label: '', handle: '@kipzone.ro' },
    { icon: 'discord', account: true, label: '', handle: 'KIP Gaming' },
    { thanks: true, label: 'HAI ÎN COMUNITATE!', handle: 'POATE NU DAI FOLLOW 😄' },
    { thanks: true, label: 'ENERGIA LIVE-ULUI EȘTI TU', handle: 'MULȚUMESC PENTRU APRECIERI!' },
    { icon: 'yst', sponsor: true, label: 'YST · MODURI DE GRAFICĂ GTA', handle: 'Cod KIP · 10% reducere' },
    { icon: 'tikstage', sponsor: true, label: 'TIKSTAGE · INSTRUMENTE PENTRU LIVE', handle: 'Cod KIP20 · 20% reducere' }
  ];
}

function atHandle(value) {
  const text = String(value || '').trim();
  if (!text) return '';
  return text.startsWith('@') ? text : `@${text}`;
}

function itemsFrom(settings) {
  const thanks = settings.texts
    .filter((item) => item.label || item.handle)
    .map((item) => ({ thanks: true, label: item.label, handle: item.handle }));
  const accounts = [];
  if (settings.tiktok) accounts.push({ icon: 'tiktok', account: true, label: '', handle: atHandle(settings.tiktok) });
  if (settings.discord) accounts.push({ icon: 'discord', account: true, label: '', handle: settings.discord });
  if (settings.kick) accounts.push({ icon: 'kick', account: true, label: '', handle: atHandle(settings.kick) });
  if (settings.youtube) accounts.push({ icon: 'youtube', account: true, label: '', handle: atHandle(settings.youtube) });
  const community = [...thanks.slice(0, 1), ...accounts, ...thanks.slice(1)];
  const sponsors = settings.sponsors ? [
    { icon: 'yst', sponsor: true, label: 'YST · MODURI DE GRAFICĂ GTA', handle: 'Cod KIP · 10% reducere' },
    { icon: 'tikstage', sponsor: true, label: 'TIKSTAGE · INSTRUMENTE PENTRU LIVE', handle: 'Cod KIP20 · 20% reducere' }
  ] : [];
  const items = [...community, ...sponsors];
  return items.length ? items : defaultItems().slice(0, 1);
}

function sameItems(left, right) {
  if (left.length !== right.length) return false;
  return left.every((item, index) => JSON.stringify(item) === JSON.stringify(right[index]));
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
  let style = document.getElementById('kip-color');
  if (!style) {
    style = document.createElement('style');
    style.id = 'kip-color';
    document.head.append(style);
  }
  const stock = settings.c1 === '#ffd34f' && settings.c2 === '#00d9f5' && settings.c3 === '#ff7a26' && settings.bg === '#080a0b';
  if (stock) {
    style.textContent = '';
    return;
  }
  const gold = settings.c1;
  const cyan = settings.c2;
  const orange = settings.c3;
  const bg = settings.bg;
  style.textContent = `.lower{background:radial-gradient(ellipse at 100% 50%,${orange}1c,transparent 65%),radial-gradient(ellipse at 0% 30%,${cyan}09,transparent 65%),${bg}}.band{background:${bg}f5;border-top-color:${gold};border-bottom-color:${gold}66}.brand span,.live,.site,.promo.is-thanks strong,.promo.is-sponsor strong{color:${gold}}.dot{background:${gold};box-shadow:0 0 12px ${gold}77}.rule{background:${gold}4d}.capture-line{background:linear-gradient(90deg,${cyan},${gold} 25%,${gold} 80%,${orange})}.site{border-left-color:${gold};background:${bg}dd}.corner{background:${gold}55}.side{background:linear-gradient(${gold}22,transparent)}`;
}

let items = defaultItems();
let index = 0;
let timer = 0;
const seen = new Set();

function preload(icon) {
  if (!icon || seen.has(icon)) return;
  seen.add(icon);
  const image = new Image();
  image.src = srcFor(icon);
}

function renderPromo() {
  const item = items[index];
  promo.classList.toggle('is-account', !!item.account);
  promo.classList.toggle('is-thanks', !!item.thanks);
  promo.classList.toggle('is-sponsor', !!item.sponsor);
  if (item.icon) {
    preload(item.icon);
    iconEl.src = srcFor(item.icon);
  }
  labelEl.textContent = item.label;
  handleEl.textContent = item.handle;
  promo.classList.remove('leaving');
  promo.classList.add('entering');
}

function startRotation() {
  clearInterval(timer);
  const community = items.map((item, itemIndex) => item.sponsor ? -1 : itemIndex).filter((itemIndex) => itemIndex >= 0);
  const tikstage = items.findIndex((item) => item.icon === 'tikstage');
  const yst = items.findIndex((item) => item.icon === 'yst');
  const started = performance.now();
  let last = index;
  renderPromo();
  if (community.length < 2 && tikstage < 0 && yst < 0) return;
  timer = setInterval(() => {
    const elapsed = performance.now() - started;
    const phase = elapsed % 120000;
    const fallback = community.length ? community[Math.floor(elapsed / 4500) % community.length] : 0;
    const next = phase < 10000 && tikstage >= 0 ? tikstage : phase >= 60000 && phase < 70000 && yst >= 0 ? yst : fallback;
    if (next === last) return;
    last = next;
    promo.classList.remove('entering');
    promo.classList.add('leaving');
    setTimeout(() => {
      index = last;
      renderPromo();
    }, 300);
  }, 100);
}

function boot(raw) {
  const settings = normalizeLive(raw || {});
  applyChrome(settings);
  const built = itemsFrom(settings);
  const exact = sameItems(built, defaultItems());
  items = exact ? defaultItems() : built;
  for (const name of ['tiktok', 'discord', 'yst', 'tikstage', 'kick', 'youtube']) preload(name);
  index = 0;
  startRotation();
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
    if (!data || data.type !== 'kip-preview') return;
    boot(data.visual);
  });
  parent.postMessage({ type: 'kip-preview-ready', version: 2 }, location.origin);
}
