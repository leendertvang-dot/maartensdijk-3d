// Samen spelen: eerst het rekenwerk, dan twee bezoekers die elkaar via een echte verbinding zien.
//   node test/samen.mjs             beelden komen in werk/samen_*.png
//   MOB=1 node test/samen.mjs       de tweede bezoeker heeft een telefoon
//   BEELD=0 node test/samen.mjs     zonder beelden, dat gaat sneller
// De server om elkaar te vinden draait hier zelf, dus de test heeft geen internet nodig.
import path from 'path';
import assert from 'node:assert/strict';
import { PeerServer } from 'peer';
import { browser, luister, server, WERK } from './gereedschap.mjs';
import { SOORTEN, Volger, keurStand, leesCode, maakStand, nieuweCode } from '../src/samen.js';

// ---- rekenen, zonder browser ----
{
  for (let i = 0; i < 200; i++) assert.equal(leesCode(nieuweCode()).length, 6);
  assert.equal(leesCode('ab-cd 23'), 'ABCD23');
  assert.equal(leesCode('https://voorbeeld.nl/#kamer=ABCD23'), 'ABCD23');
  for (const fout of ['', 'ABC', 'ABCD2345', 'ABCD10', 'https://voorbeeld.nl/'])
    assert.equal(leesCode(fout), null, fout);

  const s = (t, x, soort = 'auto', kijk = 0) => maakStand(soort, t, { x, z: 0, kijk, vaart: 10 });
  assert.deepEqual(keurStand(s(5, 1)), s(5, 1));
  for (const fout of [null, 1, 'x', {}, [], [1, 2], s(5, 1).slice(1), s(5, 1).with(2, 'a'), s(5, 1).with(2, NaN)])
    assert.equal(keurStand(fout), null, 'Raar bericht komt erdoor: ' + JSON.stringify(fout));
  assert.equal(keurStand(s(5, 1).with(0, SOORTEN.length)), null);
  assert.equal(keurStand(s(5, 1).with(2, 1e9)), null);
  assert.equal(keurStand(s(5, 1).with(0, -1)), null);

  // 10 m/s met berichten die tot 60 ms later komen dan verstuurd: de beweging blijft gelijkmatig
  const v = new Volger();
  let vorig = null,
    n = 0,
    zaad = 7;
  const rij = [];
  for (let t = 0; t < 4000; t += 50)
    rij.push([t + 90000 + 20 + ((zaad = (zaad * 137) % 101) / 101) * 60, s(t, t / 100)]);
  for (let nu = 90000; nu < 93900; nu += 16) {
    while (rij.length && rij[0][0] <= nu) v.voeg(rij.shift()[1], nu);
    const q = v.op(nu)?.s;
    if (q && vorig !== null && nu > 90600) {
      const vaart = (q[2] - vorig) / 0.016;
      assert.ok(vaart > 6 && vaart < 14, 'Schokkerig: ' + vaart.toFixed(1) + ' m/s op ' + nu);
      n++;
    }
    vorig = q ? q[2] : null;
  }
  assert.ok(n > 150);
  // valt de lijn stil, dan gokt hij even vooruit en blijft daarna staan
  const ver = v.op(94500).s[2];
  assert.ok(ver > 39 && ver < 43, 'Rijdt door zonder berichten: ' + ver);
  assert.equal(v.op(99000).s[2], ver);
  // over het noorden heen draait hij de korte kant om
  const w = new Volger();
  w.voeg(s(0, 0, 'loop', 3.1), 0);
  w.voeg(s(100, 0, 'loop', -3.1), 100);
  assert.ok(Math.abs(Math.abs(w.op(180).s[5]) - Math.PI) < 0.1);
  // achttien tellen vastgelopen: alle berichten komen in een klap, en daarna loopt hij meteen weer gelijk
  const z = new Volger();
  z.voeg(s(0, 0), 20);
  z.op(20);
  for (let t = 50; t <= 18000; t += 50) z.voeg(s(t, t / 100), 18020);
  assert.ok(Math.abs(z.op(18040).s[2] - 179) < 2, 'Loopt achter na vastlopen');
  // verplaatst via de kaart: niet door het hele dorp schuiven
  const m = new Volger();
  m.voeg(s(0, 0), 0);
  m.voeg(s(50, 900), 50);
  assert.ok([0, 900].includes(m.op(155).s[2]));
  // ook als er een seconde geen bericht kwam; een F-35 kan die afstand wel echt gevlogen hebben
  for (const [soort, glijdt] of [
    ['fiets', false],
    ['f35', true],
  ]) {
    const g = new Volger();
    g.voeg(s(0, 0, soort), 0);
    g.voeg(s(1000, 300, soort), 1000);
    g.op(0);
    const x = g.op(1000).s[2];
    assert.equal(x > 1 && x < 299, glijdt, soort + ' staat op ' + x);
  }
  // instappen: het oude ding blijft tot het nieuwe er is
  const i = new Volger();
  i.voeg(s(0, 0, 'loop'), 0);
  i.voeg(s(50, 1, 'auto'), 50);
  assert.equal(SOORTEN[i.op(155).s[0]], 'loop');
  assert.equal(SOORTEN[i.op(185).s[0]], 'auto');
}
console.log('rekenen goed');

const mob = !!process.env.MOB,
  POORT = 9100 + (process.pid % 800),
  zoek = PeerServer({ port: POORT, host: '127.0.0.1', path: '/' }),
  s = await server(),
  b = await browser();
let fouten = 0;
async function bezoeker(naam, telefoon) {
  const c = await b.newContext(
      telefoon
        ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }
        : { viewport: { width: 960, height: 540 } },
    ),
    p = await c.newPage();
  p.on('pageerror', () => fouten++);
  p.on('console', (m) => /THREE.WebGLProgram|INVALID_OPERATION/.test(m.text()) && fouten++);
  luister(p);
  await p.addInitScript((port) => {
    window.__samen = { host: '127.0.0.1', port, path: '/', secure: false, config: { iceServers: [] } };
    // de tekenlus zelf doorstappen
    let rij = [];
    window.requestAnimationFrame = (f) => rij.push(f);
    window.__frame = (n = 1) => {
      for (let i = 0; i < n; i++) {
        const l = rij;
        rij = [];
        for (const f of l) f(performance.now());
        const R = window.__md?.M.R;
        if (!R) continue;
        // Wachten tot het beeld klaar is. In Chrome doet finish() dat niet: zonder videokaart hopen de beelden zich dan op, en
        // staat de computer zo lang vast dat de spelers elkaar kwijtraken.
        R.setRenderTarget(null);
        R.getContext().readPixels(0, 0, 1, 1, 0x1908, 0x1401, new Uint8Array(4));
      }
    };
    localStorage.setItem('md_kw', '"laag"');
    localStorage.setItem('md_geluid', 'false');
  }, POORT);
  const q = {
    p,
    naam,
    stap: (n = 1) => p.evaluate((n) => __frame(n), n),
    wacht: (f, a) => p.waitForFunction(f, a, { timeout: 60000, polling: 100 }),
    foto: (n) =>
      process.env.BEELD !== '0' &&
      p.screenshot({ path: path.join(WERK, `samen_${mob ? 'mob_' : ''}${n}.png`), timeout: 120000 }),
    async open(hash = '') {
      await p.goto(s.url + hash);
      await q.wacht(() => window.__md?.R.vloot.parachute && __md.V.klaar);
      await p.evaluate(() => __md.M.maat(innerWidth, innerHeight, 1));
      await q.stap(2);
    },
  };
  return q;
}
const A = await bezoeker('A'),
  B = await bezoeker('B', mob);
/** beide pagina's een tijdje laten lopen */
const samen = async (ms) => {
  for (const eind = Date.now() + ms; Date.now() < eind;) await Promise.all([A.stap(), B.stap()]);
};
/** hoe B speler 0 ziet */
const ziet = (q, id) =>
  q.p.evaluate((id) => {
    const g = __md.SM.gasten.G.get(id);
    return g && { soort: g.soort, x: g.x, y: g.v?.g.position.y, z: g.z, beeld: !!g.v?.g.visible, vaart: g.vaart };
  }, id);
await Promise.all([A.open(), B.open()]);

// ---- een kamer maken ----
await A.p.click('#b_samen');
await A.p.waitForTimeout(300);
await A.foto('venster');
await A.p.fill('#sm_code', 'AB');
await A.p.press('#sm_code', 'Enter');
assert.match(await A.p.textContent('#sm_fout'), /zes letters/);
await A.p.click('#sm_maak');
await A.wacht(() => __md.SM.aan);
const code = await A.p.textContent('#sm_kamer');
assert.equal(leesCode(code), code);
assert.ok(await A.p.isVisible('#sm_link'));
await A.p.waitForTimeout(600);
await samen(300);
await A.foto('kamer');
assert.equal(await A.p.locator('#sm_wie li').count(), 1);
await A.p.click('#samen .dicht');
const plein = await A.p.evaluate(() => {
  // in het open veld, dan staat er niets tussen
  __md.S.zet(-624, -175, 0);
  return { x: __md.S.x, z: __md.S.z };
});

// ---- een kamer die niet bestaat ----
await B.p.evaluate(() => document.querySelector('#b_samen').click());
await B.p.fill('#sm_code', code === 'ABCDEF' ? 'ABCDEG' : 'ABCDEF');
await B.p.press('#sm_code', 'Enter');
await B.wacht(() => /bestaat niet/.test(document.querySelector('#sm_fout').textContent));

// ---- meedoen via de link ----
await B.open('?link#kamer=' + code);
assert.ok(await B.p.isVisible('#samen'), 'De link opent het venster niet');
assert.equal(await B.p.inputValue('#sm_code'), code);
await B.p.waitForTimeout(300);
await B.foto('link');
await B.p.press('#sm_mee', 'Enter');
await B.wacht(() => __md.SM.aan);
await samen(2200);
assert.equal(await A.p.evaluate(() => __md.SM.spelers.length), 2);
assert.equal(await B.p.evaluate(() => __md.SM.id), 1);
const bij = await B.p.evaluate(() => ({ x: __md.S.x, z: __md.S.z }));
assert.ok(Math.hypot(bij.x - plein.x, bij.z - plein.z) < 8, 'Wie met een link komt begint niet bij de ander');
/** wacht tot B speler 0 zo ziet: op een drukke computer kan een model even op zich laten wachten */
const tot = async (soort) => {
  let q;
  for (let i = 0; i < 40 && !((q = await ziet(B, 0))?.beeld && q.soort === soort); i++) await samen(500);
  return q;
};
let q = await tot('loop');
assert.equal(q.soort, 'loop');
assert.ok(q.beeld && Math.hypot(q.x - plein.x, q.z - plein.z) < 0.5, JSON.stringify(q));
assert.ok((await B.p.isVisible('#bordjes div')) || (await B.p.locator('#bordjes div').count()) === 1);

// ---- elkaar aankijken ----
const kijkNaar = (w, id) =>
  w.p.evaluate((id) => {
    const g = __md.SM.gasten.G.get(id),
      { S } = __md;
    S.kijk = Math.atan2(S.x - g.x, S.z - g.z);
    S.hoogte = -0.05;
  }, id);
await Promise.all([kijkNaar(A, 1), kijkNaar(B, 0)]);
await samen(1500);
await Promise.all([A.foto('lopen_a'), B.foto('lopen_b')]);
assert.equal(await B.p.locator('#bordjes div:not([hidden]) b').textContent(), 'Rood');
assert.equal(await A.p.locator('#bordjes div:not([hidden]) b').textContent(), 'Blauw');

await A.p.evaluate(() => {
  const { S } = __md;
  S.kijk += 1.2;
  S.t.v = S.t.snel = 1;
});
await samen(500);
await kijkNaar(B, 0);
await samen(150);
await B.foto('rennen');
await A.p.evaluate(() => __md.S.stop());

// ---- een computer die even vastloopt, raakt de ander niet kwijt ----
await Promise.all([
  B.p.evaluate((ms) => {
    for (const eind = performance.now() + ms; performance.now() < eind;);
  }, 18000),
  (async () => {
    for (const eind = Date.now() + 17000; Date.now() < eind;) {
      await A.stap();
      await A.p.waitForTimeout(200);
    }
  })(),
]);
await samen(1500);
assert.ok(await ziet(B, 0), 'B is A kwijt na even vastlopen');
assert.ok(await ziet(A, 1), 'A is B kwijt terwijl die even vastliep');
// en na slaapstand: een minuut lang niets gehoord, maar ook zelf niets gedaan
for (const [w, id] of [
  [A, 1],
  [B, 0],
]) {
  await w.p.evaluate(() => {
    const { lijn } = __md.SM;
    lijn.geklopt -= 60000;
    for (const [n, t] of lijn.gezien) lijn.gezien.set(n, t - 60000);
    lijn.klop();
  });
  assert.ok(await ziet(w, id), 'Na slaapstand is de ander weg');
}

// ---- in elk voertuig zien ze elkaar ----
for (const [soort, gas] of [
  ['auto', () => (__md.S.t.v = 1)],
  ['trekker', () => (__md.S.t.v = 1)],
  ['heli', () => (__md.S.t.op = 1)],
  ['chinook', () => (__md.S.t.op = 1)],
  ['f35', () => (__md.S.t.op = 1)],
]) {
  await A.p.evaluate(async (soort) => {
    const { R, S } = __md;
    S.stop();
    if (R.v) {
      R.v.motor = false;
      R.klaar();
    }
    await R.neem(soort);
  }, soort);
  await A.p.evaluate(gas);
  // niet wachten tot de rotor op toeren is
  await A.p.evaluate(() => {
    const { v } = __md.R;
    if (!v.lucht) return;
    v.toeren = 1;
    v.pos.y += 9;
    v.staat = false;
  });
  await samen(1300);
  await A.p.evaluate(() => {
    for (const k in __md.S.t) __md.S.t[k] = 0;
  });
  await tot(soort);
  const echt = await A.p.evaluate(() => {
    const { v } = __md.R;
    return { x: v.x, y: v.g.position.y, z: v.z };
  });
  q = await ziet(B, 0);
  assert.equal(q.soort, soort);
  assert.ok(q.beeld, soort + ' is niet te zien');
  assert.ok(Math.hypot(q.x - echt.x, q.z - echt.z) < 25, soort + ' staat verkeerd ' + JSON.stringify([q, echt]));
  await B.p.evaluate(() => {
    const g = __md.SM.gasten.G.get(0),
      { S } = __md;
    S.zet(g.x + 9, g.z + 9);
    S.kijk = Math.atan2(S.x - g.x, S.z - g.z);
    S.hoogte = Math.atan2((g.v.g.position.y || 0) - 0.6, 13);
  });
  if (process.env.BEELD !== '0') await samen(500);
  await B.foto(soort);
  console.log(soort, JSON.stringify(q));
}
// ---- fietsen ----
await A.p.evaluate(() => {
  __md.R.klaar();
  document.querySelector('#k_fiets').click();
});
await A.wacht(() => __md.fiets()?.rijdt);
await samen(1500);
q = await tot('fiets');
assert.equal(q.soort, 'fiets');
await B.p.evaluate(() => {
  const g = __md.SM.gasten.G.get(0),
    { S } = __md;
  S.zet(g.x + 2.5, g.z + 2.5);
  S.kijk = Math.atan2(S.x - g.x, S.z - g.z);
  S.hoogte = -0.12;
});
await samen(700);
await B.foto('fiets');

// ---- erheen, en de lijst ----
await A.p.evaluate(() => __md.S.zet(__md.S.x + 300, __md.S.z));
await samen(600);
await B.p.evaluate(() => document.querySelector('#k_samen').click());
await samen(1300);
assert.equal(await B.p.locator('#sm_wie li').count(), 2);
await B.foto('lijst');
await B.p.locator('#sm_wie button:visible').click();
await samen(1200);
const d = await B.p.evaluate(() => {
  const g = __md.SM.gasten.G.get(0);
  return Math.hypot(g.x - __md.S.x, g.z - __md.S.z);
});
assert.ok(d < 8, 'Ga erheen brengt je er niet: ' + d);

// ---- rare berichten doen niets ----
await B.p.evaluate(() => {
  const c = __md.SM.lijn.lijnen.get(0);
  for (const d of [5, 'x', { ik: 'x' }, { ik: [1, 2] }, { ik: Array(13).fill(null) }, { s: 3 }, { wie: 'x' }])
    c.send(d);
});
await samen(500);
assert.equal(await A.p.evaluate(() => __md.SM.spelers.length), 2);

// ---- eruit ----
await B.p.evaluate(() => __md.SM.stop());
await A.wacht(() => __md.SM.spelers.length === 1);
assert.equal(await A.p.locator('#bordjes div:not([hidden])').count(), 0);
await B.p.evaluate((c) => __md.SM.kom(c), code);
await samen(800);
assert.equal(await A.p.evaluate(() => __md.SM.spelers.length), 2, 'Terugkomen lukt niet');
await A.p.evaluate(() => __md.SM.stop());
await B.wacht(() => !__md.SM.aan);
assert.match(await B.p.textContent('#sm_fout'), /gesloten/);
assert.equal(fouten, 0, 'Er waren fouten in de pagina');
await b.close();
s.stop();
console.log('goed');
process.exit();
