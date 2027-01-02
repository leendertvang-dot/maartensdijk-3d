// Hakselen met twee trekkers, zonder browser: de VGM-kipper en de opraapwagen laden om de beurt. Eerst rijd jij de hakselaar en zijn
// er nog geen wagens: je collega's komen ermee. Daarna rijd je zelf een wagen en helpt de tweede trekker mee.
import assert from 'node:assert/strict';
import { DT, even, hoek, opzet } from './hakselopzet.mjs';
import { Bijrijder } from '../src/bijrijder.js';
import { LAADPLEK } from '../src/maisplek.js';

/** houdt bij wat er in elke wagen ging, en hoe vaak een trekker ineens verderop stond */
const meet = (D) => {
  const uit = { kipper: 0, raap: 0, sprongen: 0, tijd: 0 },
    was = new Map();
  return [
    uit,
    () => {
      const [a, b] = [D.W.vol, D.raap.vol];
      D.stap();
      uit.kipper += Math.max(0, D.W.vol - a);
      uit.raap += Math.max(0, D.raap.vol - b);
      uit.tijd += DT;
      for (const v of D.M.vloot) {
        const p = was.get(v);
        if (p && v.g.visible && Math.hypot(v.x - p[0], v.z - p[1]) > 2) uit.sprongen++;
        was.set(v, [v.x, v.z]);
      }
    },
  ];
};

for (const vorm of ['klein', 'groot']) {
  const D = await opzet(vorm),
    { GK, mais, O, W, raap, S, plaat } = D,
    [uit, stap] = meet(D);
  // instappen zonder dat er ergens een trekker staat
  GK.zelf = O.motor = true;
  D.R.v = O;
  mais.neemOver(O);
  let s = 0;
  const jij = () => {
    let d = mais.weg.bij(s);
    while (s < mais.weg.lang && Math.hypot(d.x - O.x, d.z - O.z) < 3.5) d = mais.weg.bij((s += 0.2));
    const mis = hoek(Math.atan2(O.x - d.x, O.z - d.z) - O.kijk);
    O.in.stuur = Math.max(
      -1,
      Math.min(1, -Math.atan((6.1 * Math.sin(mis)) / Math.hypot(d.x - O.x, d.z - O.z)) / O.wat.uitslag),
    );
    O.wil = mais.weg.bij(s - 3.5).baan >= 0;
    O.in.gas = 1;
    Object.assign(S, { x: O.x, z: O.z });
  };
  for (let i = 0; i < 60 && !mais.maat; i++) {
    await even();
    for (let k = 0; k < 10; k++) stap();
  }
  assert.ok(mais.mijn === W && mais.maat === raap, 'de twee wagens komen niet');
  assert.notEqual(W.trekker, raap.trekker);
  assert.notEqual(W.trekker.vorm, raap.trekker.vorm, 'je hebt twee verschillende trekkers');
  uit.sprongen = 0;
  while (!mais.klaar && uit.tijd < 2600) {
    jij();
    stap();
  }
  assert.ok(mais.klaar, `${vorm}: de akker komt niet klaar: ${mais.veld.deel}`);
  const klaar = Math.round(uit.tijd);
  assert.ok(uit.kipper > 1.5 && uit.raap > 1.5, `niet om de beurt: ${uit.kipper} en ${uit.raap}`);
  // ook de laatste, halve vrachten gaan nog weg
  O.in.gas = O.in.stuur = 0;
  while ((W.vol || raap.vol) && uit.tijd < 3100) stap();
  assert.ok(!W.vol && !raap.vol, `er bleef maïs in een wagen: ${W.vol} ${raap.vol}`);
  assert.ok(Math.abs(W.gebracht - uit.kipper - uit.raap) < 0.01, 'niet alles telt mee');
  assert.ok(Math.abs(plaat.stand.mais.vrachten - W.gebracht) < 0.1, 'niet alles ligt op de kuil');
  console.log(
    vorm,
    'akker klaar in',
    klaar,
    's; kipper',
    uit.kipper.toFixed(1),
    'opraapwagen',
    uit.raap.toFixed(1),
    'sprongen',
    uit.sprongen,
  );
  assert.ok(uit.sprongen <= 2 + (uit.kipper + uit.raap) * 0.8, 'je collega’s komen er steeds niet door');
  // uitstappen en weglopen: de tweede trekker gaat weg
  GK.zelf = O.motor = false;
  D.R.v = null;
  mais.neemOver(null);
  Object.assign(S, { x: 0, z: 0 });
  for (let i = 0; i < 300; i++) stap();
  assert.ok(!GK.team.maat && !raap.trekker && !D.R.vloot.tweede.g.visible, 'de tweede trekker blijft staan');
}

// zelf op de trekker, met de kipper of met de opraapwagen; een personeelslid rijdt de hakselaar
for (const met of ['W', 'raap']) {
  const D = await opzet('groot'),
    { GK, mais, W, S } = D,
    [uit, stap] = meet(D),
    t = await D.R.haal('trekker'),
    wagen = D[met],
    ander = D[met === 'W' ? 'raap' : 'W'];
  t.toon(true);
  t.motor = true;
  t.neerzetten(LAADPLEK.x, LAADPLEK.z, LAADPLEK.kijk);
  wagen.koppel(t);
  assert.ok(t.hang(wagen));
  D.R.v = t;
  // zonder inhuren komt er niemand
  for (let i = 0; i < 90; i++) {
    if (i % 15 === 0) await even();
    stap();
  }
  assert.ok(GK.team.kan && !GK.team.maat, 'er komt iemand die je niet vroeg');
  GK.team.huur = true;
  // een ander personeelslid speelt jou
  const jij = new Bijrijder(D.M, wagen, D.H, mais);
  while (uit.tijd < 420 && !mais.klaar) {
    if (Math.round(uit.tijd / DT) % 15 === 0) await even();
    Object.assign(S, { x: t.x, z: t.z });
    jij.tik(DT);
    stap();
  }
  const [van, hulp] = met === 'W' ? [uit.kipper, uit.raap] : [uit.raap, uit.kipper];
  console.log(
    'zelf met',
    wagen.soort,
    van.toFixed(1),
    'tweede trekker',
    hulp.toFixed(1),
    'in',
    Math.round(uit.tijd),
    's',
  );
  assert.ok(ander.tweede && van > 1 && hulp > 0.9, 'de tweede trekker helpt niet mee');
  assert.ok(W.gebracht <= van + 0.01, 'de vrachten van een ander tellen niet als die van jou');
  assert.ok(W.ingehuurd > 0.9 && W.ingehuurd <= hulp + 0.01, 'zijn vrachten worden niet apart geteld');
  assert.ok(Math.abs(W.gebracht + W.ingehuurd - D.plaat.stand.mais.vrachten) < 0.05);
  // stuur hem weg: de volle wagen gaat nog naar de kuil, daarna komt er niets meer bij
  GK.team.huur = false;
  const had = ander.vol;
  for (let i = 0; i < 6000 && GK.team.maat; i++) stap();
  assert.ok(!GK.team.maat && !ander.tweede, `${ander.soort} blijft rijden, met ${had}`);
}
console.log('goed');
process.exit(0);
