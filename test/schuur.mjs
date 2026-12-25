// Loopt als bezoeker de groene schuur in, voert de koeien, aait een koe en de poes, zet de radio aan en loopt weer naar
// buiten. Beelden in werk/schuur_*.jpg.
//   node test/schuur.mjs            laptop
//   MOB=1 node test/schuur.mjs      telefoon      BEELD=0  zonder beelden
import path from 'path';
import assert from 'node:assert/strict';
import { browser, luister, server, WERK } from './gereedschap.mjs';
import {
  DEUR,
  HEK,
  KIJK,
  KOEIEN,
  MAAT,
  naarDorp,
  naarSchuur,
  POES,
  RADIO,
  Schuur,
  SPUL,
  vastIn,
} from '../src/schuur.js';

// ---- rekenen, zonder browser ----
{
  const [l, r] = naarSchuur(...naarDorp(7, -2));
  assert.ok(Math.hypot(l - 7, r + 2) < 1e-3);
  assert.ok(Math.abs(-Math.sin(KIJK) - DEUR.u[0]) < 1e-3);
  // het gangpad is vrij van de deur tot achterin, de spullen niet
  for (let l = -0.5; l < MAAT.diep - 0.4; l += 0.1)
    for (const r of [-1.6, 0, 1.6]) assert.ok(!vastIn(l, r), `vast op ${l}, ${r}`);
  for (const [n, [a, b, c, d]] of Object.entries(SPUL)) assert.ok(vastIn((a + b) / 2, (c + d) / 2), n);
  assert.ok(vastIn(8, HEK.r - 1) && vastIn(MAAT.diep + 0.1, 0) && vastIn(0, 4) && vastIn(8, 7.3));
  const K = new Schuur(),
    s = { vx: 0, vz: 0 },
    zet = (l, r) => ([s.x, s.z] = naarDorp(l, r)),
    wacht = (n) => {
      const uit = [];
      for (let i = 0; i < n * 60; i++) {
        const w = K.tik(1 / 60, s);
        if (w) uit.push(w);
      }
      return uit;
    };
  zet(-0.4, 0.5);
  assert.equal(K.tik(1 / 60, s), null, 'stilstaan voor de deur is geen bezoek');
  [s.vx, s.vz] = DEUR.u;
  assert.equal(K.tik(1 / 60, s), 'in');
  K.binnen = true;
  [s.vx, s.vz] = [0, 0];
  zet(KOEIEN[2].l, -1.5);
  assert.equal(K.doe(s.x, s.z), 'voer');
  assert.deepEqual(wacht(1.2), ['gevoerd']);
  wacht(4);
  assert.ok(
    K.koeien.every((k) => k.eet === 1),
    'niet elke koe eet',
  );
  assert.equal(K.doe(s.x, s.z), 'aai');
  wacht(1.5);
  assert.ok(K.koeien[2].eet < 0.2 && K.koeien[1].eet === 1, 'de geaaide koe kijkt op');
  wacht(60);
  assert.ok(K.voer === 0 || K.voer < 0.12);
  assert.equal(K.kan(s.x, s.z), 'voer');
  zet(RADIO[0], RADIO[1] - 1.2);
  assert.equal(K.doe(s.x, s.z), 'radio');
  assert.ok(K.radio);
  zet(POES[0] - 1.1, POES[1]);
  assert.equal(K.doe(s.x, s.z), 'poes');
  assert.equal(K.kan(s.x, s.z), null, 'de poes spint al');
  zet(0.4, 0);
  [s.vx, s.vz] = DEUR.u.map((q) => -q);
  assert.equal(K.tik(1 / 60, s), 'uit');
}
console.log('rekenen goed');

// ---- als bezoeker ----
const mob = !!process.env.MOB,
  metBeeld = process.env.BEELD !== '0',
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
    const naam = path.join(WERK, `schuur_${mob ? 'mob_' : ''}${n}.jpg`);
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
      binnen: __md.SB.binnen,
      zaal: !!__md.M.zaal,
      voer: __md.SB.K.voer,
      radio: __md.SB.K.radio,
      balen: __md.SB.beeld?.gebracht?.filter((q) => q.visible).length,
      x: __md.S.x,
      z: __md.S.z,
      knop: document.querySelector('#k_schuur').hidden ? null : document.querySelector('#k_schuur span').textContent,
      meld: document.querySelector('#melding').textContent,
    })),
  druk = async () => {
    await (mob ? p.tap('#k_schuur') : p.keyboard.press('e'));
    await stap(1);
  };
const [bx, bz] = naarDorp(-7, 0);
await p.goto(`${s.url}#${bx.toFixed(0)},${(-bz).toFixed(0)},17`);
await p.waitForFunction(() => window.__md, null, { timeout: 60000, polling: 100 });
await (mob ? p.tap('#loop') : p.click('#loop'));
await p.waitForTimeout(260);
await stap(2, false);
await p.waitForFunction(() => (__stap(1, true), __md.SB), null, { timeout: 60000, polling: 100 });
await zet(-5, 0, 0);
await stap(3);
assert.match((await lees()).meld, /groene deuren/);
await foto('buiten');
await zet(-1.6, 0, 0);
await loop(60);
let q = await lees();
assert.ok(q.binnen && q.zaal, 'je komt niet binnen');
assert.equal(q.balen, 0);
await foto('binnen');
await zet(KOEIEN[2].l + 0.3, -1.3, -Math.PI / 2, -0.2);
await stap(3);
assert.equal((await lees()).knop, 'Geef hooi');
await druk();
await stap(260);
q = await lees();
assert.ok(q.voer > 0.5);
assert.equal(q.knop, 'Aai de koe');
await druk();
await foto('koeien');
await zet(POES[0] - 1.1, POES[1] - 0.6, 0.5, -0.25);
await stap(3);
assert.equal((await lees()).knop, 'Aai de poes');
await druk();
assert.match((await lees()).meld, /Prrrr/);
await foto('poes');
await zet(RADIO[0], RADIO[1] - 1.3, Math.PI / 2);
await stap(3);
assert.equal((await lees()).knop, 'Radio');
await druk();
assert.ok((await lees()).radio);
await foto('werkbank');
// wat je uit het land haalt ligt vooraan
await p.evaluate(() => (__md.BK.B.binnen = 7));
await stap(2);
assert.equal((await lees()).balen, 7);
// zelf weer naar buiten lopen; de radio gaat uit
await zet(1.6, 0, Math.PI);
await loop(90);
q = await lees();
assert.ok(!q.binnen && !q.zaal && !q.radio && !q.knop && naarSchuur(q.x, q.z)[0] < -1, 'je komt niet buiten');
// weer naar binnen, en dan met de kaart weg
await zet(-1.6, 0, 0);
await loop(60);
assert.ok((await lees()).binnen);
await (mob ? p.tap('#k_kaart') : p.keyboard.press('m'));
await p.locator('#plekken button').nth(1).click();
await p.waitForFunction(() => !__md.SB.binnen, null, { timeout: 5000, polling: 50 });
await stap(3);
q = await lees();
assert.ok(!q.zaal && !q.knop && Math.hypot(...naarSchuur(q.x, q.z)) > 40, 'de kaart brengt je niet weg');
assert.deepEqual(fouten, []);
console.log('goed');
await b.close();
s.stop();
