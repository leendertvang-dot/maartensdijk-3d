// Maaien zonder beeld: draait de maaier netjes opzij, loopt hij goed mee, maait hij een baan zonder strepen en komt het hele
// weiland af? Met beeld erachter komen er beelden in werk/maaien_*.jpg.
//   node test/maaien.mjs          node test/maaien.mjs beeld
import path from 'path';
import assert from 'node:assert/strict';
import { dorp } from './dorp.mjs';
import { Land, STOPPEL, WEILAND } from '../src/land.js';
import { Maaier, WERKTOP } from '../src/maaier.js';
import { Rit } from '../src/rit.js';
import { laadModel } from '../src/voertuig.js';

const DT = 1 / 60,
  hoekje = (a) => Math.atan2(Math.sin(a), Math.cos(a)),
  klem = (v, a, b) => Math.max(a, Math.min(b, v)),
  M = dorp(),
  S = { x: 0, z: 0, kijk: 0, t: {}, joy: [0, 0], zet: (x, z, kijk) => Object.assign(S, { x, z, kijk }) },
  R = Object.assign(new Rit({ M, S, kaart: null, naam: () => '' }), { vorm: process.env.VORM || 'klein' }),
  t = await R.haal('trekker'),
  land = new Land(),
  gezegd = [],
  W = new Maaier(M, await laadModel(M.L, 'maaier'), await laadModel(M.L, 'trekker'), land, {
    zeg: (w) => gezegd.push(w),
  }),
  langs = Math.atan2(-land.langs[0], -land.langs[1]);
M.leven.push(W);
let naad = 0; // zo ver raakt de dissel los van de trekhaak
const stap = (dt = DT) => {
    t.tik(dt);
    W.tik(dt);
    const [a, b] = t.haak(),
      [c, d] = W.kar.oog();
    naad = Math.max(naad, Math.hypot(a - c, b - d));
  },
  wacht = (tellen, klaar = () => false, dt = DT) => {
    let n = 0;
    for (; n < tellen && !klaar(); n += dt) stap(dt);
    return n;
  };
/** trekker op [p, q] van het land met de maaier erachter; om = de andere kant op */
function begin(p, q, om = false) {
  t.motor = true;
  t.toon(true);
  t.zetKar(null);
  const [x, z] = land.uit(p, q);
  t.neerzetten(x, z, langs + (om ? Math.PI : 0));
  W.koppel(t);
  assert.ok(t.hang(W), `de maaier past niet achter de trekker op ${p}, ${q}`);
}
/** rijd langs de sloot over p tot q; geeft of dat lukt */
function rijd(p, q, dt = DT, gas = 1) {
  const kant = Math.sign(q - land.naar(t.x, t.z)[1]);
  for (let n = 0; n < 90; n += dt) {
    const [a, b] = land.naar(t.x, t.z);
    if ((q - b) * kant <= 0) return true;
    const doel = langs + (kant < 0 ? Math.PI : 0) - klem((p - a) * kant * 0.16, -0.5, 0.5);
    // kijk naar links is plus, sturen naar rechts is plus
    t.in.stuur = klem(hoekje(t.kijk - doel) * 2.2, -1, 1);
    t.in.gas = t.v < 8 ? gas : 0; // harder dan 9 m/s klapt hij vanzelf in
    stap(dt);
  }
  return false;
}
const stop = () => {
  t.in.gas = 0;
  t.in.rem = 1;
  wacht(6, () => Math.abs(t.v) < 0.05);
  t.in.rem = 0;
};

// ---- opzij, zakken en draaien ----
begin(10, 10);
assert.equal(W.zij, 0);
assert.equal(W.hooguit, 0);
W.wil = true;
const duurt = wacht(12, () => W.maait);
console.log('maait na', duurt.toFixed(1), 's, dissel los', (naad * 1000).toFixed(1), 'mm');
assert.ok(duurt > 2 && duurt < 7, 'uitklappen duurt ' + duurt);
assert.ok(naad < 0.03, 'de dissel raakt los van de trekker: ' + naad);
assert.ok(Math.abs(W.zij - 2.4) < 1e-6);
// de messen staan rechts naast de trekker, en niet eronder
{
  const [[lx, lz], [rx, rz]] = W.messen,
    [l] = land.naar(lx, lz),
    [r] = land.naar(rx, rz);
  assert.ok(Math.abs(r - l - 3) < 0.01 && l - 10 > 0.8 && l - 10 < 1.05, `messen van ${l} tot ${r}`);
}

// ---- een baan is overal kaal, ook met trage beelden ----
for (const [p, dt] of [
  [10, DT],
  [20, 0.25],
]) {
  land.nieuw();
  begin(p, 10);
  W.wil = true;
  wacht(12, () => W.maait);
  const m0 = W.gemaaid;
  assert.ok(rijd(p, 90, dt), 'de trekker komt niet aan de overkant');
  let mis = 0;
  for (let q = 25; q < 80; q += 0.5)
    for (let d = 1.4; d < 3.4; d += 0.5) if (land.bij(...land.uit(p + d, q)).gras !== STOPPEL) mis++;
  console.log('baan', (W.gemaaid - m0).toFixed(0), 'm2 bij', (t.v * 3.6).toFixed(0), 'km/u, gemiste vakken', mis);
  assert.equal(mis, 0, 'er staan sprieten in de baan');
  assert.ok(t.v < WERKTOP * 1.1 && t.v > 3, 'snelheid tijdens het maaien: ' + t.v);
  // onder de trekker zelf staat het gras nog
  assert.ok(land.bij(...land.uit(p - 0.5, 50)).gras > STOPPEL);
}

// ---- optillen: dan maait hij niet meer, en hij blijft opzij tot je van het land af bent ----
W.wil = false;
stap();
wacht(3, () => W.laag === 0);
const m1 = W.gemaaid;
rijd(20, 130);
assert.equal(W.gemaaid, m1, 'opgetild maait hij door');
assert.equal(W.opzij, 1, 'op het weiland klapt hij te vroeg in');
stop();
W.inklap = true;
wacht(5, () => W.opzij === 0);
assert.equal(W.opzij, 0, 'hij klapt niet in');

// ---- vlak naast een boom gaat hij niet opzij, en zegt dat ----
{
  const { vast } = M;
  begin(10, 60);
  M.vast = (x, z) => vast.call(M, x, z) || Math.abs(land.naar(x, z)[0] - 13) < 0.15;
  W.wil = true;
  wacht(6, () => gezegd.length);
  M.vast = vast;
  assert.deepEqual(gezegd, ['geenplek']);
  assert.ok(!W.wil && W.zij < 1.7);
}

// ---- het hele weiland, heen en terug: aan elk eind keren ----
land.nieuw();
naad = 0;
let tijd = 0;
for (let i = 0; i < 9; i++) {
  // heen aan de linkerkant beginnen, terug aan de rechterkant: de maaier zit altijd rechts
  for (const om of [false, true]) {
    const p = om ? WEILAND.breed - i * 2.8 + 0.8 : i * 2.8 - 0.8;
    begin(p, om ? WEILAND.lang + 12 : -12, om);
    W.wil = true;
    tijd += wacht(12, () => W.maait);
    const [a, b] = [rijd(p, om ? -3 : WEILAND.lang + 8), land.naar(t.x, t.z)];
    assert.ok(a, `baan ${i} ${om ? 'terug' : 'heen'} lukt niet, hij staat op ${b.map((v) => v.toFixed(1))}`);
  }
}
const over = land.tel();
console.log('hele weiland:', JSON.stringify(over), 'dissel los', (naad * 1000).toFixed(1), 'mm');
assert.ok(over.hoog / (WEILAND.breed * WEILAND.lang) < 0.02, 'er blijft te veel staan: ' + over.hoog);
assert.ok(naad < 0.05);

// ---- los: hij blijft staan en je rijdt er niet doorheen ----
stop();
W.wil = false;
W.inklap = true;
wacht(8, () => W.opzij === 0);
W.koppel(null);
t.zetKar(null);
const [wx, wz] = [W.x, W.z];
rijd(land.naar(t.x, t.z)[0], land.naar(t.x, t.z)[1] - 10);
assert.deepEqual([W.x, W.z], [wx, wz]);
assert.equal(M.hinder(...W.uit(1, 0), t), W, 'je rijdt door de losse maaier heen');
console.log('rekenen goed');

// ---- als bezoeker ----
const { browser, luister, server, WERK } = await import('./gereedschap.mjs'),
  s = await server(),
  b = await browser(),
  p = await (await b.newContext({ viewport: { width: 960, height: 540 } })).newPage(),
  fouten = [];
p.on('pageerror', (e) => fouten.push(e.message));
luister(p);
await p.addInitScript(() => {
  let rij = [],
    t = 0;
  window.requestAnimationFrame = (f) => rij.push(f);
  window.__frame = (n = 1) => {
    for (let i = 0; i < n; i++) {
      t += 33;
      const l = rij;
      rij = [];
      for (const f of l) f(performance.now() + t);
      window.__md?.M.R.getContext().finish();
    }
  };
  try {
    localStorage.setItem('md_kw', '"laag"');
    localStorage.setItem('md_geluid', 'false');
  } catch {}
});
await p.goto(s.url);
await p.waitForFunction(() => window.__md?.BK?.klaar && __md.R.vloot.chinook, null, { timeout: 90000, polling: 100 });
const beeld = (n) => p.evaluate((n) => __frame(n), n),
  foto = async (naam) =>
    process.argv[2] === 'beeld' &&
    p.screenshot({ path: path.join(WERK, `maaien_${naam}.jpg`), quality: 90, type: 'jpeg', timeout: 120000 }),
  /** alleen de beweging */
  reken = (tellen) =>
    p.evaluate((tellen) => {
      const { R, BK } = __md;
      for (let i = 0; i < tellen * 30; i++) {
        R.tik(1 / 30);
        BK.beweeg(1 / 30);
      }
    }, tellen);
await p.click('#b_trekker');
await p.waitForFunction(() => __md.R.v?.soort === 'trekker', null, { timeout: 60000, polling: 100 });
await beeld(2);
await p.waitForFunction(() => __md.BK.MK.klaar, null, { timeout: 60000, polling: 100 });
// bij het weiland koppelt B de maaier aan in plaats van de balenwagen
const zet = (x, y) =>
  p.evaluate(
    ([a, b]) => {
      const { R, LB } = __md,
        { L } = LB,
        [x, z] = L.uit(a, b);
      R.v.neerzetten(x, z, Math.atan2(-L.langs[0], -L.langs[1]));
      R.R.begin(R.v);
    },
    [x, y],
  );
await zet(33.6, 10);
await p.keyboard.press('b');
await beeld(2);
assert.deepEqual(
  await p.evaluate(() => [__md.BK.metMaaier, __md.BK.metWagen, __md.BK.hangt]),
  [true, false, true],
  'B koppelt de maaier niet aan',
);
assert.ok(await p.isVisible('#m_maaivak'), 'geen teller');
assert.equal(await p.isVisible('#m_baalvak'), false);
assert.match(await p.textContent('#rijhulp'), /maaien of optillen/, 'geen uitleg bij de maaier');
const begonnen = +(await p.textContent('#m_maaivak b'));
assert.ok(begonnen >= 69 && begonnen <= 71, 'teller begint op ' + begonnen);
await foto('achter');
await p.keyboard.press('e');
await reken(6);
await p.keyboard.down('KeyW');
await reken(9);
await beeld(3);
await foto('bezig');
if (process.argv[2] === 'beeld') {
  await p.evaluate(() => {
    const { M, BK } = __md,
      W = BK.MK.W,
      kijk = (naam, v, l, y, y1) => {
        const [x, z] = W.uit(v, l),
          [a, b] = W.uit(0.6, 0);
        for (let i = 0; i < 8; i++)
          M.teken(x, y, z, Math.atan2(x - a, z - b), Math.atan2(y1 - y, Math.hypot(a - x, b - z)), 0.03, { fov: 45 });
        M.R.getContext().finish();
        return document.querySelector('canvas').toDataURL('image/jpeg', 0.92);
      };
    window.__kijk = kijk;
  });
  const { writeFileSync } = await import('fs');
  for (const [naam, ...a] of [
    ['voor', 5.5, 4.5, 1.7, 0.7],
    ['rechts', 3, -5, 1.6, 0.7],
    ['achterkant', -4.8, 2.6, 1.6, 0.6],
    ['boven', 0.5, 5.5, 5, 0.5],
  ]) {
    const u = await p.evaluate((a) => __kijk(...a), [naam, ...a]);
    writeFileSync(path.join(WERK, `maaien_${naam}.jpg`), Buffer.from(u.split(',')[1], 'base64'));
  }
}
await p.keyboard.up('KeyW');
await reken(0.5);
const nu = +(await p.textContent('#m_maaivak b'));
console.log('teller van', begonnen, 'naar', nu);
assert.ok(nu > begonnen, 'de teller loopt niet');
// afkoppelen: eerst inklappen, dan los, en daarna is de hark aan de beurt
await p.keyboard.down('KeyS');
await reken(2);
await p.keyboard.up('KeyS');
await p.evaluate(() => (__md.R.v.v = 0));
await p.keyboard.press('b');
assert.ok(await p.evaluate(() => __md.BK.metMaaier), 'hij laat los terwijl hij nog opzij staat');
await reken(5);
await p.evaluate(() => (__md.R.v.v = 0));
await p.keyboard.press('b');
await beeld(1);
assert.deepEqual(await p.evaluate(() => [__md.BK.hangt, __md.BK.MK.W.zichtbaar]), [false, true], 'hij gaat niet los');
assert.equal(await p.isVisible('#m_maaivak'), false);
// daarna de hark, de balenpers en dan de balenwagen
await p.keyboard.press('b');
await beeld(1);
assert.ok(await p.evaluate(() => __md.BK.metHark), 'daarna komt de hark niet');
await p.keyboard.press('b');
await p.keyboard.press('b');
await beeld(1);
assert.ok(await p.evaluate(() => __md.BK.metPers), 'daarna komt de balenpers niet');
await p.keyboard.press('b');
await p.keyboard.press('b');
await beeld(1);
assert.ok(await p.evaluate(() => __md.BK.metWagen), 'daarna komt de balenwagen niet');
assert.match(await p.textContent('#rijhulp'), /kiepen/, 'geen uitleg bij de balenwagen');
assert.equal(await p.getAttribute('#d_laad', 'aria-label'), 'Baal laden');
// voor een race moet alles eraf, ook midden in het werk
await p.evaluate(() => {
  const { BK } = __md;
  BK.los();
  BK.volgende = 'maaier';
});
await zet(33.6, 30);
await p.keyboard.press('b');
await p.keyboard.press('e');
await reken(6);
assert.deepEqual(
  await p.evaluate(() => {
    const { BK, R } = __md,
      was = [BK.metMaaier, BK.MK.W.maait];
    BK.los();
    return [...was, BK.hangt, R.v.aan, BK.MK.W.maait];
  }),
  [true, true, false, null, false],
  'de maaier gaat er niet af voor een race',
);
assert.deepEqual(fouten, []);
await b.close();
s.stop();
console.log('goed');
