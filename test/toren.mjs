// Kijkt of de toren van de Dorpskerk klopt: de maten, en of de wijzers aan beide kanten de goede tijd aanwijzen.
//   node test/toren.mjs          alleen controleren
//   node test/toren.mjs beeld    maakt ook beelden in werk/toren_*.jpg
import fs from 'fs';
import path from 'path';
import assert from 'node:assert/strict';
import { browser, luister, server, WERK } from './gereedschap.mjs';

const metBeeld = process.argv.includes('beeld');
const s = await server(),
  b = await browser(),
  p = await b.newPage({ viewport: { width: 640, height: 480 } });
const fouten = [];
p.on('pageerror', (e) => fouten.push(e.message));
luister(p);
await p.goto(`${s.url}test.html?k=midden&b=640&h=480&alles=1&veld=0&x=-954&z=3`);
await p.evaluate(() => window.klaar.then(() => M.laadDak()));

// 1. de toren staat strak op zijn plek: vijf meter breed, met de spits in het midden en niets dat ernaast zweeft
const maat = await p.evaluate(() => {
  const k = M.torenklok.plek,
    m = { x: (k[0].p.x + k[1].p.x) / 2, z: (k[0].p.z + k[1].p.z) / 2 },
    u = k[0].n;
  let top = 0;
  for (let x = -2; x <= 2; x += 0.5)
    for (let z = -2; z <= 2; z += 0.5) top = Math.max(top, M.dakhoogte(m.x + x, m.z + z));
  // hoe ver kom je vanaf het midden voor het lager wordt dan de omloop: oost, west, noord en zuid langs de assen van de kerk
  const ver = [
    [u.x, u.z],
    [-u.x, -u.z],
    [u.z, -u.x],
    [-u.z, u.x],
  ].map(([a, c]) => {
    let d = 0;
    while (d < 9 && M.dakhoogte(m.x + a * d, m.z + c * d) > 17) d += 0.1;
    return +d.toFixed(1);
  });
  return { top, ver };
});
console.log('toren', JSON.stringify(maat));
assert.ok(maat.top > 32 && maat.top < 35.5, `de spits is ${maat.top} m hoog`);
for (const d of maat.ver) assert.ok(d > 1.9 && d < 3.9, `de toren steekt ${d} m uit vanaf het midden`);

// 2. de klok slaat waar de toren staat
const bel = await p.evaluate(async () => {
  const k = await M.L.json('klank.json'),
    { p } = M.torenklok.plek[0];
  return Math.hypot(k.toren[0] - p.x, -k.toren[1] - p.z);
});
assert.ok(bel < 3, 'het geluid van de klok komt uit de toren');

// 3. de wijzers: twee ringen om het midden aftasten en vergelijken met twaalf uur, dan blijft alleen over wat er verschoof.
// Alleen boven het hek langs, want daarvoor flikkeren de spijlen
const ringen = (plaat, uur, min) =>
  p.evaluate(
    ([plaat, uur, min]) => {
      M.torenklok.nu = () => new Date(2026, 5, 1, uur, min);
      const { p, n } = M.torenklok.plek[plaat],
        a = 14;
      M.eigenFov = true;
      M.cam.fov = 12;
      M.B.leeg = true;
      for (let i = 0; i < 6; i++) {
        M.teken(p.x + n.x * a, p.y + 1.5, p.z + n.z * a, Math.atan2(n.x, n.z), -Math.atan(1.5 / a), i ? 1 / 60 : 1.3);
        if (i === 2) M.belichting(0, true);
      }
      const d = document.getElementById('doek'),
        c = new OffscreenCanvas(d.width, d.height),
        x = c.getContext('2d', { willReadFrequently: true });
      x.drawImage(d, 0, 0);
      const punt = (hoek, r) => {
        const q = p.clone(),
          h = Math.sin(hoek) * r;
        q.x += n.z * h;
        q.z -= n.x * h;
        q.y += Math.cos(hoek) * r;
        q.project(M.cam);
        return [...x.getImageData((q.x * 0.5 + 0.5) * d.width, (0.5 - q.y * 0.5) * d.height, 1, 1).data].slice(0, 3);
      };
      return {
        ring: [0.6, 0.42].map((r) => Array.from({ length: 60 }, (_, i) => punt((i / 60) * 2 * Math.PI, r))),
        jpg: d.toDataURL('image/jpeg', 0.92),
      };
    },
    [plaat, uur, min],
  );
const verschil = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
for (const plaat of [0, 1]) {
  const twaalf = await ringen(plaat, 0, 0);
  for (const [uur, min] of [
    [9, 15],
    [14, 50],
  ]) {
    const r = await ringen(plaat, uur, min),
      naam = `${plaat ? 'west' : 'oost'}kant ${uur}.${String(min).padStart(2, '0')}`,
      [ver, dicht] = r.ring.map((k, j) =>
        k.map((v, i) => (Math.min(i, 60 - i) < 4 || Math.abs(i - 30) < 12 ? 0 : verschil(v, twaalf.ring[j][i]))),
      ),
      // ver van het midden zit alleen de grote wijzer, dichterbij ook de kleine
      groot = ver.indexOf(Math.max(...ver)),
      klein = Math.round(((uur % 12) + min / 60) * 5);
    if (metBeeld)
      fs.writeFileSync(
        path.join(WERK, `toren_${plaat ? 'west' : 'oost'}_${uur}.jpg`),
        Buffer.from(r.jpg.split(',')[1], 'base64'),
      );
    console.log(
      naam,
      'grote wijzer op',
      groot,
      'kleine wijzer',
      Math.round(dicht[klein]),
      'ertegenover',
      Math.round(dicht[(klein + 30) % 60]),
    );
    assert.ok(Math.abs(groot - min) <= 1, `${naam}: de grote wijzer staat op ${groot}`);
    assert.ok(dicht[klein] > 25 && dicht[klein] > 2 * dicht[(klein + 30) % 60], `${naam}: de kleine wijzer klopt niet`);
  }
}

// 4. ver weg teken je ze niet, en zonder wijzers draait de rest door
const weg = await p.evaluate(() => {
  M.torenklok.bij({ x: 0, y: 2, z: 0, isVector3: true });
  return M.torenklok.o.visible;
});
assert.equal(weg, false, 'van ver worden de wijzers niet getekend');

if (metBeeld)
  for (const [naam, pos] of Object.entries({
    straat: [-976, 1.68, -15, -122, 8, 60],
    oost: [-899, 1.6, -16, -250, 12, 40],
    zuid: [-946, 1.6, 24, -2, 14, 70],
  })) {
    const jpg = await p.evaluate(([x, y, z, k, h, f]) => {
      M.torenklok.nu = null;
      M.cam.fov = f;
      M.B.leeg = true;
      const g = Math.PI / 180;
      for (let i = 0; i < 24; i++) {
        M.teken(x, y, z, k * g, h * g, i ? 1 / 60 : 1.3);
        if (i === 2 || i === 4) {
          M.belichting(0, true);
          M.B.leeg = true;
        }
      }
      return document.getElementById('doek').toDataURL('image/jpeg', 0.92);
    }, pos);
    fs.writeFileSync(path.join(WERK, `toren_${naam}.jpg`), Buffer.from(jpg.split(',')[1], 'base64'));
  }
assert.deepEqual(fouten, [], 'geen fouten op de pagina');
await b.close();
s.stop();
console.log('toren goed');
