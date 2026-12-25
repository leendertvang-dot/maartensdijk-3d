// Treinen en de overweg: rijdt alles door, wacht het verkeer, stopt de trein voor wie op het spoor staat?
//   node test/trein.mjs            alleen de controles, zonder te tekenen
//   node test/trein.mjs beeld      ook beelden in werk/trein_*.jpg
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import { browser, luister, server, WERK } from './gereedschap.mjs';

const s = await server(),
  b = await browser(),
  p = await b.newPage({ viewport: { width: 1280, height: 720 } });
let fouten = 0;
p.on('pageerror', () => fouten++);
luister(p);
const beelden = process.argv[2] === 'beeld';
await p.goto(`${s.url}test.html?k=${process.env.K || 'midden'}&b=1280&h=720&x=-1170&z=-20${beelden ? '&alles=1' : ''}`);
await p.evaluate(async () => {
  await window.klaar;
  await haalLeven();
});
if (beelden) {
  // [naam, spoor, meters van de neus tot de overweg, x, y, kijkrichting, hoogtehoek, ooghoogte]
  const B = [
    ['overweg', 0, 60, -1178, 20, 281, 2, 1.7],
    ['dichtbij', 1, 45, -1189, 36, 215, 3, 1.7],
    ['open', -1, 0, -1184, 23.5, 270, -4, 1.7],
    ['boven', 0, 90, -1165, -10, 318, -28, 22],
    ['ver', 1, 520, -900, 420, 280, -14, 60],
    ['buiten', 0, -1560, -765, 1160, 21, -14, 16],
  ];
  for (const [naam, spoor, neus, x, y, g, h, oog] of B) {
    if (process.argv[3] && !process.argv[3].split(',').includes(naam)) continue;
    const r = await p.evaluate(
      ([spoor, neus, x, y, g, h, oog]) => {
        const T = V.trein,
          W = T.overweg;
        T.stellen.forEach((t, i) => (t.s = i === spoor ? W.kruis[i] + neus : W.kruis[i] + 2500));
        W.open();
        // voertuigen op hun plek laten komen, dan pas de trein weer terugzetten
        if (spoor >= 0)
          for (let t = 0; t < 16; t += 0.05) {
            T.stellen[spoor].s = W.kruis[spoor] - 100;
            V.tik(0.05, null, []);
          }
        if (spoor >= 0) T.stellen[spoor].s = W.kruis[spoor] + neus;
        const u = straatbeeld([x, -y, (-g * Math.PI) / 180, (h * Math.PI) / 180, oog], 14);
        return { ...u, jpg: document.getElementById('doek').toDataURL('image/jpeg', 0.92) };
      },
      [spoor, neus, x, y, g, h, oog],
    );
    fs.writeFileSync(path.join(WERK, `trein_${naam}.jpg`), Buffer.from(r.jpg.split(',')[1], 'base64'));
    console.log(naam, r.tri, 'driehoeken', r.calls, 'opdrachten');
  }
} else {
  const r = await p.evaluate(() => {
    const T = V.trein,
      W = T.overweg,
      dt = 1 / 30,
      op = (a) => !a.route && Math.abs(a.s - W.s) < 4.2 + a.maat[0] / 2,
      u = { langs: 0, raak: 0, open: 0, gewacht: 0, duur: [], hoogte: +M.ophoging(W.m.x, W.m.z).toFixed(2) };
    let dicht = 0;
    const was = T.stellen.map(() => false),
      wacht = new Set();
    // een kwartier dorp
    for (let t = 0; t < 900; t += dt) {
      V.tik(dt, null, []);
      T.stellen.forEach((q, i) => {
        const over = q.s > W.kruis[i] - 2 && q.s - q.n * 25 < W.kruis[i] + 2;
        if (over && !was[i]) u.langs++;
        was[i] = over;
        if (over && W.stand > 0) u.open++;
        if (over) for (const a of V.verkeer.L) if (T.raak(a.x, a.z) === q || op(a)) u.raak++;
      });
      for (const a of V.verkeer.L) if (a.wachtRood && a.v < 0.1) wacht.add(a.nr);
      if (W.rood) dicht += dt;
      else if (dicht) {
        u.duur.push(Math.round(dicht));
        dicht = 0;
      }
    }
    u.gewacht = wacht.size;
    // de betonnen bogen: over het hele spoor, geen voet op de weg, een voet houdt je tegen en ertussendoor kan
    const { P } = T.leiding,
      lijn = V.verkeer.lijn;
    u.bogen = {
      aantal: P.length,
      // onder een viaduct staat er geen
      gat: Math.round(
        Math.max(
          ...P.slice(1).map((p, i) => {
            const q = T.lijn[0].op((p.s + P[i].s) / 2);
            return T.leiding.onder(q.x, q.z).length ? 0 : p.s - P[i].s;
          }),
        ),
      ),
      opWeg: P.filter((p) => [-4.9, 4.9].some((k) => lijn.bij(p.x + p.kx * k, p.z + p.kz * k)[2] < 5)).length,
      voet: P.every((p) => T.leiding.raak(p.x + p.kx * 4.9, p.z + p.kz * 4.9)),
      midden: P.some((p) => T.leiding.raak(p.x, p.z)),
    };
    // iemand op het spoor: vroeg gezien en pas laat
    u.stop = [600, 120, 25].map((ver) => {
      const q = T.stellen[0],
        l = q.l.op(W.kruis[0] - 300, 0, {}),
        jij = { x: l.x, z: l.z, vx: 0, vz: 0, maat: [0.6, 0.6, 1.8] };
      q.s = W.kruis[0] - 300 - ver;
      q.v = 36;
      q.rem = false;
      for (let t = 0; t < 60; t += dt) V.tik(dt, jij, []);
      const uit = [+(W.kruis[0] - 300 - q.s).toFixed(1), +q.v.toFixed(2)];
      for (let t = 0; t < 60; t += dt) V.tik(dt, null, []);
      return [...uit, +q.v.toFixed(1)];
    });
    return u;
  });
  console.log(JSON.stringify(r));
  assert.ok(r.langs >= 4, 'Er komen te weinig treinen langs');
  assert.equal(r.raak, 0, 'Er staat verkeer op de overweg als de trein komt');
  assert.equal(r.open, 0, 'De slagbomen zijn niet dicht als de trein komt');
  assert.ok(r.bogen.aantal > 100 && r.bogen.gat <= 72, 'Er ontbreken portalen van de bovenleiding');
  assert.equal(r.bogen.opWeg, 0, 'Een portaal staat op de weg');
  assert.ok(r.bogen.voet && !r.bogen.midden, 'De voeten van de portalen kloppen niet');
  assert.ok(r.gewacht > 0, 'Niemand wacht voor de overweg');
  assert.ok(Math.max(...r.duur) < 120, 'De overweg blijft te lang dicht');
  for (const [d, v, weer] of r.stop) {
    assert.ok(d > 0.5 && v === 0, 'De trein stopt niet voor wie op het spoor staat');
    assert.ok(weer > 20, 'De trein rijdt niet verder als het spoor vrij is');
  }
}
await b.close();
s.stop();
console.log(fouten ? `MISLUKT: ${fouten} fout(en)` : 'goed');
process.exitCode = fouten ? 1 : 0;
