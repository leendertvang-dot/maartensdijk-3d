// Controleert de lak van geparkeerde auto's en het verkeer: het oppervlak moet vloeiend zijn, anders zie je een zaagtand in
// de weerspiegeling. Randen moeten scherp blijven en de wielen onveranderd.
//   node test/lak.mjs
import fs from 'fs';
import { gunzipSync } from 'zlib';
import assert from 'node:assert/strict';
import * as T from 'three';
import { strak } from '../src/dingen.js';
import { autovlek } from '../src/autovlek.js';

const map = new URL('../public/data/', import.meta.url),
  { mesh } = JSON.parse(fs.readFileSync(new URL('model.json', map))),
  bestand = gunzipSync(fs.readFileSync(new URL('model.bin', map))),
  buf = bestand.buffer.slice(bestand.byteOffset, bestand.byteOffset + bestand.length);
const richting = (q, i) => {
  const v = [q.getX(i), q.getY(i), q.getZ(i)],
    l = Math.hypot(...v);
  return v.map((w) => w / l);
};
const graden = (a, b) => (Math.acos(Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])) * 180) / Math.PI;
let soorten = 0;
for (const naam in mesh) {
  if (!naam.startsWith('auto')) continue;
  const [n, , o] = mesh[naam],
    lees = (Soort, stap, maat, plek, norm) =>
      new T.InterleavedBufferAttribute(new T.InterleavedBuffer(new Soort(buf, o, n * stap), stap), maat, plek, norm),
    g = new T.BufferGeometry();
  g.setAttribute('position', lees(Int16Array, 8, 3, 0));
  g.setAttribute('a_n', lees(Int8Array, 16, 4, 8, true));
  g.setAttribute('a_k', lees(Uint8Array, 16, 4, 12, true));
  // de donkere plek eronder is zo groot als de auto zelf, en er zijn er evenveel als er auto's in beeld zijn
  const auto = new T.Mesh(new T.InstancedBufferGeometry()),
    vlek = autovlek(auto, g, new T.InstancedBufferAttribute(new Float32Array(12), 4)),
    { z: half, w: breed } = vlek.material.uniforms.uMaat.value;
  assert.ok(half > 1.6 && half < 3.2 && breed > 0.7 && breed < 1.2, `${naam}: plek van ${half} bij ${breed}`);
  auto.geometry.instanceCount = 2;
  vlek.onBeforeRender();
  assert.equal(vlek.geometry.instanceCount, 2);
  assert.equal(vlek.parent, auto, 'De plek hoort bij de auto en verdwijnt samen');
  const p = g.attributes.position,
    oud = Array.from({ length: n }, (_, i) => richting(g.attributes.a_n, i));
  strak(g);
  const nieuw = Array.from({ length: n }, (_, i) => richting(g.attributes.a_n, i)),
    // hoeveel wijst een punt anders dan het gemiddelde van zijn buren binnen 12 cm?
    ruw = (N) => {
      let som = 0,
        tel = 0;
      for (let i = 0; i < n; i += 5) {
        if (Math.round(g.attributes.a_k.getW(i) * 255) > 13) continue;
        const m = [0, 0, 0];
        let buren = 0;
        for (let j = 0; j < n; j++) {
          if (j === i || Math.hypot(p.getX(i) - p.getX(j), p.getY(i) - p.getY(j), p.getZ(i) - p.getZ(j)) > 120)
            continue;
          if (graden(oud[i], oud[j]) > 15) continue;
          N[j].forEach((w, k) => (m[k] += w));
          buren++;
        }
        if (buren < 3) continue;
        const l = Math.hypot(...m);
        som += graden(
          N[i],
          m.map((w) => w / l),
        );
        tel++;
      }
      return som / tel;
    };
  for (let i = 0; i < n; i++) {
    const d = graden(oud[i], nieuw[i]);
    assert.ok(d < 20, `${naam}: punt ${i} is ${d.toFixed(1)} graden gedraaid, een rand is afgevlakt`);
    if (Math.round(g.attributes.a_k.getW(i) * 255) > 13) assert.ok(d < 0.2, `${naam}: wiel veranderd`);
  }
  if (naam.endsWith('_0')) {
    const a = ruw(oud),
      b = ruw(nieuw);
    console.log(`${naam}: oneffenheid ${a.toFixed(2)} graden, na het gladstrijken ${b.toFixed(2)}`);
    assert.ok(b < a * 0.7, `${naam}: de lak is nog niet glad`);
    soorten++;
  }
}
assert.equal(soorten, 8);
