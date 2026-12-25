// Speelt de film van het startscherm af en kijkt of elke scène klopt. Beelden in werk/film_*.jpg.
//   node test/trailer.mjs          MOB=1  als telefoon      BEELD=0  zonder beelden
import path from 'path';
import assert from 'node:assert/strict';
import { browser, luister, server, WERK } from './gereedschap.mjs';
import { LENGTE, SCENES } from '../src/trailer.js';

assert.ok(LENGTE > 40 && LENGTE < 90, `de film duurt ${LENGTE} tellen`);
for (const s of SCENES) assert.ok(s.duur >= 3, s.naam + ' is te kort om te zien');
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
    if (blind)
      M.teken = (...a) => {
        window.__cam = a;
        // de camera mag niet in een huis of een boom zitten
        const [x, y, z] = a;
        if (y < 0.3 || M.dakhoogte(x, z) > y + 0.3 || (y > 4 && M.G.kroonhoogte(x, z) > y - 0.5))
          (window.__in ||= []).push([__md.TR.i, x, y, z]);
      };
    window.__t ??= performance.now() + 1e4;
    for (let i = 0; i < n; i++) window.__f?.((window.__t += 1000 / 60));
    M.teken = teken;
  };
  try {
    localStorage.setItem('md_kw', '"laag"');
    localStorage.setItem('md_geluid', 'false');
  } catch {}
});
const stap = (n, blind = true) => p.evaluate(([n, b]) => __stap(n, b), [n, blind]),
  lees = () =>
    p.evaluate(() => {
      const { TR, R } = __md;
      return {
        aan: TR.aan,
        af: TR.af,
        i: TR.i,
        t: TR.t,
        rijdt: Object.values(R.vloot)
          .filter((v) => v.g.visible)
          .map((v) => ({ soort: v.soort, vaart: v.snelheid, schok: v.schok, y: v.pos?.y, x: v.x, z: v.z })),
        begin: !document.querySelector('#begin').hidden,
        film: !document.querySelector('#film').hidden,
        eind: !document.querySelector('#film .eind').hidden,
      };
    });
await p.goto(s.url);
await p.waitForFunction(() => window.__md && !document.querySelector('#anders').hidden, null, {
  timeout: 60000,
  polling: 100,
});
await (mob ? p.tap('#b_film') : p.click('#b_film'));
await p.waitForFunction(() => __md.TR.aan, null, { timeout: 60000, polling: 100 });
const gezien = [];
let botsingen = 0;
for (let i = 0; i < SCENES.length; i++) {
  const S = SCENES[i];
  // naar het midden van de scène
  for (let n = 0; n < 900; n += 15) {
    const q = await lees();
    if (q.i === i && q.t >= S.duur * 0.5) break;
    await stap(15);
  }
  const q = await lees();
  assert.equal(q.i, i, 'scène overgeslagen: ' + S.naam);
  gezien.push(S.naam);
  assert.deepEqual(
    q.rijdt.map((v) => v.soort),
    S.soort ? [S.soort] : [],
    S.naam + ': verkeerd voertuig in beeld',
  );
  for (const v of q.rijdt) {
    assert.ok(v.vaart > 3, `${S.naam}: ${v.soort} staat stil`);
    if (v.schok > 0.05) botsingen++;
  }
  if (metBeeld) {
    await stap(8, false);
    await p.evaluate(() => __md.M.R.getContext().finish());
    await p.screenshot({
      path: path.join(WERK, `film_${mob ? 'mob_' : ''}${i}.jpg`),
      quality: 88,
      type: 'jpeg',
      timeout: 120000,
    });
  }
}
assert.equal(botsingen, 0, 'er botst iets');
assert.deepEqual(await p.evaluate(() => window.__in || []), [], 'de camera zit in een gebouw of boom');
// tot het eind, nog een keer, en dan stoppen met Escape
await stap(60 * 6);
let q = await lees();
assert.ok(q.af && q.eind, 'de film komt niet aan het eind');
if (metBeeld) {
  await stap(6, false);
  await p.screenshot({
    path: path.join(WERK, `film_${mob ? 'mob_' : ''}eind.jpg`),
    quality: 88,
    type: 'jpeg',
    timeout: 120000,
  });
}
await p.click('#film .weer');
await stap(5);
q = await lees();
assert.ok(q.aan && !q.af && q.i === 0);
await (mob ? p.tap('#film .stop') : p.keyboard.press('Escape'));
await stap(2);
q = await lees();
assert.ok(!q.aan && q.begin && !q.film && !q.rijdt.length, 'stoppen brengt je niet terug');
// opnemen: een korte film levert een bestand op, een afgebroken film niet
const soort = await p.evaluate(() => __md.TR.soort);
if (soort && !mob) {
  await p.click('#b_film');
  await p.waitForFunction(() => __md.TR.aan, null, { polling: 50 });
  // op een trage computer komt een beeld pas seconden later bij de opname; is er nog niets binnen, dan meldt het spel dat en
  // probeert de test een langere film
  let d = null;
  p.on('download', (q) => (d = q));
  for (let n = 12; n <= 96 && !d; n *= 2) {
    await p.evaluate(() => __md.TR.begin(true));
    for (let i = 0; i < n; i += 2) {
      await stap(2, false);
      await p.waitForTimeout(100);
    }
    await p.evaluate(() => __md.TR.einde());
    for (let i = 0; i < 300 && !d; i++) {
      if (await p.evaluate(() => /mislukt/.test(document.querySelector('#film .onder').textContent))) break;
      await p.waitForTimeout(100);
    }
    console.log(`opname van ${n} beelden:`, d ? 'gelukt' : 'nog niets binnen');
  }
  if (!d) {
    // zeg erbij wat deze browser wel en niet kan opnemen
    const kan = await p.evaluate(async () => {
      const uit = { versie: navigator.userAgent, tekst: document.querySelector('#film .onder').textContent };
      for (const s of [
        'video/mp4',
        'video/mp4;codecs=vp9',
        'video/webm;codecs=vp9',
        'video/webm;codecs=vp8',
        'video/webm',
      ]) {
        if (!MediaRecorder.isTypeSupported(s)) {
          uit[s] = 'nee';
          continue;
        }
        const c = document.createElement('canvas'),
          g = c.getContext('2d');
        c.width = c.height = 256;
        const log = [],
          o = new MediaRecorder(c.captureStream(30), { mimeType: s });
        o.ondataavailable = (e) => log.push(e.data.size);
        o.onerror = (e) => log.push(String(e.error));
        o.start();
        for (let i = 0; i < 10; i++) {
          g.fillStyle = `rgb(${i * 20},9,9)`;
          g.fillRect(0, 0, 256, 256);
          await new Promise((k) => setTimeout(k, 60));
        }
        log.push(o.mimeType, o.state);
        if (o.state !== 'inactive') {
          const stil = new Promise((k) => (o.onstop = k));
          o.stop();
          await Promise.race([stil, new Promise((k) => setTimeout(k, 5000))]);
        }
        uit[s] = log;
      }
      return uit;
    });
    throw new Error('geen video: ' + JSON.stringify(kan));
  }
  assert.match(d.suggestedFilename(), /^maartensdijk\.(mp4|webm)$/);
  console.log('opname', soort);
  await p.click('#film .terug');
  await stap(2);
}
// daarna kun je gewoon gaan lopen
await (mob ? p.tap('#loop') : p.click('#loop'));
await p.waitForTimeout(260);
await stap(3);
assert.ok(!(await lees()).begin);
assert.deepEqual(fouten, []);
await b.close();
s.stop();
console.log(`goed, ${gezien.length} scènes in ${LENGTE} tellen`);
