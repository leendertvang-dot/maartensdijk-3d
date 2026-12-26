// Het echte spel op stand Normaal, met verkeer, treinen, wandelaars en eenden: blijft het onder de grens voor driehoeken, en zie
// je er niets van dat overgeslagen wordt wat buiten beeld valt?
//   node test/leven.mjs             met ander toeval: ZAAD=3 node test/leven.mjs
import assert from 'node:assert/strict';
import { browser, luister, server } from './gereedschap.mjs';
import { GRENS, zwaar } from './zwaar.mjs';

const s = await server(),
  b = await browser(),
  p = await (await b.newContext({ viewport: { width: 480, height: 270 } })).newPage();
luister(p);
await p.addInitScript((zaad) => {
  window.requestAnimationFrame = () => 0;
  // elke keer hetzelfde toeval, anders lopen de wandelaars steeds ergens anders
  Math.random = () => (zaad = (zaad * 16807) % 2147483647) / 2147483647;
  localStorage.setItem('md_kw', '"midden"');
}, +process.env.ZAAD || 7);
await p.goto(s.url + '#-20.5,-6,262');
await p.waitForFunction(() => window.__md?.V?.klaar, null, { timeout: 80000, polling: 100 });

// ---- tellen: op elke zware plek op drie momenten, want het verkeer rijdt door ----
const tel = await p.evaluate(
  (L) =>
    L.map(([x, y, g]) => {
      const { M, V } = __md,
        uit = [];
      M.cam.position.set(x, 1.68, -y);
      for (let k = 0; k < 3; k++) {
        for (let i = 0; i < 100; i++) V.tik(0.05, null, [], []);
        for (let i = 0; i < 4; i++) M.teken(x, 1.68, -y, (-g * Math.PI) / 180, 0.035, 0.03);
        uit.push(M.R.info.render.triangles);
      }
      return Math.max(...uit);
    }),
  zwaar,
);
const meest = Math.max(...tel);
console.log(`${tel.length} plekken, meeste driehoeken ${meest} bij ${zwaar[tel.indexOf(meest)]}`);
assert.ok(meest <= GRENS, `te veel driehoeken: ${meest}`);

// ---- hetzelfde ogenblik met en zonder overslaan ----
const uitslag = await p.evaluate(() => {
  const { M, V } = __md,
    { R } = M,
    BR = 480,
    HO = 270,
    rt = new M.B.rv.constructor(BR, HO),
    nu = performance.now(),
    uit = [],
    teken = () => {
      const A = new Uint8Array(BR * HO * 4);
      R.info.reset();
      R.setRenderTarget(rt);
      R.clear();
      R.render(M.sc, M.cam);
      R.readRenderTargetPixels(rt, 0, 0, BR, HO, A);
      R.setRenderTarget(null);
      return [A, R.info.render.triangles];
    },
    // wandelaars ademen op de klok
    klok = (performance.now = () => nu),
    zelf = [],
    bij = () => M.leven.forEach((q) => q.bij(M.cam.position, M.s.kr));
  M.voertuigen.traverse((m) => m.isMesh && m.frustumCulled && zelf.push(m));
  const { A } = V.snelweg,
    trein = V.trein.stellen[0],
    eend = V.eenden.L[0],
    plek = {
      dorp: () => [-20.5, 1.7, 6],
      trein: () => [trein.x + 14, 1.7, trein.z + 9],
      snelweg: () => [A[5].x + 9, 3, A[5].z + 12],
      eenden: () => [eend.x + 5, 1.7, eend.z + 4],
      lucht: () => [-572, 60, 302],
    };
  for (const n in plek)
    for (let q = 0; q < 6; q++) {
      for (let i = 0; i < 20; i++) V.tik(0.05, null, [], []);
      let P = plek[n]();
      M.cam.position.set(...P);
      V.tik(0.02, null, [], []);
      P = plek[n]();
      for (let i = 0; i < 2; i++)
        M.teken(...P, (q * Math.PI) / 3 + 0.1, n === 'lucht' ? -0.7 : (q % 3) * 0.25 - 0.25, 0.02);
      const { ziet, teVer } = M.blik;
      M.blik.ziet = () => true;
      M.blik.teVer = () => false;
      for (const m of zelf) m.frustumCulled = false;
      bij();
      const [vol, veel] = teken();
      delete M.blik.ziet;
      delete M.blik.teVer;
      if (M.blik.ziet !== ziet || M.blik.teVer !== teVer) throw new Error('niet teruggezet');
      for (const m of zelf) m.frustumCulled = true;
      bij();
      const [zuinig, minder] = teken();
      let d = 0;
      for (let i = 0; i < vol.length; i += 4)
        if (Math.max(...[0, 1, 2].map((k) => Math.abs(vol[i + k] - zuinig[i + k]))) > 2) d++;
      uit.push([n, q, d, veel - minder]);
    }
  return klok() === nu && uit;
});
for (const [n, q, d] of uitslag) assert.ok(d <= 2, `${n} ${q}: ${d} beeldpunten anders dan met alles erin`);
const scheelt = uitslag.map((q) => q[3]);
assert.ok(Math.min(...scheelt) > 5000, 'Er wordt bijna niets overgeslagen');
console.log(
  `${uitslag.length} beelden gelijk; overslaan scheelt ${Math.min(...scheelt)} tot ${Math.max(...scheelt)} driehoeken`,
);
await b.close();
s.stop();
