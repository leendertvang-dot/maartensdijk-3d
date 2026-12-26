// Beklimt als bezoeker de toren van de Dorpskerk: door het deurtje in het portaal, de trap op langs het uurwerk en de klok, de
// omloop rond, verrekijker, en weer terug naar buiten. Met beeld erachter komen er plaatjes in werk/torenklim_*.jpg.
//   node test/torenklim.mjs            laptop
//   MOB=1 node test/torenklim.mjs      telefoon
import path from 'path';
import assert from 'node:assert/strict';
import { browser, luister, server, WERK } from './gereedschap.mjs';
import { KIJK, naarDorp, naarKerk } from '../src/kerk.js';
import {
  kijkNaar,
  KLOK,
  LUIK,
  naarToren,
  OMLOOP,
  PLEK,
  TOP,
  Torenklim,
  vanToren,
  vloer,
  VLOER,
} from '../src/torenklim.js';

// ---- rekenen, zonder browser ----
{
  const [a, b] = naarToren(...vanToren(1, 2));
  assert.ok(Math.hypot(a - 1, b - 2) < 1e-6);
  // de toren staat om het portaal van de kerk heen
  const [l, r] = naarKerk(PLEK.x, PLEK.z);
  assert.ok(l > 1.5 && l < 3 && Math.abs(r) < 0.5);
  const T = new Torenklim(),
    raak = (a, b, h) => {
      T.h = h;
      const [x, z] = vanToren(a, b);
      for (let k = 0; k < 8; k++)
        if (T.vast(x + Math.cos(k * 0.7854) * 0.27, z + Math.sin(k * 0.7854) * 0.27)) return true;
      return T.vast(x, z);
    };
  // wie overal loopt waar het kan, komt boven, en valt nergens meer dan een halve meter
  T.begin('onder');
  const gezien = new Set(),
    rij = [[0, 1.35, VLOER]];
  let hoog = 0;
  while (rij.length) {
    const [a, b, h] = rij.pop(),
      s = [a / 0.05, b / 0.05, h * 20].map(Math.round).join();
    if (gezien.has(s)) continue;
    gezien.add(s);
    hoog = Math.max(hoog, h);
    for (const [p, q] of [
      [0.05, 0],
      [-0.05, 0],
      [0, 0.05],
      [0, -0.05],
    ]) {
      if (raak(a + p, b + q, h)) continue;
      const y = vloer(a + p, b + q, h);
      assert.ok(y !== null && Math.abs(y - h) < 0.5);
      rij.push([a + p, b + q, y]);
    }
  }
  assert.ok(Math.abs(hoog - TOP) < 1e-6, `je komt maar tot ${hoog}`);
  // boven kun je helemaal rond, maar niet over het hek
  T.begin('boven');
  const rond = new Set(),
    r2 = [LUIK];
  while (r2.length) {
    const [a, b] = r2.pop(),
      s = [a / 0.03, b / 0.03].map(Math.round).join();
    if (rond.has(s) || raak(a, b, OMLOOP)) continue;
    rond.add(s);
    assert.ok(Math.max(Math.abs(a), Math.abs(b)) < 2.44);
    for (const [p, q] of [
      [0.03, 0],
      [-0.03, 0],
      [0, 0.03],
      [0, -0.03],
    ])
      r2.push([a + p, b + q]);
  }
  for (const [a, b] of [
    [0, -2.15],
    [2.15, 0],
    [0, 2.15],
    [-2.15, 0],
  ])
    assert.ok(
      [...rond].some((s) => {
        const [p, q] = s.split(',').map((e) => e * 0.03);
        return Math.hypot(p - a, q - b) < 0.15;
      }),
    );
  // de klok dempt vanzelf uit
  const [x, z] = vanToren(-1.5, 0);
  T.begin('onder');
  T.h = KLOK.y;
  assert.equal(T.doe(x, z), 'klok');
  assert.equal(T.doe(x, z), null);
  let uit = 0;
  for (let i = 0; i < 60 * 25; i++) {
    T.tik(1 / 60, { x, z, vx: 0, vz: 0 });
    uit = Math.max(uit, Math.abs(T.slag.hoek));
  }
  assert.ok(uit > 0.2 && uit < 0.7 && Math.abs(T.slag.hoek) < 0.01);
}
console.log('rekenen goed');

// ---- als bezoeker ----
const mob = !!process.env.MOB,
  metBeeld = process.argv.includes('beeld'),
  s = await server(),
  b = await browser(),
  p = await (
    await b.newContext(
      mob
        ? {
            viewport: { width: 844, height: 390 },
            isMobile: true,
            hasTouch: true,
          }
        : { viewport: { width: 960, height: 540 } },
    )
  ).newPage(),
  fouten = [];
p.on('pageerror', (e) => fouten.push(e.message));
p.on('console', (m) => /THREE.*(Shader|Program)|ERROR:/.test(m.text()) && fouten.push(m.text().slice(0, 900)));
luister(p);
await p.addInitScript(() => {
  window.requestAnimationFrame = (f) => {
    window.__f = f;
    return 1;
  };
  window.__stap = (n, blind) => {
    const { M } = window.__md,
      teken = M.teken;
    if (blind) M.teken = () => {};
    window.__t ??= performance.now() + 1e4;
    for (let i = 0; i < n; i++) window.__f?.((window.__t += 1000 / 60));
    M.teken = teken;
  };
  try {
    localStorage.setItem('md_kw', '"laag"');
    localStorage.setItem('md_geluid', 'true');
  } catch {}
});
const stap = (n, blind = true) => p.evaluate(([n, b]) => __stap(n, b), [n, blind]),
  foto = async (n) => {
    // ook zonder foto's een keer tekenen: zo valt een kapotte shader op
    await stap(metBeeld ? 10 : 1, false);
    if (!metBeeld) return;
    await p.evaluate(() => __md.M.R.getContext().finish());
    const naam = path.join(WERK, `torenklim_${mob ? 'mob_' : ''}${n}.jpg`);
    await p.screenshot({ path: naam, quality: 90, type: 'jpeg', timeout: 120000 });
  },
  zet = (l, r, k, h = 0) =>
    p.evaluate(
      ([x, z, k, h]) => {
        __md.S.zet(x, z, k);
        __md.S.hoogte = h;
      },
      [...naarDorp(l, r), KIJK - k, h],
    ),
  loop = async (n) => {
    await p.evaluate(() => (__md.S.t.v = 1));
    await stap(n);
    await p.evaluate(() => (__md.S.t.v = 0));
  },
  lees = () =>
    p.evaluate(() => ({
      binnen: __md.TB.binnen,
      zaal: !!__md.M.zaal,
      kerk: __md.KB.binnen,
      waar: __md.TB.K.waar,
      h: __md.S.h,
      oog: __md.M.cam.position.y,
      fov: __md.M.cam.fov,
      naam: __md.TB.naam,
      x: __md.S.x,
      z: __md.S.z,
      knop: document.querySelector('#k_toren').hidden ? null : document.querySelector('#k_toren span').textContent,
      meld: document.querySelector('#melding').textContent,
    })),
  druk = async () => {
    await (mob ? p.tap('#k_toren') : p.keyboard.press('e'));
    await stap(1);
  };
const [bx, bz] = naarDorp(-6, 0);
await p.goto(`${s.url}#${bx.toFixed(0)},${(-bz).toFixed(0)},270`);
await p.waitForFunction(() => window.__md, null, { timeout: 60000, polling: 100 });
await (mob ? p.tap('#loop') : p.click('#loop'));
await p.waitForTimeout(260);
await stap(2, false);
await p.waitForFunction(() => (__stap(1, true), __md.TB), null, { timeout: 240000, polling: 100 });
/** loop in de toren naar een plek: kijk erheen en houd vooruit in */
const naar = (plekken) =>
  p.evaluate(
    (l) => {
      const { S } = __md,
        waar = __md.TB.K.waar;
      for (const [x, z] of l)
        for (let i = 0; i < 400 && Math.hypot(S.x - x, S.z - z) > 0.12 && __md.TB.K.waar === waar; i++) {
          S.kijk = Math.atan2(S.x - x, S.z - z);
          S.t.v = 1;
          __stap(1, true);
          S.t.v = 0;
        }
      return Math.hypot(S.x - l.at(-1)[0], S.z - l.at(-1)[1]);
    },
    plekken.map(([a, b]) => vanToren(a, b)),
  );
const M_ = 1.55,
  W = [
    [-M_, M_],
    [-M_, -M_],
    [M_, -M_],
    [M_, M_],
  ];
await zet(-2, 0, 0);
await loop(70);
assert.ok((await lees()).kerk, 'je komt de kerk niet in');
await zet(2.4, -0.6, Math.PI / 2, -0.1);
await stap(3);
assert.equal((await lees()).knop, null);
await foto('deurtje');
await zet(2.4, 1.2, Math.PI / 2);
await stap(3);
assert.equal((await lees()).knop, 'De toren op');
await druk();
await stap(5);
let q = await lees();
assert.ok(q.binnen && q.waar === 'trap' && !q.kerk && q.zaal);
assert.ok(Math.abs(q.h - VLOER) < 0.01);
if (metBeeld) await stap(60);
await foto('onder');
// het uurwerk opwinden
await naar([[-0.75, 0.7]]);
await p.evaluate((k) => Object.assign(__md.S, { kijk: k, hoogte: -0.25 }), kijkNaar(1, -0.7));
await stap(2);
assert.equal((await lees()).knop, 'Wind het uurwerk op');
await foto('uurwerk');
for (let i = 0; i < 6; i++) await druk();
assert.match((await lees()).meld, /weer boven/);
// zelf de trap op: negen kanten
await naar([[-0.75, 1.5], W[0]]);
for (let k = 1; k <= 9; k++) {
  const ver = await naar([W[k % 4]]);
  q = await lees();
  assert.ok(ver < 0.2, `kant ${k}: je blijft steken op ${q.h}`);
  if (k === 3)
    (await p.evaluate((k) => Object.assign(__md.S, { kijk: k, hoogte: -0.5 }), kijkNaar(-1, -1)), await foto('trap'));
  if (k === 5 && metBeeld) {
    await naar([[-0.35, -M_]]);
    await p.evaluate((k) => Object.assign(__md.S, { kijk: k, hoogte: 0.62 }), kijkNaar(0.25, 1));
    await foto('klokdicht');
    await naar([W[1]]);
  }
  if (k === 6) {
    await p.evaluate((k) => Object.assign(__md.S, { kijk: k, hoogte: 0.25 }), kijkNaar(-1, 1));
    await stap(20);
    q = await lees();
    assert.equal(q.knop, 'Geef de klok een zet');
    await druk();
    await stap(20);
    assert.ok(await p.evaluate(() => Math.abs(__md.TB.K.slag.hoek) > 0.1), 'de klok beweegt niet');
    await foto('klok');
  }
}
await stap(30);
q = await lees();
assert.ok(Math.abs(q.h - TOP) < 0.05, `boven ben je op ${q.h}`);
await p.evaluate((k) => Object.assign(__md.S, { kijk: k, hoogte: -0.6 }), kijkNaar(1, 1));
await foto('diep');
await p.evaluate((k) => Object.assign(__md.S, { kijk: k, hoogte: 0 }), kijkNaar(-1, 0));
await foto('luik');
await loop(40);
await stap(5);
q = await lees();
assert.ok(q.waar === 'boven' && !q.zaal && q.binnen, 'je komt de omloop niet op');
await stap(3, false);
q = await lees();
assert.ok(Math.abs(q.oog - OMLOOP - 1.68) < 0.1, `je ogen zijn op ${q.oog}`);
assert.match(q.meld, /Boven!/);
if (metBeeld) await p.waitForFunction(() => __md.M.compleet, null, { timeout: 90000, polling: 200 });
// de omloop rond
const R_ = 2.16;
for (const [n, a, b, ka, kb] of [
  ['noordwest', -R_, -R_, -1, -0.6],
  ['noord', 0, -R_, 0.3, -1],
  ['noordoost', R_, -R_, 1, -0.5],
  ['oost', R_, 0, 1, 0.1],
  ['zuidoost', R_, R_, 1, 0.8],
  ['zuidwest', -R_, R_, -0.6, 1],
]) {
  assert.ok((await naar([[a, b]])) < 0.2, `je komt niet rond bij ${n}`);
  await p.evaluate((k) => Object.assign(__md.S, { kijk: k, hoogte: -0.12 }), kijkNaar(ka, kb));
  await stap(2);
  await foto(n);
}
// recht naar een plek kijken geeft de naam, en de verrekijker haalt hem dichterbij
await p.evaluate(() => {
  const { S } = __md;
  S.kijk = Math.atan2(S.x + 752, S.z - 316);
});
await stap(3, false);
q = await lees();
assert.equal(q.naam, 'Sint-Maartenskerk');
assert.equal(q.knop, 'Verrekijker');
const wijd = q.fov;
await druk();
await stap(3, false);
q = await lees();
assert.ok(q.fov < wijd / 2 && q.knop === 'Verrekijker weg');
await foto('verrekijker');
if (metBeeld) {
  await p.evaluate(() => (__md.S.hoogte = -0.9));
  await druk();
  await foto('omlaag');
  await druk();
}
await druk();
await stap(2, false);
assert.equal((await lees()).fov, wijd);
// weer naar binnen en de trap af, tot in de kerk
await naar([[-R_, -R_]]);
assert.equal((await lees()).knop, 'Weer naar binnen');
await druk();
await stap(3);
assert.equal((await lees()).waar, 'trap');
for (let k = 8; k >= 0; k--) assert.ok((await naar([W[k % 4]])) < 0.2, `naar beneden steek je vast op kant ${k}`);
await naar([
  [-0.75, 1.5],
  [0, 1.5],
  [0, 1.9],
]);
await stap(3);
q = await lees();
assert.ok(!q.binnen && q.kerk && q.zaal, 'onderaan kom je niet terug in de kerk');
assert.ok(q.h < 0.1);
// nog een keer op, en dan met de kaart weg
await druk();
await stap(3);
assert.ok((await lees()).binnen);
await (mob ? p.tap('#k_kaart') : p.keyboard.press('m'));
await p.locator('#plekken button').nth(1).click();
await p.waitForFunction(() => !__md.TB.binnen, null, { timeout: 5000, polling: 50 });
await stap(3);
q = await lees();
assert.ok(
  !q.zaal && !q.knop && !q.kerk && q.h < 3 && Math.hypot(...naarKerk(q.x, q.z)) > 40,
  'de kaart brengt je niet weg',
);
console.log('driehoeken', await p.evaluate(() => __md.TB.beeld.driehoeken));
assert.deepEqual(fouten, []);
console.log('goed');
await b.close();
s.stop();
