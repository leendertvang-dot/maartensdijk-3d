// Loopt als bezoeker de Dorpskerk in, speelt op het orgel en loopt weer naar buiten. Beelden in werk/orgel_*.jpg.
//   node test/orgel.mjs            laptop
//   MOB=1 node test/orgel.mjs      telefoon      BEELD=0  zonder beelden
import path from 'path';
import assert from 'node:assert/strict';
import { browser, luister, server, WERK } from './gereedschap.mjs';
import { BANKEN, DEUR, KIJK, Kerk, MAAT, naarDorp, naarKerk, ORGEL, vastIn } from '../src/kerk.js';
import { HOOGST, LAAGST, Orgelspel, partituur, REGISTERS, TOETS, WIJSJES } from '../src/orgel.js';

// ---- rekenen, zonder browser ----
{
  // heen en terug tussen dorp en kerk
  const [x, z] = naarDorp(7, -2),
    [l, r] = naarKerk(x, z);
  assert.ok(Math.hypot(l - 7, r + 2) < 1e-3);
  // van de deur naar het orgel is de weg vrij, met ruimte voor je schouders
  for (let l = 0; l < 21.5; l += 0.1) for (const r of [-0.3, 0, 0.3]) assert.ok(!vastIn(l, r), `vast op ${l}, ${r}`);
  for (const [l, r, wat] of [
    [BANKEN.van + 1, 2, 'bank'],
    [ORGEL.voor + 0.5, 0, 'orgel'],
    [MAAT.hek[0], 2, 'koorhek'],
    [10, 5, 'muur'],
    [30, 0, 'achter de kerk'],
  ])
    assert.ok(vastIn(l, r), wat + ' houdt je niet tegen');
  assert.ok(!vastIn(15, 6.5), 'de dwarsarm is dicht');
  // door de deur, alleen als je ernaartoe loopt
  const K = new Kerk(),
    [a, b] = DEUR.u,
    voor = naarDorp(-0.4, 0),
    s = { x: voor[0], z: voor[1], vx: a, vz: b };
  assert.equal(K.tik(s), 'in');
  assert.equal(K.tik({ ...s, vx: -a, vz: -b }), null);
  K.binnen = true;
  assert.equal(K.tik({ ...s, vx: -a, vz: -b }), 'uit');
  assert.ok(Math.abs(-Math.sin(KIJK) - a) < 1e-3 && Math.abs(-Math.cos(KIJK) - b) < 1e-3);
}
const toetsen = new Set(Object.values(TOETS));
for (let n = LAAGST; n <= HOOGST; n++) assert.ok(toetsen.has(n), 'geen toets voor ' + n);
for (const w of WIJSJES) {
  const p = partituur(w);
  assert.equal(p.lengte, p.baslengte, w.naam + ': wijs en begeleiding zijn niet even lang');
  assert.equal(p.filter((n) => n.bas).length, w.bas.length, w.naam + ': een akkoord valt tussen twee noten');
  for (const [n] of w.wijs) assert.ok(n >= LAAGST && n <= HOOGST, w.naam + ' past niet op het klavier');
  for (const soort of ['voor', 'mee']) {
    const klinkt = new Set();
    let klaar = null,
      wijs = null;
    const O = new Orgelspel({
      aan(n, laag) {
        assert.ok(!klinkt.has(laag + n), `${w.naam}: ${laag} ${n} klinkt al`);
        klinkt.add(laag + n);
      },
      uit: (n, laag) => klinkt.delete(laag + n),
      wijs: (n) => (wijs = n),
      klaar: (fout, s) => (klaar = [fout, s]),
    });
    O.begin(w.id, soort);
    if (soort === 'mee') assert.equal(O.druk(wijs === 60 ? 61 : 60), false);
    for (let i = 0; i < 60 * 90 && !klaar; i++) {
      O.tik(1 / 60);
      if (soort === 'mee' && i % 20 === 0) assert.equal(O.druk(wijs), true);
    }
    assert.deepEqual(klaar, [soort === 'mee' ? 1 : 0, soort], w.naam);
    // na afloop sterft alles uit
    for (let i = 0; i < 60 * 12; i++) O.tik(1 / 60);
    assert.equal(klinkt.size, 0, w.naam + ': er blijft iets klinken');
  }
}
console.log('rekenen goed:', WIJSJES.map((w) => w.naam).join(', '));

// ---- als bezoeker ----
const mob = !!process.env.MOB,
  metBeeld = process.env.BEELD !== '0',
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
p.on('console', (m) => /THREE.*(Shader|Program)|ERROR:/.test(m.text()) && fouten.push(m.text().slice(0, 400)));
luister(p);
await p.addInitScript(() => {
  window.requestAnimationFrame = (f) => {
    window.__f = f;
    return 1;
  };
  // eigen klok van zestig beelden per seconde; blind = wel rekenen, niet tekenen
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
    if (!metBeeld) return;
    await stap(10, false);
    await p.evaluate(() => __md.M.R.getContext().finish());
    await p.screenshot({
      path: path.join(WERK, `orgel_${mob ? 'mob_' : ''}${n}.jpg`),
      quality: 90,
      type: 'jpeg',
      timeout: 120000,
    });
  },
  loop = (l, r, vaart) =>
    p.evaluate(
      ([x, z, k]) => {
        const { S } = __md;
        S.zet(x, z, k);
        S.t.v = 1;
      },
      [...naarDorp(l, r), vaart > 0 ? KIJK : KIJK + Math.PI],
    ),
  lees = () =>
    p.evaluate(() => ({
      binnen: __md.KB.binnen,
      zaal: !!__md.M.zaal,
      x: __md.S.x,
      z: __md.S.z,
      knop: !document.querySelector('#k_orgel').hidden,
      open: __md.OS.open,
      pijpen: [...(__md.G.pijpen?.keys() || [])],
      meld: document.querySelector('#melding').textContent,
      uitslag: document.querySelector('#orgel .uitslag').textContent,
    }));
const [bx, bz] = naarDorp(-5, 0);
await p.goto(`${s.url}#${bx.toFixed(0)},${(-bz).toFixed(0)},80`);
await p.waitForFunction(() => window.__md, null, { timeout: 60000, polling: 100 });
await (mob ? p.tap('#loop') : p.click('#loop'));
await p.waitForTimeout(260);
await stap(3);
// naar binnen lopen
await loop(-3, 0, 1);
await stap(20);
assert.match((await lees()).meld, /groene deur/);
await stap(100);
let q = await lees();
assert.ok(q.binnen && q.zaal, 'je komt niet binnen: ' + JSON.stringify(naarKerk(q.x, q.z)));
await p.evaluate(() => (__md.S.t.v = 0));
await foto('binnen');
// voertuigen kunnen hier niet
await p.keyboard.press('r');
await stap(2);
q = await lees();
assert.ok(q.binnen && /kerk uit/.test(q.meld));
// door het middenpad naar het orgel
await p.evaluate(() => (__md.S.t.v = 1));
await stap(60 * 11);
await p.evaluate(() => (__md.S.t.v = 0));
q = await lees();
const [l, r] = naarKerk(q.x, q.z);
assert.ok(l > 20.5 && l < 22.1 && Math.abs(r) < 1, `niet bij het orgel: ${l}, ${r}`);
assert.ok(q.knop, 'geen knop bij het orgel');
await foto('ervoor');
await (mob ? p.tap('#k_orgel') : p.keyboard.press('e'));
await stap(2);
assert.ok((await lees()).open, 'het orgel gaat niet open');
// toetsen: ingedrukt klinkt, loslaten is stil
if (!mob) {
  await p.keyboard.down('z');
  await p.keyboard.down('c');
  assert.equal((await lees()).pijpen.length, 2);
  await foto('spelen');
  await p.keyboard.up('z');
  await p.keyboard.up('c');
} else await foto('spelen');
const k = await p.locator('.klavier [data-toon="67"]').boundingBox();
if (mob) await p.touchscreen.tap(k.x + k.width / 2, k.y + k.height * 0.8);
else {
  await p.mouse.move(k.x + k.width / 2, k.y + k.height * 0.8);
  await p.mouse.down();
  assert.equal((await lees()).pijpen.length, 1, 'de muis laat niets klinken');
  // glijden naar de volgende toets
  await p.mouse.move(k.x + k.width * 1.5, k.y + k.height * 0.8);
  assert.ok(await p.locator('.klavier [data-toon="69"].in').count(), 'glijden werkt niet');
  await p.mouse.up();
}
assert.equal((await lees()).pijpen.length, 0, 'er blijft een pijp hangen');
// het hele klavier past in beeld
const e = await p.locator('.klavier [data-toon="77"]').boundingBox(),
  vp = p.viewportSize();
assert.ok(e.x + e.width <= vp.width && e.y + e.height <= vp.height + 1, 'het klavier valt buiten beeld');
// meespelen tot het eind, zonder fout
await p.click('#orgel .mee');
for (let i = 0; i < 40; i++) {
  const n = await p.evaluate(() => document.querySelector('.klavier .wijs')?.dataset.toon);
  if (!n) break;
  await p.evaluate((n) => (__md.OS.druk('test', +n), __stap(6, true), __md.OS.los('test')), n);
}
assert.equal((await lees()).uitslag, 'Helemaal goed!');
// voorspelen en tussendoor stoppen
await p.click('#orgel .voor');
await stap(90);
assert.ok((await lees()).pijpen.length >= 2, 'voorspelen laat niets horen');
await p.click('#orgel .af');
await stap(2);
q = await lees();
assert.ok(!q.open && !q.pijpen.length && q.binnen, 'stoppen werkt niet');
// weer naar buiten
await loop(3, 0, -1);
await stap(110);
q = await lees();
assert.ok(!q.binnen && !q.zaal && naarKerk(q.x, q.z)[0] < -1, 'je komt niet buiten');
await foto('buiten');
// met de kaart uit de kerk
await loop(-3, 0, 1);
await stap(110);
assert.ok((await lees()).binnen);
await p.evaluate(() => (__md.S.t.v = 0));
await p.click('#k_kaart');
await p.locator('#plekken button').first().click();
await p.waitForTimeout(300);
await stap(3);
q = await lees();
assert.ok(!q.binnen && !q.zaal && naarKerk(q.x, q.z)[0] > 60, 'de kaart brengt je niet uit de kerk');
assert.deepEqual(fouten, []);

// ---- klinkt het zoals het hoort ----
if (!mob) {
  const m = await p.evaluate(async (REG) => {
    const G = Object.create(Object.getPrototypeOf(__md.G)),
      c = new OfflineAudioContext(1, 48000 * 3, 48000);
    Object.assign(G, { oor: { x: 0, z: 0, kijk: 0, y: 1.6 }, binnen: 1 });
    G.maak(c);
    G.uit.gain.cancelScheduledValues(0);
    G.uit.gain.value = 0.8;
    G.aan = true;
    G.buiten.gain.value = 0;
    // elke pijp staat willekeurig iets vals; hier steeds hetzelfde toeval, anders is het hardste punt elke keer anders
    let zaad = 7;
    Math.random = () => (zaad = (zaad * 16807) % 2147483647) / 2147483647;
    // het volle werk met een vol akkoord: het hardste wat kan
    for (const n of [48, 55, 60, 64, 67, 72]) G.orgelAan('t' + n, 440 * 2 ** ((n - 69) / 12), REG);
    const d = (await c.startRendering()).getChannelData(0);
    let top = 0,
      som = 0;
    for (let i = 24000; i < d.length; i++) {
      top = Math.max(top, Math.abs(d[i]));
      som += d[i] * d[i];
    }
    return { top, rms: Math.sqrt(som / (d.length - 24000)) };
  }, REGISTERS);
  console.log(`vol akkoord met alle registers: top ${m.top.toFixed(2)}, gemiddeld ${m.rms.toFixed(3)}`);
  assert.ok(m.top < 1 && m.rms > 0.03, 'te hard of te zacht');
}
await b.close();
s.stop();
console.log('goed');
