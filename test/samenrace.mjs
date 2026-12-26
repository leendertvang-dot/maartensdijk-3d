// Tegen elkaar racen via internet: eerst het rekenwerk met een slechte lijn, dan twee bezoekers die echt samen racen.
//   node test/samenrace.mjs         beelden komen in werk/samen_race_*.png
//   MOB=1 node test/samenrace.mjs   de tweede bezoeker heeft een telefoon
import assert from 'node:assert/strict';
import { FASE, RINGEN, SamenRace, keurBriefje } from '../src/samenrace.js';

// ---- rekenen, zonder browser ----
{
  const goed = [0, 5, 2, 1, 0, 0, 0];
  assert.deepEqual(keurBriefje(goed), goed);
  for (const fout of [
    null,
    'x',
    [],
    goed.slice(1),
    goed.with(0, 6),
    goed.with(0, 0.5),
    goed.with(3, 0),
    goed.with(3, 9),
  ])
    assert.equal(keurBriefje(fout), null, JSON.stringify(fout));
  for (const fout of [goed.with(2, 100), goed.with(4, -1), goed.with(5, 1e9), goed.with(6, -3), goed.with(6, NaN)])
    assert.equal(keurBriefje(fout), null, JSON.stringify(fout));

  let zaad = 11;
  const gok = () => (zaad = (zaad * 16807) % 2147483647) / 2147483647;
  /** een kamer met spelers; elk heeft een eigen klok, en een op de drie berichten raakt zoek */
  const kamer = (n, verlies = 0.33, mis = { ms: 0 }) => {
    const klok = [0, 90000, 4000, 777],
      onderweg = [],
      S = Array.from({ length: n }, (_, i) => {
        const seen = [],
          s = new SamenRace(
            {
              nodig: (id, baan) => seen.push(['nodig', id, baan]),
              start: () => seen.push(['start']),
              af: (r) => seen.push(['af', r]),
            },
            (id) => (id === i || !S[id].erin ? undefined : klok[i] - klok[id] + mis.ms),
          );
        return Object.assign(s, { seen, nr: i, erin: true });
      });
    let t = 1000;
    const nu = (s) => t + klok[s.nr],
      loop = (ms) => {
        for (const eind = t + ms; t < eind; t += 16) {
          while (onderweg.length && onderweg[0][0] <= t) {
            const [, naar, van, b] = onderweg.shift();
            if (S[naar].erin && S[van].erin) S[naar].hoor(van, keurBriefje(b));
          }
          for (const s of S) {
            if (!s.erin) continue;
            const b = s.tik(
              nu(s),
              S.filter((q) => q !== s && q.erin).map((q) => q.nr),
            );
            if (b)
              for (const q of S) if (q !== s && gok() > verlies) onderweg.push([t + 30 + gok() * 60, q.nr, s.nr, b]);
          }
          onderweg.sort((a, b) => a[0] - b[0]);
        }
      };
    return { S, nu, loop };
  };

  // drie spelers, een zegt nee: de andere twee beginnen tegelijk
  {
    const { S, nu, loop } = kamer(3),
      [a, b, c] = S;
    a.roep(0, 4, nu(a));
    loop(1500);
    assert.deepEqual(b.seen, [['nodig', 0, 4]]);
    assert.equal(b.ja(1, nu(b)), 4);
    a.staat();
    loop(1500);
    assert.equal(a.tel(nu(a)), null, 'begint terwijl er nog iemand laadt');
    c.nee(2, nu(c));
    b.staat();
    loop(1500);
    const [ta, tb] = [a.tel(nu(a)), b.tel(nu(b))];
    assert.ok(ta > 0.5 && Math.abs(ta - tb) < 0.01, `niet tegelijk: ${ta} ${tb}`);
    assert.equal(c.tel(nu(c)), null);
    loop(4000);
    a.ver(300);
    b.ver(420);
    loop(1500);
    assert.equal(a.anderen[0].ver, 420);
    assert.deepEqual(
      a.uitslag.map((q) => q.id),
      [1, 0],
    );
    a.binnen(61.2);
    loop(1500);
    b.binnen(60.4);
    loop(4000);
    for (const s of [a, b])
      assert.deepEqual(
        s.uitslag.map((q) => [q.id, q.tijd]),
        [
          [1, 60.4],
          [0, 61.2],
        ],
      );
    // nog een keer, nu nodigt de ander uit
    a.seen.length = 0;
    b.roep(1, 2, nu(b));
    loop(1500);
    assert.deepEqual(a.seen, [['nodig', 1, 2]]);
    assert.equal(b.anderen.length, 0, 'de vorige race telt nog mee');
    // en bedenkt zich
    b.stop();
    loop(3000);
    assert.deepEqual(a.seen.at(-1), ['nodig', null, undefined]);
  }
  // na een hapering schat je de klok van de ander eerst verkeerd; tijdens het aftellen komt dat goed
  {
    const toeval = zaad, // de proeven hierna houden hun eigen reeks
      mis = { ms: 600 },
      { S, nu, loop } = kamer(2, 0.33, mis),
      [a, b] = S;
    a.roep(0, 4, nu(a));
    loop(1500);
    b.ja(1, nu(b));
    for (const s of S) s.staat();
    loop(900);
    assert.ok(b.tel(nu(b)) - a.tel(nu(a)) > 0.02, 'deze proef klopt niet');
    mis.ms = 0;
    loop(100);
    const [ta, tb] = [a.tel(nu(a)), b.tel(nu(b))];
    assert.ok(ta > 1 && Math.abs(ta - tb) < 0.01, `niet bijgesteld: ${ta} ${tb}`);
    mis.ms = 600;
    loop(100);
    assert.ok(Math.abs(a.tel(nu(a)) - b.tel(nu(b))) < 0.01, 'een hapering tijdens het aftellen maakt je later');
    // valt de ander weg, dan verspringt je eigen start niet
    a.erin = false;
    loop(500);
    assert.ok(Math.abs(b.tel(nu(b)) - (tb - 0.6)) < 0.03, 'de start verspringt als de ander weg is');
    zaad = toeval;
  }
  // ringenspel: wie de meeste punten heeft wint, ook als die later klaar is
  {
    const { S, nu, loop } = kamer(2),
      [a, b] = S;
    a.roep(0, RINGEN + 2, nu(a));
    loop(1500);
    assert.equal(b.ja(1, nu(b)), RINGEN + 2);
    for (const s of S) s.staat();
    loop(6000);
    a.ver(500);
    b.ver(300);
    a.binnen(40, 700);
    loop(1500);
    for (const s of S)
      assert.deepEqual(
        s.uitslag.map((q) => [q.id, q.fase]),
        [
          [0, FASE.binnen],
          [1, FASE.rijdt],
        ],
      );
    b.binnen(55, 900);
    loop(1500);
    for (const s of S)
      assert.deepEqual(
        s.uitslag.map((q) => [q.id, q.ver]),
        [
          [1, 900],
          [0, 700],
        ],
      );
  }
  // tegelijk uitnodigen: het laagste nummer gaat voor
  for (const [baan, eind] of [
    [3, FASE.rijdt],
    [5, FASE.weg],
  ]) {
    const { S, nu, loop } = kamer(2);
    S[0].roep(0, 3, nu(S[0]));
    S[1].roep(1, baan, nu(S[1]));
    for (const s of S) s.staat();
    loop(3000);
    assert.equal(S[1].ik[3], eind);
    if (eind === FASE.rijdt) assert.ok(Math.abs(S[0].tel(nu(S[0])) - S[1].tel(nu(S[1]))) < 0.01);
    else assert.deepEqual(S[1].seen.at(-1), ['nodig', 0, 3], 'krijgt de andere uitnodiging niet');
  }
  // niemand wil
  {
    const { S, nu, loop } = kamer(2);
    S[0].roep(0, 1, nu(S[0]));
    S[0].staat();
    loop(1000);
    S[1].nee(1, nu(S[1]));
    loop(2000);
    assert.deepEqual(S[0].seen, [['af', 'niemand']]);
    assert.equal(S[1].vraag, null, 'na nee komt de vraag terug');
  }
  // een reageert niet: na een tijdje begint de race zonder hem
  {
    const { S, nu, loop } = kamer(3);
    S[0].roep(0, 1, nu(S[0]));
    S[0].staat();
    loop(1000);
    S[1].ja(1, nu(S[1]));
    S[1].staat();
    loop(20000);
    assert.equal(S[0].tel(nu(S[0])), null);
    loop(12000);
    assert.equal(S[0].ik[3], FASE.rijdt);
    assert.equal(S[1].ik[3], FASE.rijdt);
    assert.equal(S[2].vraag, null, 'de uitnodiging blijft staan');
  }
  // wie uitnodigde valt weg
  {
    const { S, nu, loop } = kamer(2);
    S[0].roep(0, 1, nu(S[0]));
    loop(1000);
    S[1].ja(1, nu(S[1]));
    S[0].erin = false;
    loop(500);
    assert.deepEqual(S[1].seen.at(-1), ['af', 'gestopt']);
    assert.equal(S[1].bezig, false);
  }
}
console.log('rekenen goed');

const { bezoeker, fouten, klaar, mob } = await import('./bezoekers.mjs'),
  A = await bezoeker('A'),
  B = await bezoeker('B', mob),
  samen = (n) => Promise.all([A.stap(n), B.stap(n)]),
  /** beide laten lopen tot f bij allebei klopt */
  tot = async (f, wat, w = [A, B]) => {
    for (const eind = Date.now() + 60000; ;) {
      if ((await Promise.all(w.map((q) => q.p.evaluate(f)))).every(Boolean)) return;
      assert.ok(Date.now() < eind, wat + ' duurt te lang');
      await samen(1);
    }
  };
await Promise.all([A.open(), B.open()]);
for (const q of [A, B]) await q.p.evaluate(() => document.querySelector('#loop').click());
const code = await A.p.evaluate(() => __md.SM.maak());
await B.p.evaluate((c) => __md.SM.kom(c), code);
await tot(() => __md.SM.spelers.length === 2 && !document.querySelector('dialog[open]'), 'elkaar vinden');

// ---- kiezen en uitnodigen ----
await A.p.keyboard.press('z');
await A.p.waitForSelector('#racekies[open]');
assert.ok(await A.p.isVisible('#ck_samen'));
assert.ok(await A.p.isChecked('#ck_samen input'));
// met een telefoon erbij door de lucht, anders op trekkers
await A.p
  .locator('#ck_soort button')
  .nth(mob ? 3 : 1)
  .click();
assert.equal(await A.p.locator('#ck_lijst button:disabled').count(), 0, 'met een ander erbij is niet alles open');
await A.foto('race_kies');
await A.p.locator('#ck_lijst button').nth(1).click();
await tot(() => !document.querySelector('#uitnodiging').hidden, 'de uitnodiging', [B]);
assert.match(await B.p.textContent('#un_tekst'), mob ? /Rood wil racen: \S/ : /Rood wil racen: Rondje kerk/);
await B.foto('race_vraag');
await tot(() => __md.RC.aan, 'de start van A', [A]);
assert.match(await A.p.textContent('#ck_ronde'), /Wacht op de anderen, 1 van 1 klaar/);
if (mob) await B.p.tap('#un_ja');
else await B.p.keyboard.press('Enter');
await tot(() => __md.RC.aan && __md.RC.tel !== null, 'samen klaarstaan');
await samen(2);
await tot(() => __md.SM.gasten.G.values().next().value.v?.g.visible, 'elkaar zien');
await Promise.all([A.foto('race_start_a'), B.foto('race_start_b')]);
const plek = await Promise.all([A, B].map((q) => q.p.evaluate(() => [__md.R.v.x, __md.R.v.z])));
assert.ok(Math.hypot(plek[0][0] - plek[1][0], plek[0][1] - plek[1][1]) > 2, 'ze staan in elkaar');
await tot(() => __md.RC.fase === 'race', 'de start');
const [t1, t2] = await Promise.all(
  [A, B].map((q) => q.p.evaluate(() => Date.now() - __md.SM.race.tel(performance.now()) * -1000)),
);
assert.ok(Math.abs(t1 - t2) < 400, `niet tegelijk gestart: ${t1 - t2} ms`);

// ---- B komt eerder binnen dan A ----
const naar = (q, deel) =>
  q.p.evaluate((deel) => {
    const { RC, R } = __md,
      p = RC.startplek(RC.jij.s + (RC.eind + (RC.lucht ? 15 : 0) - RC.jij.s) * deel, 0);
    RC.jij.s += (RC.eind + (RC.lucht ? 15 : 0) - RC.jij.s) * deel;
    if (RC.lucht) {
      // de ringen die hij overslaat zijn voorbij; aan het einde gaat hij nog door de laatste
      const i = RC.B.ring.findIndex((s) => s > RC.jij.s);
      RC.R.i = i < 0 ? RC.B.ring.length - 1 : i;
      RC.R.vorig = i < 0 ? RC.startplek(RC.eind - 15, 0) : null;
      R.v.inLucht(p);
    } else R.v.neerzetten(p.x, p.z, p.kijk, p.y);
  }, deel);
await naar(B, 0.5);
await tot(() => __md.RC.plaats === 2, 'A ziet dat B voor ligt', [A]);
// op een trage computer heeft B zijn eigen plaats nog niet uitgerekend als A hem al voorbij ziet komen
await tot(() => __md.RC.plaats === 1, 'B ziet dat hij voor ligt', [B]);
await naar(B, 1.001);
await tot(() => document.querySelector('#raceuit').open, 'de uitslag van B', [B]);
assert.match(await B.p.textContent('#cu_kop'), /Gewonnen/);
assert.match(await B.p.textContent('#cu_samen'), /Rood.*Nog onderweg/);
await naar(A, 1.001);
await tot(() => document.querySelector('#raceuit').open, 'de uitslag van A', [A]);
await tot(() => !/onderweg/.test(document.querySelector('#cu_samen').textContent), 'de hele uitslag');
const koppen = await Promise.all([A, B].map((q) => q.p.textContent('#cu_kop')));
assert.deepEqual([...koppen].sort(), ['Gewonnen!', 'Tweede geworden']);
assert.equal(koppen[0], 'Tweede geworden');
await Promise.all([A.foto('race_uitslag_a'), B.foto('race_uitslag_b')]);
const lijst = await Promise.all([A, B].map((q) => q.p.locator('#cu_samen li span').allTextContents()));
assert.deepEqual(lijst[0], lijst[1], 'ze zien een andere uitslag');
// je eigen beste tijden en sterren veranderen er niet door
assert.equal(await A.p.evaluate(() => localStorage.getItem('md_race')), null);

// ---- nog een keer, en B wil niet ----
await A.p.click('#cu_weer');
await tot(() => !document.querySelector('#uitnodiging').hidden, 'de tweede uitnodiging', [B]);
await B.p.click('#un_nee');
await tot(() => !__md.RC.aan && /Niemand/.test(document.querySelector('#melding').textContent), 'niemand doet mee', [
  A,
]);
assert.equal(await B.p.evaluate(() => __md.RC.aan), false);
if (mob) {
  // naast elkaar aan een vliegrace beginnen mag nergens in een boom of dak
  const laag = await A.p.evaluate(() => {
    const { RC, RZ, M } = __md,
      fout = [];
    RZ.banen.forEach((wat, n) => {
      if (!['heli', 'chinook', 'f35'].includes(wat.soort)) return;
      for (let plek = 0; plek < 6; plek++) {
        RC.begin(n, wat, 0, { plek, tel: () => null, anderen: () => [], opkomst: () => [1, 1] });
        const { rechts } = RC.jij;
        for (let s = 0; s < 200; s += 10) {
          const q = RC.B.op(s, rechts * (1 - s / 200)),
            ruim = q.y - M.hoogte(q.x, q.z);
          if (ruim < 7) fout.push([wat.naam, plek, s, Math.round(ruim)]);
        }
        RC.stop();
      }
    });
    return fout;
  });
  assert.deepEqual(laag, []);
}
assert.equal(fouten(), 0, 'Er waren fouten in de pagina');
await klaar();
console.log('goed');
process.exit();
