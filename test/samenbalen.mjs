// Samen balen halen: eerst drie spelers op een slechte lijn zonder beeld, dan twee bezoekers via een echte verbinding.
//   node test/samenbalen.mjs          beelden komen in werk/samen_balen_*.png
//   REKEN=1 node test/samenbalen.mjs  alleen het rekenwerk
import assert from 'node:assert/strict';
import { dorp } from './dorp.mjs';
import { Balen } from '../src/balen.js';
import { Balenwagen } from '../src/balenwagen.js';
import { Samenbalen, keurBalen, maakBaal } from '../src/samenbalen.js';
import { wagenStand } from '../src/gastwagen.js';
import { laadModel } from '../src/voertuig.js';

// ---- rekenen: drie spelers, en van elk bericht raakt een kwart kwijt ----
{
  const M = dorp(),
    model = await laadModel(M.L, 'balen'),
    wiel = await laadModel(M.L, 'trekker'),
    DT = 1 / 30;
  let zaad = 5,
    nu = 0,
    post = [];
  const kans = () => (zaad = (zaad * 16807) % 2147483647) / 2147483647,
    speler = (ik) => {
      const s = { ik, gezegd: [], wagens: new Map() };
      s.B = new Balen(M, { zeg: (...a) => s.gezegd.push(a) }).begin(model, wiel, { schaduw() {}, bij() {} });
      s.K = new Samenbalen(s.B, (id) => s.wagens.get(id), {
        gepakt: () => s.gezegd.push(['gepakt']),
        erbij: (...a) => s.gezegd.push(['erbij', ...a]),
      });
      return s;
    };
  let S = [0, 1, 2].map(speler);
  const stuur = (van, d, traag = 0) => {
      // over de lijn zijn het gewone tekens
      const b = JSON.stringify(d);
      for (const s of S)
        if (s !== van && kans() > 0.25) post.push({ op: nu + 30 + kans() * 90 + traag, van: van.ik, naar: s, b });
    },
    stap = (tellen) => {
      for (const eind = nu + tellen * 1000; nu < eind; nu += DT * 1000) {
        for (const q of post.filter((q) => q.op <= nu)) {
          const d = keurBalen(JSON.parse(q.b));
          assert.ok(d, 'Een eigen bericht wordt afgekeurd: ' + q.b.slice(0, 200));
          if (d.w) {
            let w = q.naar.wagens.get(q.van);
            if (!w) q.naar.wagens.set(q.van, (w = new Balenwagen(M, model, wiel)));
            w.verzet({ x: d.w[2], z: d.w[4], kijk: d.w[5] });
            w.kiep = d.w[8];
            w.plaats();
          }
          q.naar.K.hoor(q.van, d);
        }
        post = post.filter((q) => q.op > nu);
        for (const s of S) {
          s.B.tik(DT);
          s.K.tik(DT, nu);
          const d = s.K.bericht(nu, wagenStand(s.B.wagen, nu));
          if (d) stuur(s, d);
        }
      }
    },
    /** ziet iedereen hetzelfde? */
    gelijk = (wat) => {
      for (const s of S.slice(1))
        for (const b of S[0].B.L) {
          const o = s.B.L.find((q) => q.i === b.i),
            d = o ? Math.hypot(o.p.x - b.p.x, o.p.y - b.p.y, o.p.z - b.p.z) : 99;
          assert.ok(
            d < 0.03,
            `${wat}: baal ${b.i} ligt bij speler ${s.ik} ${d.toFixed(2)} m verder (${b.waar}, ${o?.waar})`,
          );
          assert.equal(o.n, b.n);
          assert.equal(o.van, b.van);
        }
    },
    bij = (s, b) => {
      // wagen naast een baal, met een trekker die stilstaat
      const w = s.B.wagen;
      s.B.wagen.verzet({ x: b.p.x + 2.6, z: b.p.z + 3.4, kijk: 0 });
      w.trekker ||= { v: 0, motor: true, in: {}, h: 0, U: { uLamp: { value: { set() {} } }, uKubus: { value: 0 } } };
      w.toon(true);
    },
    baal = (s, i) => s.B.L.find((b) => b.i === i);

  // speler 0 had alleen al een baal verplaatst; wie erbij komt ziet hem daar
  const los = baal(S[0], 0);
  los.p.x += 9;
  los.zet('rolt');
  S[0].K.begin(0, nu);
  S[1].K.begin(1, nu);
  stap(6);
  assert.equal(los.waar, 'ligt');
  assert.ok(Math.abs(baal(S[1], 0).p.x - los.p.x) < 0.02, 'Speler 1 ziet de verplaatste baal niet');
  // speler 2 komt later en had zelf ook al gespeeld: die begint met de balen van de kamer
  baal(S[2], 3).zet('rolt');
  baal(S[2], 3).p.x += 30;
  S[2].K.begin(2, nu);
  stap(5);
  gelijk('na binnenkomen');

  // allebei tegelijk dezelfde baal pakken: hooguit een heeft hem, en iedereen is het daarover eens
  bij(S[1], baal(S[1], 1));
  bij(S[2], baal(S[2], 1));
  for (const s of [S[1], S[2]]) {
    const { B } = s;
    B.pakbaar = () => B.L.filter((b) => b.i === 1 && b.waar === 'ligt');
    B.laden();
  }
  stap(14);
  gelijk('samen gepakt');
  const wie = S.filter((s) => s.B.vakken.some((b) => b?.i === 1));
  assert.ok(
    [S[1], S[2]].some((s) => s.gezegd.some((z) => z[0] === 'gepakt')),
    'Ze grepen niet tegelijk',
  );
  assert.equal(wie.length, 1, 'Een baal ligt op ' + wie.length + ' wagens');
  assert.equal(baal(S[0], 1).waar, 'ver');
  assert.equal(wie[0].B.aantal, 1);

  // twee persen leggen tegelijk een baal neer: dat zijn er twee, en geen een
  S[1].B.uitPers(-60, 90, 0, 0.9);
  S[2].B.uitPers(-52, 90, 0, 0.9);
  const veel = S[0].B.L.length;
  stap(9);
  assert.equal(S[0].B.L.length, veel + 2);
  gelijk('uit de pers');

  // wie een baal op zijn wagen heeft gaat weg: de baal ligt dan gewoon op het land
  const [weg] = wie;
  S = S.filter((s) => s !== weg);
  post = post.filter((q) => q.van !== weg.ik);
  for (const s of S) {
    s.K.weg(weg.ik);
    s.wagens.delete(weg.ik);
  }
  stap(5);
  gelijk('na weggaan');
  assert.equal(baal(S[0], 1).waar, 'ligt');
  assert.ok(Math.abs(baal(S[0], 1).p.y - baal(S[0], 1).grond - 0.625) < 0.01);

  // rare berichten doen niets
  const goed = { t: 5, w: 0, g: -1, b: [maakBaal(los)] };
  assert.ok(keurBalen(goed));
  for (const fout of [
    null,
    1,
    [],
    {},
    { ...goed, t: 'x' },
    { ...goed, w: [1, 2] },
    { ...goed, g: 1.5 },
    { ...goed, b: [[1, 2]] },
    { ...goed, b: [goed.b[0].with(3, 9)] },
    { ...goed, b: [goed.b[0].with(3, 3).with(4, 8)] },
    { ...goed, b: [goed.b[0].with(2, 7)] },
    { ...goed, b: [goed.b[0].with(5, NaN)] },
    { ...goed, b: Array(200).fill(goed.b[0]) },
  ])
    assert.equal(keurBalen(fout), null, JSON.stringify(fout));
  const n = S[0].B.L.length;
  S[0].K.hoor(1, { ...goed, t: nu + 1, b: [goed.b[0].with(0, 900)] });
  assert.equal(S[0].B.L.length, n, 'Een baal met een raar nummer komt erbij');
  console.log('rekenen goed');
}
if (process.env.REKEN) process.exit(0);

// ---- twee bezoekers ----
const { bezoeker, fouten, klaar } = await import('./bezoekers.mjs');
const A = await bezoeker('A'),
  B = await bezoeker('B'),
  samen = async (ms) => {
    for (const eind = Date.now() + ms; Date.now() < eind;) await Promise.all([A.stap(), B.stap()]);
  };
/** wachten terwijl allebei de pagina's doorlopen */
const tot = async (q, f, wat, a, wacht = 70000) => {
  for (const eind = Date.now() + wacht; Date.now() < eind;) {
    if (await q.p.evaluate(f, a)) return;
    await Promise.all([A.stap(), B.stap()]);
  }
  assert.fail('Duurt te lang: ' + wat);
};
await Promise.all([A.open(), B.open()]);
await Promise.all([A, B].map((q) => q.wacht(() => __md.BK.klaar)));
const code = await A.p.evaluate(() => __md.SM.maak());
// allebei het veld in, A met de trekker
for (const q of [A, B]) await q.p.evaluate(() => document.querySelector('#b_start, #begin button')?.click());
await A.p.evaluate(() => {
  const { R, BK } = __md,
    b = BK.B.L[0];
  R.vloot.trekker.neerzetten(b.p.x + 2.6, b.p.z - 1.6, 0);
  __md.S.zet(b.p.x + 5, b.p.z + 2, 0);
  R.stapIn?.(R.vloot.trekker);
});
await A.p.evaluate(() => __md.R.v || document.querySelector('#b_trekker').click());
await tot(A, () => !!__md.BK.trekker, 'instappen');
await A.p.evaluate(() => {
  const { BK } = __md,
    b = BK.B.L[0],
    v = BK.trekker;
  v.neerzetten(b.p.x + 2.6, b.p.z - 1.6, 0);
  BK.balenwagen();
});
assert.ok(await A.p.evaluate(() => __md.BK.metWagen), 'De wagen hangt niet');
await B.p.evaluate((c) => __md.SM.kom(c), code);
await B.p.evaluate(() => {
  const b = __md.BK.B.L[0];
  __md.S.zet(b.p.x + 14, b.p.z + 9, 0.95);
});
await tot(B, () => !!__md.BK.ploeg?.W.wagen(0), 'de wagen van A in beeld');
await samen(2500);
const plek = (q, zelf) =>
  q.p.evaluate((zelf) => {
    const { BK, SM } = __md,
      w = zelf ? BK.B.wagen : BK.ploeg.W.wagen(0),
      g = SM.gasten.G.get(0);
    return { x: w.x, z: w.z, kijk: w.kijk, oog: w.kar.oog(), t: zelf ? null : [g.x, g.z] };
  }, zelf);
{
  const [a, b] = [await plek(A, true), await plek(B, false)];
  assert.ok(Math.hypot(a.x - b.x, a.z - b.z) < 0.05, 'De wagen staat bij B ergens anders');
  // de dissel zit aan de trekker vast
  assert.ok(Math.hypot(b.oog[0] - b.t[0], b.oog[1] - b.t[1]) < 3);
}
await B.foto('balen_wagen');
// een baal laden: B ziet de kraan draaien en de baal op de wagen komen
await A.p.evaluate(() => __md.BK.laden());
await tot(B, () => Math.abs(__md.BK.ploeg.W.wagen(0).kraan.p.om - Math.PI / 2) > 0.4, 'de kraan beweegt');
await tot(B, () => __md.BK.B.L.some((b) => b.waar === 'ver'), 'de baal in de klauw');
// Deze proef laadt één baal. Stop na deze baal; anders kan de kraan meteen de volgende pakken
// en is de korte pauze ertussen op een traag getekend beeld niet te zien.
await A.p.evaluate(() => __md.BK.laden());
assert.equal(await A.p.evaluate(() => __md.BK.B.laadt), false, 'De kraan stopt na deze baal');
await B.foto('balen_kraan');
// De animatie moet ook met weinig beelden per seconde helemaal af kunnen lopen.
await tot(A, () => __md.BK.B.aantal > 0 && !__md.BK.B.bezig, 'laden', undefined, 180000);
await samen(1500);
const op = await B.p.evaluate(() => {
  const w = __md.BK.ploeg.W.wagen(0);
  return __md.BK.B.L.filter((b) => b.waar === 'ver').map((b) => [b.van, Math.hypot(b.p.x - w.x, b.p.z - w.z), b.p.y]);
});
assert.ok(op.length >= 1 && op.every(([van, d, y]) => van === 0 && d < 3.5 && y > 1.2), JSON.stringify(op));
await B.foto('balen_geladen');
// A gaat weg: de wagen verdwijnt, de balen liggen op de grond en B kan ze pakken
await A.p.evaluate(() => __md.SM.stop());
await tot(B, () => !__md.SM.aan, 'de kamer stopt');
await samen(400);
assert.deepEqual(
  await B.p.evaluate(() => [
    __md.BK.B.L.filter((b) => b.waar !== 'ligt').length,
    !!__md.BK.ploeg.W.wagen(0),
    __md.BK.B.L.every((b) => b.van === 0),
  ]),
  [0, false, true],
);
assert.equal(fouten(), 0);
await klaar();
console.log('goed');
process.exit(0);
