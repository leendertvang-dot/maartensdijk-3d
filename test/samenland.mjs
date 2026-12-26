// Samen op het hooiland: eerst drie spelers op een slechte lijn zonder beeld, dan twee bezoekers via een echte verbinding.
//   node test/samenland.mjs          beelden komen in werk/samen_land_*.png
//   REKEN=1 node test/samenland.mjs  alleen het rekenwerk
import assert from 'node:assert/strict';
import { Land } from '../src/land.js';
import { Samenland, keurLand } from '../src/samenland.js';

// ---- rekenen: van elk bericht raakt een kwart kwijt, en ze halen elkaar in ----
{
  const DT = 1 / 30;
  let zaad = 5,
    nu = 0,
    post = [],
    kwijt = 0.25,
    tekens = 0,
    langst = 0;
  const kans = () => (zaad = (zaad * 16807) % 2147483647) / 2147483647,
    speler = (ik) => {
      const land = new Land();
      land.halverwege();
      return { ik, land, K: new Samenland(land) };
    };
  let S = [0, 1, 2].map(speler);
  const stuur = (van, d) => {
      const b = JSON.stringify(d);
      tekens += b.length;
      langst = Math.max(langst, b.length);
      for (const s of S)
        if (s !== van && kans() > kwijt) post.push({ op: nu + 30 + kans() * 120, van: van.ik, naar: s, b });
    },
    stap = (tellen, doe) => {
      let beurt = 0;
      for (const eind = nu + tellen * 1000; nu < eind; nu += DT * 1000) {
        for (const q of post.filter((q) => q.op <= nu)) {
          const d = keurLand(JSON.parse(q.b));
          assert.ok(d, 'Een eigen bericht wordt afgekeurd: ' + q.b.slice(0, 200));
          q.naar.K.hoor(q.van, d, nu);
        }
        post = post.filter((q) => q.op > nu);
        for (const s of S) s.K.nu = nu;
        doe?.();
        if (++beurt % 2) continue;
        for (const s of S) {
          const d = s.K.bericht(nu, 0);
          if (d) stuur(s, d);
        }
      }
    },
    anders = () =>
      S.slice(1).map((s) => {
        let n = 0;
        for (let k = 0; k < s.land.vak.length; k += 2)
          n += s.land.vak[k] !== S[0].land.vak[k] || s.land.vak[k + 1] !== S[0].land.vak[k + 1];
        return n;
      }),
    /** een werktuig dat over het land rijdt: speler, soort, breedte, plek dwars, waar langs, snelheid */
    rijder = (s, soort, breed, p, q, v) => {
      let was = null;
      return () => {
        q += v * DT;
        const nu = [s.land.uit(p - breed / 2, q), s.land.uit(p + breed / 2 + Math.sin(q * 0.2) * 0.2, q)];
        if (was) {
          if (soort === 'veeg') {
            const { som, over } = s.land.veeg(was, nu, -0.3, s.over);
            s.over = over;
            if (som) s.land.opWerk('veeg', was, nu, -0.3);
          } else if (s.land[soort](was, nu)) s.land.opWerk(soort, was, nu);
        }
        was = nu;
      };
    };

  // de maker heeft al gemaaid; wie erbij komt krijgt zijn land
  S[0].land.maai(S[0].land.lijn(35, 50, 0), S[0].land.lijn(35, 50, 60));
  S[0].K.begin(0, nu);
  S[1].K.begin(1, nu);
  S[2].K.begin(2, nu);
  assert.ok(Math.min(...anders()) > 3000);
  stap(9);
  assert.deepEqual(anders(), [0, 0], 'Wie erbij komt ziet ander gras');

  // alle drie tegelijk aan het werk, naast en door elkaar
  const werk = [
    rijder(S[0], 'maai', 2.9, 40, 62, 5.5),
    rijder(S[1], 'veeg', 6, 20, 5, 4),
    rijder(S[2], 'raap', 2, 12.5, 5, 2.5),
    rijder(S[1], 'maai', 2.9, 42.2, 70, 5),
  ];
  tekens = langst = 0;
  stap(3, () => werk.forEach((w) => w()));
  const tijdens = anders();
  stap(12, () => werk.forEach((w) => w()));
  console.log(
    `tijdens het werk ${tijdens} vakken anders, ${Math.round(tekens / 15 / 3)} tekens per tel, langste ${langst}`,
  );
  assert.ok(Math.max(...tijdens) < 400, 'De anderen lopen te ver achter');
  assert.ok(tekens / 15 / 3 < 12000, 'Te veel over de lijn');
  assert.ok(langst < 16000);
  stap(8);
  assert.deepEqual(anders(), [0, 0], 'Na het werk is het land niet gelijk');
  assert.ok(S[0].land.hulp, 'Niemand hielp mee');

  // groeien: alleen bij de maker, en de rest groeit mee
  assert.ok(!S[0].land.gast && S[1].land.gast && S[2].land.gast);
  const voor = S[1].land.tel().hoog;
  stap(20, () => S[0].land.groei(0.02));
  stap(6);
  assert.deepEqual(anders(), [0, 0], 'Het gras groeit niet bij iedereen gelijk');
  assert.ok(S[1].land.tel().hoog > voor);

  // een hele slechte lijn: het komt alsnog goed
  kwijt = 0.6;
  const w2 = [rijder(S[1], 'maai', 2.9, 30, 5, 6), rijder(S[2], 'maai', 2.9, 25, 5, 6)];
  stap(8, () => w2.forEach((w) => w()));
  stap(20);
  assert.deepEqual(anders(), [0, 0], 'Een slechte lijn krijgt het niet meer goed');

  // eruit: je eigen land blijft liggen en het gras groeit weer bij jou
  S[1].K.eind();
  assert.ok(!S[1].land.gast && !S[1].land.opWerk);

  // rare berichten doen niets
  const r = [1, 0, 0, 0, 100, 0, 0, 50, 100, 50, 0],
    goed = { t: 5, s: [r] };
  assert.ok(keurLand(goed));
  for (const fout of [
    null,
    1,
    [],
    {},
    { ...goed, t: 'x' },
    { ...goed, w: [9, []] },
    { ...goed, w: [0, [1, 2]] },
    { ...goed, s: [[1, 2]] },
    { ...goed, s: [r.with(1, 4)] },
    { ...goed, s: [r.with(3, 0.5)] },
    { ...goed, s: [r.with(1, 3).with(2, 900)] },
    { ...goed, s: Array(80).fill(r) },
    { ...goed, h: ['a'] },
    { ...goed, b: [[1, 5]] },
    { ...goed, b: [[1, 'x'.repeat(5000)]] },
    { ...goed, v: [-1] },
  ])
    assert.equal(keurLand(fout), null, JSON.stringify(fout)?.slice(0, 80));
  const was = S[2].land.vak.slice();
  // kapotte stukjes land, een streek dwars over alles, en groei van iemand die daar niet over gaat
  S[2].K.hoor(
    0,
    keurLand({
      t: Math.round(nu) + 9,
      b: [
        [3, '%%%'],
        [4, btoa('abc')],
        [900, 'AAAA'],
      ],
    }),
    nu + 9000,
  );
  S[2].K.hoor(
    1,
    keurLand({
      t: Math.round(nu) + 9,
      s: [
        [1e6, 0, 0, 0, 90000, 0, 0, 90000, 90000, 90000, 0],
        [1e6 + 1, 3, 200, 0, 0, 0, 0, 0, 0, 0, 0],
      ],
    }),
    nu + 9000,
  );
  assert.deepEqual(S[2].land.vak, was, 'Een raar bericht verandert het land');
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
const tot = async (q, f, wat, a) => {
  for (const eind = Date.now() + 70000; Date.now() < eind;) {
    if (await q.p.evaluate(f, a)) return;
    await Promise.all([A.stap(), B.stap()]);
  }
  assert.fail('Duurt te lang: ' + wat);
};
await Promise.all([A.open(), B.open()]);
await Promise.all([A, B].map((q) => q.wacht(() => __md.BK.klaar && __md.M.weiland)));
// klein tekenen gaat veel sneller; alleen de foto's zijn groot
const maat = (q, k) => q.p.evaluate((k) => __md.M.maat(innerWidth * k, innerHeight * k, 1), k);
for (const q of [A, B]) await maat(q, 0.25);
for (const q of [A, B]) await q.p.evaluate(() => document.querySelector('#b_start, #begin button')?.click());
await tot(A, () => __md.BK.allemaal, 'de werktuigen laden bij A');
await tot(B, () => __md.BK.allemaal, 'de werktuigen laden bij B');
const code = await A.p.evaluate(() => __md.SM.maak());
await A.p.evaluate(() => {
  const { R, S } = __md;
  S.zet(20, -240, 0);
  R.stapIn?.(R.vloot.trekker);
});
await A.p.evaluate(() => __md.R.v || document.querySelector('#b_trekker').click());
await tot(A, () => !!__md.BK.trekker, 'instappen');
await B.p.evaluate((c) => __md.SM.kom(c), code);
/** A met een werktuig op het land, kijkend langs de sloot */
const koppel = (naam, p, q) =>
  A.p.evaluate(
    ([naam, p, q]) => {
      const { BK, M } = __md,
        v = BK.trekker,
        L = M.weiland,
        k = BK.klussen.find((k) => k.W.soort === naam),
        oud = BK.werktuig;
      if (oud) {
        oud.W.koppel(null);
        v.zetKar(null);
      }
      v.neerzetten(...L.uit(p, q), Math.atan2(-L.langs[0], -L.langs[1]));
      return k.koppel(v);
    },
    [naam, p, q],
  );
const kijk = (p, q, dp, dq) =>
  B.p.evaluate(
    ([p, q, dp, dq]) => {
      const L = __md.M.weiland,
        [x, z] = L.uit(p + dp, q + dq),
        [ax, az] = L.uit(p, q);
      __md.S.zet(x, z, Math.atan2(-(ax - x), -(az - z)));
    },
    [p, q, dp, dq],
  );
const gas = (aan) => A.p.keyboard[aan ? 'down' : 'up']('KeyW');
const anders = async () => {
  const [a, b] = await Promise.all([A, B].map((q) => q.p.evaluate(() => Array.from(__md.M.weiland.vak))));
  let n = 0;
  for (let k = 0; k < a.length; k += 2) n += a[k] !== b[k] || a[k + 1] !== b[k + 1];
  return n;
};
for (const [naam, p, q0] of [
  ['maaier', 42, 30],
  ['hark', 25, 30],
  ['pers', 2.5, 30],
  ['kipper', 20, 30],
]) {
  assert.ok(await koppel(naam, p, q0), naam + ' koppelt niet');
  await kijk(p, q0 + 3, 9, 5);
  await tot(B, (naam) => __md.BK.hooi?.W.werktuig(0)?.soort === naam, naam + ' in beeld bij B', naam);
  await samen(800);
  const [a, b] = await Promise.all([
    A.p.evaluate(() => {
      const { W } = __md.BK.werktuig;
      return [W.x, W.z, W.kijk];
    }),
    B.p.evaluate(() => {
      const W = __md.BK.hooi.W.werktuig(0);
      return [W.x, W.z, W.kijk, W.trekker];
    }),
  ]);
  assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.06, `${naam} staat bij B ergens anders`);
  assert.equal(b[3], null);
  const voor = await B.p.evaluate(() => __md.M.weiland.vak.reduce((s, n, i) => s + (i % 2 ? 0 : n), 0));
  await A.p.evaluate(() => __md.BK.werktuig.werk());
  if (naam === 'kipper') {
    await tot(B, () => __md.BK.hooi.W.werktuig(0).kiep > 0.6 && __md.BK.hooi.W.werktuig(0).gelost > 0.2, 'kiepen');
  } else {
    await tot(B, () => __md.BK.hooi.W.werktuig(0).laag > 0.97, naam + ' zakt bij B');
    const van = await A.p.evaluate(() => [__md.BK.werktuig.W.x, __md.BK.werktuig.W.z]);
    await gas(true);
    await tot(A, ([x, z]) => Math.hypot(__md.BK.werktuig.W.x - x, __md.BK.werktuig.W.z - z) > 9, naam + ' rijdt', van);
    await gas(false);
    // stil, anders rolt hij de foto uit
    await A.p.evaluate(() => __md.BK.trekker.snelheid !== undefined && (__md.BK.trekker.v = 0));
    await samen(300);
    if (naam === 'maaier') {
      const na = await B.p.evaluate(() => __md.M.weiland.vak.reduce((s, n, i) => s + (i % 2 ? 0 : n), 0));
      const bijA = await A.p.evaluate(() => __md.M.weiland.vak.reduce((s, n, i) => s + (i % 2 ? 0 : n), 0));
      assert.ok(na < voor - 5000, `B ziet het gras niet vallen: ${voor} ${na}, bij A ${bijA}`);
    }
    assert.ok((await anders()) < 300, `${naam}: het land loopt te ver uiteen`);
  }
  const [x, z] = await B.p.evaluate(() => {
    const W = __md.BK.hooi.W.werktuig(0);
    return __md.M.weiland.naar(W.x, W.z);
  });
  await kijk(x, z, 7, 5);
  await maat(B, 1);
  await samen(1200);
  await B.foto('land_' + naam);
  await maat(B, 0.25);
  await A.p.evaluate(() => (__md.BK.werktuig.W.wil = false));
}
await samen(6500);
assert.equal(await anders(), 0, 'Na het werk is het land niet gelijk');
await A.p.evaluate(() => __md.SM.stop());
await tot(B, () => !__md.SM.aan, 'de kamer stopt');
await samen(400);
assert.deepEqual(await B.p.evaluate(() => [!!__md.BK.hooi.W.werktuig(0), __md.M.weiland.gast]), [false, false]);
assert.equal(fouten(), 0);
await klaar();
console.log('goed');
process.exit(0);
