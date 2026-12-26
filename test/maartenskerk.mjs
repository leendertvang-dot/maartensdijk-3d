// Loopt als bezoeker de Sint-Maartenskerk in, steekt de kaarsjes aan, luidt de klok, pakt een lampion en loopt weer naar buiten.
// Met beeld erachter komen er plaatjes in werk/maarten_*.jpg.
//   node test/maartenskerk.mjs            laptop
//   MOB=1 node test/maartenskerk.mjs      telefoon
import path from 'path';
import assert from 'node:assert/strict';
import { browser, luister, server, WERK } from './gereedschap.mjs';
import { dorp } from './dorp.mjs';
import {
  APO,
  BUITEN,
  DEUR,
  GENOEG,
  HOEK,
  KAARSEN,
  KIJK,
  Maartenskerk,
  MAAT,
  naarDorp,
  naarKerk,
  PLEK,
  SPUL,
  vastIn,
} from '../src/maartenskerk.js';

// ---- rekenen, zonder browser ----
{
  const [l, r] = naarKerk(...naarDorp(7, -2));
  assert.ok(Math.hypot(l - 7, r + 2) < 1e-3);
  assert.ok(Math.abs(-Math.sin(KIJK) - DEUR.u[0]) < 1e-3);
  for (const [n, [a, b, c, d]] of Object.entries(SPUL)) {
    assert.ok(vastIn((a + b) / 2, (c + d) / 2), n);
    // alles staat binnen de vijf muren
    for (const [q, w] of [
      [a, c],
      [a, d],
      [b, c],
      [b, d],
    ])
      assert.ok(
        BUITEN.every(([e, f]) => (q - MAAT.midden) * e + w * f < APO),
        `${n} steekt door de muur`,
      );
  }
  for (const [a, b] of HOEK) assert.ok(vastIn(a, b));
  assert.ok(vastIn(0, 2) && vastIn(3, MAAT.half) && !vastIn(-0.5, 0) && !vastIn(7, 0) && !vastIn(18, 0));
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
  // de klok: op het goede moment trekken helpt, ertegenin niet, en vanzelf komt hij weer tot rust
  const luid = (wanneer, tel = 60 * 60) => {
    const K = new Maartenskerk(),
      [x, z] = naarDorp(PLEK.touw[0] + 0.5, PLEK.touw[1] + 0.6),
      s = { x, z, vx: 0, vz: 0 };
    K.binnen = true;
    let slagen = 0,
      klaar = 0;
    for (let i = 0; i < tel; i++) {
      if (wanneer(K, i)) assert.equal(K.doe(x, z), 'touw');
      for (const w of K.tik(1 / 60, s)) {
        assert.ok(w[0] === 'slag' && w[1] > 0 && w[1] <= 1);
        slagen++;
        if (w[2] === GENOEG) klaar ||= i;
      }
      assert.ok(Math.abs(K.hoek) < 1.2 && Number.isFinite(K.vaart));
    }
    return { K, slagen, klaar, s };
  };
  const goed = luid((K) => K.trok > 1 && K.raak);
  assert.ok(goed.klaar > 8 * 60 && goed.klaar < 30 * 60, `luiden duurt ${goed.klaar} beelden`);
  assert.equal(luid((K) => K.trok > 0.5 && !K.raak).slagen, 0, 'ertegenin trekken luidt de klok');
  assert.equal(luid((K, i) => i === 5).slagen, 0, 'een ruk is te weinig');
  for (let i = 0; i < 60 * 120; i++) goed.K.tik(1 / 60, goed.s);
  assert.ok(Math.abs(goed.K.hoek) < 0.06 && goed.K.slagen === 0, 'de klok komt niet tot rust');
  // voor de deur kun je lopen, erachter staat de echte muur
  const M = dorp();
  for (const q of [-4, -3, -2, -1]) assert.ok(!M.vast(...naarDorp(q, 0), 0), `buiten vast op ${q}`);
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
    const naam = path.join(WERK, `maarten_${mob ? 'mob_' : ''}${n}.jpg`);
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
      binnen: __md.MK.binnen,
      zaal: !!__md.M.zaal,
      kaarsen: __md.MK.K.kaarsen,
      lampion: __md.MK.K.lampion,
      slagen: __md.MK.K.slagen,
      x: __md.S.x,
      z: __md.S.z,
      knop: document.querySelector('#k_maarten').hidden ? null : document.querySelector('#k_maarten span').textContent,
      meld: document.querySelector('#melding').textContent,
    })),
  druk = async () => {
    await (mob ? p.tap('#k_maarten') : p.keyboard.press('e'));
    await stap(1);
  };
const [bx, bz] = naarDorp(-6, 0);
await p.goto(`${s.url}#${bx.toFixed(0)},${(-bz).toFixed(0)},270`);
await p.waitForFunction(() => window.__md, null, { timeout: 60000, polling: 100 });
await (mob ? p.tap('#loop') : p.click('#loop'));
await p.waitForTimeout(260);
await stap(2, false);
await p.waitForFunction(() => (__stap(1, true), __md.MK), null, { timeout: 240000, polling: 100 });
await zet(-6, 0, 0);
await stap(3);
assert.match((await lees()).meld, /Sint-Maartenskerk is open/);
await foto('buiten');
await zet(-2.6, 0, 0);
await loop(75);
let q = await lees();
assert.ok(q.binnen && q.zaal, 'je komt niet binnen');
if (metBeeld) await stap(60);
await foto('binnen');
/** ga bij iets staan en kijk of de knop klopt */
const bij = async (l, r, k, tekst) => {
  await zet(l, r, k);
  await stap(3);
  assert.equal((await lees()).knop, tekst);
};
await zet(6.6, 0, 0, 0.05);
await foto('zaal');
await bij(12.9, -6.9, -Math.PI / 2 - 0.2, 'Steek een kaarsje aan');
for (let i = 0; i < 5; i++) await druk();
assert.equal((await lees()).kaarsen, 5);
await zet(12.9, -6.5, -Math.PI / 2 - 0.2, -0.28);
await foto('kaarsen');
await bij(12.9, -6.9, -Math.PI / 2 - 0.2, 'Steek een kaarsje aan');
for (let i = 5; i < KAARSEN.length; i++) await druk();
q = await lees();
assert.equal(q.kaarsen, KAARSEN.length);
assert.match(q.meld, /Alle kaarsjes/);
assert.equal(q.knop, 'Blaas de kaarsjes uit');
await zet(18, 0, 0, 0.1);
await foto('altaar');
await bij(21.6, 0.9, 0, 'Bekijk het glas');
await druk();
assert.match((await lees()).meld, /mantel/);
// de klok luiden op het gevoel van de knop
await bij(7, -4.6, -Math.PI + 0.6, 'Trek nu!');
for (let i = 0; i < 300; i++) {
  const nu = await lees();
  if (nu.slagen >= GENOEG) break;
  if (nu.knop === 'Trek nu!') await druk();
  await stap(12);
}
q = await lees();
assert.ok(q.slagen >= GENOEG, `maar ${q.slagen} slagen`);
assert.match(q.meld, /hele dorp/);
await foto('touw');
await zet(11.6, 0, 0.12, 1.12);
await foto('klok');
// een lampion: het wordt avond
await bij(6.8, 4.7, Math.PI / 2, 'Pak een lampion');
await foto('rek');
await druk();
assert.ok((await lees()).lampion);
await stap(150);
await zet(9.8, -6.6, -0.15, 0);
await foto('avond');
await zet(6.4, 0, 0, 0.08);
await foto('avondzaal');
if (metBeeld) {
  await zet(18.6, 5, 2.6, 0.12);
  await foto('terug');
}
await bij(6.8, 4.7, Math.PI / 2, 'Hang de lampion terug');
await druk();
assert.ok(!(await lees()).lampion);
await stap(200);
if (metBeeld) {
  await zet(18.6, 4.5, 2.75, 0.08);
  await foto('banken');
  await zet(14.2, 6, 2.2, -0.15);
  await foto('vont');
  await zet(4.6, -1, 3, 0);
  await foto('portaal');
}
// zelf weer naar buiten lopen
await zet(1.6, 0, Math.PI);
await loop(110);
q = await lees();
assert.ok(!q.binnen && !q.zaal && !q.knop && naarKerk(q.x, q.z)[0] < -1, 'je komt niet buiten');
// weer naar binnen, en dan met de kaart weg
await zet(-2.6, 0, 0);
await loop(75);
q = await lees();
assert.ok(q.binnen && q.kaarsen === KAARSEN.length, 'de kaarsjes zijn uit');
await (mob ? p.tap('#k_kaart') : p.keyboard.press('m'));
await p.locator('#plekken button').nth(1).click();
await p.waitForFunction(() => !__md.MK.binnen, null, { timeout: 5000, polling: 50 });
await stap(3);
q = await lees();
assert.ok(!q.zaal && !q.knop && Math.hypot(...naarKerk(q.x, q.z)) > 40, 'de kaart brengt je niet weg');
console.log('driehoeken', await p.evaluate(() => __md.MK.beeld.driehoeken));
assert.deepEqual(fouten, []);
console.log('goed');
await b.close();
s.stop();
