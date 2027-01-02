// Samen hakselen: eerst drie spelers op een slechte lijn zonder beeld, dan twee bezoekers via een echte verbinding. De een rijdt de
// hakselaar, de ander de kipper ernaast, en daarna wisselen ze om.
//   node test/samenhaksel.mjs          beelden komen in werk/samen_haksel_*.png
//   REKEN=1 node test/samenhaksel.mjs  alleen het rekenwerk
import assert from 'node:assert/strict';
import { MAIS, uitPerceel } from '../src/maisplek.js';
import { Maisveld } from '../src/maisveld.js';
import { SOORTEN, maakStand } from '../src/samen.js';
import { Samenhaksel, keurHaksel } from '../src/samenhaksel.js';

// ---- rekenen: van elk bericht raakt een derde kwijt, en ze halen elkaar in ----
{
  let zaad = 7,
    nu = 0,
    post = [],
    tekens = 0;
  const kans = () => (zaad = (zaad * 16807) % 2147483647) / 2147483647,
    speler = (ik) => {
      const veld = new Maisveld(),
        X = new Samenhaksel(ik, veld, nu);
      X.klaar = true;
      return { ik, veld, X, vol: 0, q: 0 };
    },
    stap = (tellen, doe) => {
      for (const eind = nu + tellen * 1000; nu < eind; nu += 50) {
        for (const p of post.filter((p) => p.op <= nu)) {
          const d = keurHaksel(JSON.parse(p.b));
          assert.ok(d, 'een eigen bericht wordt afgekeurd: ' + p.b.slice(0, 200));
          p.naar.X.hoor(p.van, d, nu);
        }
        post = post.filter((p) => p.op > nu);
        for (const s of S) s.baas = s.X.baas(nu);
        doe?.();
        for (const s of S) {
          s.vol += s.X.neem();
          const h = maakStand('hakselaar', nu, { x: s.q, z: 0, kijk: 0, extra: [0, 1, 1, 0.5, 0.3] }),
            d = s.X.bericht(nu, s.baas === s.ik ? { stand: { h, f: 1, b: 2 } } : {});
          if (!d) continue;
          const b = JSON.stringify(d);
          tekens += b.length;
          for (const n of S)
            if (n !== s && kans() > 0.33) post.push({ op: nu + 30 + kans() * 150, van: s.ik, naar: n, b });
        }
      }
    },
    /** deze speler snijdt een baan van 4,5 meter breed, verder vanaf waar hij was */
    snij = (s, baan) => {
      const lijn = (q) => [0, 4.5].map((p) => uitPerceel(MAIS.p + baan * 4.5 + p, MAIS.q + q)),
        eraf = s.veld.snij(lijn(s.q), lijn(s.q + 0.1));
      s.q += 0.1;
      return eraf;
    };
  const eerst = new Maisveld();
  let S = [];
  S = [speler(0), speler(1), speler(2)];
  // de maker had al wat gehakseld; wie erbij komt ziet dat ook
  S[0].veld.snij(uitPerceelLijn(0), uitPerceelLijn(5));
  S[1].veld.snij(uitPerceelLijn(30), uitPerceelLijn(34));
  S[1].X = new Samenhaksel(1, S[1].veld, nu);
  S[1].X.klaar = true;
  stap(5);
  const gelijk = () => S.every((s) => s.veld.vak.every((v, i) => v === S[0].veld.vak[i]));
  assert.ok(gelijk() && S[0].veld.over < eerst.over, 'wie erbij komt ziet een andere akker');
  assert.deepEqual(
    S.map((s) => s.baas),
    [0, 0, 0],
    'het personeelslid rijdt bij een van de drie',
  );
  // speler 1 stapt op de hakselaar en vult de kipper van speler 2
  S[1].X.rijdt = true;
  let gaf = 0;
  tekens = 0;
  stap(30, () => {
    const deel = snij(S[1], 1) / 270;
    gaf += deel;
    S[1].X.geef(2, deel);
  });
  assert.ok(tekens / 30 / 3 < 6000, `te veel over de lijn: ${tekens / 90}`);
  assert.deepEqual(
    S.map((s) => s.baas),
    [1, 1, 1],
  );
  stap(4);
  assert.ok(gelijk(), 'de akker is niet bij iedereen gelijk');
  assert.ok(gaf > 0.5 && Math.abs(S[2].vol - gaf) < 0.002, `er ging ${gaf} in de kipper en er kwam ${S[2].vol} aan`);
  assert.equal(S[0].vol, 0);
  // met de grasbek komt er gras in
  S[2].X.hoor(9, keurHaksel({ t: 1, f: 32, g: [0, 0, 0, 0, 0, 0] }), nu);
  S[2].X.hoor(9, keurHaksel({ t: 2, f: 32, g: [0, 0, 50, 0, 0, 0] }), nu);
  assert.deepEqual([S[2].X.neem(), S[2].X.soort], [0.05, 'gras']);
  S[2].X.weg(9);
  // twee tegelijk op de hakselaar: iedereen kiest dezelfde
  S[2].X.rijdt = true;
  stap(3);
  assert.deepEqual(
    S.map((s) => s.baas),
    [1, 1, 1],
  );
  // de bestuurder verdwijnt zonder iets te zeggen: de volgende neemt het over
  S[2].X.rijdt = false;
  const weg = S.splice(1, 1)[0];
  stap(6);
  assert.deepEqual(
    S.map((s) => s.baas),
    [0, 0],
  );
  // nieuwe maïs geldt voor iedereen, ook voor wie nog een oud bericht krijgt
  S[0].veld.nieuw();
  stap(4);
  assert.ok(gelijk() && S[1].veld.over === eerst.over, 'de nieuwe maïs staat niet bij iedereen');
  S[1].X.hoor(1, keurHaksel({ t: Math.round(nu), k: 1, v: weg.veld.tekst() }), nu);
  assert.equal(S[1].veld.over, eerst.over, 'een oude akker haalt nieuwe maïs weg');
  // rare berichten doen niets
  const goed = { t: 1, k: 1, h: maakStand('hakselaar', 1, { x: 1, z: 2, kijk: 0 }), f: 3, b: 0, v: [0, 'AA'] };
  assert.ok(keurHaksel(goed) && SOORTEN.includes('hakselaar'));
  for (const fout of [
    null,
    3,
    {},
    { ...goed, t: -1 },
    { ...goed, k: 2 },
    { ...goed, f: 200 },
    { ...goed, b: 9 },
    { ...goed, h: [1, 2] },
    { ...goed, h: maakStand('trekker', 1, { x: 1, z: 2, kijk: 0 }) },
    { ...goed, j: maakStand('auto', 1, { x: 1, z: 2, kijk: 0 }) },
    { ...goed, v: [0, 'A'.repeat(5000)] },
    { ...goed, v: 'x' },
    { ...goed, g: [1, 2] },
  ])
    assert.equal(keurHaksel(fout), null, JSON.stringify(fout)?.slice(0, 80));
  const over = S[0].veld.over;
  for (const tekst of ['%%%', 'AAAA']) S[0].veld.voeg(5, tekst);
  assert.equal(S[0].veld.over, over, 'een kapotte akker verandert iets');
  console.log('rekenen goed');
}
function uitPerceelLijn(q) {
  return [0, 4.5].map((p) => uitPerceel(MAIS.p + p, MAIS.q + q));
}
if (process.env.REKEN) process.exit(0);

// ---- twee bezoekers ----
const { bezoeker, fouten, klaar } = await import('./bezoekers.mjs');
const A = await bezoeker('A'),
  B = await bezoeker('B'),
  beide = (f, a) => Promise.all([A, B].map((q) => q.p.evaluate(f, a))),
  samen = async (ms) => {
    for (const eind = Date.now() + ms; Date.now() < eind;) await Promise.all([A.stap(), B.stap()]);
  },
  tot = async (q, f, wat, a) => {
    for (const eind = Date.now() + 70000; Date.now() < eind;) {
      if (await q.p.evaluate(f, a)) return;
      await Promise.all([A.stap(), B.stap()]);
    }
    assert.fail('Duurt te lang: ' + wat);
  };
await Promise.all([A.open(), B.open()]);
await Promise.all([A, B].map((q) => q.wacht(() => __md.BK.klaar && __md.M.weiland)));
const maat = (k) => beide((k) => __md.M.maat(innerWidth * k, innerHeight * k, 1), k);
await maat(0.25);
await beide(() => document.querySelector('#b_start, #begin button')?.click());
await beide(() => __md.R.v || document.querySelector('#b_trekker').click());
for (const q of [A, B]) await tot(q, () => __md.BK.allemaal && __md.BK.GK.klaar && !!__md.BK.trekker, 'laden');
/** de VGM-kipper erachter, zoveel meter naast en voor de hakselaar */
const koppel = (q, v, l) =>
  q.p.evaluate(
    ([v, l]) => {
      const { BK, R } = __md,
        { GK } = BK,
        t = BK.trekker;
      GK.koppel(t);
      const [x, z] = GK.H.uit(v, l);
      t.neerzetten(x, z, GK.H.kijk);
      R.R.begin(t);
      BK.toon();
      return !!GK.W.trekker;
    },
    [v, l],
  );
assert.ok(await koppel(A, 5.6, 4.7), 'de kipper van A koppelt niet');
assert.ok(await koppel(B, -18, 4.7), 'de kipper van B koppelt niet');
const code = await A.p.evaluate(() => __md.SM.maak());
await B.p.evaluate((c) => __md.SM.kom(c), code);
await tot(B, () => __md.BK.hooi?.X?.X?.baas(performance.now()) === 0, 'B weet wie de hakselaar rijdt');
const haksel = () =>
  beide(() => {
    const { GK } = __md.BK;
    return { x: GK.H.x, z: GK.H.z, over: GK.mais.veld.over, vol: GK.W.vol, zelf: GK.zelf, soort: __md.R.v?.soort };
  });

// B gaat er als kipper naast rijden, en A stapt over op de hakselaar
await A.p.evaluate(() => __md.BK.GK.wissel());
await tot(A, () => __md.BK.GK.zelf, 'A stapt over');
await tot(B, () => __md.BK.GK.samenwerk.bezet, 'B weet dat A de hakselaar rijdt');
await B.p.evaluate(() => __md.BK.GK.wissel());
assert.equal((await haksel())[1].zelf, false, 'B kan niet ook op de hakselaar');
/** rijd naast de hakselaar mee, zoals een speler met een vaste hand */
const mee = (q, aan) =>
  q.p.evaluate((aan) => {
    const { GK } = __md.BK,
      t = GK.W.trekker;
    t.tik = aan
      ? function (dt) {
          const [x, z] = GK.H.uit(5.6, 4.7);
          Object.assign(this, { x, z, kijk: GK.H.kijk, v: GK.H.v });
          Object.getPrototypeOf(this).tik.call(this, dt);
        }
      : Object.getPrototypeOf(t).tik;
  }, aan);
await tot(A, () => __md.BK.GK.hulpje.wijk, 'het personeelslid van A gaat opzij');
await mee(B, true);
const voor = await haksel();
await A.p.keyboard.down('KeyW');
await tot(B, () => __md.BK.GK.W.vol > 0.08, 'de maïs van A komt in de kipper van B');
await tot(B, () => !!__md.BK.hooi.X.slepers.get(0)?.v, 'B ziet de trekker van A wegrijden');
await maat(1);
await samen(1500);
await B.foto('haksel_b');
await A.foto('haksel_a');
await maat(0.25);
await A.p.keyboard.up('KeyW');
await samen(3500);
let [a, b] = await haksel();
assert.equal(a.soort, 'hakselaar');
assert.ok(Math.hypot(a.x - b.x, a.z - b.z) < 0.15, `de hakselaar staat bij B ergens anders: ${JSON.stringify([a, b])}`);
assert.ok(a.over === b.over && a.over < voor[0].over, `de akker is niet gelijk: ${a.over} ${b.over}`);
assert.equal(a.vol, voor[0].vol, 'er kwam ook maïs in de kipper van A');
assert.match(await B.p.evaluate(() => document.querySelector('#bordjes').textContent), /Rood/);

// omwisselen: A terug op de trekker, B op de hakselaar
await mee(B, false);
await A.p.evaluate(() => __md.BK.GK.wissel());
await tot(B, () => !__md.BK.GK.samenwerk.bezet, 'de hakselaar is vrij');
await B.p.evaluate(() => __md.BK.GK.wissel());
await tot(A, () => __md.BK.GK.samenwerk.bezet === 'Blauw', 'A ziet dat B rijdt');
await mee(A, true);
const [was] = await haksel();
await B.p.keyboard.down('KeyW');
await tot(A, (vol) => __md.BK.GK.W.vol > vol + 0.05, 'de maïs van B komt in de kipper van A', was.vol);
await B.p.keyboard.up('KeyW');
await samen(3500);
[a, b] = await haksel();
assert.ok(a.over === b.over && a.over < was.over, 'na het wisselen is de akker niet gelijk');

// B is weg: bij A rijdt het personeelslid verder, met dezelfde akker
await B.p.evaluate(() => __md.SM.stop());
await tot(A, () => !__md.BK.hooi.X.slepers.size && !__md.BK.GK.mais.leider, 'A neemt het over');
await samen(500);
assert.equal((await haksel())[0].over, a.over);
assert.equal(fouten(), 0);
await klaar();
console.log('goed');
process.exit(0);
