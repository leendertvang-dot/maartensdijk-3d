// Loopt het nieuwere deel van de site door: helikopter, auto, camera's, verkeer, foto, rondvlucht, controller en Engels.
//   node test/meer.mjs        beelden komen in werk/meer_*.png
import path from 'path';
import assert from 'node:assert/strict';
import { browser, luister, server, WERK } from './gereedschap.mjs';

const s = await server(),
  b = await browser(),
  c = await b.newContext({ viewport: { width: 960, height: 540 }, acceptDownloads: true }),
  p = await c.newPage();
// zonder videokaart duurt een klik soms een halve minuut: Playwright wacht op een echt beeld, en dat staat dan in de rij
p.setDefaultTimeout(90000);
let fouten = 0;
p.on('pageerror', () => fouten++);
luister(p);
await p.addInitScript(() => {
  // de tekenlus zelf doorstappen, met een klok die per beeld 33 ms verder gaat
  let rij = [],
    t = 0;
  window.requestAnimationFrame = (f) => rij.push(f);
  let nu = 0;
  // met ms erbij duurt het beeld voor het spel precies zo lang, voor het nabootsen van een traag apparaat
  window.__frame = (n = 1, ms) => {
    for (let i = 0; i < n; i++) {
      t += 33;
      nu = ms ? nu + ms : performance.now() + t;
      const l = rij;
      rij = [];
      for (const f of l) f(nu);
      window.__md?.M.R.getContext().finish();
    }
  };
  // nagebootste spelcontroller
  window.__pad = null;
  navigator.getGamepads = () => [window.__pad];
  try {
    localStorage.setItem(
      'md_progressie',
      JSON.stringify({ voertuigen: ['auto', 'trekker', 'heli', 'f35', 'chinook', 'fiets'] }),
    );
    localStorage.setItem('md_kw', '"laag"');
    localStorage.setItem('md_geluid', 'true');
  } catch {}
});
const foto = (n) => p.screenshot({ path: path.join(WERK, `meer_${n}.png`), timeout: 120000 }),
  stap = async (n) => {
    for (let i = 0; i < n; i += 4) await p.evaluate((n) => __frame(n), Math.min(4, n - i));
  },
  // alleen de beweging, zonder te tekenen
  reken = (tellen, klaar = 'false') =>
    p.evaluate(
      ([tellen, klaar]) => {
        const { R, RL, V, BK } = __md,
          stop = new Function('R', 'RL', 'V', 'BK', 'return ' + klaar);
        let t = 0;
        for (; t < tellen && !stop(R, RL, V, BK); t += 0.033) {
          R.stil(0.033);
          if (R.v) R.tik(0.033);
          BK.beweeg(0.033);
        }
        __md.M.belVers = true;
        return t;
      },
      [tellen, klaar],
    ),
  soort = () => p.evaluate(() => __md.R.v?.soort ?? null),
  wacht = (f, a) => p.waitForFunction(f, a, { timeout: 60000, polling: 100 });
await p.goto(s.url);
await wacht(() => window.__md?.R.vloot.chinook && __md.V.klaar);
await p.evaluate(() => __md.M.maat(innerWidth, innerHeight, 1));
await stap(2);

const knoppen = (o = {}) =>
  p.evaluate((o) => {
    __pad = {
      connected: true,
      mapping: 'standard',
      axes: o.as || [0, 0, 0, 0],
      buttons: Array.from({ length: 17 }, (_, i) => ({ value: o.in?.includes(i) ? 1 : 0 })),
    };
    __frame(1);
  }, o);
/** een knop indrukken en weer loslaten */
const druk = async (nr) => {
    await knoppen({ in: [nr] });
    await knoppen();
  },
  PAD_KNOP = { a: 0, b: 1, y: 3, terug: 8, start: 9, op: 12, neer: 13, links: 14, rechts: 15 },
  actief = () => p.evaluate(() => document.activeElement?.id || document.activeElement?.textContent);

// ---- helikopter, gekozen met de controller op het startscherm ----
await druk(PAD_KNOP.links);
assert.equal(await actief(), 'taalknop', 'Omhoog of links begint niet onderaan');
await druk(PAD_KNOP.rechts);
assert.equal(await actief(), 'loop', 'Het kruisje loopt niet rond op het startscherm');
for (let i = 0; i < 10 && (await actief()) !== 'b_heli'; i++) await druk(PAD_KNOP.rechts);
assert.equal(await actief(), 'b_heli', 'Het kruisje komt niet bij de helikopter');
await druk(PAD_KNOP.a);
await wacht(() => __md.R.v);
assert.equal(await soort(), 'heli');
await stap(2);
await reken(7); // rotor op toeren
await p.keyboard.down('Space');
await reken(4);
await p.keyboard.up('Space');
const hoog = await p.evaluate(() => __md.R.v.pos.y);
console.log('opgestegen tot', hoog.toFixed(1), 'm');
assert.ok(hoog > 8, 'De helikopter komt niet van de grond');
const namen = new Set();
for (let i = 0; i < 7; i++) {
  await p.keyboard.press('c');
  await stap(2);
  namen.add(await p.textContent('#melding'));
}
assert.equal(namen.size, 7, 'Er zijn minder dan zeven camerastanden: ' + [...namen].join(', '));
await foto('heli');
await p.keyboard.press('h');
assert.match(await p.textContent('#melding'), /landt/);
console.log('geland en uitgestapt na', (await reken(60, '!R.v')).toFixed(1), 's');
assert.equal(await soort(), null);

// ---- auto ----
await p.keyboard.press('r');
await wacht(() => __md.R.v);
assert.equal(await soort(), 'auto');
await stap(2);
// je begint rustig, in de stand Dorp; daarvan staat alles in test/tempo.mjs. E is vrij rijden
await p.keyboard.press('KeyE');
await p.keyboard.down('KeyW');
await reken(2);
await p.keyboard.up('KeyW');
const kmu = await p.evaluate(() => __md.R.v.snelheid * 3.6);
console.log('auto rijdt', kmu.toFixed(0), 'km/u');
assert.ok(kmu > 25, 'De auto trekt niet op');
await p.keyboard.down('t');
await stap(1);
await p.keyboard.up('t');
await foto('auto');
await p.keyboard.press('r');
await reken(12, '!R.v');
assert.equal(await soort(), null, 'Uitstappen uit de auto lukt niet');

// ---- F-35: recht omhoog, hard vooruit, ver weg en zelf terug, camera's ----
await p.keyboard.press('j');
await wacht(() => __md.R.v);
assert.equal(await soort(), 'f35');
await stap(2);
await reken(4);
await p.keyboard.down('Space');
await reken(4);
const recht = await p.evaluate(() => ({ y: __md.R.v.pos.y, v: __md.R.v.snelheid }));
assert.ok(recht.y > 20 && recht.v < 3, 'De F-35 stijgt niet recht op');
await p.keyboard.up('Space');
await p.keyboard.down('KeyW');
await reken(12);
const jet = await p.evaluate(() => ({ v: __md.R.v.snelheid * 3.6, hang: __md.R.v.hang, wielen: __md.R.v.wielen }));
await stap(1);
await foto('f35');
await p.keyboard.up('KeyW');
console.log('F-35 vliegt', jet.v.toFixed(0), 'km/u');
assert.ok(
  jet.v > 600 && jet.hang === 0 && jet.wielen === 0,
  'De F-35 vliegt niet op zijn vleugels: ' + JSON.stringify(jet),
);
// meters in de helm, naverbrander, flares en laagvliegen
assert.ok(await p.isVisible('#helm'), 'De helm van de F-35 is niet te zien');
assert.ok(!(await p.isVisible('#meter')), 'De F-35 heeft twee keer meters');
await p.keyboard.down('KeyW');
await reken(9);
const na = await p.evaluate(() => ({ v: __md.R.v.snelheid * 3.6, na: __md.R.v.naduw }));
await p.keyboard.up('KeyW');
assert.ok(na.v > 1100 && na.na > 0.9, 'De naverbrander doet te weinig: ' + JSON.stringify(na));
await p.keyboard.press('t');
await reken(1);
const vuur = await p.evaluate(() => ({ over: __md.R.v.aantalFlares, vuur: __md.R.v.sporen.vuur.length }));
assert.deepEqual(vuur, { over: 50, vuur: 10 }, 'De flares gaan niet af');
await stap(1);
await foto('flares');
await p.keyboard.press('l');
await reken(12);
const laag = await p.evaluate(() => ({
  laag: __md.R.v.laag,
  boven: __md.R.v.boven,
  y: __md.R.v.pos.y,
  g: __md.R.v.g_,
}));
await p.keyboard.press('l');
console.log('F-35 met naverbrander', na.v.toFixed(0), 'km/u, scheert op', laag.y.toFixed(0), 'm');
assert.ok(laag.laag && laag.boven > 2 && laag.y < 45 && laag.g < 7.2, 'Laagvliegen gaat mis: ' + JSON.stringify(laag));
assert.equal(await p.evaluate(() => __md.R.v.laag), false, 'Laagvliegen gaat niet uit');
const zicht = new Set();
for (let i = 0; i < 7; i++) {
  await p.keyboard.press('c');
  await stap(1);
  zicht.add(await p.textContent('#melding'));
}
assert.equal(zicht.size, 7, 'De F-35 heeft minder dan zeven camerastanden');
await p.keyboard.press('j');
console.log('F-35 terug en geland na', (await reken(120, '!R.v')).toFixed(1), 's');
assert.equal(await soort(), null, 'De F-35 landt niet');

// ---- Chinook: opstijgen, vooruit, alle camera's, en zelf landen ----
await p.keyboard.press('k');
await wacht(() => __md.R.v);
assert.equal(await soort(), 'chinook');
await stap(2);
await reken(4);
await p.keyboard.down('Space');
await reken(5);
await p.keyboard.up('Space');
await p.keyboard.down('KeyW');
await reken(8);
const zwaar = await p.evaluate(() => ({ y: __md.R.v.pos.y, v: __md.R.v.snelheid * 3.6 }));
await stap(1);
await foto('chinook');
await p.keyboard.up('KeyW');
console.log('Chinook vliegt', zwaar.v.toFixed(0), 'km/u op', zwaar.y.toFixed(0), 'm');
assert.ok(zwaar.y > 10 && zwaar.v > 90, 'De Chinook vliegt niet: ' + JSON.stringify(zwaar));
// het land rond het dorp: huizen, wegen en sloten, en een schuur waar je niet doorheen vliegt
await p.waitForFunction(() => __md.M.compleet, null, { timeout: 90000, polling: 200 });
const buiten = await p.evaluate(() => {
  const { M } = __md,
    B = M.buiten,
    zicht = (x, z, ver) => (B.bij({ x, z }, ver), B.g.children.filter((m) => m.visible).length);
  return {
    aan: M.U.uBuiten.value,
    schuur: M.hoogte(-1098, -478),
    dorp: B.hoogte(-90, 0),
    ver: B.hoogte(9000, 0),
    dichtbij: zicht(-90, 0, 400),
    alles: zicht(-90, 0, 9000),
  };
});
assert.equal(buiten.aan, 1, 'De wegen en sloten buiten het dorp ontbreken');
assert.ok(buiten.schuur > 3, 'Je vliegt dwars door een schuur buiten het dorp: ' + JSON.stringify(buiten));
assert.deepEqual([buiten.dorp, buiten.ver], [0, 0]);
assert.ok(buiten.dichtbij < buiten.alles / 2, 'Verre huizen worden altijd getekend: ' + JSON.stringify(buiten));
// lantaarns, borden en heggen staan er echt: je ziet ze en je loopt er niet doorheen
const langs = await p.evaluate(async () => {
  const { M } = __md,
    d = await M.L.json('buiten_ding.json'),
    wijs = await M.L.json('wijzers.json'),
    boven = await M.L.json('noord_ding.json'),
    vast = (l, n, plek) => {
      let q = 0;
      for (let i = 0; i < l.length; i += n) {
        const [x, z] = plek(l.slice(i, i + n));
        // de plek is op een decimeter afgerond
        q += [-0.1, 0.1].some((a) => [-0.1, 0.1].some((b) => M.vast(x + a, z + b)));
      }
      return q / (l.length / n);
    };
  return {
    lampen: d.lamp.length / 4,
    lamp: vast(d.lamp, 4, ([x, y]) => [x / 10, -y / 10]),
    heg: vast(d.heg, 6, ([a, b, x, y]) => [(a + x) / 20, -(b + y) / 20]),
    getekend: M.D.L.reduce((n, q) => n + q.l.filter((i) => M.buitenRand(i[0], i[1])).length, 0),
    // hekken zijn vlakken met een eigen nummer in het model: 6 raster, 7 gaas, 8 landhek
    hek: M.buiten.g.children.reduce(
      (n, m) =>
        n +
        [...Array(m.geometry.attributes.a_p.count).keys()].filter((i) => m.geometry.attributes.a_p.getW(i) > 5).length /
          8,
      0,
    ),
    // elk bord met een tekst staat naast de weg, en die tekst staat ook in de tekening
    kom: d.kombord.length / 4,
    straat: d.naambord.length / 4,
    // midden op de weg of in de sloot; de kaart is per meter, dus de rand telt niet mee
    fout: [...d.kombord, ...d.naambord, ...wijs.wijzer].filter((_, i, l) => {
      const [x, z] = [l[i] / 10, -l[i + 1] / 10],
        rond = [-1, 0, 1].flatMap((a) => [-1, 0, 1].map((b) => M.buiten.soort(x + a, z + b)));
      return i % 4 === 0 && M.buitenRand(x, z) && (rond.every((s) => s === 1) || rond[4] === 2);
    }).length,
    tekst:
      M.D.mat.uniforms.uNaam.value.x * M.D.mat.uniforms.uNaam.value.y -
      [M.I, d, boven, wijs].reduce((n, q) => n + q.namen.length, 0),
    blad: [...M.G.hg.values()].flat().filter((h) => M.buitenRand(h[0], h[1])).length,
  };
});
console.log('langs de weg buiten het dorp', JSON.stringify(langs));
assert.ok(
  langs.lampen > 300 && langs.getekend >= langs.lampen && langs.blad > 500 && langs.hek > 400,
  'Buiten het dorp ontbreken lantaarns, heggen of hekken',
);
assert.ok(
  langs.kom > 9 && langs.straat > 50 && langs.fout === 0,
  'Naamborden ontbreken of staan op de weg of in de sloot: ' + JSON.stringify(langs),
);
assert.ok(langs.tekst >= 0 && langs.tekst < 8, 'De borden en de tekening met namen horen niet bij elkaar');
assert.ok(langs.lamp > 0.98 && langs.heg > 0.98, 'Je loopt dwars door een lantaarn of heg: ' + JSON.stringify(langs));
// en je kunt erin: lopend de grens over, met de auto weg en landen in een wei
const erin = await p.evaluate(async () => {
  const { M, R, S } = __md,
    { muur } = S,
    L = new S.constructor(muur, document.createElement('div')),
    auto = await R.haal('auto'),
    grens = M.I.rand[3];
  // ergens langs de noordrand moet je er te voet overheen kunnen
  let over = 0;
  L.aan = true;
  for (let x = -1300; x < 600; x += 50) {
    if (L.raak(x, 5 - grens)) continue;
    L.zet(x, 5 - grens, 0);
    L.t.v = 1;
    for (let i = 0; i < 300; i++) L.tik(1 / 60);
    if (-L.z > grens + 5) over++;
  }
  L.aan = false;
  const [x, z, k] = R.wegplek(-400, -1450, 0, auto);
  auto.neerzetten(x, z, k);
  auto.motor = true;
  auto.in.gas = 0.6;
  for (let i = 0; i < 180; i++) auto.tik(1 / 60);
  auto.in.gas = 0;
  const ver = Math.hypot(auto.x - x, auto.z - z),
    grond = auto.ondergrond(),
    [w, s, o, n] = M.land;
  auto.toon(false);
  return {
    over,
    ver,
    grond,
    plek: Math.hypot(x + 400, z + 1450),
    wei: [M.bodem(-560, -470), R.opHetLand(-560, -470)],
    einde: [muur(w - 5, 0), muur(o + 5, 0), muur(0, -n - 5), muur(0, 5 - s), R.opHetLand(3000, 0)],
  };
});
console.log('buiten het dorp', JSON.stringify(erin));
assert.ok(erin.over >= 10, 'Je kunt niet te voet het dorp uit: ' + JSON.stringify(erin));
assert.ok(
  erin.ver > 6 && erin.plek < 150 && erin.grond === 'weg',
  'De auto rijdt niet buiten het dorp: ' + JSON.stringify(erin),
);
assert.deepEqual(erin.wei, [4, true], 'In een wei buiten het dorp kun je niet landen');
assert.deepEqual(erin.einde, [true, true, true, true, false], 'Je kunt van de wereld af lopen');
// het verkeer daar: vijf minuten in een woonwijk, zonder dat iemand vast blijft staan, en voor jou stopt een auto
const drukte = await p.evaluate(() => {
  const { M, V } = __md,
    B = V.buiten,
    oog = M.cam.position,
    was = oog.clone(),
    r = { auto: 0, weg: 0, wacht: 0, raak: 0, naam: M.naam(-1195, -430), dorp: M.naam(-90, 0) };
  oog.set(-900, 2, -1500);
  for (let i = 0; i < 6000; i++) {
    B.tik(0.05, null, []);
    const L = B.stukken;
    for (const a of L) {
      r.weg += a.v * 0.05;
      r.wacht = Math.max(r.wacht, a.wacht);
      for (const b of L) if (b !== a && Math.hypot(a.x - b.x, a.z - b.z) < 1.2) r.raak++;
    }
  }
  r.auto = B.stukken.length;
  // ga voor een rijdende auto staan, niet voor een aan de rand: die wordt weggehaald als hij te ver is
  const a = B.stukken.find((q) => q.auto && q.v > 4 && !q.route.eind && Math.hypot(q.x - oog.x, q.z - oog.z) < 350),
    q = a.route.op(a.s + 26, {}),
    jij = { x: q.x, z: q.z, vx: 0, vz: 0, maat: [0.6, 0.6, 1.8] };
  let gat = 1e9;
  // de camera is waar jij bent; anders kan de auto te ver weg raken en ergens anders opnieuw beginnen
  oog.set(q.x, 2, q.z);
  // onderweg kan hij eerst voor ander verkeer moeten wachten, dus kijk tot hij bij jou stilstaat, en dan nog even door
  for (let i = 0, stil = 0; i < 1200 && stil < 60; i++) {
    B.tik(0.05, jij, []);
    const ver = Math.hypot(a.x - q.x, a.z - q.z) - a.maat[0] / 2;
    gat = Math.min(gat, ver);
    stil = a.v < 0.05 && ver < 12 ? stil + 1 : 0;
  }
  Object.assign(r, { gat, stil: a.v });
  oog.copy(was);
  return r;
});
console.log('verkeer buiten het dorp', JSON.stringify(drukte));
assert.equal(drukte.naam, 'Tolakkerweg', 'De straatnaam buiten het dorp ontbreekt');
assert.equal(drukte.dorp, 'Dorpsweg');
assert.ok(drukte.auto >= 4 && drukte.weg > 5000, 'Er rijdt niets buiten het dorp: ' + JSON.stringify(drukte));
assert.ok(drukte.wacht < 40, 'Het verkeer buiten het dorp loopt vast: ' + JSON.stringify(drukte));
// hooguit drie seconden bij elkaar in vijf minuten: op een kruispunt raken een auto en een fiets elkaar heel soms even
assert.ok(drukte.raak < 120, "Auto's buiten het dorp rijden door elkaar: " + JSON.stringify(drukte));
assert.ok(drukte.gat > 0.3 && drukte.stil < 0.3, 'Een auto buiten het dorp rijdt je aan: ' + JSON.stringify(drukte));
const ogen = new Set();
for (let i = 0; i < 6; i++) {
  await p.keyboard.press('c');
  await stap(1);
  ogen.add(await p.evaluate(() => __md.R.R.stand.chinook));
}
assert.equal(ogen.size, 6, 'De Chinook heeft minder dan zes camerastanden');
await p.keyboard.press('k');
console.log('Chinook geland na', (await reken(120, '!R.v')).toFixed(1), 's');
assert.equal(await soort(), null, 'De Chinook landt niet');
// de grote kaart toont het land eromheen: uitzoomen, ergens in het bos tikken, en daar sta je
await p.keyboard.press('m');
await p.waitForFunction(() => document.querySelector('.kaartland')?.naturalWidth, null, { polling: 100 });
const tikplek = await p.evaluate(() => {
  const v = document.querySelector('.kaartvlak'),
    r = v.getBoundingClientRect(),
    [west, , , noord] = __md.M.I.rand;
  v.dispatchEvent(
    new WheelEvent('wheel', {
      deltaY: 4000,
      clientX: r.x + r.width / 2,
      clientY: r.y + r.height / 2,
      cancelable: true,
    }),
  );
  const m = new DOMMatrix(getComputedStyle(document.querySelector('#blad')).transform);
  return {
    x: r.x + m.e + (1000 - west) * m.a,
    y: r.y + m.f + (noord + 300) * m.a,
    namen: document.querySelectorAll('#kaartnamen span:not([hidden])').length,
  };
});
await foto('kaart');
await p.mouse.click(tikplek.x, tikplek.y);
await p.waitForTimeout(400);
await stap(2);
const bos = await p.evaluate(() => ({ x: __md.S.x, z: __md.S.z, vast: __md.S.raak(__md.S.x, __md.S.z) }));
console.log('kaart buiten het dorp', JSON.stringify({ ...tikplek, ...bos }));
assert.ok(tikplek.namen > 5, 'Er staan geen straatnamen op de kaart');
assert.ok(Math.hypot(bos.x - 1000, bos.z - 300) < 20 && !bos.vast, 'Via de kaart kom je niet buiten het dorp');
// en op dezelfde kaart ligt het noorden, dat pas komt als je de kaart opent: tikken in Hollandsche Rading
await p.keyboard.press('m');
await p.waitForFunction(
  () => {
    const L = [...document.querySelectorAll('.kaartland')];
    return __md.M.noord.klaar && L.length === 2 && L.every((i) => i.naturalWidth);
  },
  null,
  { polling: 100 },
);
const rading = await p.evaluate(() => {
  const r = document.querySelector('.kaartvlak').getBoundingClientRect(),
    [west, , , noord] = __md.M.I.rand;
  document.querySelector('.kaartvlak').dispatchEvent(
    new WheelEvent('wheel', {
      deltaY: 4000,
      clientX: r.x + r.width / 2,
      clientY: r.y + r.height - 10,
      cancelable: true,
    }),
  );
  const m = new DOMMatrix(getComputedStyle(document.querySelector('#blad')).transform);
  return { x: r.x + m.e + (-560 - west) * m.a, y: r.y + m.f + (noord - 2000) * m.a, boven: r.y, onder: r.y + r.height };
});
await foto('kaartnoord');
await p.mouse.click(rading.x, rading.y);
await p.waitForTimeout(400);
await stap(2);
const daar = await p.evaluate(() => ({ x: __md.S.x, z: __md.S.z, vast: __md.S.raak(__md.S.x, __md.S.z) }));
console.log('kaart in het noorden', JSON.stringify({ ...rading, ...daar }));
assert.ok(Math.hypot(daar.x + 560, daar.z + 2000) < 30 && !daar.vast, 'Via de kaart kom je niet in het noorden');

// ---- voetbalveld: dribbelen, schieten en scoren, en de bal komt terug als hij wegrolt ----
await p.evaluate(() => {
  const { S, VB } = __md;
  S.zet(VB.x, VB.z + 5, 0);
  // rekenen zonder te tekenen; stuur(S, VB) bepaalt elke stap de toetsen
  window.__voetbal = (tellen, stuur) => {
    for (let i = 0; i < tellen * 30; i++) {
      stuur?.(i / 30);
      S.tik(1 / 30);
      VB.tik(1 / 30, S, S.t.op);
    }
    for (const k in S.t) S.t[k] = 0;
  };
});
await stap(4);
assert.match(await p.textContent('#melding'), /dribbelen/, 'Geen uitleg op het voetbalveld');
await foto('voetbal');
const voet = await p.evaluate(() => {
  const { S, VB } = __md,
    r = {};
  // naar voren lopen tikt de bal mee
  __voetbal(4, () => (S.t.v = 1));
  r.dribbel = -VB.p.z;
  r.zij = Math.abs(VB.p.x);
  // van zes meter voor het doel hard schieten met de spatiebalk
  VB.opnieuw();
  VB.p.z = -11.8;
  S.zet(VB.x, VB.z - 10.6, 0);
  __voetbal(2, (t) => (S.t.op = t < 0.5 ? 1 : 0));
  r.doelpunten = VB.doelpunten;
  __voetbal(3);
  r.terug = Math.hypot(VB.p.x, VB.p.z);
  // honderd lage schoten alle kanten op: zonder hek rollen ze weg, maar ze komen altijd terug op de stip
  r.weg = r.kwijt = 0;
  for (let i = 0; i < 100; i++) {
    VB.opnieuw();
    VB.p.x = ((i * 37) % 14) - 7;
    VB.p.z = ((i * 53) % 24) - 12;
    const a = i * 2.4;
    VB.v.set(Math.cos(a) * 24, 0.5, Math.sin(a) * 24);
    let ver = 0;
    for (let j = 0; j < 240; j++) {
      VB.tik(1 / 30, null);
      ver = Math.max(ver, Math.abs(VB.p.x));
    }
    if (ver > 10.2) r.weg++;
    if (Math.abs(VB.p.x) > 17.5 || Math.abs(VB.p.z) > 25.3) r.kwijt++;
  }
  VB.opnieuw();
  // er staat geen hek: je loopt overal zo het veld op, maar niet door het doel
  S.zet(VB.x + 12.5, VB.z, Math.PI / 2);
  __voetbal(4, () => (S.t.v = 1));
  r.op = S.x - VB.x;
  S.zet(VB.x, VB.z - 19.6, Math.PI);
  __voetbal(4, () => (S.t.v = 1));
  r.net = S.z - VB.z;
  // het plein ligt verdiept en de schuurtjes zijn dicht
  const { M } = __md;
  r.diep = [M.ophoging(VB.x, VB.z), M.ophoging(VB.x + 12.3, VB.z + 10), M.ophoging(VB.x + 20, VB.z)];
  r.schuur = S.vast(VB.x - 18.5, VB.z - 11.6);
  return r;
});
console.log('voetbal', JSON.stringify(voet));
assert.ok(voet.dribbel > 4 && voet.zij < 1.5, 'De bal gaat niet mee met dribbelen');
assert.ok(voet.doelpunten >= 1, 'Een schot voor het doel telt niet');
assert.ok(voet.terug < 0.5, 'De bal komt niet terug op de stip');
assert.ok(voet.weg > 20 && voet.kwijt === 0, 'De bal komt niet terug als hij van het veld rolt');
assert.ok(voet.op < 9, 'Je kunt niet zo het veld op lopen');
assert.ok(voet.net < -18.5, 'Je loopt dwars door het doel');
assert.ok(voet.diep[0] < -0.4 && voet.diep[1] < -0.1 && voet.diep[1] > -0.4 && !voet.diep[2], 'Het plein is niet diep');
assert.ok(voet.schuur, 'Je loopt door het schuurtje');

// ---- wedstrijd: begint met V, twee ploegen spelen, klok en punten, einde en terug naar lopen ----
await p.keyboard.press('v');
await wacht(() => __md.wedstrijd()[0]);
await stap(2);
assert.ok(await p.isVisible('#vooraf'), 'Geen keuze voor het niveau');
await p.click('#vooraf [data-niveau=makkelijk]');
await stap(4);
assert.equal(await p.isVisible('#vooraf'), false);
await foto('wedstrijd');
// op een traag apparaat rekent de wedstrijd in kleine stappen, niet met een kwart seconde tegelijk
const stappen = await p.evaluate(() => {
  const [W] = __md.wedstrijd(),
    echt = W.stap,
    uit = [];
  W.stap = (dt, ...rest) => (uit.push(dt), echt.call(W, dt, ...rest));
  __frame(1, 250);
  delete W.stap;
  return uit;
});
assert.ok(
  stappen.length === 5 && Math.max(...stappen) < 0.0501 && Math.abs(stappen.reduce((a, b) => a + b, 0) - 0.25) < 1e-6,
  'De wedstrijd rekent op een traag apparaat niet in kleine stappen: ' + stappen,
);
// de toetsen: X passen en afpakken, C schieten, Z rennen
const bal = (wie) =>
  p.evaluate((wie) => {
    const [W] = __md.wedstrijd();
    W.opstellen(0);
    W.fase = 'spel';
    W.rnd = () => 0.3;
    const h = W.spelers[wie];
    W.pak(h);
    if (wie > 4) {
      const j = W.jij;
      j.x = h.x;
      j.z = h.z - 3; // voor hem, aan de kant van je eigen doel
      j.rust = 0;
    }
  }, wie);
await bal(0);
await p.keyboard.down('KeyX');
await stap(2);
await p.keyboard.up('KeyX');
assert.ok(await p.evaluate(() => !__md.wedstrijd()[0].heeft), 'X geeft geen pass');
await bal(0);
await p.keyboard.down('KeyC');
await stap(8);
const kracht = await p.evaluate(() => __md.wedstrijd()[0].kracht);
await p.keyboard.up('KeyC');
await stap(2);
assert.ok(kracht > 0.2 && (await p.evaluate(() => !__md.wedstrijd()[0].heeft)), 'C schiet niet: ' + kracht);
await bal(0);
const vaart = async (...k) => {
  await bal(0);
  for (const t of k) await p.keyboard.down(t);
  await stap(12);
  const v = await p.evaluate(() => __md.wedstrijd()[0].jij.v);
  for (const t of k) await p.keyboard.up(t);
  return v;
};
const gewoon = await vaart('KeyD'),
  hard = await vaart('KeyD', 'KeyZ');
assert.ok(hard > gewoon + 0.5, `Z rent niet harder: ${gewoon} en ${hard}`);
await bal(5);
await p.keyboard.down('KeyX');
let blauw = false;
for (let i = 0; i < 15 && !blauw; i++) {
  await stap(4);
  blauw = await p.evaluate(() => __md.wedstrijd()[0].heeft?.ploeg === 0);
}
await p.keyboard.up('KeyX');
assert.ok(blauw, 'X pakt de bal niet af');
console.log('voetbaltoetsen: rennen', gewoon.toFixed(1), 'en', hard.toFixed(1), 'm/s');
await p.evaluate(() => {
  const [W] = __md.wedstrijd();
  // elke keer dezelfde wedstrijd: met echt toeval blijft Blauw heel soms zonder doelpunt en zakt de test voor niets
  let g = 7919;
  W.rnd = () => (g = (g * 16807) % 2147483647) / 2147483647;
  W.opstellen(0);
});
const potje = await p.evaluate(() => {
  const [W, SP] = __md.wedstrijd(),
    { VB, S } = __md,
    r = { herhaling: 0, kop: 0, truc: 0, slidings: 0, feest: 0, schoten: 0, rood: 0, buiten: 0, uit: 0, stil: 0 },
    schop = W.op.schop;
  W.op.schop = (k) => (r.schoten++, schop(k));
  W.op.glij = () => r.slidings++;
  let vast = 0,
    lx = 0,
    lz = 0;
  for (let i = 0; i < 60 * 600 && W.fase !== 'klaar'; i++) {
    // een eenvoudige speler: naar de bal, dan naar het doel en schieten
    const j = W.jij,
      bal = W.heeft === j,
      x = bal ? -j.x * 0.1 : VB.p.x - j.x,
      z = bal ? 1 : VB.p.z - j.z;
    W.tik(1 / 60, {
      x,
      z,
      sprint: true,
      schiet: bal ? j.z > 8 && i % 60 < 30 : W.naar === j && VB.p.y > 0.8 ? i % 6 < 3 : i % 400 === 0,
      hoog: bal && i % 170 < 2,
      truc: bal && i % 110 < 2,
    });
    for (const s of W.spelers) {
      if (s.kop === 1) r.kop++;
      if (s.truc > 0.41) r.truc++;
    }
    if (W.fase === 'herhaling') {
      r.herhaling++;
      if (r.herhaling % 20 === 1) SP.tik(1 / 3);
      continue;
    }
    if (i % 6 === 0) SP.tik(0.1);
    if (W.fase === 'doel' && W.held.v > 3) r.feest++;
    VB.tik(1 / 60, null);
    if (W.heeft?.ploeg === 1) r.rood++;
    if (W.fase === 'uit') r.uit++;
    if (VB.waar === 'veld' && Math.abs(VB.p.x) > 10.2 && VB.p.y < 1) r.buiten++;
    if (Math.hypot(VB.p.x - lx, VB.p.z - lz) < 1.5) r.stil = Math.max(r.stil, ++vast / 60);
    else [vast, lx, lz] = [0, VB.p.x, VB.p.z];
  }
  SP.tik(0.016);
  S.stop();
  return { ...r, stand: W.stand, fase: W.fase };
});
console.log('wedstrijd', JSON.stringify(potje));
assert.equal(potje.fase, 'klaar', 'De wedstrijd stopt niet');
assert.ok(potje.stand[0] > 0 && potje.schoten > 20 && potje.rood > 300, 'Er wordt niet echt gespeeld');
assert.ok(potje.slidings > 3 && potje.feest > 30, 'Geen slidings of niemand juicht');
assert.ok(potje.kop > 0 && potje.truc > 3, 'Niemand kopt of maakt een schijnbeweging');
assert.ok(potje.herhaling > 60, 'Geen herhaling na een doelpunt');
assert.ok(potje.uit > 0, 'De bal gaat nooit uit');
assert.ok(potje.stil < 12 && !potje.buiten, 'De bal blijft ergens hangen of blijft buiten het veld');
await stap(2);
assert.ok(await p.isVisible('#einde'), 'Geen uitslag');
assert.equal(await p.locator('#e_cijfers tr').count(), 3);
await p.click('#e_weer');
await stap(2);
assert.equal(await p.textContent('#st_punten'), '0 - 0');
// met z'n tweeen: de pijltjes besturen Rood en niet Blauw
await p.keyboard.press('v');
await stap(2);
await p.keyboard.press('v');
await stap(2);
await p.click('#vooraf [data-niveau=samen]');
await stap(2);
await p.evaluate(() => (__md.wedstrijd()[0].wacht = 0.01));
await stap(3);
const plekken = () => p.evaluate(() => __md.wedstrijd()[0].baas.map((s) => s.x));
const van = await plekken();
await p.keyboard.down('ArrowUp');
// hoe lang een beeld duurt verschilt per computer: wacht tot hij een halve meter verder is
let naar = van;
for (let i = 0; i < 40 && naar[1] <= van[1] + 0.5; i++) {
  await stap(5);
  naar = await plekken();
}
await p.keyboard.up('ArrowUp');
assert.ok(
  naar[1] > van[1] + 0.5 && Math.abs(naar[0] - van[0]) < 0.4,
  'De tweede speler doet het niet: ' + JSON.stringify([van, naar]),
);
await p.keyboard.press('v');
await stap(2);
assert.equal(await p.evaluate(() => __md.wedstrijd()[0]), null);
assert.equal(await p.isVisible('#stand'), false);
assert.ok(await p.isVisible('#boven'), 'De knoppen komen niet terug na de wedstrijd');

// ---- trekker: instappen, wegrijden, alle camera's, uitstappen ----
// op een leeg stuk weg, anders staat de auto van net ervoor
await p.evaluate(() => {
  __md.R.vloot.auto.g.visible = false;
  __md.S.zet(-300, -13, -Math.PI / 2);
});
await p.keyboard.press('x');
await wacht(() => __md.R.v);
assert.equal(await soort(), 'trekker');
assert.equal(await p.getAttribute('#k_trekker', 'aria-pressed'), 'true');
await stap(2);
await p.keyboard.down('KeyW');
// niet sturen: de weg buigt verderop, dus stoppen zodra hij op snelheid is
await reken(6, 'R.v.snelheid > 6');
const boer = await p.evaluate(() => __md.R.v.snelheid * 3.6);
await stap(1);
await foto('trekker');
await p.keyboard.up('KeyW');
console.log('trekker rijdt', boer.toFixed(0), 'km/u');
assert.ok(boer > 20 && boer < 52, 'De trekker rijdt niet zoals een trekker');
const standen = new Set();
for (let i = 0; i < 7; i++) {
  await p.keyboard.press('c');
  await stap(1);
  standen.add(await p.textContent('#melding'));
  if (i === 0) await foto('trekker_stuur');
}
assert.equal(standen.size, 7, 'De trekker heeft minder dan zeven camerastanden');
// de andere trekker: niet onder het rijden, wel stil, en je keuze blijft bewaard
const vorm = () => p.evaluate(() => [__md.R.v.vorm, __md.R.v.wielen.length, localStorage.getItem('md_trekker')]);
assert.deepEqual(await vorm(), ['groot', 4, null]);
await p.evaluate(() => (__md.R.v.v = 3));
await p.keyboard.press('y');
assert.equal((await vorm())[0], 'groot', 'Je wisselt van trekker terwijl hij rijdt');
await p.evaluate(() => (__md.R.v.v = 0));
await p.keyboard.press('y');
await wacht(() => __md.R.v.vorm === 'klein' && !__md.R.wacht);
await stap(2);
await foto('trekker_oud');
assert.deepEqual(await vorm(), ['klein', 4, '"klein"']);
// terug met LB op de controller
await druk(4);
await wacht(() => __md.R.v.vorm === 'groot' && !__md.R.wacht);
await stap(2);

// ---- balenwagen: aankoppelen, laden, kiepen en weer los; het rijden zelf staat in test/balen.mjs ----
await reken(4);
assert.equal(await p.isVisible('#m_baalvak'), false, 'Er is een teller voor balen zonder wagen');
await p.keyboard.press('b');
await stap(1);
assert.ok(await p.isVisible('#m_baalvak'), 'B koppelt de balenwagen niet aan');
await p.keyboard.press('y');
assert.equal((await vorm())[0], 'groot', 'Je wisselt van trekker met de wagen eraan');
assert.match(await p.textContent('#rijhulp'), /kiepen/, 'Geen uitleg bij de balenwagen');
// naast twee balen in het weiland gaan staan
await p.evaluate(() => {
  const { R, BK } = __md,
    [a, b] = BK.B.L.filter((q) => q.groep === 'land'),
    k = Math.atan2(-(b.p.x - a.p.x), -(b.p.z - a.p.z));
  // de kraan zit achter de trekker, dus die staat een stuk voorbij de baal
  R.v.neerzetten(a.p.x - Math.cos(k) * 4 - Math.sin(k) * 4, a.p.z + Math.sin(k) * 4 - Math.cos(k) * 4, k);
  R.R.begin(R.v);
});
await reken(0.5);
await stap(2);
assert.ok(await p.isVisible('#m_kan'), 'Je ziet niet dat er een baal te laden is');
await foto('balen');
await p.keyboard.press('e');
await reken(3);
await stap(2);
await foto('balen_kraan');
await reken(16, '!BK.B.laadt && !BK.B.bezig');
await stap(1);
const geladen = +(await p.textContent('#m_baal'));
console.log('balen geladen', geladen);
assert.ok(geladen > 0, 'De kraan laadt geen baal');
await p.keyboard.press('b');
assert.ok(await p.evaluate(() => __md.BK.hangt), 'De wagen laat los terwijl de kraan nog beweegt');
await reken(6, 'BK.B.wagen.rustig');
await p.keyboard.press('q');
await reken(5);
await stap(2);
await foto('balen_kiepen');
await reken(20, 'BK.B.wagen.rustig');
await stap(1);
assert.equal(await p.textContent('#m_baal'), '0', 'De balen rollen niet van de wagen');
await p.keyboard.press('b');
await stap(1);
assert.equal(await p.isVisible('#m_baalvak'), false, 'B koppelt de wagen niet af');
assert.ok(await p.evaluate(() => __md.BK.B.wagen.zichtbaar && !__md.BK.hangt), 'De losse wagen verdwijnt');
await p.keyboard.press('x');
await reken(12, '!R.v');
assert.equal(await soort(), null, 'Uitstappen uit de trekker lukt niet');

// ---- op dertig plekken instappen en wild rijden: nergens vast, nooit in een muur ----
const wild = (wat) =>
  p.evaluate(async (wat) => {
    const { R, S, M } = __md,
      [x0, y0, x1, y1] = M.I.rand,
      u = { vast: 0, muur: 0, geen: 0 };
    let r = 7;
    const kans = () => (r = (r * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 30; i++) {
      S.zet(x0 + 100 + kans() * (x1 - x0 - 200), -(y0 + 100 + kans() * (y1 - y0 - 200)), kans() * 6);
      for (const q of Object.values(R.vloot)) q.g.visible = false;
      const v = await R.neem(wat);
      if (!v) {
        u.geen++;
        continue;
      }
      const [a, b] = [v.x, v.z];
      let ver = 0;
      for (let t = 0; t < 300; t++) {
        if (t % 34 === 0) {
          const s = kans();
          Object.assign(S.t, { l: s < 0.25 ? 1 : 0, r: s > 0.75 ? 1 : 0, v: kans() < 0.85 ? 1 : 0 });
          S.t.a = 1 - S.t.v;
        }
        R.tik(0.033);
        if (M.vast(v.x, v.z)) u.muur++;
        ver = Math.max(ver, Math.hypot(v.x - a, v.z - b));
      }
      // met de neus tegen een boom blijven duwen mag, als je er met een paar keer steken maar weg kunt
      for (let t = 0; t < 1080 && ver < 3; t++) {
        // steken: achteruit en vooruit, eerst recht en dan met het stuur om
        const i = Math.floor(t / 90) % 6,
          terug = i % 2 === 0;
        Object.assign(S.t, {
          a: terug ? 1 : 0,
          v: terug ? 0 : 1,
          l: i === 2 || i === 5 ? 1 : 0,
          r: i === 3 || i === 4 ? 1 : 0,
        });

        R.tik(0.033);
        ver = Math.max(ver, Math.hypot(v.x - a, v.z - b));
      }
      if (ver < 3) {
        u.vast++;
        console.log('vast bij', a.toFixed(1), (-b).toFixed(1), M.naam(a, b), (v.kijk * 57.3).toFixed(0));
      }
      for (const k in S.t) S.t[k] = 0;
      R.klaar();
    }
    M.belVers = true;
    return u;
  }, wat);
for (const wat of ['auto', 'trekker']) {
  const ritten = await wild(wat);
  console.log('dertig ritten met de', wat, JSON.stringify(ritten));
  assert.deepEqual(ritten, { vast: 0, muur: 0, geen: 0 });
}

// ---- de overweg oversteken: heen en terug, te voet, op de fiets, met de auto en met de trekker ----
const over = await p.evaluate(async () => {
  const { R, S, M, V } = __md,
    W = V.trein.overweg,
    l = V.verkeer.lijn,
    q = {},
    u = {};
  V.trein.stellen.forEach((t, i) => (t.s = W.kruis[i] + 2500));
  V.tik(0.01, null, [], null);
  // het andere verkeer staat hier stil en zou in de weg staan
  const leven = M.leven.splice(M.leven.indexOf(V.verkeer), 1);
  for (const wat of ['voet', 'fiets', 'auto', 'trekker'])
    for (const [r, dicht] of [
      [1, false],
      [-1, false],
      [1, true],
    ]) {
      W.open();
      if (dicht) W.stand = 0;
      for (const v of Object.values(R.vloot)) v.g.visible = false;
      l.op(W.s - 40 * r, 1.5 * r, q);
      S.fiets = wat === 'fiets';
      S.zet(q.x, q.z, Math.atan2(-q.dx * r, -q.dz * r));
      S.koers = S.kijk;
      const v = wat === 'auto' || wat === 'trekker' ? await R.neem(wat) : null,
        wie = v || S;
      let ver = -40,
        door = false;
      for (let t = 0; t < 1500 && ver < 40; t++) {
        const [s, opzij] = l.bij(wie.x, wie.z);
        ver = (s - W.s) * r;
        // de boom dekt alleen de rechterhelft: links eromheen kan, dwars erdoorheen niet
        if (dicht && Math.abs(ver + 7.2) < 0.3 && opzij * r > 0.2) door = true;
        l.op(s + 7 * r, 1.5 * r, q);
        const d = Math.atan2(wie.x - q.x, wie.z - q.z) - wie.kijk,
          mis = Math.atan2(Math.sin(d), Math.cos(d));
        S.t.v = !v || v.v < 7 ? 1 : 0;
        if (v) Object.assign(S.t, { l: mis > 0.03 ? 1 : 0, r: mis < -0.03 ? 1 : 0 });
        else {
          S.kijk += mis;
          S.koers = S.kijk;
        }
        if (v) R.tik(0.033);
        else S.tik(0.033);
      }
      u[`${wat} ${dicht ? 'dicht' : r > 0 ? 'heen' : 'terug'}`] = dicht ? door : Math.round(ver);
      for (const k in S.t) S.t[k] = 0;
      if (v) R.klaar();
      S.fiets = false;
    }
  M.leven.push(...leven);
  W.open();
  M.belVers = true;
  return {
    u,
    tolakkerweg: M.vast(-1342.6, -70.5),
    rails: V.trein.lijn.map((l, i) => l.op(W.kruis[i] + 30, 0, {})).every((p) => M.vast(p.x, p.z)),
  };
});
console.log('overweg', JSON.stringify(over));
for (const [wat, ver] of Object.entries(over.u))
  if (wat.endsWith('dicht')) assert.equal(ver, false, `Door de dichte slagboom: ${wat}`);
  else assert.ok(ver >= 40, `Niet over de overweg: ${wat} komt tot ${ver} meter`);
assert.ok(over.rails, 'Je kunt naast de overweg over de rails rijden');
assert.equal(over.tolakkerweg, false, 'De startplek aan de Tolakkerweg zit op slot');

// ---- verkeer: een minuut midden op de weg staan, niemand rijdt je aan ----
const verkeer = await p.evaluate(() => {
  const { S, V, M } = __md,
    jij = { x: -60, z: 3.4, vx: 0, vz: 0, maat: [0.6, 0.6, 1.8] };
  let raak = 0,
    langs = new Set();
  S.zet(-60, 3.4);
  for (let t = 0; t < 90; t += 0.033) {
    V.tik(0.033, jij, [], null);
    if (V.verkeer.raak(jij.x, jij.z)) raak++;
    const d = V.verkeer.dichtbij(jij.x, jij.z);
    if (d.d < 8) langs.add(d.a.nr);
  }
  M.belVers = true;
  return { raak, langs: langs.size, aantal: V.verkeer.L.length };
});
console.log('verkeer', JSON.stringify(verkeer));
assert.equal(verkeer.raak, 0, 'Een auto rijdt door je heen');
assert.ok(verkeer.aantal <= 16, 'Meer dan zestien weggebruikers');

// ---- een kwartier verkeer met de trekker: iedereen blijft rijden, de kipper blijft achter de trekker ----
const kwartier = await p.evaluate(() => {
  const { V, M } = __md,
    { L } = V.verkeer,
    { kop, bak } = L.find((a) => a.trekker).trekker,
    vast = new Map(),
    u = { vast: 0, knik: 0, los: 0 };
  for (let t = 0; t < 900; t += 0.05) {
    V.tik(0.05, null, [], null);
    for (const a of L) {
      vast.set(a, a.v < 0.1 && !a.wachtRood ? (vast.get(a) || 0) + 0.05 : 0);
      u.vast = Math.max(u.vast, vast.get(a));
    }
    const k = kop.kijk - bak.kijk;
    u.knik = Math.max(u.knik, Math.abs(Math.atan2(Math.sin(k), Math.cos(k))));
    u.los = Math.max(u.los, Math.hypot(kop.x - bak.x, kop.z - bak.z));
  }
  M.belVers = true;
  return u;
});
console.log('trekker', JSON.stringify(kwartier));
assert.ok(kwartier.vast < 60, 'Het verkeer staat vast');
assert.ok(kwartier.knik < 0.8 && kwartier.los < 6.5, 'De kipper hangt niet meer achter de trekker');

// ---- foto ----
await p.keyboard.press('p');
await stap(2);
assert.ok(await p.isVisible('#fotobalk'));
assert.equal(await p.isVisible('#knoppen'), false);
await p.evaluate(() => {
  // klein beeld, dan duurt de test geen minuten
  const { M } = __md,
    maat = M.maat.bind(M);
  M.maat = (b, h, d, vast) => maat(b, h, d, vast && 1);
  M.kwaliteit = () => {};
  window.__klok = setInterval(() => __frame(1), 20);
});
const [bestand] = await Promise.all([p.waitForEvent('download', { timeout: 120000 }), p.click('#f_maak')]);
await p.evaluate(() => clearInterval(window.__klok));
console.log('foto', bestand.suggestedFilename());
assert.match(bestand.suggestedFilename(), /^maartensdijk-.*\.jpg$/);
await p.keyboard.press('p');
await stap(1);
assert.equal(await p.isVisible('#fotobalk'), false);

// ---- rondvlucht ----
await p.keyboard.press('m');
await p.click('#r_vlieg');
await wacht(() => __md.R.v?.doel);
await stap(2);
for (let i = 0; i < 8; i++) {
  assert.equal(await p.textContent('#gids .nr'), `${i + 1} van 8`);
  assert.ok(await p.getAttribute('#gids .bron a', 'href'), 'Halte zonder bron');
  await reken(60, 'R.v.cirkelt');
  assert.ok(await p.evaluate(() => __md.R.v.cirkelt), 'De helikopter komt niet aan bij halte ' + (i + 1));
  if (i === 3) {
    await stap(4);
    await foto('rondvlucht');
  }
  await p.keyboard.press('n');
}
assert.equal(await p.isVisible('#gids'), false);

// ---- spelcontroller ----
const y0 = await p.evaluate(() => __md.R.v.pos.y);
await knoppen({ in: [7] });
await reken(1.5);
await knoppen();
assert.ok((await p.evaluate(() => __md.R.v.pos.y)) > y0 + 2, 'RT laat de helikopter niet stijgen');
const camera = () => p.evaluate(() => __md.R.R.stand.heli),
  was = await camera();
await knoppen({ in: [3] });
await knoppen();
assert.notEqual(await camera(), was, 'Y kiest geen andere camera');
await knoppen({ in: [9] });
await knoppen();
assert.ok(await p.isVisible('#menu'));
await knoppen({ in: [1] });
await knoppen();
assert.equal(await p.isVisible('#menu'), false);
// de knop terug opent de kaart en B sluit hem weer
await druk(PAD_KNOP.terug);
assert.ok(await p.isVisible('#kaart'), 'De controller opent de kaart niet');
await druk(PAD_KNOP.b);
assert.equal(await p.isVisible('#kaart'), false, 'De controller sluit de kaart niet');
// op de kaart kies je met het kruisje een plek
await druk(PAD_KNOP.terug);
for (let i = 0; i < 20 && !(await actief()).startsWith('Dorpskerk'); i++) await druk(PAD_KNOP.neer);
assert.match(await actief(), /^Dorpskerk/, 'Het kruisje komt niet bij de borden op de kaart');
await druk(PAD_KNOP.a);
assert.equal(await p.isVisible('#kaart'), false, 'A kiest de plek niet');
await wacht(() => Math.hypot(__md.R.v.pos.x + 974.5, __md.R.v.pos.z + 15.5) < 40);
await p.evaluate(() => (__pad = null));

// ---- Engels ----
const teksten = () =>
    p.evaluate(() => {
      const l = [],
        w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      while (w.nextNode()) l.push(w.currentNode.nodeValue.trim());
      return l;
    }),
  nl = await teksten();
await p.keyboard.press('m');
await p.keyboard.press('m');
await p.click('#k_menu');
await p.click('#taal label:has([value=en])');
assert.equal(await p.getAttribute('html', 'lang'), 'en');
const en = await teksten();
assert.ok(en.includes('Map') && en.includes('Helicopter') && !en.includes('Kaart'), 'Niet alles is Engels');
await foto('engels');
await p.click('#taal label:has([value=nl])');
const terug = await teksten();
assert.deepEqual(
  terug.filter((x) => en.includes(x) && !nl.includes(x) && /[a-z]{2}/.test(x) && !/\d/.test(x)),
  [],
  'Terug naar het Nederlands laat iets Engels staan',
);
// ---- traag apparaat: beelden van een kwart tel geven hetzelfde als beelden van een zestigste ----
const traag = await p.evaluate(() => {
  const { R, M, VB } = __md,
    { auto, heli, f35, chinook } = R.vloot;
  // een lege, vlakke wereld
  Object.assign(M, { vast: () => false, hinder: () => false, bodem: () => 1, hoogte: () => -100, dakhoogte: () => 0 });
  const rij = (v, dt, pedalen, meet) => {
    v.neerzetten(0, 0, 0);
    Object.assign(v, { versnelling: 1, schakel: 0, toeren: 1, motor: true });
    if (v.traag) Object.assign(v.traag, { v: 0, z: 0, d: 0, h: 0 }); // de Chinook reageert vertraagd
    Object.assign(v.in, pedalen);
    for (let t = 0; t < 4 - 1e-9; t += dt) v.tik(dt);
    return meet(v);
  };
  const beide = (v, pedalen, meet) => [1 / 60, 0.25].map((dt) => +rij(v, dt, pedalen, meet).toFixed(2));
  const uit = {
    auto: beide(auto, { gas: 1, rem: 0, stuur: 0, hand: 0 }, (v) => v.snelheid),
    heli: beide(heli, { v: 0, d: 0, z: 0, h: 1 }, (v) => v.pos.y),
    f35: beide(f35, { v: 0, d: 0, z: 0, h: 1 }, (v) => v.pos.y),
    chinook: beide(chinook, { v: 0, d: 0, z: 0, h: 1 }, (v) => v.pos.y),
  };
  // de voetbal rolt in een tel even ver
  uit.bal = [1 / 60, 0.25].map((dt) => {
    VB.opnieuw();
    VB.v.set(0, 0, -6);
    for (let t = 0; t < 1 - 1e-9; t += dt) VB.tik(dt, null);
    return +(-VB.p.z).toFixed(2);
  });
  // een muur die steeds half in de rotor zit duwt per tel even hard, bij elke beeldsnelheid
  M.hoogte = (x) => (x > heli.pos.x ? 1000 : -100);
  uit.duw = [1 / 60, 1 / 30, 1 / 20].map((dt) => {
    heli.pos.set(0, 5, 0);
    heli.v.set(0, 0, 0);
    for (let t = 0; t < 1 - 1e-9; t += dt) heli.bots(dt);
    return +-heli.pos.x.toFixed(2);
  });
  return uit;
});
console.log('traag apparaat', JSON.stringify(traag));
for (const soort of ['auto', 'heli', 'f35', 'chinook', 'bal']) {
  const [vlot, sloom] = traag[soort];
  assert.ok(vlot > 1 && Math.abs(sloom - vlot) < vlot * 0.08, `${soort} gedraagt zich anders op een traag apparaat`);
}
assert.ok(
  traag.duw.every((d) => Math.abs(d - 7.2) < 0.2),
  'Een muur duwt niet bij elke beeldsnelheid even hard',
);
await b.close();
s.stop();
console.log(fouten ? `MISLUKT: ${fouten} fout(en)` : 'goed');
process.exitCode = fouten ? 1 : 0;
