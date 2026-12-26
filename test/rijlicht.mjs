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

// een beeld waarin een deel van de schaduwkaart wordt getekend telt iets meer, maar er mag geen uitschieter tussen zitten
for (const d of [60, 330]) {
  await p.evaluate((d) => door((r) => r.jij.s > d), d);
  await stap(60);
  const [n, top] = await p.evaluate(() => {
    const uit = [];
    for (let i = 0; i < 21; i++) {
      __frame();
      uit.push(__md.M.R.info.render.triangles);
    }
    uit.sort((a, b) => a - b);
    return [uit[10], uit[20]];
  });
  console.log('race na', d, 'meter:', n, 'op zijn hoogst', top);
  assert.ok(n <= GRENS, `Te veel driehoeken in de race na ${d} meter: ${n}`);
  assert.ok(top <= GRENS * 1.06, `Uitschieter in de race na ${d} meter: ${top}`);
}
// ver boven de grens stuurt hij binnen een halve seconde bij, en de spiegeling in de lak blijft meelopen
const bij = await p.evaluate(() => {
  const { M } = __md,
    { G, kubus } = M,
    { rem, krap, vol } = G;
  G.rem = G.krap = 1;
  let n = 0;
  while (G.krap > 0.6 && n < 200) (G.telling(M.s.max * 1.25, M.s.max), n++);
  G.krap = 0.6;
  let zijden = 0;
  const teken = kubus.teken;
  kubus.teken = function (...a) {
    zijden++;
    return teken.apply(this, a);
  };
  __frame(24);
  delete kubus.teken;
  Object.assign(G, { rem, krap, vol });
  return [n, zijden];
});
console.log('bijsturen in', bij[0], 'beelden, spiegeling in', bij[1], 'van de 24');
assert.ok(bij[0] <= 30, 'Bij drukte duurt het te lang voordat het lichter wordt');
assert.ok(bij[1] >= 6, 'De spiegeling in de lak staat stil');
// een schaduwkaart die in stukjes is opgebouwd, is gelijk aan een die in een keer is getekend
const anders = await p.evaluate(() => {
  const { M } = __md,
    gl = M.R.getContext(),
    foto = () => {
      const A = new Uint8Array(M.b * M.h * 4);
      M.teken(-477, 1.7, 295, 0.4, -0.2, 0, { fov: 60 });
      gl.readPixels(0, 0, M.b, M.h, gl.RGBA, gl.UNSIGNED_BYTE, A);
      return A;
    },
    rust = () => {
      for (let i = 0; i < 40; i++) M.teken(-477, 1.7, 295, 0.4, -0.2, 0, { fov: 60 });
      M.B.leeg = true;
      M.B.n = 0;
      return foto();
    };
  M.schp = null;
  const heel = rust(),
    deel = M.schaduwDeel;
  let stukjes = 0;
  M.schaduwDeel = function (N, meteen) {
    if (!meteen) stukjes++;
    deel.call(this, N, meteen);
  };
  M.schp = [M.schp[0] + M.bereik * 0.2, M.schp[1]];
  const los = rust();
  delete M.schaduwDeel;
  let n = 0;
  for (let i = 0; i < heel.length; i++) if (Math.abs(heel[i] - los[i]) > 12) n++;
  return [stukjes, n / heel.length];
});
console.log('schaduw in stukjes:', anders);
assert.equal(anders[0], 5);
assert.ok(anders[1] < 0.002, 'De schaduw in stukjes is anders: ' + anders[1]);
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
