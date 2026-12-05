import {
  EXTRA_LABEL,
  PRICE_LABEL,
  V2_PRESETS,
  WHATSAPP_NUMBER,
  contactErrors,
  defaultContact,
  defaultVisual,
  normalizeContact,
  normalizeVisual,
  summaryRows,
  textCount,
  themeLabel
} from './schema.js';
import { API_ORIGIN } from './public-config.js';

const STEPS = ['Stil', 'Culori', 'Texte', 'Zonă', 'Efecte', 'Contact și comandă'];
const STORAGE_KEY = 'kip-studio-v2';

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
    if (cur[bits[i]] == null) cur[bits[i]] = /^\d+$/.test(bits[i + 1]) ? [] : {};
    cur = cur[bits[i]];
  }
  cur[bits.at(-1)] = value;
}

const state = { visual: defaultVisual(2), contact: defaultContact(), step: 0 };
let showErrors = false;

function load() {
  state.visual = defaultVisual(2);
  state.contact = defaultContact();
  state.step = 0;
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (saved && typeof saved === 'object') {
      state.visual = normalizeVisual(2, saved.visual);
      state.contact = normalizeContact(saved.contact);
      const step = Number(saved.step);
      if (Number.isFinite(step)) state.step = Math.min(STEPS.length - 1, Math.max(0, step));
    }
  } catch { /* valorile implicite rămân */ }
}
load();

const studio = document.getElementById('studio');
studio.innerHTML = `<div class="layout"><section class="panel"><p class="step-kicker" data-kicker tabindex="-1"></p><div class="progress" data-progress></div><div data-step></div><div class="wizard-nav" data-nav></div></section><aside class="panel preview-wrap" id="previewCol"><div class="preview-heading"><p class="eyebrow">Preview</p><span class="preview-status">WATERMARK</span></div><h2>Același renderer, la scară.</h2><p class="panel-note">Emblema și WATERMARK apar doar în preview. Linkul de după plată este curat.</p><div class="phone-shell"><div class="preview"><iframe id="previewFrame" title="Previzualizare overlay" scrolling="no"></iframe></div></div><div class="price-box"><div class="price-row"><span>Preț overlay</span><strong>${PRICE_LABEL}</strong></div><div class="price-info">Overlay-ul de pe live, 1080 × 1920.</div><div class="price-extra"><span>Modificare ulterioară</span><strong>${EXTRA_LABEL}</strong></div></div><p class="notice" data-notice></p></aside></div>`;

const kicker = studio.querySelector('[data-kicker]');
const progress = studio.querySelector('[data-progress]');
const stepBody = studio.querySelector('[data-step]');
const nav = studio.querySelector('[data-nav]');
const frame = studio.querySelector('#previewFrame');
const notice = studio.querySelector('[data-notice]');

let focusText = -1;

function persist() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ visual: state.visual, contact: state.contact, step: state.step })); } catch { /* privat */ }
}
function visualNow() {
  return normalizeVisual(2, state.visual);
}
function pushPreview() {
  frame.contentWindow?.postMessage({ type: 'kip-preview', version: 2, visual: visualNow() }, location.origin);
}
function ordersEndpoint() {
  const base = String(API_ORIGIN || '').trim().replace(/\/$/, '');
  return base ? new URL(`${base}/api/orders`) : new URL('api/orders', location.href);
}
function whatsAppText(visual, id) {
  const lines = [
    'Salut! Doresc overlay-ul de pe live.',
    id ? `Comandă: ${id}` : 'Comandă neconfirmată',
    `Temă: ${themeLabel(visual)}`,
    `Texte: ${textCount(visual)}`,
    `Preț: ${PRICE_LABEL}`
  ];
  if (!id) {
    const contact = normalizeContact(state.contact);
    lines.push(`Nume: ${contact.customerName}`, `Telefon: ${contact.phone}`);
  }
  lines.push('', 'Aștept linkul de Browser Source după confirmarea plății.');
  return lines.join('\n');
}
function openWhatsApp(text) {
  window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
}
function sync() {
  studio.querySelectorAll('[data-bind]').forEach((node) => {
    const value = getPath(state, node.dataset.bind);
    if (node.type === 'checkbox') node.checked = Boolean(value);
    else if (value != null && node !== document.activeElement) node.value = value;
  });
  const current = V2_PRESETS.find((item) => item.c1 === state.visual.c1 && item.c2 === state.visual.c2 && item.c3 === state.visual.c3 && item.bg === state.visual.bg);
  studio.querySelectorAll('[data-preset]').forEach((node) => node.classList.toggle('is-on', node.dataset.preset === current?.id));
  const summary = studio.querySelector('[data-summary]');
  if (summary) {
    const rows = summaryRows(2, visualNow(), state.contact);
    summary.innerHTML = `<dl class="summary">${rows.map(([label, value]) => `<div><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl>`;
  }
  const errors = contactErrors(state.contact);
  for (const key of ['customerName', 'phone']) {
    const node = studio.querySelector(`[data-error="${key}"]`);
    const message = showErrors ? errors[key] || '' : '';
    if (node) {
      node.hidden = !message;
      node.textContent = message;
    }
  }
  if (showErrors && !errors.customerName && !errors.phone && notice.textContent.startsWith('Completează')) notice.textContent = '';
}
function commit() {
  state.visual = visualNow();
  state.contact = normalizeContact(state.contact);
  persist();
  sync();
  pushPreview();
}
function presets() {
  return `<div class="presets">${V2_PRESETS.map((preset) => `<button type="button" class="btn ghost preset" data-preset="${preset.id}"><i class="swatch-dot" style="--a:${preset.c1};--b:${preset.c2 || preset.c1}"></i>${esc(preset.label)}</button>`).join('')}</div>`;
}
function stepHtml() {
  if (state.step === 0) {
    return `<h2>Stilul de pe live.</h2><p class="panel-note">Varianta implicită este overlay-ul vertical folosit acum. O temă schimbă doar culorile.</p>${presets()}<div class="section-title">Numele din bandă</div><div class="grid2"><div class="field"><label for="brand">Nume</label><input id="brand" data-bind="visual.brand" maxlength="18"></div><div class="field"><label for="suffix">Sufix</label><input id="suffix" data-bind="visual.suffix" maxlength="8"></div></div><div class="field"><label for="tagline">Slogan</label><input id="tagline" data-bind="visual.tagline" maxlength="32"></div><div class="field"><label for="site">Textul de jos</label><input id="site" data-bind="visual.site" maxlength="32"></div>`;
  }
  if (state.step === 1) {
    return `<h2>Culorile.</h2><div class="grid2"><div class="field"><label for="c1">Auriu</label><input id="c1" type="color" data-bind="visual.c1"></div><div class="field"><label for="c2">Cyan</label><input id="c2" type="color" data-bind="visual.c2"></div><div class="field"><label for="c3">Portocaliu</label><input id="c3" type="color" data-bind="visual.c3"></div><div class="field"><label for="bg">Fundal</label><input id="bg" type="color" data-bind="visual.bg"></div></div>`;
  }
  if (state.step === 2) {
    const fields = state.visual.texts.map((value, index) => `<div class="text-row"><div class="field"><label for="text-${index}">Text ${index + 1}</label><input id="text-${index}" data-bind="visual.texts.${index}" maxlength="64" value="${esc(value)}"></div>${state.visual.texts.length > 1 ? `<button type="button" class="btn ghost" data-action="remove-text" data-index="${index}">Șterge</button>` : ''}</div>`).join('');
    const add = state.visual.texts.length < 12 ? `<button type="button" class="btn ghost" data-action="add-text">+ Adaugă text</button>` : '';
    return `<h2>Textele din bară.</h2><p class="panel-note">Fiecare casetă este un mesaj. Se afișează pe rând, câte o linie, ca pe live.</p><div class="text-list">${fields}</div>${add}`;
  }
  if (state.step === 3) {
    return `<h2>Zona și rețelele.</h2><p class="panel-note">Zona transparentă rămâne sus, ca pe live. În bandă intră conturile completate.</p><div class="grid2"><div class="field"><label for="tiktok">TikTok</label><input id="tiktok" data-bind="visual.tiktok" maxlength="32"></div><div class="field"><label for="discord-handle">Discord</label><input id="discord-handle" data-bind="visual.discord" maxlength="32"></div><div class="field"><label for="kick">Kick</label><input id="kick" data-bind="visual.kick" maxlength="32"></div><div class="field"><label for="youtube">YouTube</label><input id="youtube" data-bind="visual.youtube" maxlength="32"></div></div>`;
  }
  if (state.step === 4) {
    return `<h2>Efectele.</h2><div class="checks"><label class="check"><input type="checkbox" data-bind="visual.glint"><span>Linii animate cyan și portocaliu</span></label><label class="check"><input type="checkbox" data-bind="visual.motion"><span>Animație la schimbarea textului</span></label><label class="check"><input type="checkbox" data-bind="visual.pulse"><span>Puls pe bulina LIVE</span></label></div>`;
  }
  return `<h2>Contact și comandă.</h2><p class="panel-note">Numele și telefonul sunt obligatorii. Prețul este ${PRICE_LABEL}. O modificare după livrare costă ${EXTRA_LABEL}.</p><div class="grid2"><div class="field"><label for="customer">Numele tău</label><input id="customer" data-bind="contact.customerName" maxlength="40" autocomplete="name"><p class="field-error" data-error="customerName" hidden></p></div><div class="field"><label for="phone">Telefon</label><input id="phone" data-bind="contact.phone" maxlength="24" autocomplete="tel" inputmode="tel"><p class="field-error" data-error="phone" hidden></p></div><div class="field"><label for="discord-contact">Discord</label><input id="discord-contact" data-bind="contact.discord" maxlength="32" placeholder="Exemplu: @username"></div><div class="field"><label for="instagram">Instagram</label><input id="instagram" data-bind="contact.instagram" maxlength="32" placeholder="Exemplu: @username"></div></div><div class="field"><label for="platform">Platforma folosită</label><select id="platform" data-bind="contact.platform"><option>TikTok Live Studio</option><option>OBS Studio</option></select></div><div class="field"><label for="notes">Alte cerințe</label><textarea id="notes" data-bind="contact.notes" maxlength="400" placeholder="Descrie orice modificare, logo, simbol sau idee specială."></textarea></div><div class="section-title">Rezumat</div><div data-summary></div><div class="actions"><button type="button" class="btn primary" data-action="order">Trimite cererea pe WhatsApp</button><button type="button" class="btn ghost" data-action="reset">Resetează</button></div><p class="panel-note">Comanda primește un număr scurt. Linkul de Browser Source, fără watermark, îl primești după plată.</p>`;
}
function renderStep() {
  kicker.textContent = `Pasul ${state.step + 1} din ${STEPS.length} · ${STEPS[state.step]}`;
  progress.innerHTML = STEPS.map((label, index) => `<button type="button" data-go="${index}" class="${index === state.step ? 'is-on' : index < state.step ? 'is-done' : ''}" aria-label="${esc(label)}"></button>`).join('');
  stepBody.innerHTML = stepHtml();
  const back = state.step > 0 ? `<button type="button" class="btn ghost" data-go="${state.step - 1}">Înapoi</button>` : '';
  const next = state.step < STEPS.length - 1 ? `<button type="button" class="btn primary" data-go="${state.step + 1}">Continuă</button>` : '';
  nav.innerHTML = `${back}${next}`;
  sync();
  if (focusText >= 0) {
    studio.querySelector(`#text-${focusText}`)?.focus();
    focusText = -1;
  }
}
function go(index) {
  state.step = index;
  persist();
  renderStep();
}
studio.addEventListener('input', (event) => {
  const bind = event.target.dataset?.bind;
  if (!bind) return;
  setPath(state, bind, event.target.type === 'checkbox' ? event.target.checked : event.target.value);
  commit();
});
studio.addEventListener('change', (event) => {
  const bind = event.target.dataset?.bind;
  if (!bind) return;
  setPath(state, bind, event.target.type === 'checkbox' ? event.target.checked : event.target.value);
  commit();
});
studio.addEventListener('click', async (event) => {
  const preset = event.target.closest('[data-preset]');
  if (preset) {
    const found = V2_PRESETS.find((item) => item.id === preset.dataset.preset);
    if (!found) return;
    Object.assign(state.visual, { c1: found.c1, c2: found.c2, c3: found.c3, bg: found.bg });
    commit();
    return;
  }
  const jump = event.target.closest('[data-go]');
  if (jump) {
    go(Number(jump.dataset.go));
    return;
  }
  const actionNode = event.target.closest('[data-action]');
  const action = actionNode?.dataset.action;
  if (action === 'add-text') {
    if (state.visual.texts.length >= 12) return;
    state.visual.texts.push('');
    focusText = state.visual.texts.length - 1;
    commit();
    renderStep();
    return;
  }
  if (action === 'remove-text') {
    const index = Number(actionNode.dataset.index);
    if (state.visual.texts.length < 2 || !Number.isInteger(index)) return;
    state.visual.texts.splice(index, 1);
    commit();
    renderStep();
    return;
  }
  if (action === 'reset') {
    state.visual = defaultVisual(2);
    state.contact = defaultContact();
    state.step = 0;
    showErrors = false;
    try { localStorage.removeItem(STORAGE_KEY); } catch { /* ignoră */ }
    notice.textContent = 'Configurația a fost resetată.';
    renderStep();
    pushPreview();
    return;
  }
  if (action !== 'order') return;
  showErrors = true;
  if (Object.keys(contactErrors(state.contact)).length) {
    if (state.step !== 5) go(5);
    else sync();
    notice.textContent = 'Completează numele și telefonul ca să trimiți comanda.';
    return;
  }
  const visual = visualNow();
  const contact = normalizeContact(state.contact);
  notice.textContent = 'Se înregistrează comanda…';
  let id = '';
  try {
    const response = await fetch(ordersEndpoint(), {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ visual, contact })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.id) throw new Error(data.error || 'fail');
    id = data.id;
  } catch {
    openWhatsApp(whatsAppText(visual));
    notice.textContent = 'Nu am putut salva comanda. Apasă din nou pentru a reîncerca. WhatsApp s-a deschis cu mesajul marcat neconfirmat.';
    return;
  }
  openWhatsApp(whatsAppText(visual, id));
  notice.textContent = `Comanda ${id} este înregistrată. Mesajul s-a deschis în WhatsApp.`;
});
frame.addEventListener('load', pushPreview);
window.addEventListener('message', (event) => {
  if (event.origin !== location.origin) return;
  if (event.data?.type === 'kip-preview-ready') pushPreview();
});
frame.src = 'v2/overlay.html';
renderStep();
