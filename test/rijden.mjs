// Rijgedrag van auto en trekker zonder beeld: doseerbaar gas, rustig optrekken en een bruikbare lage snelheid.
//   node test/rijden.mjs
import assert from 'node:assert/strict';
import { Auto, SPORT } from '../src/auto.js';
import { GROOT, WAT as TREKKER } from '../src/boer.js';
import { inloop, Rit } from '../src/rit.js';

/** alleen het rijgedrag: vlakke weg, niets om tegenaan te botsen, geen model */
function voertuig(wat) {
  const v = Object.create(Auto.prototype);
  Object.assign(v, {
    wat,
    M: { bodem: () => 1 },
    x: 0,
    z: 0,
    kijk: 0,
    v: 0,
    vz: 0,
    draai: 0,
    stuur: 0,
    slip: 0,
    schok: 0,
    tijd: 0,
    motor: true,
    versnelling: 1,
    schakel: 0,
    toeren: 900,
    duik: 0,
    hel: 0,
    pedaal: 0,
    terug: 0,
    in: { gas: 0, rem: 0, stuur: 0, hand: 0 },
    rijden(dt) {
      this.z -= this.v * dt;
    },
    plaats() {},
  });
  return v;
}
/** zoveel tellen met deze pedalen; geeft de snelheid in km/u (achteruit is min) */
function rij(v, tellen, pedalen = {}) {
  Object.assign(v.in, { gas: 0, rem: 0 }, pedalen);
  for (let t = 0; t < tellen - 1e-9; t += 1 / 60) v.tik(1 / 60);
  return v.v * 3.6;
}
// een haakse bocht met de toetsen, vol gas: dat moet passen op een kruispunt
for (const [kmu, ver] of [
  [30, 9],
  [50, 20],
  [80, 42],
]) {
  const v = voertuig(SPORT);
  v.v = kmu / 3.6;
  v.versnelling = 2;
  v.pedaal = 0.5;
  v.rijden = function (dt) {
    this.kijk += this.draai * dt;
    this.z -= this.v * Math.cos(this.kijk) * dt;
  };
  v.in.gas = 1;
  for (let t = 0; t < 8 && Math.abs(v.kijk) < Math.PI / 2; t += 1 / 60) {
    v.in.stuur = inloop(v.in.stuur, 1, 1 / 60);
    v.tik(1 / 60);
  }
  console.log(`haakse bocht bij ${kmu} km/u: ${-v.z.toFixed(1)} m vooruit`);
  assert.ok(Math.abs(v.kijk) >= Math.PI / 2 && -v.z < ver, `De auto stuurt slecht bij ${kmu} km/u: ${-v.z} m`);
}
const tussen = (waarde, a, b, wat) => assert.ok(waarde >= a && waarde <= b, `${wat}: ${waarde.toFixed(1)} km/u`);

// km/u: na twee tellen vol gas, uiteindelijk met een kwart, half en vol gas
for (const [naam, wat, twee, kwart, half, vol] of [
  ['auto', SPORT, [30, 50], [8, 16], [42, 60], [165, 215]],
  ['trekker', TREKKER, [8, 20], [3, 8], [12, 20], [43, 53]],
  ['grote trekker', GROOT, [8, 25], [3, 9], [12, 25], [50, 62]],
]) {
  // een toets is meteen "vol", maar de snelheid komt geleidelijk
  let v = voertuig(wat);
  tussen(rij(v, 0.3, { gas: 1 }), 0, 6, `${naam} trekt te bruusk op`);
  tussen(rij(v, 1.7, { gas: 1 }), ...twee, `${naam} na twee tellen vol gas`);
  tussen(rij(v, 58, { gas: 1 }), ...vol, `${naam} haalt zijn top niet`);

  // een licht pedaal is een tempo om mee te manoeuvreren, half is rustig rijden
  v = voertuig(wat);
  const zacht = rij(v, 30, { gas: 0.25 });
  tussen(zacht, ...kwart, `${naam} met een kwart gas`);
  tussen(rij(voertuig(wat), 30, { gas: 0.5 }), ...half, `${naam} met half gas`);
  tussen(rij(voertuig(wat), 30, { gas: 0.1 }), 0.5, 4, `${naam} kan niet kruipen`);

  // gas terugnemen: de motor remt mee tot het nieuwe tempo
  v = voertuig(wat);
  rij(v, 60, { gas: 1 });
  tussen(rij(v, 30, { gas: 0.25 }), zacht - 2, zacht + 5, `${naam} zakt niet terug`);

  // loslaten en vol remmen werkt meteen, niet geleidelijk
  v = voertuig(wat);
  rij(v, 60, { gas: 1 });
  const voor = v.v;
  rij(v, 1, { rem: 1 });
  assert.ok(voor - v.v > 7, `${naam} remt te slap: ${(voor - v.v).toFixed(1)} m/s in een tel`);

  // achteruit komt ook geleidelijk, en licht achteruit is stapvoets
  v = voertuig(wat);
  tussen(rij(v, 0.3, { rem: 1 }), -6, 0, `${naam} schiet achteruit`);
  tussen(rij(v, 20, { rem: 1 }), -wat.achteruit * 3.6, -0.8 * wat.achteruit * 3.6, `${naam} vol achteruit`);
  tussen(rij(voertuig(wat), 20, { rem: 0.25 }), -9, -1, `${naam} licht achteruit`);
  console.log(naam, 'goed: kwart gas', zacht.toFixed(0), 'km/u');
}
// van joystick, toets en controller naar de pedalen
const pedalen = ({ joy = [0, 0], t = {}, pad = null }) => {
  const v = voertuig(SPORT);
  Rit.prototype.invoer.call({ v, S: { t, joy }, pad, duim: { op: 0, neer: 0, hand: 0 }, uit: false }, 1 / 60);
  return [+v.in.gas.toFixed(2), +v.in.rem.toFixed(2)];
};
assert.deepEqual(pedalen({ t: { v: 1 } }), [1, 0]);
assert.deepEqual(pedalen({ joy: [0, -0.4] }), [0.46, 0], 'de joystick geeft geen half gas');
assert.deepEqual(pedalen({ joy: [0.9, 0.15] }), [0, 0], 'sturen met de duim remt per ongeluk');
assert.deepEqual(pedalen({ joy: [0, 0.5] }), [0, 0.42], 'de joystick remt niet geleidelijk');
assert.deepEqual(pedalen({ joy: [0, 1] }), [0, 1]);
assert.deepEqual(pedalen({ pad: { rt: 0.3, lt: 0, lx: 0, ly: 0, rx: 0, ry: 0 } }), [0.3, 0]);
console.log('goed');
