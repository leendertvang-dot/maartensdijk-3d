// Loopt als bezoeker de brandweerkazerne in, luidt het alarm, trekt het pak aan, blust het oefenhuis en loopt weer naar buiten.
// Met beeld erachter komen er plaatjes in werk/brandweer_*.jpg.
//   node test/brandweer.mjs            laptop
//   MOB=1 node test/brandweer.mjs      telefoon
import path from 'path';
import assert from 'node:assert/strict';
import { browser, luister, server, WERK } from './gereedschap.mjs';
import { dorp } from './dorp.mjs';
import {
  Brandweer,
  DEUR,
  HUIS,
  KIJK,
  MAAT,
  naarDorp,
  naarHal,
  PLEK,
  RAMEN,
  SPUL,
  STRAAL,
  vastIn,
} from '../src/brandweer.js';

/** kijkrichting en hoogte om van een plek raam i te raken: het water zakt onderweg */
const mikOp = (l, r, i) => {
  const [a, b] = RAMEN[i],
    [x, z] = naarDorp(l, r),
    [tx, tz] = naarDorp(HUIS.l, a),
    ver = Math.hypot(HUIS.l - l, a - r);
  return {
    x,
    z,
    kijk: Math.atan2(-(tx - x), -(tz - z)),
    hoogte: Math.atan2(b + 4.9 * (ver / STRAAL) ** 2 - 1.68, ver),
  };
};
// ---- rekenen, zonder browser ----
{
  const [l, r] = naarHal(...naarDorp(7, -2));
  assert.ok(Math.hypot(l - 7, r + 2) < 1e-3);
  assert.ok(Math.abs(-Math.sin(KIJK) - DEUR.u[0]) < 1e-3);
  for (const [n, [a, b, c, d]] of Object.entries(SPUL)) assert.ok(vastIn((a + b) / 2, (c + d) / 2), n);
  assert.ok(vastIn(MAAT.diep, 2) && vastIn(0, 3) && vastIn(5, -MAAT.half) && !vastIn(-0.5, 0) && !vastIn(6, -1));
  // je kunt overal bij, zonder door iets heen te lopen
  const vak = 0.2,
    gezien = new Set(),
    rij = [[1.4, 0]];
  while (rij.length) {
    const [a, b] = rij.pop(),
      s = `${Math.round(a / vak)},${Math.round(b / vak)}`;
    if (gezien.has(s) || vastIn(a, b) || a < 0.3) continue;
    gezien.add(s);
    rij.push([a + vak, b], [a - vak, b], [a, b + vak], [a, b - vak]);
  }
  for (const [n, [a, b, d]] of Object.entries(PLEK))
    assert.ok(
      [...gezien].some((s) => {
        const [q, w] = s.split(',').map((e) => e * vak);
        return Math.hypot(q - a, w - b) < d - 0.4;
      }),
      `je kunt niet bij: ${n}`,
    );
  const doe = (K, w) => {
    const [a, b] = PLEK[w];
    return K.doe(...naarDorp(a, b));
  };
  const begin = () => {
    const K = new Brandweer();
    K.binnen = true;
    assert.equal(doe(K, 'pak'), null, 'zonder alarm geen pak');
    for (const w of ['alarm', 'pak', 'slang']) assert.equal(doe(K, w), w);
    return K;
  };
  // van vier plekken is het te blussen, en niet in een tel
  for (const [l, r] of [
    [4, -2],
    [6.5, -1],
    [8.5, -3],
    [2.5, 0],
  ]) {
    const K = begin();
    let tel = 0,
      klaar = null;
    K.doe(0, 0);
    while (!klaar && tel < 40 * 60) {
      const i = K.vuur.findIndex((v) => v.k > 0);
      klaar = K.tik(1 / 60, { ...mikOp(l, r, Math.max(0, i)), vx: 0, vz: 0, oog: 1.68 }).find((w) => w[0] === 'klaar');
      tel++;
      assert.ok(K.druppels.length < 260, 'te veel druppels');
    }
    assert.ok(klaar && tel > 200, `blussen van ${l}, ${r} duurt ${tel} beelden`);
    assert.ok(klaar[2] && K.best === klaar[1] && K.fase === 'rust' && !K.branden);
  }
  // ernaast spuiten helpt niet, en het vuur groeit weer aan
  const K = begin();
  K.doe(0, 0);
  const s = { ...mikOp(6, -1, 2), vx: 0, vz: 0, oog: 1.68 };
  for (let i = 0; i < 40; i++) K.tik(1 / 60, s);
  const half = K.vuur[2].k;
  assert.ok(half > 0 && half < 0.7, 'het vuur wordt niet zwakker');
  for (let i = 0; i < 300; i++) K.tik(1 / 60, { ...s, kijk: s.kijk + 2 });
  assert.ok(K.vuur[2].k > half + 0.2 && K.branden === 6 && K.vuur.every((v) => v.k <= 1));
  // voor de echte deur kun je lopen
  const M = dorp();
  for (const l of [-4, -3, -2, -1]) assert.ok(!M.vast(...naarDorp(l, 0), 0), `buiten vast op ${l}`);
  assert.ok(M.vast(...naarDorp(0.6, 0), 0));
}
console.log('rekenen goed');

// ---- als bezoeker ----
const mob = !!process.env.MOB,
  metBeeld = process.argv.includes('beeld'),
  s = await server(),
  b = await browser(),
  p = await (
    await b.newContext(
      mob
        ? { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true }
        : { viewport: { width: 960, height: 540 } },
    )
  ).newPage(),
  fouten = [];
p.on('pageerror', (e) => fouten.push(e.message));
p.on('console', (m) => /THREE.*(Shader|Program)|ERROR:/.test(m.text()) && fouten.push(m.text().slice(0, 900)));
luister(p);
await p.addInitScript(() => {
  window.requestAnimationFrame = (f) => {
    window.__f = f;
    return 1;
  };
  window.__stap = (n, blind) => {
    const { M } = window.__md,
      teken = M.teken;
    if (blind) M.teken = () => {};
    window.__t ??= performance.now() + 1e4;
    for (let i = 0; i < n; i++) window.__f?.((window.__t += 1000 / 60));
    M.teken = teken;
  };
  try {
    localStorage.setItem('md_kw', '"laag"');
    localStorage.setItem('md_geluid', 'true');
  } catch {}
});
const stap = (n, blind = true) => p.evaluate(([n, b]) => __stap(n, b), [n, blind]),
  foto = async (n) => {
    // ook zonder foto's een keer tekenen: zo valt een kapotte shader op
    await stap(metBeeld ? 10 : 1, false);
    if (!metBeeld) return;
    await p.evaluate(() => __md.M.R.getContext().finish());
    const naam = path.join(WERK, `brandweer_${mob ? 'mob_' : ''}${n}.jpg`);
    await p.screenshot({ path: naam, quality: 90, type: 'jpeg', timeout: 120000 });
  },
  zet = (l, r, k, h = 0) =>
    p.evaluate(
      ([x, z, k, h]) => {
        __md.S.zet(x, z, k);
        __md.S.hoogte = h;
      },
      [...naarDorp(l, r), KIJK - k, h],
    ),
  loop = async (n) => {
    await p.evaluate(() => (__md.S.t.v = 1));
    await stap(n);
    await p.evaluate(() => (__md.S.t.v = 0));
  },
  lees = () =>
    p.evaluate(() => ({
      binnen: __md.BW.binnen,
      zaal: !!__md.M.zaal,
      fase: __md.BW.K.fase,
      best: __md.BW.K.best,
      x: __md.S.x,
      z: __md.S.z,
      knop: document.querySelector('#k_brandweer').hidden
        ? null
        : document.querySelector('#k_brandweer span').textContent,
      meld: document.querySelector('#melding').textContent,
    })),
  druk = async () => {
    await (mob ? p.tap('#k_brandweer') : p.keyboard.press('e'));
    await stap(1);
  };
const [bx, bz] = naarDorp(-6, 0);
await p.goto(`${s.url}#${bx.toFixed(0)},${(-bz).toFixed(0)},112`);
await p.waitForFunction(() => window.__md, null, { timeout: 60000, polling: 100 });
await (mob ? p.tap('#loop') : p.click('#loop'));
await p.waitForTimeout(260);
await stap(2, false);
await p.waitForFunction(() => (__stap(1, true), __md.BW), null, { timeout: 240000, polling: 100 });
await zet(-5, 0, 0);
await stap(3);
assert.match((await lees()).meld, /witte deur/);
await foto('buiten');
await zet(-2.6, 0, 0);
await loop(75);
let q = await lees();
assert.ok(q.binnen && q.zaal, 'je komt niet binnen');
await foto('binnen');
/** ga bij iets staan en druk op de knop */
const doe = async (l, r, k, tekst) => {
  await zet(l, r, k);
  await stap(3);
  assert.equal((await lees()).knop, tekst);
  await druk();
};
await zet(2.5, -1.5, 2.6);
await foto('alarm');
await doe(1.1, -2.6, Math.PI, 'Luid het alarm');
await zet(3, -1.8, -0.9);
await foto('kapstok');
await doe(4.4, -4, -Math.PI / 2, 'Trek je pak aan');
await zet(5.4, -1.4, 0.9);
await foto('wagen');
await doe(6.7, 0.9, Math.PI / 2, 'Pak de slang');
const mik = (i, l = 5.6, r = -1.6) =>
  p.evaluate(
    (s) => {
      __md.S.zet(s.x, s.z, s.kijk);
      __md.S.hoogte = s.hoogte;
    },
    mikOp(l, r, i),
  );
await mik(2);
await stap(20);
await foto('vuur');
assert.equal((await lees()).knop, 'Water aan');
await druk();
await stap(40);
await foto('blussen');
for (let i = 0; i < 40; i++) {
  const nu = await p.evaluate(() => __md.BW.K.vuur.findIndex((v) => v.k > 0));
  if (nu < 0) break;
  await mik(nu);
  await stap(30);
  if (i === 3) await foto('stoom');
}
q = await lees();
assert.equal(q.fase, 'rust');
assert.ok(q.best > 3, 'geen tijd');
assert.match(q.meld, /snelste tijd/);
assert.equal(Number(await p.evaluate(() => localStorage.getItem('md_brandweer'))), q.best);
if (metBeeld) {
  await stap(80);
  await zet(9.4, -4.6, 2.5, 0.05);
  await foto('hal');
  await zet(1.2, -4.6, 0.75, 0);
  await foto('klaar');
}
// zelf weer naar buiten lopen
await zet(1.6, 0, Math.PI);
await loop(110);
q = await lees();
assert.ok(!q.binnen && !q.zaal && !q.knop && naarHal(q.x, q.z)[0] < -1, 'je komt niet buiten');
// weer naar binnen, en dan met de kaart weg
await zet(-2.6, 0, 0);
await loop(75);
assert.ok((await lees()).binnen);
await (mob ? p.tap('#k_kaart') : p.keyboard.press('m'));
await p.locator('#plekken button').nth(1).click();
await p.waitForFunction(() => !__md.BW.binnen, null, { timeout: 5000, polling: 50 });
await stap(3);
q = await lees();
assert.ok(!q.zaal && !q.knop && Math.hypot(...naarHal(q.x, q.z)) > 40, 'de kaart brengt je niet weg');
assert.deepEqual(fouten, []);
console.log('goed');
await b.close();
s.stop();
