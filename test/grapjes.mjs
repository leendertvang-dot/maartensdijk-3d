// Loopt de geheime grapjes na. Wil je ze zelf vinden, lees dan niet verder.
//   node test/grapjes.mjs         laptop        met beeld erachter ook plaatjes in werk/grap_*.jpg
//   MOB=1 node test/grapjes.mjs   telefoon
import path from 'path';
import assert from 'node:assert/strict';
import { browser, luister, server, WERK } from './gereedschap.mjs';
import { dorp } from './dorp.mjs';
import { BORD, EENDJES, Grapjes, REUS } from '../src/grapjes.js';

// ---- rekenen, zonder browser ----
let kanErbij;
{
  const M = dorp(),
    [x0, y0, x1, y1] = M.I.rand,
    W = (x1 - x0) * 2,
    H = (y1 - y0) * 2,
    cel = (x, y) => Math.floor((y - y0) * 2) * W + Math.floor((x - x0) * 2),
    vast = new Uint8Array(W * H),
    gezien = new Uint8Array(W * H);
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) vast[j * W + i] = +M.vast(x0 + (i + 0.5) / 2, -(y0 + (j + 0.5) / 2));
  // alles waar je vanaf het begin lopend kunt komen, met ruimte om je heen
  const rij = [cel(-20.5, -6)];
  gezien[rij[0]] = 1;
  while (rij.length) {
    const q = rij.pop();
    for (const d of [1, -1, W, -W]) {
      const p = q + d;
      if (p < W || p >= W * (H - 1) || gezien[p] || [0, 1, -1, W, -W].some((e) => vast[p + e])) continue;
      gezien[p] = 1;
      rij.push(p);
    }
  }
  const erbij = (x, y, r) => {
    for (let a = -r; a <= r; a += 0.5)
      for (let b = -r; b <= r; b += 0.5) if (Math.hypot(a, b) <= r && gezien[cel(x + a, y + b)]) return true;
    return false;
  };
  kanErbij = erbij;
  EENDJES.forEach(([x, y, , tip], i) => assert.ok(erbij(x, y, 1) && tip, `bij eendje ${i} kun je niet komen`));
  const [bx, by, bk] = BORD;
  for (const s of [1, -1])
    assert.ok(erbij(bx + Math.sin(bk) * 3 * s, by - Math.cos(bk) * 3 * s, 1), 'bij het bord kun je niet komen');
  // de vijver is groot genoeg
  for (let a = 0; a < 6.3; a += 0.4)
    assert.ok(
      M.vast(REUS[0] + Math.cos(a) * REUS[3] * 0.6, -REUS[1] + Math.sin(a) * REUS[3] * 0.6),
      'niet in het water',
    );

  const K = new Grapjes([0, 99, 'x']),
    bij = (i) => ({ x: EENDJES[i][0] + 0.5, z: -EENDJES[i][1], kijk: 0 }),
    weg = { x: 0, z: 900, kijk: 0 };
  assert.equal(K.heb.size, 1, 'rommel uit de opslag telt niet mee');
  assert.deepEqual(K.tik(0.1, bij(0)), ['kwaak', 0]);
  assert.equal(K.tik(0.1, bij(0)), null, 'een keer kwaken is genoeg');
  for (let i = 1; i < EENDJES.length; i++) {
    assert.equal(K.tik(0.1, weg), null);
    const tip = new Grapjes([...K.heb]);
    for (let n = 0; n < 6; n++) {
      const a = tip.aai();
      if (a.wat === 'tip') assert.ok(![...K.heb].some((h) => EENDJES[h][3] === a.tip), 'een tip over wat je al hebt');
    }
    assert.deepEqual(K.tik(0.1, bij(i)), [i === EENDJES.length - 1 ? 'alles' : 'eend', i]);
  }
  assert.ok(K.klaar);
  assert.equal(new Grapjes('kapot').heb.size, 0);
  assert.equal(new Grapjes(null).heb.size, 0);
  // voor en achter het bord, en niet met je rug ernaartoe
  for (const [s, k] of [
    [1, 0],
    [-1, 1],
  ]) {
    const p = { x: bx + Math.sin(bk) * 3 * s, z: -by + Math.cos(bk) * 3 * s },
      naar = Math.atan2(p.x - bx, p.z + by);
    assert.equal(K.tik(0.1, { ...p, kijk: naar + Math.PI }), null);
    assert.deepEqual(K.tik(0.1, { ...p, kijk: naar }), ['bord', k]);
    assert.equal(K.tik(0.1, { ...p, kijk: naar }), null);
  }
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
        ? { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true }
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
  } catch {}
});
const stap = (n, blind = true) => p.evaluate(([n, b]) => __stap(n, b), [n, blind]),
  foto = async (n) => {
    // ook zonder foto's een keer tekenen: zo valt een kapotte shader op
    await stap(metBeeld ? 7 : 1, false);
    if (!metBeeld) return;
    await p.evaluate(() => __md.M.R.getContext().finish());
    await p.screenshot({
      path: path.join(WERK, `grap_${mob ? 'mob_' : ''}${n}.jpg`),
      quality: 90,
      type: 'jpeg',
      timeout: 120000,
    });
  },
  /** ga staan en kijk naar een punt */
  zet = (x, y, nx, ny, h = 0) =>
    p.evaluate(
      ([x, z, k, h]) => {
        __md.S.zet(x, z, k);
        __md.S.hoogte = h;
      },
      [x, -y, Math.atan2(x - nx, ny - y), h],
    ),
  lees = () =>
    p.evaluate(() => ({
      heb: __md.GB.K.heb.size,
      reus: !!__md.GB.beeld.reus,
      kapot: !!__md.GB.kapot,
      opslag: localStorage.getItem('md_grapjes'),
      knop: document.querySelector('#k_grap').hidden ? null : document.querySelector('#k_grap span').textContent,
      meld: document.querySelector('#melding').textContent,
    }));
const begin = async () => {
  await p.waitForFunction(() => window.__md, null, { timeout: 60000, polling: 100 });
  await (mob ? p.tap('#loop') : p.click('#loop'));
  await p.waitForTimeout(260);
  await stap(2, false);
  await p.waitForFunction(() => (__stap(1, true), __md.M.compleet && __md.GB), null, { timeout: 240000, polling: 200 });
};
await p.goto(`${s.url}#-85,20,17`);
await begin();
let q = await lees();
assert.ok(!q.kapot && !q.knop && !q.reus && q.heb === 0);
// een koe in de wei
assert.ok((await p.evaluate(() => __md.V.plekken.koeien.length)) > 5, 'de koeien in de wei loeien niet');
const [kx, kz, sx, sz] = (await p.evaluate(() => __md.GB.koeien.map(([x, z]) => [x, z])))
  .flatMap(([x, z]) => Array.from({ length: 12 }, (_, i) => [x, z, x + Math.cos(i / 2) * 2, z + Math.sin(i / 2) * 2]))
  .find(([, , x, z]) => Math.abs(z) < 300 && Math.abs(x) < 600 && kanErbij(x, -z, 0.5)) || [null];
assert.ok(kx !== null, 'je kunt bij geen enkele koe komen');
await zet(sx, -sz, kx, -kz, -0.15);
await stap(3);
assert.equal((await lees()).knop, 'Aai de koe');
const aai = async () => {
  await (mob ? p.tap('#k_grap') : p.keyboard.press('e'));
  await stap(1);
  return (await lees()).meld;
};
assert.match(await aai(), /^Boe\.$/);
await aai();
assert.match(await aai(), /iets geels/);
await foto('koe');
for (let i = 0; i < 3; i++) await aai();
assert.match(await aai(), /woe-gie/);
const stand = () => p.evaluate(([x, z]) => __md.GB.koeien.find((k) => k[0] === x && k[1] === z)[2], [kx, kz]),
  was = await stand();
await stap(10);
assert.notEqual(await stand(), was, 'de koe danst niet');
await stap(200);
assert.ok(Math.abs((await stand()) - was) < 0.5);
const rust = await stand();
await stap(30);
assert.equal(await stand(), rust, 'de koe staat niet meer stil');
// het bord, van voren en van achteren
const [bx, by, bk] = BORD;
for (const [n, r, z] of [
  ['voor', 1, /Betrapt/],
  ['achter', -1, /achterkant/],
]) {
  await zet(bx + Math.sin(bk) * 2.6 * r, by - Math.cos(bk) * 2.6 * r, bx, by, -0.12);
  await stap(3);
  assert.match((await lees()).meld, z);
  await foto('bord_' + n);
}
// geen eendje onder een struik
const struik = await p.evaluate(
  (l) => l.map(([x, y]) => __md.M.G.st.some((s) => Math.hypot(s[0] - x, s[1] + y) < 1)),
  EENDJES,
);
assert.ok(!struik.includes(true), `eendje onder een struik: ${struik}`);
// alle eendjes af
for (const [i, [x, y]] of EENDJES.entries()) {
  const vrij = await p.evaluate(
    ([x, z]) => {
      for (let r = 1; r < 1.45; r += 0.1)
        for (let a = 0; a < 6.28; a += 0.3)
          if (!__md.S.raak(x + Math.cos(a) * r, z + Math.sin(a) * r)) return [x + Math.cos(a) * r, z + Math.sin(a) * r];
      return null;
    },
    [x, -y],
  );
  assert.ok(vrij, `geen plaats om te staan bij eendje ${i}`);
  await zet(vrij[0], -vrij[1], x, y, -0.95);
  await stap(2);
  q = await lees();
  assert.equal(q.heb, i + 1);
  assert.match(q.meld, i < EENDJES.length - 1 ? /badeendje/ : /laatste/);
  await stap(70);
  if (metBeeld) await foto('eend_' + i);
}
assert.ok(q.reus && JSON.parse(q.opslag).length === EENDJES.length);
// de toeter loeit, de fietsbel blijft een bel
const klank = await p.evaluate(() => {
  const { G } = __md,
    n = [],
    oud = G.loei;
  G.loei = () => n.push('loei');
  G.toeter(true);
  G.toeter(true);
  G.toeter(false);
  G.toeter(true, true);
  G.loei = oud;
  return n;
});
assert.deepEqual(klank, ['loei']);
await zet(REUS[0] - 3, REUS[1] - 15, REUS[0], REUS[1], 0);
await stap(3);
await foto('reus');
// de volgende keer weet hij het nog
q = await p.evaluate(() => {
  const { GB } = __md,
    nieuw = new GB.constructor(GB.M, GB.S, GB.G, GB.op);
  return [nieuw.K.heb.size, !!nieuw.beeld.reus];
});
assert.deepEqual(q, [EENDJES.length, true], 'hij is het vergeten');
assert.deepEqual(fouten, []);
console.log('goed');
await b.close();
s.stop();
