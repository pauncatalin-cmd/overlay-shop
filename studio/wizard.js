import {
  EXTRA_LABEL,
  PRESETS,
  PRICE_LABEL,
  WHATSAPP_NUMBER,
  contactErrors,
  defaultContact,
  defaultVisual,
  encodeOrder,
  normalizeContact,
  normalizeVisual,
  summaryRows
} from './schema.js';

const STEPS = ['Stil', 'Culori', 'Texte', 'Zonă', 'Efecte', 'Contact și comandă'];
const FRAMES = {
  1: [
    ['raised', 'Ridicat în centru', 'Numele stă în vârful chenarului'],
    ['line', 'Linie dreaptă', 'O linie între webcam și panou'],
    ['round', 'Rotunjit', 'Colțuri moi în jurul zonei'],
    ['corners', 'Colțuri', 'Doar marcajele de colț']
  ],
  2: [
    ['raised', 'Ridicat în centru', 'Plăcuța cu numele, ca pe live'],
    ['line', 'Linie dreaptă', 'Separator simplu'],
    ['round', 'Rotunjit', 'Chenar cu colțuri moi'],
    ['corners', 'Colțuri', 'Cadru de tip HUD'],
    ['double', 'Dublu chenar', 'Două linii, una în alta']
  ]
};
const ZONES = {
  1: [
    ['webcam', 'Sus, webcam', 'Partea de jos rămâne panou'],
    ['game', 'Sus, gameplay', 'Zonă transparentă mai înaltă'],
    ['none', 'Fără zonă decupată', 'Doar grafica, peste tot']
  ],
  2: [
    ['webcam', 'Sus, webcam', 'Fața sus, textele dedesubt'],
    ['game', 'Sus, gameplay', 'Fereastră înaltă pentru joc'],
    ['bottom', 'Jos, webcam', 'Grafica sus, camera jos'],
    ['center', 'Centru', 'Fereastră la mijloc'],
    ['none', 'Fără zonă decupată', 'Cadru pe margine, totul transparent']
  ]
};
const LIGHT_MODES = [
  ['cycle', 'Ciclu automat'],
  ['chase', 'Urmărire'],
  ['alt', 'Alternant'],
  ['twinkle', 'Sclipire'],
  ['fade', 'Estompare']
];
const TEXT_HINTS = [
  'MULȚUMESC PENTRU APRECIERI!',
  'POATE NU DAI FOLLOW',
  'CODUL KIP PE SHOP',
  'LINK ÎN BIO',
  'LIVE PE TIKTOK',
  'BINE AI VENIT'
];

function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

function getPath(root, path) {
  return path.split('.').reduce((cur, key) => (cur == null ? cur : cur[key]), root);
}

function setPath(root, path, value) {
  const bits = path.split('.');
  let cur = root;
  for (let i = 0; i < bits.length - 1; i += 1) {
    const key = bits[i];
    if (cur[key] == null) cur[key] = /^\d+$/.test(bits[i + 1]) ? [] : {};
    cur = cur[key];
  }
  cur[bits.at(-1)] = value;
}

export function boot() {
  const version = document.body.dataset.studio === '2' ? 2 : 1;
  const storageKey = `kip-studio-v${version}`;
  const previewSrc = document.body.dataset.preview;
  const otherHref = document.body.dataset.other;
  const page = document.querySelector('.page');
  const compare = document.getElementById('compare');
  const studio = document.getElementById('studio');
  const trust = document.getElementById('trust');
  const state = {
    visual: defaultVisual(version),
    contact: defaultContact(),
    step: 0,
    live: true
  };
  let showErrors = false;

  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || 'null');
    if (saved && typeof saved === 'object') {
      state.visual = normalizeVisual(version, saved.visual);
      state.contact = normalizeContact(saved.contact);
      const step = Number(saved.step);
      state.step = Number.isFinite(step) ? Math.min(STEPS.length - 1, Math.max(0, step)) : 0;
      state.live = saved.live !== false;
    }
  } catch { /* păstrăm valorile implicite */ }

  compare.innerHTML = compareHtml(version, otherHref);
  trust.innerHTML = trustHtml();
  studio.innerHTML = shellHtml();

  const kicker = studio.querySelector('[data-kicker]');
  const progress = studio.querySelector('[data-progress]');
  const stepBody = studio.querySelector('[data-step]');
  const nav = studio.querySelector('[data-nav]');
  const frame = studio.querySelector('#previewFrame');
  const stageShell = studio.querySelector('#stageShell');
  const liveToggle = studio.querySelector('[data-action="live"]');
  const notice = studio.querySelector('[data-notice]');
  const previewCol = studio.querySelector('#previewCol');
  const fab = studio.querySelector('#previewFab');
  const backdrop = studio.querySelector('#sheetBackdrop');
  const mobileQuery = window.matchMedia('(max-width: 760px)');

  function persist() {
    try {
      localStorage.setItem(storageKey, JSON.stringify({
        visual: state.visual,
        contact: state.contact,
        step: state.step,
        live: state.live
      }));
    } catch { /* modul privat */ }
  }

  function pushPreview() {
    const win = frame.contentWindow;
    if (!win) return;
    win.postMessage({
      type: 'kip-preview',
      version,
      visual: normalizeVisual(version, state.visual)
    }, location.origin);
  }

  function orderPack() {
    const visual = normalizeVisual(version, state.visual);
    const contact = normalizeContact(state.contact);
    const code = encodeOrder(version, visual, contact);
    const rows = summaryRows(version, visual, contact);
    const text = [
      'Salut! Doresc un overlay prin KIP Overlay Studio.',
      '',
      ...rows.map(([label, value]) => `${label}: ${value}`),
      '',
      'Cod comandă:',
      code,
      '',
      'Aștept linkul de Browser Source după confirmarea plății.'
    ].join('\n');
    return { visual, contact, code, rows, text };
  }

  function syncControls() {
    studio.querySelectorAll('[data-bind]').forEach((node) => {
      const value = getPath(state, node.dataset.bind);
      if (node.type === 'checkbox') node.checked = Boolean(value);
      else if (value != null && node !== document.activeElement) node.value = value;
    });
    studio.querySelectorAll('[data-choice]').forEach((node) => {
      const on = getPath(state, node.dataset.choice) === node.dataset.value;
      node.classList.toggle('is-on', on);
      node.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    const presetId = PRESETS.find((item) => item.c1 === state.visual.c1 && item.c2 === state.visual.c2 && item.c3 === state.visual.c3)?.id;
    page.querySelectorAll('[data-preset]').forEach((node) => node.classList.toggle('is-on', node.dataset.preset === presetId));
    studio.querySelectorAll('[data-out]').forEach((node) => {
      const raw = Number(getPath(state, node.dataset.out));
      node.textContent = node.dataset.kind === 'speed' ? `${raw.toFixed(1)}×` : String(Math.round(raw));
    });
    studio.querySelectorAll('[data-needs]').forEach((node) => {
      const on = Boolean(getPath(state, node.dataset.needs));
      node.disabled = !on;
      node.closest('.field')?.classList.toggle('is-dim', !on);
    });
    const summary = studio.querySelector('[data-summary]');
    if (summary) {
      const pack = orderPack();
      summary.innerHTML = `<dl class="summary">${pack.rows.map(([label, value]) => `<div><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl><span class="order-code">${esc(pack.code)}</span>`;
    }
    const errors = contactErrors(state.contact);
    for (const key of ['customerName', 'phone']) {
      const node = studio.querySelector(`[data-error="${key}"]`);
      const input = studio.querySelector(`[data-bind="contact.${key}"]`);
      const message = showErrors ? errors[key] || '' : '';
      if (node) {
        node.hidden = !message;
        node.textContent = message;
      }
      if (input) input.setAttribute('aria-invalid', message ? 'true' : 'false');
    }
    if (showErrors && !errors.customerName && !errors.phone && notice.textContent.startsWith('Completează')) {
      notice.textContent = '';
    }
    stageShell.classList.toggle('is-live', state.live);
    liveToggle.setAttribute('aria-pressed', state.live ? 'true' : 'false');
    liveToggle.classList.toggle('primary', state.live);
    liveToggle.classList.toggle('ghost', !state.live);
  }

  function commit() {
    state.visual = normalizeVisual(version, state.visual);
    state.contact = normalizeContact(state.contact);
    persist();
    syncControls();
    pushPreview();
  }

  function renderStep() {
    kicker.textContent = `Pasul ${state.step + 1} din ${STEPS.length} · ${STEPS[state.step]}`;
    progress.innerHTML = STEPS.map((label, index) => {
      const cls = index === state.step ? 'is-on' : index < state.step ? 'is-done' : '';
      return `<button type="button" data-go="${index}" class="${cls}" aria-label="${esc(label)}"></button>`;
    }).join('');
    stepBody.innerHTML = stepHtml(version, state.step);
    const back = state.step > 0 ? `<button type="button" class="btn ghost" data-go="${state.step - 1}">Înapoi</button>` : '';
    const next = state.step < STEPS.length - 1 ? `<button type="button" class="btn primary" data-go="${state.step + 1}">Continuă</button>` : '';
    nav.innerHTML = `${back}${next}`;
    syncControls();
  }

  function go(index) {
    state.step = index;
    persist();
    renderStep();
    kicker.focus();
  }

  function applyPreset(id) {
    const preset = PRESETS.find((item) => item.id === id);
    if (!preset) return;
    state.visual.c1 = preset.c1;
    state.visual.c2 = preset.c2;
    state.visual.c3 = preset.c3;
    state.visual.bg = preset.bg;
    state.visual.title = preset.title;
    if (version === 2) state.visual.lightStyle = preset.lightStyle;
    commit();
  }

  function setSheet(open) {
    previewCol.classList.toggle('is-open', open);
    fab.textContent = open ? 'Închide preview' : 'Vezi preview';
    fab.setAttribute('aria-expanded', open ? 'true' : 'false');
    const mobile = mobileQuery.matches;
    backdrop.hidden = !(mobile && open);
    previewCol.inert = mobile && !open;
    fab.hidden = !mobile;
  }

  page.addEventListener('input', (event) => {
    const bind = event.target.dataset?.bind;
    if (!bind) return;
    const value = event.target.type === 'checkbox' ? event.target.checked : event.target.value;
    setPath(state, bind, value);
    commit();
  });
  page.addEventListener('change', (event) => {
    const bind = event.target.dataset?.bind;
    if (!bind) return;
    const value = event.target.type === 'checkbox' ? event.target.checked : event.target.value;
    setPath(state, bind, value);
    commit();
  });
  page.addEventListener('click', async (event) => {
    const preset = event.target.closest('[data-preset]');
    if (preset) {
      applyPreset(preset.dataset.preset);
      if (mobileQuery.matches && !preset.closest('.wizard-panel')) setSheet(true);
      return;
    }
    const choice = event.target.closest('[data-choice]');
    if (choice) {
      setPath(state, choice.dataset.choice, choice.dataset.value);
      commit();
      return;
    }
    const jump = event.target.closest('[data-go]');
    if (jump) {
      go(Number(jump.dataset.go));
      return;
    }
    const action = event.target.closest('[data-action]')?.dataset.action;
    if (action === 'live') {
      state.live = !state.live;
      commit();
      return;
    }
    if (action === 'reset') {
      state.visual = defaultVisual(version);
      state.contact = defaultContact();
      state.step = 0;
      state.live = true;
      showErrors = false;
      try { localStorage.removeItem(storageKey); } catch { /* ignoră */ }
      notice.textContent = 'Configurația a fost resetată.';
      renderStep();
      pushPreview();
      return;
    }
    if (action === 'scroll') {
      studio.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    if (action === 'order' || action === 'copy') {
      showErrors = true;
      const errors = contactErrors(state.contact);
      if (Object.keys(errors).length) {
        if (state.step !== 5) go(5);
        else syncControls();
        notice.textContent = 'Completează numele și telefonul ca să trimiți comanda.';
        return;
      }
      const pack = orderPack();
      if (action === 'copy') {
        try {
          await navigator.clipboard.writeText(pack.text);
          notice.textContent = 'Mesajul comenzii a fost copiat.';
        } catch {
          notice.textContent = 'Codul este în rezumat. Copiază-l de acolo dacă browserul blochează clipboard-ul.';
        }
        return;
      }
      window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(pack.text)}`, '_blank', 'noopener');
      notice.textContent = 'Mesajul s-a deschis în WhatsApp.';
    }
  });

  frame.addEventListener('load', pushPreview);
  window.addEventListener('message', (event) => {
    if (event.origin !== location.origin) return;
    if (event.data?.type === 'kip-preview-ready' && event.data.version === version) pushPreview();
  });
  fab.addEventListener('click', () => setSheet(!previewCol.classList.contains('is-open')));
  backdrop.addEventListener('click', () => setSheet(false));
  window.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') setSheet(false);
  });
  mobileQuery.addEventListener('change', () => setSheet(false));
  if ('IntersectionObserver' in window) {
    const watcher = new IntersectionObserver(([entry]) => {
      if (!mobileQuery.matches || previewCol.classList.contains('is-open')) return;
      fab.hidden = !entry.isIntersecting;
    }, { threshold: 0.15 });
    watcher.observe(studio.querySelector('.wizard-panel'));
  }

  frame.src = previewSrc;
  renderStep();
  setSheet(false);
}

boot();

function choiceButtons(path, items) {
  return `<div class="choices">${items.map(([value, label, hint]) => `<button type="button" class="choice" data-choice="${path}" data-value="${esc(value)}" aria-pressed="false">${esc(label)}${hint ? `<small>${esc(hint)}</small>` : ''}</button>`).join('')}</div>`;
}

function presetButtons() {
  return `<div class="presets">${PRESETS.map((preset) => `<button type="button" class="preset" data-preset="${preset.id}"><i class="swatch-dot" style="--a:${preset.c1};--b:${preset.c2}"></i>${esc(preset.label)}</button>`).join('')}</div>`;
}

function colorField(id, label, path) {
  return `<div class="field"><label for="${id}">${label}</label><input id="${id}" type="color" data-bind="${path}"></div>`;
}

function slider(label, path, min, max, step, kind, needs) {
  const extra = needs ? ` data-needs="${needs}"` : '';
  return `<div class="field"><div class="slider-row"><label>${label}</label><output data-out="${path}" data-kind="${kind}"></output></div><input type="range" min="${min}" max="${max}" step="${step}" data-bind="${path}"${extra}></div>`;
}

function stepHtml(version, step) {
  if (step === 0) {
    return `<h2>Alege stilul.</h2><p class="panel-note">Un preset umple culorile dintr-o dată. Forma chenarului o poți schimba separat.</p><div class="section-title">Teme</div>${presetButtons()}<div class="section-title">Forma chenarului</div>${choiceButtons('visual.frame', FRAMES[version])}`;
  }
  if (step === 1) {
    const extra = version === 2
      ? colorField('c3', 'Culoarea accent', 'visual.c3') + colorField('bg', 'Culoarea plăcuței', 'visual.bg')
      : colorField('title', 'Culoarea numelui', 'visual.title') + colorField('bg', 'Culoarea panoului de jos', 'visual.bg');
    return `<h2>Culorile.</h2><p class="panel-note">Poți porni de la o temă sau poți alege fiecare culoare.</p>${presetButtons()}<div class="section-title">Selectoare</div><div class="grid2">${colorField('c1', 'Culoarea principală', 'visual.c1')}${colorField('c2', 'Culoarea secundară', 'visual.c2')}${extra}</div>`;
  }
  if (step === 2) {
    const fields = TEXT_HINTS.map((hint, index) => `<div class="field"><label for="text-${index}">Text ${index + 1}</label><input id="text-${index}" data-bind="visual.texts.${index}" maxlength="48" placeholder="${esc(hint)}"></div>`).join('');
    const socials = version === 2 ? `<div class="section-title">Rețele afișate pe overlay</div><p class="panel-note">Lasă gol ce nu vrei pe cadru. Se arată doar câmpurile completate.</p><div class="grid2">
      <div class="field"><label for="tt">TikTok</label><input id="tt" data-bind="visual.socials.tiktok" maxlength="24" placeholder="kip.ro"></div>
      <div class="field"><label for="ig">Instagram</label><input id="ig" data-bind="visual.socials.instagram" maxlength="24" placeholder="username"></div>
      <div class="field"><label for="dc">Discord</label><input id="dc" data-bind="visual.socials.discord" maxlength="24" placeholder="username"></div>
      <div class="field"><label for="kk">Kick</label><input id="kk" data-bind="visual.socials.kick" maxlength="24" placeholder="kipzone"></div>
      <div class="field"><label for="yt">YouTube</label><input id="yt" data-bind="visual.socials.youtube" maxlength="24" placeholder="kipanu"></div>
    </div>` : '';
    return `<h2>Textele.</h2><p class="panel-note">Completează doar rândurile de care ai nevoie. Se rotesc în bară.</p><div class="field"><label for="main-name">Textul principal din chenar</label><input id="main-name" data-bind="visual.name" maxlength="18" placeholder="KIP"></div><div class="grid2">${fields}</div>${socials}`;
  }
  if (step === 3) {
    return `<h2>Zona transparentă.</h2><p class="panel-note">Acolo se vede webcam-ul sau gameplay-ul. Restul rămâne grafică peste transmisiune.</p>${choiceButtons('visual.zone', ZONES[version])}`;
  }
  if (step === 4) {
    const lights = version === 2 ? `<div class="section-title">Lumini pe cadru</div><div class="checks"><label class="check"><input type="checkbox" data-bind="visual.lights"><span>Lumini animate pe margine</span></label></div>${slider('Intensitate lumini', 'visual.lightAmount', 0, 100, 1, 'amount', 'visual.lights')}${slider('Viteză lumini', 'visual.lightSpeed', 0.5, 2, 0.1, 'speed', 'visual.lights')}<div class="section-title">Modul luminilor</div>${choiceButtons('visual.lightMode', LIGHT_MODES)}<div class="section-title">Culoarea luminilor</div>${choiceButtons('visual.lightStyle', [['brand', 'Culorile alese', 'Becurile urmează tema'], ['xmas', 'Sărbătoare', 'Roșu, verde, auriu, albastru, alb']])}` : '';
    return `<h2>Efectele.</h2><p class="panel-note">Le vezi imediat în preview. Intensitatea și viteza se pot regla.</p><div class="checks"><label class="check"><input type="checkbox" data-bind="visual.particles"><span>Particule animate</span></label><label class="check"><input type="checkbox" data-bind="visual.glow"><span>Glow neon</span></label><label class="check"><input type="checkbox" data-bind="visual.gradient"><span>Gradient animat pe nume</span></label><label class="check"><input type="checkbox" data-bind="visual.animText"><span>Animație pe bara de texte</span></label></div>${slider('Intensitate particule', 'visual.particleAmount', 0, 100, 1, 'amount', 'visual.particles')}${slider('Viteză particule', 'visual.particleSpeed', 0.5, 2, 0.1, 'speed', 'visual.particles')}${slider('Intensitate glow', 'visual.glowAmount', 0, 100, 1, 'amount', 'visual.glow')}${slider('Viteză gradient', 'visual.gradientSpeed', 0.5, 2, 0.1, 'speed', 'visual.gradient')}${slider('Viteză texte', 'visual.textSpeed', 0.5, 2, 0.1, 'speed', 'visual.animText')}${lights}`;
  }
  return `<h2>Contact și comandă.</h2><p class="panel-note">Numele și telefonul sunt obligatorii. Codul comenzii pleacă în mesajul de WhatsApp, împreună cu rezumatul. Prețul este ${PRICE_LABEL}. O modificare după livrare costă ${EXTRA_LABEL}.</p><div class="grid2"><div class="field"><label for="customer">Numele tău</label><input id="customer" data-bind="contact.customerName" maxlength="40" autocomplete="name" required><p class="field-error" data-error="customerName" hidden></p></div><div class="field"><label for="phone">Telefon</label><input id="phone" data-bind="contact.phone" maxlength="24" autocomplete="tel" inputmode="tel" required><p class="field-error" data-error="phone" hidden></p></div></div><div class="grid2"><div class="field"><label for="discord-contact">Discord, opțional</label><input id="discord-contact" data-bind="contact.discord" maxlength="32" placeholder="@username"></div><div class="field"><label for="platform">Platforma</label><select id="platform" data-bind="contact.platform"><option>TikTok Live Studio</option><option>OBS Studio</option></select></div></div><div class="field"><label for="notes">Alte cerințe</label><textarea id="notes" data-bind="contact.notes" maxlength="400" placeholder="Logo, poziție sau o idee aparte."></textarea></div><div class="section-title">Rezumat</div><div data-summary></div><div class="actions"><button type="button" class="btn primary" data-action="order">Trimite cererea pe WhatsApp</button><button type="button" class="btn ghost" data-action="copy">Copiază mesajul</button><button type="button" class="btn ghost" data-action="reset">Resetează</button></div><p class="panel-note">Previzualizarea are watermark și nu este linkul de emisie. Linkul de Browser Source, fără watermark, îl primești după plată.</p>`;
}

function shellHtml() {
  return `<div class="studio-layout"><section class="panel wizard-panel"><p class="step-kicker" data-kicker tabindex="-1"></p><div class="progress" data-progress></div><div data-step></div><div class="wizard-nav" data-nav></div></section><aside class="panel preview-col" id="previewCol"><div class="preview-heading"><p class="eyebrow">Preview live</p><span class="preview-status">KIP PREVIEW</span></div><h2>Așa se așază pe transmisiune.</h2><div class="tool-row"><button type="button" class="btn ghost" data-action="live" aria-pressed="true">Vezi pe live</button></div><div class="phone-shell"><div class="preview stage-shell is-live" id="stageShell"><div class="stage-bg"></div><div class="live-ui" aria-hidden="true"><div class="live-top"><span class="live-badge">LIVE</span><span class="live-viewers">1,2 mii</span></div><div class="live-side"><b>♥</b><b>💬</b><b>↗</b><b>🎁</b></div><div class="live-user">@streamul_tau</div><div class="live-chat"><p><b>Ana</b> salut din chat</p><p><b>Mihai</b> tare chenarul</p><p><b>Liviu</b> dă follow</p></div></div><iframe id="previewFrame" title="Previzualizare overlay cu watermark" scrolling="no"></iframe></div></div><p class="preview-label">Watermark-ul „KIP PREVIEW” stă pe previzualizare. Linkul curat pentru OBS și TikTok Live Studio se emite după plată.</p><div class="price-box"><div class="price-row"><span>Preț overlay</span><strong>${PRICE_LABEL}</strong></div><div class="price-info">Același preț pentru V1 și V2. Linkul de Browser Source vine după confirmarea plății.</div><div class="price-extra"><span>Modificare solicitată ulterior</span><strong>${EXTRA_LABEL}</strong></div></div><p class="notice" data-notice></p></aside></div><button type="button" class="btn primary preview-fab" id="previewFab" aria-expanded="false" aria-controls="previewCol">Vezi preview</button><div class="sheet-backdrop" id="sheetBackdrop" hidden></div>`;
}

function compareHtml(version, otherHref) {
  const v1Here = version === 1;
  return `<div class="compare"><article class="compare-card${v1Here ? ' is-current' : ''}"><p class="eyebrow">V1 · Clasic</p><h3>Chenar neon și panou</h3><ul><li>Nume în chenar și bară cu până la 6 texte</li><li>Panou colorat sub webcam sau gameplay</li><li>Particule, glow și gradient pe nume</li><li>Format 1080 × 1920</li></ul><div class="price">${PRICE_LABEL}</div>${v1Here ? '<button type="button" class="btn primary" data-action="scroll">Configurează V1</button>' : `<a class="btn ghost" href="${esc(otherHref)}">Configurează V1</a>`}</article><article class="compare-card${v1Here ? '' : ' is-current'}"><p class="eyebrow">V2 · Cadru live</p><h3>Overlay-ul de pe live</h3><ul><li>Chenar, nume și lumini pe margine, ca pe live-ul KIP</li><li>Texte rotative și rețele pe cadru</li><li>Intensitate și viteză, plus instalația de sărbătoare</li><li>Zonă transparentă sus, jos sau la centru</li></ul><div class="price">${PRICE_LABEL}</div>${v1Here ? `<a class="btn primary" href="${esc(otherHref)}">Configurează V2</a>` : '<button type="button" class="btn primary" data-action="scroll">Configurează V2</button>'}</article></div>`;
}

function trustHtml() {
  return `<div class="trust"><section><h2>Exemple de stil</h2><p class="panel-note">Apasă un exemplu ca să încarci tema în configurator. Preview-ul rămâne cu watermark.</p><div class="gallery"><button type="button" data-preset="kip"><div class="mini-frame" style="--a:#ffd34f;--b:#ff9b35">KIP</div><strong>KipZone</strong><em>Negru și auriu</em></button><button type="button" data-preset="cyan"><div class="mini-frame" style="--a:#67efff;--b:#d86dff">KIP</div><strong>Cyan și mov</strong><em>Neon clasic</em></button><button type="button" data-preset="xmas"><div class="mini-frame" style="--a:#ff2c2c;--b:#22d14e">KIP</div><strong>Crăciun</strong><em>Lumini de sărbătoare</em></button></div></section><section><h2>Cum primești overlay-ul</h2><div class="steps-row"><article class="step-card"><strong>1. Configurezi</strong><span>Parcurgi pașii și vezi rezultatul pe un fundal de live.</span></article><article class="step-card"><strong>2. Trimiți codul</strong><span>WhatsApp primește rezumatul și codul comenzii.</span></article><article class="step-card"><strong>3. Confirmi plata</strong><span>${PRICE_LABEL} pentru overlay. Modificarea ulterioară este ${EXTRA_LABEL}.</span></article><article class="step-card"><strong>4. Primești linkul</strong><span>După plată adaugi linkul ca Browser Source, 1080 × 1920, fundal transparent.</span></article></div></section><section class="faq"><h2>Întrebări</h2><details class="delivery-info"><summary>Cum adaug linkul în OBS Studio?</summary><div class="delivery-content"><p>După plată primești un link.</p><p>În OBS apasă + la Sources și alege <strong>Browser</strong>.</p><p>Lipește linkul. Width <strong>1080</strong>, Height <strong>1920</strong>. Lasă Custom CSS gol.</p><p>Dacă vrei animația continuă, debifează „Shutdown source when not visible”.</p><p>După o actualizare: click dreapta pe sursă, apoi Refresh.</p></div></details><details class="delivery-info"><summary>Cum adaug linkul în TikTok Live Studio?</summary><div class="delivery-content"><p>În surse apasă Add source și alege <strong>Link</strong>.</p><p>Lipește linkul primit și setează dimensiunea la <strong>1080 × 1920</strong>.</p><p>Pagina are fundal transparent, deci se așază peste cameră sau gameplay.</p><p>Dacă nu apare imediat, reîncarcă sursa.</p></div></details><details class="delivery-info"><summary>Pot pune preview-ul direct în OBS?</summary><div class="delivery-content"><p>Preview-ul din site are watermark <strong>KIP PREVIEW</strong> și nu este linkul de emisie.</p><p>Linkul curat, la 1080 × 1920, se generează după ce plata este confirmată.</p></div></details><details class="delivery-info"><summary>Cât costă o modificare?</summary><div class="delivery-content"><p>Overlay-ul costă <strong>${PRICE_LABEL}</strong>.</p><p>Fiecare modificare cerută după livrare costă <strong>${EXTRA_LABEL}</strong>.</p></div></details></section></div>`;
}
