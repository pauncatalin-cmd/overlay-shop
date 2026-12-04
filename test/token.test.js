import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { decodeOrder, encodeOrder, normalizeVisual, summaryRows } from '../studio/schema.js';

process.env.OVERLAY_SIGNING_SECRET = 'test-signing-secret-value';
process.env.ADMIN_PASSWORD = 'test-admin-password';
process.env.OVERLAY_PUBLIC_ORIGIN = 'http://overlay.test';

const { handle } = await import('../lib/studio-handler.js');
const { verifyVisual } = await import('../lib/overlay-token.js');

test('codul de comandă păstrează diacriticele', () => {
  const code = encodeOrder(2, { name: 'Cătălin', texts: ['MULȚUMESC'] }, { customerName: 'Ana Pop', phone: '+49 170 1234567' });
  const back = decodeOrder(`Salut!\n${code}\npe curând`);
  assert.equal(back.version, 2);
  assert.equal(back.visual.name, 'Cătălin');
  assert.equal(back.visual.texts[0], 'MULȚUMESC');
  assert.equal(back.contact.customerName, 'Ana Pop');
  assert.equal(summaryRows(2, back.visual, back.contact)[1][1], 'Ana Pop');
});

test('culorile și zona invalidă revin la valorile sigure', () => {
  const visual = normalizeVisual(1, { c1: 'red', frame: 'double', zone: 'bottom', name: '<script>' });
  assert.equal(visual.c1, '#ffd34f');
  assert.equal(visual.frame, 'raised');
  assert.equal(visual.zone, 'webcam');
  assert.equal(visual.lights, undefined);
  assert.equal(visual.name.includes('<'), false);
});

test('parola greșită nu emite link', async () => {
  const response = await handle(new Request('http://overlay.test/api/studio?route=sign', {
    method: 'POST',
    body: JSON.stringify({ password: 'alta', order: encodeOrder(1, {}, { customerName: 'Ana', phone: '491701234567' }) })
  }));
  assert.equal(response.status, 401);
  const body = await response.json();
  assert.equal(body.url, undefined);
});

test('linkul semnat renderează overlay-ul fără watermark și fără date de contact', async () => {
  const order = encodeOrder(2, {
    name: 'Cătălin',
    texts: ['LIVE PE TIKTOK'],
    socials: { tiktok: 'kip.ro' }
  }, { customerName: 'Ana Pop', phone: '+49 170 1234567', notes: 'secret-note' });
  const response = await handle(new Request('http://overlay.test/api/studio?route=sign', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ password: 'test-admin-password', order: `Comandă\n${order}` })
  }));
  assert.equal(response.status, 200);
  const signed = await response.json();
  assert.match(signed.url, /^http:\/\/overlay\.test\/api\/studio\?/);
  assert.doesNotMatch(signed.url, /Ana|170|secret-note/);
  const page = await handle(new Request(signed.url));
  const html = await page.text();
  assert.equal(page.status, 200);
  assert.match(html, /Cătălin/);
  assert.match(html, /watermark:false/);
  assert.doesNotMatch(html, /data-public-preview="1"/);
  assert.doesNotMatch(html, /KIP PREVIEW/);
  assert.doesNotMatch(html, /Ana Pop|secret-note|\+49 170/);
  const url = new URL(signed.url);
  assert.equal(verifyVisual('test-signing-secret-value', url.searchParams.get('v'), url.searchParams.get('p'), 'fals'), null);
  url.searchParams.set('s', 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa');
  const rejected = await handle(new Request(url));
  assert.equal(rejected.status, 403);
});

test('preview-urile publice rămân marcate și nu citesc query-ul', () => {
  for (const file of ['v1/preview.html', 'v2/preview.html']) {
    const source = readFileSync(file, 'utf8');
    assert.match(source, /data-public-preview="1"/);
    assert.doesNotMatch(source, /location\.search|URLSearchParams/);
  }
});
