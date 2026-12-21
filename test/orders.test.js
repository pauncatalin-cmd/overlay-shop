import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

process.env.KIP_ORDER_STORE = 'memory';
delete process.env.UPSTASH_REDIS_REST_URL;
delete process.env.UPSTASH_REDIS_REST_TOKEN;
process.env.OVERLAY_SIGNING_SECRET = 'test-signing-secret-value';
process.env.ADMIN_PASSWORD = 'test-admin-password';
process.env.OVERLAY_PUBLIC_ORIGIN = 'http://overlay.test';

const { resetOrderStore } = await import('../lib/order-store.js');
const { handleOrders } = await import('../lib/orders-handler.js');
const { handle } = await import('../lib/studio-handler.js');

function orderBody(extra = {}) {
  return {
    visual: { brand: 'NOVA', texts: ['MESAJ UNIC TEST', ''] },
    contact: { customerName: 'TEST Ana', phone: '+49 170 1234567', notes: 'secret-note' },
    ...extra
  };
}

test('comanda publică primește un număr scurt și linkul semnat nu duce telefonul', async () => {
  resetOrderStore();
  const created = await handleOrders(new Request('http://overlay.test/api/orders', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-forwarded-for': '203.0.113.10' },
    body: JSON.stringify(orderBody())
  }));
  assert.equal(created.status, 200);
  const made = await created.json();
  assert.match(made.id, /^KIP-\d{4}$/);
  assert.equal(made.textCount, 1);
  const again = await handleOrders(new Request('http://overlay.test/api/orders', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-forwarded-for': '203.0.113.10' },
    body: JSON.stringify(orderBody())
  }));
  assert.equal((await again.json()).id, made.id);

  const denied = await handleOrders(new Request('http://overlay.test/api/orders?route=list', {
    method: 'POST',
    body: JSON.stringify({ password: 'gresit' })
  }));
  assert.equal(denied.status, 401);

  const list = await handleOrders(new Request('http://overlay.test/api/orders?route=list', {
    method: 'POST',
    body: JSON.stringify({ password: 'test-admin-password' })
  }));
  const data = await list.json();
  assert.equal(data.store, 'memory');
  assert.equal(data.orders[0].id, made.id);
  assert.equal(data.orders[0].status, 'nou');
  assert.equal(data.orders[0].contact.notes, 'secret-note');

  const status = await handleOrders(new Request('http://overlay.test/api/orders?route=status', {
    method: 'POST',
    body: JSON.stringify({ password: 'test-admin-password', id: made.id, status: 'platit' })
  }));
  assert.equal((await status.json()).order.status, 'platit');

  const saved = await handleOrders(new Request('http://overlay.test/api/orders?route=save', {
    method: 'POST',
    body: JSON.stringify({ password: 'test-admin-password', id: made.id, visual: { brand: 'EDIT', texts: ['DUPĂ MODIFICARE'] }, contact: orderBody().contact })
  }));
  assert.equal((await saved.json()).order.visual.brand, 'EDIT');

  const signed = await handleOrders(new Request('http://overlay.test/api/orders?route=sign', {
    method: 'POST',
    body: JSON.stringify({ password: 'test-admin-password', id: made.id })
  }));
  const link = await signed.json();
  assert.equal(signed.status, 200);
  assert.doesNotMatch(link.url, /Ana|secret-note|170/);
  const page = await handle(new Request(link.url));
  const html = await page.text();
  assert.match(html, /DUPĂ MODIFICARE/);
  assert.doesNotMatch(html, /class="wm"|<span>WATERMARK<\/span>|secret-note/);
  assert.match(link.url, /[?&]id=/);
});

test('lipsa numelui și depășirea ratei sunt respinse', async () => {
  resetOrderStore();
  const missing = await handleOrders(new Request('http://overlay.test/api/orders', {
    method: 'POST',
    headers: { 'x-forwarded-for': '203.0.113.20' },
    body: JSON.stringify({ visual: {}, contact: { customerName: 'A', phone: '1' } })
  }));
  assert.equal(missing.status, 400);
  for (let i = 0; i < 8; i += 1) {
    await handleOrders(new Request('http://overlay.test/api/orders', {
      method: 'POST',
      headers: { 'x-forwarded-for': '203.0.113.21' },
      body: JSON.stringify(orderBody({ contact: { customerName: 'TEST Ana', phone: `49170123000${i}` } }))
    }));
  }
  const limited = await handleOrders(new Request('http://overlay.test/api/orders', {
    method: 'POST',
    headers: { 'x-forwarded-for': '203.0.113.21' },
    body: JSON.stringify(orderBody({ contact: { customerName: 'TEST Ana', phone: '491701239999' } }))
  }));
  assert.equal(limited.status, 429);
});

test('logo-ul mare nu blochează comanda, iar linkul de design se păstrează', async () => {
  resetOrderStore();
  const huge = `data:image/png;base64,${'A'.repeat(30000)}`;
  const created = await handleOrders(new Request('http://overlay.test/api/orders', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-forwarded-for': '203.0.113.30' },
    body: JSON.stringify({
      visual: { brand: 'LOGO', logo: { dataUrl: huge }, webcam: false, intro: true },
      contact: { customerName: 'TEST Ana', phone: '+49 170 1234567' },
      designUrl: 'javascript:alert(1)'
    })
  }));
  assert.equal(created.status, 200);
  const made = await created.json();
  assert.equal(made.logoStored, false);
  assert.equal(made.price, '15,00 €');
  assert.equal(made.designUrl, '');
  const list = await handleOrders(new Request('http://overlay.test/api/orders?route=list', {
    method: 'POST',
    body: JSON.stringify({ password: 'test-admin-password' })
  }));
  const order = (await list.json()).orders[0];
  assert.equal(order.visual.logo.pending, true);
  assert.equal(order.visual.logo.dataUrl, '');
  assert.equal(order.visual.webcam, false);
  assert.equal(order.designUrl, '');

  const withLink = await handleOrders(new Request('http://overlay.test/api/orders', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-forwarded-for': '203.0.113.31' },
    body: JSON.stringify({
      visual: { brand: 'LINK', texts: ['UNUL'] },
      contact: { customerName: 'TEST Ion', phone: '+49 170 7654321' },
      designUrl: 'https://pauncatalin-cmd.github.io/overlay-shop/?d=abc'
    })
  }));
  const linked = await withLink.json();
  assert.equal(linked.designUrl, 'https://pauncatalin-cmd.github.io/overlay-shop/?d=abc');
  assert.equal(linked.price, '15,00 €');
});

test('pagina publică nu mai arată codul, reclamele sau rotația', () => {
  const studio = readFileSync('studio/studio.js', 'utf8');
  const preview = readFileSync('v2/preview.js', 'utf8');
  assert.doesNotMatch(studio, /Copiază mesajul|Rotește telefonul|Reclame YST|encodeOrder/);
  assert.doesNotMatch(preview, /TIKSTAGE|YST · MODURI|sponsors/);
  const banner = readFileSync('promo/banner.html', 'utf8');
  assert.match(banner, /Ești STREAMER și vrei un overlay personalizat\?/);
  assert.match(banner, /Îți faci overlay-ul tău în 2 minute pe kipzone\.ro/);
  assert.doesNotMatch(banner, /cu generatorul de pe kipzone\.ro/);
  assert.doesNotMatch(banner, /gratuit/);
  assert.doesNotMatch(banner, /15\s*€|Overlay Studio/);
  assert.match(banner, /1920×200/);
  assert.match(banner, /1080×300/);
  assert.match(banner, /layout=tall/);
  assert.match(banner, /show=20/);
  assert.match(banner, /every=300/);
  assert.match(banner, /loop=0/);
});
