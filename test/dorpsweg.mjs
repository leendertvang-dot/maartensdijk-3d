// Kijkt of de stuwtjes en leilinden langs de Dorpsweg er staan, je er niet doorheen loopt en ze ver weg niets kosten.
import assert from 'node:assert/strict';
import { browser, luister, server } from './gereedschap.mjs';

const s = await server(),
  b = await browser(),
  p = await b.newPage({ viewport: { width: 480, height: 320 } }),
  fouten = [];
p.on('pageerror', (e) => fouten.push(e.message));
p.on('console', (m) => /ERROR:|Shader/.test(m.text()) && fouten.push(m.text().slice(0, 600)));
luister(p);
await p.goto(`${s.url}test.html?k=laag&b=480&h=320&alles=1&x=-958&z=-18`);
await p.evaluate(() => window.klaar);
const uit = await p.evaluate(() => {
  const D = M.leven.find((q) => q.delen?.length === 8),
    zicht = (x, y) => {
      beeld(x, -y, 0, 0, 1.7, 2);
      return D.delen.filter((d) => d.m.visible).length;
    };
  return {
    stam: !!M.hinder(-957.2, -25.95, {}),
    knot: !!M.hinder(-889, -35.2, {}),
    stuw: [!!M.hinder(-960.55, -23.8, {}), !!M.hinder(142.15, -31.65, {})],
    stoep: !!M.hinder(-958, -18, {}),
    hier: zicht(-958, 18),
    oost: zicht(142, 20),
    ver: zicht(-400, 600),
  };
});
console.log(JSON.stringify(uit));
assert.deepEqual(uit, { stam: true, knot: true, stuw: [true, true], stoep: false, hier: 7, oost: 1, ver: 0 });
assert.deepEqual(fouten, []);
await b.close();
s.stop();
console.log('goed');
