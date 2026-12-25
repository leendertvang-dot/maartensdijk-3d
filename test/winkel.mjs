// Kijkt of elke winkelruit weet in welke kamer hij uitkijkt, en of de winkel achter het glas meeschuift als je erlangs loopt.
//   node test/winkel.mjs          alleen controleren
//   node test/winkel.mjs beeld    maakt ook beelden in werk/winkel_*.jpg
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import assert from 'node:assert/strict';
import { browser, luister, server, WERK } from './gereedschap.mjs';

const metBeeld = process.argv.includes('beeld');
const NUMMER = 190, // eerste nummer van een winkelruit, zie winkel.js
  SOORTEN = 'supermarkt bakker bloemist kapper drogist boeken kleding eetzaak slager kantoor'.split(' '),
  WIJD = 31;

// ---- 1. de ruiten in de gebouwde wereld, teruggerekend naar hun kamer zoals wereld.js dat doet ----
const map = 'public/data/',
  delen = JSON.parse(fs.readFileSync(map + 'dorp.json')).delen,
  ruiten = [];
for (const [naam, lijst] of Object.entries(delen)) {
  const b = fs.readFileSync(`${map}${naam}.bin`);
  for (const [a, l] of lijst) {
    const d = zlib.gunzipSync(b.subarray(a, a + l)),
      nv = d.readUInt32LE(4),
      ni = d.readUInt32LE(8),
      breed = d.readUInt32LE(12) === 1 ? 2 : 4,
      [cx, cy] = [d.readFloatLE(16), d.readFloatLE(20)],
      byte = (k, i) => d[24 + k * nv + i],
      kort = (k, i) => (((byte(k, i) | (byte(k + 1, i) << 8)) << 16) >> 16) / 100,
      klein = (k, i) => (byte(k, i) << 24) >> 24,
      I = [];
    for (let i = 0, v = 0; i < ni; i++) {
      let q = 0;
      for (let k = 0; k < breed; k++) q += d[24 + nv * 20 + k * ni + i] * 2 ** (8 * k);
      v += q % 2 ? -(q + 1) / 2 : q / 2;
      I.push(v);
    }
    for (let i = 0; i + 5 < ni; i += 3) {
      if (byte(19, I[i]) < NUMMER || I[i] !== I[i + 3] || I[i + 2] !== I[i + 4]) continue;
      const P = [I[i], I[i + 1], I[i + 2], I[i + 5]].map((j) => {
        const n = [klein(8, j), klein(10, j)].map((v) => v / Math.hypot(klein(8, j), klein(10, j))),
          [x, z] = [kort(0, j) + cx, kort(4, j) - cy],
          [u, v] = [kort(12, j), kort(14, j)],
          cijfers = [Math.floor(u / 10), Math.floor(v / 10)],
          langs = x * n[1] - z * n[0];
        return { x, z, y: kort(2, j), n, cijfers, langs, los: langs - (u - cijfers[0] * 10 - 1) - cijfers[0] * 0.5 };
      });
      const wijd = P[0].cijfers[1] >= WIJD;
      ruiten.push({
        soort: SOORTEN[byte(19, I[i]) - NUMMER],
        P,
        n: P[0].n,
        links: wijd ? 0 : Math.floor(P[0].los),
        breed: P[0].cijfers[1] / 2,
        wijd,
      });
      i += 3;
    }
  }
}
const kamers = {};
for (const r of ruiten) {
  assert.ok(r.soort, 'onbekende soort winkel');
  if (r.wijd) continue;
  for (const p of r.P) {
    assert.equal(Math.floor(p.los), r.links, `${r.soort}: de hoeken van een ruit horen bij dezelfde kamer`);
    const rest = p.los - r.links;
    assert.ok(rest > 0.2 && rest < 0.8, `${r.soort}: te dicht bij het afronden (${rest.toFixed(2)})`);
    assert.ok(p.langs > r.links && p.langs < r.links + r.breed, `${r.soort}: de ruit valt buiten zijn kamer`);
  }
  const k = [r.soort, r.links, r.breed, ...r.n.map((v) => v.toFixed(2))].join();
  kamers[k] = (kamers[k] || 0) + 1;
}
const soorten = new Set(ruiten.map((r) => r.soort));
console.log('ruiten', ruiten.length, 'winkels', Object.keys(kamers).length + 1, 'soorten', [...soorten].join(', '));
assert.ok(ruiten.length > 100 && Object.keys(kamers).length > 14, 'er zijn genoeg winkels');
assert.equal(soorten.size, SOORTEN.length, 'elke soort winkel komt ergens voor');

// ---- 2. in beeld: loop je een halve meter door, dan schuift de winkel achter het glas mee. Een plaatje op de ruit blijft staan ----
const s = await server(),
  b = await browser(),
  p = await b.newPage({ viewport: { width: 640, height: 400 } });
const fouten = [];
p.on('pageerror', (e) => fouten.push(e.message));
luister(p);
await p.goto(`${s.url}test.html?k=midden&b=640&h=400&alles=1&veld=0&x=-568&z=280`);
await p.evaluate(() => window.klaar.then(() => (M.eigenFov = true)));
/** tekent vanaf pos = [x, z, oog, kijk, hoogtehoek, beeldhoek] en leest de kleur op punten in de wereld */
const kijk = (pos, punten = [], n = 8) =>
  p.evaluate(
    ([[x, z, y, k, h, f], punten, n]) => {
      const g = Math.PI / 180;
      M.cam.fov = f;
      M.B.leeg = true;
      for (let i = 0; i < n; i++) {
        M.teken(x, y, z, -k * g, h * g, i ? 1 / 60 : 1.3);
        if (i === 2 || i === 4) M.belichting(0, true);
      }
      const d = document.getElementById('doek'),
        c = new OffscreenCanvas(d.width, d.height),
        t = c.getContext('2d', { willReadFrequently: true });
      t.drawImage(d, 0, 0);
      return {
        jpg: d.toDataURL('image/jpeg', 0.92),
        tri: M.R.info.render.triangles,
        kleur: punten.map(([x, y, z]) => {
          const q = M.cam.position.clone().set(x, y, z).project(M.cam);
          return [...t.getImageData((q.x * 0.5 + 0.5) * d.width, (0.5 - q.y * 0.5) * d.height, 1, 1).data].slice(0, 3);
        }),
      };
    },
    [pos, punten, n],
  );
const bewaar = (naam, jpg) =>
  metBeeld && fs.writeFileSync(path.join(WERK, `winkel_${naam}.jpg`), Buffer.from(jpg.split(',')[1], 'base64'));
const AFSTAND = 4.5,
  STAP = 0.5,
  N = 110;
for (const soort of ['supermarkt', 'kapper', 'kleding']) {
  // een brede ruit van deze soort, recht van voren
  const lang = (q) => Math.hypot(q.P[1].x - q.P[0].x, q.P[1].z - q.P[0].z),
    r = ruiten.filter((q) => q.soort === soort).reduce((a, q) => (lang(q) > lang(a) ? q : a)),
    [A, B, , D] = r.P,
    breed = lang(r),
    op = (u, v) => [A.x + (B.x - A.x) * u, A.y + (D.y - A.y) * v, A.z + (B.z - A.z) * u],
    m = op(0.5, 0.5),
    u = [(B.x - A.x) / breed, (B.z - A.z) / breed],
    richting = (Math.atan2(-r.n[0], r.n[1]) * 180) / Math.PI,
    plek = (a) => [m[0] + r.n[0] * AFSTAND + u[0] * a, m[2] + r.n[1] * AFSTAND + u[1] * a, 1.6, richting, 0, 60],
    rijen = [0.32, 0.42, 0.52, 0.6, 0.68],
    punten = rijen.flatMap((v) => Array.from({ length: N }, (_, i) => op((i + 0.5) / N, v))),
    [e, t] = [await kijk(plek(0), punten), await kijk(plek(STAP), punten)];
  bewaar(`${soort}_voor`, e.jpg);
  // welke verschuiving op de ruit legt het tweede beeld het best op het eerste?
  let best = [1e9, 0];
  for (let k = -20; k <= 20; k++) {
    let som = 0,
      n = 0;
    for (let y = 0; y < rijen.length; y++)
      for (let i = Math.max(6, 6 - k); i < Math.min(N - 6, N - 6 - k); i++) {
        som += Math.hypot(...e.kleur[y * N + i].map((v, c) => v - t.kleur[y * N + i + k][c]));
        n++;
      }
    if (som / n < best[0]) best = [som / n, (k * breed) / N];
  }
  const diep = (best[1] * AFSTAND) / (STAP - best[1]);
  console.log(
    soort,
    'schuift',
    best[1].toFixed(2),
    'm op de ruit mee, dus het staat',
    diep.toFixed(1),
    'm achter het glas',
  );
  assert.ok(diep > 0.25 && diep < 9, `${soort}: de winkel schuift niet mee zoals een kamer dat doet`);
}
if (metBeeld)
  for (const [naam, pos] of Object.entries({
    bakker: [-583, 282, 1.65, 300, 2, 60],
    bloemist: [-579, 272, 1.65, 300, 1, 60],
    eetzaak: [-571, 246, 1.65, 280, 2, 62],
    supermarkt: [-564, 287, 1.65, 150, 2, 65],
    kapper: [-559, 259, 1.65, 100, 2, 62],
    plein: [-572, 300, 1.65, 14, 4, 65],
    slager: [-414.4, -20, 1.65, 188, 3, 60],
    molenweg: [-352, -11, 1.65, 196, 3, 65],
  })) {
    const { jpg, tri } = await kijk(pos, [], 20);
    bewaar(naam, jpg);
    console.log(naam, tri, 'driehoeken');
  }
assert.deepEqual(fouten, [], 'geen fouten op de pagina');
await b.close();
s.stop();
console.log('winkels goed');
