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
await b.close();
s.stop();
console.log('goed');
process.exit(0);
