// Regen: kiezen bij Instellingen, langzaam nat en droog worden, onthouden, en precies terug naar het droge beeld.
//   node test/regen.mjs     beelden komen in werk/regen_*.png
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { browser, luister, server, WERK } from './gereedschap.mjs';
import { Regen } from '../src/regen.js';
import { GRENS } from './zwaar.mjs';

// de overgang, zonder spel eromheen
{
  const M = { leven: [], tijd: 0, jaar: 'zomer', U: { uRegen: { value: 0 } } },
    hoor = [],
    r = new Regen(M, { regen: (k) => hoor.push(k) }),
    loop = (sec) => {
      for (let i = 0; i < sec * 20; i++) {
        M.tijd += 0.05;
        r.bij();
      }
    };
  r.zet(true);
  loop(3);
  assert.ok(M.U.uRegen.value > 0.4 && M.U.uRegen.value < 0.6, 'De regen begint niet geleidelijk');
  loop(4);
  assert.equal(M.U.uRegen.value, 1);
  assert.equal(hoor.at(-1), 1);
  M.jaar = 'winter';
  loop(0.1);
  assert.equal(hoor.at(-1), 0, 'Sneeuw hoor je niet');
  r.zet(false);
  loop(7);
  assert.equal(M.U.uRegen.value, 0);
}

const s = await server(),
  b = await browser(),
  p = await (await b.newContext({ viewport: { width: 640, height: 360 } })).newPage();
let fouten = 0;
p.on('pageerror', () => fouten++);
p.on('console', (m) => /THREE.WebGLProgram|INVALID_/.test(m.text()) && fouten++);
luister(p);
await p.addInitScript((zaad) => {
  window.requestAnimationFrame = () => 0;
  // elke keer hetzelfde toeval, anders rijdt het verkeer steeds ergens anders
  Math.random = () => (zaad = (zaad * 16807) % 2147483647) / 2147483647;
  if (!localStorage.getItem('md_kw')) localStorage.setItem('md_kw', '"midden"');
}, +process.env.ZAAD || 7);
const open = async () => {
  await p.goto(s.url + '#-20,-6,262');
  await p.waitForFunction(() => window.__md?.M.G?.P && __md.M.compleet, null, {
    timeout: 80000,
    polling: 100,
  });
};
await open();
/** een beeld van deze plek: gemiddelde kleur van de onderste helft, en alle beeldpunten */
const kijk = (naam) =>
  p
    .evaluate(
      ([x, y, g]) => {
        const { M } = __md,
          gl = M.R.getContext();
        M.tijd = 5; // wind en vogels op dezelfde stand
        for (let i = 0; i < 6; i++) M.teken(x, 1.7, -y, (-g * Math.PI) / 180, 0, 0, { fov: 62 });
        // kaal: zonder het verzachten van randen, want dat verschuift elk beeld een half beeldpunt
        const BR = 320,
          HO = 180,
          rt = new M.B.rv.constructor(BR, HO),
          d = new Uint8Array(BR * HO * 4),
          som = [0, 0, 0];
        M.cam.clearViewOffset();
        M.cam.updateProjectionMatrix();
        M.U.uRuis.value = 0;
        // je ogen wennen aan het donker, dat telt hier niet mee
        M.U.uBel.value.set(1, 1);
        M.R.setRenderTarget(rt);
        M.R.clear();
        M.R.render(M.sc, M.cam);
        M.R.readRenderTargetPixels(rt, 0, 0, BR, HO, d);
        M.R.setRenderTarget(null);
        rt.dispose();
        // de onderste rijen komen eerst
        for (let i = 0; i < d.length / 2; i++) if (i % 4 < 3) som[i % 4] += d[i] / (BR * HO * 0.5);
        return { som, d: Array.from(d), foto: gl.canvas.toDataURL('image/png') };
      },
      [-477, -295, 198],
    )
    .then((r) => (writeFileSync(`${WERK}/regen_${naam}.png`, Buffer.from(r.foto.split(',')[1], 'base64')), r));
/** kiezen zoals een speler dat doet, en wachten tot het zover is */
const kies = (weer) =>
  p.evaluate((weer) => {
    const r = document.querySelector(`[name=weer][value=${weer}]`),
      { M } = __md;
    r.checked = true;
    r.onchange();
    // alleen de klok loopt door, de mensen en auto's staan stil: dan is het beeld te vergelijken
    for (let i = 0; i < 80; i++) {
      M.tijd += 0.1;
      M.teken(-477, 1.7, 295, (-198 * Math.PI) / 180, 0, 0, { fov: 62 });
    }
    return M.U.uRegen.value;
  }, weer);

assert.equal(await p.evaluate(() => document.querySelector('[name=weer]:checked').value), 'droog');
assert.equal(await p.evaluate(() => __md.M.U.uRegen.value), 0);
// de bomen geven bij drukte ruimte; bij het vergelijken van beelden mag dat niet meespelen
const max = await p.evaluate(() => {
  const { max } = __md.M.s;
  __md.M.s.max = 0;
  return max;
});
const droog = await kijk('droog');
assert.equal(await kies('regen'), 1);
const nat = await kijk('nat'),
  licht = (b) => b.som.reduce((a, c) => a + c) / 3;
console.log('droog', droog.som.map(Math.round).join(), 'nat', nat.som.map(Math.round).join());
assert.ok(licht(nat) < licht(droog) - 5, 'Bij regen wordt het niet donkerder');
assert.ok(nat.som[0] - nat.som[2] < droog.som[0] - droog.som[2] - 3, 'Bij regen blijft het licht warm');
assert.equal(await kies('droog'), 0);
{
  const nu = await kijk('droog_terug'),
    gem = nu.d.reduce((a, c, i) => a + Math.abs(c - droog.d[i]), 0) / nu.d.length;
  console.log('verschil met droog van eerst', gem.toFixed(3));
  assert.ok(gem < 0.5, 'Het droge beeld is anders na een bui');
}
// de keuze blijft staan, en dan regent het meteen
await kies('regen');
await open();
assert.deepEqual(await p.evaluate(() => [document.querySelector('[name=weer]:checked').value, __md.M.U.uRegen.value]), [
  'regen',
  1,
]);
const n = await p.evaluate((max) => {
  const { M, V } = __md;
  M.s.max = max;
  for (let i = 0; i < 100; i++) V?.tik(0.05, null, [], []);
  for (let i = 0; i < 40; i++) M.teken(-20.5, 1.68, 6, (-262 * Math.PI) / 180, 0.035, 0.03);
  return M.R.info.render.triangles;
}, max);
console.log('driehoeken in de regen', n);
assert.ok(n < GRENS, 'Te veel driehoeken in de regen');
assert.equal(fouten, 0);
await b.close();
s.stop();
console.log('goed');
process.exit(0);
