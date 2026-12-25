// Het land langs de A27 in het noorden: staat er niets op de weg, en komt het pas binnen als je die kant op gaat?
//   node test/noord.mjs
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import { gunzipSync } from 'zlib';
import { browser, luister, server, WORTEL } from './gereedschap.mjs';
import { Rijdek } from '../src/rijdek.js';

const lees = (n) => fs.readFileSync(path.join(WORTEL, 'public/data', n)),
  dek = new Rijdek(JSON.parse(lees('a27.json')).stroken, [-2284, -2286, 1732, 1730], () => false),
  bomen = gunzipSync(lees('a27_bomen.bin'));
let opweg = 0;
for (let i = 0; i < bomen.length; i += 8) {
  const x = bomen.readInt16LE(i) / 4,
    z = -bomen.readInt16LE(i + 2) / 4;
  assert.ok(-z > 1700 && -z < 5830, 'een boom buiten het vak');
  if (dek.bij(x, z).some((p) => p.d < p.b)) opweg++;
}
assert.ok(bomen.length / 8 > 30000 && bomen.length / 8 < 70000);
assert.equal(opweg, 0, 'er staan bomen op de weg');

const s = await server(),
  b = await browser(),
  p = await b.newPage({ viewport: { width: 320, height: 180 } }),
  gehaald = [];
luister(p);
p.on('request', (r) => /noord\.(webp|bin)/.test(r.url()) && gehaald.push(r.url()));
await p.goto(`${s.url}test.html?k=midden&b=320&h=180&x=-20&z=6&alles=1&veld=0`);
await p.evaluate(() => window.klaar);
await p.evaluate(() => beeld(-20, 6, 0, 0, 1.68, 2));
assert.deepEqual(gehaald, [], 'in het dorp hoeft het noorden niet opgehaald te worden');
const na = await p.evaluate(async () => {
  beeld(-266, -2300, -0.4, -0.3, 120, 2);
  await M.noord.bezig;
  const tel = [];
  for (const [x, z, k, h] of [
    [-266, -2300, -0.4, 10],
    [-400, -1900, -0.35, 150],
    [700, -4600, 0.52, 200],
    [900, -4900, 0.7, 160],
    [300, -4000, -0.52, 180],
  ])
    tel.push(beeld(x, z, k, h > 20 ? -0.42 : 0, h, 2).tri);
  return {
    aan: M.U.uNoord.value,
    huizen: M.noord.g.children.length,
    zicht: M.noord.g.children.filter((m) => m.visible).length,
    fout: M.R.getContext().getError(),
    tel,
  };
});
console.log(JSON.stringify(na));
assert.equal(gehaald.length, 2);
assert.equal(na.aan, 1);
assert.ok(na.huizen > 20 && na.zicht > 0 && na.fout === 0);
assert.ok(Math.max(...na.tel) < 450000, 'te veel driehoeken');
// lukt het ophalen niet, dan blijft de grove foto liggen
const kapot = await p.evaluate(async () => {
  const N = new M.noord.constructor({
    ...M,
    sc: M.sc,
    L: { beeld: () => Promise.reject(1), bin: () => Promise.reject(1) },
  });
  N.tik({ x: 0, y: 2, z: -3000 }, 900);
  await N.bezig;
  N.tik({ x: 0, y: 2, z: -3000 }, 900);
  return N.g.children.length;
});
assert.equal(kapot, 0);
await b.close();
s.stop();
console.log('goed');
