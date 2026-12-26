// Geld en voertuigen: rekent na dat niemand vast kan lopen, en kijkt in het spel of de shop en de uitslagen het goede tonen.
//   node test/progressie.mjs         met beeld erachter komt er een plaatje van de shop in werk/shop.jpg
import path from 'path';
import assert from 'node:assert/strict';
import { browser, luister, server, WERK } from './gereedschap.mjs';
import { BAAL, EERSTE, MISSIE, Progressie, RACE, SAMEN, STER, VOERTUIGEN } from '../src/progressie.js';

// ---- rekenen ----
const opslag = () => {
  const data = {};
  return { lees: (k, d) => (k in data ? structuredClone(data[k]) : d), zet: (k, v) => (data[k] = structuredClone(v)) };
};
{
  const bewaar = opslag(),
    p = new Progressie({ bewaar });
  assert.equal(p.geld, 0);
  for (const s in VOERTUIGEN) assert.equal(p.mag(s), s === 'trekker', 'Alleen de trekker is vrij te lenen');
  assert.equal(p.balen(7), null);
  assert.deepEqual(p.balen(8), { missie: true, geld: MISSIE.geld });
  assert.equal(p.balen(8), null, 'dezelfde balen tellen een keer');
  assert.deepEqual(p.balen(10), { missie: false, geld: 2 * BAAL.geleend });
  assert.equal(p.geld, MISSIE.geld + 2 * BAAL.geleend);
  // de trekker blijft te leen, de rest moet je kopen
  assert.deepEqual(
    Object.keys(VOERTUIGEN).filter((s) => p.leenbaar(s)),
    ['trekker'],
  );
  assert.equal(p.koop('fiets'), true);
  assert.equal(p.koop('fiets'), false);
  assert.equal(p.koop('f35'), false);
  // een nieuw bezoek: de missie betaalt niet nog eens, een baal wel, en al vanaf de eerste
  const q = new Progressie({ bewaar }),
    was = q.geld;
  assert.ok(q.voltooid('balen') && q.eigen('fiets'));
  assert.equal(q.balen(0), null);
  assert.deepEqual(q.balen(1), { missie: false, geld: BAAL.geleend });
  // en als het hooiland opnieuw begint, tellen de balen ook weer
  assert.equal(q.balen(0), null);
  assert.deepEqual(q.balen(1), { missie: false, geld: BAAL.geleend });
  assert.equal(q.geld, was + 2 * BAAL.geleend);
}
{
  // meer dan acht in een keer
  const p = new Progressie({ bewaar: opslag() });
  assert.deepEqual(p.balen(12), { missie: true, geld: MISSIE.geld + 4 * BAAL.geleend });
}
{
  // wie met de oude versie vastliep, kan van €250 alsnog alles bij elkaar rijden
  const bewaar = opslag();
  bewaar.zet('progressie', { geld: 250, voertuigen: [], missies: { balen: { beloning: 250, op: 1 } } });
  const p = new Progressie({ bewaar });
  assert.ok(p.leenbaar('trekker'));
  let n = 0;
  for (const s of Object.keys(VOERTUIGEN)) while (!p.koop(s)) p.balen(++n);
  assert.ok(n < 400);
  assert.equal(p.balen(n + 1).geld, BAAL.eigen, 'met je eigen trekker krijg je meer');
}
{
  const p = new Progressie({ bewaar: opslag() });
  assert.equal(p.race(3, 1), RACE[0] + EERSTE);
  assert.equal(p.race(3, 1), RACE[0], 'de eerste keer winnen telt een keer extra');
  assert.equal(p.race(3, 3), RACE[2]);
  assert.equal(p.race(4, 6), RACE[3]);
  assert.equal(p.race(4, 1, true), SAMEN);
  assert.equal(p.ringen(3, 0), 0);
  assert.equal(p.ringen(3, 2), 2 * STER + EERSTE);
  assert.equal(p.ringen(3, 3), 3 * STER);
  assert.equal(p.trein(0, 1), STER + EERSTE);
  assert.equal(p.trein(0, 3), 3 * STER);
  assert.equal(p.geld, 4 * STER + EERSTE + 2 * RACE[0] + 2 * EERSTE + RACE[2] + RACE[3] + SAMEN + 5 * STER);
}
{
  const bewaar = opslag();
  let p = new Progressie({ bewaar });
  for (const n of [Infinity, NaN, -10, 40, 59]) p.loop(n);
  p.balen(3);
  assert.equal(p.geld, 0);
  p = new Progressie({ bewaar });
  assert.equal(p.stand.lopen, 99);
  assert.equal(p.stand.balen, 3);
  p.loop(1.1);
  p.loop(150);
  assert.equal(p.geld, 40);
  assert.equal(p.koop('fiets'), true);
  assert.equal(p.koop('constructor'), false);
  assert.equal(p.geld, 0);
  p.balen(5);
  p.balen(5);
  p.erf({ balen: 8 });
  assert.equal(p.geld, 250);
  const klussen = { maaier: 1000, hark: 1000, pers: 4, kipper: 1 };
  p.erf(klussen);
  p = new Progressie({ bewaar });
  p.erf(klussen);
  assert.equal(p.geld, 250 + 150 + 180 + 200 + 120);
  p.erf({ maaier: 3000 });
  assert.equal(p.geld, 250 + 150 + 180 + 200 + 120 + 300);
  bewaar.zet('progressie', { geld: '123', voertuigen: { fiets: 1 }, stand: { maaier: -1 } });
  p = new Progressie({ bewaar });
  assert.equal(p.geld, 0);
  assert.equal(p.eigen('fiets'), false);
  assert.equal(p.stand.maaier, 0);
}
console.log('rekenen goed');

// ---- in het spel, als iemand die met de oude versie vastliep ----
const s = await server(),
  b = await browser(),
  p = await b.newPage({ viewport: { width: 960, height: 540 } }),
  fouten = [];
p.on('pageerror', (e) => fouten.push(e.message));
luister(p);
await p.addInitScript(() => {
  // Net als in ui.mjs de spelloop zelf doorstappen. Ook op een trage beeldkaart kunnen we zo de uitbetaling volgen.
  window.requestAnimationFrame = (f) => ((window.volgende = f), 1);
  try {
    localStorage.setItem('md_kw', '"laag"');
    localStorage.setItem(
      'md_progressie',
      JSON.stringify({ geld: 250, voertuigen: [], missies: { balen: { beloning: 250, op: 1 } } }),
    );
  } catch {}
});
await p.goto(s.url);
await p.waitForFunction(() => window.__md?.PR, null, { timeout: 90000, polling: 100 });
await p.press('#loop', 'Enter');
assert.equal(await p.evaluate(() => __md.PR.geld), 250, 'de opgeslagen voortgang wordt niet gelezen');
// de helikopter is dicht en opent de shop, met de trekker te leen
await p.evaluate(() => document.querySelector('#k_heli').click());
await p.waitForSelector('#shop[open]');
const lijst = await p.locator('.shopitem').allTextContents();
assert.match(
  lijst.find((q) => /Trekker/.test(q)),
  /€350, nu te leen/,
);
assert.match(
  lijst.find((q) => /Helikopter/.test(q)),
  /€1200$/,
);
assert.match(await p.textContent('#shoptip'), /€25 waard, met je eigen trekker €40/);
if (process.argv.includes('beeld'))
  await p.screenshot({ path: path.join(WERK, 'shop.jpg'), type: 'jpeg', timeout: 120000 });
await p.click('#shop .dicht');
// drie balen thuis
await p.waitForFunction(() => __md.BK?.B?.gebracht !== undefined, null, { timeout: 120000, polling: 200 });
await p.evaluate(() => {
  const { BK, M } = __md,
    teken = M.teken;
  BK.B.gebracht += 3;
  M.teken = () => {};
  volgende(performance.now());
  volgende(performance.now() + 100);
  M.teken = teken;
});
await p.waitForFunction(() => __md.PR.geld === 325, null, { timeout: 30000, polling: 100 });
await p.waitForFunction(
  () => /Je verdient €75. Saldo: €325/.test(document.querySelector('#melding').textContent),
  null,
  {
    timeout: 30000,
    polling: 100,
  },
);
// en de trekker rijdt
await p.evaluate(() => document.querySelector('#k_trekker').click());
await p.waitForFunction(() => __md.R.v?.soort === 'trekker', null, { timeout: 120000, polling: 200 });
assert.equal(await p.locator('#shop[open]').count(), 0);
assert.deepEqual(fouten, []);
console.log('goed');
await b.close();
s.stop();
