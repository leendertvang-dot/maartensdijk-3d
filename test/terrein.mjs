// Terrein zonder browser: kaartranden, botsingsbits, schoolplein en later geladen land en rijdek.
import assert from 'node:assert/strict';
import { Terrein } from '../src/terrein.js';
import { dorp } from './dorp.mjs';

const I = {
    rand: [0, 0, 8, 8],
    h: [0, 0, 9, 8, 1], // negen kolommen: het laatste botsingsbit staat in een tweede byte
    namen: ['Dorpsweg', 'Zijstraat'],
    kuil: {
      rand: [
        [2, 2],
        [6, 2],
        [6, 6],
        [2, 6],
      ],
      diep: 1,
      trap: 1,
    },
  },
  bronnen = {},
  t = new Terrein(I, bronnen);
t.grond = new Uint8Array(16 * 16).fill(4);
t.grond[0] = 9;
t.grond[15] = 1;
t.straat = new Uint8Array([1, 2, 0, 1]);
t.bots = new Uint8Array(16);
t.bots[0] = 1;
t.bots[1] = 1;
t.bots[2] = 2;

assert.equal(t.buitenRand(0, 0), false);
assert.equal(t.buitenRand(8, 0), true);
assert.equal(t.buitenRand(0, -8), true);
assert.equal(t.buitenRand(-0.001, 0), true);
assert.equal(t.opLand(0.5, -0.5, 1), false);
assert.deepEqual(t.naarLand(-20, -20, 1), [1, -7]);
assert.deepEqual(t.land, I.rand);
assert.equal(t.naam(0, 0), 'Dorpsweg');
assert.equal(t.naam(4, 0), 'Zijstraat');
assert.equal(t.naam(0, -4), '');
assert.equal(t.naam(-1, 0), '');
assert.equal(t.bodem(0.1, -0.1), 9);
assert.equal(t.bodem(7.9, -0.1), 1);
assert.equal(t.bodem(0.5, -0.1), 4);
assert.equal(t.bodem(8, 0), 0);
assert.equal(t.soortGrond(-1, 1), 9, 'Gras gebruikt voor het laden de dichtstbijzijnde kaartrand');
assert.equal(t.vast(0.1, -0.1), true);
assert.equal(t.vast(1.1, -0.1), false);
assert.equal(t.vast(1.1, -1.1), true);
assert.equal(t.vast(0.1, -1.1), false, 'Elke rij begint bij een nieuwe byte');
assert.equal(t.vast(-1, 0), true, 'Buiten ongeladen land kun je niet lopen');

const bits = new Terrein({ ...I, h: [0, 0, 9, 8, 0.5] });
bits.bots = new Uint8Array(16);
bits.bots[1] = 1;
assert.equal(bits.vast(3.9, -0.1), false, 'Het laatste bit in de eerste byte is vrij');
assert.equal(bits.vast(4.1, -0.1), true, 'Kolom acht staat in het eerste bit van de tweede byte');
assert.equal(bits.vast(4.1, -0.6), false, 'Dat bit hoort alleen bij de eerste rij');
assert.equal(bits.vast(5, -0.1), true, 'Een ontbrekend stuk botsingskaart in het dorp blijft dicht');

assert.equal(t.diepte(4, -4), -1);
assert.ok(Math.abs(t.diepte(2.4, -4) + 0.5) < 1e-12, 'De trap loopt geleidelijk af');
assert.equal(t.diepte(1.9, -4), 0);
assert.equal(t.ophoging(4, -4), -1);
assert.equal(t.dakhoogte(1, -1), 0, 'Vliegen kan voordat de dakkaart er is');
t.dak = { d: new Uint8Array(64), b: 8, h: 8 };
t.dak.d[6 * 8 + 1] = 28;
assert.equal(t.dakhoogte(1.1, -1.1), 7, 'De dakkaart loopt van noord naar zuid');
bronnen.kroonhoogte = () => 10;
bronnen.bakenhoogte = () => 12;
assert.equal(t.hoogte(1.1, -1.1), 12);

// Een bron kan na de start laden of vervangen worden; terrein bewaart geen verouderde kopie.
let buiten, dek;
bronnen.buiten = () => buiten;
bronnen.dek = () => dek;
bronnen.naam = () => 'Landweg';
bronnen.bodemBuiten = () => (buiten ? 9 : 0);
buiten = {
  vlakten: [{ rand: [-10, -5, 8, 8] }, { rand: [0, 0, 20, 20] }],
  heeft: (x, z, ruim) => x >= -10 + ruim && x < 20 - ruim && z <= 5 - ruim && z > -20 + ruim,
  klem: () => [-9, -19],
  vast: () => false,
  hoogte: () => 3,
};
assert.deepEqual(t.land, [-10, -5, 20, 20]);
assert.equal(t.opLand(-9, 0, 0), true);
assert.deepEqual(t.naarLand(-30, -30, 1), [-9, -19]);
assert.equal(t.vast(-1, 0), false);
assert.equal(t.naam(-1, 0), 'Landweg');
assert.equal(t.bodem(-1, 0), 9);
assert.equal(t.soortGrond(-1, 0), 9);
assert.equal(t.dakhoogte(-1, 0), 3);
bronnen.muurBij = (x, z, h) => x === -1 && h < 2;
assert.equal(t.vast(-1, 0, 0), true);
assert.equal(t.vast(-1, 0, 3), false);
dek = {
  vast: (x, z, h) => (h >= 4 ? false : undefined),
  hoogte: (x, z, h) => (h >= 4 ? 5 : undefined),
  op: (x, z, h) => h >= 4,
  dijk: () => 6,
};
assert.equal(t.vast(-1, 0, 5), false, 'Het vrije viaduct gaat voor de muur eronder');
assert.equal(t.ophoging(4, -4, 5), 5);
assert.equal(t.ophoging(4, -4, 0), -1);
assert.equal(t.bodem(-1, 0, 5), 1);
assert.equal(t.dakhoogte(-1, 0), 6);
dek = { ...dek, vast: () => true };
assert.equal(t.vast(1, -1, 5), true, 'Een vervangen bron wordt meteen gebruikt');

// De oude Motor-aanroepen blijven werken, ook wanneer extra gebouwen en rijdek later laden.
const M = dorp();
M.dek = { hoogte: () => 8, vast: () => false, op: () => true };
assert.equal(M.ophoging(0, 0, 8), 8);
assert.equal(M.vast(0, 0, 8), false);
assert.equal(M.bodem(0, 0, 8), 1);
M.dek = null;
M.muurBij = () => true;
assert.equal(M.vast(0, 0), true);
console.log('Terrein: grenzen, kaarten, schoolplein, latere bronnen en bestaande aanroepen kloppen');
