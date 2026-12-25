// Meet de rieten daken na in de gebouwde wereld, en kijkt of de ramen met kleine ruiten goed getekend worden.
//   node test/boerderij.mjs          alleen controleren
//   node test/boerderij.mjs beeld    maakt ook beelden in werk/boerderij_*.jpg
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import assert from 'node:assert/strict';
import { browser, luister, server, WERK } from './gereedschap.mjs';

const metBeeld = process.argv.includes('beeld');
const RIET = 15, // nummer van het materiaal, zie wereld.js
  RUIT = 120, // vanaf hier: ramen met kleine ruiten
  CEL = 0.1; // zo fijn wordt de hoogte van het riet nagemeten, in meters

// een punt op elk rieten dak, [x, noord], met de hoogte van de nok in 3D BAG en hoeveel ramen met
// kleine ruiten er op zijn minst in zitten
const DAKEN = {
  'hoog voorhuis': [-600, 73, 11.8, 24],
  'groene luiken': [-888, 53, 8.4, 14],
  'donkere luiken': [-522, 56, 8.4, 12],
  'witte gevel': [-191, 36, 8.5, 14],
  'hoek van de Otto Doornenbalweg': [315, 53, 7.7, 8],
  'huis met erker ernaast': [350, 60, 7.6, 8],
};

// ---- de wereld uitpakken: per blok de punten met hun materiaal, zoals laad.js het doet ----
const map = 'public/data/',
  delen = JSON.parse(fs.readFileSync(map + 'dorp.json')).delen;
const blokken = Object.entries(delen).flatMap(([naam, lijst]) => {
  const b = fs.readFileSync(`${map}${naam}.bin`);
  return lijst.map(([a, l]) => {
    const d = zlib.gunzipSync(b.subarray(a, a + l)),
      nv = d.readUInt32LE(4),
      ni = d.readUInt32LE(8),
      mode = d.readUInt32LE(12),
      [cx, cy] = [d.readFloatLE(16), d.readFloatLE(20)],
      kol = (i) => d.subarray(24 + i * nv, 24 + (i + 1) * nv),
      kort = (i) => {
        const [p, q] = [kol(i), kol(i + 1)];
        return Float32Array.from({ length: nv }, (_, j) => (((p[j] | (q[j] << 8)) << 16) >> 16) / 100);
      },
      [x, z, zuid, maat] = [kort(0), kort(2), kort(4), kort(6)],
      ny = new Int8Array(kol(9)),
      soort = kol(19),
      I = new Uint32Array(ni),
      rest = 24 + nv * 20;
    for (let i = 0, v = 0; i < ni; i++) {
      let q = 0;
      for (let k = 0; k < (mode === 1 ? 2 : 4); k++) q += d[rest + k * ni + i] * 2 ** (8 * k);
      v += q % 2 ? -(q + 1) / 2 : q / 2;
      I[i] = v;
    }
    return { x: x.map((v) => v + cx), noord: zuid.map((v) => cy - v), z, maat, ny, soort, I };
  });
});

// ---- 1. het riet zelf: de hoogte per tien centimeter, en geen muur die erdoorheen steekt ----
const hoogte = new Map(),
  plek = (x, y) => Math.round(x / CEL) * 100000 + Math.round(y / CEL);
let driehoeken = 0;
for (const b of blokken)
  for (let i = 0; i < b.I.length; i += 3) {
    const t = [b.I[i], b.I[i + 1], b.I[i + 2]];
    if (b.soort[t[0]] !== RIET) continue;
    driehoeken++;
    if (t.some((j) => b.ny[j] < 20)) continue; // de rand en de onderkant
    const [X, Y, Z] = [b.x, b.noord, b.z].map((v) => t.map((j) => v[j])),
      det = (X[1] - X[0]) * (Y[2] - Y[0]) - (X[2] - X[0]) * (Y[1] - Y[0]);
    if (Math.abs(det) < 1e-6) continue;
    for (let gx = Math.ceil(Math.min(...X) / CEL); gx * CEL <= Math.max(...X); gx++)
      for (let gy = Math.ceil(Math.min(...Y) / CEL); gy * CEL <= Math.max(...Y); gy++) {
        const [dx, dy] = [gx * CEL - X[0], gy * CEL - Y[0]],
          v = (dx * (Y[2] - Y[0]) - (X[2] - X[0]) * dy) / det,
          w = ((X[1] - X[0]) * dy - dx * (Y[1] - Y[0])) / det;
        if (v < -1e-4 || w < -1e-4 || v + w > 1.0001) continue;
        const h = Z[0] + v * (Z[1] - Z[0]) + w * (Z[2] - Z[0]),
          k = gx * 100000 + gy;
        if (!(hoogte.get(k) > h)) hoogte.set(k, h);
      }
  }
console.log('riet', driehoeken, 'driehoeken,', Math.round(hoogte.size * CEL * CEL), 'vierkante meter');
assert.ok(driehoeken > 5000 && driehoeken < 25000, 'riet is een kap, en die is niet zwaarder dan nodig');
let laagst = 99;
for (const h of hoogte.values()) laagst = Math.min(laagst, h);
console.log('laagste rand', laagst.toFixed(2), 'm');
assert.ok(laagst > 1.75, 'onder elk rieten dak kun je staan');

let muur = 0,
  door = 0;
for (const b of blokken)
  for (let i = 0; i < b.x.length; i++) {
    if (b.soort[i] > 6 || Math.abs(b.ny[i]) > 20) continue; // alleen muren
    const h = hoogte.get(plek(b.x[i], b.noord[i]));
    if (h === undefined || b.z[i] < 1.5) continue;
    muur++;
    if (b.z[i] > h + 0.02 && b.z[i] < h + 0.6) door++;
  }
console.log('punten van muren onder het riet', muur, 'waarvan erdoorheen', door);
assert.ok(muur > 200, 'er staan muren onder het riet');
assert.ok(door <= muur * 0.01, 'geen muur steekt door het riet');

// ---- 2. per huis: hoe hoog de nok is, en genoeg ramen met kleine ruiten ----
const ramen = [];
for (const b of blokken)
  for (let i = 0; i + 5 < b.I.length; i += 3) {
    const [a, c, d, a2, d2, e] = b.I.subarray(i, i + 6);
    if (b.soort[a] < RUIT || a !== a2 || d !== d2) continue; // een raam is een vierhoek: twee driehoeken met een gedeelde zijde
    const P = [a, c, d, e].map((j) => [b.x[j], b.noord[j], b.z[j]]);
    ramen.push({ nr: b.soort[a] - RUIT, P, m: [0, 1, 2].map((k) => (P[0][k] + P[2][k]) / 2) });
    i += 3;
  }
for (const [naam, [x, y, nok, min]] of Object.entries(DAKEN)) {
  let top = 0;
  for (let a = -9; a <= 9; a += CEL)
    for (let c = -9; c <= 9; c += CEL) top = Math.max(top, hoogte.get(plek(x + a, y + c)) || 0);
  const n = ramen.filter((r) => Math.hypot(r.m[0] - x, r.m[1] - y) < 22).length;
  console.log(naam, 'nok', top.toFixed(2), 'ramen', n);
  assert.ok(Math.abs(top - nok) < 0.5, `${naam}: de nok zit op ${top.toFixed(1)} m en niet op ${nok}`);
  assert.ok(n >= min, `${naam}: maar ${n} ramen met kleine ruiten`);
}

// ---- 3. in beeld: een licht kozijn, donker glas en lichte roeden, en het schuifraam in de goede kleur ----
const s = await server(),
  b = await browser(),
  p = await b.newPage({ viewport: { width: 640, height: 480 } });
const fouten = [];
p.on('pageerror', (e) => fouten.push(e.message));
luister(p);
await p.goto(`${s.url}test.html?k=midden&b=640&h=480&alles=1&veld=0&x=-600&z=-40`);
await p.evaluate(() => window.klaar.then(() => (M.eigenFov = true)));
/** tekent vanaf een plek, [x, noord, oog, kijk, hoogtehoek, beeldhoek], en leest de kleur op een paar punten in de wereld */
const kijk = (pos, punten = [], n = 8) =>
  p.evaluate(
    ([[x, y, z, k, h, f], punten, n]) => {
      const g = Math.PI / 180;
      M.cam.fov = f;
      M.B.leeg = true;
      for (let i = 0; i < n; i++) {
        M.teken(x, z, -y, -k * g, h * g, i ? 1 / 60 : 1.3);
        if (i === 2 || i === 4) M.belichting(0, true);
      }
      const d = document.getElementById('doek'),
        c = new OffscreenCanvas(d.width, d.height),
        t = c.getContext('2d', { willReadFrequently: true });
      t.drawImage(d, 0, 0);
      return {
        jpg: d.toDataURL('image/jpeg', 0.92),
        tri: M.R.info.render.triangles,
        licht: punten.map(([x, y, z]) => {
          const q = M.cam.position.clone().set(x, z, -y).project(M.cam),
            v = t.getImageData((q.x * 0.5 + 0.5) * d.width, (0.5 - q.y * 0.5) * d.height, 1, 1).data;
          return Math.round(0.3 * v[0] + 0.59 * v[1] + 0.11 * v[2]);
        }),
      };
    },
    [pos, punten, n],
  );
const bewaar = (naam, jpg) =>
  metBeeld && fs.writeFileSync(path.join(WERK, `boerderij_${naam}.jpg`), Buffer.from(jpg.split(',')[1], 'base64'));
for (const [naam, x, y] of [
  ['raam_hoog', -608.7, 58.0],
  ['raam_wit', -192.6, 23.8],
  ['raam_luik', -527.7, 46.5],
]) {
  const r = ramen.reduce((a, q) =>
      Math.hypot(q.m[0] - x, q.m[1] - y, q.m[2] - 1.9) < Math.hypot(a.m[0] - x, a.m[1] - y, a.m[2] - 1.9) ? q : a,
    ),
    [A, B, , D] = r.P,
    breed = Math.hypot(B[0] - A[0], B[1] - A[1]),
    hoog = D[2] - A[2],
    u = [(B[0] - A[0]) / breed, (B[1] - A[1]) / breed],
    uit = [u[1], -u[0]], // rechts van de kijkrichting langs de muur is naar buiten
    donker = r.nr >= 32,
    [nb, nh] = [(r.nr % 4) + 1, (Math.floor(r.nr / 4) % 8) + 1],
    op = (a, z) => [A[0] + u[0] * a, A[1] + u[1] * a, A[2] + z],
    ruit = [(breed - 0.32) / nb, (hoog - 0.32) / nh],
    o = [r.m[0] + uit[0] * 2.6, r.m[1] + uit[1] * 2.6],
    midden = [0.16 + ruit[0] / 2, 0.16 + ruit[1] * 1.5];
  const { licht, jpg } = await kijk(
    [...o, r.m[2], (Math.atan2(-uit[0], -uit[1]) * 180) / Math.PI, 0, 60],
    [op(0.05, hoog / 2), op(0.135, midden[1]), op(...midden), op(0.16 + ruit[0], midden[1])],
  );
  bewaar(naam, jpg);
  const [kozijn, schuif, glas, roede] = licht;
  console.log(naam, `${nb}x${nh}`, donker ? 'donker' : 'licht', JSON.stringify({ kozijn, schuif, glas, roede }));
  assert.ok(roede > glas * 1.25, `${naam}: de roeden zijn niet te zien`);
  assert.ok(donker ? schuif < kozijn * 0.6 : schuif > kozijn * 0.6, `${naam}: het schuifraam heeft de verkeerde kleur`);
}
if (metBeeld)
  for (const [naam, pos] of Object.entries({
    hoog: [-617, 38, 1.65, 17, 9, 60],
    hoog_opzij: [-627, 82, 3, 110, 2, 65],
    hoog_achter: [-598, 96, 14, 205, -12, 60],
    groen: [-887, 25, 1.65, 342, 8, 65],
    luiken: [-540, 33, 1.65, 30, 7, 60],
    wit: [-193, 14, 1.65, 3, 8, 65],
    wit_achter: [-178, 58, 5, 225, -3, 65],
    hoek: [329, 70, 1.65, 218, 6, 62],
    hoek_overkant: [338, 76, 1.65, 145, 6, 62],
    bij_de_bantamlaan: [478, 96, 2, 85, 4, 70],
  })) {
    const { jpg, tri } = await kijk(pos, [], 20);
    bewaar(naam, jpg);
    console.log(naam, tri, 'driehoeken');
  }
assert.deepEqual(fouten, [], 'geen fouten op de pagina');
await b.close();
s.stop();
console.log('boerderijen goed');
