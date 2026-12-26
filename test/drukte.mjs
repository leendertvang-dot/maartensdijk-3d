// Druk verkeer op de Dorpsweg: hoe het ook rijdt, op Normaal blijft het beeld onder de grens. Bomen geven dan wat ruimte.
import assert from 'node:assert/strict';
import { browser, server } from './gereedschap.mjs';

const GRENS = 450000;
const s = await server(),
  b = await browser(),
  p = await (await b.newContext({ viewport: { width: 320, height: 180 } })).newPage(),
  fouten = [];
p.on('pageerror', (e) => fouten.push(e.message));
await p.addInitScript((zaad) => {
  window.requestAnimationFrame = () => 0;
  // elke keer hetzelfde toeval, anders is een fout niet na te doen
  Math.random = () => (zaad = (zaad * 16807) % 2147483647) / 2147483647;
  localStorage.setItem('md_kw', '"midden"');
}, +process.env.ZAAD || 7);
await p.goto(s.url + '#-20,-6,262');
// het verkeer buiten het dorp komt als laatste
await p.waitForFunction(() => window.__md?.M.G?.P && __md.BR, null, { timeout: 80000, polling: 100 });

/** laat het verkeer rijden en teken; geeft per stap het aantal driehoeken en hoeveel de bomen ingeschoven zijn */
const kijk = (stappen, max) =>
  p.evaluate(
    ([stappen, max]) => {
      const { M, V } = __md,
        uit = [];
      if (max) M.s.max = max;
      for (let i = 0; i < stappen; i++) {
        for (let k = 0; k < 40; k++) V?.tik(0.05, null, [], []);
        for (let k = 0; k < 6; k++) M.teken(-20.5, 1.68, 6, (-262 * Math.PI) / 180, 0.035, 0.03);
        uit.push([M.R.info.render.triangles, M.G.rem]);
      }
      return uit;
    },
    [stappen, max],
  );
await kijk(4); // het begin, met bomen die nog getekend moeten worden, telt niet mee
const beeld = await kijk(24),
  meest = Math.max(...beeld.map((q) => q[0]));
console.log('meeste driehoeken', meest, 'bomen op', beeld.at(-1)[1].toFixed(2));
assert.ok(meest <= GRENS, `Te veel driehoeken: ${meest}`);

// is er weer ruimte, dan komen de bomen langzaam terug
const [, voor] = beeld.at(-1),
  [, na] = (await kijk(3, 2 * GRENS)).at(-1);
assert.ok(na > voor || voor === 1, 'De bomen komen niet terug');
assert.ok(na - voor < 0.05, 'De bomen springen terug');
// zonder grens, zoals op Hoog, staan ze gewoon op hun plek
assert.deepEqual(
  await p.evaluate(() => {
    __md.M.G.telling(9e9, undefined);
    return [__md.M.G.rem, __md.M.G.vol];
  }),
  [1, false],
);
assert.deepEqual(fouten, []);
await b.close();
s.stop();
console.log('goed');
