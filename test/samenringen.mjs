// Samen het ringenspel via internet: twee bezoekers vliegen hetzelfde level en zien dezelfde uitslag.
//   node test/samenringen.mjs         beelden komen in werk/samen_ring_*.png
//   MOB=1 node test/samenringen.mjs   de tweede bezoeker heeft een telefoon
// Het uitnodigen en starten zelf is hetzelfde als bij de race, zie samenrace.mjs.
import assert from 'node:assert/strict';
import { bezoeker, fouten, klaar, mob } from './bezoekers.mjs';

const A = await bezoeker('A'),
  B = await bezoeker('B', mob),
  samen = (n) => Promise.all([A.stap(n), B.stap(n)]),
  beide = (f, x) => Promise.all([A, B].map((q) => q.p.evaluate(f, x))),
  /** laten lopen tot f bij iedereen in w klopt */
  tot = async (f, wat, w = [A, B]) => {
    for (const eind = Date.now() + 60000; ;) {
      if ((await Promise.all(w.map((q) => q.p.evaluate(f)))).every(Boolean)) return;
      assert.ok(Date.now() < eind, wat + ' duurt te lang');
      await samen(1);
    }
  };
await Promise.all([A.open(), B.open()]);
await beide(() => document.querySelector('#loop').click());
const code = await A.p.evaluate(() => __md.SM.maak());
await B.p.evaluate((c) => __md.SM.kom(c), code);
await tot(() => __md.SM.spelers.length === 2 && !document.querySelector('dialog[open]'), 'elkaar vinden');

// ---- kiezen en uitnodigen ----
await A.p.keyboard.press('i');
await A.p.waitForSelector('#ringkies[open]');
assert.ok(await A.p.isVisible('#rk_samen'));
assert.equal(await A.p.locator('#rk_lijst button:disabled').count(), 0, 'met een ander erbij is niet alles open');
await A.p.click('#rk_samen input');
assert.ok((await A.p.locator('#rk_lijst button:disabled').count()) > 5, 'alleen is ineens alles open');
await A.p.click('#rk_samen input');
await A.foto('ring_kies');
await A.p.locator('#rk_lijst button').nth(2).click();
await tot(() => !document.querySelector('#uitnodiging').hidden, 'de uitnodiging', [B]);
assert.match(await B.p.textContent('#un_tekst'), /Rood wil ringen vliegen: \S/);
await tot(() => __md.RG.aan, 'de start van A', [A]);
await samen(1);
assert.match(await A.p.textContent('#rg_ring'), /Wacht op de anderen/);
await B.p.click('#un_ja');
await tot(() => __md.RG.aan && __md.RG.tel !== null, 'samen klaarhangen');
await tot(() => __md.SM.gasten.G.values().next().value.v?.g.visible, 'elkaar zien');
await Promise.all([A.foto('ring_start_a'), B.foto('ring_start_b')]);
await tot(() => __md.RG.fase === 'spel', 'de start');
const [a, b] = await beide(() => [__md.R.v.x, __md.R.v.z, __md.RG.n, __md.RG.tijd]);
assert.equal(a[2], b[2]);
assert.ok(Math.abs(a[3] - b[3]) < 1, 'de tijd loopt niet gelijk');

// ---- B haalt meer ringen dan A, maar is later klaar ----
/** vliegt recht door de volgende n ringen, en langs de rest als er niet meer komt */
const door = (q, n) =>
  q.p.evaluate((n) => {
    const { RG } = __md;
    for (; n > 0 && RG.aan; n--) {
      const r = RG.doel;
      RG.vorig = null;
      RG.tik(0, { x: r.x - r.nx, y: r.y, z: r.z - r.nz });
      RG.tik(0, { x: r.x + r.nx, y: r.y, z: r.z + r.nz });
    }
  }, n);
await door(B, 4);
await tot(() => /^2\/2$/.test(document.querySelector('#rg_plaats').textContent), 'A ziet dat B voor ligt', [A]);
await A.p.evaluate(() => {
  const { RG } = __md;
  while (RG.i < RG.ringen.length - 2) (RG.mis(), RG.i++);
});
await door(A, 9);
await tot(() => document.querySelector('#ringuit').open, 'de uitslag van A', [A]);
assert.match(await A.p.textContent('#ru_kop'), /Nog niet iedereen/);
assert.match(await A.p.textContent('#ru_samen'), /Blauw.*vliegt nog/);
await A.foto('ring_tussen');
await door(B, 99);
await tot(() => document.querySelector('#ringuit').open, 'de uitslag van B', [B]);
await tot(() => !/vliegt nog/.test(document.querySelector('#ru_samen').textContent), 'de hele uitslag');
assert.match(await B.p.textContent('#ru_kop'), /Gewonnen/);
assert.match(await A.p.textContent('#ru_kop'), /Blauw wint/);
await Promise.all([A.foto('ring_uitslag_a'), B.foto('ring_uitslag_b')]);
const lijst = await Promise.all([A, B].map((q) => q.p.locator('#ru_samen li span').allTextContents()));
assert.deepEqual(lijst[0], lijst[1], 'ze zien een andere uitslag');
assert.deepEqual(await beide(() => localStorage.getItem('md_ringen')), [null, null]);

// ---- wie uitnodigt en zich bedenkt ----
await A.p.click('#ru_weer');
await tot(() => !document.querySelector('#uitnodiging').hidden, 'de tweede uitnodiging', [B]);
await tot(() => __md.RG.aan, 'opnieuw klaarhangen', [A]);
await A.p.click('#rg_stop');
await tot(() => document.querySelector('#uitnodiging').hidden, 'het intrekken van de uitnodiging', [B]);
assert.equal(fouten(), 0, 'Er waren fouten in de pagina');
await klaar();
console.log('goed');
process.exit();
