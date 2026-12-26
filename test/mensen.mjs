// Mensen op straat, zonder beeld: blijven ze op de stoep, wachten ze voor auto's en gaan ze voor je opzij?
//   node test/mensen.mjs
//   node test/mensen.mjs beeld   maakt ook werk/mensen_*.jpg
import assert from 'node:assert/strict';
import { dorp, json } from './dorp.mjs';
import { Wandelaars, Wandelnet } from '../src/wandelaars.js';

const M = dorp(),
  net = new Wandelnet(json('lopen.json')),
  DT = 1 / 20;
let zaad = 11;
const toeval = () => (zaad = (zaad * 16807) % 2147483647) / 2147483647,
  vast = (x, z) => M.vast(x, z),
  mm = (n) => Math.round(n * 1000) / 1000;

// ---- het net ----
{
  let fout = 0,
    n = 0,
    lang = 0;
  for (const l of net.L) {
    lang += l.lang;
    assert.ok(l.lang > 0.1 && l.p.length > 1);
    for (let s = 0; s <= l.lang; s += 0.5) {
      const [x, z] = net.op(l, s);
      n++;
      fout += vast(x, z);
    }
  }
  assert.ok(lang > 20000, 'Te weinig stoep: ' + lang);
  assert.ok(fout / n < 0.004, `${fout} van de ${n} punten zitten in een muur, heg of paal`);
  console.log(`${Math.round(lang / 100) / 10} km stoep, ${fout} van ${n} punten staan in iets`);
}

// ---- een kwartier in vijf straten ----
let over = 0,
  gestaan = 0;
for (const [naam, x, y] of [
  ['Maertensplein', -572, -302],
  ['Molenweg', -450, -221],
  ['Nachtegaallaan', -703, -118],
  ['Dorpsweg', -20, -6],
  ['Tolakkerweg', -1342, 70],
]) {
  const W = new Wandelaars(net, 18, vast, toeval),
    oog = { x, z: -y },
    kijk = { x: 0, z: -1 };
  let binnen = 0,
    n = 0,
    ver = 0,
    hard = 0,
    draai = 0,
    was = new Map();
  for (let i = 0; i < 180 / DT; i++) {
    W.tik(DT, oog, kijk, null, []);
    for (const g of W.G) {
      if (g.weg) {
        for (const p of g.L) was.delete(p);
        continue;
      }
      if (g.l.over) over++;
      if (g.stil) gestaan++;
      for (const p of g.L) {
        const o = was.get(p),
          [lx, lz] = net.op(g.l, g.s);
        n++;
        binnen += vast(p.x, p.z);
        ver = Math.max(ver, Math.hypot(p.x - lx, p.z - lz));
        if (o) {
          hard = Math.max(hard, Math.hypot(p.x - o[0], p.z - o[1]) / DT);
          draai = Math.max(draai, Math.abs(Math.atan2(Math.sin(p.kijk - o[2]), Math.cos(p.kijk - o[2]))) / DT);
        }
        was.set(p, [p.x, p.z, p.kijk]);
      }
    }
  }
  const er = W.mensen.length;
  console.log(naam, { er, 'in iets': mm(binnen / n), ver: mm(ver), hard: mm(hard), draai: mm(draai) });
  assert.ok(
    er >= (naam === 'Tolakkerweg' || naam === 'Dorpsweg' ? 3 : 10),
    `Bijna niemand op straat bij ${naam}: ${er}`,
  );
  assert.ok(binnen / n < 0.01, `Mensen lopen door muren bij ${naam}`);
  assert.ok(ver < 2.2, `Iemand is de weg kwijt bij ${naam}: ${ver}`);
  assert.ok(hard < 3, `Iemand schiet vooruit bij ${naam}: ${hard} m/s`);
  assert.ok(draai <= 4.01);
}
assert.ok(over > 200, 'Niemand steekt over');
assert.ok(gestaan > 200, 'Niemand staat ooit stil');

// ---- oversteken: niet als er een auto aankomt, wel als hij voorbij is ----
{
  const l = net.L.find((q) => q.over && q.lang > 6),
    [x, z] = net.op(l, l.lang / 2),
    W = new Wandelaars(net, 1, vast, toeval);
  assert.ok(W.vrij(l, []));
  assert.ok(!W.vrij(l, [{ x: x + 30, z, vx: -11, vz: 0 }]), 'Steekt over voor een auto');
  assert.ok(W.vrij(l, [{ x: x + 30, z, vx: 11, vz: 0 }]), 'Wacht op een auto die wegrijdt');
  assert.ok(W.vrij(l, [{ x: x + 90, z, vx: -11, vz: 0 }]));
  // en ook echt: iemand loopt naar de rand, wacht zolang er verkeer komt, en gaat daarna
  const [van] = net.bij[l.a].filter((q) => !q.over);
  const g = W.G[0];
  Object.assign(g, { weg: false, l: van, heen: van.b === l.a ? 1 : -1, tempo: 1.3, v: 1, stil: 0, straks: 1e9 });
  g.s = g.heen > 0 ? van.lang - 3 : 3;
  g.volgende = { l, heen: 1 };
  W.plaats(g, 0);
  const kom = [{ x: x + 25, z, vx: -11, vz: 0 }];
  for (let i = 0; i < 8 / DT; i++) W.loop(g, DT, null, kom);
  assert.equal(g.l, van, 'Loopt zo de weg op');
  assert.ok(g.v < 0.05);
  for (let i = 0; i < 3 / DT; i++) W.loop(g, DT, null, []);
  assert.equal(g.l, l, 'Blijft staan als de weg vrij is');
}

// ---- jij komt eraan: te voet gaan ze een stapje opzij, voor een auto op de stoep springen ze weg ----
for (const [wat, maat, vaart, minst] of [
  ['te voet', [0.6, 0.6, 1.8], 1.4, 0.42],
  ['met de auto', [4.5, 2, 1.3], 5, 1.25],
]) {
  let raak = 0,
    keer = 0;
  for (const l of net.L.filter((q) => !q.over && q.lang > 22 && q.p.length === 2 && q.breed > 0.7)) {
    const W = new Wandelaars(net, 1, vast, toeval),
      g = W.G[0],
      [ex, ez, dx, dz] = net.op(l, l.lang);
    Object.assign(g, { weg: false, l, heen: 1, s: 1, tempo: 1.2, v: 1.2, stil: 0, straks: 1e9 });
    W.plaats(g, 0);
    let dicht = 99;
    // tussen twee schuttingen kan niemand opzij
    const plek = [1, -1].some((k) => {
      for (let s = 1; s < l.lang; s += 0.5) {
        const [x, z] = net.op(l, s);
        for (const d of [0.4, 0.8, 1.2, 1.6, 1.9]) if (vast(x - dz * d * k, z + dx * d * k)) return false;
      }
      return true;
    });
    if (!plek) continue;
    for (let t = 0; t < (l.lang - 2) / vaart; t += DT) {
      const jij = { x: ex - dx * vaart * t, z: ez - dz * vaart * t, vx: -dx * vaart, vz: -dz * vaart, maat };
      W.loop(g, DT, jij, []);
      for (const p of g.L) {
        // hoe ver opzij is hij op het moment dat je langskomt?
        const langs = (p.x - jij.x) * dx + (p.z - jij.z) * dz;
        if (Math.abs(langs) < maat[0] / 2) dicht = Math.min(dicht, Math.abs((p.x - jij.x) * dz - (p.z - jij.z) * dx));
      }
    }
    if (dicht === 99) continue;
    keer++;
    raak += dicht < minst;
  }
  console.log(`${wat}: ${raak} van de ${keer} keer te dichtbij`);
  assert.ok(keer > 15 && raak / keer < 0.05, `Ze gaan ${wat} niet opzij`);
}

if (process.argv[2] === 'beeld') {
  const { browser, server, WERK } = await import('./gereedschap.mjs'),
    fs = await import('fs'),
    s = await server(),
    b = await browser(),
    p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  await p.addInitScript(() => {
    window.requestAnimationFrame = () => 0;
    localStorage.setItem('md_kw', '"midden"');
  });
  await p.goto(s.url + '#-572,-302,14');
  await p.waitForFunction(() => window.__md?.V?.klaar, null, { timeout: 80000, polling: 100 });
  for (const [i, om] of [0.5, 2.6].entries()) {
    const u = await p.evaluate((om) => {
      const { M, V } = __md;
      M.cam.position.set(-572, 1.7, 302);
      for (let i = 0; i < 300; i++) V.wandel(0.05, null);
      const q = V.mensen.G.find((g) => g.hond && !g.weg).L[0],
        k = q.kijk + om;
      for (let i = 0; i < 6; i++)
        M.teken(q.x + Math.sin(k) * 3.4, 1.5, q.z + Math.cos(k) * 3.4, k, -0.13, 0.03, { fov: 52 });
      M.R.getContext().finish();
      return document.querySelector('canvas').toDataURL('image/jpeg', 0.92);
    }, om);
    fs.writeFileSync(`${WERK}/mensen_${i}.jpg`, Buffer.from(u.split(',')[1], 'base64'));
  }
  await b.close();
  s.stop();
}
console.log('goed');
