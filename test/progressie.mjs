import assert from 'node:assert/strict';
import { Progressie } from '../src/progressie.js';

const data = {};
const bewaar = { lees: (k, d) => (k in data ? data[k] : d), zet: (k, v) => (data[k] = v) };
const p = new Progressie({ bewaar });
assert.equal(p.geld, 0);
assert.equal(p.balen(7), false);
assert.equal(p.balen(8), true);
assert.equal(p.geld, 250);
assert.equal(p.balen(12), false);
assert.equal(p.koop('fiets'), true);
assert.equal(p.eigen('fiets'), true);
assert.equal(p.koop('fiets'), false);
assert.equal(p.koop('auto'), true);
assert.equal(new Progressie({ bewaar }).voltooid('balen'), true);
console.log('progressie klopt');
