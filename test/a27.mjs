// Rijdt zelf een rondje over de A27: vanaf de rotonde bij Maartensdijk de snelweg op, bij Hilversum eraf en weer terug.
//   node test/a27.mjs
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import { browser, luister, server, WORTEL } from './gereedschap.mjs';
import { Rijdek, BAAN, RIT, WEG } from '../src/rijdek.js';

const dorp = (x, z) => x >= -1378 && x < 670 && -z >= -920 && -z < 360,
  D = new Rijdek(
    JSON.parse(fs.readFileSync(path.join(WORTEL, 'public/data/a27.json'))).stroken,
    [-2284, -2286, 1732, 1730],
    dorp,
  );
// midden op elke strook kun je rijden, zonder sprongen in de hoogte; naast een hoge weg niet
for (const q of D.S) {
  let h = q.P[0][2];
  for (let s = 1; s < q.lang - 1; s += 2) {
    const [x, z, , y] = D.plek(q, s, 0);
    assert.equal(D.vast(x, z, h), false, `${q.n} zit dicht op ${s}`);
    const g = D.hoogte(x, z, h);
    assert.ok(Math.abs(g - h) < 0.7, `${q.n} springt ${g - h} m op ${s}`);
    h = g;
    void y;
  }
}
const [zuid, noord] = D.banen;
assert.ok(zuid.lang > 9000 && noord.lang > 9000);
for (const q of D.S) {
  if (q.s > WEG) continue;
  const [x, z, , y] = D.plek(q, q.lang / 2, D.bij(...D.plek(q, q.lang / 2, 0)).find((p) => p.q === q).b + 0.5);
  if (y > 1 && !dorp(x, z)) assert.equal(D.vast(x, z, y), true, `je kunt van ${q.n} af vallen`);
}
// onder het viaduct bij het dorp en onder de N234 door kun je op de grond gewoon verder
assert.equal(D.op(-1134, -22, 0), null);
assert.equal(D.vast(-1134, -22, 0), undefined);
const brug = D.S.find((q) => q.n === 'N234'),
  [bx, bz] = D.plek(brug, 195, 0);
assert.ok(D.hoogte(bx, bz, 7) > 5 && !(D.hoogte(bx, bz, 0) > 1));
// aan het eind keer je om, verder niet
assert.ok(D.keer(...D.plek(noord, noord.lang - 50, 2).slice(0, 2), D.plek(noord, noord.lang - 50, 0)[3]));
assert.equal(D.keer(...D.plek(noord, 5000, 2).slice(0, 2), D.plek(noord, 5000, 0)[3]), null);

const s = await server(),
  b = await browser(),
  p = await b.newPage({ viewport: { width: 320, height: 180 } });
luister(p);
await p.goto(`${s.url}test.html?k=laag&b=320&h=180&x=-1100&z=-19&alles=1&veld=0`);
await p.evaluate(() => window.klaar);
await p.evaluate(() => haalLeven());
const uitslag = await p.evaluate(
  async ([BAAN, RIT, WEG]) => {
    S.aan = false;
    V.snelweg.toon(false); // eerst zonder verkeer
    await instap('auto', -1100, -19, 0);
    const { v } = R,
      D = M.dek,
      rit = (nr, baan, op) => D.S.find((q) => q.s === RIT && q.n === nr && q.baan === baan && q.op === op),
      weg = D.S.filter((q) => q.s === WEG),
      uit = [];
    // van strook naar strook; op de snelweg zelf slaat hij het lange stuk over
    const stuk = (q, van, tot, o = 0) => {
        const P = [],
          stap = Math.sign(tot - van) * 4;
        for (let s = van; stap > 0 ? s < tot : s > tot; s += stap) P.push(D.plek(q, s, o));
        return P;
      },
      bij = (q, x, z) => D.bij(x, z).find((p) => p.q === q)?.s,
      rijd = (naam, P, tempo, vers) => {
        const [x, z] = P[0],
          kijk = Math.atan2(-(P[1][0] - x), -(P[1][1] - z));
        if (vers) v.neerzetten(x, z, kijk, P[0][3]);
        const waar = [];
        let i = 0,
          stoot = 0,
          top = 0;
        v.opStoot = () => {
          if (stoot++ < 3) waar.push([v.x, -v.z, v.h, v.v, i, P.length].map((q) => +q.toFixed(1)));
        };
        for (let n = 0; n < 6000 && stoot < 20 && i < P.length - 2; n++) {
          while (i < P.length - 2 && Math.hypot(P[i][0] - v.x, P[i][1] - v.z) < 5 + Math.abs(v.v) * 0.45) i++;
          const dx = P[i][0] - v.x,
            dz = P[i][1] - v.z,
            wil = Math.atan2(-dx, -dz),
            e = Math.atan2(Math.sin(wil - v.kijk), Math.cos(wil - v.kijk));
          Object.assign(v.in, {
            stuur: Math.max(-1, Math.min(1, -e * 3.2)),
            gas: v.v < tempo ? 0.8 : 0,
            rem: v.v > tempo + 3 ? 0.6 : 0,
            hand: 0,
            turbo: 0,
          });
          v.motor = true;
          v.tik(0.05);
          top = Math.max(top, v.h);
        }
        uit.push({
          naam,
          klaar: i >= P.length - 2,
          stoot,
          waar,
          top,
          h: v.h,
          naast: Math.hypot(P[i][0] - v.x, P[i][1] - v.z),
        });
      };
    const [n234, n417] = weg,
      oost = weg[3],
      [zuid, noord] = D.banen,
      op = (q, r, eind) => {
        const [x, z] = D.plek(r, eind ? r.lang - 1 : 1, 0);
        return bij(q, x, z);
      };
    // de weg vanaf het dorp omhoog, over de rotonde naar het viaduct
    const ring = D.S.find((q) => q.n === 'Rotonde'),
      a = rit('32', 1, 1);
    rijd(
      'naar het viaduct',
      [
        ...stuk(n417, n417.lang - 20, 4, -2.5),
        ...stuk(ring, ring.lang - 2, ring.lang * 0.3),
        ...stuk(n234, 6, op(n234, a, false) - 8, 2.5),
        ...stuk(a, 4, 40),
      ],
      8,
      true,
    );
    rijd(
      'oprit Bilthoven',
      [...stuk(a, 40, a.lang - 30), ...stuk(noord, op(noord, a, true) + 20, op(noord, a, true) + 400, 2.5)],
      24,
    );
    const c = rit('33', 1, 0),
      d = rit('33', 0, 1),
      s0 = op(noord, c, false);
    rijd('afrit Hilversum', [...stuk(noord, s0 - 500, s0 + 10, 2.5), ...stuk(c, 60, c.lang - 6)], 18, true);
    rijd(
      'over de snelweg en terug',
      [
        ...stuk(oost, op(oost, c, true) - 4, op(oost, d, false) + 8, 0),
        ...stuk(d, 8, d.lang - 20),
        ...stuk(zuid, op(zuid, d, true) + 20, op(zuid, d, true) + 300, 2.5),
      ],
      9,
    );
    const e = rit('32', 0, 0),
      s1 = op(zuid, e, false);
    rijd('langs het dorp', [...stuk(zuid, s1 - 1500, s1 + 10, 2.5), ...stuk(e, 60, e.lang - 6)], 24, true);
    // verkeer remt voor wie stilstaat
    const [x, z, k, h] = D.plek(noord, 5000, 2.5);
    v.neerzetten(x, z, k, h);
    v.in.gas = v.in.rem = 0;
    V.snelweg.toon(true);
    let dicht = 1e9;
    for (let t = 0; t < 60; t += 0.05) {
      V.tik(0.05, { x, z, vx: 0, vz: 0, maat: [4.5, 2, 1.3], h }, [], null);
      for (const q of V.snelweg.A)
        if (q.b === 1 && q.x !== undefined && Math.abs((q.x - x) * Math.cos(k) - (q.z - z) * Math.sin(k)) < 1.6)
          dicht = Math.min(dicht, Math.hypot(q.x - x, q.z - z));
    }
    return { uit, dicht, soort: v.ondergrond(), auto: V.snelweg.A.length };
  },
  [BAAN, RIT, WEG],
);
for (const u of uitslag.uit) console.log(JSON.stringify(u));
for (const u of uitslag.uit) assert.ok(u.klaar && u.stoot === 0, `${u.naam} lukt niet`);
assert.ok(uitslag.uit[0].top > 5, 'het viaduct is niet hoog');
assert.equal(uitslag.soort, 'weg');
assert.ok(uitslag.dicht > 4.3 && uitslag.dicht < 40, 'het verkeer stopt niet netjes: ' + uitslag.dicht);
// het wegdek heeft korrel: van dichtbij verschillen beeldpunten naast elkaar
const korrel = await p.evaluate(() => {
  const x = -990,
    z = -380,
    gl = M.R.getContext(),
    { b, h } = M,
    A = new Uint8Array(b * h * 4);
  for (let i = 0; i < 20; i++) M.teken(x, M.dek.hoogte(x, z, 1.5) + 1.3, z, (-197 * Math.PI) / 180, -0.6, 0.03);
  gl.readPixels(0, 0, b, h, gl.RGBA, gl.UNSIGNED_BYTE, A);
  let som = 0,
    n = 0,
    licht = 0;
  for (let j = 4; j < h / 2; j++)
    for (let i = (b * 0.3) | 0; i < b * 0.7; i++) {
      const k = (j * b + i) * 4;
      som += Math.abs(A[k] - (A[k - 4] + A[k + 4]) / 2);
      licht += A[k];
      n++;
    }
  return [som / licht, licht / n];
});
console.log('korrel van het wegdek', korrel[0].toFixed(4), 'licht', korrel[1].toFixed(0));
assert.ok(korrel[0] > 0.016, 'Het wegdek is vlak: ' + korrel[0]);
// onder de viaducten zie je liggers met naden: recht omhoog gekeken wisselen licht en donker elkaar af
for (const [naam, x, z] of [
  ['Dorpsweg', -1128, -20],
  ['N234', ...D.plek(brug, 110, 0).slice(0, 2)],
]) {
  const naden = await p.evaluate(
    ([x, z]) => {
      const gl = M.R.getContext(),
        { b, h } = M,
        A = new Uint8Array(b * h * 4);
      for (let i = 0; i < 20; i++) M.teken(x, 1.7, z, 0.3, 1.45, 0.03);
      gl.readPixels(0, 0, b, h, gl.RGBA, gl.UNSIGNED_BYTE, A);
      const L = [];
      for (let k = 0; k < A.length; k += 4) L.push(A[k + 1]);
      L.sort((p, q) => p - q);
      return L[(L.length * 0.03) | 0] / L[L.length >> 1];
    },
    [x, z],
  );
  console.log('naden onder het viaduct', naam, naden.toFixed(3));
  assert.ok(naden < 0.6, `Het viaduct ${naam} is van onderen vlak: ${naden}`);
}
await b.close();
s.stop();
console.log('goed');
