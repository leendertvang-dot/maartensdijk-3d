// Verkeer op de Tolakkerweg en de rotonde: rijdt alles door, raakt niemand elkaar, stopt men voor wie oversteekt?
//   node test/rotonde.mjs            alleen de controles, zonder te tekenen
//   node test/rotonde.mjs beeld      ook beelden in werk/rotonde_*.jpg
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
await p.goto(`${s.url}test.html?k=${process.env.K || 'midden'}&b=1280&h=720&x=-1340&z=-60${beelden ? '&alles=1' : ''}`);
await p.evaluate(async () => {
  await window.klaar;
  await haalLeven();
});
if (beelden) {
  // [naam, seconden vooruit, x, y, kijkrichting, hoogtehoek, ooghoogte]
  const B = [
    ['rotonde', 40, -1330, 58, 238, -8, 5],
    ['boven', 47, -1359, 5, 0, -48, 38],
    ['noord', 60, -1312, 146, 212, -3, 1.7],
    ['dorp', 75, -1318, 27, 285, 0, 1.7],
  ];
  for (const [naam, tijd, x, y, g, h, oog] of B) {
    if (process.argv[3] && !process.argv[3].split(',').includes(naam)) continue;
    const r = await p.evaluate(
      ([tijd, x, y, g, h, oog]) => {
        for (let t = 0; t < tijd; t += 0.05) V.tik(0.05, null, []);
        const u = straatbeeld([x, -y, (-g * Math.PI) / 180, (h * Math.PI) / 180, oog], 14);
        return { ...u, jpg: document.getElementById('doek').toDataURL('image/jpeg', 0.92) };
      },
      [tijd, x, y, g, h, oog],
    );
    fs.writeFileSync(path.join(WERK, `rotonde_${naam}.jpg`), Buffer.from(r.jpg.split(',')[1], 'base64'));
    console.log(naam, r.tri, 'driehoeken', r.calls, 'opdrachten');
  }
} else {
  const r = await p.evaluate(() => {
    const K = V.verkeer,
      { L, rotonde } = K,
      dt = 1 / 20,
      hoeken = (a, ruim = 0) => {
        const c = Math.cos(a.kijk),
          s = Math.sin(a.kijk),
          [l, w] = [a.maat[0] / 2 - ruim, a.maat[1] / 2 - ruim];
        return [
          [l, w],
          [l, -w],
          [-l, -w],
          [-l, w],
          [0, w],
          [0, -w],
        ].map(([p, q]) => [a.x - s * p + c * q, a.z - c * p - s * q]);
      },
      binnen = (a, [x, z]) => {
        const dx = x - a.x,
          dz = z - a.z,
          c = Math.cos(a.kijk),
          s = Math.sin(a.kijk);
        return Math.abs(-s * dx - c * dz) < a.maat[0] / 2 && Math.abs(c * dx - s * dz) < a.maat[1] / 2;
      },
      raakt = (a, b) =>
        Math.hypot(a.x - b.x, a.z - b.z) < 9 &&
        (hoeken(a).some((h) => binnen(b, h)) || hoeken(b).some((h) => binnen(a, h))),
      u = { aantal: L.length, botst: [], vast: 0, sprong: 0, routes: {}, dorp: 0, top: 0, ring: 0 };
    let n = 0;
    const was = new Map(),
      vast = new Map();
    for (let t = 0; t < 900; t += dt) {
      V.tik(dt, null, []);
      n++;
      for (const a of L) {
        const o = was.get(a);
        if (a.auto) {
          const d = o ? Math.hypot(a.x - o.x, a.z - o.z) : 0;
          if (d > 40) o.terug = true;
          // zomaar verspringen mag alleen aan de rand, niet tussen Dorpsweg en rotonde
          else if (d > a.v * dt + 0.25 && a.x > -1500 && a.x < 900 && a.z > -1000) {
            u.sprong = Math.max(u.sprong, d);
            if (d > 0.6)
              (u.waar ||= []).push([
                Math.round(t),
                a.nr,
                Math.round(o.x),
                Math.round(-o.z),
                Math.round(a.x),
                Math.round(-a.z),
                o.route?.van + '-' + o.route?.tot,
                a.route?.van + '-' + a.route?.tot,
              ]);
          }
          if (a.route && a.route !== o?.route)
            u.routes[`${a.route.van}-${a.route.tot}`] = 1 + (u.routes[`${a.route.van}-${a.route.tot}`] || 0);
          vast.set(a, a.v < 0.1 && !a.wachtRood ? (vast.get(a) || 0) + dt : 0);
          u.vast = Math.max(u.vast, vast.get(a));
          u.top = Math.max(u.top, a.route && a.z > -300 && a.z < 120 ? a.v : 0);
          const r = Math.hypot(a.x + 1359.4, a.z + 37.95);
          if (r < 16) u.ring = Math.max(u.ring, a.v);
          if (!a.route) u.dorp++;
        }
        was.set(a, { x: a.x, z: a.z, route: a.route });
        for (const b of L)
          if (b.nr > a.nr && a.x < -1250 && raakt(a, b))
            u.botst.push([Math.round(t), a.nr, b.nr, Math.round(a.x), Math.round(-a.z)]);
      }
    }
    u.botsingen = u.botst.length;
    u.botst = u.botst.slice(0, 6);
    u.dorp = +(u.dorp / n).toFixed(1);
    // midden op elk zebrapad staan: men stopt ervoor, niemand rijdt je aan, en daarna rijdt alles weer
    u.zebra = [
      [-1353.6, -60.6],
      [-1367.2, -16.4],
      [-1334, -31.4],
    ].map(([x, z]) => {
      const jij = { x: x + 1.5, z, vx: 0, vz: 0, maat: [0.6, 0.6, 1.8] };
      let raak = 0,
        wacht = new Set();
      for (let t = 0; t < 60; t += dt) {
        V.tik(dt, jij, []);
        if (K.raak(jij.x, jij.z)) raak++;
        for (const a of L) if (a.v < 0.1 && Math.hypot(a.x - x, a.z - z) < 14) wacht.add(a.nr);
      }
      for (let t = 0; t < 60; t += dt) V.tik(dt, null, []);
      return { raak, wacht: wacht.size };
    });
    // een auto die je op de rotonde laat staan houdt het verkeer niet voorgoed tegen
    const uit = new Set(),
      p = { x: -1372.5, z: -37, maat: [4.05, 1.8, 1.3] };
    u.staat = 0;
    for (let t = 0; t < 240; t += dt) {
      V.tik(dt, null, [p]);
      for (const a of L) {
        if (a.route && a.wijk !== undefined) uit.add(a.nr);
        if (a.route && Math.hypot(a.x - p.x, a.z - p.z) < 1.9) u.staat++;
      }
    }
    u.langs = uit.size;
    u.lijnen = rotonde.routes.map((r) => ({ naam: `${r.van}-${r.tot}`, haai: r.haai, Q: r.lijn.Q }));
    return u;
  });
  fs.writeFileSync(path.join(WERK, 'rotonde.json'), JSON.stringify(r.lijnen));
  delete r.lijnen;
  console.log(JSON.stringify(r));
  assert.equal(r.botsingen, 0, 'Auto rijdt door auto heen');
  assert.ok(r.vast < 60, 'Het verkeer staat vast');
  assert.ok(r.sprong < 0.6, 'Een auto verspringt');
  assert.ok(Object.keys(r.routes).length === 6, 'Niet elke route wordt gereden');
  assert.ok(r.top < 15.5 && r.ring < 9, 'Er wordt te hard gereden');
  assert.ok(r.dorp > 2.5, 'De Dorpsweg loopt leeg');
  assert.ok(r.zebra.every((z) => !z.raak) && r.zebra.some((z) => z.wacht), 'Men stopt niet bij het zebrapad');
  assert.ok(r.langs > 0 && !r.staat, 'Een stilstaande auto blokkeert de rotonde');
}
await b.close();
s.stop();
console.log(fouten ? `MISLUKT: ${fouten} fout(en)` : 'goed');
process.exitCode = fouten ? 1 : 0;
