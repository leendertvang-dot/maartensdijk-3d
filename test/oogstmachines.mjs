// De maïshakselaar en de gele kipper: kloppen de modellen, bewegen alle delen de goede kant op en past de kipper achter de
// trekker? Met `beeld` erachter komen er plaatjes in werk/. Ze staan nog niet in het dorp, dus deze test zet ze zelf neer.
import { strict as assert } from 'node:assert';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { build } from 'esbuild';
import { browser, luister, server, WERK, WORTEL } from './gereedschap.mjs';

const lees = (n) => JSON.parse(readFileSync(path.join(WORTEL, `public/data/${n}.json`))),
  driehoeken = (m, keer = {}) => Object.entries(m.delen).reduce((t, [n, d]) => t + (d[1] / 3) * (keer[n] ?? 1), 0),
  H = lees('hakselaar'),
  K = lees('gelekipper');
for (const d of ['hakselaar', 'glas', 'stuur', 'pijp', 'uitwerpklep', 'bek', 'trommel', 'voorwiel', 'achterwiel'])
  assert.ok(H.delen[d], `de hakselaar mist ${d}`);
for (const d of ['kipper', 'bak', 'klep', 'cilinder', 'vracht', 'hoop', 'karwiel'])
  assert.ok(K.delen[d], `de kipper mist ${d}`);
// licht genoeg om samen in beeld te zijn
const samen = [
  driehoeken(H, { trommel: H.trommels.length, voorwiel: 2, achterwiel: 2 }),
  driehoeken(K, { karwiel: 4 }),
];
assert.ok(samen[0] < 26000 && samen[1] < 15000, `te zwaar: ${samen}`);
// twee assen dicht bij elkaar: de banden raken elkaar net niet
assert.equal(K.assen.length, 2);
const tussen = K.assen[0] - K.assen[1] - 2 * K.wielen.kar[2];
assert.ok(tussen > 0.08 && tussen < 0.4, `ruimte tussen de banden ${tussen}`);
// de pijp komt hoog genoeg boven de kipper langs
assert.ok(H.voet[1] + H.eind[1] > K.bak[3] + 1, 'de pijp zit te laag voor deze kipper');
console.log('modellen goed', samen.map(Math.round).join(' en '), 'driehoeken');

const { outputFiles } = await build({
  stdin: {
    contents: `export { Hakselaar } from './src/hakselaar.js'; export { GeleKipper } from './src/gelekipper.js';
      export { laadModel } from './src/voertuig.js';`,
    resolveDir: WORTEL,
  },
  bundle: true,
  format: 'iife',
  globalName: '__oogst',
  write: false,
});
const s = await server(),
  b = await browser(),
  p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage(),
  fouten = [];
p.on('pageerror', (e) => fouten.push(e.message));
luister(p);
await p.addInitScript(() => {
  let rij = [],
    t = 0;
  window.requestAnimationFrame = (f) => rij.push(f);
  window.__frame = () => {
    t += 33;
    const l = rij;
    rij = [];
    for (const f of l) f(performance.now() + t);
  };
  try {
    localStorage.setItem('md_kw', '"laag"');
    localStorage.setItem('md_geluid', 'false');
  } catch {}
});
await p.goto(s.url);
await p.waitForFunction(() => window.__md?.BK?.klaar && __md.R.vloot.chinook, null, { timeout: 90000, polling: 100 });
await p.click('#b_trekker');
await p.waitForFunction(() => __md.R.v?.soort === 'trekker', null, { timeout: 60000, polling: 100 });
await p.evaluate(() => __frame());
await p.addScriptTag({ content: outputFiles[0].text });

const uit = await p.evaluate(async () => {
  const { M, R, LB } = __md,
    { Hakselaar, GeleKipper, laadModel } = __oogst,
    [h, k] = await Promise.all(['hakselaar', 'gelekipper'].map((n) => laadModel(M.L, n))),
    H = new Hakselaar(M, h),
    zinnen = [],
    K = new GeleKipper(M, k, M.weiland, { zeg: (w) => zinnen.push(w) }),
    { L } = LB,
    kijk = Math.atan2(-L.langs[0], -L.langs[1]),
    [x, z] = L.uit(20, 40);
  M.leven.push(H, K);
  Object.assign(window, { H, K });
  const o = {};
  // ---- de hakselaar ----
  H.toon(true);
  H.verzet({ x, z, kijk });
  H.gerold = 0;
  const T = (g) => {
      const e = g.matrixWorld.elements,
        dx = e[12] - H.x,
        dz = e[14] - H.z,
        s = Math.sin(kijk),
        c = Math.cos(kijk);
      return [-s * dx - c * dz, -c * dx + s * dz, e[13]]; // vooruit, links, omhoog
    },
    tel = (n) => {
      for (let i = 0; i < n * 20; i++) H.tik(0.05);
    },
    plek = (d) => {
      const [a, y, b] = d.plek,
        s = Math.sin(kijk),
        c = Math.cos(kijk);
      return [-s * (a - H.x) - c * (b - H.z), -c * (a - H.x) + s * (b - H.z), y];
    };
  tel(1);
  o.rust = [T(H.G.klep), plek(H.straal)];
  H.wil.pijp = Math.PI / 2;
  tel(4);
  o.links = [T(H.G.klep), plek(H.straal)];
  // een plek rechts naast hem aanwijzen
  o.kan = H.richt(...H.uit(-1, -6));
  tel(6);
  o.rechts = [T(H.G.klep), H.pijp];
  o.kanNiet = H.richt(...H.uit(8, 0));
  o.haaltEerst = H.haalt;
  // de punten van de maïsbek zakken
  H.G.bek.children[0].geometry.computeBoundingBox;
  const punt = () => {
    const v = H.G.bek.matrixWorld.elements;
    return v[13] + v[9] * -1.9; // 1,9 meter vooruit langs de bek
  };
  o.punt = [punt()];
  Object.assign(H.wil, { laag: 1, toeren: 1 });
  tel(3);
  o.punt.push(punt());
  o.haalt = H.haalt;
  const d = H.draai;
  tel(0.3);
  o.draait = H.draai !== d;
  o.messen = H.messen.flat();
  o.raak = [H.raak(...H.uit(-2, 0), 0), H.raak(...H.uit(2.6, 2), 0), H.raak(...H.uit(-2, 2), 0)].map(Boolean);
  // ---- de kipper, achter je eigen trekker ----
  R.v.neerzetten(...L.uit(20, 26), kijk);
  R.R.begin(R.v);
  K.verzet({ x: R.v.x + Math.sin(kijk) * 7, z: R.v.z + Math.cos(kijk) * 7, kijk });
  K.toon(true);
  K.koppel(R.v);
  const q = K.kar.achter(...R.v.haak(), kijk);
  K.verzet(q);
  K.gerold = 0;
  K.plaats();
  const [ox, oz] = K.kar.oog(),
    [hx, hz] = R.v.haak();
  o.haak = Math.hypot(ox - hx, oz - hz);
  o.wielen = K.wielen.length;
  // hij rolt vooruit: alle vier de wielen draaien evenveel
  K.gerold = 0.3;
  K.plaats();
  o.rol = K.wielen.map((w) => Math.abs(w.m.rotation.x));
  K.v = 0;
  o.waarom = K.waarom();
  R.v.motor = true;
  K.wil = true;
  const top = () => K.bak.children[0] && K.uit(0, 0);
  o.onder = top();
  for (let i = 0; i < 60; i++) K.beweeg(0.05);
  K.plaats();
  o.half = [K.kiep, K.vol];
  return o;
});
const dicht = (a, b, e = 0.05) => assert.ok(Math.abs(a - b) < e, `${a} is geen ${b}`);
const [vx, vh] = H.voet,
  ver = -H.eind[0];
dicht(uit.rust[0][0], vx - ver);
dicht(uit.rust[0][1], 0);
dicht(uit.rust[0][2], vh + H.eind[1], 0.1);
dicht(uit.links[0][1], ver); // plus is naar links
dicht(uit.links[0][0], vx);
dicht(uit.links[1][1], ver + 0.3); // de straal begint bij de klep
assert.equal(uit.kan, true);
assert.ok(uit.rechts[0][1] < -4, 'richt() draait de verkeerde kant op');
assert.equal(uit.kanNiet, false, 'recht vooruit kan de pijp niet');
assert.equal(uit.haaltEerst, false);
assert.equal(uit.haalt, true);
assert.ok(uit.punt[0] - uit.punt[1] > 0.6, 'de maïsbek zakt niet');
assert.ok(uit.punt[1] > 0.4, 'de maïsbek staat scheef');
assert.equal(uit.draait, true);
dicht(Math.hypot(uit.messen[0] - uit.messen[2], uit.messen[1] - uit.messen[3]), H.breed);
assert.deepEqual(uit.raak, [true, true, false]);
dicht(uit.haak, 0, 0.02);
assert.equal(uit.wielen, 4);
for (const r of uit.rol) dicht(r, 0.3 / K.wielen.kar[2], 0.01);
assert.equal(uit.waarom, null, 'hij mag hier kiepen');
assert.ok(uit.half[0] > 0.6 && uit.half[1] < 1, 'hij kiept niet leeg');
console.log('bewegen goed');

if (process.argv[2] === 'beeld') {
  const kiek = async (naam, wie, v, l, y, doel, y1, fov = 40, zet = '') => {
    const u = await p.evaluate(
      ([wie, v, l, y, doel, y1, fov, zet]) => {
        const { M } = __md,
          W = window[wie];
        new Function(zet)();
        const [x, z] = W.uit(v, l),
          [a, b] = W.uit(...doel);
        for (let i = 0; i < 8; i++) {
          H.plaats();
          K.plaats();
          M.teken(x, y, z, Math.atan2(x - a, z - b), Math.atan2(y1 - y, Math.hypot(a - x, b - z)), 0.03, { fov });
        }
        M.R.getContext().finish();
        return document.querySelector('canvas').toDataURL('image/jpeg', 0.92);
      },
      [wie, v, l, y, doel, y1, fov, zet],
    );
    writeFileSync(path.join(WERK, `oogst_${naam}.jpg`), Buffer.from(u.split(',')[1], 'base64'));
  };
  const laag = 'H.laag=1;H.pijp=0;',
    op = 'H.laag=0;H.pijp=1.4;H.klep=.6;',
    neer = 'K.kiep=0;K.vol=1;K.H.toon(false);';
  await kiek('h_schuin', 'H', 9, 7, 3.2, [-0.6, 0], 1.9, 45, laag);
  await kiek('h_zij', 'H', -1, 14, 2.4, [-1, 0], 2.2, 50, laag);
  await kiek('h_achter', 'H', -10, 6, 4, [-1, 0], 2, 48, op);
  await kiek('h_bek', 'H', 6.5, 2.8, 2.4, [2.4, 0], 0.9, 50, laag);
  await kiek('h_cabine', 'H', 5, 3.2, 3.4, [0.6, 0], 2.7, 40, op);
  await kiek('k_schuin', 'K', 8.5, 6, 3, [0.4, 0], 1.6, 45, neer);
  await kiek('k_zij', 'K', 0.8, 11, 2, [0.8, 0], 1.6, 45, neer);
  await kiek('k_achter', 'K', -7, 5, 3.4, [0, 0], 1.6, 45, neer);
  await kiek('k_kiept', 'K', -6, 9, 3, [0, 0], 2, 50, 'K.kiep=.75;K.vol=.5;');
}
assert.deepEqual(fouten, []);
console.log('goed');
process.exit();
