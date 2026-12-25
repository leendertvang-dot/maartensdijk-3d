// Meet of de race met de auto vloeiend rijdt: een gewone speler met toetsen rijdt elk parcours op 60 beelden per seconde, en we
// tellen hoe vaak vaart, gas en sturen verspringen. Ook: wie alleen gas geeft en niet stuurt, mag niet winnen.
import assert from 'node:assert/strict';
import { BANEN } from '../src/racebaan.js';
import { Race } from '../src/race.js';
import { auto, dek, mens, vast, wegen } from './coureur.mjs';

const DT = 1 / 60;
function meet(n, { hulp = true, lui = false } = {}) {
  const log = { hap: 0, ruk: 0, stuur: 0, stil: 0, klap: 0, terug: 0, beelden: 0 },
    race = new Race(
      {
        klaar: (u) => (log.uitslag = u),
        duw(v, opzij) {
          a.duwV += v;
          a.opzij += opzij;
        },
        terug(p) {
          log.terug++;
          a.neerzetten(p.x, p.z, p.kijk, p.y);
        },
      },
      vast,
      null,
      { dek: () => dek, verkeer: () => [] },
    ),
    a = auto(race),
    p = race.begin(n, wegen, 5);
  a.neerzetten(p.x, p.z, p.kijk, p.y);
  a.turbo = 0.5;
  a.hulp = hulp ? (v) => race.hulp(v) : null;
  a.leid = () => race.leid();
  a.opStoot = () => log.klap++;
  let vaart = 0,
    trekt = 0,
    draait = 0;
  for (let t = 0; t < 300 && race.aan; t += DT) {
    if (race.fase === 'race') lui ? Object.assign(a.in, { gas: 1, stuur: 0 }) : mens(a, race, DT);
    const { x, z, kijk } = a;
    a.stap(DT);
    race.tik(DT, { x: a.x, z: a.z, kijk: a.kijk, v: a.v, gas: a.in.gas, hoog: a.hop });
    if (race.fase !== 'race') continue;
    const v = Math.hypot(a.x - x, a.z - z) / DT,
      g = (v - vaart) / DT,
      w = (a.kijk - kijk) / DT;
    log.beelden++;
    if (Math.abs(v - vaart) > 1.2) log.hap++;
    if (Math.abs(g - trekt) > 9) log.ruk++;
    if (Math.abs(w - draait) > 0.35) log.stuur++;
    if (v < 3 && race.tijd > 3) log.stil += DT;
    [vaart, trekt, draait] = [v, g, w];
  }
  const min = (log.beelden * DT) / 60;
  for (const k of ['hap', 'ruk', 'stuur', 'klap']) log[k] = Math.round(log[k] / min);
  return log;
}

let lui = 0;
BANEN.forEach((b, n) => {
  if (b.soort || b.a27) return;
  const u = meet(n),
    zonder = meet(n, { hulp: false }),
    niets = meet(n, { lui: true });
  for (const [wie, q, meer] of [
    ['met rijhulp', u, 1],
    ['zonder rijhulp', zonder, 5],
  ]) {
    console.log(
      `${b.naam}, ${wie}: plaats ${q.uitslag?.plaats}, per minuut ${q.hap} haperingen, ${q.ruk} rukken, ` +
        `${q.stuur} in het sturen, ${q.klap} klappen, ${q.stil.toFixed(1)} s stil`,
    );
    assert.ok(q.uitslag, 'Komt niet rond');
    assert.ok(q.hap <= 15 * meer && q.ruk <= 30 * meer && q.stuur <= 10 * meer, 'Rijdt schokkerig');
    assert.ok(q.stil < meer && q.terug <= 1, 'Staat stil of vast');
  }
  assert.ok(u.uitslag.plaats <= 3, 'Een gewone speler hoort bij de eerste drie te kunnen komen');
  console.log(`  alleen gas geven: plaats ${niets.uitslag?.plaats}`);
  lui += niets.uitslag?.plaats === 1;
});
// tik je op de snelweg iemand aan die bijna even hard rijdt, dan is dat geen muur
{
  const a = auto({ schans: () => 0 }),
    ander = { x: 0, z: -9, kijk: 0, v: 30 };
  a.M = {
    ...a.M,
    vast: () => false,
    hinder: (x, z) => (Math.abs(x - ander.x) < 0.9 && Math.abs(z - ander.z) < 2.2 ? ander : null),
  };
  a.neerzetten(0, 0, 0);
  a.v = 40;
  let laagst = 99,
    tikken = 0;
  a.opStoot = () => tikken++;
  for (let t = 0; t < 2; t += DT) {
    ander.z -= ander.v * DT;
    a.in.gas = 1;
    a.stap(DT);
    laagst = Math.min(laagst, a.v);
  }
  console.log(`iemand op de snelweg aangetikt: van 40 naar ${laagst.toFixed(1)} m/s, die ander rijdt 30`);
  assert.ok(tikken > 0 && laagst > 24, 'Een tik op de snelweg kost te veel vaart');
}
// een drift van een seconde geeft een zetje, een tikje niet
{
  const zet = (duur) => {
    const a = auto({ schans: () => 0 });
    a.M = { ...a.M, vast: () => false, hinder: () => null };
    a.neerzetten(0, 0, 0);
    Object.assign(a, { v: 25, turbo: 0 });
    for (let t = 0; t < duur; t += DT) {
      Object.assign(a.in, { gas: 1, stuur: 1, hand: 1 });
      a.stap(DT);
    }
    const voor = Math.hypot(a.v, a.vz);
    assert.ok(Math.abs(a.glij) > (duur > 1 ? 0.35 : 0), 'Hij gaat niet schuin');
    Object.assign(a.in, { stuur: 0, hand: 0 });
    for (let t = 0; t < 0.5; t += DT) a.stap(DT);
    return Math.hypot(a.v, a.vz) - voor;
  };
  const lang = zet(1.3),
    kort = zet(0.3);
  console.log(`zetje na een drift: ${lang.toFixed(1)} m/s, na een tikje ${kort.toFixed(1)} m/s`);
  assert.ok(lang > kort + 3, 'Een lange drift geeft geen zetje');
}
assert.equal(lui, 0, 'Je wint zonder te sturen');
console.log('goed');
