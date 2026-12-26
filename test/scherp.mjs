// Blijft het beeld scherp als je stilstaat? Elk beeld wordt een klein stukje verschoven getekend en bij de vorige opgeteld. Klopt
// die verschuiving niet, dan smeert het beeld in een halve seconde uit.
//   node test/scherp.mjs     beelden komen in werk/scherp_*.png
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { browser, luister, server, WERK } from './gereedschap.mjs';

const s = await server(),
  b = await browser(),
  p = await (await b.newContext({ viewport: { width: 640, height: 360 } })).newPage();
luister(p);
await p.addInitScript(() => {
  window.requestAnimationFrame = () => 0;
  localStorage.setItem('md_kw', '"midden"');
});
await p.goto(s.url + '#-477,-295,198');
await p.waitForFunction(() => window.__md?.M.G?.P && __md.M.compleet, null, { timeout: 80000, polling: 100 });

/** gemiddeld verschil tussen beeldpunten naast elkaar, na n beelden stilstaan */
const scherpte = async (n) => {
  const r = await p.evaluate((n) => {
    const { M } = __md,
      gl = M.R.getContext();
    M.B.leeg = true;
    M.B.stil = 0;
    for (let i = 0; i < n; i++) M.teken(-477, 1.7, 295, (-198 * Math.PI) / 180, 0, 0, { fov: 62 });
    const b = gl.drawingBufferWidth,
      h = gl.drawingBufferHeight,
      d = new Uint8Array(b * h * 4);
    M.R.setRenderTarget(null);
    gl.readPixels(0, 0, b, h, gl.RGBA, gl.UNSIGNED_BYTE, d);
    let som = 0;
    for (let i = 0; i < d.length - 4; i += 4) som += Math.abs(d[i + 1] - d[i + 5]);
    return { som: som / (b * h), foto: gl.canvas.toDataURL('image/png') };
  }, n);
  writeFileSync(`${WERK}/scherp_${n}.png`, Buffer.from(r.foto.split(',')[1], 'base64'));
  return r.som;
};
const kort = await scherpte(6),
  lang = await scherpte(50);
console.log('scherpte na 6 beelden', kort.toFixed(2), 'en na 50', lang.toFixed(2));
assert.ok(lang > kort * 0.85, 'Het beeld wordt wazig als je stilstaat');
// een putdeksel is een geheel: de ring eronder schijnt er niet doorheen
const vlak = await p.evaluate(() => {
  const { M } = __md,
    gl = M.R.getContext(),
    hoog = 2.6,
    af = hoog / Math.tan(1.1);
  M.B.leeg = true;
  for (let i = 0; i < 30; i++) M.teken(-842, hoog, 695.34 + af, 0, -1.1, 0, { fov: 16 });
  const b = gl.drawingBufferWidth,
    h = gl.drawingBufferHeight,
    d = new Uint8Array(b * h * 4),
    cel = Math.floor(h / 6),
    L = [];
  gl.readPixels(0, 0, b, h, gl.RGBA, gl.UNSIGNED_BYTE, d);
  // vier vakken, ruim binnen het deksel
  for (let j = -1; j < 1; j++)
    for (let i = -1; i < 1; i++) {
      let som = 0;
      for (let y = 0; y < cel; y++)
        for (let x = 0; x < cel; x++) som += d[(((h >> 1) + j * cel + y) * b + (b >> 1) + i * cel + x) * 4 + 1];
      L.push(som / cel / cel);
    }
  return { donker: Math.min(...L), licht: Math.max(...L), foto: gl.canvas.toDataURL('image/png') };
});
writeFileSync(`${WERK}/putdeksel.png`, Buffer.from(vlak.foto.split(',')[1], 'base64'));
console.log('putdeksel van', vlak.donker.toFixed(0), 'tot', vlak.licht.toFixed(0));
assert.ok(vlak.licht < vlak.donker * 1.25, 'De ring schijnt door het putdeksel heen');
await b.close();
s.stop();
console.log('goed');
process.exit(0);
