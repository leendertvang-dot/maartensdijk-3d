// Loopt als bezoeker de kantine bij het voetbalveld in, speelt een partij tafelvoetbal, luidt de bel en loopt weer naar buiten.
// Rekent ook na of het spel eerlijk is. Met beeld erachter komen er plaatjes in werk/kantine_*.jpg.
//   node test/kantine.mjs            laptop
//   MOB=1 node test/kantine.mjs      telefoon, liggend
//   MOB=2 node test/kantine.mjs      telefoon, rechtop
import path from 'path';
import assert from 'node:assert/strict';
import { browser, luister, server, WERK } from './gereedschap.mjs';
import { dorp } from './dorp.mjs';
import { BAR, BEL, DEUR, KIJK, KRUKKEN, naarDorp, naarKantine, SPUL, TAFEL, TAFELS, vastIn } from '../src/kantine.js';
import { BAL, STANGEN, Tafelvoetbal, VELD, WINST } from '../src/tafelvoetbal.js';

// ---- rekenen, zonder browser ----
{
  const [l, r] = naarKantine(...naarDorp(7, -2));
  assert.ok(Math.hypot(l - 7, r + 2) < 1e-3);
  assert.ok(Math.abs(-Math.sin(KIJK) - DEUR.u[0]) < 1e-3);
  for (const [n, [a, b, c, d]] of Object.entries(SPUL)) assert.ok(vastIn((a + b) / 2, (c + d) / 2), n);
  for (const q of TAFELS) assert.ok(vastIn(q.l, q.r));
  for (const [a, b] of KRUKKEN) assert.ok(vastIn(a, b));
  assert.ok(vastIn(0, 2) && !vastIn(-0.5, 0) && !vastIn(1.2, 0) && vastIn(8, 0));
  // je kunt overal bij, zonder door iets heen te lopen
  const vak = 0.15,
    gezien = new Set(),
    rij = [[1.2, 0]];
  while (rij.length) {
    const [a, b] = rij.pop(),
      s = `${Math.round(a / vak)},${Math.round(b / vak)}`;
    if (gezien.has(s) || vastIn(a, b) || a < 0.3) continue;
    gezien.add(s);
    rij.push([a + vak, b], [a - vak, b], [a, b + vak], [a, b - vak]);
  }
  for (const [n, a, b, d] of [
    ['de bel', BAR.l0, BEL.r, 0.9],
    ['de tafel', TAFEL.l + TAFEL.breed, TAFEL.r, 0.6],
    ['de prijzenkast', SPUL.prijzen[0], -8, 0.6],
    ['het raam opzij', 5.7, 7.8, 0.6],
    ['het dartbord', 1.9, -11.2, 0.6],
  ])
    assert.ok(
      [...gezien].some((s) => {
        const [q, w] = s.split(',').map((e) => e * vak);
        return Math.hypot(q - a, w - b) < d;
      }),
      `je kunt niet bij: ${n}`,
    );
  // voor de deur kun je lopen, erachter staat de echte muur
  const M = dorp();
  for (const q of [-4, -3, -2, -1]) assert.ok(!M.vast(...naarDorp(q, 0), 0), `buiten vast op ${q}`);
  assert.ok(M.vast(...naarDorp(0.6, 0), 0));

  // ---- de tafel ----
  const zaad = (n) => () => (n = (n * 1103515245 + 12345) % 2147483648) / 2147483648;
  // de poppen blijven binnen de randen
  for (const s of STANGEN) assert.ok(Math.max(...s.poppen) + s.uit + 0.014 < VELD.y);
  /** speel n partijen; doe = (spel, beeld) => [schuiven, schieten] */
  const speel = (n, doe) => {
    const som = [0, 0];
    let wint = 0,
      lang = 0;
    for (let k = 0; k < n; k++) {
      const T = new Tafelvoetbal(zaad(k * 77 + 5));
      let i = 0;
      while (!T.klaar && i < 60 * 900) {
        const [duw, schiet] = doe(T, i++);
        if (schiet) T.schiet();
        T.tik(1 / 60, duw);
        const { x, y } = T.bal;
        assert.ok(Number.isFinite(x + y) && Math.abs(y) <= VELD.y - BAL + 1e-9 && Math.abs(x) < VELD.x + 0.05);
      }
      assert.ok(T.klaar, 'een partij komt niet af');
      assert.equal(Math.max(...T.stand), WINST);
      som[0] += T.stand[0];
      som[1] += T.stand[1];
      wint += T.stand[0] > T.stand[1];
      lang += i / 60 / n;
    }
    return { som, wint, lang };
  };
  // wie niets doet verliest, wie de bal volgt en schiet wint vaker wel dan niet
  const stil = speel(8, () => [0, false]),
    mee = speel(12, (T, i) => {
      // een kwart tel achter, zoals een mens
      T.zag = [...(i ? T.zag : []), { ...T.bal }].slice(-15);
      const bal = T.zag[0],
        s = T.stangen.filter((q) => !q.van).sort((a, b) => Math.abs(a.x - bal.x) - Math.abs(b.x - bal.x))[0],
        u = s.poppen
          .map((p) => Math.max(-1, Math.min(1, (bal.y - p) / s.uit)))
          .sort((a, b) => Math.abs(a - T.schuif) - Math.abs(b - T.schuif))[0];
      return [Math.max(-2, Math.min(2, (u - T.schuif) * 9)), i % 20 === 0];
    });
  assert.ok(stil.wint <= 1, `wie niets doet wint ${stil.wint} van de 8`);
  assert.ok(mee.wint >= 6, `wie meedoet wint maar ${mee.wint} van de 12`);
  assert.ok(mee.som[1] >= 15, 'de ander maakt het je te makkelijk');
  console.log('tafel', stil, mee);
}
console.log('rekenen goed');

// ---- als bezoeker ----
const mob = !!process.env.MOB,
  staand = process.env.MOB === '2',
  metBeeld = process.argv.includes('beeld'),
  s = await server(),
  b = await browser(),
  p = await (
    await b.newContext(
      mob
        ? {
            viewport: staand ? { width: 390, height: 844 } : { width: 844, height: 390 },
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
    const naam = path.join(WERK, `kantine_${staand ? 'staand_' : mob ? 'mob_' : ''}${n}.jpg`);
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
      binnen: __md.KN.binnen,
      zaal: !!__md.M.zaal,
      stand: __md.KN.K.spel?.stand.slice(),
      balk: !document.querySelector('#tafelstand').hidden,
      gewonnen: __md.KN.K.gewonnen,
      feest: __md.KN.K.feest,
      x: __md.S.x,
      z: __md.S.z,
      knop: document.querySelector('#k_kantine').hidden ? null : document.querySelector('#k_kantine span').textContent,
      meld: document.querySelector('#melding').textContent,
    })),
  druk = async () => {
    await (mob ? p.tap('#k_kantine') : p.keyboard.press('e'));
    await stap(1);
  };
const [bx, bz] = naarDorp(-6, 0);
await p.goto(`${s.url}#${bx.toFixed(0)},${(-bz).toFixed(0)},270`);
await p.waitForFunction(() => window.__md, null, { timeout: 60000, polling: 100 });
await (mob ? p.tap('#loop') : p.click('#loop'));
await p.waitForTimeout(260);
await stap(2, false);
await p.waitForFunction(() => (__stap(1, true), __md.KN), null, { timeout: 240000, polling: 100 });
if (staand) await p.getByText('Toch staand spelen').tap();
await zet(-6, 0, 0);
await stap(3);
assert.match((await lees()).meld, /kantine is open/);
await foto('buiten');
await zet(-2.4, 0, 0);
await loop(75);
let q = await lees();
assert.ok(q.binnen && q.zaal, 'je komt niet binnen');
if (metBeeld) await stap(60);
await foto('binnen');
if (metBeeld)
  for (const [n, l, r, k, h] of [
    ['bar', 4.4, -2.6, 0.35, -0.05],
    ['barnabij', 5.7, 1.5, -0.1, -0.1],
    ['prijzen', 6.4, -8.6, 0.1, -0.1],
    ['raam', 3.3, 0.8, Math.PI + 0.5, -0.05],
    ['veld', 0.8, -5, Math.PI, -0.05],
    ['tafeltjes', 6, 1.7, 2.25, -0.2],
    ['wand', 5.6, -8.9, -2.2, 0],
    ['hoek', 1.2, 7.4, -0.75, -0.05],
    ['kapstok', 6, 3.9, 0.9, -0.05],
    ['tafel', 5.6, -5.3, -2.35, -0.42],
  ]) {
    await zet(l, r, k, h);
    await stap(3);
    await foto(n);
  }
// een partij: op de knop, en dan speelt de test mee tot iemand vijf heeft
await zet(TAFEL.l + 1, TAFEL.r + 0.3, Math.PI);
await stap(3);
assert.equal((await lees()).knop, 'Speel tafelvoetbal');
await druk();
await stap(40);
q = await lees();
assert.ok(q.balk && q.stand.join() === '0,0' && q.knop === 'Schiet!');
await foto('spel');
// schuiven met de toets of de duim: van je af is plus, en rechtop schuif je naar links en rechts
await p.evaluate((k) => (__md.S.t[k] = 1), staand ? 'l' : 'v');
await stap(30);
await p.evaluate((k) => (__md.S.t[k] = 0), staand ? 'l' : 'v');
assert.equal(await p.evaluate(() => __md.KN.K.spel.schuif), 1);
await p.evaluate((j) => (__md.S.joy = j), staand ? [1, 0] : [0, 1]);
await stap(60);
await p.evaluate(() => (__md.S.joy = [0, 0]));
assert.equal(await p.evaluate(() => __md.KN.K.spel.schuif), -1);
// met de muis: de kijkhoogte verandert, en dat schuift
await p.evaluate((w) => (__md.S[w] += 0.1), staand ? 'kijk' : 'hoogte');
await stap(1);
assert.ok((await p.evaluate(() => __md.KN.K.spel.schuif)) > -0.8, 'de muis schuift niet');
await druk();
await stap(4);
assert.ok(await p.evaluate(() => __md.KN.K.spel.stangen[0].trap < 0.2), 'hij schiet niet');
await foto('trap');
// de rest van de partij: de bal steeds in het goede doel
await p.evaluate(() => {
  const T = __md.KN.K.spel;
  window.__f && (T.wacht = 0);
});
for (let i = 0; i < 5; i++) {
  await p.evaluate(() => Object.assign(__md.KN.K.spel.bal, { x: 0.57, y: 0, vx: 2, vy: 0 }));
  await p.evaluate(() => (__md.KN.K.spel.wacht = 0));
  await stap(20);
}
q = await lees();
assert.equal(q.stand[0], WINST);
assert.match(q.meld, /Gewonnen met 5/);
await foto('gewonnen');
await stap(200);
q = await lees();
assert.ok(!q.balk && !q.stand && q.gewonnen === 1 && q.feest > 0, 'de partij stopt niet');
await loop(20);
// halverwege stoppen
await zet(TAFEL.l + 1, TAFEL.r + 0.3, Math.PI);
await stap(3);
await druk();
await stap(40);
await (mob ? p.tap('#tafelstand button') : p.keyboard.press('q', { delay: 30 }));
if ((await lees()).balk) await p.click('#tafelstand button');
await stap(3);
q = await lees();
assert.ok(!q.balk && !q.stand, 'stoppen werkt niet');
// de bel
await zet(BAR.l0 - 0.6, BEL.r, 0);
await stap(3);
assert.equal((await lees()).knop, 'Luid de bel');
await druk();
await stap(30);
q = await lees();
assert.ok(q.feest > 10 && /Rondje/.test(q.meld));
await zet(3.6, 3.6, -0.6);
await stap(20);
await foto('feest');
// zelf weer naar buiten lopen
await zet(1.4, 0, Math.PI);
await loop(110);
q = await lees();
assert.ok(!q.binnen && !q.zaal && !q.knop && naarKantine(q.x, q.z)[0] < -1, 'je komt niet buiten');
// weer naar binnen, aan de tafel, en dan met de kaart weg
await zet(-2.4, 0, 0);
await loop(75);
assert.ok((await lees()).binnen);
await zet(TAFEL.l + 1, TAFEL.r + 0.3, Math.PI);
await stap(3);
await druk();
await stap(5);
await (mob ? p.tap('#k_kaart') : p.keyboard.press('m'));
await p.locator('#plekken button').nth(1).click();
await p.waitForFunction(() => !__md.KN.binnen, null, { timeout: 5000, polling: 50 });
await stap(3);
q = await lees();
assert.ok(!q.zaal && !q.knop && !q.balk && Math.hypot(...naarKantine(q.x, q.z)) > 40, 'de kaart brengt je niet weg');
console.log('driehoeken', await p.evaluate(() => __md.KN.beeld.driehoeken));
assert.deepEqual(fouten, []);
console.log('goed');
await b.close();
s.stop();
