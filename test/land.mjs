// Controleert het land van de boerderij: maaien, harken, oprapen en teruggroeien. Met beeld erachter komen er beelden in
// werk/land_*.jpg.
//   node test/land.mjs          node test/land.mjs beeld
import path from 'path';
import assert from 'node:assert/strict';
import { CEL, HOOG, Land, RIJ, STOPPEL, WEILAND } from '../src/land.js';

const L = new Land(),
  opp = WEILAND.breed * WEILAND.lang;
// heen en terug
for (const [p, q] of [
  [0, 0],
  [12.3, 140],
  [49, 3],
]) {
  const r = L.naar(...L.uit(p, q));
  assert.ok(Math.hypot(r[0] - p, r[1] - q) < 1e-9);
}
assert.equal(L.bij(...L.uit(-1, 5)), null);
assert.deepEqual(L.bij(...L.uit(5, 5)), { gras: HOOG, hooi: 0 });
assert.deepEqual(L.tel(), { hoog: opp, gemaaid: 0, rij: 0, hooi: 0 });
// een baan maaien in kleine, schuine stapjes laat niets staan en telt niets dubbel
let m2 = 0;
const maaier = (p, q, scheef = 0) => [L.uit(p, q - scheef), L.uit(p + 3, q + scheef)];
for (let q = 0; q < 40; q += 0.13)
  m2 += L.maai(maaier(10, q, Math.sin(q) * 0.3), maaier(10, q + 0.13, Math.sin(q + 0.13) * 0.3));
assert.ok(Math.abs(m2 - 120) < 4, 'gemaaid: ' + m2);
for (let q = 1; q < 39; q += 0.5)
  for (let p = 10.25; p < 13; p += 0.5)
    assert.equal(L.bij(...L.uit(p, q)).gras, STOPPEL, `er staat nog gras op ${p}, ${q}`);
assert.equal(L.bij(...L.uit(9.7, 20)).gras, HOOG);
assert.equal(L.maai(maaier(10, 5), maaier(10, 30)), 0, 'twee keer maaien telt twee keer');
// achteruit en gedraaid werkt het ook
assert.ok(new Land().maai(maaier(10, 30), maaier(10, 20)) === 30);
// harken: er raakt niets kwijt en het komt op een rij
const voor = L.tel().hooi;
let over = 0;
for (let q = 0; q < 40; q += 0.5) over += L.hark(maaier(10, q), maaier(10, q + 0.5), L.uit(11.5, q + 0.25));
assert.equal(over, 0);
assert.equal(L.tel().hooi, voor, 'er is gras kwijtgeraakt of bijgekomen');
assert.ok(L.bij(...L.uit(11.3, 20)).hooi > RIJ && L.bij(...L.uit(11.7, 20)).hooi > RIJ);
assert.equal(L.bij(...L.uit(10.2, 20)).hooi, 0);
// oprapen
assert.equal(L.raap(maaier(10, -1), maaier(10, 45)), voor);
assert.equal(L.tel().hooi, 0);
// een volle rij geeft terug wat er niet bij kan
assert.equal(L.leg(5000, ...L.uit(30, 50.1)), 5000 - 4 * 255);
// teruggroeien, ook in piepkleine stapjes
for (let i = 0; i < 5000; i++) L.groei(0.001);
assert.ok(Math.abs(L.bij(...L.uit(10.5, 20)).gras - (STOPPEL + HOOG) / 2) < 3);
L.groei(6);
assert.equal(L.bij(...L.uit(10.5, 20)).gras, HOOG);
// alleen wat verandert wordt gemeld
L.haalVuil();
assert.equal(L.haalVuil(), null);
L.maai(maaier(20, 10), maaier(20, 11));
assert.deepEqual(L.haalVuil(), [20 / CEL, 10 / CEL, 23 / CEL - 1, 11 / CEL - 1]);
// halverwege: van alles iets
L.halverwege();
const t = L.tel();
assert.ok(t.hoog === 15 * WEILAND.lang && t.gemaaid > 3000 && t.rij >= 450, JSON.stringify(t));
console.log('rekenen goed', JSON.stringify(t));

const { browser, luister, server, WERK } = await import('./gereedschap.mjs'),
  s = await server(),
  b = await browser(),
  p = await (await b.newContext({ viewport: { width: 960, height: 540 } })).newPage(),
  fouten = [];
p.on('pageerror', (e) => fouten.push(e.message));
luister(p);
await p.addInitScript(() => {
  window.requestAnimationFrame = (f) => ((window.__f = f), 1);
  try {
    localStorage.setItem('md_geluid', 'false');
  } catch {}
});
await p.goto(s.url);
await p.waitForFunction(() => window.__md?.LB && !document.querySelector('#anders').hidden, null, {
  timeout: 90000,
  polling: 100,
});
// het land ligt echt in een vrij weiland
assert.deepEqual(
  await p.evaluate(() => {
    const { M, LB } = __md,
      { L } = LB,
      mis = [];
    for (let p = 0; p <= L.breed; p += 2)
      for (let q = 0; q <= L.lang; q += 2) {
        const [x, z] = L.uit(p, q);
        if (M.bodem(x, z) !== 4 || M.vast(x, z) || M.hoogte(x, z) > 0) mis.push([p, q]);
      }
    return mis;
  }),
  [],
  'er staat iets op het land',
);
const kijk = (naam, [p0, q0, y, p1, q1, y1], fov = 50) =>
  p
    .evaluate(
      ([p0, q0, y, p1, q1, y1, fov]) => {
        const { M, LB } = __md,
          [x, z] = LB.L.uit(p0, q0),
          [a, b] = LB.L.uit(p1, q1);
        M.belVers = M.B.leeg = true;
        for (let i = 0; i < 12; i++)
          M.teken(x, y, z, Math.atan2(x - a, z - b), Math.atan2(y1 - y, Math.hypot(a - x, b - z)), 0.03, { fov });
        M.R.getContext().finish();
        return M.R.info.render.triangles;
      },
      [p0, q0, y, p1, q1, y1, fov],
    )
    .then(async (n) => {
      await p.evaluate(() => (document.querySelector('#begin').hidden = true));
      await p.screenshot({ path: path.join(WERK, `land_${naam}.jpg`), quality: 90, type: 'jpeg', timeout: 120000 });
      return n;
    });
if (process.argv[2] === 'beeld') {
  console.log('driehoeken', await kijk('rijen', [10, 20, 1.65, 9, 60, 0.6]));
  console.log('driehoeken', await kijk('rand', [33, 30, 1.65, 38, 60, 0.6]));
  await kijk('hoog', [42, 40, 1.65, 40, 80, 0.8]);
  await kijk('lucht', [-25, -30, 32, 32, 75, 0]);
  await kijk('dichtbij', [14, 30, 1.2, 12.4, 34, 0.2]);
}
// werk op het land komt in beeld, en uit is ook echt uit
const uit = await p.evaluate(() => {
  const { M, LB } = __md,
    { L } = LB,
    tel = () => LB.blokken.filter(Boolean).length,
    // twee van het vlak, de rest is hooi; dat mag samen niet te zwaar worden
    zwaar = 2 + LB.blokken.reduce((s, o) => s + (o ? o.geometry.index.count / 3 : 0), 0),
    voor = tel();
  L.raap(L.lijn(0, L.breed, 0), L.lijn(0, L.breed, L.lang));
  for (let i = 0; i < 40; i++) LB.tik();
  const na = tel();
  LB.zet(false);
  return { zwaar, voor, na, uit: M.U.uLandM.value.x, zicht: LB.g.visible };
});
console.log('driehoeken van het land zelf', uit.zwaar);
assert.ok(uit.zwaar < 20000 && uit.voor > 5 && uit.na === 0 && uit.uit === 0 && !uit.zicht, JSON.stringify(uit));
assert.deepEqual(fouten, []);
await b.close();
s.stop();
console.log('goed');
