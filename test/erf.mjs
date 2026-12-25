// Het erf: staat er niets in de weg, past elke machine achter elke trekker en kom je er ook weer weg? Daarna als bezoeker:
// kiezen, wisselen, terugzetten en tellen. Met beeld erachter komen er beelden in werk/erf_*.jpg.
//   node test/erf.mjs          node test/erf.mjs beeld
import path from 'path';
import { writeFileSync } from 'fs';
import assert from 'node:assert/strict';
import { dorp, json } from './dorp.mjs';
import { browser, luister, server, WERK } from './gereedschap.mjs';
import { Erf, MACHINES, naar, opErf, plek, START, uit } from '../src/erf.js';

const M = dorp();
{
  for (let a = -20; a <= 22; a += 0.5)
    for (let b = -4; b <= 18; b += 0.5) assert.ok(!M.vast(...uit(a, b)), `op het erf staat iets in de weg: ${a}, ${b}`);
  const [a, b] = naar(...uit(3, 7));
  assert.ok(Math.hypot(a - 3, b - 7) < 1e-9);
  assert.ok(opErf(START[0], START[1]) && MACHINES.every((_, n) => opErf(plek(n).x, plek(n).z)));
  // de speld op de kaart staat op dezelfde plek
  const p = json('plekken.json').plekken.find((q) => q.naam === 'Het erf');
  assert.ok(Math.hypot(p.x - START[0], -p.y - START[1]) < 1, 'de plek op de kaart klopt niet met het erf: ' + START);
  // tellers: alleen erbij, en onzin uit de opslag telt niet
  const E = new Erf({ balen: 3, pers: 'x', maaier: -4 });
  assert.deepEqual(E.gedaan, { balen: 3, kipper: 0, maaier: 0, hark: 0, pers: 0 });
  const nu = { balen: 6, kipper: 0, maaier: 10, hark: 0, pers: 0 };
  assert.equal(E.tel(nu), false);
  assert.equal(E.tel({ ...nu, balen: 8 }), true);
  assert.equal(E.tel({ ...nu, balen: 0 }), false);
  assert.equal(E.gedaan.balen, 5);
  assert.deepEqual(new Erf(null).gedaan.pers, 0);
}
console.log('rekenen goed');

const s = await server(),
  b = await browser(),
  fouten = [],
  beelden = process.argv[2] === 'beeld';
async function bezoek(opties, vorm) {
  const c = await b.newContext(opties),
    p = await c.newPage();
  p.on('pageerror', (e) => fouten.push(e.message));
  luister(p);
  await p.addInitScript((vorm) => {
    let rij = [],
      t = 0;
    window.requestAnimationFrame = (f) => rij.push(f);
    window.__frame = (n = 1) => {
      for (let i = 0; i < n; i++) {
        t += 33;
        const l = rij;
        rij = [];
        for (const f of l) f(performance.now() + t);
        window.__md?.M.R.getContext().finish();
      }
    };
    try {
      localStorage.setItem('md_kw', '"laag"');
      localStorage.setItem('md_geluid', 'false');
      localStorage.setItem('md_trekker', JSON.stringify(vorm));
    } catch {}
  }, vorm);
  await p.goto(s.url);
  await p.waitForFunction(() => window.__md?.BK?.klaar && __md.R.vloot.chinook, null, { timeout: 90000, polling: 100 });
  await p.evaluate(() => document.querySelector('#b_trekker').click());
  // het blokje dat vraagt om de telefoon te draaien
  await p.evaluate(() => document.querySelector('#draai button').click());
  await p.waitForFunction(() => __md.R.v?.soort === 'trekker', null, { timeout: 60000, polling: 100 });
  await p.evaluate(() => __frame(2));
  await p.waitForFunction(() => __md.BK.EK.klaar, null, { timeout: 60000, polling: 100 });
  return p;
}
async function proef(vorm) {
  const telefoon = vorm === 'groot',
    p = await bezoek(
      telefoon
        ? { viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true }
        : { viewport: { width: 1200, height: 675 } },
      vorm,
    ),
    beeld = (n) => p.evaluate((n) => __frame(n), n),
    foto = async (naam) =>
      beelden &&
      p.screenshot({ path: path.join(WERK, `erf_${vorm}_${naam}.jpg`), quality: 90, type: 'jpeg', timeout: 120000 }),
    achter = () =>
      p.evaluate(() => {
        const { BK, R } = __md,
          W = BK.metWagen ? BK.B.wagen : BK.werktuig?.W,
          [hx, hz] = R.v.haak(),
          [ox, oz] = W?.kar.oog() || [hx, hz];
        return [W?.soort || null, Math.hypot(hx - ox, hz - oz) < 0.05];
      }),
    kies = async (n) => {
      await p.evaluate(() => (__md.R.v.v = 0));
      if (telefoon) await p.evaluate((n) => document.querySelectorAll('#erfvak button')[n].click(), n);
      else await p.keyboard.press(String(n + 1));
    };
  // op de weg geen knoppen; op het erf wel
  assert.equal(await p.isVisible('#erfvak'), false);
  await p.evaluate(() => __md.spring({ x: -23.2, y: 145.2, k: 77 }));
  await p.waitForFunction(() => document.querySelector('#waas').className === 'weg', null, {
    timeout: 30000,
    polling: 100,
  });
  await beeld(10);
  assert.ok(
    await p.evaluate(() => Math.hypot(__md.R.v.x + 23.2, __md.R.v.z + 145.2) < 3),
    'met de trekker kom je via de kaart niet op het erf',
  );
  assert.ok(await p.isVisible('#erfvak'), 'er zijn geen knoppen op het erf');
  const vak = await p.locator('#erfvak').boundingBox(),
    { width } = p.viewportSize();
  assert.ok(vak.x >= 0 && vak.x + vak.width <= width, 'de knoppen passen niet op het scherm');
  await foto('begin');
  // elke machine erachter, meteen na elkaar, en er een stuk mee rijden
  const soorten = ['balenwagen', 'kipper', 'maaier', 'hark', 'pers'];
  for (const n of [0, 1, 2, 3, 4, 2, 0]) {
    await kies(n);
    assert.deepEqual(await achter(), [soorten[n], true], `${vorm}: machine ${n + 1} komt er niet achter`);
    const r = await p.evaluate((n) => {
      const { R, BK } = __md,
        { v } = R,
        alle = [BK.B.wagen, ...BK.klussen.map((k) => k.W)],
        [x, z] = [v.x, v.z];
      for (let i = 0; i < 100; i++) {
        v.in.gas = 1;
        v.tik(1 / 30);
        BK.beweeg(1 / 30);
      }
      const weg = Math.hypot(v.x - x, v.z - z);
      v.in.gas = 0;
      v.v = 0;
      return { weg, los: alle.filter((W) => W.trekker !== v).every((W) => W.zichtbaar), n };
    }, n);
    assert.ok(r.weg > 5, `${vorm}: met machine ${n + 1} kom je niet weg: ${r.weg.toFixed(1)} m`);
    assert.ok(r.los, 'er is een machine verdwenen');
    await p.evaluate(() => {
      const { R, BK } = __md;
      // terug naar het begin; de knoppen kijken een paar keer per tel
      R.v.neerzetten(-23.2, -145.2, (-77 * Math.PI) / 180);
      BK.beweeg(0.3);
    });
  }
  await beeld(8);
  assert.equal(await p.getAttribute('#erfvak button:nth-child(1)', 'aria-pressed'), 'true');
  await foto('gekozen');
  // nog een keer dezelfde: terug op zijn plek
  await kies(0);
  assert.deepEqual(await achter(), [null, true]);
  const thuis = await p.evaluate(() => {
    const { BK } = __md,
      { x, z } = BK.B.wagen;
    return [x, z];
  });
  assert.ok(Math.hypot(thuis[0] - plek(0).x, thuis[1] - plek(0).z) < 0.01, 'de balenwagen staat niet op zijn plek');
  // de teller loopt mee en wordt bewaard
  await p.evaluate(() => {
    __md.BK.KK.W.vrachten += 2;
    __md.BK.MK.W.gemaaid += 7400;
  });
  await beeld(10);
  assert.equal(await p.textContent('#erfvak button:nth-child(2) small'), '2 vrachten');
  assert.equal(await p.textContent('#erfvak button:nth-child(3) small'), '0,7 ha');
  assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('md_erf')).kipper), 2);
  if (beelden) {
    const u = await p.evaluate(() => {
      const { M } = __md;
      for (let i = 0; i < 10; i++) M.teken(-6, 5, -139, 0.9, -0.17, 0.03, { fov: 60 });
      M.R.getContext().finish();
      return document.querySelector('canvas').toDataURL('image/jpeg', 0.92);
    });
    writeFileSync(path.join(WERK, `erf_${vorm}_rij.jpg`), Buffer.from(u.split(',')[1], 'base64'));
  }
  // van het erf af zijn de knoppen weg, en doen de cijfers weer wat ze deden
  await p.evaluate(() => __md.R.v.neerzetten(-64.5, 159, 0));
  await beeld(10);
  assert.equal(await p.isVisible('#erfvak'), false);
  assert.equal(await p.evaluate(() => __md.BK.EK.toets('Digit1')), false);
  console.log(vorm, 'goed');
}
await Promise.all([proef('klein'), proef('groot')]);
assert.deepEqual(fouten, []);
await b.close();
s.stop();
console.log('goed');
