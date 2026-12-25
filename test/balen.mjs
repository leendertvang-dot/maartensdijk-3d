// Balen halen zonder beeld: klopt de kraan, loopt de wagen goed mee en lukt een hele rit van het land naar de schuur?
//   node test/balen.mjs
//   VORM=groot                   met de grote trekker
import assert from 'node:assert/strict';
import { dorp, json } from './dorp.mjs';
import { Balen } from '../src/balen.js';
import { KNIK } from '../src/kar.js';
import { Kraan, knik } from '../src/kraan.js';
import { Rit } from '../src/rit.js';
import { laadModel } from '../src/voertuig.js';
import { Lijn } from '../src/weg.js';

const DT = 1 / 60,
  graad = (a) => (a * 180) / Math.PI,
  hoekje = (a) => Math.atan2(Math.sin(a), Math.cos(a)),
  klem = (v, a, b) => Math.max(a, Math.min(b, v)),
  M = dorp(),
  S = { x: 0, z: 0, kijk: 0, t: {}, joy: [0, 0], zet: (x, z, kijk) => Object.assign(S, { x, z, kijk }) },
  R = Object.assign(new Rit({ M, S, kaart: null, naam: () => '' }), { vorm: process.env.VORM || 'klein' }),
  t = await R.haal('trekker'),
  zonderBeeld = { schaduw() {}, bij() {} },
  model = await laadModel(M.L, 'balen'),
  wiel = await laadModel(M.L, 'trekker');
let gezegd = [],
  BL;
/** alle balen terug op hun plek, en de trekker met lege wagen op (x, noord) met zijn neus naar graden (0 = noord) */
function begin(x, y, graden) {
  M.leven = [];
  gezegd = [];
  BL = new Balen(M, { zeg: (...a) => gezegd.push(a) }).begin(model, wiel, zonderBeeld);
  t.motor = true;
  t.toon(true);
  t.zetKar(null);
  t.neerzetten(x, -y, (-graden * Math.PI) / 180);
  BL.koppel(t);
  assert.ok(t.hang(BL.wagen), `De wagen past niet achter de trekker op ${x}, ${y}`);
}
const stap = (dt = DT) => {
    t.tik(dt);
    BL.tik(dt);
  },
  wacht = (tellen, klaar = () => false, dt = DT) => {
    let n = 0;
    for (; n < tellen && !klaar(); n += dt) stap(dt);
    return n;
  },
  zei = (wat) => gezegd.some((z) => z[0] === wat);

// ---- kraan: de punt komt precies waar hij moet zijn, en de cilinders blijven in elkaar zitten ----
{
  const k = json('balen.json').kraan,
    lengte = ([a, b], [c, d]) => Math.hypot(a - c, b - d);
  let fout = 0,
    cil = [9, 0, 9, 0];
  for (let uit = 1.3; uit < new Kraan(k).bereik; uit += 0.1)
    for (let op = 1.7; op < 3.4; op += 0.1) {
      const { giek, arm, schuif } = knik(k, uit, op),
        L = k.arm + schuif,
        [c, s, c2, s2] = [Math.cos(giek), Math.sin(giek), Math.cos(arm), Math.sin(arm)],
        punt = [
          k.schouder[0] + k.giek * c + L * Math.cos(giek + arm),
          k.schouder[1] + k.giek * s + L * Math.sin(giek + arm),
        ],
        [lx, lz] = k.laag[1],
        [hx, hz] = k.hoog[1],
        a = lengte(k.laag[0], [k.schouder[0] + c * lx - s * lz, k.schouder[1] + s * lx + c * lz]),
        b = lengte(k.hoog[0], [k.giek + c2 * hx - s2 * hz, s2 * hx + c2 * hz]);
      fout = Math.max(fout, lengte(punt, [uit, op]));
      cil = [Math.min(cil[0], a), Math.max(cil[1], a), Math.min(cil[2], b), Math.max(cil[3], b)];
    }
  console.log('kraan zit er', (fout * 1000).toFixed(1), 'mm naast, cilinders', cil.map((v) => v.toFixed(2)).join(' '));
  assert.ok(fout < 0.005, 'De kraan komt niet waar hij moet zijn');
}

// ---- elke baal ligt vrij, en stapels zijn af ----
begin(-37, -66, 198);
for (const b of BL.L) {
  const plek = `${b.p.x.toFixed(1)}, ${(-b.p.z).toFixed(1)}`;
  if (b.laag) assert.equal(b.steunt.length, 2, 'Een baal in een stapel hangt in de lucht: ' + plek);
  else assert.ok(BL.staatVrij(b, b.p.x, b.p.z), 'Een baal ligt tegen een muur, boom of sloot: ' + plek);
}

// ---- sturen met de wagen erachter, op een leeg veld zonder muren ----
{
  const { vast, hinder } = M;
  M.vast = () => false;
  M.hinder = () => null;
  const w = BL.wagen,
    // toetsen vast, en dan kijken hoe de trekker en de wagen staan
    rijd = (tellen, stuur, vooruit) => {
      let meest = 0;
      for (let i = 0; i < tellen / DT; i++) {
        t.in.stuur = stuur;
        t.in.gas = vooruit ? 0.6 : 0;
        t.in.rem = vooruit ? 0 : 1;
        stap();
        meest = Math.max(meest, Math.abs(hoekje(t.kijk - w.kijk)));
      }
      return meest;
    },
    schoon = () => {
      t.neerzetten(-37, 66, 0);
      t.v = 0;
    };
  schoon();
  const recht = rijd(10, 0, false);
  assert.ok(graad(recht) < 1 && w.z > 66 + 20, 'Recht achteruit gaat niet recht');
  for (const kant of [-1, 1]) {
    schoon();
    const x = w.x,
      meest = rijd(5, kant, false);
    console.log('achteruit', kant < 0 ? 'links' : 'rechts', (w.x - x).toFixed(1), 'm, knik', graad(meest).toFixed(0));
    assert.ok((w.x - x) * kant > 3, 'Achteruit gaat de wagen niet de kant op die je stuurt');
    assert.ok(meest < KNIK, 'De wagen klapt dubbel');
    rijd(6, 0, false);
    assert.ok(Math.abs(graad(hoekje(t.kijk - w.kijk))) < 6, 'De wagen komt achteruit niet weer recht');
  }
  schoon();
  const bocht = rijd(25, 1, true);
  console.log('vooruit helemaal om, knik', graad(bocht).toFixed(0));
  assert.ok(bocht < KNIK + 0.13, 'In een krappe bocht draait de dissel in het wiel');
  Object.assign(M, { vast, hinder });
}

// ---- een hele rit: laden in het weiland, over de Dorpsweg naar de groene schuur, en daar kiepen ----
/** rijdt langs punten [x, noord]; op(t) mag onderweg stoppen. Geeft hoe vaak hij iets raakte, of niets als hij vastzit */
function langs(P, snelheid, onderweg = () => {}) {
  const L = new Lijn(
    P.map(([x, y]) => [x, -y]),
    0.5,
    30,
  );
  let s = 0,
    stil = 0,
    geraakt = 0,
    was = false;
  for (let n = 0; n < 400 / DT; n++) {
    let beste = [1e9, s];
    for (let q = s; q < Math.min(L.lang, s + 4); q += 0.25) {
      const p = L.op(q),
        d = Math.hypot(p.x - t.x, p.z - t.z);
      if (d < beste[0]) beste = [d, q];
    }
    s = beste[1];
    if (s > L.lang - 1.2) return geraakt;
    // naar een punt een stukje verderop sturen
    const p = L.op(Math.min(L.lang, s + 3.6)),
      dx = p.x - t.x,
      dz = p.z - t.z,
      naast = hoekje(Math.atan2(-dx, -dz) - t.kijk),
      hoek = Math.atan((2 * 2.45 * Math.sin(naast)) / Math.max(Math.hypot(dx, dz), 2)),
      vol = 0.72 / (1 + (Math.abs(t.v) / 11) ** 1.35),
      wil = onderweg() ? 0 : snelheid;
    t.in.stuur += klem(klem(-hoek / vol, -1, 1) - t.in.stuur, -5 * DT, 5 * DT);
    t.in.gas = t.v < wil ? 0.7 : 0;
    t.in.rem = t.v > wil + 0.4 ? 0.5 : 0;
    const { x, z } = t;
    stap();
    stil = wil && Math.hypot(t.x - x, t.z - z) < 0.002 ? stil + DT : 0;
    if (stil > 3) return null;
    if (t.schok > 0.02 && !was) geraakt++;
    was = t.schok > 0.02;
  }
  return null;
}
begin(-34, -64, 198);
{
  const LAND = [
      [-34, -64],
      [-36.3, -71.3],
      [-40.9, -85.6],
      [-45.6, -99.8],
      [-50.3, -114],
      [-55, -128.3],
      [-59.7, -142.6],
      [-63, -154],
      [-62, -165],
      [-54, -171],
      [-45, -167],
      [-39, -153],
      [-33, -134],
      [-26, -112],
      [-19, -90],
      [-20, -73],
      [-28, -64],
      [-37, -57],
      [-40.6, -47],
    ],
    WEG = [
      [-40.6, -47],
      [-42, -38],
      [-45.6, -29],
      [-44.8, -20],
      [-43.9, -13],
      [-43.4, -6],
      [-43.3, 2],
      [-42.5, 10],
      [-38, 22],
      [-34.6, 30],
      [-34.2, 33.6],
      [-37.5, 37.2],
      [-44, 40],
      [-52, 41.8],
      [-60, 43.6],
      [-67, 46.5],
      [-71, 53],
      [-69.5, 62],
      [-67, 71],
    ];
  // langs de balen rijden, stoppen zodra er een binnen bereik is en laden tot er niets meer ligt
  let tijd = 0,
    stops = 0,
    dicht = 0;
  const laad = () => {
    tijd += DT;
    if (BL.laadt || BL.bezig) return true;
    dicht = BL.bereik && !BL.vol ? dicht + DT : 0;
    if (dicht && Math.abs(t.v) < 0.4) {
      stops++;
      BL.laden();
    }
    return !!dicht;
  };
  const land = langs(LAND, 2.6, laad);
  console.log('geladen', BL.aantal, 'balen in', stops, 'keer stoppen,', tijd.toFixed(0), 's');
  assert.notEqual(land, null, 'De trekker komt vast te zitten in het weiland');
  assert.equal(BL.aantal, 8, 'De wagen komt niet vol');
  assert.ok(zei('vol'), 'Je krijgt niet te horen dat de wagen vol is');
  for (const b of BL.vakken) assert.ok(b.waar === 'kar' && Math.hypot(b.p.x - BL.wagen.x, b.p.z - BL.wagen.z) < 3.5);
  const weg = langs(WEG, 2.6);
  assert.notEqual(weg, null, 'Met een volle wagen kom je niet bij de schuur');
  assert.ok(weg < 3, `Onderweg naar de schuur raakt hij ${weg} keer iets`);
  for (const k in t.in) t.in[k] = 0;
  wacht(3, () => ((t.in.rem = t.v > 0.35 ? 1 : 0), Math.abs(t.v) < 0.1));
  t.in.rem = 0;
  const lading = [...BL.vakken];
  BL.lossen();
  const n = wacht(30, () => BL.wagen.rustig && lading.every((b) => b.waar === 'ligt'));
  console.log('gelost in', n.toFixed(0), 's:', JSON.stringify(gezegd.at(-1)));
  assert.equal(BL.aantal, 0, 'De wagen komt niet leeg');
  assert.deepEqual(gezegd.at(-1), ['binnen', 8, BL.L.filter((b) => b.groep === 'land').length - 8]);
  for (const b of lading) assert.ok(BL.staatVrij(b, b.p.x, b.p.z), 'Een baal rolt in een muur');
  for (const a of lading)
    for (const b of lading)
      if (a.i < b.i) assert.ok(Math.hypot(a.p.x - b.p.x, a.p.z - b.p.z) > 0.95, 'Twee balen liggen in elkaar');
}

// ---- op een trage computer gaat het even snel ----
{
  const duur = [1 / 60, 1 / 4].map((dt) => {
    begin(-37.5, -75, 198);
    wacht(20, () => !!BL.bereik, dt);
    BL.laden();
    const laden = wacht(60, () => !BL.laadt && !BL.bezig && BL.wagen.kraan.rust, dt),
      n = BL.aantal;
    BL.lossen();
    const lossen = wacht(60, () => BL.wagen.rustig && BL.L.every((b) => b.waar === 'ligt'), dt);
    assert.ok(n > 0 && !BL.aantal, `Laden en lossen lukt niet met stappen van ${dt} s`);
    return [n, laden, lossen];
  });
  console.log(
    'laden en lossen bij 60 en 4 beelden per seconde',
    duur.map((d) => d.map((v) => +v.toFixed(1)).join(' ')),
  );
  assert.equal(duur[0][0], duur[1][0]);
  for (const i of [1, 2]) assert.ok(Math.abs(duur[0][i] - duur[1][i]) < 2.5, 'Op een trage computer duurt het langer');
}

// ---- wegrijden terwijl de kraan nog reikt: de baal blijft liggen en het vak is weer vrij ----
begin(-37.5, -75, 198);
wacht(20, () => !!BL.bereik);
BL.laden();
wacht(0.6);
assert.ok(BL.bezig, 'De kraan begint niet');
t.in.gas = 1;
wacht(3);
t.in.gas = 0;
assert.ok(zei('weggereden') && !BL.bezig && BL.vakken.every((b) => !b), 'De kraan laat niet los bij wegrijden');

// ---- een losse baal rolt voor de trekker uit, ook zonder wagen; de trekker rijdt er niet doorheen ----
for (const dt of [1 / 60, 1 / 4]) {
  begin(-37.5, -75, 198);
  BL.koppel(null);
  t.zetKar(null);
  const b = BL.L[8],
    k = Math.atan2(-(b.p.x + 40), -(b.p.z - 60));
  t.neerzetten(b.p.x + Math.sin(k) * 7, b.p.z + Math.cos(k) * 7, k);
  t.v = 0;
  const van = b.p.clone();
  let diep = 9;
  t.in.gas = 0.6;
  for (let i = 0; i < 9 / dt; i++) {
    stap(dt);
    const v = -(b.p.x - t.x) * Math.sin(t.kijk) - (b.p.z - t.z) * Math.cos(t.kijk),
      o = Math.abs((b.p.x - t.x) * Math.cos(t.kijk) - (b.p.z - t.z) * Math.sin(t.kijk));
    if (o < 0.8) diep = Math.min(diep, v);
  }
  t.in.gas = 0;
  console.log('baal', b.p.distanceTo(van).toFixed(1), 'm vooruit geduwd');
  assert.ok(b.p.distanceTo(van) > 4, 'De trekker duwt de baal niet weg');
  assert.ok(diep > 2.2, 'De trekker rijdt door de baal heen');
}

// ---- wild rondrijden met een volle wagen: nooit in een muur en altijd weer weg te krijgen ----
{
  const [x0, y0, x1, y1] = M.I.rand;
  let g = 7;
  const kans = () => (g = (g * 16807) % 2147483647) / 2147483647,
    u = { ritten: 0, muur: 0, wagen: 0, vast: 0, geen: 0, knik: 0 };
  begin(-34, -64, 198);
  for (let i = 0; i < 8; i++) {
    const b = BL.L[i];
    BL.vakken[i] = b;
    b.vak = i;
    b.zet('kar');
  }
  const w = BL.wagen;
  for (let rit = 0; rit < 60; rit++) {
    const p = R.wegplek(x0 + 100 + kans() * (x1 - x0 - 200), -(y0 + 100 + kans() * (y1 - y0 - 200)), kans() * 6, t);
    if (!p) {
      u.geen++;
      continue;
    }
    t.neerzetten(...p);
    u.ritten++;
    let ver = 0;
    const rijd = (gas, rem, stuur) => {
      t.in.stuur += klem(stuur - t.in.stuur, -0.15, 0.15);
      Object.assign(t.in, { gas, rem });
      stap(1 / 30);
      if (M.vast(t.x, t.z)) u.muur++;
      if (w.kar.raakt(w.kar.q).length) u.wagen++;
      u.knik = Math.max(u.knik, Math.abs(hoekje(t.kijk - w.kijk)));
      ver = Math.max(ver, Math.hypot(t.x - p[0], t.z - p[1]));
    };
    for (let j = 0, gas = 1, stuur = 0; j < 300; j++) {
      if (j % 34 === 0) {
        stuur = Math.round(kans() * 2) - 1;
        gas = kans() < 0.85 ? 1 : 0;
      }
      rijd(gas, 1 - gas, stuur);
    }
    // sta je klem, dan kom je er met steken weer uit
    for (let j = 0; j < 1080 && ver < 3; j++) {
      const k = Math.floor(j / 90) % 6,
        gas = k % 2;
      rijd(gas, 1 - gas, [0, 0, -1, 1, 1, -1][k]);
    }
    if (ver < 3) u.vast++;
  }
  console.log('wild gereden', JSON.stringify({ ...u, knik: Math.round(graad(u.knik)) }));
  assert.ok(!u.muur && !u.wagen, 'De trekker of de wagen staat in een muur');
  // heel af en toe rijdt hij zich dwars in een hoek; dan koppel je af. Vaker mag het niet gebeuren
  assert.ok(u.vast < 2 && !u.geen, 'De trekker met wagen komt niet weg');
  assert.ok(u.knik < KNIK + 0.13, 'De wagen klapt dubbel');
}
console.log('balen halen klopt');
