// Balen persen zonder beeld: raapt de pers de rij op, stopt de trekker als hij vol is, en rolt er dan een baal uit die blijft
// liggen en mee kan op de wagen? Daarna als bezoeker. Met beeld erachter komen er beelden in werk/persen_*.jpg.
//   node test/persen.mjs          node test/persen.mjs beeld
import path from 'path';
import assert from 'node:assert/strict';
import { dorp } from './dorp.mjs';
import { Land, RIJ, WEILAND } from '../src/land.js';
import { Balen } from '../src/balen.js';
import { Pers } from '../src/pers.js';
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
  B = new Balen(M).begin(await laadModel(M.L, 'balen'), await laadModel(M.L, 'trekker'), { schaduw() {}, bij() {} }),
  W = new Pers(M, await laadModel(M.L, 'pers'), await laadModel(M.L, 'trekker'), land, {
    zeg: (w) => gezegd.push(w),
    baal: (...a) => B.uitPers(...a),
  }),
  langs = Math.atan2(-land.langs[0], -land.langs[1]);
M.leven.push(W);
B.werktuigen = [W];
const stap = (dt = DT) => {
    t.tik(dt);
    W.tik(dt);
    B.tik(dt);
  },
  wacht = (tellen, klaar = () => false, dt = DT) => {
    let n = 0;
    for (; n < tellen && !klaar(); n += dt) stap(dt);
    return n;
  },
  // gemaaid, en op rijen van vijf meter uit elkaar
  alles = () => {
    land.nieuw();
    for (let p = 0; p < land.breed; p += 5) {
      land.maai(land.lijn(p, p + 5, 0), land.lijn(p, p + 5, land.lang));
      for (let q = 0; q < land.lang; q += 0.5)
        land.hark(land.lijn(p, p + 5, q), land.lijn(p, p + 5, q + 0.5), land.uit(p + 2.5, q + 0.25));
    }
  };
function begin(p, q, om = false) {
  t.motor = true;
  t.toon(true);
  t.zetKar(null);
  const [x, z] = land.uit(p, q);
  t.neerzetten(x, z, langs + (om ? Math.PI : 0));
  W.koppel(t);
  assert.ok(t.hang(W), `de pers past niet achter de trekker op ${p}, ${q}`);
}
function rijd(p, q, dt = DT) {
  const kant = Math.sign(q - land.naar(t.x, t.z)[1]);
  for (let n = 0; n < 90; n += dt) {
    const [a, b] = land.naar(t.x, t.z);
    if ((q - b) * kant <= 0) return true;
    const doel = langs + (kant < 0 ? Math.PI : 0) - klem((p - a) * kant * 0.16, -0.5, 0.5);
    t.in.stuur = klem(hoekje(t.kijk - doel) * 2.2, -1, 1);
    t.in.gas = t.v < 8 ? 1 : 0;
    stap(dt);
  }
  return false;
}

// ---- een baan met het gas erop, ook met trage beelden: vol, vanzelf stil, baal eruit, en verder ----
const gemaakt = () => B.L.filter((b) => b.gemaakt);
for (const dt of [DT, 0.2]) {
  alles();
  for (const b of B.L) if (b.waar === 'ligt' && b.groep === 'land') b.p.x += 1000; // andere balen even weg
  const voor = land.tel().hooi,
    had = W.gemaakt;
  begin(27.5, 8);
  W.inhoud = 0;
  W.wil = true;
  wacht(12, () => W.maait);
  let stil = 99;
  const oud = W.op.baal;
  W.op.baal = (...a) => {
    stil = Math.min(stil, Math.abs(t.v));
    assert.ok(Math.abs(t.v) < 0.7, 'de baal komt eruit terwijl hij rijdt: ' + t.v);
    return oud(...a);
  };
  assert.ok(rijd(27.5, 140, dt), 'de trekker komt niet aan de overkant');
  W.op.baal = oud;
  const n = W.gemaakt - had;
  let over = 0;
  for (let q = 25; q < 130; q += 0.5) if (land.bij(...land.uit(27.5, q)).hooi > RIJ) over++;
  console.log(`baan van 130 m bij stappen van ${dt.toFixed(2)} s: ${n} balen, ${over} vakken rij blijven liggen`);
  assert.ok(n >= 2 && n <= 3, 'verkeerd aantal balen: ' + n);
  assert.equal(over, 0, 'er blijft een stuk rij liggen');
  assert.ok(voor > land.tel().hooi);
  wacht(8, () => gemaakt().every((b) => b.waar === 'ligt'));
  for (const b of gemaakt().slice(-n)) {
    assert.equal(b.waar, 'ligt', 'een baal komt niet tot rust');
    assert.ok(Math.abs(b.p.y - b.grond - B.maat.straal) < 0.01, 'een baal zweeft of zakt weg: ' + b.p.y);
    const [p] = land.naar(b.p.x, b.p.z);
    assert.ok(Math.abs(p - 27.5) < 1.5, 'een baal rolt van de rij af: ' + p);
  }
}

// ---- opgetild raapt hij niets op ----
W.wil = false;
wacht(6, () => W.laag === 0 && W.fase === 'raapt');
const vol = W.inhoud;
begin(32.5, 20);
rijd(32.5, 60);
assert.equal(W.inhoud, vol);

// ---- staat er iets achter, dan wacht hij; optillen en doorrijden helpt ----
{
  begin(37.5, 60);
  const { vast } = M,
    [mx, mz] = W.uit(-2.6, 0),
    n = W.gemaakt;
  gezegd.length = 0;
  M.vast = (x, z) => vast.call(M, x, z) || Math.hypot(x - mx, z - mz) < 0.8;
  W.inhoud = 46001;
  W.wil = true;
  wacht(6);
  assert.deepEqual(gezegd, ['net', 'geenplek']);
  assert.equal(W.gemaakt, n);
  W.wil = false;
  rijd(37.5, 75);
  Object.assign(t.in, { gas: 0, stuur: 0 });
  t.v = 0;
  wacht(6, () => W.gemaakt > n);
  M.vast = vast;
  assert.equal(W.gemaakt, n + 1, 'na het doorrijden komt de baal er niet uit');
}

// ---- nooit meer balen dan er getekend kunnen worden, en wat op de wagen ligt blijft daar ----
{
  const meest = B.m.plekken.length + 32,
    eerste = gemaakt()[0];
  B.vakken[0] = eerste;
  eerste.vak = 0;
  eerste.zet('kar');
  for (let i = 0; i < 45; i++) {
    const [x, z] = land.uit(5 + (i % 9) * 5, 30 + i * 2);
    B.uitPers(x, z, langs, 1.4);
    wacht(3, () => gemaakt().every((b) => b.waar !== 'rolt'), 0.1);
  }
  assert.equal(B.L.length, meest);
  assert.equal(eerste.waar, 'kar', 'een baal verdwijnt van de wagen');
  assert.equal(new Set(B.L.map((b) => b.i)).size, meest);
}
console.log('rekenen goed');

// ---- als bezoeker ----
const { browser, luister, server, WERK } = await import('./gereedschap.mjs'),
  s = await server(),
  b = await browser(),
  p = await (await b.newContext({ viewport: { width: 960, height: 540 } })).newPage(),
  fouten = [],
  beelden = process.argv[2] === 'beeld';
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
    beelden &&
    p.screenshot({ path: path.join(WERK, `persen_${naam}.jpg`), quality: 90, type: 'jpeg', timeout: 120000 }),
  reken = (tellen) =>
    p.evaluate((tellen) => {
      const { R, BK } = __md;
      for (let i = 0; i < tellen * 30; i++) {
        R.tik(1 / 30);
        BK.beweeg(1 / 30);
      }
    }, tellen),
  toets = async (k) => {
    await p.evaluate(() => (__md.R.v.v = 0));
    await p.keyboard.press(k);
  };
await p.click('#b_trekker');
await p.waitForFunction(() => __md.R.v?.soort === 'trekker', null, { timeout: 60000, polling: 100 });
await beeld(2);
await p.waitForFunction(() => __md.BK.allemaal, null, { timeout: 60000, polling: 100 });
await p.evaluate(() => {
  const { R, LB, BK } = __md,
    { L } = LB,
    // op het begin van een rij
    [x, z] = L.uit(7.5, 12);
  R.v.neerzetten(x, z, Math.atan2(-L.langs[0], -L.langs[1]));
  R.R.begin(R.v);
  BK.volgende = 'pers';
});
await toets('b');
await beeld(2);
assert.deepEqual(await p.evaluate(() => [__md.BK.metPers, __md.BK.metMaaier]), [true, false], 'de pers komt niet');
assert.ok(await p.isVisible('#m_persvak'));
assert.equal(await p.isVisible('#m_harkvak'), false);
assert.match(await p.textContent('#rijhulp'), /persen of optillen/);
assert.equal(await p.getAttribute('#d_laad', 'aria-label'), 'Persen of optillen');
await foto('weg');
const kiek = async (naam, ...a) => {
  if (!beelden) return;
  const u = await p.evaluate(([v, l, y, y1]) => {
    const { M, BK } = __md,
      W = BK.PK.W,
      [x, z] = W.uit(v, l),
      [a, b] = W.uit(0.6, 0);
    for (let i = 0; i < 8; i++)
      M.teken(x, y, z, Math.atan2(x - a, z - b), Math.atan2(y1 - y, Math.hypot(a - x, b - z)), 0.03, { fov: 45 });
    M.R.getContext().finish();
    return document.querySelector('canvas').toDataURL('image/jpeg', 0.92);
  }, a);
  const { writeFileSync } = await import('fs');
  writeFileSync(path.join(WERK, `persen_${naam}.jpg`), Buffer.from(u.split(',')[1], 'base64'));
};
await kiek('opgetild', -4, 4.5, 2, 1.1);
await p.keyboard.press('e');
await reken(3);
await p.keyboard.down('KeyW');
await reken(4);
await beeld(3);
await foto('bezig');
await kiek('voor', 5, 4, 1.8, 0.8);
const halfvol = +(await p.textContent('#m_persvak b'));
assert.ok(halfvol > 5, 'de teller loopt niet: ' + halfvol);
// doorrijden tot de klep openstaat
const open = await p.evaluate(() => {
  const { R, BK } = __md,
    { W } = BK.PK;
  for (let i = 0; i < 900 && !(W.fase === 'open' && W.klep > 0.98); i++) {
    R.tik(1 / 30);
    BK.beweeg(1 / 30);
  }
  return [W.fase, W.gemaakt, BK.B.L.filter((b) => b.gemaakt).length];
});
assert.deepEqual(open, ['open', 1, 1], 'er komt geen baal uit');
// het land in beeld loopt een paar beelden achter op het rekenen
await beeld(beelden ? 20 : 1);
await foto('open');
await kiek('klep', -5, 4.5, 2.2, 1.1);
await p.keyboard.up('KeyW');
await reken(8);
await kiek('baal', -8, 4, 2.4, 0.6);
// daarna kan de baal mee op de balenwagen
await toets('e');
await toets('b');
await reken(5);
await toets('b');
await beeld(1);
assert.deepEqual(await p.evaluate(() => [__md.BK.hangt, __md.BK.volgende]), [false, 'balen']);
// wat komt er als eerste bij het weiland: rijen dan de pers, los gras dan de hark, niets dan de balenwagen
assert.deepEqual(
  await p.evaluate(() => {
    const { L } = __md.LB,
      uit = [];
    L.nieuw();
    uit.push(__md.BK.eerst);
    L.maai(L.lijn(0, L.breed, 0), L.lijn(0, L.breed, L.lang));
    uit.push(__md.BK.eerst);
    for (let q = 0; q < L.lang; q += 0.5) {
      const som = L.raap(L.lijn(0, L.breed, q), L.lijn(0, L.breed, q + 0.5));
      for (let k = 2.5; k < L.breed; k += 5) L.leg(som / 10, ...L.uit(k, q + 0.25));
    }
    uit.push(__md.BK.eerst);
    L.raap(L.lijn(0, L.breed, 0), L.lijn(0, L.breed, L.lang));
    uit.push(__md.BK.eerst);
    return uit;
  }),
  ['maaier', 'hark', 'pers', 'balen'],
);
assert.deepEqual(fouten, []);
await b.close();
s.stop();
console.log('goed');
