import {
  COLOR_FIELDS,
  EXTRA_LABEL,
  FONTS,
  LOGO_ORDER_MAX,
  LOGO_PREVIEW_MAX,
  PACKAGE_PRICES,
  PRICE_LABEL,
  V2_PRESETS,
  WHATSAPP_NUMBER,
  contactErrors,
  decodeDesign,
  defaultContact,
  defaultVisual,
  encodeDesign,
  fontById,
  formatEuro,
  normalizeContact,
  normalizeVisual,
  orderVisual,
  priceLabel,
  requiredPackage,
  resolvedPackage,
  summaryRows,
  textCount,
  themeLabel
} from './schema.js';
import { API_ORIGIN } from './public-config.js';

const STEPS = ['Stil', 'Culori', 'Texte', 'Zonă', 'Efecte', 'Contact și comandă'];
const STORAGE_KEY = 'kip-studio-v2';
const PACK_RANK = { basic: 0, pro: 1, full: 2 };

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

const state = { visual: defaultVisual(2), contact: defaultContact(), step: 0, sceneView: '' };
let showErrors = false;
let replayIntro = false;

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
  const params = new URLSearchParams(location.search);
  const code = params.get('d');
  const shared = code ? decodeDesign(code) : null;
  if (shared) {
    const local = state.visual;
    state.visual = shared;
    if (shared.logo.pending && local.logo.dataUrl && encodeDesign(local) === code) {
      state.visual.logo = { ...shared.logo, dataUrl: local.logo.dataUrl, pending: false };
    }
  }
}
load();

const studio = document.getElementById('studio');
studio.innerHTML = `<div class="layout"><section class="panel"><p class="step-kicker" data-kicker tabindex="-1"></p><div class="progress" data-progress></div><div data-step></div><div class="wizard-nav" data-nav></div></section><aside class="panel preview-wrap" id="previewCol"><div class="preview-heading"><p class="eyebrow">Preview</p><span class="preview-status">WATERMARK</span></div><h2>Același renderer, la scară.</h2><p class="panel-note">Emblema și WATERMARK apar doar în preview. Linkul de după plată este curat. Fără webcam, zona de jos cu site-ul dispare și banda coboară la chat.</p><div class="phone-shell"><div class="preview"><iframe id="previewFrame" title="Previzualizare overlay" scrolling="no"></iframe></div></div><div class="preview-tools"><div class="scene-switch" data-scenes hidden></div><label class="tool-field"><span>Fundal demo</span><select data-bind="visual.backdrop"><option value="none">Fără</option><option value="gta">Oraș (stil GTA)</option><option value="fc">Teren (stil FC)</option><option value="fortnite">Insulă (stil Fortnite)</option></select></label><p class="tool-note">Hașura din preview e interfața platformei. Conturul auriu e chatul. Fundalul demo nu intră în linkul pentru OBS.</p><div class="tool-actions"><button type="button" class="btn ghost" data-action="download-png">Descarcă PNG</button><button type="button" class="btn ghost" data-action="reset">Resetează</button></div><p class="mini-price"><span data-price-name>Basic</span> · <strong data-price>${PRICE_LABEL}</strong></p></div><div class="price-box"><div class="price-row"><span data-price-name>Basic</span><strong data-price>${PRICE_LABEL}</strong></div><div class="price-info">Prețul ține de pachet. Modificarea ulterioară este ${EXTRA_LABEL}.</div></div><p class="notice" data-notice></p></aside></div>`;

const kicker = studio.querySelector('[data-kicker]');
const progress = studio.querySelector('[data-progress]');
const stepBody = studio.querySelector('[data-step]');
const nav = studio.querySelector('[data-nav]');
const frame = studio.querySelector('#previewFrame');
const notice = studio.querySelector('[data-notice]');
let focusText = -1;

function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ visual: state.visual, contact: state.contact, step: state.step }));
  } catch { /* privat sau plin */ }
}
function visualNow() {
  return normalizeVisual(2, state.visual);
}
function raisePackage(visual) {
  const need = requiredPackage(visual);
  if (PACK_RANK[visual.package] < PACK_RANK[need]) visual.package = need;
  return visual;
}
function pushPreview() {
  frame.contentWindow?.postMessage({
    type: 'kip-preview',
    version: 2,
    visual: visualNow(),
    scene: state.sceneView || '',
    replayIntro
  }, location.origin);
  replayIntro = false;
}
function ordersEndpoint() {
  const base = String(API_ORIGIN || '').trim().replace(/\/$/, '');
  return base ? new URL(`${base}/api/orders`) : new URL('api/orders', location.href);
}
function designUrl() {
  const url = new URL(location.href);
  url.searchParams.set('d', encodeDesign(visualNow()));
  url.hash = '';
  return url.toString();
}
function sceneNames(visual) {
  return [
    visual.scenes.start && 'Starting soon',
    visual.scenes.pause && 'Pauză',
    visual.scenes.ending && 'Ending'
  ].filter(Boolean);
}
function whatsAppText(visual, id, logoStored) {
  const pack = PACKAGE_PRICES[resolvedPackage(visual)];
  const lines = [
    'Salut! Doresc overlay-ul de pe live.',
    id ? `Comandă: ${id}` : 'Comandă neconfirmată',
    `Pachet: ${pack.label} · ${formatEuro(pack.euros)}`,
    `Temă: ${themeLabel(visual)}`,
    `Font: ${fontById(visual.font).label}`,
    `Webcam: ${visual.webcam ? 'da' : 'nu'}`,
    `Platformă live: ${visual.stream}`,
    `Texte: ${textCount(visual)} · ${visual.textMode}`,
    `Link design: ${designUrl()}`
  ];
  const scenes = sceneNames(visual);
  if (scenes.length) lines.push(`Scene: ${scenes.join(', ')}`);
  if (visual.logo.dataUrl || visual.logo.pending) {
    lines.push(logoStored
      ? 'Logo: este salvat în comandă.'
      : 'Logo: nu a încăput în comandă. Îl trimit în mesajul acesta, pe WhatsApp.');
  }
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
function choiceButtons(attr, current, options) {
  return `<div class="choice-row">${options.map(([value, label]) => `<button type="button" class="btn ghost ${String(current) === String(value) ? 'is-on' : ''}" ${attr}="${esc(value)}">${esc(label)}</button>`).join('')}</div>`;
}
function sync() {
  studio.querySelectorAll('[data-bind]').forEach((node) => {
    const value = getPath(state, node.dataset.bind);
    if (node.type === 'checkbox') node.checked = Boolean(value);
    else if (value != null && node !== document.activeElement) node.value = value;
  });
  const current = V2_PRESETS.find((item) => item.c1 === state.visual.c1 && item.c2 === state.visual.c2 && item.c3 === state.visual.c3 && item.bg === state.visual.bg);
  studio.querySelectorAll('[data-preset]').forEach((node) => node.classList.toggle('is-on', node.dataset.preset === current?.id));
  studio.querySelectorAll('[data-font]').forEach((node) => node.classList.toggle('is-on', node.dataset.font === state.visual.font));
  studio.querySelectorAll('[data-webcam]').forEach((node) => node.classList.toggle('is-on', (node.dataset.webcam === '1') === state.visual.webcam));
  studio.querySelectorAll('[data-mode]').forEach((node) => node.classList.toggle('is-on', node.dataset.mode === state.visual.textMode));
  studio.querySelectorAll('[data-stream]').forEach((node) => node.classList.toggle('is-on', node.dataset.stream === state.visual.stream));
  studio.querySelectorAll('[data-logo-pos]').forEach((node) => node.classList.toggle('is-on', node.dataset.logoPos === state.visual.logo.position));
  const packId = resolvedPackage(state.visual);
  studio.querySelectorAll('[data-package]').forEach((node) => node.classList.toggle('is-on', node.dataset.package === packId));
  const pack = PACKAGE_PRICES[packId];
  studio.querySelectorAll('[data-price]').forEach((node) => { node.textContent = formatEuro(pack.euros); });
  studio.querySelectorAll('[data-price-name]').forEach((node) => { node.textContent = pack.label; });
  const opacityLabel = studio.querySelector('[data-opacity-label]');
  if (opacityLabel) opacityLabel.textContent = `${Math.round(state.visual.logo.opacity * 100)}%`;
  const logoPreview = studio.querySelector('[data-logo-preview]');
  if (logoPreview) {
    logoPreview.hidden = !state.visual.logo.dataUrl;
    if (state.visual.logo.dataUrl) logoPreview.src = state.visual.logo.dataUrl;
  }
  const logoNote = studio.querySelector('[data-logo-note]');
  if (logoNote) {
    if (!state.visual.logo.dataUrl) logoNote.textContent = state.visual.logo.pending ? 'Linkul de design spune că există un logo. Trimite imaginea pe WhatsApp.' : '';
    else if (state.visual.logo.dataUrl.length > LOGO_ORDER_MAX) logoNote.textContent = 'Logo-ul rămâne în preview. La comandă îl trimiți pe WhatsApp, pentru că nu încape în mesaj.';
    else logoNote.textContent = 'Logo-ul e în preview. Dacă salvarea comenzii merge, intră și în detalii.';
  }
  const summary = studio.querySelector('[data-summary]');
  if (summary) {
    const rows = summaryRows(2, visualNow(), state.contact);
    const link = designUrl();
    const short = link.length > 68 ? `${link.slice(0, 46)}…` : link;
    summary.innerHTML = `<dl class="summary">${rows.map(([label, value]) => `<div><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`).join('')}<div><dt>Link design</dt><dd>${esc(short)}</dd></div></dl>`;
  }
  const sceneHost = studio.querySelector('[data-scenes]');
  if (sceneHost) {
    const items = [['', 'Live']];
    if (state.visual.scenes.start) items.push(['start', 'Starting soon']);
    if (state.visual.scenes.pause) items.push(['pause', 'Pauză']);
    if (state.visual.scenes.ending) items.push(['ending', 'Ending']);
    if (!items.some(([id]) => id === state.sceneView)) state.sceneView = '';
    sceneHost.hidden = items.length < 2;
    sceneHost.innerHTML = items.map(([id, label]) => `<button type="button" class="btn ghost ${state.sceneView === id ? 'is-on' : ''}" data-scene-view="${esc(id)}">${esc(label)}</button>`).join('');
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
  state.visual = raisePackage(visualNow());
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
    return `<h2>Stilul de pe live.</h2><p class="panel-note">Varianta implicită este overlay-ul vertical folosit acum. O temă schimbă doar culorile.</p>${presets()}<div class="section-title">Font</div><div class="font-grid">${FONTS.map((font) => `<button type="button" class="btn ghost font-opt" data-font="${font.id}" style="font-family:${font.family}">${esc(font.label)}</button>`).join('')}</div><div class="section-title">Webcam</div>${choiceButtons('data-webcam', state.visual.webcam ? '1' : '0', [['1', 'Cu webcam'], ['0', 'Fără webcam']])}<p class="panel-note">Fără webcam, gameplay-ul ocupă locul de sus, banda coboară unde începe chatul, iar zona cu site-ul de jos dispare.</p><div class="section-title">Numele din bandă</div><div class="grid2"><div class="field"><label for="brand">Nume</label><input id="brand" data-bind="visual.brand" maxlength="18"></div><div class="field"><label for="suffix">Sufix</label><input id="suffix" data-bind="visual.suffix" maxlength="8"></div></div><div class="field"><label for="tagline">Slogan</label><input id="tagline" data-bind="visual.tagline" maxlength="32"></div><div class="field"><label for="site">Textul de jos</label><input id="site" data-bind="visual.site" maxlength="32"></div>`;
  }
  if (state.step === 1) {
    return `<h2>Culorile.</h2><p class="panel-note">Fiecare casetă spune ce colorează, nu numele culorii din tema KipZone.</p><div class="grid2">${COLOR_FIELDS.map(([key, label, hint]) => `<div class="field"><label for="${key}">${esc(label)}</label><input id="${key}" type="color" data-bind="visual.${key}"><p class="panel-note">${esc(hint)}</p></div>`).join('')}</div>`;
  }
  if (state.step === 2) {
    const fields = state.visual.texts.map((value, index) => `<div class="text-row"><div class="field"><label for="text-${index}">Text ${index + 1}</label><input id="text-${index}" data-bind="visual.texts.${index}" maxlength="64" value="${esc(value)}"></div>${state.visual.texts.length > 1 ? `<button type="button" class="btn ghost" data-action="remove-text" data-index="${index}">Șterge</button>` : ''}</div>`).join('');
    const add = state.visual.texts.length < 12 ? `<button type="button" class="btn ghost" data-action="add-text">+ Adaugă text</button>` : '';
    return `<h2>Textele din bară.</h2><p class="panel-note">Fix ține primul text. Se rotesc e varianta de pe live, în Basic. Derularea e în Pro.</p>${choiceButtons('data-mode', state.visual.textMode, [['fixed', 'Fix'], ['rotate', 'Se rotesc'], ['scroll', 'Derulare']])}<div class="text-list">${fields}</div>${add}`;
  }
  if (state.step === 3) {
    return `<h2>Zona, platforma și logo-ul.</h2><p class="panel-note">Platforma schimbă în preview unde stă chatul și ce acoperă aplicația. Handle-urile apar în bandă, lângă iconițe.</p><div class="section-title">Platforma live</div>${choiceButtons('data-stream', state.visual.stream, [['tiktok', 'TikTok'], ['kick', 'Kick'], ['youtube', 'YouTube']])}<div class="section-title">Conturi</div><div class="grid2"><div class="field"><label for="tiktok">TikTok</label><input id="tiktok" data-bind="visual.tiktok" maxlength="32"></div><div class="field"><label for="instagram-handle">Instagram</label><input id="instagram-handle" data-bind="visual.instagram" maxlength="32"></div><div class="field"><label for="discord-handle">Discord</label><input id="discord-handle" data-bind="visual.discord" maxlength="32"></div><div class="field"><label for="kick">Kick</label><input id="kick" data-bind="visual.kick" maxlength="32"></div><div class="field"><label for="youtube">YouTube</label><input id="youtube" data-bind="visual.youtube" maxlength="32"></div></div><div class="section-title">Logo în chat</div><div class="field"><label for="logo-file">Imagine</label><input id="logo-file" type="file" accept="image/png,image/jpeg,image/webp" hidden><button type="button" class="btn ghost" data-action="pick-logo">Alege imaginea</button><p class="panel-note" data-logo-file>PNG, JPEG sau WebP. Stă în chat, semi-transparent, ca să se citească mesajele. Implicit 18%. Logo-ul e în Pro.</p></div><img class="logo-preview" data-logo-preview alt="" hidden><div class="field"><label for="logo-opacity">Opacitate <span data-opacity-label></span></label><input id="logo-opacity" type="range" min="0.05" max="0.8" step="0.01" data-bind="visual.logo.opacity"></div><div class="field"><label for="logo-size">Mărime</label><input id="logo-size" type="range" min="80" max="460" step="2" data-bind="visual.logo.size"></div><div class="section-title">Poziție</div>${choiceButtons('data-logo-pos', state.visual.logo.position, [['sus', 'Sus'], ['mijloc', 'Mijloc'], ['jos', 'Jos']])}<button type="button" class="btn ghost" data-action="remove-logo">Scoate logo-ul</button><p class="panel-note" data-logo-note></p>`;
  }
  if (state.step === 4) {
    return `<h2>Efectele și scenele.</h2><div class="checks"><label class="check"><input type="checkbox" data-bind="visual.glint"><span>Linii animate cyan și portocaliu</span></label><label class="check"><input type="checkbox" data-bind="visual.motion"><span>Animație la schimbarea textului</span></label><label class="check"><input type="checkbox" data-bind="visual.pulse"><span>Puls pe bulina LIVE</span></label><label class="check"><input type="checkbox" data-bind="visual.intro"><span>Animație de intrare pentru bandă și logo (Pro)</span></label></div><div class="section-title">Scene extra (Full)</div><div class="checks"><label class="check"><input type="checkbox" data-bind="visual.scenes.start"><span>Starting soon</span></label><label class="check"><input type="checkbox" data-bind="visual.scenes.pause"><span>Pauză</span></label><label class="check"><input type="checkbox" data-bind="visual.scenes.ending"><span>Ending</span></label></div><p class="panel-note">Scenele se văd din butoanele de deasupra preview-ului și primesc link curat după plată. Pachetul minim se actualizează singur.</p>`;
  }
  const packs = ['basic', 'pro', 'full'].map((id) => {
    const item = PACKAGE_PRICES[id];
    return `<button type="button" class="btn ghost pack" data-package="${id}"><strong>${esc(item.label)}</strong><em>${esc(formatEuro(item.euros))}</em><span>${esc(item.blurb)}</span></button>`;
  }).join('');
  return `<h2>Contact și comandă.</h2><p class="panel-note">Numele și telefonul sunt obligatorii. Basic e overlay-ul, Pro adaugă logo și animații, Full adaugă scenele. O modificare după livrare costă ${EXTRA_LABEL}.</p><div class="pack-grid">${packs}</div><div class="grid2"><div class="field"><label for="customer">Numele tău</label><input id="customer" data-bind="contact.customerName" maxlength="40" autocomplete="name"><p class="field-error" data-error="customerName" hidden></p></div><div class="field"><label for="phone">Telefon</label><input id="phone" data-bind="contact.phone" maxlength="24" autocomplete="tel" inputmode="tel"><p class="field-error" data-error="phone" hidden></p></div><div class="field"><label for="discord-contact">Discord</label><input id="discord-contact" data-bind="contact.discord" maxlength="32" placeholder="Exemplu: @username"></div><div class="field"><label for="instagram">Instagram</label><input id="instagram" data-bind="contact.instagram" maxlength="32" placeholder="Exemplu: @username"></div></div><div class="field"><label for="platform">Programul de live</label><select id="platform" data-bind="contact.platform"><option>TikTok Live Studio</option><option>OBS Studio</option></select></div><div class="field"><label for="notes">Alte cerințe</label><textarea id="notes" data-bind="contact.notes" maxlength="400" placeholder="Descrie orice modificare sau idee specială."></textarea></div><div class="section-title">Rezumat</div><div data-summary></div><div class="actions"><button type="button" class="btn primary" data-action="order">Trimite cererea pe WhatsApp</button><button type="button" class="btn ghost" data-action="copy-design">Copiază linkul</button><button type="button" class="btn ghost" data-action="download-png">Descarcă PNG</button><button type="button" class="btn ghost" data-action="reset">Resetează</button></div><p class="panel-note">Comanda primește un număr scurt când salvarea e disponibilă. Dacă nu e, WhatsApp se deschide cu mesajul și linkul de design. Linkul de Browser Source, fără watermark, îl primești după plată.</p>`;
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
function onBind(event) {
  const bind = event.target.dataset?.bind;
  if (!bind) return;
  setPath(state, bind, event.target.type === 'checkbox' ? event.target.checked : event.target.value);
  if (bind === 'visual.intro' && event.target.checked && event.type === 'change') replayIntro = true;
  commit();
}
async function compressLogo(file) {
  const named = /\.(png|jpe?g|webp)$/i.test(file?.name || '');
  if (!file || (!/^image\/(png|jpeg|webp)$/.test(file.type) && !named)) throw new Error('type');
  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error('decode');
  }
  const scale = Math.min(1, 480 / bitmap.width, 480 / bitmap.height);
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  let quality = 0.72;
  let url = canvas.toDataURL('image/jpeg', quality);
  while (url.length > LOGO_ORDER_MAX && quality > 0.42) {
    quality -= 0.08;
    url = canvas.toDataURL('image/jpeg', quality);
  }
  if (url.length > LOGO_PREVIEW_MAX) throw new Error('large');
  return url;
}
function downloadPng() {
  notice.textContent = 'Pregătesc PNG-ul…';
  frame.contentWindow?.postMessage({ type: 'kip-export' }, location.origin);
}
studio.addEventListener('input', onBind);
studio.addEventListener('change', async (event) => {
  if (event.target.id === 'logo-file') {
    try {
      const dataUrl = await compressLogo(event.target.files?.[0]);
      state.visual.logo = { ...state.visual.logo, dataUrl, pending: false };
      commit();
      notice.textContent = dataUrl.length > LOGO_ORDER_MAX
        ? 'Logo-ul e în preview. Pentru comandă îl trimiți pe WhatsApp.'
        : 'Logo-ul e în preview.';
    } catch (error) {
      notice.textContent = error?.message === 'decode'
        ? 'Nu am putut citi imaginea. Încearcă un alt PNG sau JPEG.'
        : 'Folosește o imagine PNG, JPEG sau WebP.';
    }
    return;
  }
  onBind(event);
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
  const font = event.target.closest('[data-font]');
  if (font) {
    state.visual.font = font.dataset.font;
    commit();
    return;
  }
  const webcam = event.target.closest('[data-webcam]');
  if (webcam) {
    state.visual.webcam = webcam.dataset.webcam === '1';
    commit();
    return;
  }
  const mode = event.target.closest('[data-mode]');
  if (mode) {
    state.visual.textMode = mode.dataset.mode;
    commit();
    return;
  }
  const stream = event.target.closest('[data-stream]');
  if (stream) {
    state.visual.stream = stream.dataset.stream;
    commit();
    return;
  }
  const logoPos = event.target.closest('[data-logo-pos]');
  if (logoPos) {
    state.visual.logo = { ...state.visual.logo, position: logoPos.dataset.logoPos };
    commit();
    return;
  }
  const pack = event.target.closest('[data-package]');
  if (pack) {
    const need = requiredPackage(state.visual);
    if (PACK_RANK[pack.dataset.package] < PACK_RANK[need]) {
      notice.textContent = 'Logo-ul, derularea, animația de intrare sau scenele țin pachetul mai sus. Poți alege un pachet mai mare, nu mai mic.';
      return;
    }
    state.visual.package = pack.dataset.package;
    commit();
    return;
  }
  const sceneView = event.target.closest('[data-scene-view]');
  if (sceneView) {
    state.sceneView = sceneView.dataset.sceneView || '';
    if (state.sceneView) replayIntro = state.visual.intro;
    sync();
    pushPreview();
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
  if (action === 'pick-logo') {
    studio.querySelector('#logo-file')?.click();
    return;
  }
  if (action === 'remove-logo') {
    state.visual.logo = { ...state.visual.logo, dataUrl: '', pending: false };
    const file = studio.querySelector('#logo-file');
    if (file) file.value = '';
    commit();
    notice.textContent = 'Logo-ul a fost scos.';
    return;
  }
  if (action === 'download-png') {
    downloadPng();
    return;
  }
  if (action === 'copy-design') {
    const link = designUrl();
    try {
      await navigator.clipboard.writeText(link);
      notice.textContent = 'Linkul de design a fost copiat. Deschis de Catalin, arată exact configurația, fără fișierul logo.';
    } catch {
      notice.textContent = link;
    }
    return;
  }
  if (action === 'reset') {
    state.visual = defaultVisual(2);
    state.contact = defaultContact();
    state.step = 0;
    state.sceneView = '';
    showErrors = false;
    try { localStorage.removeItem(STORAGE_KEY); } catch { /* ignoră */ }
    const clean = new URL(location.href);
    clean.searchParams.delete('d');
    history.replaceState(null, '', clean.pathname + clean.search + clean.hash);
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
  const prepared = orderVisual(visual);
  notice.textContent = 'Se înregistrează comanda…';
  let id = '';
  let logoStored = prepared.logoStored;
  try {
    const response = await fetch(ordersEndpoint(), {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ visual: prepared.visual, contact, designUrl: designUrl() })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.id) throw new Error(data.error || 'fail');
    id = data.id;
    if (typeof data.logoStored === 'boolean') logoStored = data.logoStored;
  } catch {
    openWhatsApp(whatsAppText(visual, '', false));
    notice.textContent = 'Nu am putut salva comanda. WhatsApp s-a deschis cu linkul de design. Dacă ai logo, trimite imaginea în conversație.';
    return;
  }
  openWhatsApp(whatsAppText(visual, id, logoStored));
  notice.textContent = logoStored || !(visual.logo.dataUrl || visual.logo.pending)
    ? `Comanda ${id} este înregistrată. Mesajul s-a deschis în WhatsApp.`
    : `Comanda ${id} este înregistrată, fără logo. Trimite imaginea pe WhatsApp.`;
});
frame.addEventListener('load', pushPreview);
window.addEventListener('message', (event) => {
  if (event.origin !== location.origin) return;
  if (event.data?.type === 'kip-preview-ready') pushPreview();
  if (event.data?.type === 'kip-png') {
    if (!event.data.dataUrl) {
      notice.textContent = 'PNG-ul nu a putut fi pregătit. Încearcă din nou.';
      return;
    }
    const link = document.createElement('a');
    link.href = event.data.dataUrl;
    link.download = 'kip-overlay.png';
    link.click();
    notice.textContent = 'PNG-ul preview-ului s-a descărcat.';
  }
});
frame.src = 'v2/overlay.html';
renderStep();
