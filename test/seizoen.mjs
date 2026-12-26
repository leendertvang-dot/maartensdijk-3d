// De vier seizoenen: kiezen bij Instellingen, onthouden, en precies terug naar het beeld van de zomer.
//   node test/seizoen.mjs     beelden komen in werk/seizoen_*.png
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { browser, luister, server, WERK } from './gereedschap.mjs';
import { LOOF, SEIZOENEN, loofVan, seizoenVan } from '../src/seizoen.js';
import { GRENS } from './zwaar.mjs';

assert.equal(seizoenVan(new Date(2026, 11, 26)), 'winter');
assert.equal(seizoenVan(new Date(2026, 1, 10)), 'winter');
assert.equal(seizoenVan(new Date(2026, 2, 10)), 'lente');
assert.equal(seizoenVan(new Date(2026, 6, 10)), 'zomer');
assert.equal(seizoenVan(new Date(2026, 9, 10)), 'herfst');
assert.equal(loofVan('laaneik eik5'), LOOF.eik);
assert.equal(loofVan('conifeer'), LOOF.groen);
assert.equal(loofVan('den'), LOOF.groen);
assert.deepEqual(SEIZOENEN.zomer, [0, 0, 0, 0]);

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
const kijk = (naam, plek = [-20.5, -6, 262, 1.7, 0]) =>
  p
    .evaluate(([x, y, g, h, hoek]) => {
      const { M } = __md,
        gl = M.R.getContext();
      M.U.uTijd.value = 5;
      for (let i = 0; i < 6; i++) M.teken(x, h, -y, (-g * Math.PI) / 180, hoek, 0, { fov: 62 });
      // kaal: zonder het verzachten van randen, want dat verschuift elk beeld een half beeldpunt
      const BR = 320,
        HO = 180,
        rt = new M.B.rv.constructor(BR, HO),
        d = new Uint8Array(BR * HO * 4),
        som = [0, 0, 0];
      M.cam.clearViewOffset();
      M.cam.updateProjectionMatrix();
      M.U.uRuis.value = 0;
      // je ogen wennen aan sneeuw, dat telt hier niet mee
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
    }, plek)
    .then((r) => (writeFileSync(`${WERK}/seizoen_${naam}.png`, Buffer.from(r.foto.split(',')[1], 'base64')), r));
/** kiezen zoals een speler dat doet */
const kies = (naam) =>
  p.evaluate((naam) => {
    const r = document.querySelector(`[name=jaar][value=${naam}]`);
    r.checked = true;
    r.onchange();
  }, naam);

assert.equal(await p.evaluate(() => document.querySelector('[name=jaar]:checked').value), 'zomer');
const beeld = { zomer: await kijk('zomer') };
// de bomen geven bij drukte ruimte; bij het vergelijken van beelden mag dat niet meespelen
const max = await p.evaluate(() => {
  const { max } = __md.M.s;
  __md.M.s.max = 0;
  return max;
});
for (const naam of ['lente', 'herfst', 'winter']) {
  await kies(naam);
  assert.deepEqual(await p.evaluate(() => __md.M.U.uJaar.value.toArray()), SEIZOENEN[naam]);
  beeld[naam] = await kijk(naam);
}
const licht = (n) => beeld[n].som.reduce((a, c) => a + c) / 3,
  warm = (n) => beeld[n].som[0] - beeld[n].som[2];
console.log(Object.fromEntries(Object.keys(beeld).map((n) => [n, beeld[n].som.map(Math.round).join()])));
assert.ok(licht('winter') > licht('zomer') + 30, 'Er ligt geen sneeuw');
assert.ok(warm('herfst') > warm('zomer') + 2, 'De herfst is niet warmer van kleur');

// terug naar de zomer: hetzelfde beeld als eerst
await kies('zomer');
{
  const nu = await kijk('zomer_terug');
  let ver = 0;
  for (let i = 0; i < nu.d.length; i++) ver = Math.max(ver, Math.abs(nu.d[i] - beeld.zomer.d[i]));
  const gem = nu.d.reduce((a, c, i) => a + Math.abs(c - beeld.zomer.d[i]), 0) / nu.d.length;
  console.log('verschil met de zomer van eerst', gem.toFixed(3), 'hoogstens', ver);
  assert.ok(gem < 0.5, 'De zomer ziet er anders uit na de winter');
}
// de keuze blijft staan
await kies('winter');
await open();
assert.deepEqual(
  await p.evaluate(() => [document.querySelector('[name=jaar]:checked').value, __md.M.jaar, __md.M.U.uJaar.value.z]),
  ['winter', 'winter', 1],
);
// de winter mag niet zwaarder zijn dan de zomer; alleen de vlokken komen erbij
const tel = () =>
  p.evaluate(() => {
    const { M, V } = __md,
      { info } = M.R;
    for (let i = 0; i < 100; i++) V?.tik(0.05, null, [], []);
    for (let i = 0; i < 40; i++) M.teken(-20.5, 1.68, 6, (-262 * Math.PI) / 180, 0.035, 0.03);
    return info.render.triangles;
  });
await p.evaluate((n) => (__md.M.s.max = n), max);
const winter = await tel();
await kies('zomer');
const zomer = await tel();
console.log('driehoeken in de winter', winter, 'en in de zomer', zomer);
assert.ok(winter < GRENS && winter < zomer + 25000, 'Te veel driehoeken in de winter');
// de bast van een berk: korte streepjes, geen ringen die helemaal rond gaan
const ringen = await p.evaluate(() => {
  const { M } = __md,
    { G } = M,
    k = G.soorten.find((k) => G.V[k].b.naam === 'berk'),
    t = G.bomen
      .filter((b) => b.k === k)
      .sort((a, b) => Math.hypot(a.x + 585, a.z + 306) - Math.hypot(b.x + 585, b.z + 306))[0],
    gl = M.R.getContext(),
    A = new Uint8Array(M.b * M.h * 4);
  for (let i = 0; i < 30; i++)
    M.teken(t.x + Math.sin(1.2) * 1.6, 1.6, t.z + Math.cos(1.2) * 1.6, 1.2, 0, 0, { fov: 55 });
  gl.readPixels(0, 0, M.b, M.h, gl.RGBA, gl.UNSIGNED_BYTE, A);
  const licht = [];
  for (let y = 4; y < M.h * 0.6; y++) {
    let meest = 0;
    for (let x = (M.b >> 1) - 5; x <= (M.b >> 1) + 5; x++) meest = Math.max(meest, A[(y * M.b + x) * 4]);
    licht.push(meest);
  }
  const midden = [...licht].sort((a, b) => a - b)[Math.floor(licht.length * 0.8)];
  return [licht.filter((l) => l < midden * 0.7).length / licht.length, midden];
});
console.log('ringen om de berk', ringen);
assert.ok(ringen[1] > 90, 'De berk is niet wit: ' + ringen[1]);
assert.ok(ringen[0] < 0.1, 'Er lopen donkere ringen om de berk: ' + ringen[0]);
// ook de middenberm van de A27 ligt onder de sneeuw: recht van boven bekeken is er geen groen meer
{
  const groen = async (naam) => {
    await kies(naam);
    const { d } = await kijk('a27_' + naam, [-774, 1000, 200, 14, -1.2]);
    let g = 0,
      b = 0;
    // alleen het midden van het beeld, daarnaast ligt asfalt
    for (let y = 0; y < 90; y++)
      for (let x = 125; x < 195; x++) {
        g += d[(y * 320 + x) * 4 + 1];
        b += d[(y * 320 + x) * 4 + 2];
      }
    return g / b;
  };
  const winter = await groen('winter'),
    zomer = await groen('zomer');
  console.log('groen tegen blauw op de A27: zomer', zomer.toFixed(2), 'winter', winter.toFixed(2));
  assert.ok(zomer > 1.2 && winter < 1.1, 'De A27 verandert niet mee met de seizoenen');
}
// in een wei: het gras voor je voeten is bijna zo licht als de sneeuw verderop, en de heg achteraan is niet groen meer
{
  await kies('winter');
  const { d } = await kijk('wei_winter', [-1300, -1100, 40, 1.7, -0.07]),
    rijen = (van, tot) => {
      let som = 0,
        groen = 0;
      for (let i = van * 320 * 4; i < tot * 320 * 4; i += 4) {
        som += d[i] + d[i + 1] + d[i + 2];
        groen += d[i + 1] > d[i + 2] * 1.25;
      }
      return [som / (tot - van) / 960, groen];
    },
    [dichtbij] = rijen(5, 55),
    [verder] = rijen(88, 96),
    [, groen] = rijen(96, 110);
  console.log('wei in de winter: voor je voeten', dichtbij, 'verderop', verder, 'groene beeldpunten', groen);
  assert.ok(dichtbij > verder * 0.95, 'Het gras in de sneeuw is te donker');
  assert.ok(groen < 12, 'In de winter is er een felgroene heg: ' + groen);
}
assert.equal(fouten, 0);
await b.close();
s.stop();
console.log('goed');
process.exit(0);
