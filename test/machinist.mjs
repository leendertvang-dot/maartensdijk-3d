// Zelf de trein rijden: is elke rit te halen, stop je echt bij het perron, en werken de cabine, de knoppen en het uitstappen?
//   node test/machinist.mjs          alles, zonder plaatjes
//   node test/machinist.mjs beeld    ook plaatjes in werk/machinist_*.jpg;  MOB=1 als telefoon
import assert from 'node:assert/strict';
import path from 'path';
import { browser, luister, server, WERK } from './gereedschap.mjs';

const beeld = process.argv.includes('beeld'),
  mob = !!process.env.MOB,
  s = await server(),
  b = await browser(),
  c = await b.newContext(
    mob
      ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true }
      : { viewport: { width: 960, height: 540 } },
  ),
  p = await c.newPage(),
  fouten = [];
c.setDefaultTimeout(120000);
p.on('pageerror', (e) => fouten.push(e.message));
luister(p);
await p.addInitScript(() => {
  try {
    localStorage.setItem('md_kw', '"laag"');
  } catch {}
});
const foto = async (naam) => {
  if (!beeld) return;
  await p.waitForTimeout(2500);
  await p.screenshot({
    path: path.join(WERK, `machinist_${naam}${mob ? '_mob' : ''}.jpg`),
    type: 'jpeg',
    timeout: 120000,
  });
};
await p.goto(s.url);
await p.click('#loop');
await p.waitForFunction(() => window.__md?.V?.klaar && __md.TM, null, { polling: 200 });
const van = await p.evaluate(() => [__md.S.x, __md.S.z]);
await p.evaluate(() => document.querySelector('#treinknop').click());
await p.waitForSelector('#treinkies[open]');
await p.click('#tk_lijst button');
await p.waitForSelector('#treinstand:not([hidden])');
assert.ok(await p.evaluate(() => __md.TM.binnen && __md.TM.rit.t.v > 15 && __md.TM.cabine.g.visible));
await foto('cabine');
if (process.argv.includes('kort')) process.exit(console.log('cabine getekend'));
/** rijdt snel vooruit, met een nette machinist; geeft wat er onderweg gebeurde */
const rijd = (tot, rem = 0.75) =>
  p.evaluate(
    ([tot, rem]) => {
      const { TM, V, S } = __md,
        r = TM.rit,
        W = V.trein.overweg,
        uit = { dicht: 0, open: 0, vol: 0, max: 0 };
      for (let i = 0; i < 30 * 400; i++) {
        if (r.fase !== 'rijdt' || (tot !== null && r.over < tot)) break;
        const h = r.nodig;
        S.t.v = h < rem * 0.93 ? 1 : 0;
        S.t.a = h > rem ? 1 : 0;
        // de laatste meters rustig aan
        if (r.over < 6 && r.t.v < 1.4 && r.over > 0.6) Object.assign(S.t, { v: 0, a: 0 });
        V.tik(1 / 30, null, []);
        TM.tik(1 / 30);
        uit.max = Math.max(uit.max, r.t.v);
        const q = r.t.s - W.kruis[r.t.b];
        if (q > -5 && q < 100) W.stand > 0 ? uit.open++ : uit.dicht++;
      }
      S.t.v = S.t.a = 0;
      return { ...uit, over: r.over, v: r.t.v, fase: r.fase, tijd: r.tijd, mag: r.rijtijd };
    },
    [tot, rem],
  );
if (beeld) {
  await rijd(2360);
  await foto('dorp');
  await rijd(330);
  await foto('station');
}
let u = await rijd(null);
console.log('langs het dorp', u);
assert.equal(u.fase, 'perron');
assert.equal(u.open, 0, 'de overweg is nog open als de trein er is');
assert.ok(beeld || u.dicht > 20);
assert.ok(u.max > 30 && Math.abs(u.over) < 4 && u.tijd < u.mag);
await p.waitForSelector('#treinuit[open]');
assert.equal(await p.textContent('#tn_kop'), 'Perfect gestopt!');
await foto('uitslag');
// verder rijden mag, maar eerst uitstappen op het perron
await p.click('#tn_uit');
await p.waitForSelector('#treinstand', { state: 'hidden' });
let op = await p.evaluate(() => {
  const { S, M, V } = __md;
  return { hoog: M.ophoging(S.x, S.z), z: S.z, op: !!V.trein.perron.op(S.x, S.z), rijdt: !!V.trein.stellen[1].rijd };
});
assert.ok(op.op && op.hoog > 1 && !op.rijdt, JSON.stringify(op));
await p.waitForSelector('#k_trein:not([hidden])');
await foto('perron');
// van het perron af kom je alleen via de helling
const loop = await p.evaluate(() => {
  const { S, M, V } = __md,
    P = V.trein.perron,
    uit = [];
  for (const q of P.L) {
    // het hele perron en de helling zijn vrij, van de weg af
    let vrij = 0,
      vast = 0;
    for (let s = q.s0 - 15; s < q.s1 - 2; s += 1) {
      const a = q.l.op(s, 2.6, {});
      M.vast(a.x, a.z, 0) || M.hinder(a.x, a.z, S) ? vast++ : vrij++;
    }
    const m = q.l.op(q.s0 + 80, 1.75, {});
    uit.push([vrij, vast, !!M.hinder(m.x, m.z, S)]);
  }
  return uit;
});
console.log('lopen op het perron', JSON.stringify(loop));
for (const [vrij, vast, rand] of loop) assert.ok(rand && vast === 0 && vrij > 200);
// de andere kant op, vanaf het perron, en nu te laat remmen
await p.evaluate(() => document.querySelector('#k_trein').click());
await p.waitForSelector('#treinkies[open]');
await p.click('#tk_lijst li:nth-child(2) button');
await p.waitForSelector('#treinstand:not([hidden])');
u = await rijd(null);
console.log('vanuit Hilversum', u);
assert.ok(u.fase === 'perron' && Math.abs(u.over) < 4 && u.tijd < u.mag);
await p.waitForSelector('#treinuit[open]');
await p.click('#tn_weer');
await p.waitForFunction(() => __md.TM.rit.fase === 'rijdt');
assert.ok(await p.evaluate(() => __md.TM.rit.over > 1000));
u = await rijd(null, 5);
assert.equal(u.fase, 'vrij', 'te laat remmen hoort het perron voorbij te schieten');
// van buiten kijken, en ergens langs het spoor uitstappen: dan sta je weer waar je instapte
await p.keyboard.press('c');
assert.ok(await p.evaluate(() => __md.TM.buiten && !__md.TM.cabine.g.visible));
await foto('buiten');
await p.keyboard.press('q');
await p.waitForFunction(() => !__md.TM.binnen);
op = await p.evaluate(() => !!__md.V.trein.perron.op(__md.S.x, __md.S.z));
assert.ok(op, 'je staat niet meer op het perron waar je instapte');
assert.ok(van.length);
assert.deepEqual(fouten, []);
console.log('goed');
await b.close();
s.stop();
