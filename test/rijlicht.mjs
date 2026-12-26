// Racen op Normaal blijft onder de driehoekengrens, ook met de spiegeling in de lak en de schaduw van je eigen auto erbij
import assert from 'node:assert/strict';
import { browser, server } from './gereedschap.mjs';

const GRENS = 450000,
  s = await server(),
  b = await browser(),
  p = await (await b.newContext({ viewport: { width: 640, height: 360 } })).newPage(),
  fouten = [];
p.on('pageerror', (e) => fouten.push(e.message));
await p.addInitScript(() => {
  let rij = [],
    nu = 1000;
  window.requestAnimationFrame = (f) => rij.push(f);
  window.__frame = (n = 1) => {
    for (let i = 0; i < n; i++) {
      nu += 16.7;
      const l = rij;
      rij = [];
      for (const f of l) f(nu);
      window.__md?.M.R.getContext().finish();
    }
  };
  localStorage.setItem('md_kw', '"midden"');
});
const stap = async (n) => {
    for (let i = 0; i < n; i += 4) await p.evaluate(() => __frame(4));
  },
  wacht = (f) => p.waitForFunction(f, null, { timeout: 80000, polling: 100 });
await p.goto(s.url);
await wacht(() => window.__md?.R.vloot.auto && __md.V.klaar && __md.M.G?.P);
await p.evaluate(() => __md.M.maat(innerWidth, innerHeight, 1));
await stap(2);

// de schaduw van je eigen auto heeft genoeg aan de omtrek
const [auto, schaduw] = await p.evaluate(() => {
  const v = __md.R.vloot.auto,
    tel = (g) => {
      let n = 0;
      g.traverse((m) => (n += (m.geometry?.index?.count || 0) / 3));
      return n;
    };
  return [tel(v.g), tel(v.sch)];
});
console.log('auto', auto, 'schaduw', schaduw);
assert.ok(schaduw < auto * 0.3, `De schaduw van de auto is te fijn: ${schaduw}`);

await p.click('#b_race');
await p.waitForSelector('#racekies[open]');
await p.waitForTimeout(400);
await stap(2);
await p.locator('#ck_lijst button').first().click();
await wacht(() => __md.RC.aan);
await stap(3);
await p.evaluate(() => {
  const klem = (v, a, b) => Math.max(a, Math.min(b, v)),
    hoek = (a) => Math.atan2(Math.sin(a), Math.cos(a)),
    { R, RC } = __md;
  window.__invoer = R.invoer;
  window.__turbo = false;
  R.invoer = () => {
    const a = R.v;
    Object.assign(a.in, { gas: 0, rem: 0, stuur: 0, hand: 0, turbo: 0 });
    if (RC.fase !== 'race') return;
    const { B, jij } = RC,
      ver = jij.s + 7 + a.v * 0.42,
      v = B.op(ver),
      doel = B.op(ver, v.o),
      e = hoek(Math.atan2(-(doel.x - a.x), -(doel.z - a.z)) - a.kijk),
      wil = Math.min(B.op(jij.s).v, B.op(jij.s + a.v * 0.5).v) * 0.95;
    a.in.stuur = klem(-e * 3.2, -1, 1);
    a.in.gas = a.v < wil ? 1 : 0;
    a.in.rem = a.v > wil + 2 ? 1 : 0;
    a.in.turbo = window.__turbo ? 1 : 0;
  };
  /** rijdt door zonder te tekenen tot f waar is */
  window.door = (f, max = 200) => {
    let t = 0;
    for (; t < max && RC.aan && !f(RC); t += 1 / 30) {
      R.tik(1 / 30);
      RC.tik(1 / 30, { x: R.v.x, z: R.v.z, kijk: R.v.kijk, v: R.v.v, gas: R.v.in.gas, hoog: R.v.hop });
    }
    __md.M.belVers = true;
    return t;
  };
});
await p.evaluate(() => door((r) => r.jij.s > 40));

// een beeld waarin de schaduwkaart opnieuw wordt getekend telt meer; het gaat om wat er gewoonlijk staat
for (const d of [60, 330]) {
  await p.evaluate((d) => door((r) => r.jij.s > d), d);
  await stap(60);
  const n = await p.evaluate(() => {
    const uit = [];
    for (let i = 0; i < 21; i++) {
      __frame();
      uit.push(__md.M.R.info.render.triangles);
    }
    return uit.sort((a, b) => a - b)[10];
  });
  console.log('race na', d, 'meter:', n);
  assert.ok(n <= GRENS, `Te veel driehoeken in de race na ${d} meter: ${n}`);
}
// na de spiegeling en de schaduw staan de huizen weer op hun eigen model
assert.ok(
  await p.evaluate(() =>
    __md.M.W.blokken.every((o) => {
      const u = o.userData;
      return [u.ni, u.ng, u.nl, u.nver].includes(o.geometry.drawRange.count);
    }),
  ),
  'Een huis is na de spiegeling half blijven staan',
);
assert.deepEqual(fouten, []);
await b.close();
s.stop();
console.log('goed');
