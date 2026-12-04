import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { decodeOrder, encodeOrder, normalizeVisual, summaryRows } from '../studio/schema.js';

process.env.OVERLAY_SIGNING_SECRET = 'test-signing-secret-value';
process.env.ADMIN_PASSWORD = 'test-admin-password';
process.env.OVERLAY_PUBLIC_ORIGIN = 'http://overlay.test';

const { handle } = await import('../lib/studio-handler.js');
const { verifyVisual } = await import('../lib/overlay-token.js');

test('codul păstrează diacriticele și varianta de pe live', () => {
  const code = encodeOrder({ brand: 'Cătălin', texts: [{ label: 'MULȚUMESC', handle: 'LIVE' }] }, { customerName: 'Ana Pop', phone: '+49 170 1234567' });
  const back = decodeOrder(`Salut!\n${code}\npe curând`);
  assert.equal(back.version, 2);
  assert.equal(back.visual.brand, 'Cătălin');
  assert.equal(back.visual.texts[0].label, 'MULȚUMESC');
  assert.equal(back.contact.customerName, 'Ana Pop');
  assert.equal(summaryRows(back.visual, back.contact)[1][1], 'Ana Pop');
  assert.equal(normalizeVisual({}).brand, 'KIPZONE');
  assert.equal(normalizeVisual({}).tiktok, '@kipzone.ro');
  assert.equal(normalizeVisual({ c1: 'red' }).c1, '#ffd34f');
});

test('parola greșită nu emite link', async () => {
  const response = await handle(new Request('http://overlay.test/api/studio?route=sign', {
    method: 'POST',
    body: JSON.stringify({ password: 'alta', order: encodeOrder({}, { customerName: 'Ana', phone: '491701234567' }) })
  }));
  assert.equal(response.status, 401);
});

test('linkul semnat nu conține watermark-ul public', async () => {
  const order = encodeOrder({ brand: 'Cătălin' }, { customerName: 'Ana Pop', phone: '+49 170 1234567', notes: 'secret-note' });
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
  assert.doesNotMatch(html, /class="wm"|WATERMARK|data-public-preview="1"/);
  assert.doesNotMatch(html, /Ana Pop|secret-note/);
  const url = new URL(signed.url);
  url.searchParams.set('s', 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa');
  assert.equal((await handle(new Request(url))).status, 403);
  assert.equal(verifyVisual('test-signing-secret-value', '1', url.searchParams.get('p'), url.searchParams.get('s')), null);
});

test('preview-ul public are emblema și WATERMARK', () => {
  const source = readFileSync('v2/overlay.html', 'utf8');
  assert.match(source, /data-public-preview="1"/);
  assert.match(source, /kip-emblem\.png/);
  assert.match(source, /WATERMARK/);
  assert.doesNotMatch(source, /location\.search|URLSearchParams/);
});
