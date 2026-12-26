// De klok, de zonnestand en de keuze in het echte spel, inclusief de verlichting van de Dorpsweg.
import assert from 'node:assert/strict';
import { Dagklok, DAGDUUR, zonnestand } from '../src/daglicht.js';
import { lantaarn, Zon } from '../src/zon.js';
import { browser, server, luister } from './gereedschap.mjs';

const klok = new Dagklok('onbekend');
assert.equal(klok.uur, 16);
klok.tik(120);
assert.equal(klok.uur, 18);
klok.tik(120);
assert.equal(klok.uur, 0);
klok.tik(120);
assert.equal(klok.uur, 6);
klok.tik(600 + DAGDUUR);
assert.equal(klok.uur, 16);
for (const stand of ['ochtend', 'middag', 'avond', 'nacht']) {
  klok.kies(stand);
  const u = klok.uur;
  klok.tik(500);
  assert.equal(klok.uur, u);
}
klok.kies('auto');
klok.tik(20);
assert.equal(klok.uur, 1);
assert.ok(zonnestand(6).x > 0.99 && zonnestand(18).x < -0.99);
assert.equal(zonnestand(0).zon, 0);
assert.equal(zonnestand(16).kaart, 1);
assert.equal(zonnestand(12).lamp, 0);
const zon = new Zon();
const lamp = lantaarn([1, 2, Math.PI / 2, 1, 0]);
assert.ok(Math.abs(lamp.z - 0.46) < 1e-5);
zon.zet(0);
zon.lampen({ x: 0, z: 0 }, [lamp], { soort: 'auto', motor: true, g: { visible: true, position: { y: 0.2 } } });
assert.equal(zon.U.uKoplamp.value.x, 1);
assert.equal(zon.U.uLantaarns.value[3], 1);
zon.lampen({ x: 150, z: 0 }, [lamp], null);
assert.equal(zon.U.uKoplamp.value.x, 0);
assert.equal(zon.U.uLantaarns.value[3], 0);
for (let i = 0; i < 1440; i++) {
  const u = i / 60;
  const a = zonnestand(u),
    b = zonnestand(((i + 1) % 1440) / 60);
  assert.ok(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) < 0.007);
  assert.ok(Math.abs(a.dag - b.dag) < 0.03);
  zon.zet(u);
  assert.ok(zon.U.uZon.value.y > 0.08);
}
console.log('Klok, lichtval, lantaarns en koplampen goed');
const s = await server(),
  b = await browser();
try {
  const p = await b.newPage({ viewport: { width: 520, height: 320 }, isMobile: true, hasTouch: true });
  luister(p);
  const fouten = [];
  p.on('pageerror', (e) => fouten.push(e.message));
  p.on('console', (m) => {
    if (/THREE.WebGLProgram|INVALID_|GL_INVALID/.test(m.text())) fouten.push(m.text().slice(0, 200));
  });
  await p.addInitScript(() => {
    window.requestAnimationFrame = () => 0;
    localStorage.setItem('md_kw', '"midden"');
    localStorage.setItem('md_geluid', 'false');
  });
  await p.goto(s.url);
  await p.waitForFunction(() => window.__md?.M.compleet, null, { polling: 100, timeout: 120000 });
  await p.evaluate(() => {
    document.querySelector('#loop').click();
    document.querySelector('#k_menu').click();
  });
  const kies = async (naam) => {
    await p.tap('#tijdstip label:has(input[value=' + naam + '])');
    return p.evaluate(() => {
      const { M } = __md,
        gl = M.R.getContext();
      M.teken(53, 1.65, 1.8, (-90 * Math.PI) / 180, 0.0279, 0);
      const d = new Uint8Array(gl.drawingBufferWidth * gl.drawingBufferHeight * 4);
      gl.readPixels(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight, gl.RGBA, gl.UNSIGNED_BYTE, d);
      let licht = 0;
      for (let i = 0; i < d.length; i += 4) licht += d[i] + d[i + 1] + d[i + 2];
      return {
        keuze: JSON.parse(localStorage.getItem('md_tijdstip')),
        uur: M.dag.uur,
        licht: (licht * 4) / (3 * d.length),
        lamp: M.U.uLantaarns.value[3],
        hoek: M.U.uSchijf.value.x,
      };
    });
  };
  const middag = await kies('middag'),
    nacht = await kies('nacht'),
    ochtend = await kies('ochtend'),
    avond = await kies('avond');
  console.log({ middag, nacht, ochtend, avond });
  assert.equal(nacht.keuze, 'nacht');
  assert.equal(nacht.uur, 0);
  assert.ok(nacht.lamp > 0 && nacht.licht > 3 && nacht.licht < middag.licht * 0.85);
  assert.ok(ochtend.hoek > 0 && avond.hoek < 0);
  assert.deepEqual(fouten, []);
} finally {
  await b.close();
  s.stop();
}
