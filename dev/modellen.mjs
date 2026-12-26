import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import assert from 'node:assert/strict';
import { Group } from 'three';
import { werktuigen, toonbank } from './werktuigen.js';

const L = {
  async json(n) {
    return JSON.parse(await readFile('public/data/' + n, 'utf8'));
  },
  async bin(n) {
    const b = await readFile('public/data/' + n);
    return Uint8Array.from(b[0] === 31 && b[1] === 139 ? gunzipSync(b) : b).buffer;
  },
};
const M = { L, leven: [], voertuigen: new Group(), ophoging: () => 0 };
const bank = toonbank(M);
for (const item of werktuigen) {
  await bank.zet(item, { x: 10, z: 20, kijk: 0 });
  const w = M.leven.at(-1);
  const standen = new Set();
  for (let i = 0; i < 100; i++) {
    const p = bank.beeld(0.05, true);
    assert.ok(Object.values(p).every(Number.isFinite));
    w.W.g.updateMatrixWorld(true);
    const stand = [];
    w.W.g.traverse((o) => {
      if (!o.isMesh) return;
      assert.ok(o.geometry.getAttribute('a_p').count > 0);
      assert.ok(o.matrixWorld.elements.every(Number.isFinite));
      stand.push(...o.matrixWorld.elements);
    });
    assert.ok(stand.length);
    standen.add(stand.join(','));
  }
  assert.ok(standen.size > 1, item.naam + ' beweegt niet');
  bank.weg();
  assert.equal(w.W.g.visible, false);
  console.log(item.naam, 'geslaagd');
}
