// Vliegt alle levels van het ringenspel na met een automatische piloot en loopt het spel zelf door als bezoeker.
//   node test/ringen.mjs            beelden komen in werk/ringen_*.png
//   MOB=1 node test/ringen.mjs      als telefoon, alleen de vensters en de knoppen
import path from 'path';
import assert from 'node:assert/strict';
import { browser, luister, server, WERK } from './gereedschap.mjs';
import { LEVELS, Ringen, route, sterren } from '../src/ringen.js';

// ---- rekenen, zonder browser ----
assert.equal(LEVELS.length, 10);
{
  const uit = [],
    spel = new Ringen({ raak: (p, r) => uit.push([p, r]), mis: () => uit.push('mis'), klaar: (u) => uit.push(u) }),
    // een vlucht recht door het midden, met zoveel meter per beeld en de ringen in mis ernaast
    vlieg = (stap, mis = []) => {
      uit.length = 0;
      const b = spel.begin(0),
        R = spel.ringen;
      spel.tik(3.1, b);
      const P = [b, ...R.map((q, i) => ({ x: q.x, y: q.y + (mis.includes(i) ? q.r + 5 : 0), z: q.z }))],
        l = R.at(-1);
      P.push({ x: l.x + l.nx * 300, y: l.y, z: l.z + l.nz * 300 });
      for (let i = 1; i < P.length && spel.aan; i++) {
        const [a, c] = [P[i - 1], P[i]],
          n = Math.ceil(Math.hypot(c.x - a.x, c.z - a.z) / stap);
        for (let k = 1; k <= n && spel.aan; k++)
          spel.tik(0.01, {
            x: a.x + ((c.x - a.x) * k) / n,
            y: a.y + ((c.y - a.y) * k) / n,
            z: a.z + ((c.z - a.z) * k) / n,
          });
      }
      return uit.at(-1);
    },
    fijn = vlieg(1.7),
    grof = vlieg(90);
  assert.equal(fijn.goed, 6);
  assert.equal(fijn.sterren, 3);
  assert.equal(grof.goed, 6, 'Op een traag apparaat vlieg je door ringen heen zonder dat het telt');
  const half = vlieg(1.7, [2]);
  assert.deepEqual([half.goed, half.sterren], [5, 2]);
  assert.ok(half.punten < fijn.punten);
  assert.equal(vlieg(1.7, [0, 1, 2]).sterren, 0, 'Met de helft gemist is een level toch gehaald');
  // wie wegvliegt, blijft niet eeuwig hangen
  uit.length = 0;
  spel.begin(3);
  for (let t = 0; t < 200 && spel.aan; t += 0.1) spel.tik(0.1, { x: 9000, y: 500, z: 9000 });
  assert.equal(uit.at(-1).sterren, 0);
  assert.equal(sterren(10, 10), 3);
}

const { MOB } = process.env,
  s = await server(),
  b = await browser(),
  c = await b.newContext(
    MOB
      ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true }
      : { viewport: { width: 960, height: 540 } },
  ),
  p = await c.newPage();
let fouten = 0;
p.on('pageerror', () => fouten++);
// een shader die niet klopt geeft geen fout in de pagina, alleen een melding
p.on('console', (m) => /THREE.WebGLProgram|INVALID_OPERATION/.test(m.text()) && fouten++);
luister(p);
await p.addInitScript(() => {
  // de tekenlus zelf doorstappen, met een klok die per beeld 33 ms verder gaat
  let rij = [],
    nu = 0;
  window.requestAnimationFrame = (f) => rij.push(f);
  window.__frame = (n = 1) => {
    for (let i = 0; i < n; i++) {
      nu = Math.max(nu + 33, performance.now());
      const l = rij;
      rij = [];
      for (const f of l) f(nu);
      window.__md?.M.R.getContext().finish();
    }
  };
  localStorage.setItem('md_kw', '"laag"');
});
const foto = (n) => p.screenshot({ path: path.join(WERK, `ringen_${MOB ? 'mob_' : ''}${n}.png`) }),
  stap = async (n) => {
    for (let i = 0; i < n; i += 4) await p.evaluate((n) => __frame(n), Math.min(4, n - i));
  },
  wacht = (f) => p.waitForFunction(f, null, { timeout: 60000, polling: 100 });
await p.goto(s.url);
await wacht(() => window.__md?.R.vloot.chinook && __md.V.klaar);
await p.evaluate(() => __md.M.maat(innerWidth, innerHeight, 1));
await stap(2);

// ---- van het startscherm naar level 1 ----
await p.click('#b_ringen');
await p.waitForSelector('#ringkies[open]');
assert.equal(await p.locator('#rk_lijst button').count(), 10);
assert.equal(await p.locator('#rk_lijst button:enabled').count(), 1, 'Alleen level 1 hoort open te zijn');
await p.waitForTimeout(400);
await stap(2);
await foto('levels');
const past = await p.evaluate(() => {
  const r = document.querySelector('#ringkies').getBoundingClientRect();
  return r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight;
});
assert.ok(past, 'Het venster met levels past niet op het scherm');
await p.locator('#rk_lijst button').first().click();
await wacht(() => __md.RG.aan);
await stap(3);
assert.ok(await p.isVisible('#ringstand'));
assert.ok(!(await p.isVisible('#boven')), 'De knoppen staan door de stand heen');
assert.equal(await p.textContent('#rg_ring'), 'Ring 1 van 6');

// ---- de piloot: stuurt met dezelfde knoppen als een speler ----
await p.evaluate(() => {
  const klem = (v, a, b) => Math.max(a, Math.min(b, v)),
    hoekje = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  window.piloot = () => {
    const { R, RG } = __md,
      { v } = R,
      vaart = Math.max(40, v.snelheid),
      // het toestel reageert traag: reken vanaf waar het zo meteen is
      straks = 0.42,
      k = v.kijk + v.draai * straks * 0.6,
      px = v.midden.x - Math.sin(k) * vaart * straks,
      pz = v.midden.z - Math.cos(k) * vaart * straks;
    let i = RG.i,
      q = RG.ringen[i];
    if (!q) return;
    const voorbij = (q.x - px) * q.nx + (q.z - pz) * q.nz < 25;
    if (voorbij && RG.ringen[i + 1]) q = RG.ringen[++i];
    const dx = q.x - px,
      dz = q.z - pz,
      d = Math.max(25, Math.hypot(dx, dz)),
      // een vloeiende lijn die in het midden uitkomt, met de neus de goede kant op
      opzij = dx * Math.cos(k) - dz * Math.sin(k),
      draai = hoekje(k - Math.atan2(-q.nx, -q.nz)),
      krom = d < 40 ? 0 : (6 * opzij) / d ** 2 - (2 * draai) / d,
      n = RG.ringen[i + 1],
      bocht = n
        ? Math.abs(hoekje(Math.atan2(-n.nx, -n.nz) - Math.atan2(-q.nx, -q.nz))) / Math.hypot(n.x - q.x, n.z - q.z)
        : 0,
      // klimmen en dan weer dalen vraagt ook om minder vaart
      knik = n ? Math.abs((n.y - q.y) / Math.hypot(n.x - q.x, n.z - q.z) - (q.y - v.midden.y) / d) / d : 0,
      wil = klem(
        Math.min(Math.sqrt(34 / Math.max(bocht, Math.abs(krom), 1e-4)), Math.sqrt(12 / Math.max(knik, 1e-4))),
        95,
        165,
      );
    v.in.d = klem((krom * vaart) / Math.min(0.95, 64 / vaart), -1, 1);
    v.in.v = klem((wil - v.snelheid) * 0.1, -1, 0.8);
    v.in.z = 0;
    const eerst = RG.ringen[RG.i],
      weg = Math.max(25, Math.hypot(eerst.x - v.midden.x, eerst.z - v.midden.z)),
      klim = voorbij ? v.v.y : ((eerst.y - v.midden.y) / weg) * vaart;
    v.in.h = klem((klim * (voorbij ? 1 : 1.25)) / ((klim > 0 ? 9 : 7) + 0.42 * vaart), -1, 1);
  };
  /** vliegt een level uit zonder te tekenen */
  window.vlucht = (n, dt = 1 / 30) => {
    const { R, RG, M } = __md;
    let uit = null,
      klap = 0;
    const was = RG.op.klaar,
      stoot = R.opStoot;
    RG.op.klaar = (u) => (uit = u);
    R.opStoot = () => klap++;
    R.v.inLucht(RG.begin(n, (x, z) => M.hoogte(x, z)));
    const duur = RG.duur,
      laagst = Math.min(...RG.ringen.map((q) => q.y - q.r - M.hoogte(q.x, q.z)));
    for (let t = 0; t < 300 && !uit; t += dt) {
      piloot();
      R.v.tik(dt);
      RG.tik(dt, R.v.midden);
    }
    RG.op.klaar = was;
    R.opStoot = stoot;
    return { ...uit, duur, klap, laagst: +laagst.toFixed(1) };
  };
});

// ---- level 1 in het echte spel, met de tekenlus erbij ----
await stap(8);
await foto('begin');
await p.evaluate(() => {
  // de piloot zit aan de knoppen in plaats van het toetsenbord
  const { R } = __md;
  window.__invoer = R.invoer;
  R.invoer = () => piloot();
});
await p.evaluate(() => {
  const { R, RG } = __md;
  // tot vlak voor ring 2 zonder tekenen
  for (let t = 0; t < 60 && RG.i < 1; t += 1 / 30) {
    R.tik(1 / 30);
    RG.tik(1 / 30, R.v.midden);
  }
  __md.M.belVers = true;
});
await stap(8);
await foto('onderweg');
assert.match(await p.textContent('#rg_ring'), /^Ring 2 van 6$/);
assert.ok(parseInt(await p.textContent('#rg_punten')) >= 100);

if (MOB) {
  await p.locator('#rg_stop').tap();
  await stap(2);
  assert.equal(await p.evaluate(() => __md.RG.aan), false);
  assert.ok(await p.isVisible('#k_ringen'), 'De knop voor het ringenspel is weg in de F-35');
  await foto('knoppen');
} else {
  await p.evaluate(() => {
    const { R, RG } = __md;
    for (let t = 0; t < 90 && RG.aan; t += 1 / 30) {
      R.tik(1 / 30);
      RG.tik(1 / 30, R.v.midden);
    }
    R.invoer = __invoer;
  });
  await p.waitForSelector('#ringuit[open]');
  await stap(2);
  await foto('uitslag');
  assert.equal(await p.textContent('#ru_kop'), 'Level 1 gehaald!');
  assert.ok(await p.isVisible('#ru_verder'));
  assert.match(await p.textContent('#ru_uitleg'), /Je verdient €240\./);
  const bewaard = await p.evaluate(() => JSON.parse(localStorage.getItem('md_ringen')));
  assert.equal(bewaard[0].sterren, 3);
  await p.click('#ru_verder');
  await wacht(() => __md.RG.aan);
  assert.equal(await p.evaluate(() => __md.RG.n), 1, 'Volgend level gaat niet naar level 2');
  // andere toetsen halen je niet uit het spel, O wel
  await p.keyboard.press('r');
  await p.keyboard.press('m');
  await stap(1);
  assert.ok(await p.evaluate(() => __md.RG.aan && __md.R.v.soort === 'f35'));
  await p.keyboard.press('i');
  await stap(1);
  assert.ok(!(await p.isVisible('#ringstand')));
  assert.equal(await p.evaluate(() => __md.RG.beeld.lijst.length), 0, 'Er blijven ringen hangen na het stoppen');
  assert.ok(await p.isVisible('#boven'));

  // ---- alle levels zijn te halen, met het echte vlieggedrag ----
  for (let n = 0; n < 10; n++) {
    const u = await p.evaluate((n) => vlucht(n), n);
    console.log(
      `level ${n + 1}: ${u.goed}/${u.aantal} ringen, ${u.over} van ${u.duur} s over, ${u.punten} punten, ruimte ${u.laagst} m, ${u.klap} klappen`,
    );
    assert.ok(u.goed >= u.aantal * 0.8 && u.over > 0, `Level ${n + 1} is niet te halen: ` + JSON.stringify(u));
    assert.ok(u.laagst > 3 && !u.klap, `In level ${n + 1} staat iets in de weg: ` + JSON.stringify(u));
  }
}
assert.equal(route(LEVELS[0]).length, 6);
await b.close();
s.stop();
console.log(fouten ? `MISLUKT: ${fouten} fout(en)` : 'goed');
process.exitCode = fouten ? 1 : 0;
