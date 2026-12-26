// De kinderstand van de race: alleen gas geven, de rest gaat vanzelf. Rekent alle parcoursen over de weg na, en racet dan als
// bezoeker met de spatiebalk, met elk voertuig.
//   node test/kinderstand.mjs           beelden komen in werk/kind_*.png
//   MOB=1 node test/kinderstand.mjs     als telefoon, met een vinger op het scherm
//   BEELD=0 node test/kinderstand.mjs   alleen rekenen
import path from 'path';
import assert from 'node:assert/strict';
import { browser, luister, server, WERK } from './gereedschap.mjs';
import { BANEN } from '../src/racebaan.js';
import { rijd } from './coureur.mjs';

const { MOB, BEELD } = process.env;
if (!MOB)
  BANEN.forEach(({ naam, soort = 'auto' }, n) => {
    const vol = rijd(n, { kind: 'altijd' }),
      half = rijd(n, { kind: 'half' });
    console.log(
      `${naam} (${soort}): gas vast plaats ${vol.uitslag?.plaats}, soms los plaats ${half.uitslag?.plaats}, ` +
        `${vol.stoot} en ${half.stoot} keer ergens tegenaan, ${vol.terug} en ${half.terug} keer teruggezet`,
    );
    for (const u of [vol, half]) {
      assert.ok(u.uitslag, `Een kind komt niet rond op ${naam}`);
      assert.ok(u.stoot < 15 && u.terug <= 3, `Een kind vliegt uit de bocht op ${naam}`);
    }
    assert.ok(vol.uitslag.plaats <= 4, `Een kind dat gas blijft geven, wordt te laag op ${naam}`);
  });
if (BEELD === '0') {
  console.log('goed');
  process.exit();
}

const s = await server(),
  b = await browser(),
  c = await b.newContext(
    MOB
      ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true }
      : { viewport: { width: 960, height: 540 } },
  ),
  p = await c.newPage();
let fouten = 0;
p.on('pageerror', (e) => (fouten++, console.log(e.message)));
luister(p);
await p.addInitScript(() => {
  let rij = [],
    nu = 0;
  window.requestAnimationFrame = (f) => rij.push(f);
  window.__frame = () => {
    nu = Math.max(nu + 33, performance.now());
    const l = rij;
    rij = [];
    for (const f of l) f(nu);
    window.__md?.M.R.getContext().finish();
  };
  localStorage.setItem('md_kw', '"laag"');
});
const foto = (n) => p.screenshot({ path: path.join(WERK, `kind_${MOB ? 'mob_' : ''}${n}.png`), timeout: 120000 }),
  stap = async (n) => {
    for (let i = 0; i < n; i++) await p.evaluate(() => __frame());
  },
  wacht = (f) => p.waitForFunction(f, null, { timeout: 60000, polling: 100 }),
  // het enige wat een kind doet
  gas = async (aan) => {
    if (!MOB) return p.keyboard[aan ? 'down' : 'up']('Space');
    await p.evaluate((aan) => {
      const doek = __md.M.R.domElement,
        t = new Touch({ identifier: 1, target: doek, clientX: 600, clientY: 200 });
      doek.dispatchEvent(
        new TouchEvent(aan ? 'touchstart' : 'touchend', { changedTouches: [t], cancelable: true, bubbles: true }),
      );
    }, aan);
  };
await p.goto(s.url);
await wacht(() => window.__md?.R.vloot.auto && __md.V.klaar && __md.M.dek);
await p.evaluate(() => __md.M.maat(innerWidth, innerHeight, 1));
await stap(2);
await p.click('#b_race');
await p.waitForSelector('#racekies[open]');
assert.equal(await p.isChecked('#ck_kind input'), false, 'De kinderstand hoort eerst uit te staan');
await p.check('#ck_kind input');
assert.equal(await p.isVisible('#ck_hulp'), false);
await p.waitForTimeout(400);
await foto('kiezen');
/** laat de race lopen zonder te tekenen: door de lucht en op de weg net als in het spel */
await p.evaluate(() => {
  window.door = (f, max) => {
    const { R, RC, S } = __md;
    let t = 0;
    for (; t < max && RC.aan && !f(RC); t += 1 / 30) {
      R.tik(1 / 30);
      if (RC.lucht) RC.tik(1 / 30, R.v);
      else RC.tik(1 / 30, { x: R.v.x, z: R.v.z, kijk: R.v.kijk, v: R.v.v, gas: R.v.in.gas, hoog: R.v.hop });
    }
    void S;
    __md.M.belVers = true;
    return t;
  };
});
const plek = () => p.evaluate(() => (__md.R.v ? [__md.R.v.x, __md.R.v.z] : [__md.S.x, __md.S.z])),
  ver = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
for (const [soort, naam] of [
  ['auto', 'Auto'],
  ['trekker', 'Trekker'],
  ['fiets', 'Fiets'],
  ['heli', 'Helikopter'],
  ['chinook', 'Chinook'],
  ['f35', 'F-35'],
]) {
  if (!(await p.isVisible('#racekies'))) await p.evaluate(() => __md.RZ.kiezen());
  await p.locator('#ck_soort button', { hasText: naam }).click();
  assert.equal(await p.locator('#ck_lijst button:disabled').count(), 0, 'In de kinderstand is alles open');
  await p.locator('#ck_lijst button').first().click();
  await wacht(() => __md.RC.aan);
  await stap(2);
  assert.ok(await p.isVisible('#ck_gas'), 'Er staat niet wat een kind moet doen');
  if (soort === 'auto') await foto('start');
  await p.evaluate(() => (__md.RC.tel = 0.05));
  await stap(3);
  const lucht = !['auto', 'trekker', 'fiets'].includes(soort);
  // zonder gas gebeurt er niets
  const a = await plek();
  if (!lucht) {
    await stap(6);
    assert.ok(ver(a, await plek()) < 0.5, `${naam} rijdt weg zonder gas`);
  }
  await gas(true);
  for (let i = 0; i < 60 && ver(a, await plek()) < 3; i++) await stap(2);
  assert.ok(ver(a, await plek()) >= 3, `${naam} komt niet van zijn plek met gas`);
  await stap(1);
  assert.equal(await p.isVisible('#ck_gas'), false);
  await foto(soort);
  if (soort !== 'fiets') {
    const na = await p.evaluate(() => {
      door(() => false, 240);
      const { RC } = __md;
      return { aan: RC.aan, straf: RC.straf || 0, i: RC.R?.i };
    });
    console.log(naam, JSON.stringify(na), await p.textContent('#cu_kop'), await p.textContent('#cu_tijd'));
    assert.equal(na.aan, false, `${naam}: met alleen gas kom je niet aan het eind`);
    assert.ok(na.straf <= 3, `${naam} mist ringen: ${na.straf / 3}`);
    if (soort === 'auto') {
      await p.waitForTimeout(300);
      await foto('uitslag');
    }
    assert.equal(await p.evaluate(() => localStorage.getItem('md_race')), null, 'De kinderstand telt mee als record');
    // nog ingedrukt bij de finish: loslaten klikt de uitslag niet weg
    if (!MOB) await gas(true);
    await gas(false);
    assert.ok(await p.isVisible('#raceuit'), 'De uitslag is meteen weer weg');
    await p.evaluate(() => document.querySelector('#raceuit').close());
  } else {
    // loslaten: uitrollen tot je stilstaat
    await gas(false);
    await p.evaluate(() => {
      window.__stil = __md.S.vaart;
    });
    for (let i = 0; i < 150 && (await p.evaluate(() => __md.S.vaart > 0.2)); i++) await stap(2);
    assert.ok(await p.evaluate(() => __md.S.vaart < 0.3), 'De fiets rolt niet uit');
    assert.ok(await p.isVisible('#ck_gas'));
    await p.click('#ck_stop');
  }
  assert.equal(await p.evaluate(() => __md.R.zelf), null, 'Na de race rijdt hij nog steeds vanzelf');
}
// de keuze blijft staan, en zonder vinkje rijd je weer zelf
assert.equal(await p.evaluate(() => localStorage.getItem('md_kinderstand')), 'true');
await b.close();
s.stop();
console.log(fouten ? `MISLUKT: ${fouten} fout(en)` : 'goed');
process.exitCode = fouten ? 1 : 0;
