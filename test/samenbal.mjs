// Voetballen via internet: een hele wedstrijd nagespeeld over een slechte lijn, en daarna twee echte bezoekers.
//   node test/samenbal.mjs         beelden komen in werk/samen_bal_*.png
//   BEELD=0 node test/samenbal.mjs   alleen rekenen; MOB=1 geeft de tweede bezoeker een telefoon
import assert from 'node:assert/strict';
import { Voetbal } from '../src/voetbal.js';
import { Wedstrijd } from '../src/wedstrijd.js';
import { Meekijker, Spil, keurBal, ploegen } from '../src/samenbal.js';

const dobbel = (n) => () => (n = (n * 16807) % 2147483647) / 2147483647,
  veld = () => {
    const v = new Voetbal({}, {});
    v.m = { half: [7.5, 17.5], doel: [1.5, 2, 1], vloer: 0.02, bal: 0.11 };
    v.x = v.y = v.z = 0;
    v.bal = { zet() {} };
    v.veld = { U: { uBal: { value: { set() {} } } } };
    v.opnieuw();
    return v;
  };

// ---- wie is wie ----
assert.deepEqual(ploegen(0, 1), [1, 0]); // Rood nodigt Blauw uit
assert.deepEqual(ploegen(1, 0), [1, 0]);
assert.deepEqual(ploegen(2, 3), [2, 3]);
assert.deepEqual(ploegen(3, 1), [1, 3]);
for (const b of [
  null,
  5,
  [],
  [1, 2, 3],
  [1, 0, 200, 0],
  [1, 0, 0, 64],
  [1, 0.5, 0, 0],
  Array(163).fill(1e9),
  Array(163).fill(null),
])
  assert.equal(keurBal(b), null);

// ---- een hele wedstrijd over een lijn die berichten kwijtraakt en door elkaar gooit ----
for (const [ik, ander] of [
  [0, 1],
  [2, 3],
]) {
  const R = dobbel(7 + ik),
    hoort = { doel: 0, schop: 0, klaar: 0, begin: 0 },
    echt = { doel: 0, schop: 0 },
    V = veld(),
    V2 = veld(),
    W = new Wedstrijd(V, { doel: () => echt.doel++, schop: () => echt.schop++ }, 'samen', dobbel(3)),
    S = new Spil(W, ploegen(ik, ander), ik),
    K = new Meekijker(
      V2,
      {
        doel: () => hoort.doel++,
        schop: () => hoort.schop++,
        klaar: () => hoort.klaar++,
        fluit: (s) => s === 'begin' && hoort.begin++,
      },
      ander,
      ik,
    ),
    toe = new Meekijker(veld(), {}, 5, ik), // een derde speler kijkt toe
    onderweg = [];
  V.opDoel = (k) => W.doelpunt(k);
  let ver = 0,
    n = 0,
    klok = 0,
    bytes = 0,
    passes = 0,
    na = 0; // nog twee tellen doorlopen, dan is alles binnen
  const KL = 123456, // de klokken lopen niet gelijk
    lijn = (naar, b) => {
      assert.ok(keurBal(JSON.parse(JSON.stringify(b))), 'een eigen bericht wordt afgekeurd');
      if (R() > 0.08) onderweg.push({ t: klok + 25 + R() * 45, naar, b });
    },
    vlak = (T) => ({ x: -Math.sign(T.jij.x - T.veld.p.x), z: Math.sign(T.veld.p.z - T.jij.z) });
  for (; klok < 400000 && na < 120; klok += 1000 / 60) {
    for (let i = onderweg.length - 1; i >= 0; i--)
      if (onderweg[i].t <= klok) (onderweg[i].naar(onderweg[i].b), onderweg.splice(i, 1));
    // allebei rennen ze achter de bal aan, en met de bal naar het doel om te schieten
    const speel = (T) => {
      const kant = T.mijn ? -1 : 1;
      if (T.heeft !== T.jij) return { ...vlak(T), pak: T.heeft && (klok / 500) % 2 < 1 };
      return {
        x: 0,
        z: kant,
        schiet: T.jij.z * kant > 6 && (klok / 300) % 2 < 1.2,
        pass: T.jij.z * kant < -5 && (klok / 400) % 3 < 0.2,
      };
    };
    W.tik(1 / 60, ...S.wil(speel(W), klok));
    if (W.fase !== 'herhaling') V.stap(1 / 60, null);
    if (W.fase === 'klaar') na++;
    const b = S.bericht(klok);
    if (b) {
      bytes += JSON.stringify(b).length;
      lijn((q) => (K.hoor(ik, q, klok + KL), toe.hoor(ik, q, klok + KL)), b);
    }
    K.volg(klok + KL);
    toe.volg(klok + KL);
    const w = K.bericht(speel(K), klok + KL);
    if (w) lijn((q) => S.hoor(ander, q, klok), w);
    assert.equal(toe.bericht({ schiet: 1 }, klok), null, 'wie toekijkt kan meespelen');
    if (W.fase === 'spel' && K.fase === 'spel') {
      n++;
      // wat de ander ziet loopt een fractie achter, dus nooit ver van de echte plek
      const d = Math.max(...W.spelers.map((s, i) => Math.hypot(s.x - K.spelers[i].x, s.z - K.spelers[i].z)));
      if (d > 1.6) ver++;
      if (W.baas[K.mijn] === W.heeft) passes++;
    }
  }
  assert.equal(W.fase, 'klaar', 'de wedstrijd komt niet af');
  assert.equal(K.fase, 'klaar');
  assert.deepEqual(K.stand, W.stand);
  assert.deepEqual([K.mijn, K.speelt, toe.speelt], [1 - W.mijn, true, false]);
  assert.deepEqual([hoort.doel, hoort.klaar], [echt.doel, 1]);
  assert.ok(hoort.begin >= 1 && hoort.schop > echt.schop * 0.6, JSON.stringify([hoort, echt]));
  assert.ok(ver < n * 0.02, `de ander ziet iedereen te vaak op de verkeerde plek: ${ver} van ${n}`);
  assert.ok(passes > n * 0.05, 'de tegenstander krijgt de bal nooit');
  console.log(
    `${ik} tegen ${ander}: ${W.stand.join(' - ')}, ${((bytes / klok) * 1).toFixed(0)} kB per seconde, ` +
      `${((100 * ver) / n).toFixed(1)}% te ver, balbezit ${W.cijfers.bezit.map(Math.round)}`,
  );
}
// ---- de tegenstander valt weg: de computer speelt verder ----
{
  const V = veld(),
    W = new Wedstrijd(V, {}, 'samen', dobbel(5)),
    S = new Spil(W, [1, 0], 0);
  V.opDoel = (k) => W.doelpunt(k);
  for (let i = 0; i < 60 * 40; i++) {
    if (i === 600) S.alleen();
    W.tik(1 / 60, ...S.wil({}, i * 16));
    V.stap(1 / 60, null);
    assert.ok(W.jij.ploeg === 1);
  }
  assert.equal(W.baas[0], null);
  assert.ok(W.cijfers.bezit[0] > 1, 'de computer doet niets');
}
if (process.env.BEELD === '0') {
  console.log('goed');
  process.exit();
}

const { bezoeker, fouten, klaar, mob } = await import('./bezoekers.mjs'),
  A = await bezoeker('A'),
  B = await bezoeker('B', mob),
  /** laten lopen tot f bij iedereen in w klopt */
  tot = async (f, wat, w = [A, B]) => {
    for (const eind = Date.now() + 60000; ;) {
      if ((await Promise.all(w.map((q) => q.p.evaluate(f)))).every(Boolean)) return;
      assert.ok(Date.now() < eind, wat + ' duurt te lang');
      await Promise.all([A.stap(), B.stap()]);
    }
  };
/** wachten tot het aftellen begonnen is, en dan de rest overslaan: zonder videokaart duurt dat een minuut */
const aftrap = async () => {
  await tot(() => __md.wedstrijd()[0]?.wacht < 3, 'het aftellen');
  for (const q of [A, B])
    await q.p.evaluate(() => {
      const [W] = __md.wedstrijd();
      if (!W.volg) W.wacht = 0.1;
    });
  await tot(() => __md.wedstrijd()[0].fase === 'spel', 'de aftrap');
};
await Promise.all([A.open(), B.open()]);
await Promise.all([A, B].map((q) => q.p.evaluate(() => document.querySelector('#loop').click())));
const code = await A.p.evaluate(() => __md.SM.maak());
await B.p.evaluate((c) => __md.SM.kom(c), code);
await tot(() => __md.SM.spelers.length === 2 && !document.querySelector('dialog[open]'), 'elkaar vinden');

// ---- uitnodigen, en samen beginnen ----
await A.p.keyboard.press('v');
await A.p.waitForSelector('#v_net:not([hidden])');
await A.stap(2);
await A.foto('bal_kies');
await A.p.click('#v_net');
await tot(() => !document.querySelector('#uitnodiging').hidden, 'de uitnodiging', [B]);
assert.match(await B.p.textContent('#un_tekst'), /Rood wil tegen je voetballen/);
await B.p.click('#un_ja');
await aftrap();
const kant = await Promise.all(
  [A, B].map((q) => q.p.evaluate(() => [__md.wedstrijd()[0].mijn, !!__md.wedstrijd()[0].volg])),
);
assert.deepEqual(kant, [
  [1, false],
  [0, true],
]);
assert.ok(await B.p.isHidden('#vooraf'));
// tijdens het wachten werden ze al getekend: hun houding moet wel uit echte getallen bestaan
const houding = () =>
  __md.wedstrijd()[1].poppen.every((p) => [...p.nu.elements, p.hang, p.leun].every(Number.isFinite));
for (const q of [A, B]) assert.ok(await q.p.evaluate(houding), 'de spelers zijn niet te zien');

// ---- B stuurt, en dat gebeurt in de wedstrijd bij A ----
const plek = () => A.p.evaluate(() => __md.wedstrijd()[0].baas[0].x),
  was = await plek();
await B.p.keyboard.down('w');
// zijn toets reist via het netwerk; op een drukke computer duurt dat langer dan twaalf beelden
for (let i = 0; i < 60 && (i < 12 || (await plek()) <= was + 0.4); i++) await Promise.all([A.stap(), B.stap()]);
await B.p.keyboard.up('w');
assert.ok((await plek()) > was + 0.4, 'B kan niet sturen: ' + [was, await plek()]);
await Promise.all([A.stap(6), B.stap(6)]);
await Promise.all([A.foto('bal_a'), B.foto('bal_b')]);
// een venster openen zet de wedstrijd niet stil
const tijd = await A.p.evaluate(() => (document.querySelector('#k_menu')?.click(), __md.wedstrijd()[0].tijd));
await tot(`__md.wedstrijd()[0].tijd < ${tijd} - 0.5`, 'doorspelen', [A]);

await A.p.evaluate(() => document.querySelector('dialog[open]').close());
// ---- een doelpunt, het einde en nog een keer ----
await A.p.evaluate(() => {
  const [W] = __md.wedstrijd();
  W.doelpunt(1);
  W.tijd = 0.3;
});
await tot(() => document.querySelector('#st_punten').textContent === '1 - 0', 'het doelpunt');
await A.p.evaluate(() => {
  const [W] = __md.wedstrijd();
  W.opstellen(1);
  W.wacht = 0.1;
});
await tot(() => !document.querySelector('#einde').hidden, 'het einde');
assert.deepEqual(await Promise.all([A, B].map((q) => q.p.textContent('#einde h2'))), ['Verloren', 'Gewonnen!']);
assert.equal(await A.p.textContent('#e_cijfers'), await B.p.textContent('#e_cijfers'));
await Promise.all([A.foto('bal_einde_a'), B.foto('bal_einde_b')]);
await B.p.click('#e_weer');
await tot(() => !document.querySelector('#uitnodiging').hidden, 'de tweede uitnodiging', [A]);
await A.stap();
await A.foto('bal_weer');
await A.p.click('#un_ja');
await aftrap();
assert.deepEqual(await A.p.evaluate(() => [__md.wedstrijd()[0].mijn, !!__md.wedstrijd()[0].volg]), [1, true]);

// ---- wie uitnodigde stopt: dan is het voor allebei klaar ----
await B.p.evaluate(() => document.querySelector('#st_stop').click());
await tot(() => !__md.wedstrijd()[0], 'het stoppen');
assert.match(await A.p.textContent('#melding'), /Blauw is gestopt/);

// ---- allebei tegelijk uitnodigen: dan is er maar een de baas ----
for (const q of [A, B]) await q.p.keyboard.press('v');
for (const q of [A, B]) await q.p.waitForSelector('#v_net:not([hidden])');
await Promise.all([A, B].map((q) => q.p.evaluate(() => document.querySelector('#v_net').click())));
// B tekent pas weer als de start al vaststaat: ook dan moet hij zien dat A de baas is
for (const eind = Date.now() + 60000; await B.p.evaluate(() => __md.SM.race.begint === null);) {
  assert.ok(Date.now() < eind, 'samen beginnen duurt te lang');
  await A.stap();
}
await aftrap();
assert.deepEqual(await Promise.all([A, B].map((q) => q.p.evaluate(() => !!__md.wedstrijd()[0].volg))), [false, true]);
assert.equal(fouten(), 0, 'Er waren fouten in de pagina');
await klaar();
console.log('goed');
process.exit();
