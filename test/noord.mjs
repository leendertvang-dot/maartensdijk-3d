// Het land in het noorden: staat er niets op de weg, komt het pas binnen als je die kant op gaat, en kun je er met de auto
// heen rijden?
//   node test/noord.mjs
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import { gunzipSync } from 'zlib';
import { browser, luister, server, WORTEL } from './gereedschap.mjs';
import { TERREINLAAG, WEGLAAG } from '../src/omgeving.js';
import { Rijdek } from '../src/rijdek.js';

const lees = (n) => fs.readFileSync(path.join(WORTEL, 'public/data', n)),
  dek = new Rijdek(JSON.parse(lees('a27.json')).stroken, [-2284, -2286, 1732, 1730], () => false),
  bomen = gunzipSync(lees('noord_bomen.bin'));
let opweg = 0;
for (let i = 0; i < bomen.length; i += 8) {
  const x = bomen.readInt16LE(i) / 4,
    z = -bomen.readInt16LE(i + 2) / 4;
  assert.ok(-z > 1700 && -z < 5830, 'een boom buiten het vak');
  if (dek.bij(x, z).some((p) => p.d < p.b)) opweg++;
}
assert.ok(bomen.length / 8 > 30000 && bomen.length / 8 < 100000);
assert.equal(opweg, 0, 'er staan bomen op de weg');

// wegwijzers en straatnamen: elke tekst staat in de tekening, en een wegwijzer wijst minstens twee kanten op
const json = (n) => JSON.parse(lees(n)),
  bord = [json('dorp.json'), json('buiten_ding.json'), json('noord_ding.json'), json('wijzers.json')],
  tekst = bord.flatMap((d) => d.namen),
  [breed, hoog] = json('model.json').namen,
  wijs = new Map();
assert.ok(tekst.length <= breed * hoog && tekst.length < 256, 'er past geen tekst meer bij op de borden');
for (const d of bord.slice(1))
  for (const n of ['naambord', 'kombord', 'arm0', 'arm1', 'arm2', 'arm3'])
    for (let i = 0; i < (d[n]?.length || 0); i += 4) {
      const [x, y, r, k] = d[n].slice(i, i + 4);
      assert.ok(tekst[k], 'een bord zonder tekst');
      if (n[0] !== 'a') continue;
      assert.match(tekst[k], / \d+$/);
      wijs.set(x + ',' + y, [...(wijs.get(x + ',' + y) || []), r]);
    }
assert.equal(wijs.size, bord[3].wijzer.length / 4);
for (const [plek, r] of wijs) assert.ok(new Set(r).size > 1, 'een wegwijzer die maar een kant op wijst: ' + plek);

const s = await server(),
  b = await browser(),
  p = await b.newPage({ viewport: { width: 320, height: 180 } }),
  gehaald = [];
luister(p);
p.on('request', (r) => /noord[_a-z]*\.(webp|bin|json)/.test(r.url()) && gehaald.push(r.url()));
await p.goto(`${s.url}test.html?k=midden&b=320&h=180&x=-20&z=6&alles=1&veld=0`);
await p.evaluate(() => window.klaar);
await p.evaluate(() => beeld(-20, 6, 0, 0, 1.68, 2));
assert.deepEqual(gehaald, [], 'in het dorp hoeft het noorden niet opgehaald te worden');
const na = await p.evaluate(async () => {
  const voor = { bomen: M.G.buitenbomen.length, dicht: M.vast(-600, -1800), land: M.land };
  await haalLeven();
  beeld(-266, -2300, -0.4, -0.3, 120, 2);
  await M.noord.bezig;
  const tel = [];
  for (const [x, z, k, h] of [
    [-266, -2300, -0.4, 10],
    [-400, -1900, -0.35, 150],
    [700, -4600, 0.52, 200],
    [900, -4900, 0.7, 160],
    [300, -4000, -0.52, 180],
  ])
    tel.push(beeld(x, z, k, h > 20 ? -0.42 : 0, h, 2).tri);
  return {
    voor,
    aan: M.U.uNoord.value,
    huizen: M.noord.g.children.length,
    zicht: M.noord.g.children.filter((m) => m.visible).length,
    fout: M.R.getContext().getError(),
    tel,
  };
});
console.log(JSON.stringify(na));
assert.equal(gehaald.length, 7);
assert.ok(na.voor.dicht && na.voor.land[3] === 1730);
assert.equal(na.aan, 1);
assert.ok(na.huizen > 20 && na.zicht > 0 && na.fout === 0);
assert.ok(Math.max(...na.tel) < 450000, 'te veel driehoeken');
// van de Tolakkerweg in het dorp met de auto over de weg naar het noorden, en onderweg weet het spel waar je bent
const rit = await p.evaluate(() => {
  const W = M.wegennet,
    begin = W.wegen.find(
      (w) => W.namen[w.naam - 1] === 'Tolakkerweg' && w.s === 0 && w.lang > 150 && !W.inDorp(w.P[0]),
    ),
    [x0, z0] = W.op(begin, begin.lang / 2, 1.5, false),
    STAP = 1.5,
    vrij = (x, z) =>
      M.bodem(x, z) === 1 &&
      [
        [0, 0],
        [0.9, 0],
        [-0.9, 0],
        [0, 0.9],
        [0, -0.9],
      ].every(([a, b]) => !M.vast(x + a, z + b, 0)),
    gezien = new Set(),
    straten = new Set(),
    rij = [[Math.round(x0 / STAP), Math.round(z0 / STAP)]];
  while (rij.length) {
    const [i, j] = rij.pop(),
      k = i * 100000 + j;
    if (gezien.has(k)) continue;
    gezien.add(k);
    if (j * STAP < -1730) straten.add(M.naam(i * STAP, j * STAP));
    for (const [a, b] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ])
      if (vrij((i + a) * STAP, (j + b) * STAP) && vrij((i + a / 2) * STAP, (j + b / 2) * STAP))
        rij.push([i + a, j + b]);
  }
  const { rand } = M.buiten.vlakten[1];
  return {
    straten: [...straten],
    land: M.land,
    ruim: [M.opLand(-600, -1730, 20), M.opLand(-600, -1731, 20), M.opLand(-1500, -1900), M.opLand(2000, -1700, 0)],
    naar: M.naarLand(5000, -7000, 90),
    rand,
    plek: M.wegennet.plekken(-600, -2000, 40, 340, false).length,
    wind: Math.max(...M.wegennet.wegen.map((w) => w.naam)) <= M.wegennet.namen.length,
  };
});
console.log(rit.straten.length, 'straten in het noorden bereikbaar');
for (const n of ['Tolakkerweg', 'Utrechtseweg', 'Vuursche Dreef', 'Dorpsstraat'])
  assert.ok(rit.straten.includes(n), `je kunt niet naar de ${n} rijden`);
assert.deepEqual(rit.land, [-2284, -2286, 2806, 5786]);
assert.deepEqual(rit.ruim, [true, true, false, false]);
assert.deepEqual(rit.naar, [2806 - 90, -5786 + 90]);
assert.ok(rit.plek > 3 && rit.wind, 'er is geen plek voor verkeer');
// elke weg heeft zijn eigen materiaal: rode fietspaden met streepjes, klinkers in Lage Vuursche, zand in het bos
const stof = await p.evaluate(() => {
  const W = M.wegennet,
    bij = (naam, s) => {
      const tel = {};
      for (const w of W.wegen)
        if (w.s === s && (W.namen[w.naam - 1] || '') === naam)
          for (let i = 5; i < w.lang; i += 10) {
            const [x, z] = W.op(w, i, 0, false),
              k = M.buiten.stof(x, z) & 15;
            if (M.opLand(x, z)) tel[k] = (tel[k] || 0) + 1;
          }
      return Object.entries(tel)
        .map(([k, n]) => [+k, n])
        .sort((a, b) => b[1] - a[1]);
    };
  return {
    rood: bij('Koningin Wilhelminaweg', 1),
    weg: bij('Koningin Wilhelminaweg', 0),
    klinker: bij('Dorpsstraat', 0),
  };
});
console.log('gemaakt van', JSON.stringify(stof));
const LAAG = json('dorp.json').lagen,
  naamvan = (k) => LAAG[WEGLAAG[k & 7]];
assert.ok(stof.rood.find(([k]) => naamvan(k) === 'asfalt_rood')?.[1] > 40, 'het fietspad is niet rood');
assert.equal(naamvan(stof.weg[0][0]), 'asfalt');
assert.ok(stof.weg[0][0] & 8, 'een doorgaande weg hoort kantstrepen te hebben');
assert.match(naamvan(stof.klinker[0][0]), /^klinkers/);
// de volgorde van WEG en TERREIN in bouw/wegsoort.py
assert.equal(
  WEGLAAG.map((k) => LAAG[k]).join(),
  'asfalt,asfalt_rood,klinkers_rood,klinkers_grijs,tegels,aarde,grind,beton',
);
assert.equal(
  TERREINLAAG.slice(1)
    .map((k) => LAAG[k] || k)
    .join(),
  'weide,haag,aarde,tegels,klinkers_rood,klinkers_grijs,grind,asfalt,beton,aarde,100,101,102,103',
);
// goten en schoorstenen: van dichtbij wel, van ver niet
const fijn = await p.evaluate(() => {
  const tel = (y) => {
    M.noord.tik({ x: 2580, y, z: -2380 }, 900);
    return M.noord.g.children.filter((m) => m.userData.detail && m.visible).length;
  };
  return [tel(2), tel(600), M.noord.g.children.filter((m) => m.userData.detail).length];
});
console.log('goten en schoorstenen', fijn.join());
assert.ok(fijn[0] > 0 && fijn[0] < 12 && fijn[1] === 0 && fijn[2] > 20);
// bos: in het naaldbos staan vooral dennen, daarbuiten niet, en op de heide ligt heide
const bos = await p.evaluate(() => {
  const land = M.buiten,
    tel = { 11: [0, 0], 12: [0, 0], 13: [0, 0] };
  for (const b of M.G.buitenbomen) {
    const q = tel[land.stof(b.x, b.z) >> 4];
    if (q) q[b.k === 15 || b.k === 7 ? 0 : 1]++;
  }
  // en geen boom staat in een sloot of vijver
  const nat = M.G.buitenbomen.filter((b) => land.soort(b.x, b.z) === 2).length;
  // het pad door het land ten oosten van het dorp: welke soorten er over de breedte liggen
  const soortBijPad = (n) => {
    const t = {};
    for (let x = 270; x < 330; x++) {
      const k = M.buiten.stof(x, -n) >> 4;
      if (k) t[k] = (t[k] || 0) + 1;
    }
    return Object.keys(t).join();
  };
  return {
    tel,
    nat,
    heide: land.stof(-995, -4691) >> 4,
    akker: land.stof(-1329, -1476) >> 4,
    pad: [860, 880, 900, 920, 940].map((n) => soortBijPad(n)),
  };
});
console.log('bos', JSON.stringify(bos));
assert.ok(bos.tel[12][0] > 3 * bos.tel[12][1] && bos.tel[11][0] < bos.tel[11][1]);
assert.deepEqual([bos.heide, bos.akker, bos.nat], [13, 14, 0]);
// een smal erf midden in de polder is een grindpad, geen tuin met klinkers en planten
assert.deepEqual(bos.pad, Array(5).fill('7'));
// onder dichte bomen wennen je ogen aan het donker, net als in het echt, en in het open veld niet
const ogen = await p.evaluate(() => {
  const na = (x, n, g) => {
    for (let i = 0; i < 4; i++) {
      M.teken(x, 1.7, -n, (-g * Math.PI) / 180, 0, 0.03, { fov: 62 });
      M.belichting(0, true);
    }
    return +M.bel.toFixed(2);
  };
  return [na(600, 300, 300), na(-1500, -300, 90)];
});
console.log('ogen in het bos en in het veld', ogen.join());
assert.ok(ogen[0] > 1.5 && ogen[0] <= 2.3 && ogen[1] < 1.3);
// op het spoor ligt ballast, en de rails liggen even hoog als waar de trein op rijdt
const spoor = await p.evaluate(() => {
  const land = M.buiten,
    [x0, y0, x1, y1] = M.I.rand,
    tel = [0, 0],
    u = {};
  for (const l of V.trein.lijn)
    for (let s = 0; s < l.lang; s += 25) {
      l.op(s, 0, u);
      const dorp = u.x > x0 && u.x < x1 && -u.z > y0 && -u.z < y1;
      if (!dorp && land.op(u.x, u.z) && land.soort(u.x, u.z) !== 1) tel[land.stof(u.x, u.z) >> 4 === 7 ? 0 : 1]++;
    }
  return tel;
});
console.log('ballast op het spoor', spoor.join());
assert.ok(spoor[0] > 50 && spoor[1] === 0);
// de bosbodem: elke keer hetzelfde, in het bos en nergens op de weg of in het dorp, en je loopt niet door een stam
const grond = await p.evaluate(() => {
  const B = M.leven.find((q) => q.vakken && q.vak),
    tel = { varen: 0, stam: 0, stronk: 0, tak: 0 },
    plek = {};
  let fout = 0,
    anders = 0,
    door = 0;
  for (const [i0, j0] of [
    [85, -140],
    [-10, 85],
  ])
    for (let i = i0; i < i0 + 24; i++)
      for (let j = j0; j < j0 + 24; j++) {
        const v = B.vak(i, j);
        if (!v) continue;
        B.vakken.delete(i + ',' + j);
        if (JSON.stringify(B.vak(i, j)) !== JSON.stringify(v)) anders++;
        for (const n in tel)
          for (const [x, z] of v[n]) {
            tel[n]++;
            plek[n] ||= [Math.round(x), Math.round(-z)];
            if (![11, 12].includes(M.buiten.stof(x, z) >> 4) || M.bodem(x, z) === 1 || !M.buitenRand(x, z)) fout++;
            if ((n === 'stam' || n === 'stronk') && !B.raak(x, z, 0)) door++;
          }
      }
  // op de zwaarste plek: hoeveel driehoeken het kost
  B.plek = [1e9, 1e9, 0];
  B.bij({ x: 0, y: 1.7, z: 1500 }, 1);
  return { tel, plek, fout, anders, door, driehoeken: B.L.reduce((a, [, s]) => a + (s.n * s.g.index.count) / 3, 0) };
});
console.log('bosbodem', JSON.stringify(grond));
assert.ok(Object.values(grond.tel).every((n) => n > 40) && grond.driehoeken < 55000);
assert.deepEqual([grond.fout, grond.anders, grond.door], [0, 0, 0]);
// koeien en schapen: elke keer hetzelfde, op open gras, niet op de weg of in het hooiland, en je loopt er niet doorheen
const vee = await p.evaluate(() => {
  const W = M.leven.find((q) => q.koeien),
    tel = { koe: 0, schaap: 0, kuier: 0 },
    alle = [];
  let fout = 0,
    anders = 0;
  for (let i = -14; i < 17; i++)
    for (let j = -34; j < 14; j++) {
      const vers = () => (W.vakken.delete(i + ',' + j), W.vak(i, j));
      if (!vers()) continue;
      const kopie = JSON.stringify(W.vak(i, j));
      if (JSON.stringify(vers()) !== kopie) anders++;
      alle.push(...W.vak(i, j));
    }
  for (const d of alle) {
    tel[d.s.nr]++;
    // ook waar een kuierend dier omdraait
    for (const [x, z] of [[d.x, d.z], ...(d.van ? [d.naar] : [])])
      if (M.vast(x, z) || M.buiten.soort(x, z) || M.buiten.stof(x, z) >> 4 || Math.hypot(x - 1, z + 263.7) < 100)
        fout++;
    if (d.van) tel.kuier++;
  }
  // naast een kuierende koe: hij loopt, wacht als je in de weg staat, en in de winter staat hij op stal
  const d = alle.find((d) => d.van && d.s.nr === 'koe'),
    [x0, z0] = d.van,
    tik = (n, x) => {
      for (let k = 0; k < n; k++) {
        M.tijd += 0.1;
        W.bij({ x, y: 1.7, z: d.z }, 1);
      }
      return [d.x, d.z];
    };
  d.t = 0;
  const na = tik(50, x0 + 30),
    ver = Math.hypot(na[0] - x0, na[1] - z0),
    stil = tik(50, d.x + 1),
    raak = !!W.raak(d.x, d.z, 0),
    naast = !!W.raak(d.x + 3, d.z, 0);
  M.jaar = 'winter';
  W.bij({ x: x0, y: 1.7, z: z0 }, 1);
  const stal = W.hier.filter((d) => d.s.nr === 'koe').length;
  M.jaar = 'zomer';
  W.bij({ x: x0, y: 1.7, z: z0 }, 1);
  return {
    tel,
    fout,
    anders,
    ver: +ver.toFixed(2),
    wacht: Math.hypot(stil[0] - na[0], stil[1] - na[1]) < 0.01,
    raak,
    naast,
    stal,
    geluid: W.koeien.length > W.vast,
    loop: Object.values(W.L)[0].o.material.vertexShader.includes('been'),
    wol: W.L.schaap0_0.o.material.fragmentShader.includes('.47,.425,.335'),
  };
});
console.log('weidevee', JSON.stringify(vee));
assert.ok(vee.tel.koe > 300 && vee.tel.schaap > 100 && vee.tel.kuier > 50 && vee.ver > 2 && vee.ver < 3);
assert.deepEqual([vee.fout, vee.anders, vee.stal, vee.naast], [0, 0, 0, false]);
assert.ok(vee.wacht && vee.raak && vee.geluid && vee.loop && vee.wol);
// struiken in de tuinen: genoeg, elke keer op dezelfde plek, en niet op de weg, in een muur of in het dorp
const groen = await p.evaluate(() => {
  const L = [],
    tijd = [];
  let anders = 0;
  // Hollandsche Rading en Lage Vuursche, en een strook langs de rand van het dorp
  for (const [i0, i1, j0, j1] of [
    [-55, -30, -85, -60],
    [115, 135, -130, -110],
    [-75, 38, -24, -14],
  ])
    for (let i = i0; i < i1; i++)
      for (let j = j0; j < j1; j++) {
        const t = performance.now(),
          s = M.G.wild(i, j);
        tijd.push(performance.now() - t);
        if ((i + j) % 9 === 0 && JSON.stringify(s) !== JSON.stringify(M.G.wild(i, j))) anders++;
        L.push(...(s || []));
      }
  tijd.sort((a, b) => a - b);
  return {
    aantal: L.length,
    anders,
    fout: L.filter(([x, z, , , k]) => M.vast(x, z) || M.bodem(x, z) === 1 || !M.buitenRand(x, z) || !M.G.S[k]).length,
    vak: +tijd[Math.floor(tijd.length * 0.95)].toFixed(2),
    ver: M.G.wild(900, 900),
  };
});
console.log('struiken', JSON.stringify(groen));
assert.ok(groen.aantal > 1000 && groen.fout === 0 && groen.anders === 0 && groen.ver === null);
// waar het gras met sprieten ophoudt, mag je geen kring om je heen zien: vlak voor de rand is het even licht als erachter
const kring = await p.evaluate(() => {
  const doek = document.getElementById('doek'),
    { width: b, height: h } = doek,
    plat = Object.assign(document.createElement('canvas'), { width: b, height: h }).getContext('2d', {
      willReadFrequently: true,
    }),
    fov = [M.cam.fov, M.eigenFov];
  M.cam.fov = 60;
  M.eigenFov = true;
  M.cam.updateProjectionMatrix();
  const toon = (aan) => {
    M.G.gras = aan;
    for (const o of M.G.gr) o.visible = aan;
  };
  // hoe licht het is op zoveel meter, met en zonder gras
  const licht = (x, z, kijk) => {
    beeld(x, z, kijk, 0, 1.7, 3);
    plat.drawImage(doek, 0, 0);
    return [16, 25].map((ver) => {
      const rij = Math.round(h / 2 + ((1.7 / ver) * h) / 2 / Math.tan(Math.PI / 6));
      return plat.getImageData(b / 8, rij - 1, b * 0.75, 3).data.reduce((s, v, i) => s + (i % 4 < 3 ? v : 0), 0);
    });
  };
  const uit = [
    [-1500, -600, -90],
    [900, -860, -270],
    [-1300, 1100, -270],
  ].map(([x, z, g]) => {
    const met = licht(x, z, (g * Math.PI) / 180);
    toon(false);
    const zonder = licht(x, z, (g * Math.PI) / 180);
    toon(true);
    return +(met[0] / zonder[0] / (met[1] / zonder[1])).toFixed(3);
  });
  [M.cam.fov, M.eigenFov] = fov;
  M.cam.updateProjectionMatrix();
  return uit;
});
console.log('gras bij de rand tegen de grond erachter', kring.join());
assert.ok(
  kring.every((v) => v > 0.86 && v < 1.08),
  'Je ziet een kring in het gras: ' + kring,
);
// van bovenaf is het gras om je heen even licht als dat verderop, zonder donkere takjes
const boven = await p.evaluate(() => {
  const gl = M.R.getContext();
  return [4, 7, 12].map((h) => {
    M.B.leeg = true;
    for (let i = 0; i < 24; i++) M.teken(-1300, h, 1100, (-40 * Math.PI) / 180, -0.42, 0, { fov: 55 });
    const b = M.b,
      A = new Uint8Array(b * M.h * 4),
      rij = (van, tot) => {
        const L = [];
        for (let y = Math.floor(M.h * van); y < M.h * tot; y++)
          for (let x = Math.floor(b * 0.2); x < b * 0.8; x++) L.push(A[(y * b + x) * 4 + 1]);
        const m = L.reduce((a, c) => a + c) / L.length;
        return [m, Math.sqrt(L.reduce((a, c) => a + (c - m) ** 2, 0) / L.length) / m];
      };
    gl.readPixels(0, 0, b, M.h, gl.RGBA, gl.UNSIGNED_BYTE, A);
    const [om, ruw] = rij(0.02, 0.3),
      [ver] = rij(0.68, 0.76);
    return [+(om / ver).toFixed(3), +ruw.toFixed(3)];
  });
});
console.log('gras van boven: licht tegen verderop, en hoe onrustig', JSON.stringify(boven));
assert.ok(
  boven.every(([licht, ruw]) => licht > 0.86 && licht < 1.15 && ruw < 0.12),
  'Het gras klopt niet van bovenaf: ' + JSON.stringify(boven),
);
// een witgeschilderde muur is wit, ook de voegen: de tekening van rode steen maakte die blauwgroen
const wit = await p.evaluate(() => {
  for (let i = 0; i < 30; i++) M.teken(-791, 1.7, -5795, (-226 * Math.PI) / 180, 0, 0, { fov: 62 });
  const gl = M.R.getContext(),
    [b, h] = [Math.floor(M.b * 0.3), Math.floor(M.h * 0.14)],
    A = new Uint8Array(b * h * 4);
  // het stuk muur boven de ramen
  gl.readPixels(Math.floor(M.b * 0.05), Math.floor(M.h * 0.7), b, h, gl.RGBA, gl.UNSIGNED_BYTE, A);
  let blauw = 0,
    licht = 0;
  for (let i = 0; i < A.length; i += 4) {
    if (A[i + 1] - A[i] > 12) blauw++;
    licht += A[i + 1];
  }
  return [+((4 * blauw) / A.length).toFixed(3), Math.round((4 * licht) / A.length)];
});
console.log('blauwe voegen en licht in een witte muur', wit.join());
assert.ok(wit[0] < 0.02 && wit[1] > 90, 'Een witte muur is niet wit: ' + wit);
// het riet langs een sloot: in de winter staat het er nog, strogeel en zo dicht dat je er amper doorheen kijkt
const riet = await p.evaluate(() => {
  const gl = M.R.getContext(),
    meet = (jaar) => {
      M.seizoen(jaar);
      M.B.leeg = true;
      for (let i = 0; i < 30; i++) M.teken(-1600, 1.7, 300, -Math.PI / 2, -0.17, 0, { fov: 45 });
      const b = M.b,
        A = new Uint8Array(b * M.h * 4);
      gl.readPixels(0, 0, b, M.h, gl.RGBA, gl.UNSIGNED_BYTE, A);
      const kleur = [0, 0, 0];
      let geel = 0,
        n = 0;
      for (let y = Math.floor(M.h * 0.05); y < M.h * 0.6; y++)
        for (let x = Math.floor(b * 0.35); x < b * 0.95; x++, n++) {
          const i = (y * b + x) * 4;
          geel += A[i] > A[i + 2] * 1.3 && A[i] > A[i + 1];
          for (let j = 0; j < 3; j++) kleur[j] += A[i + j];
        }
      return { geel: +(geel / n).toFixed(2), kleur: kleur.map((k) => Math.round(k / n)) };
    },
    uit = { winter: meet('winter'), zomer: meet('zomer') };
  return uit;
});
console.log('riet', JSON.stringify(riet));
assert.ok(
  riet.winter.geel > 0.6 &&
    riet.winter.kleur[0] > riet.winter.kleur[1] * 1.1 &&
    riet.zomer.kleur[0] < riet.zomer.kleur[1] * 1.06,
  'Het riet klopt niet: ' + JSON.stringify(riet),
);
// lukt het ophalen niet, dan blijft de grove foto liggen
const kapot = await p.evaluate(async () => {
  const N = new M.noord.constructor({
    ...M,
    sc: M.sc,
    L: Object.fromEntries(['beeld', 'bin', 'json'].map((k) => [k, () => Promise.reject(1)])),
  });
  N.tik({ x: 0, y: 2, z: -3000 }, 900);
  await N.bezig;
  N.tik({ x: 0, y: 2, z: -3000 }, 900);
  return N.g.children.length + N.klaar;
});
assert.equal(kapot, 0);
await b.close();
s.stop();
console.log('goed');
