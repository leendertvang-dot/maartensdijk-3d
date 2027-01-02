// Zelf hakselen, zonder browser: jij rijdt de hakselaar baan na baan over de akker en een personeelslid rijdt de kipper. Hij moet
// naast je blijven, volle vrachten naar de kuilplaat brengen en terugkomen. Stap je uit, dan zoekt de hakselaar zijn baan weer op.
import assert from 'node:assert/strict';
import { dorp } from './dorp.mjs';
import { Bijrijder } from '../src/bijrijder.js';
import { wegen } from '../src/dubins.js';
import { plek } from '../src/erf.js';
import { Hakselaar } from '../src/hakselaar.js';
import { Land } from '../src/land.js';
import { dikte, Kuilplaat, wand } from '../src/kuilplaat.js';
import { Maiskipper } from '../src/maiskipper.js';
import { LAADPLEK } from '../src/maisplek.js';
import { Maiswerk } from '../src/maiswerk.js';
import { Oogster } from '../src/oogster.js';
import { Rit } from '../src/rit.js';
import { laadModel } from '../src/voertuig.js';

const DT = 1 / 30,
  hoek = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// elke weg komt uit waar hij heen moet
for (let i = 0; i < 400; i++) {
  const w = (n) => ({ x: (n * 7.3) % 40, z: (n * 3.7) % 31, kijk: n % 6.28 }),
    [a, b] = [w(i * 1.7), w(i * 2.9 + 5)];
  for (const { punten } of wegen(a, b, 5)) {
    const e = punten.at(-1);
    assert.ok(Math.hypot(e.x - b.x, e.z - b.z) + Math.abs(hoek(e.kijk - b.kijk)) < 0.3, 'de weg komt verkeerd uit');
  }
}

for (const vorm of ['klein', 'groot']) {
  const M = dorp(),
    S = { x: 0, z: 0, kijk: 0, t: {}, joy: [0, 0], zet: (x, z, kijk) => Object.assign(S, { x, z, kijk }) },
    R = Object.assign(new Rit({ M, S, kaart: null, naam: () => '' }), { vorm }),
    t = await R.haal('trekker'),
    [k, tr, h] = await Promise.all(['gelekipper', 'trekker', 'hakselaar'].map((n) => laadModel(M.L, n))),
    W = new Maiskipper(M, k, tr, new Land(), {}),
    H = new Hakselaar(M, h),
    A = new Maiswerk(H, W);
  M.leven = [W, H];
  const plaat = (M.kuilplaat = new Kuilplaat());
  plaat.wagens = () => [t, W];
  M.muurBij = wand;
  M.vloot = [t];
  W.verzet(plek(5));
  W.toon(true);
  W.plaats();
  t.motor = true;
  t.toon(true);
  t.neerzetten(LAADPLEK.x, LAADPLEK.z, LAADPLEK.kijk);
  W.koppel(t);
  assert.ok(t.hang(W));
  const O = R.erbij(new Oogster(M, H)),
    B = new Bijrijder(M, W, H, A);
  let sprongen = 0,
    tijd = 0,
    s = 0;
  const zet = t.neerzetten.bind(t);
  t.neerzetten = (...a) => {
    sprongen++;
    zet(...a);
  };
  O.motor = true;
  A.neemOver(O);
  /** een eenvoudige bestuurder: altijd gas, en sturen naar een punt verderop in de baan */
  const jij = () => {
    let d = A.weg.bij(s);
    while (s < A.weg.lang && Math.hypot(d.x - O.x, d.z - O.z) < 3.5) d = A.weg.bij((s += 0.2));
    const mis = hoek(Math.atan2(O.x - d.x, O.z - d.z) - O.kijk),
      ver = Math.hypot(d.x - O.x, d.z - O.z);
    O.in.stuur = Math.max(-1, Math.min(1, -Math.atan((6.1 * Math.sin(mis)) / ver) / O.wat.uitslag));
    O.wil = A.weg.bij(s - 3.5).baan >= 0;
    O.in.gas = 1;
  };
  const stap = (rijdt) => {
    if (rijdt) jij();
    else O.in.gas = O.in.stuur = 0;
    B.tik(DT);
    t.tik(DT);
    O.tik(DT);
    W.tik(DT);
    A.tik(DT);
    plaat.tik(DT);
    tijd += DT;
  };
  while (tijd < 20) stap(true);
  assert.ok(W.vol > 0.3, 'er komt niets in de kipper');
  // stilstaan: dan blijft de kipper ook staan, en er gaat geen maïs meer af
  for (let i = 0; i < 90; i++) stap(false);
  const over = A.veld.over;
  for (let i = 0; i < 60; i++) stap(false);
  assert.ok(Math.abs(t.v) < 0.1 && A.veld.over === over, 'de kipper wacht niet op je');
  // zonder kipper kom je de maïs niet in
  while (B.wat === 'mee') stap(true);
  assert.ok(W.volGeladen);
  for (let i = 0; i < 300; i++) stap(true);
  assert.ok(O.stop && O.v === 0, 'zonder kipper hoort hij voor de maïs te wachten');

  if (vorm === 'klein') {
    // de hele akker
    while (!A.klaar && tijd < 3600) stap(true);
    assert.ok(A.klaar, `de akker komt niet klaar: ${A.veld.deel}`);
    assert.ok(W.vrachten >= 4, 'te weinig vrachten gelost');
    assert.ok(sprongen <= 2 + W.vrachten * 0.4, `je collega kwam er ${sprongen} keer niet door`);
    console.log(vorm, 'hele akker zelf gehakseld in', Math.round(tijd), 's,', W.vrachten, 'vrachten');
    // de kuil groeide mee, en de berg van de vorige keer is aangereden
    assert.equal(Math.round(plaat.stand.mais.vrachten), W.vrachten);
    assert.ok(plaat.stand.mais.h > dikte(W.vrachten - 1.05) - 0.01, 'de kuil groeit niet');
    // rijd weg: het land blijft leeg, en jij blijft waar je bent
    const p = [O.x, O.z];
    W.verzet({ x: W.x + 200, z: W.z, kijk: W.kijk });
    for (let i = 0; i < 3; i++) A.tik(DT);
    assert.ok(A.klaar && A.veld.over === 0);
    assert.ok(Math.hypot(O.x - p[0], O.z - p[1]) < 0.5);
    continue;
  }
  // een vracht heen en terug, en dan stap je over: de hakselaar zoekt zelf de baan op en gaat verder
  while (W.vrachten < 1 && tijd < 300) stap(true);
  assert.equal(W.vrachten, 1);
  while (B.wat !== 'mee') stap(true);
  while (tijd < 600 && !(A.keert || A.weg.bij(s).baan < 0)) stap(true);
  for (let i = 0; i < 60; i++) stap(true);
  const stond = [H.x, H.z];
  A.neemOver(null);
  B.stop();
  O.motor = false;
  t.motor = true;
  O.tik(DT);
  for (let i = 0; i < 30; i++) A.tik(DT);
  assert.ok(Math.hypot(H.x - stond[0], H.z - stond[1]) < 4, 'de hakselaar sprong weg');
  A.versperd = () => false;
  for (let i = 0; i < 6000 && (A.terug || A.kwijt); i++) A.tik(DT);
  assert.ok(!A.terug && !A.kwijt, 'de hakselaar vindt zijn baan niet terug');
  const b = A.weg.bij(A.s);
  assert.ok(b.baan >= 1 && Math.hypot(b.x - H.x, b.z - H.z) < 0.6, 'hij staat naast zijn baan');
  const was = A.veld.deel;
  A.naast = () => H.richt(...H.uit(-1, A.weg.bij(A.s).baan % 2 ? -4.5 : 4.5));
  for (let i = 0; i < 40000 && !A.klaar; i++) {
    A.tik(DT);
    W.vol = 0;
    W.volGeladen = false;
  }
  assert.ok(was < 0.6 && A.veld.deel > 0.985, `je collega laat maïs staan: ${A.veld.deel}`);
  console.log(vorm, 'overgestapt, en je collega maakt de akker af');
}
