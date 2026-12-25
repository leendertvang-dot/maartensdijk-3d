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
// Een vaste toevalsreeks, al voor het laden: zo is de uitslag elke keer gelijk en kun je een fout opnieuw naspelen.
// Met ZAAD=2 speel je iets anders. Zaad 6 liep vroeger vast in het vierde kwartier.
await p.addInitScript(
  (zaad) => {
    let q = zaad * 7919;
    Math.random = () => (q = (q * 48271) % 2147483647) / 2147483647;
  },
  +(process.env.ZAAD || 6),
);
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
    // wachten tot er een fietser oversteekt, en tot de trekker op de rotonde rijdt
    ['fiets', 'a.fiets && a.route?.over && a.s > a.route.over + 2 && a.s < a.route.over + 9', -1322, 24, 300, -4, 2.2],
    ['fietspad', "a.fiets && a.route?.tot === 'dorp' && a.x > -1356 && a.x < -1349", -1343, 24, 235, -6, 2],
    ['trekker', 'a.trekker && Math.hypot(a.x + 1359, a.z + 38) < 15', -1385, 18, 40, -6, 3.5],
  ];
  for (const [naam, tijd, x, y, g, h, oog] of B) {
    if (process.argv[3] && !process.argv[3].split(',').includes(naam)) continue;
    const r = await p.evaluate(
      ([tijd, x, y, g, h, oog]) => {
        const klaar = typeof tijd === 'string' && new Function('a', 'return ' + tijd);
        for (let t = 0; klaar ? t < 900 && !V.verkeer.L.some(klaar) : t < tijd; t += 0.05) V.tik(0.05, null, []);
        const u = straatbeeld([x, -y, (-g * Math.PI) / 180, (h * Math.PI) / 180, oog], 14);
        return { ...u, jpg: document.getElementById('doek').toDataURL('image/jpeg', 0.92) };
      },
      [tijd, x, y, g, h, oog],
    );
    fs.writeFileSync(path.join(WERK, `rotonde_${naam}.jpg`), Buffer.from(r.jpg.split(',')[1], 'base64'));
    console.log(naam, r.tri, 'driehoeken', r.calls, 'opdrachten');
  }
} else {
  // zes kwartieren achter elkaar: nergens mag het verkeer elkaar blijven tegenhouden
  const lang = await p.evaluate(() => {
    const u = [];
    for (let k = 0; k < 6; k++) {
      const vast = new Map();
      let langst = [0];
      for (let t = 0; t < 900; t += 0.05) {
        V.tik(0.05, null, []);
        for (const a of V.verkeer.L) {
          const w = a.v < 0.1 && !a.wachtRood ? (vast.get(a) || 0) + 0.05 : 0;
          vast.set(a, w);
          if (w > langst[0]) langst = [Math.round(w), a.nr, Math.round(a.x), Math.round(-a.z), Math.round(t)];
        }
      }
      u.push(langst);
    }
    return u;
  });
  console.log('langst stil per kwartier [tellen, nummer, x, y, tijd]', JSON.stringify(lang));
  assert.ok(
    lang.every((l) => l[0] < 40),
    'Het verkeer houdt elkaar tegen',
  );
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
      u = {
        aantal: L.length,
        botst: [],
        vast: 0,
        sprong: 0,
        routes: {},
        dorp: 0,
        top: 0,
        ring: 0,
        rand: 1e9,
        hap: 0,
        traag: 0,
        door: {},
      };
    let n = 0;
    const was = new Map(),
      vast = new Map(),
      weg = new Map(),
      door = new Map();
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
      }
      // fietsers, trekker en kipper: nergens verspringen, en pas uit beeld gaan ver van de rotonde
      for (const a of K.stukken) {
        if (a.auto) continue;
        const o = weg.get(a),
          d = o ? Math.hypot(a.x - o.x, a.z - o.z) : 0;
        if (d > 40) (weg.set(a, null), (u.rand = Math.min(u.rand, Math.hypot(o.x + 1359.4, o.z + 37.95))));
        else if (d > (a.v || 0) * dt + 0.25 && a.x < 900 && a.z > -1000) {
          u.hap = Math.max(u.hap, d);
          (u.happen ||= []).push([Math.round(t), a.nr, +d.toFixed(2), Math.round(a.x), Math.round(-a.z)]);
        }
        weg.set(a, { x: a.x, z: a.z });
      }
      for (const a of L) {
        if (a.auto) continue;
        const r = a.route,
          stil = a.v < 0.1 && !a.wachtRood ? (vast.get(a) || 0) + dt : 0;
        vast.set(a, stil);
        u.traag = Math.max(u.traag, stil);
        if (r && r !== door.get(a)) u.door[a.nr] = [...(u.door[a.nr] || []), `${r.van}-${r.tot}`];
        door.set(a, r);
      }
      // de trekker en zijn kipper tellen als twee stukken
      const stukken = K.stukken;
      for (const a of stukken)
        for (const b of stukken) {
          const nr = [a, b].map((q) => q.nr);
          if (nr[1] <= nr[0] || (nr[0] === 22 && nr[1] === 23) || a.x > -1250) continue;
          if (raakt(a, b)) u.botst.push([Math.round(t), ...nr, Math.round(a.x), Math.round(-a.z)]);
        }
    }
    u.botsingen = u.botst.length;
    u.botst = u.botst.slice(0, 6);
    u.happen = u.happen?.slice(0, 8);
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
    // pas neerzetten als daar niemand rijdt of eraan komt, anders zit er een auto in vast
    const vrij = () => K.stukken.every((a) => Math.hypot(a.x - p.x, a.z - p.z) > 24);
    for (u.neer = 0; !vrij() && u.neer < 300; u.neer += dt) V.tik(dt, null, []);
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
  assert.ok(r.hap < 0.5, `Fietser of trekker verspringt ${r.hap.toFixed(1)} m`);
  assert.ok(r.rand > 90, `Fietser of trekker verdwijnt op ${r.rand.toFixed(0)} m van de rotonde`);
  assert.ok(r.traag < 40, `Fietser of trekker staat ${r.traag.toFixed(0)} tellen vast`);
  assert.ok(Object.keys(r.door).length >= 4, 'Te weinig fietsers en trekkers rijden door');
  assert.ok(r.dorp > 2.5, 'De Dorpsweg loopt leeg');
  assert.ok(r.zebra.every((z) => !z.raak) && r.zebra.some((z) => z.wacht), 'Men stopt niet bij het zebrapad');
  assert.ok(r.neer < 300, 'De plek voor de stilstaande auto komt niet vrij');
  assert.ok(r.langs > 0 && !r.staat, 'Een stilstaande auto blokkeert de rotonde');
}
await b.close();
s.stop();
console.log(fouten ? `MISLUKT: ${fouten} fout(en)` : 'goed');
process.exitCode = fouten ? 1 : 0;
