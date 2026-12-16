import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { V2_PRESETS, clientDesignToken, compactDesignUrl, decodeClientDesign, decodeCompact, decodeDesign, decodeOrder, designCode, encodeCompact, encodeDesign, encodeOrder, normalizeVisual, priceLabel, publicStudioUrl, summaryRows, visualForCleanLink } from '../studio/schema.js';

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
  assert.equal(priceLabel(), '15,00 €');
  assert.equal(priceLabel({ intro: true }), '15,00 €');
  const withLogo = normalizeVisual(2, { logo: { dataUrl: 'data:image/png;base64,aaaa', opacity: 0.2, x: 0.2, y: 0.7, size: 120 } });
  const shared = decodeDesign(encodeDesign(withLogo));
  assert.equal(shared.logo.dataUrl, '');
  assert.equal(shared.logo.pending, true);
  assert.equal(shared.logo.opacity, 0.2);
  assert.equal(shared.logo.x, 0.2);
  assert.equal(shared.logo.y, 0.7);
  assert.equal(shared.logo.size, 120);
  assert.equal(decodeDesign('nu'), null);
});

test('linkul scurt ?c= păstrează doar diferențele și se deschide și varianta veche', async () => {
  const changed = normalizeVisual(2, {
    brand: 'NOVA',
    font: 'teko',
    webcam: false,
    textMode: 'scroll',
    c1: '#ffd34f',
    c2: '#ffd34f',
    c3: '#ff9b35',
    bg: '#080a0b',
    texts: ['SALUT']
  });
  const code = await encodeCompact(changed);
  const back = await decodeCompact(code);
  assert.equal(back.brand, 'NOVA');
  assert.equal(back.font, 'teko');
  assert.equal(back.webcam, false);
  assert.equal(back.textMode, 'scroll');
  assert.equal(back.c2, '#ffd34f');
  assert.deepEqual(back.texts, ['SALUT']);
  assert.equal(back.suffix, '.RO');
  assert.equal(normalizeVisual(2, { suffix: '' }).suffix, '');
  assert.equal(normalizeVisual(2, { suffix: '   ' }).suffix, '');
  const bare = await decodeCompact(await encodeCompact(normalizeVisual(2, { brand: 'NOVA', suffix: '' })));
  assert.equal(bare.brand, 'NOVA');
  assert.equal(bare.suffix, '');
  assert.equal(decodeDesign(encodeDesign(normalizeVisual(2, { brand: 'NOVA', suffix: '' }))).suffix, '');
  const plain = await encodeCompact(normalizeVisual(2, {}));
  assert.ok(plain.length < code.length || plain.length < 40);
  const legacy = encodeDesign(changed);
  const fromOld = decodeDesign(legacy);
  assert.equal(fromOld.brand, 'NOVA');
  assert.equal(await decodeCompact('@@@'), null);
  assert.match(designCode(changed), /^KZ-[A-Z2-9]{4}$/);
  assert.equal(publicStudioUrl('https://raw.githack.com/user/overlay-shop/main/index.html'), 'https://pauncatalin-cmd.github.io/overlay-shop/');
  assert.equal(publicStudioUrl('http://127.0.0.1:8787/'), 'https://pauncatalin-cmd.github.io/overlay-shop/');
  const onHost = publicStudioUrl('https://pauncatalin-cmd.github.io/overlay-shop/index.html?d=vechi');
  assert.equal(onHost, 'https://pauncatalin-cmd.github.io/overlay-shop/index.html');
  const oldUrl = `https://pauncatalin-cmd.github.io/overlay-shop/?d=${legacy}`;
  const nextUrl = await compactDesignUrl(changed, 'https://rawcdn.githack.com/pauncatalin-cmd/overlay-shop/main/');
  assert.match(nextUrl, /^https:\/\/pauncatalin-cmd\.github\.io\/overlay-shop\/\?c=/);
  assert.ok(nextUrl.length < oldUrl.length);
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
  assert.doesNotMatch(html, /class="wm"|class="preview-mark"|<span>WATERMARK<\/span>/);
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
    logo: { dataUrl: `data:image/png;base64,${'a'.repeat(80)}`, x: 0.3, y: 0.6, size: 140 }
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
  assert.match(html, /"x":0\.3/);
  assert.doesNotMatch(html, /"scenes"|Starting soon|backdrop/);
  assert.match(html, /NOVA/);
});

test('preview-urile publice au emblema și un PREVIEW diagonal, fără grilă', () => {
  const source = readFileSync('v2/overlay.html', 'utf8');
  assert.match(source, /data-public-preview="1"/);
  assert.match(source, /kip-emblem\.png/);
  assert.match(source, /WATERMARK/);
  assert.match(source, /class="preview-mark"/);
  assert.match(source, /<span>PREVIEW<\/span>/);
  const css = readFileSync('v2/live.css', 'utf8');
  const js = readFileSync('v2/live.js', 'utf8');
  assert.match(css, /rgba\(246,243,233,\.16\)/);
  assert.match(css, /rotate\(-28deg\)/);
  assert.match(css, /128px/);
  assert.doesNotMatch(css, /background-repeat|KIPZONE\.RO/);
  assert.match(js, /fillText\('PREVIEW', 0, 0\)/);
  assert.match(js, /rgba\(246,243,233,0\.16\)/);
  assert.match(js, /-28 \* Math\.PI \/ 180/);
  assert.doesNotMatch(js, /KIPZONE\.RO · PREVIEW|fillText\('WATERMARK'|for \(let/);
  assert.doesNotMatch(js, /searchParams/);
});

test('linkul ?c= sau doar codul se citește cu decodorul din studio și se semnează fără Upstash', async () => {
  const { storeKind } = await import('../lib/order-store.js');
  assert.equal(storeKind(), 'off');
  const visual = normalizeVisual(2, { brand: 'NOVA', texts: ['SALUT'], webcam: false, font: 'teko' });
  const pageUrl = await compactDesignUrl(visual, 'https://raw.githack.com/pauncatalin-cmd/overlay-shop/main/');
  assert.equal(clientDesignToken('https://pauncatalin-cmd.github.io/overlay-shop/'), null);
  assert.equal(clientDesignToken(''), null);
  const fromUrl = await decodeClientDesign(`vezi ${pageUrl}`);
  const bare = clientDesignToken(pageUrl);
  assert.equal(bare.kind, 'c');
  const fromBare = await decodeClientDesign(bare.value);
  assert.equal(fromUrl.brand, 'NOVA');
  assert.equal(fromBare.brand, 'NOVA');
  assert.equal(fromBare.webcam, false);
  assert.equal(fromBare.font, 'teko');
  assert.equal(await decodeClientDesign('@@@'), null);
  const legacy = encodeDesign(visual);
  const fromOld = await decodeClientDesign(`https://pauncatalin-cmd.github.io/overlay-shop/?d=${legacy}`);
  assert.equal(fromOld.brand, 'NOVA');

  const logo = `data:image/png;base64,${'a'.repeat(80)}`;
  const withLogo = visualForCleanLink(fromBare, logo);
  assert.equal(withLogo.logo.dataUrl, logo);
  assert.equal(withLogo.logo.pending, false);
  const huge = visualForCleanLink(fromBare, `data:image/png;base64,${'A'.repeat(20000)}`);
  assert.equal(huge.logo.dataUrl, '');
  assert.equal(huge.logo.pending, true);

  const response = await handle(new Request('http://overlay.test/api/studio?route=sign', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ password: 'test-admin-password', order: encodeOrder(2, withLogo, {}) })
  }));
  assert.equal(response.status, 200);
  const signed = await response.json();
  assert.match(signed.url, /route=overlay/);
  const page = await handle(new Request(signed.url));
  const html = await page.text();
  assert.equal(page.status, 200);
  assert.match(html, /NOVA/);
  assert.match(html, /data:image\/png;base64,a{80}/);
  assert.doesNotMatch(html, /class="wm"|class="preview-mark"|<span>WATERMARK<\/span>/);
});

test('pagina /admin/ are caseta de link și README-ul spune cum se publică', () => {
  const admin = readFileSync('admin/index.html', 'utf8');
  assert.match(admin, /<h2>Lipește linkul clientului<\/h2>/);
  assert.match(admin, /id="client-make"/);
  assert.match(admin, /Generează link curat/);
  assert.match(admin, /Logo \(opțional\)/);
  assert.match(admin, /id="client-copy"/);
  assert.match(admin, /Copiază linkul/);
  assert.match(admin, /decodeClientDesign/);
  assert.match(admin, /visualForCleanLink/);
  assert.match(admin, /encodeOrder/);
  assert.match(admin, /api\/studio/);
  assert.match(admin, /Nu am putut citi linkul\. Lipește adresa cu \?c= sau doar valoarea c\./);
  assert.match(admin, /Logo-ul nu încape în linkul curat/);
  const readme = readFileSync('README.md', 'utf8');
  assert.match(readme, /\/admin\//);
  assert.match(readme, /OVERLAY_SIGNING_SECRET/);
  assert.match(readme, /ADMIN_PASSWORD/);
  assert.match(readme, /OVERLAY_PUBLIC_ORIGIN/);
  assert.match(readme, /UPSTASH_REDIS_REST_URL/);
  assert.match(readme, /UPSTASH_REDIS_REST_TOKEN/);
  assert.match(readme, /Other/);
  assert.doesNotMatch(readme, /OVERLAY_SIGNING_SECRET\s*[:=]\s*\S+/);
  assert.doesNotMatch(admin, /OVERLAY_SIGNING_SECRET\s*[:=]\s*['"][^'"]+['"]/);
});
