import { normalizeVisual } from '../studio/schema.js';

const ICONS = {
  tiktok: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M16.6 5.82a4.57 4.57 0 0 1-2.88-2.03v10.03a4.9 4.9 0 1 1-4.22-4.85v2.73a2.2 2.2 0 1 0 1.5 2.08V2h2.75a4.57 4.57 0 0 0 2.85 2.95v.87z"/></svg>',
  instagram: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M7 3h10a4 4 0 0 1 4 4v10a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4zm5 4.6A4.4 4.4 0 1 0 16.4 12 4.4 4.4 0 0 0 12 7.6zm6.3-.9a1.1 1.1 0 1 0 1.1 1.1 1.1 1.1 0 0 0-1.1-1.1zM12 9.2A2.8 2.8 0 1 1 9.2 12 2.8 2.8 0 0 1 12 9.2z"/></svg>',
  discord: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#8ea1ff" d="M19 5.2A16 16 0 0 0 15.1 4l-.4.8a13 13 0 0 1 4 1.6 14 14 0 0 0-13.4 0A13 13 0 0 1 9.3 4.8L9 4a16 16 0 0 0-3.9 1.2C2.4 9.1 1.7 12.9 2 16.6A16 16 0 0 0 7 19l.8-1.1a10 10 0 0 1-1.5-.7l.4-.3c2.8 1.3 5.8 1.3 8.6 0l.4.3a10 10 0 0 1-1.5.7L15 19a16 16 0 0 0 5-2.4c.5-4.3-.6-8.1-1-11.4zM9.2 14.6c-.8 0-1.5-.8-1.5-1.7s.7-1.7 1.5-1.7 1.5.8 1.5 1.7-.7 1.7-1.5 1.7zm5.6 0c-.8 0-1.5-.8-1.5-1.7s.7-1.7 1.5-1.7 1.5.8 1.5 1.7-.7 1.7-1.5 1.7z"/></svg>',
  kick: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#53FC18" d="M3 3h6v6h3V6h3V3h6v6h-3v6h3v6h-6v-3h-3v3H9v-6H3V3z"/></svg>',
  youtube: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#ff4d4d" d="M23 12.2s0-3.2-.4-4.6a3 3 0 0 0-2.1-2.1C18.9 5 12 5 12 5s-6.9 0-8.5.5a3 3 0 0 0-2.1 2.1C1 9 1 12.2 1 12.2s0 3.2.4 4.6a3 3 0 0 0 2.1 2.1C5.1 19.4 12 19.4 12 19.4s6.9 0 8.5-.5a3 3 0 0 0 2.1-2.1c.4-1.4.4-4.6.4-4.6z"/><path fill="#fff" d="M9.8 15.5v-6.6L15.8 12z"/></svg>'
};

const ZONE_COPY = {
  webcam: 'ZONA WEBCAM',
  game: 'ZONA GAMEPLAY',
  bottom: 'ZONA WEBCAM',
  center: 'ZONA TRANSPARENTĂ'
};

function el(tag, className) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  return node;
}

function roundRect(x, y, w, h, r) {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  return `M ${x + radius} ${y} H ${x + w - radius} A ${radius} ${radius} 0 0 1 ${x + w} ${y + radius} V ${y + h - radius} A ${radius} ${radius} 0 0 1 ${x + w - radius} ${y + h} H ${x + radius} A ${radius} ${radius} 0 0 1 ${x} ${y + h - radius} V ${y + radius} A ${radius} ${radius} 0 0 1 ${x + radius} ${y} Z`;
}

function corners(x, y, w, h, len) {
  return [
    `M ${x} ${y + len} V ${y} H ${x + len}`,
    `M ${x + w - len} ${y} H ${x + w} V ${y + len}`,
    `M ${x + w} ${y + h - len} V ${y + h} H ${x + w - len}`,
    `M ${x + len} ${y + h} H ${x} V ${y + h - len}`
  ];
}

function raised(hole, edge) {
  const { x, y, w, h } = hole;
  const cx = x + w / 2;
  const notch = 168;
  const rise = 62;
  if (edge === 'top') {
    return `M ${x} ${y + h} H ${x + w} V ${y} H ${cx + notch} L ${cx + notch - 40} ${y - rise} H ${cx - notch + 40} L ${cx - notch} ${y} H ${x} Z`;
  }
  const yb = y + h;
  return `M ${x} ${y} H ${x + w} V ${yb} H ${cx + notch} L ${cx + notch - 40} ${yb + rise} H ${cx - notch + 40} L ${cx - notch} ${yb} H ${x} Z`;
}

function holeOf(zone) {
  if (zone === 'game') return { x: 42, y: 28, w: 996, h: 1140 };
  if (zone === 'bottom') return { x: 42, y: 720, w: 996, h: 1128 };
  if (zone === 'center') return { x: 42, y: 400, w: 996, h: 1060 };
  if (zone === 'none') return null;
  return { x: 42, y: 28, w: 996, h: 620 };
}

function geometry(settings) {
  const hole = holeOf(settings.zone);
  const edge = settings.zone === 'bottom' ? 'top' : 'bottom';
  let strokes = [];
  let plate = '';
  let name = { x: 540, y: 210 };
  let barY = 1500;
  if (!hole) {
    name = { x: 540, y: 230 };
    barY = 1500;
    if (settings.frame === 'corners') strokes = corners(72, 72, 936, 1776, 110);
    else if (settings.frame === 'line') strokes = ['M 96 250 H 984', 'M 96 1688 H 984'];
    else {
      const radius = settings.frame === 'round' || settings.frame === 'double' ? 46 : 10;
      strokes = [roundRect(72, 72, 936, 1776, radius)];
      if (settings.frame === 'double') strokes.push(roundRect(98, 98, 884, 1724, 34));
    }
    plate = `M ${name.x - 230} ${name.y + 40} L ${name.x - 196} ${name.y - 42} H ${name.x + 196} L ${name.x + 230} ${name.y + 40} Z`;
  } else {
    const yLine = edge === 'top' ? hole.y : hole.y + hole.h;
    name = { x: hole.x + hole.w / 2, y: edge === 'top' ? yLine - 6 : yLine + 8 };
    if (settings.frame === 'line') strokes = [`M ${hole.x} ${yLine} H ${hole.x + hole.w}`];
    else if (settings.frame === 'corners') strokes = corners(hole.x, hole.y, hole.w, hole.h, 92);
    else if (settings.frame === 'raised') strokes = [raised(hole, edge)];
    else {
      const radius = settings.frame === 'round' || settings.frame === 'double' ? 36 : 8;
      strokes = [roundRect(hole.x, hole.y, hole.w, hole.h, radius)];
      if (settings.frame === 'double') strokes.push(roundRect(hole.x + 22, hole.y + 22, hole.w - 44, hole.h - 44, 24));
    }
    plate = edge === 'top'
      ? `M ${name.x - 240} ${name.y + 18} L ${name.x - 200} ${name.y - 58} H ${name.x + 200} L ${name.x + 240} ${name.y + 18} Z`
      : `M ${name.x - 240} ${name.y - 16} L ${name.x - 200} ${name.y + 56} H ${name.x + 200} L ${name.x + 240} ${name.y - 16} Z`;
    if (settings.zone === 'bottom') barY = hole.y - 188;
    else barY = Math.min(1720, (edge === 'top' ? hole.y : hole.y + hole.h) + 128);
  }
  const socialY = Math.min(1840, barY + 96);
  const tag = hole ? { x: hole.x + hole.w / 2, y: hole.y + hole.h / 2 } : null;
  return { strokes, plate, name, barY, socialY, tag, hole };
}

function wireAndBulbs() {
  const x = 26;
  const y = 26;
  const w = 1028;
  const h = 1868;
  const segs = [
    [[x, y], [x + w, y]],
    [[x + w, y], [x + w, y + h]],
    [[x + w, y + h], [x, y + h]],
    [[x, y + h], [x, y]]
  ];
  const pts = [];
  const spacing = 56;
  for (const [a, b] of segs) {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const count = Math.max(1, Math.round(len / spacing));
    for (let i = 0; i < count; i += 1) {
      const t = i / count;
      pts.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  const bulbs = pts.map(([px, py], i) => {
    const rot = (i % 7) - 3;
    return `<g class="bulb" style="--i:${i}" transform="translate(${px.toFixed(1)} ${py.toFixed(1)}) rotate(${rot})"><circle class="halo" cy="10" r="16"/><rect class="cap" x="-3.2" y="0" width="6.4" height="4.2" rx="1"/><ellipse class="glass" cy="10" rx="4.8" ry="6"/><circle class="spec" cx="-1.5" cy="7.4" r="1.3"/></g>`;
  }).join('');
  let snow = 'M0 18';
  for (let sx = 0; sx <= 1080; sx += 18) {
    const sy = 10 + Math.sin(sx * 0.02) * 6 + Math.sin(sx * 0.05) * 3;
    snow += ` L${sx} ${sy.toFixed(1)}`;
  }
  snow += ' L1080 0 L0 0 Z';
  return `<path class="wire" d="M ${x} ${y} H ${x + w} V ${y + h} H ${x} Z"/><path class="snow" d="${snow}" fill="#f4f8fc" opacity=".9"/><g class="bulbs">${bulbs}</g>`;
}

function fit(scene) {
  const scale = Math.min(window.innerWidth / 1080, window.innerHeight / 1920);
  const left = (window.innerWidth - 1080 * scale) / 2;
  const top = (window.innerHeight - 1920 * scale) / 2;
  scene.style.transform = `translate(${left}px, ${top}px) scale(${scale})`;
}

export function mount(scene, raw, options = {}) {
  const publicPreview = document.documentElement.dataset.publicPreview === '1';
  const watermark = publicPreview || options.watermark !== false;
  const asset = options.asset || '../assets/kip-emblem.png';
  scene.replaceChildren();
  const particles = el('div', 'particles');
  const frame = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  frame.setAttribute('class', 'frame');
  frame.setAttribute('viewBox', '0 0 1080 1920');
  const lights = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  lights.setAttribute('class', 'lights');
  lights.setAttribute('viewBox', '0 0 1080 1920');
  lights.setAttribute('data-style', 'brand');
  lights.setAttribute('data-mode', 'chase');
  lights.innerHTML = wireAndBulbs();
  const nameplate = el('div', 'nameplate');
  const emblem = el('img', 'emblem');
  emblem.alt = '';
  emblem.src = asset;
  emblem.addEventListener('error', () => { emblem.remove(); });
  const name = el('div', 'name');
  nameplate.append(emblem, name);
  const bar = el('div', 'bar');
  const barText = el('span');
  bar.append(barText);
  const socials = el('div', 'socials');
  const zoneTag = el('div', 'zone-tag');
  scene.append(particles, frame, lights, nameplate, bar, socials, zoneTag);
  if (watermark) {
    const mark = el('div', 'watermark');
    mark.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < 18; i += 1) {
      const bit = el('b');
      bit.textContent = 'KIP PREVIEW';
      mark.append(bit);
    }
    const pill = el('div', 'preview-pill');
    pill.textContent = 'KIP PREVIEW';
    scene.append(mark, pill);
  }

  let settings = normalizeVisual(2, raw);
  let textIndex = 0;
  let textTimer = 0;
  let modeApplied = '';
  let cycleTimer = 0;
  let cycleIndex = 0;
  const modes = ['chase', 'alt', 'twinkle', 'fade'];
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function paintParticles() {
    const count = settings.particles ? Math.round((settings.particleAmount / 100) * 34) : 0;
    const colors = [settings.c1, settings.c2, settings.c3, '#ffffff'];
    while (particles.children.length < count) {
      const node = el('div', 'particle');
      const i = particles.children.length;
      node.style.left = `${(i * 97) % 1040 + 20}px`;
      node.style.width = node.style.height = `${3 + (i % 4)}px`;
      node.style.setProperty('--delay', `${-((i * 0.37) % 8)}s`);
      node.style.setProperty('--drift', `${((i % 9) - 4) * 18}px`);
      particles.append(node);
    }
    while (particles.children.length > count) particles.lastChild.remove();
    [...particles.children].forEach((node, i) => {
      const color = colors[i % colors.length];
      node.style.setProperty('--p', color);
    });
    const top = settings.zone === 'webcam' ? 560 : settings.zone === 'game' ? 980 : 0;
    particles.style.top = `${top}px`;
  }

  function paintFrame(geo) {
    const blur = settings.glow ? (2 + settings.glowAmount / 18).toFixed(1) : '0';
    const parts = [
      `<defs><linearGradient id="frameGrad" x1="0" y1="0" x2="1080" y2="0" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="${settings.c1}"/><stop offset="50%" stop-color="${settings.c2}"/><stop offset="100%" stop-color="${settings.c1}"/></linearGradient><filter id="softGlow" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="0" stdDeviation="${blur}" flood-color="${settings.c1}" flood-opacity="${settings.glow ? 0.95 : 0}"/></filter></defs>`
    ];
    if (geo.plate) parts.push(`<path class="plate" d="${geo.plate}" fill="${settings.bg}" fill-opacity="0.9"/>`);
    for (const d of geo.strokes) parts.push(`<path class="line" d="${d}" filter="url(#softGlow)"/>`);
    frame.innerHTML = parts.join('');
  }

  function paintSocials() {
    socials.replaceChildren();
    for (const key of ['tiktok', 'instagram', 'discord', 'kick', 'youtube']) {
      const value = settings.socials[key];
      if (!value) continue;
      const pill = el('span');
      pill.innerHTML = `${ICONS[key]}<b></b>`;
      pill.querySelector('b').textContent = `@${value}`;
      socials.append(pill);
    }
  }

  function showText(jump) {
    const lines = settings.texts.map((item) => item.trim()).filter(Boolean);
    const list = lines.length ? lines : ['LIVE'];
    const line = list[textIndex % list.length];
    barText.textContent = line;
    const size = line.length <= 18 ? 42 : line.length <= 28 ? 34 : 28;
    barText.style.fontSize = `${size}px`;
    if (jump && settings.animText && !reduce) {
      bar.classList.remove('is-in');
      void bar.offsetWidth;
      bar.classList.add('is-in');
    }
  }

  function armText() {
    window.clearInterval(textTimer);
    const lines = settings.texts.map((item) => item.trim()).filter(Boolean);
    showText(false);
    if (lines.length > 1 && settings.animText && !reduce) {
      textTimer = window.setInterval(() => {
        textIndex += 1;
        showText(true);
      }, 4200 / settings.textSpeed);
    }
  }

  function armLights() {
    lights.dataset.off = settings.lights ? '0' : '1';
    lights.dataset.style = settings.lightStyle;
    lights.style.setProperty('--lume', String(settings.lightAmount / 100));
    lights.style.setProperty('--lspeed', String(settings.lightSpeed));
    if (modeApplied === settings.lightMode) return;
    modeApplied = settings.lightMode;
    window.clearInterval(cycleTimer);
    if (settings.lightMode === 'cycle' && !reduce) {
      lights.dataset.mode = modes[cycleIndex % modes.length];
      cycleTimer = window.setInterval(() => {
        cycleIndex += 1;
        lights.dataset.mode = modes[cycleIndex % modes.length];
      }, 9000);
    } else {
      lights.dataset.mode = settings.lightMode === 'cycle' ? 'chase' : settings.lightMode;
    }
  }

  function update(next) {
    settings = normalizeVisual(2, next);
    scene.style.setProperty('--c1', settings.c1);
    scene.style.setProperty('--c2', settings.c2);
    scene.style.setProperty('--c3', settings.c3);
    scene.style.setProperty('--gspeed', String(settings.gradientSpeed));
    scene.style.setProperty('--pspeed', String(settings.particleSpeed));
    const geo = geometry(settings);
    paintFrame(geo);
    paintParticles();
    const label = settings.name || 'KIP';
    name.textContent = label;
    const len = label.length;
    name.style.fontSize = `${len <= 4 ? 86 : len <= 8 ? 64 : len <= 12 ? 50 : 38}px`;
    name.classList.toggle('is-flow', settings.gradient);
    name.classList.toggle('is-solid', !settings.gradient);
    name.style.filter = settings.glow ? `drop-shadow(0 0 ${4 + settings.glowAmount / 25}px ${settings.c1})` : 'none';
    nameplate.style.left = `${geo.name.x}px`;
    nameplate.style.top = `${geo.name.y}px`;
    bar.style.left = '540px';
    bar.style.top = `${geo.barY}px`;
    socials.style.left = '540px';
    socials.style.top = `${geo.socialY}px`;
    paintSocials();
    if (watermark && geo.tag && ZONE_COPY[settings.zone]) {
      zoneTag.hidden = false;
      zoneTag.textContent = ZONE_COPY[settings.zone];
      zoneTag.style.left = `${geo.tag.x}px`;
      zoneTag.style.top = `${geo.tag.y}px`;
    } else {
      zoneTag.hidden = true;
    }
    armLights();
    armText();
  }

  update(settings);
  const onResize = () => fit(scene);
  window.addEventListener('resize', onResize);
  fit(scene);

  return {
    update(next) { update(next); },
    destroy() {
      window.removeEventListener('resize', onResize);
      window.clearInterval(textTimer);
      window.clearInterval(cycleTimer);
    }
  };
}
