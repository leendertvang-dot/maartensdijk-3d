// Rijdt alle parcoursen van de race met een automatische coureur, en loopt een race door als bezoeker.
//   node test/race.mjs              beelden komen in werk/race_*.png
//   MOB=1 node test/race.mjs        als telefoon
//   BEELD=0 node test/race.mjs      alleen rekenen, zonder browser
import path from 'path';
import assert from 'node:assert/strict';
import { browser, luister, server, WERK } from './gereedschap.mjs';
import { BANEN } from '../src/racebaan.js';
import { rijd } from './coureur.mjs';

// ---- rekenen, zonder browser ----
const { MOB, BEELD } = process.env,
  // de andere parcoursen rijdt race2.mjs
  DORP = BANEN.findIndex((b) => b.soort || b.a27);
if (!MOB)
  for (let n = 0; n < DORP; n++) {
    const rustig = rijd(n, { kunde: 0.7 }),
      goed = rijd(n, { kunde: 0.9, turbo: true }),
      alleen = rijd(n, { kunde: 0.9, turbo: true, tegen: 0 });
    for (const u of [rustig, goed, alleen]) assert.ok(u.uitslag, `Parcours ${n + 1} is niet uit te rijden`);
    console.log(
      `${BANEN[n].naam}: ${alleen.uitslag.tijd.toFixed(0)} s alleen, met tegenstanders plaats ${goed.uitslag.plaats}, ` +
        `rustig plaats ${rustig.uitslag.plaats}, ${goed.stoot} keer ergens tegenaan, ${goed.terug} keer teruggezet`,
    );
    assert.equal(rustig.uitslag.plaats, 6, 'Wie rustig rijdt hoort niet te winnen');
    for (const u of [rustig, goed]) {
      assert.ok(u.inIets < u.beelden * 0.001, 'Tegenstanders rijden door een muur of boom');
      assert.ok(u.door < u.beelden * 0.12, 'Tegenstanders rijden door elkaar heen');
    }
    // wie alleen goed rijdt, is snel genoeg voor de eerste drie
    const derde = [...rustig.tegen].filter(Boolean).sort((a, b) => a - b)[2];
    assert.ok(
      alleen.uitslag.tijd < derde * 1.02,
      `Parcours ${n + 1} is te moeilijk: ${alleen.uitslag.tijd} en ${derde}`,
    );
  }
// een gewone speler met toetsen, die laat kijkt en het gas inhoudt, komt met rijhulp netjes rond
if (!MOB)
  for (let n = 0; n < DORP; n++) {
    const u = rijd(n, { gewoon: true });
    console.log(`gewone speler, parcours ${n + 1}: plaats ${u.uitslag?.plaats}, ${u.stoot} keer ergens tegenaan`);
    assert.ok(u.uitslag, `Een gewone speler komt niet rond op parcours ${n + 1}`);
    assert.ok(u.terug <= 3 && u.stoot < 90, `Een gewone speler vliegt overal uit de bocht: ${u.stoot} en ${u.terug}`);
  }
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
p.on('pageerror', () => fouten++);
p.on('console', (m) => /THREE.WebGLProgram|INVALID_OPERATION/.test(m.text()) && fouten++);
luister(p);
await p.addInitScript(() => {
  let rij = [],
    nu = 0;
  window.requestAnimationFrame = (f) => rij.push(f);
  window.__frame = (n = 1) => {
    for (let i = 0; i < n; i++) {
      nu = Math.max(nu + 33, performance.now());
      const l = rij;
      rij = [];
      for (const f of l) f(nu);
      window.__md?.M.R.getContext().finish();
    }
  };
  localStorage.setItem('md_kw', '"laag"');
});
const foto = (n) => p.screenshot({ path: path.join(WERK, `race_${MOB ? 'mob_' : ''}${n}.png`) }),
  stap = async (n) => {
    for (let i = 0; i < n; i += 4) await p.evaluate((n) => __frame(n), Math.min(4, n - i));
  },
  wacht = (f) => p.waitForFunction(f, null, { timeout: 60000, polling: 100 });
await p.goto(s.url);
await wacht(() => window.__md?.R.vloot.auto && __md.V.klaar);
await p.evaluate(() => __md.M.maat(innerWidth, innerHeight, 1));
await stap(2);

// ---- van het startscherm naar parcours 1 ----
await p.click('#b_race');
await p.waitForSelector('#racekies[open]');
assert.equal(await p.locator('#ck_lijst button').count(), DORP + 1);
assert.equal(await p.locator('#ck_lijst button:enabled').count(), 1, 'Alleen parcours 1 hoort open te zijn');
await p.waitForTimeout(400);
await stap(2);
await foto('kiezen');
await p.locator('#ck_lijst button').first().click();
await wacht(() => __md.RC.aan);
await stap(3);
assert.ok(await p.isVisible('#racestand'));
assert.equal(await p.textContent('#ck_plaats'), '6/6');
assert.equal(await p.textContent('#ck_ronde'), 'Ronde 1 van 3');
assert.equal(await p.evaluate(() => __md.V.verkeer.aan), false, 'Er rijdt nog verkeer over het parcours');
await stap(8);
await foto('start');
// tijdens het aftellen gaat het dorp langs het parcours alvast naar de videokaart, en daarna staat alles weer zoals het stond
const klaar = await p.evaluate(() => {
  const { VO, M } = __md,
    zicht = () => {
      let n = 0;
      M.sc.traverse((o) => (n += o.visible + 2 * o.frustumCulled + 4 * o.children.length));
      return n;
    },
    rij = VO.rij.length,
    voor = zicht();
  for (let i = 0; i < 900 && VO.rij.length; i++) VO.tik();
  return { rij, over: VO.rij.length, zelfde: zicht() === voor };
});
assert.ok(klaar.rij > 50 && klaar.over === 0 && klaar.zelfde, 'Voorladen klopt niet: ' + JSON.stringify(klaar));

// ---- de coureur ----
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
// de tegenstanders om je heen hoor je
if (await p.evaluate(() => __md.G.c?.state === 'running')) {
  const S = await p.evaluate(() => [...__md.G.anders.S.keys()]);
  assert.ok(S.length > 0 && S.every((id) => id[0] === 'r'), 'Je hoort geen tegenstanders: ' + S);
} else console.log('geen geluid op deze computer');
await p.evaluate(() => (__turbo = true));
await stap(9);
assert.ok(await p.evaluate(() => __md.R.v.turboAan && __md.VL.o.visible), 'De turbo doet niets');
await foto('turbo');
await p.evaluate(() => (__turbo = false));
// wie glijdt laat rook en een zwart spoor achter, en na een tijdje is dat weer weg
const rook = await p.evaluate(() => {
  const { BR, R } = __md,
    v = R.v,
    oud = { x: v.x, z: v.z, slip: v.slip },
    tel = () => [BR.wolk.pufjes.length, BR.o.visible];
  for (let i = 0; i < 30; i++) {
    v.slip = 0.8;
    v.x += 0.4;
    BR.tik(1 / 60);
  }
  const erbij = tel();
  Object.assign(v, oud, { slip: 0 });
  for (let i = 0; i < 200; i++) BR.tik(0.1);
  return { erbij, straks: tel() };
});
assert.ok(rook.erbij[0] > 5 && rook.erbij[1], 'Geen rook of spoor bij het driften');
assert.deepEqual(rook.straks, [0, false], 'De rook of het spoor blijft hangen');
await p.evaluate(() => door((r) => r.jij.s > 122));
await stap(6);
await foto('bocht');
// een tegenstander die in de camera komt vult het beeld niet, maar vanaf je stoel zie je hem gewoon
const zicht = await p.evaluate(() => {
  const RB = __md.RC.beeld,
    { a, auto } = RB.L.find((q) => q.auto),
    { jij } = RB.race,
    oud = [a.x, a.z],
    zie = (achter, naast) => {
      const y = a.y + 1.8,
        oog = { x: jij.x + achter, y, z: jij.z };
      Object.assign(a, { x: oog.x, z: oog.z + naast });
      RB.bij(oog, 1);
      return auto.g.children.some((o) => o.visible);
    },
    uit = { inCamera: zie(6, 0), ernaast: zie(6, 6), stoel: zie(0.5, 2) };
  [a.x, a.z] = oud;
  RB.bij(__md.M.cam.position, 1);
  return uit;
});
assert.deepEqual(zicht, { inCamera: false, ernaast: true, stoel: true }, 'Zicht in de race');

// ---- over de schans ----
await p.evaluate(() => {
  const { R, RC } = __md,
    q = RC.schansen[0],
    p = RC.startplek(q.s - 13, q.o);
  R.v.neerzetten(p.x, p.z, p.kijk);
  RC.jij.s = q.s - 13;
  R.R.begin(R.v);
  __md.M.belVers = true;
});
await stap(5);
await foto('aanloop');
const sprong = await p.evaluate(() => {
  const { R, RC } = __md,
    q = RC.schansen[0],
    a = R.v,
    w = R.invoer;
  RC.jij.s = q.s - 14;
  const p = RC.startplek(q.s - 14, q.o);
  a.neerzetten(p.x, p.z, p.kijk);
  a.v = 28;
  __md.M.belVers = true;
  R.invoer = () => Object.assign(a.in, { gas: 1, rem: 0, stuur: 0, hand: 0, turbo: 0 });
  let hoog = 0;
  door(() => {
    hoog = Math.max(hoog, a.hop);
    return a.zweeft && a.op < 1.5;
  }, 4);
  window.__na = () => (R.invoer = w);
  return hoog;
});
await stap(3);
await foto('schans');
assert.ok(sprong > 1.3, 'De auto springt niet over de schans: ' + sprong);
const neer = await p.evaluate(() => {
  door(() => !__md.R.v.zweeft, 6);
  __na();
  return [__md.R.v.hop, __md.R.v.zweeft];
});
assert.deepEqual(neer, [0, false], 'De auto komt niet meer op de weg');

if (MOB) {
  assert.ok(await p.isVisible('#d_turbo'), 'Op de telefoon ontbreekt de turboknop');
  await p.locator('#ck_stop').tap();
  await stap(2);
  assert.equal(await p.evaluate(() => __md.RC.aan), false);
  assert.ok(await p.isVisible('#k_race'));
  await foto('knoppen');
} else {
  // andere toetsen halen je niet uit de race
  await p.keyboard.press('r');
  await p.keyboard.press('m');
  await stap(1);
  assert.ok(await p.evaluate(() => __md.RC.aan && __md.R.v.soort === 'auto'));
  await p.evaluate(() => door(() => false, 400));
  await p.waitForSelector('#raceuit[open]');
  await stap(2);
  await foto('uitslag');
  assert.match(await p.textContent('#cu_uitleg'), /Je verdient €\d+\./);
  const bewaard = await p.evaluate(() => JSON.parse(localStorage.getItem('md_race')));
  assert.ok(bewaard[0].plaats >= 1 && bewaard[0].tijd > 60, JSON.stringify(bewaard));
  assert.ok(await p.evaluate(() => __md.V.verkeer.aan), 'Het verkeer komt niet terug');
  assert.equal(await p.evaluate(() => __md.R.v.wat.top), 58, 'De auto houdt zijn racebanden');
  await p.click('#cu_weer');
  await wacht(() => __md.RC.aan);
  await p.keyboard.press('z');
  await stap(1);
  assert.equal(await p.evaluate(() => __md.RC.aan), false);
  assert.ok(!(await p.isVisible('#racestand')));
}
await b.close();
s.stop();
console.log(fouten ? `MISLUKT: ${fouten} fout(en)` : 'goed');
process.exitCode = fouten ? 1 : 0;
