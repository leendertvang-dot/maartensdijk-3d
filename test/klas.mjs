// Loopt als bezoeker het klaslokaal in, maakt de rekenles op het bord, luidt de bel, draait aan de wereldbol, voert de vissen
// en loopt weer naar buiten. Met beeld erachter komen er plaatjes in werk/klas_*.jpg.
//   node test/klas.mjs            laptop
//   MOB=1 node test/klas.mjs      telefoon
import path from 'path';
import assert from 'node:assert/strict';
import { browser, luister, server, WERK } from './gereedschap.mjs';
import { dorp } from './dorp.mjs';
import {
  AANTAL,
  BEL,
  BOL,
  BORD,
  cijfer,
  DEUR,
  KIJK,
  Klas,
  MAAT,
  naarDorp,
  naarKlas,
  som,
  SPUL,
  TAFELS,
  vastIn,
  VIS,
} from '../src/klas.js';

// ---- rekenen, zonder browser ----
{
  const [l, r] = naarKlas(...naarDorp(7, -2));
  assert.ok(Math.hypot(l - 7, r + 2) < 1e-3);
  assert.ok(Math.abs(-Math.sin(KIJK) - DEUR.u[0]) < 1e-3);
  for (const [n, [a, b, c, d]] of Object.entries(SPUL)) assert.ok(vastIn((a + b) / 2, (c + d) / 2), n);
  assert.ok(
    vastIn(MAAT.diep, 0) && vastIn(0, 3) && vastIn(4, MAAT.links) && vastIn(4, MAAT.rechts) && !vastIn(-0.5, 0),
  );
  // vanaf de deur kom je overal: bij het bord, de bel, de wereldbol, de vissen en achter elke tafel
  const S = 0.1,
    gezien = new Set(['5,0']),
    rij = [[5, 0]];
  while (rij.length) {
    const [i, j] = rij.pop();
    for (const [a, b] of [
      [i + 1, j],
      [i - 1, j],
      [i, j + 1],
      [i, j - 1],
    ]) {
      const k = a + ',' + b;
      if (a < 3 || gezien.has(k) || vastIn(a * S, b * S)) continue;
      gezien.add(k);
      rij.push([a, b]);
    }
  }
  const plekken = [...gezien].map((k) => k.split(',').map((q) => q * S)),
    K = new Klas();
  K.binnen = true;
  for (const wat of ['bel', 'bol', 'vis', 'begin'])
    assert.ok(
      plekken.filter(([l, r]) => K.kan(...naarDorp(l, r))?.[0] === wat).length > 30,
      `${wat}: niet te bereiken`,
    );
  for (const [l, r] of TAFELS)
    assert.ok(
      plekken.some(([a, b]) => Math.hypot(a - l - 0.65, b - r - 1.2) < 0.4),
      'geen pad achter een tafel',
    );
  // elke som klopt en heeft drie verschillende antwoorden
  for (let i = 0; i < 4000; i++) {
    const q = som(i % AANTAL),
      [a, op, b] = q.tekst.split(' '),
      uit = { '+': +a + +b, '−': a - b, '×': a * b, ':': a / b }[op];
    assert.equal(uit, q.goed, q.tekst);
    assert.ok(new Set(q.keus).size === 3 && q.keus.includes(q.goed) && q.keus.every((k) => k > 0), q.tekst);
  }
  assert.deepEqual([0, 4, AANTAL].map(cijfer), [1, 6, 10]);
  // de deur in het dorp: ervoor kun je lopen, en erachter zit de muur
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
    const naam = path.join(WERK, `klas_${mob ? 'mob_' : ''}${n}.jpg`);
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
      binnen: __md.KL.binnen,
      zaal: !!__md.M.zaal,
      les: __md.KL.K.les,
      voer: __md.KL.K.voer,
      x: __md.S.x,
      z: __md.S.z,
      knop: document.querySelector('#k_klas').hidden ? null : document.querySelector('#k_klas span').textContent,
      meld: document.querySelector('#melding').textContent,
    })),
  druk = async () => {
    await (mob ? p.tap('#k_klas') : p.keyboard.press('e'));
    await stap(1);
  };
const [bx, bz] = naarDorp(-7, 0);
await p.goto(`${s.url}#${bx.toFixed(0)},${(-bz).toFixed(0)},90`);
await p.waitForFunction(() => window.__md, null, { timeout: 60000, polling: 100 });
await (mob ? p.tap('#loop') : p.click('#loop'));
await p.waitForTimeout(260);
await stap(2, false);
await p.waitForFunction(() => (__stap(1, true), __md.KL), null, { timeout: 240000, polling: 100 });
await zet(-6, 0, 0);
await stap(3);
assert.match((await lees()).meld, /deur van de klas/);
await foto('buiten');
await zet(-2.4, 0, 0);
await loop(70);
let q = await lees();
assert.ok(q.binnen && q.zaal, 'je komt niet binnen');
await foto('binnen');
// de les: een keer expres fout, de rest goed
const LINKS = -Math.PI / 2;
await zet(4.1, -0.3, LINKS);
await stap(3);
assert.equal((await lees()).knop, 'Begin met de les');
await druk();
for (let i = 0; i < AANTAL; i++) {
  const { som: v } = (await lees()).les,
    k = v.keus.findIndex((a) => (a === v.goed) === i > 0);
  await zet(BORD[0] + ((BORD[1] - BORD[0]) * (k + 0.5)) / 3, -0.5, LINKS);
  await stap(2);
  assert.equal((await lees()).knop, `Kies ${v.keus[k]}`);
  if (i === 1) {
    await zet(4.1, 0.6, LINKS);
    await foto('som');
    await zet(BORD[0] + ((BORD[1] - BORD[0]) * (k + 0.5)) / 3, -0.5, LINKS);
    await stap(2);
  }
  await druk();
  assert.equal((await lees()).knop, null, 'je kunt niet twee keer kiezen');
  await stap(i ? 60 : 130);
}
q = await lees();
assert.equal(q.les.staat, 'klaar');
assert.equal(q.les.goed, AANTAL - 1);
assert.match(q.meld, /Goed gedaan, een 9/);
await foto('rapport');
await zet(BEL[0] - 0.2, BEL[1] + 0.95, LINKS, -0.35);
await stap(3);
assert.equal((await lees()).knop, 'Luid de bel');
await druk();
await foto('bel');
await zet(BOL[0], BOL[1] - 1, -LINKS, -0.2);
await stap(3);
assert.equal((await lees()).knop, 'Draai aan de wereldbol');
await druk();
await foto('bol');
await zet(VIS[0], VIS[1] - 1, -LINKS, -0.3);
await stap(3);
assert.equal((await lees()).knop, 'Voer de vissen');
await druk();
await stap(150);
assert.ok((await lees()).voer > 5);
await foto('vis');
if (metBeeld) {
  await zet(1, 7.3, LINKS + 0.6, -0.06);
  await foto('klas');
  await zet(5.2, 0.9, -LINKS - 0.6, -0.08);
  await foto('kasten');
}
// zelf weer naar buiten lopen
await zet(1.2, 0, Math.PI);
await loop(90);
q = await lees();
assert.ok(!q.binnen && !q.zaal && !q.knop && naarKlas(q.x, q.z)[0] < -1, 'je komt niet buiten');
// weer naar binnen, en dan met de kaart weg
await zet(-2.4, 0, 0);
await loop(70);
assert.ok((await lees()).binnen);
await (mob ? p.tap('#k_kaart') : p.keyboard.press('m'));
await p.locator('#plekken button').nth(1).click();
await p.waitForFunction(() => !__md.KL.binnen, null, { timeout: 5000, polling: 50 });
await stap(3);
q = await lees();
assert.ok(!q.zaal && !q.knop && Math.hypot(...naarKlas(q.x, q.z)) > 40, 'de kaart brengt je niet weg');
assert.deepEqual(fouten, []);
console.log('goed');
await b.close();
s.stop();
