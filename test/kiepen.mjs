// De kipper achter de eigen trekker: kiept hij alleen in het land en als je stilstaat, ligt er dan een hoop, en kan alles weer
// los? Daarna als bezoeker. Met beeld erachter komen er beelden in werk/kiepen_*.jpg.
//   node test/kiepen.mjs          node test/kiepen.mjs beeld
import path from 'path';
import { writeFileSync } from 'fs';
import assert from 'node:assert/strict';
import { dorp } from './dorp.mjs';
import { browser, luister, server, WERK } from './gereedschap.mjs';
import { Kipper } from '../src/kipper.js';
import { Land } from '../src/land.js';
import { Rit } from '../src/rit.js';
import { laadModel } from '../src/voertuig.js';

const M = dorp(),
  S = { x: 0, z: 0, kijk: 0, t: {}, joy: [0, 0], zet: (x, z, kijk) => Object.assign(S, { x, z, kijk }) },
  land = new Land(),
  langs = Math.atan2(-land.langs[0], -land.langs[1]),
  model = await laadModel(M.L, 'trekker');
for (const vorm of ['klein', 'groot'])
  for (const dt of [1 / 60, 0.2]) {
    // de trekker van de vorige ronde staat anders nog in de weg
    M.vloot = [];
    M.leven = [];
    const R = Object.assign(new Rit({ M, S, kaart: null, naam: () => '' }), { vorm }),
      t = await R.haal('trekker'),
      gezegd = [],
      W = new Kipper(M, model, model, land, { zeg: (w) => gezegd.push(w) }),
      wacht = (tellen, klaar = () => false) => {
        for (let n = 0; n < tellen && !klaar(); n += dt) {
          t.tik(dt);
          W.tik(dt);
        }
      };
    M.leven = [W];
    t.motor = true;
    t.toon(true);
    t.neerzetten(...land.uit(27.5, 40), langs);
    W.koppel(t);
    assert.ok(t.hang(W), 'de kipper past niet achter de trekker');
    wacht(1);
    // rijden kan niet kiepen
    t.in.gas = 1;
    wacht(3);
    assert.ok(t.v > 2, 'de trekker trekt de kipper niet: ' + t.v);
    assert.equal(W.waarom(), 'stilstaan');
    const [hx, hz] = t.haak(),
      [ox, oz] = W.kar.oog();
    assert.ok(Math.hypot(hx - ox, hz - oz) < 0.05, 'de kipper zit niet aan de haak');
    Object.assign(t.in, { gas: 0, rem: 1 });
    wacht(6, () => Math.abs(t.v) < 0.1);
    t.in.rem = 0;
    t.v = 0;
    // op de weg niet, in het land wel
    const { bodem } = M;
    M.bodem = () => 1;
    assert.equal(W.waarom(), 'ver');
    M.bodem = bodem;
    assert.equal(W.waarom(), null);
    W.wil = true;
    let piek = 0,
      eerst = null;
    wacht(12, () => {
      piek = Math.max(piek, W.kiep);
      if (W.vol < 1) eerst ??= W.kiep;
      assert.ok(W.vol >= 0 && W.vol <= 1 && Math.abs(W.vol + W.gelost - 1) < 1e-6, 'er raakt gras kwijt');
      return !W.vol && !W.kiep;
    });
    console.log(vorm, `stappen van ${dt.toFixed(2)} s: bak tot ${((piek * 180) / Math.PI).toFixed(0)} graden, leeg`);
    assert.equal(W.vol, 0);
    assert.equal(W.kiep, 0);
    assert.ok(eerst > 0.4 && piek > 0.6);
    assert.deepEqual(gezegd, ['leeg']);
    // de hoop ligt achter de bak en blijft liggen als je wegrijdt
    const ligt = { ...W.hoop };
    assert.ok(Math.hypot(ligt.x - W.x, ligt.z - W.z) > 2.5, 'de hoop ligt onder de kipper');
    assert.equal(W.waarom(), 'leeg');
    t.in.gas = 1;
    wacht(3);
    assert.deepEqual(W.hoop, ligt);
    t.in.gas = 0;
    // met de bak omhoog kruipt hij
    W.vol = 1;
    t.v = 0;
    W.wil = true;
    wacht(1);
    t.in.gas = 1;
    wacht(3);
    assert.ok(t.v < 1.8, 'te hard met de bak omhoog: ' + t.v);
    t.in.gas = 0;
  }
console.log('rekenen goed');

// ---- als bezoeker ----
const s = await server(),
  b = await browser(),
  p = await (await b.newContext({ viewport: { width: 960, height: 540 } })).newPage(),
  fouten = [],
  beelden = process.argv[2] === 'beeld';
p.on('pageerror', (e) => fouten.push(e.message));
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
const beeld = (n) => p.evaluate((n) => __frame(n), n),
  /** rekenen zonder te tekenen, tot iets waar is */
  reken = (tellen, klaar = 'false') =>
    p.evaluate(
      ([tellen, klaar]) => {
        const { R, BK } = __md,
          stop = new Function('W', 'return ' + klaar);
        for (let i = 0; i < tellen * 30 && !stop(BK.KK.W); i++) {
          R.tik(1 / 30);
          BK.beweeg(1 / 30);
        }
      },
      [tellen, klaar],
    ),
  toets = async (k) => {
    await p.evaluate(() => (__md.R.v.v = 0));
    await p.keyboard.press(k);
  },
  kiek = async (naam, ...a) => {
    if (!beelden) return;
    const u = await p.evaluate(([v, l, y, y1]) => {
      const { M, BK } = __md,
        W = BK.KK.W,
        [x, z] = W.uit(v, l),
        [a, b] = W.uit(-0.8, 0);
      for (let i = 0; i < 8; i++)
        M.teken(x, y, z, Math.atan2(x - a, z - b), Math.atan2(y1 - y, Math.hypot(a - x, b - z)), 0.03, { fov: 50 });
      M.R.getContext().finish();
      return document.querySelector('canvas').toDataURL('image/jpeg', 0.92);
    }, a);
    writeFileSync(path.join(WERK, `kiepen_${naam}.jpg`), Buffer.from(u.split(',')[1], 'base64'));
  };
await p.click('#b_trekker');
await p.waitForFunction(() => __md.R.v?.soort === 'trekker', null, { timeout: 60000, polling: 100 });
await beeld(2);
await p.waitForFunction(() => __md.BK.allemaal, null, { timeout: 60000, polling: 100 });
// eerst de balenwagen, en nog een keer koppelen geeft de kipper
const achter = () => p.evaluate(() => [__md.BK.hangt, __md.BK.metWagen, __md.BK.werktuig?.W.soort, __md.BK.volgende]);
assert.equal(await p.evaluate(() => __md.BK.eerst), 'balen');
await toets('b');
assert.deepEqual(await achter(), [true, true, undefined, null]);
await toets('b');
assert.deepEqual(await achter(), [false, false, undefined, 'kipper']);
await toets('b');
assert.deepEqual(await achter(), [true, false, 'kipper', null]);
await beeld(2);
assert.ok(await p.isVisible('#m_kipvak'));
assert.equal(await p.textContent('#m_kipvak b'), '100');
assert.equal(await p.isVisible('#m_baalvak'), false);
assert.match(await p.textContent('#rijhulp'), /kiepen of laten zakken/);
assert.equal(await p.getAttribute('#d_laad', 'aria-label'), 'Kiepen of laten zakken');
// op de weg mag het niet
await toets('e');
assert.equal(await p.evaluate(() => __md.BK.KK.W.wil), false, 'hij kiept op de weg');
await p.evaluate(() => {
  const { R, LB } = __md,
    { L } = LB;
  R.v.neerzetten(...L.uit(20, 40), Math.atan2(-L.langs[0], -L.langs[1]));
  R.R.begin(R.v);
});
await beeld(2);
await kiek('dicht', -5.5, 5, 2.4, 1.2);
await toets('e');
await reken(8, 'W.vol < 0.55');
await beeld(2);
await kiek('kiept', -7, 5.5, 2.4, 1.3);
await kiek('voor', 3, 6.5, 2.2, 1.3);
await reken(10, '!W.vol');
await beeld(1);
await kiek('leeg', -7, 5.5, 2.4, 1.3);
await reken(6);
assert.equal(await p.textContent('#m_kipvak b'), '0');
assert.ok(await p.evaluate(() => __md.BK.KK.W.H.g.visible), 'er ligt geen hoop');
await beeld(1);
if (beelden) await p.screenshot({ path: path.join(WERK, 'kiepen_scherm.jpg'), quality: 90, type: 'jpeg' });
await toets('b');
assert.deepEqual(await achter(), [false, false, undefined, 'maaier']);
assert.deepEqual(fouten, []);
await b.close();
s.stop();
console.log('goed');
