// Ploegen, eggen, zaaien en groeien: klopt het rekenwerk, kan elke trekker de hele akker rond, en doet het spel mee?
// Eerst met de echte trekkers zonder browser, daarna als bezoeker. Met beeld erachter komen er beelden in werk/ploegen_*.jpg.
//   node test/ploegen.mjs          MOB=1 node test/ploegen.mjs          node test/ploegen.mjs beeld
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { Akker, BED, GROEIT, PLOEG, RIJP, ZAAI } from '../src/akker.js';
import { parkeer, start } from '../src/akkerplek.js';
import { Boer } from '../src/boer.js';
import { WEILAND } from '../src/land.js';
import { Ploegtuig } from '../src/ploegtuig.js';
import { laadModel } from '../src/voertuig.js';
import { dorp } from './dorp.mjs';
import { browser, luister, server, WERK } from './gereedschap.mjs';

const lijn = (A, q, p0 = -1, p1 = A.breed + 1) => [A.uit(p1, q), A.uit(p0, q)];
{
  // rekenen: elke stap alleen na de vorige, en bewaren
  const A = new Akker();
  const over = (doe, q0 = -1, q1 = A.lang + 1) => A[doe](lijn(A, q0), lijn(A, q1));
  assert.equal(A.stap, 0);
  assert.equal(over('eg') + over('zaai'), 0, 'eggen of zaaien kan niet voor het ploegen');
  // op dit grote land doe je een flink stuk, en een collega de rest
  over('ploeg', -1, 40);
  assert.equal(A.rond(), null);
  A.nieuw();
  assert.ok(Math.abs(over('ploeg', -1, A.lang / 2) - (A.breed * A.lang) / 2) < 26);
  assert.ok(Math.abs(A.deel(PLOEG) - 0.5) < 0.01);
  assert.equal(A.rond(), 'ploegen', 'de laatste hoekjes komen er niet bij');
  assert.equal(A.stap, 1);
  over('eg');
  assert.equal(A.deel(BED), 1);
  over('zaai');
  assert.equal(A.stap, 3);
  assert.equal(A.ploeg(lijn(A, 0), lijn(A, A.lang - 4)), 0, 'je ploegt de jonge maïs weer onder');
  for (let i = 0; i < GROEIT / 2; i++) A.groei(1);
  assert.ok(Math.abs(A.hoog - 0.5) < 0.03, 'halverwege is hij niet half: ' + A.hoog);
  const kort = JSON.parse(JSON.stringify(A.schrijf(1000))),
    B = new Akker();
  assert.ok(JSON.stringify(kort).length < 2000);
  assert.ok(B.lees(kort, 1000 + (GROEIT / 4) * 1000));
  assert.ok(Math.abs(B.hoog - 0.75) < 0.04, 'hij groeit niet door als je weg bent: ' + B.hoog);
  assert.deepEqual([...B.telling], [...A.telling]);
  for (let i = 0; i < GROEIT; i++) A.groei(1);
  assert.equal(A.stap, 4);
  assert.equal(A.vak[1], RIJP);
  assert.ok(A.oogst(lijn(A, -1), lijn(A, 10)) > 200);
  for (const fout of [null, {}, { r: [1, 2] }, { r: [5, 9, 1], t: 0 }, { r: [1e9, 1, 1], t: 0 }, { r: 'x' }])
    assert.equal(new Akker().lees(fout, 0), false);
  assert.equal(A.telling[ZAAI] + A.telling[0], A.n * A.m);
}
const M = dorp(),
  A = new Akker();
{
  // vrij land, los van het hooiland, met ruimte om te keren
  for (let p = -1; p <= A.breed + 1; p += 0.5)
    for (let q = -14; q <= A.lang + 14; q += 0.5) {
      const [x, z] = A.uit(p, q);
      assert.ok(!M.vast(x, z), `er staat iets op de akker: ${p}, ${q}`);
    }
  assert.ok(Math.hypot(A.x - WEILAND.x, A.z + WEILAND.noord) > 130);
  assert.equal(M.bodem(A.x, A.z), 4, 'zonder akkergrond is dit gewoon weiland');
}
console.log('rekenen goed');

const mens = await laadModel(M.L, 'leven');
M.hinder = () => null;
for (const vorm of ['klein', 'groot']) {
  const L = new Akker(),
    v = new Boer(M, await laadModel(M.L, vorm === 'groot' ? 'grotetrekker' : 'trekker'), mens, vorm);
  v.motor = true;
  v.aanwezig = true;
  const west = Math.atan2(L.langs[0], L.langs[1]); // met je neus naar het zuiden
  for (const [i, soort] of ['ploeg', 'kopeg', 'zaaier'].entries()) {
    const W = new Ploegtuig(M, await laadModel(M.L, soort), soort, L);
    W.toon(true);
    W.verzet(parkeer(L, i));
    const tik = (dt = 1 / 30) => {
      v.tik(dt);
      W.tik(dt);
    };
    const s = start(L);
    v.neerzetten(s.x, s.z, s.kijk);
    W.koppel(v);
    assert.ok(v.hang(W, true), `${vorm}: ${soort} past er niet achter`);
    for (let k = 0; k < 10; k++) tik();
    assert.ok(Math.abs(Math.sin(W.kijk - v.kijk)) < 1e-6, 'hij hangt niet recht in de hef');
    // banen naast elkaar, om en om
    const b = W.model.breed,
      banen = Math.ceil(L.breed / b);
    let kant = W.kant,
      tijd = 0;
    for (let k = 0; k < banen; k++) {
      const heen = k % 2 === 0,
        p = Math.min(L.breed - b / 2, (k + 0.5) * b),
        q0 = heen ? L.lang + 8 : -8;
      v.neerzetten(...L.uit(p, q0), heen ? west : west + Math.PI);
      v.v = 0;
      W.wil = true;
      v.in.gas = 1;
      for (let n = 0; n < 3000; n++) {
        tik();
        tijd += 1 / 30;
        const [, q] = L.naar(W.x, W.z);
        if (heen ? q < -3 : q > L.lang + 3) break;
      }
      v.in.gas = 0;
      W.wil = false;
      v.v = 0;
      for (let n = 0; n < 130; n++) tik();
      assert.equal(W.laag, 0);
      if (soort === 'ploeg') assert.notEqual(W.kant, kant, 'de ploeg wentelt niet');
      kant = W.kant;
    }
    const deel = L.deel(i + 1);
    assert.ok(deel > 0.97, `${vorm}: na alle banen met de ${soort} is maar ${deel.toFixed(3)} klaar`);
    assert.ok(tijd < 1000, `${soort} duurt te lang: ${tijd.toFixed(0)} s`);
    L.rond();
    assert.equal(L.stap, i + 1);
    v.zetKar(null);
    W.koppel(null);
    console.log(vorm, soort, `${tijd.toFixed(0)} s, ${(deel * 100).toFixed(1)}%`);
  }
}

const mobiel = !!process.env.MOB,
  beelden = process.argv[2] === 'beeld',
  fouten = [],
  s = await server(),
  b = await browser(),
  c = await b.newContext(
    mobiel
      ? { viewport: { width: 780, height: 390 }, hasTouch: true, isMobile: true }
      : { viewport: { width: 1000, height: 562 } },
  ),
  p = await c.newPage();
p.on('pageerror', (e) => fouten.push(e.message));
p.on('console', (m) => {
  if (m.text().includes('niet geladen') || /shader/i.test(m.text())) fouten.push(m.text());
});
luister(p);
await p.addInitScript(() => {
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
  } catch {}
});
await p.goto(s.url);
await p.waitForFunction(() => window.__md?.BK?.klaar && __md.R.vloot.chinook, null, { timeout: 90000, polling: 100 });
await p.evaluate(() => document.querySelector('#b_trekker').click());
await p.evaluate(() => document.querySelector('#draai button')?.click());
await p.waitForFunction(() => __md.R.v?.soort === 'trekker', null, { timeout: 60000, polling: 100 });
await p.evaluate(() => __frame(2));
await p.waitForFunction(() => __md.BK.EK.klaar, null, { timeout: 60000, polling: 100 });
await p.evaluate(() => __frame(2));
await p.waitForFunction(() => __md.AK.klaar, null, { timeout: 60000, polling: 100 });
const zuid = Math.atan2(A.langs[0], A.langs[1]),
  kop = A.lang, // hier staan de werktuigen
  zet = (a, q, kijk = zuid) =>
    p.evaluate(
      ([x, z, kijk]) => {
        __md.R.v.v = 0;
        __md.R.v.neerzetten(x, z, kijk);
        __frame(3);
      },
      [...A.uit(a, q), kijk],
    ),
  toets = (n) => (mobiel ? p.dispatchEvent(n === 'e' ? '#d_laad' : '#d_kar', 'pointerdown') : p.keyboard.press(n)),
  hangt = () => p.evaluate(() => (__md.AK.W.trekker ? __md.AK.W.soort : null)),
  // zoveel tellen verder rekenen zonder alles te tekenen
  werk = (tellen, gas = 0) =>
    p.evaluate(
      ([tellen, gas]) => {
        for (let i = 0; i < tellen * 30; i++) {
          __md.R.v.in.gas = gas;
          if (gas) __md.R.v.tik(1 / 30);
          __md.BK.beweeg(1 / 30);
        }
        __md.R.v.in.gas = 0;
        __frame(1);
      },
      [tellen, gas],
    ),
  foto = async (naam, van, naar) => {
    if (!beelden) return;
    const [x, z] = A.uit(van[0], van[2]),
      [x2, z2] = A.uit(naar[0], naar[2]),
      u = await p.evaluate(
        ([x, y, z, kijk, op]) => {
          for (let i = 0; i < 8; i++) __md.M.teken(x, y, z, kijk, op, i ? 0.03 : 1.3, { fov: 55 });
          return document.querySelector('canvas').toDataURL('image/jpeg', 0.92);
        },
        [x, van[1], z, Math.atan2(x - x2, z - z2), Math.atan2(naar[1] - van[1], Math.hypot(x2 - x, z2 - z))],
      );
    writeFileSync(path.join(WERK, `ploegen_${naam}.jpg`), Buffer.from(u.split(',')[1], 'base64'));
  };
// de zaaier staat op de derde plek, maar er moet eerst geploegd worden
await zet(26, kop + 7);
await toets('b');
assert.equal(await hangt(), 'zaaier');
await toets('e');
assert.equal(await p.evaluate(() => __md.AK.W.wil), false, 'zaaien kan voor het ploegen');
assert.match(await p.textContent('#melding'), /ploeg nodig/);
await toets('b');
assert.equal(await hangt(), null, 'de zaaier gaat er niet af');
// de ploeg eraan en een baan rijden
await zet(15, kop + 7);
await toets('b');
assert.equal(await hangt(), 'ploeg');
await p.evaluate(() => __frame(6));
const vak = await p.locator('#m_akkervak').boundingBox(),
  { width, height } = p.viewportSize();
assert.ok(vak.x >= 0 && vak.x + vak.width <= width && vak.y + vak.height <= height, 'het vak past niet op het scherm');
await zet(8, kop + 6);
await toets('e');
await werk(9, 1);
const na = await p.evaluate(() => __md.AK.akker.deel(1));
assert.ok(na > 0.004, 'er is niets geploegd: ' + na);
await foto('ploeg', [15, 2.2, kop - 10], [8, 0.6, kop - 18]);
// de rest gaat vanzelf: geld bij elke stap die klaar is
const geld = () => p.evaluate(() => __md.PR.geld);
for (const [stap, tekst] of [
  [0, /rotorkopeg/],
  [1, /zaaimachine/],
  [2, /in de grond/],
]) {
  const eerst = await geld();
  await p.evaluate((stap) => __md.AK.akker.vul(stap), stap);
  // vul is wat er bij 93% vanzelf gebeurt; zet daarom een hoekje terug
  await p.evaluate((stap) => __md.AK.akker.zet(0, 0, 0, stap), stap);
  await werk(0.2);
  assert.equal(await p.evaluate(() => __md.AK.akker.stap), stap + 1);
  assert.ok((await geld()) > eerst, 'geen geld na stap ' + stap);
  assert.match(await p.textContent('#melding'), tekst);
}
// groeien, rijp worden, en als je weg bent komt de loonwerker
await werk(GROEIT / 2);
assert.ok(await p.evaluate(() => __md.AK.akker.hoog > 0.4 && __md.AK.akker.hoog < 0.6));
await foto('groeit', [12, 1.7, kop + 6], [12, 1.2, kop - 24]);
await werk(GROEIT / 2 + 8);
assert.equal(await p.evaluate(() => __md.AK.akker.stap), 4);
await foto('rijp', [12, 1.9, kop + 6], [12, 1.6, kop - 24]);
assert.ok(
  await p.evaluate(() => JSON.parse(localStorage.getItem('md_akker')).r.length > 2),
  'de akker is niet bewaard',
);
await zet(8, kop + 8);
await toets('b');
assert.equal(await hangt(), null);
// zelf hakselen: de hakselaar snijdt hier ook, en is alles eraf dan krijg je geld en begin je opnieuw
await p.waitForFunction(() => __md.BK.GK?.klaar && __md.BK.GK.mais.eigen, null, { timeout: 60000, polling: 100 });
const haksel = (q0, q1) =>
  p.evaluate(
    ([q0, q1]) => {
      const { mais, H } = __md.BK.GK,
        { akker } = __md.AK,
        lijn = (q) => [akker.uit(akker.breed + 0.5, q), akker.uit(-0.5, q)],
        [x, z] = akker.uit(12, q1);
      H.verzet({ x, z, kijk: 0 });
      let deel = 0;
      for (let q = q0; q < q1; q += 2) deel += mais.pak(lijn(q), lijn(q + 2));
      return deel;
    },
    [q0, q1],
  );
await p.evaluate(() => (window.__rijp = JSON.parse(JSON.stringify(__md.AK.akker.schrijf(Date.now())))));
assert.ok((await haksel(0, 40)) > 3, 'de hakselaar haalt niets van je eigen akker');
await werk(0.2);
assert.equal(await p.evaluate(() => __md.AK.akker.stap), 4);
await foto('gehakseld', [-9, 6, 24], [14, 0.5, 46]);
const halve = await geld();
await haksel(40, kop);
await werk(0.2);
assert.match(await p.textContent('#melding'), /eigen maïs gehakseld/);
assert.ok((await geld()) > halve, 'zelf hakselen levert niets op');
assert.equal(await p.evaluate(() => __md.AK.akker.stap), 0);
// en nog een keer rijp, voor de loonwerker
await p.evaluate(() => {
  const { AK, BK } = __md;
  AK.akker.lees(window.__rijp, Date.now());
  BK.GK.mais.begin();
});
await werk(0.5);
const eerst = await geld();
await p.evaluate(() => {
  __md.R.v.neerzetten(-64.5, -159, 0);
  __md.BK.beweeg(0.1);
});
assert.equal(await p.evaluate(() => __md.AK.akker.stap), 0, 'de rijpe maïs wordt niet geoogst');
assert.ok((await geld()) > eerst, 'de oogst levert niets op');
assert.deepEqual(fouten, []);
await b.close();
s.stop();
console.log(mobiel ? 'telefoon goed' : 'laptop goed');
