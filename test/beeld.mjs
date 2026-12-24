// Een of meer plekken uit het dorp als plaatje.
//   npm run beeld -- uit.jpg "x,noord,kijkrichting,hoogtehoek,ooghoogte,beeldhoek" ...
// x en noord in lokale meters (zie AGENTS.md), kijkrichting in graden (0 = noord, 90 = oost).
// Bij meer plekken krijgt elk plaatje een nummer: uit_0.jpg, uit_1.jpg ...
// Omgeving: K = laag | midden | hoog | ultra, B en H = maat, ALLES=1 laadt ook wat ver weg ligt,
//           N = aantal beelden per plek (26), LOOP = snelheid,draai (bewegend testen), JS = eigen regel code.
import fs from 'fs';
import path from 'path';
import { browser, luister, server } from './gereedschap.mjs';

const [, , uit = 'beeld.jpg', ...plekken] = process.argv;
const B = +(process.env.B || 1280);
const H = +(process.env.H || 720);
const P = (plekken.length ? plekken : ['-20.5,-6.0,268.6,1.6']).map((t) => t.split(',').map(Number));
const s = await server();
const b = await browser();
const p = await b.newPage({ viewport: { width: B, height: H } });
luister(p);
const vraag = new URLSearchParams({ k: process.env.K || 'hoog', b: B, h: H, x: P[0][0], z: -P[0][1] });
if (process.env.ALLES) vraag.set('alles', '1');
await p.goto(`${s.url}test.html?${vraag}`);
const ms = await p.evaluate(() => window.klaar);
if (process.env.LOOP) await p.evaluate((l) => (window.LOOP = l), process.env.LOOP.split(',').map(Number));
if (process.env.JS) await p.evaluate(process.env.JS);
console.log('geladen in', Math.round(ms), 'ms');
const stam = uit.replace(/\.(jpg|png)$/, '');
fs.mkdirSync(path.dirname(path.resolve(uit)), { recursive: true });
for (const [i, [x, y, g, h = 0, z = 1.68, fov = 0]] of P.entries()) {
  const r = await p.evaluate(
    ([x, y, g, h, z, fov, n]) => {
      if (fov) {
        M.cam.fov = fov;
        M.eigenFov = true;
        M.cam.updateProjectionMatrix();
      }
      const kijk = (-g * Math.PI) / 180;
      const op = (h * Math.PI) / 180;
      const uitkomst = window.LOOP ? loopbeeld(x, -y, kijk, op, z, ...window.LOOP) : beeld(x, -y, kijk, op, z, n);
      return { ...uitkomst, jpg: document.getElementById('doek').toDataURL('image/jpeg', 0.93) };
    },
    [x, y, g, h, z, fov, +(process.env.N || 26)],
  );
  const f = P.length > 1 ? `${stam}_${i}.jpg` : `${stam}.jpg`;
  fs.writeFileSync(f, Buffer.from(r.jpg.split(',')[1], 'base64'));
  delete r.jpg;
  console.log(f, JSON.stringify(r));
}
await b.close();
s.stop();
