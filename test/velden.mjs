// De velden van andere boeren: liggen ze vrij in het land, kun je er komen, en kloppen het maaien, ploegen en hakselen daar? Met
// beeld erachter komen er plaatjes in werk/velden_*.jpg.
//   node test/velden.mjs          MOB=1 node test/velden.mjs          node test/velden.mjs beeld
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { AKKER, Akker, akkergrond, opAkker } from '../src/akker.js';
import { MAISAKKER } from '../src/akkerveld.js';
import { Land, WEILAND } from '../src/land.js';
import { keurAkker } from '../src/samenakker.js';
import { keurLand } from '../src/samenland.js';
import { AKKERS, HOOILANDEN, Hooilanden, hooiland, inrit, opVeld, verVan, zoekVeld } from '../src/velden.js';
import { dorp } from './dorp.mjs';
import { browser, luister, server, WERK } from './gereedschap.mjs';

{
  const M = dorp(),
    { rand } = M.I,
    alle = [...AKKERS, ...HOOILANDEN];
  akkergrond(M.terrein.grond, rand, M.terrein.KW);
  for (const v of alle) {
    const L = new Land(v),
      // met ruimte om te keren aan de koppen
      rond = 8;
    for (let p = -1; p <= L.breed + 1; p += 1)
      for (let q = -rond; q <= L.lang + rond; q += 1) {
        const [x, z] = L.uit(p, q);
        assert.ok(!M.vast(x, z, 0), `${v.id}: er staat iets op ${x.toFixed(0)}, ${z.toFixed(0)}`);
        assert.ok(x > rand[0] && x < rand[2] && z > rand[1] && z < rand[3], v.id + ' ligt buiten de kaart');
      }
    const midden = L.uit(L.breed / 2, L.lang / 2);
    assert.ok(opVeld(...midden) && !opVeld(midden[0] + 200, midden[1]));
    assert.equal(opAkker(...midden), AKKERS.includes(v));
    for (const w of [...alle, AKKER, MAISAKKER, WEILAND].filter((w) => w !== v)) {
      const W = new Land(w);
      for (const p of [0, W.breed / 2, W.breed])
        for (let q = 0; q <= W.lang; q += 5)
          assert.ok(verVan(L, ...W.uit(p, q)) > 20, `${v.id} ligt te dicht bij ${w.id || 'de boerderij'}`);
    }
    // de trekker met een werktuig staat vrij bij de inrit
    const { x, z, kijk } = inrit(v);
    for (const a of [-2, 0, 2])
      for (let b = -4; b <= 9; b++)
        assert.ok(
          !M.vast(x + Math.cos(kijk) * a + Math.sin(kijk) * b, z - Math.sin(kijk) * a + Math.cos(kijk) * b, 0),
          v.id + ': de inrit is niet vrij',
        );
  }
  assert.equal(new Set(alle.map((v) => v.id)).size, alle.length);
  // het land waar je bent
  const S = {},
    H = new Hooilanden(S, [new Land(), ...HOOILANDEN.map(hooiland)], (l) => (S.nu = l));
  assert.equal(S.weiland, H.lijst[0]);
  const ver = H.lijst[2];
  assert.equal(H.kies(ver.x, ver.z), ver);
  assert.ok(S.weiland === ver && S.nu === ver && H.kies(ver.x, ver.z) === null);
  assert.equal(H.zoek('dorp').tel().hoog, 0, 'achter het dorp is alles al gemaaid');
  assert.ok(H.zoek('dorp').tel().rij > 400 && H.zoek('noord').tel().gemaaid === 0);
  // rijp beginnen
  const R = new Akker(zoekVeld('oost'));
  R.rijpNu();
  assert.ok(R.stap === 4 && !R.binnen && R.rijp(...R.uit(5, 5)));
  const b = { t: 5, s: [] };
  assert.equal(keurLand({ ...b, a: 2 }).a, 2);
  assert.equal(keurAkker({ ...b, a: 3 }).a, 3);
  for (const a of [-1, 1.5, 'x', 99]) assert.ok(!keurLand({ ...b, a }) && !keurAkker({ ...b, a }));
  console.log('velden vrij en goed');
}
if (process.env.REKEN) process.exit(0);

const mobiel = !!process.env.MOB,
  beelden = process.argv[2] === 'beeld',
  fouten = [],
  s = await server(),
  b = await browser(),
  p = await (
    await b.newContext(
      mobiel
        ? { viewport: { width: 780, height: 390 }, hasTouch: true, isMobile: true }
        : { viewport: { width: 1000, height: 562 } },
    )
  ).newPage();
p.on('pageerror', (e) => fouten.push(e.message));
p.on('console', (m) => /niet geladen|shader/i.test(m.text()) && fouten.push(m.text()));
luister(p);
await p.addInitScript(() => {
  let rij = [],
    t = 0;
  window.requestAnimationFrame = (f) => rij.push(f);
  window.__frame = (n = 1) => {
    for (let i = 0; i < n; i++) {
      t += 33;
      const l = rij;
      rij = [];
      for (const f of l) f(performance.now() + t);
      window.__md?.M.R.getContext().finish();
    }
  };
  localStorage.setItem('md_kw', '"laag"');
  localStorage.setItem('md_geluid', 'false');
});
await p.goto(s.url);
await p.waitForFunction(() => window.__md?.BK?.klaar && __md.R.vloot.chinook, null, { timeout: 90000, polling: 100 });
await p.evaluate(() => document.querySelector('#b_trekker').click());
await p.evaluate(() => document.querySelector('#draai button')?.click());
await p.waitForFunction(
  () => (__frame(1), __md.LK && __md.R.v?.soort === 'trekker' && __md.BK.EK.klaar && __md.AK.maisland),
  null,
  { timeout: 90000, polling: 200 },
);
const neem = async (id) => {
    await p.evaluate((id) => {
      const { LK, MI } = __md;
      LK.L.stop();
      MI.menu();
      document.querySelector(`[data-missie=${id}] button`).click();
    }, id);
    await p.waitForFunction(() => (__frame(1), !__md.R.wacht && __md.LK.L.klus), null, {
      timeout: 30000,
      polling: 100,
    });
    await p.evaluate(() => __frame(6));
    return p.evaluate(() => ({ ...__md.LK.L.klus, kaart: document.querySelector('#missie').innerText }));
  },
  foto = async (naam, maat, van, naar) => {
    if (!beelden) return;
    const L = new Land(maat),
      [x, z] = L.uit(van[0], van[2]),
      [x2, z2] = L.uit(naar[0], naar[2]),
      u = await p.evaluate(
        ([x, y, z, kijk, op]) => {
          for (let i = 0; i < 8; i++) __md.M.teken(x, y, z, kijk, op, i ? 0.03 : 1.3, { fov: 55 });
          return document.querySelector('canvas').toDataURL('image/jpeg', 0.92);
        },
        [x, van[1], z, Math.atan2(x - x2, z - z2), Math.atan2(naar[1] - van[1], Math.hypot(x2 - x, z2 - z))],
      );
    writeFileSync(path.join(WERK, `velden_${naam}.jpg`), Buffer.from(u.split(',')[1], 'base64'));
  },
  rij = (tellen) =>
    p.evaluate((tellen) => {
      const { R, BK, LK } = __md;
      for (let i = 0; i < tellen * 30; i++) {
        R.v.in.gas = 1;
        R.v.tik(1 / 30);
        BK.beweeg(1 / 30);
        __md.M.kuilplaat?.tik?.(1 / 30);
        LK.tik(1 / 30);
      }
      R.v.in.gas = 0;
      __frame(1);
    }, tellen),
  ver = (id) => p.evaluate(() => [__md.R.v.x, __md.R.v.z]).then(([x, z]) => verVan(new Land(zoekVeld(id)), x, z));

// ploegen bij een andere boer
let k = await neem('buurakker');
assert.ok(k.soort === 'ploeg' && k.veld === 'midden', JSON.stringify(k));
assert.ok((await ver(k.veld)) < 14, 'je begint niet bij de akker');
assert.ok(k.kaart.length > 20);
if (!mobiel) {
  await p.evaluate(() => __md.AK.werk());
  await rij(11);
  const [n, klaar] = await p.evaluate(() => [__md.AK.velden[2].akker.telling[1], __md.LK.L.klus.klaar]);
  assert.ok(n > 100, 'er is niets geploegd: ' + n);
  assert.ok(klaar > 20, 'het telt niet voor de klus: ' + klaar);
  await foto('ploeg', zoekVeld('midden'), [18, 2.6, 92], [6, 0.5, 74]);
  // ergens anders ploegen telt niet voor deze boer
  const elders = await p.evaluate(() => {
    const { AK, LK } = __md;
    AK.veld = AK.velden[0];
    AK.tuigen[0].gemaaid += 300;
    LK.tik(0.1);
    return LK.L.klus?.klaar;
  });
  assert.ok(Math.abs(elders - klaar) < 1, 'werk op een ander veld telt mee');
}
// hooiland
k = await neem('buurgras');
assert.ok(['maaier', 'hark', 'pers'].includes(k.soort) && zoekVeld(k.veld), JSON.stringify(k));
assert.ok((await ver(k.veld)) < 14, 'je begint niet bij het hooiland');
assert.equal(await p.evaluate(() => __md.M.weiland.id), k.veld);
// maaien op het noordelijke land: de sprieten en het land van de boerderij blijven goed
const maai = await p.evaluate(
  ([x, z, kijk]) => {
    const { R, BK, M } = __md;
    if (!BK.MK.hangt(R.v)) BK.EK.kies('maaier');
    R.v.v = 0;
    R.v.neerzetten(x, z, kijk);
    __frame(3);
    BK.MK.werk();
    const thuis = M.weilanden.lijst[0].tel().hoog;
    for (let i = 0; i < 360; i++) {
      R.v.in.gas = 1;
      R.v.tik(1 / 30);
      BK.beweeg(1 / 30);
    }
    R.v.in.gas = 0;
    __frame(2);
    return [M.weiland.id, M.weilanden.zoek('noord').tel().gemaaid, M.weilanden.lijst[0].tel().hoog - thuis];
  },
  Object.values(inrit(zoekVeld('noord'), 20)),
);
assert.ok(maai[0] === 'noord' && maai[1] > 40 && maai[2] === 0, 'maaien gaat mis: ' + maai);
await foto('maai', zoekVeld('noord'), [36, 3, 130], [20, 0.5, 108]);
await foto('rijen', zoekVeld('dorp'), [10, 5, 136], [24, 0.3, 100]);
// hakselen: jij in de hakselaar, je collega ernaast en met een volle bak naar de kuilplaat
k = await neem('buurmais');
assert.ok(k.soort === 'hakselaar' && ['oost', 'west'].includes(k.veld), JSON.stringify(k));
assert.ok(await p.evaluate(() => __md.BK.GK.zelf), 'je zit niet in de hakselaar');
assert.ok((await ver(k.veld)) < 14, 'je begint niet bij de maïs');
if (!mobiel) {
  const uit = await p.evaluate(() => {
    const { R, BK, AK, LK, M } = __md,
      { GK } = BK,
      A = GK.mais.eigen,
      zie = { klaar: 0, weg: false };
    let p = 2.6,
      heen = -1;
    const hoek = (a) => Math.atan2(Math.sin(a), Math.cos(a)),
      richting = () => Math.atan2(-A.langs[0] * heen, -A.langs[1] * heen);
    for (let i = 0; i < 30 * 420 && GK.W.vrachten < 1; i++) {
      const O = R.v,
        [, Q] = A.naar(O.x, O.z);
      if (heen > 0 ? Q > A.lang + 7 : Q < -7) {
        heen = -heen;
        p += 4.2;
        O.neerzetten(...A.uit(p, heen > 0 ? -6 : A.lang + 6), richting());
      }
      const [x, z] = A.uit(p, Q + heen * 7);
      O.in.stuur = Math.max(
        -1,
        Math.min(1, -Math.atan((6.1 * Math.sin(hoek(Math.atan2(O.x - x, O.z - z) - O.kijk))) / 7) / O.wat.uitslag),
      );
      O.in.gas = 1;
      R.v.tik(1 / 30);
      GK.W.trekker.tik(1 / 30);
      for (const l of [GK.W]) l.tik(1 / 30);
      BK.beweeg(1 / 30);
      AK.beweeg(1 / 30);
      LK.tik(1 / 30);
      zie.weg ||= GK.hulpje.wat === 'weg';
      zie.klaar = Math.max(zie.klaar, LK.L.klus?.klaar || 0);
    }
    for (let i = 0; i < 30 * 30 && GK.hulpje.wat !== 'mee'; i++) {
      GK.W.trekker.tik(1 / 30);
      BK.beweeg(1 / 30);
    }
    R.v.in.gas = 0;
    __frame(2);
    const t = GK.W.trekker,
      [a, b] = A.naar(t.x, t.z);
    return {
      ...zie,
      vrachten: GK.W.vrachten,
      terug: [a, b].map(Math.round),
      wat: GK.hulpje.wat,
      gehaald: A.gehaald * A.breed * A.lang,
    };
  });
  console.log(JSON.stringify(uit));
  assert.ok(uit.weg && uit.vrachten >= 1, 'de vracht komt niet weg: ' + JSON.stringify(uit));
  assert.ok(uit.klaar > 200 && uit.gehaald > 200, 'hakselen telt niet');
  assert.ok(uit.wat === 'mee' && uit.terug.every((n) => n > -35 && n < 210), 'je collega komt niet terug');
  await foto('haksel', zoekVeld(k.veld), [-16, 9, 112], [12, 1, 60]);
}
// de lijst past op het scherm en noemt het veld
await p.evaluate(() => (__md.LK.L.stop(), __md.LK.menu()));
const venster = await p.evaluate(() => {
  const d = document.querySelector('#loonwerk');
  return [d.scrollWidth - d.clientWidth, d.getBoundingClientRect().right - innerWidth];
});
assert.ok(venster[0] <= 1 && venster[1] <= 0, 'het venster is te breed');
assert.deepEqual(fouten, []);
await b.close();
s.stop();
console.log(mobiel ? 'telefoon goed' : 'laptop goed');
process.exit(0);
