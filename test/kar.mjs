// Balen ophalen: rekent eerst de aanhanger, de kraan en de rollende balen na zonder beeld, en rijdt daarna alle balen binnen.
//   node test/kar.mjs          met "beeld" erachter komen er beelden in werk/kar_*.jpg
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { achter, hoekje, stuurGrens, stuurTerug, volg } from '../src/aanhanger.js';
import { Balen, STRAAL } from '../src/balen.js';
import { Kraan } from '../src/kraan.js';
import { browser, luister, server, WERK, WORTEL } from './gereedschap.mjs';

const model = JSON.parse(fs.readFileSync(path.join(WORTEL, 'public/data/kar.json'), 'utf8')),
  maat = { basis: 2.45, haak: 2.175, lang: model.dissel, knik: 1.15 },
  UIT = 0.72,
  dt = 1 / 60,
  graad = 180 / Math.PI;

// ---- 1. de aanhanger ----
/** rijdt een tijd met een vaste snelheid; wiel(knik, v) geeft de stand van de voorwielen. Geeft de knik per tel, in graden */
function rij(v, tijd, knik, wiel) {
  let [x, z, k, w] = [0, 0, 0, 0];
  const uit = [];
  let [hx, hz] = achter(x, z, k, maat.haak),
    [ax, az] = achter(hx, hz, knik, maat.lang),
    kar = { x: ax, z: az, kijk: knik };
  for (let i = 0; i < tijd / dt; i++) {
    const nu = hoekje(kar.kijk - k);
    w += Math.max(-2.5 * dt, Math.min(2.5 * dt, Math.max(-UIT, Math.min(UIT, wiel(nu, v))) - w));
    k += ((v * Math.tan(w)) / maat.basis) * dt;
    x -= Math.sin(k) * v * dt;
    z -= Math.cos(k) * v * dt;
    [hx, hz] = achter(x, z, k, maat.haak);
    kar = volg(kar, hx, hz, maat.lang);
    if (i % 60 === 59) uit.push(hoekje(kar.kijk - k) * graad);
  }
  return uit;
}
for (const v of [-0.6, -1.5, -2.8]) {
  // recht achteruit met een knik erin: hij trekt recht in plaats van dicht te klappen
  const recht = rij(v, 14, 0.5, (k) => stuurTerug(k, 0, v, maat));
  assert.ok(Math.abs(recht.at(-1)) < 1.5, `achteruit met ${v} m/s trekt hij niet recht: ${recht.at(-1).toFixed(1)}`);
  // en met het stuur om blijft hij in de bocht die je wilt
  const bocht = rij(v, 14, 0, (k) => stuurTerug(k, 0.6, v, maat));
  assert.ok(Math.abs(bocht.at(-1) - 0.6 * graad) < 3, `achteruit in de bocht: knik ${bocht.at(-1).toFixed(0)} graden`);
  assert.ok(Math.max(...bocht) < 40, 'achteruit klapt hij dicht');
}
for (const kant of [1, -1]) {
  const vol = rij(3, 12, 0, (k, v) => {
    const [rechts, links] = stuurGrens(k, v, maat);
    return Math.max(rechts, Math.min(links, kant * UIT));
  });
  assert.ok(Math.max(...vol.map(Math.abs)) < 1.2 * graad, `vooruit klapt hij dicht: ${vol.map((q) => q.toFixed(0))}`);
  assert.ok(Math.abs(vol.at(-1)) > 35, 'vooruit kan hij geen krappe bocht maken');
}
assert.ok(Math.abs(rij(4, 8, 0.8, () => 0).at(-1)) < 1, 'vooruit trekt de kar niet recht');
console.log('aanhanger goed');

// ---- 2. de kraan ----
/** laadt een baal van (f, l) naast de kar op een plek; geeft hoe lang dat duurde */
function laad(kraan, f, l, draai, plek, vol) {
  const b = {},
    { vloer, x1, half } = model.bak,
    lading = vol.map(([p, q]) => [p, q, vloer + STRAAL]);
  let t = 0,
    gelegd = false;
  kraan.opPak = () => (b.vast = true);
  kraan.opLeg = () => (gelegd = true);
  kraan.pak(b, plek);
  const rust = { plek: model.sleuf[0].at(-1) && [model.sleuf[0].at(-1), model.sleuf[1][0]], vol: true };
  while (t < 14 && !(gelegd && kraan.fase === 'rust')) {
    kraan.tik(dt, { baal: [f, l, STRAAL - 0.03, draai], vol: vol.length > 0, rust, opzij: false });
    t += dt;
    const { w, r, z } = kraan.s,
      [pf, pl, pz] = kraan.pols;
    assert.ok([w, r, z].every(Number.isFinite), 'de kraan rekent zich stuk');
    assert.ok(Math.abs(w) < 2.7, `de kraan zwaait over de trekker: ${w.toFixed(2)}`);
    // armen lang genoeg, en de elleboog knikt altijd dezelfde kant op
    const [a, e] = kraan.hoeken,
      f1 = r * 1 - (kraan.giek * Math.cos(a) + kraan.stok * Math.cos(a + e)),
      z1 = z - kraan.top - (kraan.giek * Math.sin(a) + kraan.stok * Math.sin(a + e));
    assert.ok(Math.hypot(f1, z1) < 0.02, `de armen komen niet bij de kop: ${Math.hypot(f1, z1).toFixed(3)} m`);
    assert.ok(e < 0, 'de elleboog klapt om');
    if (!kraan.vast) continue;
    // de baal die hij vast heeft komt nergens tegenaan: niet tegen de lading, de rand of het voorschot
    const onder = pz - kraan.hang - STRAAL,
      boven = Math.abs(pl) < half + 0.5 && pf < x1 + 0.55 && pf > model.bak.x0 - 0.55;
    if (boven && Math.hypot(pf - plek[0], pl - plek[1]) > 0.3)
      assert.ok(onder > vloer + 0.3, `baal schuurt over de rand op ${onder.toFixed(2)} m`);
    for (const [p, q, h] of lading) {
      const naast = Math.abs(pl - q) >= 1.1,
        d = Math.hypot(pf - p, pz - kraan.hang - h);
      assert.ok(naast || d > 2 * STRAAL - 0.05, `baal gaat door de lading: ${d.toFixed(2)} m`);
    }
  }
  assert.ok(gelegd, `laden vanaf ${f}, ${l} lukt niet: ${kraan.fase}`);
  return t;
}
let langst = 0,
  som = 0,
  n = 0;
const sleuven = [...model.sleuf[0]].reverse().flatMap((f) => model.sleuf[1].map((l) => [f, l]));
for (const kant of [1, -1])
  for (const [f, l, draai] of [
    [3, 2.1, 0],
    [1.2, 3.4, 0.9],
    [4.6, 3.1, -1.4],
    [0.2, 2.6, 1.5],
    [2.4, 4.4, 0.4],
  ]) {
    const kraan = new Kraan(model.kraan, model.baal.straal, model.bak.vloer);
    assert.ok(kraan.kan(f, l * kant), `de kraan kan niet bij ${f}, ${l}`);
    for (const [i, plek] of sleuven.entries()) {
      const t = laad(kraan, f, l * kant, draai, plek, sleuven.slice(0, i));
      langst = Math.max(langst, t);
      som += t;
      n++;
    }
  }
assert.ok(langst < 9, `laden duurt te lang: ${langst.toFixed(1)} s`);
console.log(`kraan goed: een baal kost gemiddeld ${(som / n).toFixed(1)} s, hooguit ${langst.toFixed(1)} s`);

// ---- 3. rollende balen ----
{
  const b = new Balen(
    Array.from({ length: 8 }, (_, i) => [(i % 2) * 1.18, -(i >> 1) * 1.24, 0.02 * i]),
    { vast: (x, z) => z > 9, hard: () => true },
  );
  for (const q of b.l) b.los(q, 0, -0.5, 3 + q.i * 0.1);
  let t = 0;
  for (; t < 20 && b.l.some((q) => q.waar === 'rolt'); t += dt) b.stap(dt);
  assert.ok(t < 15, 'balen blijven rollen');
  for (const q of b.l) {
    assert.ok(q.z < 9, 'een baal rolt door de muur');
    assert.ok(Math.abs(q.y - STRAAL) < 0.05, `een baal ligt op ${q.y.toFixed(2)} m`);
    for (const r of b.l) if (r !== q) assert.ok(Math.hypot(r.x - q.x, r.z - q.z) > 1.12, 'balen liggen door elkaar');
  }
  console.log(`balen goed: na ${t.toFixed(1)} s ligt alles stil`);
}

// ---- 4. de hele ronde, in het echte dorp ----
const s = await server(),
  b = await browser(),
  p = await b.newPage({ viewport: { width: 960, height: 600 } }),
  beeld = process.argv[2] === 'beeld';
luister(p);
let stuk = 0;
p.on('pageerror', () => stuk++);
await p.goto(`${s.url}test.html?k=${beeld ? 'midden' : 'laag'}&b=960&h=600&x=-285&z=-170&veld=0`);
await p.evaluate(() => window.klaar);
await p.evaluate(async () => {
  await instap('trekker', -285, -170, 0);
  await haalOogst();
});
/** plaatje van een plek: x, noord, kijkrichting, hoogtehoek, oog, fov; zonder plek de camera achter de trekker */
const foto = async (naam, plek) => {
  if (!beeld) return;
  const jpg = await p.evaluate((q) => {
    const g = Math.PI / 180,
      r = q ? straatbeeld([q[0], -q[1], -q[2] * g, q[3] * g, q[4], q[5]]) : ritbeeld();
    return [r.tri, document.getElementById('doek').toDataURL('image/jpeg', 0.92)];
  }, plek);
  fs.writeFileSync(path.join(WERK, `kar_${naam}.jpg`), Buffer.from(jpg[1].split(',')[1], 'base64'));
  console.log('beeld', naam, jpg[0], 'driehoeken');
};
// de kar staat klaar op het erf: ervoor zetten en aankoppelen
const begin = await p.evaluate(() => {
  const k = OG.kar,
    t = R.v,
    los = OG.stand().hoofd,
    s = Math.sin(k.kijk),
    c = Math.cos(k.kijk);
  t.neerzetten(k.x - s * (k.lang + 2.7), k.z - c * (k.lang + 2.7), k.kijk + 0.2);
  const bij = OG.stand().hoofd;
  OG.doe(bij);
  speel(1);
  return { los, bij, aan: k.trekker === t, na: OG.stand().hoofd };
});
assert.deepEqual([begin.los, begin.bij, begin.aan], ['brengen', 'aankoppelen', true], JSON.stringify(begin));
await foto('start');
/** een automaat die rijdt zoals een speler: gas, rem en stuur, en op de knop drukken als er iets kan */
const ronde = (rit) =>
  p.evaluate((rit) => {
    const t = R.v,
      k = OG.kar,
      hoek = (a) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI)),
      stap = (gas, rem, stuur, tijd = 1 / 30) => {
        // rechtstreeks op de pedalen, want invoer() leest anders het toetsenbord
        R.invoer = () => Object.assign(t.in, { gas, rem, stuur });
        speel(tijd, {}, 1 / 30);
        klok += tijd;
      },
      naar = (x, z, ver, snel, klaar) => {
        for (let i = 0; i < 4000; i++) {
          const dx = x - t.x,
            dz = z - t.z,
            d = Math.hypot(dx, dz);
          if (d < ver || klaar?.()) return true;
          const om = hoek(Math.atan2(-dx, -dz) - t.kijk),
            wil = Math.min(snel, 1.5 + d * 0.5, Math.abs(om) > 0.6 ? 2.6 : 99);
          // staat hij ergens tegenaan, dan eerst een stukje terug
          vast = Math.abs(t.v) < 0.15 ? vast + 1 : 0;
          if (vast > 60) {
            terug++;
            for (let j = 0; j < 75; j++) stap(0, 0.6, om > 0 ? 1 : -1);
            vast = 0;
          }
          stap(
            t.v < wil ? Math.min(1, 0.25 + (wil - t.v) * 0.4) : 0,
            t.v > wil + 0.8 ? 0.4 : 0,
            Math.max(-1, Math.min(1, -om * 2.2)),
          );
        }
        return false;
      },
      sta = () => {
        for (let i = 0; i < 200 && Math.abs(t.v) > 0.05; i++) stap(0, t.v > 0.5 ? 0.7 : 0, 0);
      };
    let klok = 0,
      vast = 0,
      terug = 0;
    const uit = { geladen: 0, mis: [] };
    // vol laden: rijd er een paar meter naast en pak wat binnen bereik komt
    for (let i = 0; i < 40 && !k.vol; i++) {
      const b = OG.volgende(t.x, t.z);
      if (!b) break;
      const dx = b.x - t.x,
        dz = b.z - t.z,
        d = Math.hypot(dx, dz) || 1,
        kant = i % 2 ? 1 : -1,
        n = OG.balen.l.filter((q) => q.waar !== 'land').length;
      // ernaast en er een stukje voorbij, want de kraan zit achter de trekker
      const px = b.x - (dz / d) * 2.9 * kant + (dx / d) * 4.5,
        pz = b.z + (dx / d) * 2.9 * kant + (dz / d) * 4.5;
      naar(px, pz, 1.2, 6, () => OG.stand().hoofd === 'laden');
      if (OG.stand().hoofd !== 'laden') {
        uit.mis.push(b.i);
        continue;
      }
      sta();
      OG.doe('laden');
      for (let j = 0; j < 400 && k.kraan.bezig; j++) stap(0, 0, 0);
      if (OG.balen.l.filter((q) => q.waar !== 'land').length > n) uit.geladen++;
    }
    uit.vol = k.lading.length;
    uit.laadtijd = Math.round(klok);
    // naar het erf en de kar in de lengte op de betonplaat zetten, elke rit een baan verder naar het land toe
    const plek = (langs, diep) => [-262 - 0.942 * langs - 0.335 * diep, -(150.5 + 0.335 * langs - 0.942 * diep)],
      baan = [15, 8.5, 2.5][rit - 1] ?? 9;
    window.oprit = () => {
      naar(-248, -182, 6, 7);
      naar(...plek(-4, baan - 9), 4, 5);
      naar(...plek(9, baan - 1), 2, 3);
      naar(...plek(27, baan), 1.5, 2.5);
      sta();
    };
    oprit();
    uit.losplek = OG.stand().hoofd;
    window.los = () => {
      OG.doe(OG.stand().hoofd === 'kippen' ? 'kippen' : 'niets');
      for (let j = 0; j < 400 && k.lading.length; j++) stap(0, 0, 0);
      const f = k.hoek;
      for (let j = 0; j < 150; j++) stap(0, 0, 0);
      return f;
    };
    uit.klok = () => Math.round(klok);
    uit.terug = terug;
    delete uit.klok;
    return uit;
  }, rit);
const totaal = await p.evaluate(() => OG.balen.l.length);
let binnen = 0;
for (let r = 1; binnen < totaal && r <= 5; r++) {
  const u = await ronde(r);
  if (r === 1) await foto('erf');
  const hoek = await p.evaluate(() => los());
  if (r === 1) await foto('gelost', [-272.5, 157, -125, -9, 3.6, 62]);
  binnen = await p.evaluate(() => {
    const k = OG.kar;
    OG.doe('omlaag');
    // een stukje vooruit, zodat de balen achter de kar vrij liggen
    R.invoer = () => Object.assign(R.v.in, { gas: 0.4, rem: 0, stuur: 0 });
    speel(3.5, {}, 1 / 30);
    R.invoer = () => Object.assign(R.v.in, { gas: 0, rem: 0, stuur: 0 });
    speel(2, {}, 1 / 30);
    return k.hoek < 0.01 ? OG.binnen : -1;
  });
  console.log(`rit ${r}:`, JSON.stringify(u), 'bak', hoek.toFixed(2), 'binnen', binnen);
  assert.ok(u.vol > 0, 'er ligt niets op de kar');
  assert.equal(u.losplek, 'kippen', 'op het erf kan hij niet kippen');
  assert.ok(hoek > 0.5, 'de bak komt niet omhoog');
}
assert.equal(binnen, totaal, 'niet alle balen zijn binnen');
const eind = await p.evaluate(() => {
  const vol = OG.stand().hoofd;
  OG.doe('opnieuw');
  speel(0.2);
  OG.doe('afkoppelen');
  const x = R.v.x;
  R.invoer = () => Object.assign(R.v.in, { gas: 1, rem: 0, stuur: 0 });
  const [kx, kz] = [OG.kar.x, OG.kar.z];
  speel(2);
  return {
    vol,
    land: OG.balen.l.filter((b) => b.waar === 'land').length,
    los: !OG.kar.trekker && OG.kar.x === kx && OG.kar.z === kz,
    weg: Math.abs(R.v.x - x) > 0.5,
  };
});
assert.deepEqual(eind, { vol: 'opnieuw', land: totaal, los: true, weg: true });
assert.equal(stuk, 0, 'er zijn fouten in de pagina');
console.log('kar goed');
await b.close();
s.stop();
