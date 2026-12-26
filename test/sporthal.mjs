// Loopt als bezoeker de sporthal van De Vierstee in, gooit een ronde lang ballen in de basket en loopt weer naar buiten. Met
// beeld erachter komen er plaatjes in werk/sporthal_*.jpg.
//   node test/sporthal.mjs            laptop
//   MOB=1 node test/sporthal.mjs      telefoon
import path from 'path';
import assert from 'node:assert/strict';
import { browser, luister, server, WERK } from './gereedschap.mjs';
import { dorp } from './dorp.mjs';
import {
  BAL,
  DEUR,
  GROEN,
  KIJK,
  MAAT,
  naarDorp,
  naarHal,
  punten,
  RING,
  Sporthal,
  SPUL,
  vastIn,
} from '../src/sporthal.js';

/** kijkrichting van een plek naar de basket aan kant s */
const naarRing = (l, r, s) => {
  const [x, z] = naarDorp(l, r),
    [a, b] = naarDorp(RING.l, s * RING.r);
  return Math.atan2(-(a - x), -(b - z));
};
// ---- rekenen, zonder browser ----
{
  const [l, r] = naarHal(...naarDorp(7, -2));
  assert.ok(Math.hypot(l - 7, r + 2) < 1e-3);
  assert.ok(Math.abs(-Math.sin(KIJK) - DEUR.u[0]) < 1e-3);
  for (const [n, [a, b, c, d]] of Object.entries(SPUL)) assert.ok(vastIn((a + b) / 2, (c + d) / 2), n);
  assert.ok(vastIn(MAAT.diep, 0) && vastIn(0, 3) && vastIn(9, MAAT.half) && !vastIn(-0.5, 0) && !vastIn(9, 0));
  assert.deepEqual([punten(9.2, 7, 1), punten(9.2, 4, 1), punten(2.5, 11, 1), punten(9.2, -7, -1)], [2, 3, 3, 2]);
  // gooi vanaf een plek met de wijzer op m; geeft of hij raak is
  const worp = (l, r, m, mis = 0) => {
    const K = new Sporthal(),
      s = Math.sign(r) || 1,
      [x, z] = naarDorp(l, r);
    K.binnen = K.mikt = true;
    Object.defineProperty(K, 'wijzer', { value: m });
    K.gooi(x, z, naarRing(l, r, s) + mis, 1.68);
    let raak = false;
    for (let i = 0; i < 500; i++) {
      for (const w of K.tik(1 / 60, { x, z, vx: 0, vz: 0 })) raak ||= w[0] === 'raak';
      for (const b of K.ballen) {
        assert.ok(b.p.every(Number.isFinite) && b.p[1] >= BAL - 1e-6, 'de bal zakt door de vloer');
        assert.ok(b.p[0] > 0 && b.p[0] < MAAT.diep && Math.abs(b.p[2]) < MAAT.half, 'de bal vliegt door de muur');
      }
    }
    return raak;
  };
  // in het midden van de meter is het overal raak, aan de randen niet, en scheef kijken helpt niet
  for (const [l, r] of [
    [9.2, 9.6],
    [9.2, 7],
    [6, 5],
    [14, 8],
    [9.2, 4],
    [3, 11],
    [9.2, 0],
    [12, -6],
  ]) {
    assert.ok(worp(l, r, 0), `mis met een perfecte worp van ${l}, ${r}`);
    assert.ok(!worp(l, r, -0.9), `raak met een slappe worp van ${l}, ${r}`);
    for (const m of [-GROEN, -0.08, 0.08, GROEN]) assert.ok(worp(l, r, m), `mis in het groen van ${l}, ${r} op ${m}`);
  }
  assert.ok(!worp(6, 5, 1) && !worp(9.2, 4, 0, 0.6), 'elke worp is raak');
  // voor de echte ingang kun je lopen, en erachter zit de muur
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
    const naam = path.join(WERK, `sporthal_${mob ? 'mob_' : ''}${n}.jpg`);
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
      binnen: __md.SH.binnen,
      zaal: !!__md.M.zaal,
      ronde: __md.SH.K.ronde,
      best: __md.SH.K.best,
      x: __md.S.x,
      z: __md.S.z,
      knop: document.querySelector('#k_sporthal').hidden
        ? null
        : document.querySelector('#k_sporthal span').textContent,
      meld: document.querySelector('#melding').textContent,
    })),
  druk = async () => {
    await (mob ? p.tap('#k_sporthal') : p.keyboard.press('e'));
    await stap(1);
  };
const [bx, bz] = naarDorp(-7, 0);
await p.goto(`${s.url}#${bx.toFixed(0)},${(-bz).toFixed(0)},290`);
await p.waitForFunction(() => window.__md, null, { timeout: 60000, polling: 100 });
await (mob ? p.tap('#loop') : p.click('#loop'));
await p.waitForTimeout(260);
await stap(2, false);
await p.waitForFunction(() => (__stap(1, true), __md.SH), null, { timeout: 240000, polling: 100 });
await zet(-6, 0, 0);
await stap(3);
assert.match((await lees()).meld, /glazen deuren/);
await foto('buiten');
await zet(-2.6, 0, 0);
await loop(75);
let q = await lees();
assert.ok(q.binnen && q.zaal, 'je komt niet binnen');
await foto('binnen');
/** ga ergens staan en kijk naar de basket */
const bij = (l, r, h = 0.1) =>
    p.evaluate(
      ([x, z, k, h]) => {
        __md.S.zet(x, z, k);
        __md.S.hoogte = h;
      },
      [...naarDorp(l, r), naarRing(l, r, Math.sign(r)), h],
    ),
  mik = async (plaat) => {
    await stap(50);
    assert.equal((await lees()).knop, 'Mik');
    await druk();
    assert.equal(await p.isVisible('#worpmeter'), true);
    if (plaat) await foto('mik');
    // wacht tot de wijzer in het midden staat
    await p.evaluate(() => {
      for (let i = 0; i < 200 && !(__md.SH.K.wijzer > -0.12 && __md.SH.K.wijzer < 0.12); i++) __stap(1, true);
    });
    assert.equal((await lees()).knop, 'Gooi!');
  };
await bij(6, 6);
await mik(true);
await druk();
await stap(130);
q = await lees();
assert.equal(q.ronde.punten, 2);
assert.match(q.meld, /Twee punten/);
await bij(9.2, 4);
await mik();
await druk();
await stap(45);
await foto('worp');
await stap(80);
q = await lees();
assert.deepEqual([q.ronde.punten, q.ronde.raak, q.ronde.worpen], [5, 2, 2]);
// de ronde loopt af en je record blijft bewaard
await stap(60 * 60);
q = await lees();
assert.ok(!q.ronde && q.best === 5, 'de ronde stopt niet');
assert.match(q.meld, /nieuw record/);
assert.equal(await p.evaluate(() => localStorage.getItem('md_basket')), '5');
if (metBeeld) {
  await zet(3, -9, 0.6, 0.08);
  await foto('hal');
  await zet(9, 4, 0, 0.12);
  await foto('score');
  await bij(9.2, -8.6, 0.35);
  await foto('ring');
}
// zelf weer naar buiten lopen
await zet(1.6, 0, Math.PI);
await loop(110);
q = await lees();
assert.ok(!q.binnen && !q.zaal && !q.knop && naarHal(q.x, q.z)[0] < -1, 'je komt niet buiten');
assert.equal(await p.isVisible('#worpmeter'), false);
// weer naar binnen, en dan met de kaart weg
await zet(-2.6, 0, 0);
await loop(75);
assert.ok((await lees()).binnen);
await (mob ? p.tap('#k_kaart') : p.keyboard.press('m'));
await p.locator('#plekken button').nth(1).click();
await p.waitForFunction(() => !__md.SH.binnen, null, { timeout: 5000, polling: 50 });
await stap(3);
q = await lees();
assert.ok(!q.zaal && !q.knop && Math.hypot(...naarHal(q.x, q.z)) > 40, 'de kaart brengt je niet weg');
assert.deepEqual(fouten, []);
console.log('goed');
await b.close();
s.stop();
