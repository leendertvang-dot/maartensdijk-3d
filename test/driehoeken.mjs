// Controleert op stand Normaal of er nergens te veel driehoeken in beeld zijn, en of je niets ziet van wat er wordt weggelaten.
//   node test/driehoeken.mjs          alle kijkpunten: ALLES=1 node test/driehoeken.mjs
import fs from 'fs';
import path from 'path';
import assert from 'node:assert/strict';
import { browser, luister, server, WORTEL } from './gereedschap.mjs';
import { GRENS, zwaar } from './zwaar.mjs';

const punten = Object.values(JSON.parse(fs.readFileSync(path.join(WORTEL, 'test', 'kijkpunten.json'))));
const plekken = process.env.ALLES
  ? punten.flatMap((q) => [0, 90, 180, 270].map((r) => [q.x, q.y, q.kijk + r]))
  : [...zwaar, ...punten.filter((_, i) => i % 8 === 0).map((q) => [q.x, q.y, q.kijk])];

const s = await server(),
  b = await browser(),
  p = await b.newPage({ viewport: { width: 320, height: 180 } });
luister(p);
await p.goto(`${s.url}test.html?k=midden&b=320&h=180&x=-706&z=-19&alles=1`);
await p.evaluate(() => window.klaar);

const tel = await p.evaluate(
  (L) => L.map(([x, y, g]) => straatbeeld([x, -y, (-g * Math.PI) / 180, 0.035, 1.68], 2).tri),
  plekken,
);
const meest = Math.max(...tel);
console.log(`${tel.length} blikken, meeste driehoeken ${meest} bij ${plekken[tel.indexOf(meest)]}`);
assert.ok(meest <= GRENS, `te veel driehoeken: ${meest}`);

// Eerst kijk je ergens heen, dan verandert er net te weinig om de lijsten te verversen. Zo is er het minst speling. Daarna
// wordt hetzelfde ogenblik twee keer getekend: met en zonder weglaten.
// De rem bij drukte (zie telling() in groen.js) staat hier stil: die mag tussen twee beelden niets verschuiven.
const uitslag = await p.evaluate(async (zwaar) => {
  M.s.max = 0;
  M.G.rem = 1;
  const G = M.G,
    R = M.R,
    BR = 480,
    HO = 270,
    doel = R.getRenderTarget(),
    rt = new M.B.rv.constructor(BR, HO),
    teken = () => {
      const A = new Uint8Array(BR * HO * 4);
      R.setRenderTarget(rt);
      R.clear();
      R.render(M.sc, M.cam);
      R.readRenderTargetPixels(rt, 0, 0, BR, HO, A);
      R.setRenderTarget(doel);
      return A;
    },
    verschil = (A, B) => {
      let n = 0;
      for (let i = 0; i < A.length; i += 4)
        if (Math.max(Math.abs(A[i] - B[i]), Math.abs(A[i + 1] - B[i + 1]), Math.abs(A[i + 2] - B[i + 2])) > 2) n++;
      return n;
    },
    niets = { begin() {}, zet() {}, eind() {} },
    uit = [];
  for (const [x, y, g] of zwaar.slice(0, 5))
    for (const [naam, stap, draai, op, oog, h = 0.035, eerst = oog] of [
      ['stil', 0, 0, 0, 1.68],
      ['draaien', 0, 0.13, 0, 1.68],
      ['omhoog', 0, -0.13, 0.8, 1.68],
      ['lopen', 1.5, 0.05, 0, 1.68],
      ['vliegen', 1.5, 0.13, 0, 30, -0.2],
      ['duiken', 1.5, -0.13, -0.1, 60, -0.7],
      ['hoog', 3, -0.13, 0, 140, -0.3],
      ['stijgen', 0, 0, 0, 220, -0.6, 70],
    ]) {
      const k = (-g * Math.PI) / 180;
      M.laatst[0] = 1e9;
      G.kant = null;
      straatbeeld([x, -y, k, h, eerst], 1);
      straatbeeld([x + stap * Math.cos(k), -y - stap * Math.sin(k), k + draai, h + op, oog], 1);
      const zuinig = teken(),
        // een keer per plek nakijken of hetzelfde beeld er echt hetzelfde uitkomt
        nog = naam === 'stil' ? teken() : zuinig,
        was = [G.rand, G.S];
      // nu alles; de lijsten van gras en heggen blijven zoals ze zijn, die van struiken en dingen worden weer heel
      G.snij = () => {};
      const D = M.D;
      D.snij = () => {};
      for (const q of D.L) q.g.instanceCount = q.n;
      for (const l of G.S) for (const q of l) q.b.g.instanceCount = q.b.n;
      G.kiesGras = () => {};
      [G.rand, G.S] = [false, G.S.map((l) => l.map((q) => ({ ...q, b: niets })))];
      G.bij(M.cam.position.x, M.cam.position.z, 0, 0, 0, true, M.hh);
      const vol = teken();
      delete G.snij;
      delete D.snij;
      delete G.kiesGras;
      [G.rand, G.S] = was;
      uit.push([naam, `${x},${y}`, verschil(zuinig, vol), verschil(zuinig, nog)]);
    }
  return uit;
}, zwaar);
for (const [naam, plek, d, ruis] of uitslag) {
  assert.equal(ruis, 0, `${naam} op ${plek}: twee keer hetzelfde tekenen geeft niet hetzelfde beeld`);
  // waar twee blaadjes precies even ver weg staan, beslist de volgorde: dat scheelt hooguit een enkel punt
  assert.ok(d <= 2, `${naam} op ${plek}: ${d} beeldpunten anders dan met alle bomen`);
}
console.log(`${uitslag.length} beelden gelijk aan het beeld met alles erin`);
// Van huizen heel ver weg blijft alleen het grofste over. Dat mag je op de grond niet zien.
const verte = await p.evaluate((L) => {
  const R = M.R,
    BR = 960,
    HO = 540,
    // huizen ver weg staan rond de horizon, dus alleen die strook tekenen en vergelijken
    [LAAG, HOOG] = [170, 370],
    doel = R.getRenderTarget(),
    rt = new M.B.rv.constructor(BR, HO),
    teken = () => {
      const A = new Uint8Array(BR * (HOOG - LAAG) * 4);
      R.setRenderTarget(rt);
      R.clear();
      R.render(M.sc, M.cam);
      R.readRenderTargetPixels(rt, 0, LAAG, BR, HOOG - LAAG, A);
      R.setRenderTarget(doel);
      return A;
    };
  rt.scissor.set(0, LAAG, BR, HOOG - LAAG);
  rt.scissorTest = true;
  return L.map(([x, y, g]) => {
    M.laatst[0] = 1e9;
    straatbeeld([x, -y, (-g * Math.PI) / 180, 0.035, 1.68], 1);
    const A = teken(),
      weg = M.W.blokken.filter((o) => o.geometry.drawRange.count === o.userData.nver);
    for (const o of weg) o.geometry.setDrawRange(0, o.userData.nl);
    const B = teken();
    let n = 0;
    for (let i = 0; i < A.length; i += 4)
      if (Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2]) > 6) n++;
    return [weg.length, n];
  });
}, plekken);
for (const [i, [blokken, n]] of verte.entries()) {
  assert.ok(blokken > 0, `${plekken[i]}: geen enkel blok op het zuinigst`);
  assert.ok(n <= 10, `${plekken[i]}: ${n} beeldpunten anders doordat huizen ver weg zuiniger zijn`);
}
console.log(`huizen ver weg zuiniger: hooguit ${Math.max(...verte.map((q) => q[1]))} beeldpunten anders`);
// de spiegeling op een auto kijkt alle kanten op en heeft dus rondom alle bomen nodig, tot zo ver als je ze in de lak ziet
const spiegel = await p.evaluate(() => {
  const [x, z] = [-706.6, 19.1],
    ver = 260;
  M.G.spiegel(x, z, ver);
  return M.G.soorten.map((k) => {
    const q = M.G.P[k],
      stand = (cam) => {
        for (const b of [q, q.zicht, q.spiegel]) b.o.onBeforeRender(null, null, cam);
        return [q.spiegel.g.instanceCount, q.g.instanceCount + q.zicht.g.instanceCount];
      },
      hoort = [...M.G.bomen, ...(M.G.buitenbomen || [])].filter(
        (b) => b.k === k && Math.abs(b.x - x) < ver && Math.abs(b.z - z) < ver,
      ).length,
      lak = stand({ parent: { type: 'CubeCamera' } });
    return [hoort, lak, stand(M.cam)[0]];
  });
});
assert.ok(spiegel.some(([hoort]) => hoort > 5));
for (const [hoort, lak, gewoon] of spiegel) assert.deepEqual([lak, gewoon], [[hoort, 0], 0]);
console.log('de spiegeling heeft rondom alle bomen');
await b.close();
s.stop();
