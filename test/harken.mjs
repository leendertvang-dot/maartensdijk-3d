// Harken zonder beeld: klapt de hark netjes uit, veegt hij al het losse gras op een rij, en raakt er niets kwijt? Daarna als
// bezoeker. Met beeld erachter komen er beelden in werk/harken_*.jpg.
//   node test/harken.mjs          node test/harken.mjs beeld
import path from 'path';
import assert from 'node:assert/strict';
import { dorp } from './dorp.mjs';
import { Land, RIJ, WEILAND } from '../src/land.js';
import { Hark } from '../src/hark.js';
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
  W = new Hark(M, await laadModel(M.L, 'hark'), await laadModel(M.L, 'trekker'), land, { zeg: (w) => gezegd.push(w) }),
  langs = Math.atan2(-land.langs[0], -land.langs[1]);
M.leven.push(W);
const stap = (dt = DT) => {
    t.tik(dt);
    W.tik(dt);
  },
  wacht = (tellen, klaar = () => false, dt = DT) => {
    let n = 0;
    for (; n < tellen && !klaar(); n += dt) stap(dt);
    return n;
  },
  alles = () => {
    land.nieuw();
    land.maai(land.lijn(0, land.breed, 0), land.lijn(0, land.breed, land.lang));
  };
function begin(p, q, om = false) {
  t.motor = true;
  t.toon(true);
  t.zetKar(null);
  const [x, z] = land.uit(p, q);
  t.neerzetten(x, z, langs + (om ? Math.PI : 0));
  W.koppel(t);
  assert.ok(t.hang(W), `de hark past niet achter de trekker op ${p}, ${q}`);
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

// ---- uitklappen ----
begin(25, 10);
assert.ok(Math.max(...W.kar.omtrek.map(([a]) => a)) < 1.25, 'op de weg is hij te breed');
W.wil = true;
const duurt = wacht(12, () => W.maait);
console.log('harkt na', duurt.toFixed(1), 's');
assert.ok(duurt > 2 && duurt < 7);
assert.ok(Math.max(...W.kar.omtrek.map(([a]) => a)) > 2.6);
{
  const [[lx, lz], [rx, rz]] = W.messen,
    [l] = land.naar(lx, lz),
    [r] = land.naar(rx, rz);
  assert.ok(Math.abs(r - l - 5.4) < 0.01 && Math.abs((l + r) / 2 - 25) < 0.05, `hij harkt van ${l} tot ${r}`);
}

// ---- een baan, ook met trage beelden: naast de rij ligt niets meer, en er raakt niets kwijt ----
for (const dt of [DT, 0.25]) {
  alles();
  const voor = land.tel().hooi;
  begin(25, 10);
  W.over = 0;
  W.wil = true;
  wacht(12, () => W.maait);
  assert.ok(rijd(25, 100, dt), 'de trekker komt niet aan de overkant');
  let los = 0,
    leeg = 0;
  for (let q = 25; q < 85; q += 0.5) {
    for (const d of [-2.2, -1.7, -1.2, 1.2, 1.7, 2.2]) if (land.bij(...land.uit(25 + d, q)).hooi) los++;
    if (land.bij(...land.uit(25.25, q)).hooi <= RIJ || land.bij(...land.uit(24.75, q)).hooi <= RIJ) leeg++;
  }
  console.log('naast de rij', los, 'vakken, gaten in de rij', leeg, 'nog op de tanden', W.over);
  assert.equal(los, 0, 'er blijft gras naast de rij liggen');
  assert.ok(leeg <= (dt === DT ? 0 : 12), 'er zitten gaten in de rij: ' + leeg);
  assert.equal(land.tel().hooi + W.over, voor, 'er raakt gras kwijt');
}

// ---- opgetild harkt hij niet ----
W.wil = false;
wacht(3, () => W.laag === 0);
const voor = W.gemaaid;
rijd(25, 130);
assert.equal(W.gemaaid, voor);
assert.equal(W.opzij, 1, 'op het weiland klapt hij te vroeg in');

// ---- vlak naast een boom klapt hij niet uit ----
{
  const { vast } = M;
  begin(25, 60);
  M.vast = (x, z) => vast.call(M, x, z) || Math.abs(land.naar(x, z)[0] - 27) < 0.15;
  W.wil = true;
  wacht(6, () => gezegd.length);
  M.vast = vast;
  assert.deepEqual(gezegd, ['geenplek']);
}

// ---- het hele weiland op rijen ----
alles();
const som = land.tel().hooi;
W.over = 0;
for (let i = 0; i < 10; i++) {
  // aan de kant van de weg is rechts geen plek om te beginnen
  const om = i % 2 === 1 || i > 7,
    p = 2.5 + i * 5;
  begin(p, om ? WEILAND.lang + 12 : -12, om);
  W.wil = true;
  wacht(12, () => W.maait);
  assert.ok(rijd(p, om ? -3 : WEILAND.lang + 8), `baan ${i} lukt niet`);
}
{
  let rij = 0;
  for (let k = 1; k < land.vak.length; k += 2) if (land.vak[k] > RIJ) rij += land.vak[k];
  const { hooi } = land.tel();
  console.log('op rijen', ((rij / hooi) * 100).toFixed(1), '%, over', hooi + W.over - som);
  assert.ok(rij / hooi > 0.95);
  assert.equal(hooi + W.over, som);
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
    p.screenshot({ path: path.join(WERK, `harken_${naam}.jpg`), quality: 90, type: 'jpeg', timeout: 120000 }),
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
await p.waitForFunction(() => __md.BK.HK.klaar && __md.BK.MK.klaar, null, { timeout: 60000, polling: 100 });
await p.evaluate(() => {
  const { R, LB, BK } = __md,
    { L } = LB,
    [x, z] = L.uit(27.5, 12);
  R.v.neerzetten(x, z, Math.atan2(-L.langs[0], -L.langs[1]));
  R.R.begin(R.v);
  // na de maaier komt de hark
  BK.volgende = 'maaier';
});
await toets('b');
assert.ok(await p.evaluate(() => __md.BK.metMaaier));
await toets('b');
await beeld(1);
assert.deepEqual(await p.evaluate(() => [__md.BK.hangt, __md.BK.volgende]), [false, 'hark']);
// de losse maaier staat nu in de weg: een stuk verderop beginnen
await p.evaluate(() => {
  const { R, LB, BK } = __md,
    { L } = LB,
    [x, z] = L.uit(27.5, 45);
  R.v.neerzetten(x, z, Math.atan2(-L.langs[0], -L.langs[1]));
  R.R.begin(R.v);
});
await toets('b');
await beeld(2);
assert.deepEqual(await p.evaluate(() => [__md.BK.metHark, __md.BK.metMaaier]), [true, false], 'de hark komt niet');
assert.ok(await p.isVisible('#m_harkvak'));
assert.equal(await p.isVisible('#m_maaivak'), false);
assert.match(await p.textContent('#rijhulp'), /harken of optillen/);
assert.equal(await p.getAttribute('#d_laad', 'aria-label'), 'Harken of optillen');
const begonnen = +(await p.textContent('#m_harkvak b'));
await foto('weg');
const kiek = async (naam, ...a) => {
  if (!beelden) return;
  const u = await p.evaluate(([v, l, y, y1]) => {
    const { M, BK } = __md,
      W = BK.HK.W,
      [x, z] = W.uit(v, l),
      [a, b] = W.uit(1.2, 0);
    for (let i = 0; i < 8; i++)
      M.teken(x, y, z, Math.atan2(x - a, z - b), Math.atan2(y1 - y, Math.hypot(a - x, b - z)), 0.03, { fov: 45 });
    M.R.getContext().finish();
    return document.querySelector('canvas').toDataURL('image/jpeg', 0.92);
  }, a);
  const { writeFileSync } = await import('fs');
  writeFileSync(path.join(WERK, `harken_${naam}.jpg`), Buffer.from(u.split(',')[1], 'base64'));
};
await kiek('opgeklapt', -4.5, 5, 2.2, 1.3);
await p.keyboard.press('e');
await reken(6);
await p.keyboard.down('KeyW');
await reken(9);
await beeld(3);
await foto('bezig');
await kiek('links', 5, 6.5, 2, 0.5);
await kiek('achter', -5.5, 2.5, 2.2, 0.4);
await kiek('boven', 1.5, 4.5, 5.5, 0.4);
await p.keyboard.up('KeyW');
await reken(0.5);
const nu = +(await p.textContent('#m_harkvak b'));
console.log('teller van', begonnen, 'naar', nu);
assert.ok(nu > begonnen, 'de teller loopt niet');
await toets('b');
assert.ok(await p.evaluate(() => __md.BK.metHark), 'hij laat los terwijl hij nog uitgeklapt is');
await reken(5);
await toets('b');
await beeld(1);
assert.deepEqual(await p.evaluate(() => [__md.BK.hangt, __md.BK.volgende]), [false, 'balen']);
// is alles gemaaid en ligt het los, dan komt bij het weiland meteen de hark
assert.equal(
  await p.evaluate(() => {
    const { L } = __md.LB;
    L.nieuw();
    L.maai(L.lijn(0, L.breed, 0), L.lijn(0, L.breed, L.lang));
    return __md.BK.eerst;
  }),
  'hark',
);
assert.deepEqual(fouten, []);
await b.close();
s.stop();
console.log('goed');
