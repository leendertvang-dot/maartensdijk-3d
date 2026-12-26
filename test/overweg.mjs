// De overweg bij station Hollandsche Rading: gaan de slagbomen dicht, wacht het verkeer en rijdt niemand door de trein?
//   node test/overweg.mjs          alleen de controles, zonder te tekenen
//   node test/overweg.mjs beeld    ook beelden in werk/overweg_*.jpg
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import { browser, luister, server, WERK } from './gereedschap.mjs';

const s = await server(),
  b = await browser(),
  p = await b.newPage({ viewport: { width: 960, height: 540 } }),
  beelden = process.argv[2] === 'beeld';
let fouten = 0;
p.on('pageerror', () => fouten++);
luister(p);
await p.goto(`${s.url}test.html?k=laag&b=960&h=540&x=-366&z=-2217&veld=0&alles=1`);
await p.evaluate(async () => {
  await window.klaar;
  await haalLeven();
  await M.noord.laad();
});
const r = await p.evaluate(() => {
  const TR = V.trein,
    B = V.buiten,
    W = TR.overwegen[1];
  if (!W) return null;
  const dt = 1 / 30,
    n = TR.stellen.map((t) => t.n * 25),
    u = {
      sporen: W.sporen.length,
      half: W.half,
      hoogte: +M.ophoging(W.m.x, W.m.z).toFixed(2),
      naast: +M.ophoging(W.m.x, W.m.z + 9),
    };
  Object.assign(u, { langs: 0, raak: 0, open: 0, over: 0, gestopt: 0, duur: [], sprong: 0 });
  M.cam.position.set(W.m.x - 20, 2, W.m.z + 3);
  const was = TR.stellen.map(() => false),
    vorig = new Map(),
    wacht = new Set();
  let dicht = 0;
  for (let t = 0; t < 700; t += dt) {
    V.tik(dt, null, []);
    // vaker een trein dan in het echt, dan zegt een korte proef meer
    TR.stellen.forEach((q, i) => {
      if (q.s - n[i] > W.kruis[i] + 300 && q.s < W.kruis[i] + 900) q.s = W.kruis[i] - 1500 - 400 * i;
      const over = q.s > W.kruis[i] - 2 && q.s - n[i] < W.kruis[i] + 2;
      if (over && !was[i]) u.langs++;
      was[i] = over;
      if (over && W.stand > 0) u.open++;
      if (over)
        for (const a of B.stukken) {
          const [, , e] = q.l.bij(a.x, a.z);
          if (W.op(a) && e < 1.5 + a.maat[1] / 2) u.raak++;
        }
    });
    for (const a of B.stukken) {
      const [k] = W.lokaal(a.x, a.z),
        v = vorig.get(a),
        hier = W.op(a);
      if (hier && v && Math.sign(k) !== Math.sign(v)) u.over++;
      vorig.set(a, hier ? k : 0);
      if (W.rood && a.v < 0.1 && Math.abs(k) < 30 && Math.abs(k) > 6) wacht.add(a);
      if (hier && Math.abs(k) < 1 && a.nu && a.nu.elements[13] < 0.1) u.sprong++;
    }
    if (W.rood) dicht += dt;
    else if (dicht) {
      u.duur.push(Math.round(dicht));
      dicht = 0;
    }
  }
  u.gestopt = wacht.size;
  // een dichte slagboom houdt je tegen, een open niet
  const plek = W.punt(-7.15, 2),
    x = plek?.[0] ?? plek?.x,
    z = plek?.[2] ?? plek?.z;
  W.stand = 0;
  u.boom = !!W.raak(x, z);
  W.stand = 1;
  u.vrij = !W.raak(x, z);
  // iemand op de overweg: de trein stopt ervoor
  const q = TR.stellen[0],
    l = q.l.op(W.kruis[0], 0, {}),
    jij = { x: l.x, z: l.z, vx: 0, vz: 0, maat: [0.6, 0.6, 1.8] };
  Object.assign(q, { s: W.kruis[0] - 500, v: 36, rem: false });
  for (let t = 0; t < 50; t += dt) V.tik(dt, jij, []);
  u.stop = [+(W.kruis[0] - q.s).toFixed(1), +q.v.toFixed(2)];
  return u;
});
console.log(JSON.stringify(r));
assert.ok(r, 'Er is geen overweg bij het station');
if (beelden)
  for (const [naam, neus, x, y, g, h, oog] of [
    ['open', -1, -388, 2219, 95, -5, 1.7],
    ['dicht', 35, -388, 2219, 95, -2, 1.7],
    ['trein', 45, -350, 2214, 275, 0, 1.7],
    ['boven', 60, -392, 2200, 40, -28, 16],
  ]) {
    const u = await p.evaluate(
      ([neus, x, y, g, h, oog]) => {
        const TR = V.trein,
          W = TR.overwegen[1];
        W.open();
        TR.stellen.forEach((t, i) => (t.s = W.kruis[i] + 1500));
        for (let t = 0; neus > 0 && t < 16; t += 0.05) {
          TR.stellen[0].s = W.kruis[0] - 100;
          V.tik(0.05, null, []);
        }
        if (neus > 0) TR.stellen[0].s = W.kruis[0] + neus;
        const u = straatbeeld([x, -y, (-g * Math.PI) / 180, (h * Math.PI) / 180, oog], 10);
        return { ...u, jpg: document.getElementById('doek').toDataURL('image/jpeg', 0.92) };
      },
      [neus, x, y, g, h, oog],
    );
    fs.writeFileSync(path.join(WERK, `overweg_${naam}.jpg`), Buffer.from(u.jpg.split(',')[1], 'base64'));
    console.log(naam, u.tri, 'driehoeken');
  }
assert.equal(r.sporen, 2);
assert.ok(r.hoogte > 0.04 && r.naast < 0.05, 'De weg loopt niet omhoog naar het spoor');
assert.ok(r.langs >= 10, 'Er komen te weinig treinen langs');
assert.ok(r.over >= 5, 'Er rijdt bijna niemand over de overweg');
assert.equal(r.raak, 0, 'Er rijdt iemand door de trein');
assert.equal(r.open, 0, 'De slagbomen zijn niet dicht als de trein komt');
assert.equal(r.sprong, 0, 'Een auto rijdt door het wegdek heen');
assert.ok(r.gestopt > 0, 'Niemand wacht voor de overweg');
assert.ok(Math.max(...r.duur) < 150, 'De overweg blijft te lang dicht');
assert.ok(r.boom && r.vrij, 'De slagboom houdt je niet goed tegen');
assert.ok(r.stop[0] > 0.5 && r.stop[1] === 0, 'De trein stopt niet voor wie op de overweg staat');
await b.close();
s.stop();
console.log(fouten ? `MISLUKT: ${fouten} fout(en)` : 'goed');
process.exitCode = fouten ? 1 : 0;
