// Je eigen maïs hakselen, zonder browser: jij rijdt de hakselaar over je akker. Je collega komt met de kipper van het maïsland, rijdt
// naast je, brengt volle vrachten door de doorgang in de sloot naar de kuilplaat en komt terug.
import assert from 'node:assert/strict';
import { dorp } from './dorp.mjs';
import { Akker, RIJP, ZAAI } from '../src/akker.js';
import { bijAkker, UITRIT } from '../src/akkerplek.js';
import { Bijrijder } from '../src/bijrijder.js';
import { plek } from '../src/erf.js';
import { Hakselaar } from '../src/hakselaar.js';
import { Kuilplaat, wand } from '../src/kuilplaat.js';
import { Land } from '../src/land.js';
import { Maiskipper } from '../src/maiskipper.js';
import { LAADPLEK } from '../src/maisplek.js';
import { Maiswerk } from '../src/maiswerk.js';
import { Oogster } from '../src/oogster.js';
import { Rit } from '../src/rit.js';
import { laadModel } from '../src/voertuig.js';

const DT = 1 / 30,
  hoek = (a) => Math.atan2(Math.sin(a), Math.cos(a));
/** een akker vol maïs van deze hoogte */
function vol(hoog = RIJP) {
  const A = new Akker();
  for (let i = 0; i < 3; i++) A.vul(i);
  A.bezigMet = 3;
  A.groeiStap(hoog - 1);
  return A;
}
{
  const A = vol(),
    lijn = (q) => [A.uit(A.breed, q), A.uit(0, q)];
  assert.equal(A.stap, 4);
  assert.ok(A.rijp(...A.uit(12, 40)) && !A.rijp(...A.uit(-2, 40)));
  assert.ok(A.oogst(lijn(0), lijn(40)) > 900);
  assert.equal(A.stap, 4, 'met een half gehakselde akker ga je nog niet ploegen');
  assert.ok(Math.abs(A.gehaald - 40 / A.lang) < 0.01 && !A.binnen);
  const B = new Akker();
  assert.ok(B.lees(JSON.parse(JSON.stringify(A.schrijf(0))), 0) && B.stap === 4 && B.telling[ZAAI] === A.telling[ZAAI]);
  A.oogst(lijn(40), lijn(A.lang - 3));
  assert.ok(A.binnen, 'de laatste hoekjes hoeven niet');
  const jong = vol(100);
  assert.ok(!jong.rijp(...jong.uit(12, 40)) && !jong.oogst(lijn(0), lijn(40)), 'jonge maïs hakselt niet');
  assert.ok(!new Akker().binnen);
}

for (const vorm of ['klein', 'groot']) {
  const M = dorp(),
    S = { x: 0, z: 0, kijk: 0, t: {}, joy: [0, 0], zet: (x, z, kijk) => Object.assign(S, { x, z, kijk }) },
    R = Object.assign(new Rit({ M, S, kaart: null, naam: () => '' }), { vorm }),
    t = await R.haal('trekker'),
    [k, tr, h] = await Promise.all(['gelekipper', 'trekker', 'hakselaar'].map((n) => laadModel(M.L, n))),
    W = new Maiskipper(M, k, tr, new Land(), {}),
    H = new Hakselaar(M, h),
    A = new Maiswerk(H, W),
    akker = (A.eigen = vol());
  let m2 = 0;
  A.oogst = (n) => (m2 += n);
  const plaat = (M.kuilplaat = new Kuilplaat());
  plaat.wagens = () => [t, W];
  M.muurBij = wand;
  M.leven = [W, H];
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
  // met de bek ingeklapt past de hakselaar door de doorgang en tot aan de akker
  H.vouw = 1;
  O.zetBek(false);
  for (let x = 90; x >= UITRIT[2][0]; x -= 0.5)
    assert.ok(O.past(x, UITRIT[0][1], Math.PI / 2), `de hakselaar past er niet door bij ${x}`);
  H.vouw = 0;
  O.zetBek(false);
  O.motor = true;
  A.neemOver(O);
  let sprongen = 0,
    tijd = 0,
    p = 2,
    heen = -1;
  const zet = t.neerzetten.bind(t),
    waar = [];
  t.neerzetten = (...a) => {
    sprongen++;
    waar.push([B.wat, ...a.slice(0, 2).map(Math.round)]);
    zet(...a);
  };
  const richting = () => Math.atan2(-akker.langs[0] * heen, -akker.langs[1] * heen);
  O.neerzetten(...akker.uit(p, 92), richting());
  /** baan na baan heen en weer, met de bocht buiten de maïs */
  const jij = () => {
    const [, Q] = akker.naar(O.x, O.z);
    if (heen > 0 ? Q > 91 : Q < -7) {
      heen = -heen;
      p += 4.2;
      O.neerzetten(...akker.uit(p, heen > 0 ? -6 : 90), richting());
    }
    const [x, z] = akker.uit(p, Q + heen * 7),
      mis = hoek(Math.atan2(O.x - x, O.z - z) - O.kijk);
    O.in.stuur = Math.max(-1, Math.min(1, -Math.atan((6.1 * Math.sin(mis)) / 7) / O.wat.uitslag));
    O.wil = true;
    O.in.gas = 1;
  };
  const stap = () => {
    jij();
    B.tik(DT);
    t.tik(DT);
    O.tik(DT);
    W.tik(DT);
    A.tik(DT);
    plaat.tik(DT);
    tijd += DT;
  };
  stap();
  assert.ok(A.opEigen && B.wat === 'terug', 'je collega komt niet');
  while (B.wat !== 'mee' && tijd < 200) stap();
  const aan = Math.round(tijd);
  assert.ok(B.opAkker(30), `je collega komt niet aan: ${t.x} ${t.z}`);
  while (!W.volGeladen && tijd < 500) stap();
  assert.ok(W.volGeladen && W.inhoud === 'mais', `de kipper raakt niet vol: ${W.vol}`);
  const vol1 = Math.round(tijd);
  while (W.vrachten < 1 && tijd < 800) stap();
  assert.equal(W.vrachten, 1, `de vracht komt niet op de kuilplaat: ${B.wat} ${t.x} ${t.z}`);
  const weg = Math.round(tijd);
  while (B.wat !== 'mee' && tijd < 1100) stap();
  assert.ok(B.opAkker(30), 'je collega komt niet terug');
  const terug = Math.round(tijd);
  while (W.vrachten < 3 && tijd < 1500) stap();
  assert.equal(W.vrachten, 3, `na drie vrachten loopt het vast: ${B.wat} ${t.x} ${t.z} ${akker.gehaald}`);
  console.log(
    vorm,
    `collega er na ${aan} s, vol ${vol1}, gelost ${weg}, terug ${terug}, drie vrachten ${Math.round(tijd)} s`,
    sprongen,
    JSON.stringify(waar),
  );
  assert.ok(sprongen <= 4, `je collega kwam er ${sprongen} keer niet door`);
  assert.ok(Math.abs(m2 - akker.telling[0] * 0.25) < 1 && m2 > 750, 'de geoogste meters kloppen niet: ' + m2);
  assert.equal(A.veld.deel, 0, 'het maïsland hoort met rust gelaten te worden');
  // stap je uit, dan blijft hij staan; ben je echt weg, dan staat hij weer op het maïsland
  A.neemOver(null);
  O.motor = false;
  O.tik(DT);
  for (let i = 0; i < 60; i++) A.tik(DT);
  assert.ok(bijAkker(akker, H.x, H.z));
  // of je rijdt met de kipper naar het maïsland: dan wacht hij daar
  W.verzet(LAADPLEK);
  for (let i = 0; i < 3; i++) A.tik(DT);
  assert.ok(!bijAkker(akker, H.x, H.z) && !A.opEigen, 'de hakselaar blijft voor altijd op de akker');
}
console.log('goed');
