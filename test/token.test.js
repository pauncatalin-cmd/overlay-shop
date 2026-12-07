import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { V2_PRESETS, decodeDesign, decodeOrder, encodeDesign, encodeOrder, normalizeVisual, priceLabel, requiredPackage, summaryRows } from '../studio/schema.js';

process.env.OVERLAY_SIGNING_SECRET = 'test-signing-secret-value';
process.env.ADMIN_PASSWORD = 'test-admin-password';
process.env.OVERLAY_PUBLIC_ORIGIN = 'http://overlay.test';

const { handle } = await import('../lib/studio-handler.js');
const { verifyVisual } = await import('../lib/overlay-token.js');

test('codul păstrează diacriticele și varianta de pe live', () => {
  const code = encodeOrder(2, { brand: 'Cătălin', texts: [{ label: 'MULȚUMESC', handle: 'LIVE' }] }, { customerName: 'Ana Pop', phone: '+49 170 1234567' });
  const back = decodeOrder(`Salut!\n${code}\npe curând`);
  assert.equal(back.version, 2);
  assert.equal(back.visual.brand, 'Cătălin');
  assert.deepEqual(back.visual.texts.slice(0, 2), ['MULȚUMESC', 'LIVE']);
  assert.equal(back.visual.sponsors, undefined);
  assert.equal(back.contact.customerName, 'Ana Pop');
  assert.equal(summaryRows(2, back.visual, back.contact)[1][1], 'Ana Pop');
  assert.equal(normalizeVisual(2, {}).brand, 'KIPZONE');
  assert.equal(normalizeVisual(2, {}).texts[1], 'LINK ÎN BIO');
  assert.equal(normalizeVisual(1, {}).brand, 'KIPZONE');
  assert.equal(normalizeVisual(1, { c1: 'red' }).c1, '#ffd34f');
  assert.equal(decodeOrder('KIP1.aaaaaaaa'), null);
  assert.equal(V2_PRESETS.length, 6);
  assert.equal(V2_PRESETS.some((item) => item.label === 'Roșu și portocaliu'), true);
  assert.equal(normalizeVisual(2, {}).webcam, true);
  assert.equal(normalizeVisual(2, {}).font, 'barlow');
  assert.equal(normalizeVisual(2, { webcam: false, font: 'orbitron' }).webcam, false);
  assert.equal(priceLabel({}), '15,00 €');
  assert.equal(requiredPackage({ intro: true }), 'pro');
  assert.equal(priceLabel({ intro: true }), '25,00 €');
  assert.equal(requiredPackage({ scenes: { start: true } }), 'full');
  assert.equal(priceLabel({ scenes: { ending: true }, package: 'basic' }), '40,00 €');
  const withLogo = normalizeVisual(2, { logo: { dataUrl: 'data:image/png;base64,aaaa', opacity: 0.2 } });
  const shared = decodeDesign(encodeDesign(withLogo));
  assert.equal(shared.logo.dataUrl, '');
  assert.equal(shared.logo.pending, true);
  assert.equal(shared.logo.opacity, 0.2);
  assert.equal(decodeDesign('nu'), null);
});

test('parola greșită nu emite link', async () => {
  const response = await handle(new Request('http://overlay.test/api/studio?route=sign', {
    method: 'POST',
    body: JSON.stringify({ password: 'alta', order: encodeOrder(1, {}, { customerName: 'Ana', phone: '491701234567' }) })
  }));
  assert.equal(response.status, 401);
});

test('linkul semnat nu conține watermark-ul public', async () => {
  const order = encodeOrder(1, { brand: 'Cătălin' }, { customerName: 'Ana Pop', phone: '+49 170 1234567', notes: 'secret-note' });
  const response = await handle(new Request('http://overlay.test/api/studio?route=sign', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ password: 'test-admin-password', order })
  }));
  assert.equal(response.status, 200);
  const signed = await response.json();
  assert.match(signed.url, /^http:\/\/overlay\.test\/api\/studio\?/);
  assert.doesNotMatch(signed.url, /Ana|secret-note/);
  const page = await handle(new Request(signed.url));
  const html = await page.text();
  assert.equal(page.status, 200);
  assert.match(html, /Cătălin/);
  assert.match(html, /data-public-preview="0"/);
  assert.match(html, /live\.css/);
  assert.doesNotMatch(html, /updateOverlayPreview|v1\/overlay|TIKSTAGE|Reclame YST/);
  assert.doesNotMatch(html, /class="wm"|<span>WATERMARK<\/span>/);
  assert.doesNotMatch(html, /Ana Pop|secret-note/);
  const url = new URL(signed.url);
  assert.equal(url.searchParams.get('v'), '2');
  url.searchParams.set('s', 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa');
  assert.equal((await handle(new Request(url))).status, 403);
  assert.equal(verifyVisual('test-signing-secret-value', '1', url.searchParams.get('p'), url.searchParams.get('s')), null);
  assert.equal(verifyVisual('test-signing-secret-value', '2', url.searchParams.get('p'), url.searchParams.get('s')), null);
});

test('linkul semnat păstrează webcam-ul și scenele, nu fișierul logo', async () => {
  const order = encodeOrder(2, {
    brand: 'NOVA',
    webcam: false,
    scenes: { pause: true },
    logo: { dataUrl: `data:image/png;base64,${'a'.repeat(80)}`, position: 'sus' }
  }, { customerName: 'Ana Pop', phone: '+49 170 1234567' });
  const response = await handle(new Request('http://overlay.test/api/studio?route=sign', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ password: 'test-admin-password', order })
  }));
  const signed = await response.json();
  const page = await handle(new Request(`${signed.url}&scene=pause`));
  const html = await page.text();
  assert.match(html, /"webcam":false/);
  assert.match(html, /"pause":true/);
  assert.doesNotMatch(html, /data:image\/png/);
  assert.match(html, /NOVA/);
});

test('preview-urile publice au emblema și WATERMARK', () => {
  const source = readFileSync('v2/overlay.html', 'utf8');
  assert.match(source, /data-public-preview="1"/);
  assert.match(source, /kip-emblem\.png/);
  assert.match(source, /WATERMARK/);
});
