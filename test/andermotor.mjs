// Wat je hoort van tegenstanders en andere spelers: wie er klinkt, hoe hard, en de toon als er een langsrijdt.
//   node test/andermotor.mjs          WAV=1 bewaart het ook als werk/langs_*.wav
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { buildSync } from 'esbuild';
import { browser, luister, WORTEL } from './gereedschap.mjs';
import { doppler, kies, toerenBij } from '../src/andermotor.js';
import { Race } from '../src/race.js';

// ---- rekenwerk ----
assert.ok(doppler(-40) > 1.1 && doppler(40) < 0.92 && doppler(0) === 1);
for (const v of [0, 5, 20, 40, 80]) assert.ok(toerenBij('auto', v) >= 950 && toerenBij('auto', v) < 7000);
assert.ok(toerenBij('auto', 21) < toerenBij('auto', 18), 'hij schakelt niet');
{
  const oor = { x: 0, y: 1.6, z: 0 },
    auto = (id, x) => ({ id, soort: 'auto', x, y: 0, z: 0, v: 10 });
  assert.deepEqual(
    kies([auto('r0', 300), ...[60, 20, 90, 30, 50].map((x, i) => auto('r' + (i + 1), x))], oor).map(({ a }) => a.id),
    ['r2', 'r4', 'r5', 'r1'],
  );
  assert.equal(kies([{ ...auto('g1', 5), soort: 'loop' }, auto('g2', undefined)], oor).length, 0);
}
// wie achter je vastzit toetert, en niet de hele tijd
{
  const rit = (v) => {
    const R = new Race({}, () => false),
      weg = Array.from({ length: 200 }, (_, i) => ({ s: i * 10 })),
      B = {
        rond: false,
        lang: 2000,
        wat: {},
        op: (s, o = 0) => ({ x: s, y: 0, z: o, dx: 1, dz: 0, o: 0, v: 30, krom: 0, links: -0.2, rechts: 0.2 }),
      };
    Object.assign(R, { B, weg, wie: { maat: [4.4, 1.9], trek: 9, top: 60 }, schansen: [], eind: 1900, toeterT: 0 });
    Object.assign(R, { fase: 'race', tijd: 0, jij: { s: 40, o: 0, v } });
    const a = { s: 28, o: 0, v: 10, kunde: 1, baan: 0, klaar: 0 };
    R.L = [a];
    const keer = new Set();
    for (; R.tijd < 12; R.tijd += 0.02) {
      R.jij.s += v * 0.02;
      R.stuur(a, 0.02);
      if (a.toetert) keer.add(a.toetert);
    }
    return keer.size;
  };
  assert.equal(rit(8), 2, 'achter een trage speler toetert hij niet twee keer in twaalf tellen');
  assert.equal(rit(60), 0, 'hij toetert naar wie gewoon doorrijdt');
}

// ---- het geluid zelf ----
const SR = 48000,
  code = buildSync({
    stdin: {
      contents: "export * from './src/geluid.js'; export * from './src/andermotor.js';",
      resolveDir: WORTEL,
    },
    bundle: true,
    write: false,
    format: 'iife',
    globalName: 'GELUID',
  }).outputFiles[0].text,
  b = await browser(),
  p = await b.newPage(),
  fouten = luister(p) || [];
await p.addScriptTag({ content: code });
const uit = await p.evaluate(async (SR) => {
  const langs = async (soort, v, y, toeter) => {
    const c = new OfflineAudioContext(2, SR * 8, SR),
      G = new GELUID.Geluid();
    G.maak(c);
    G.uit.gain.cancelScheduledValues(0);
    G.uit.gain.value = 0.8;
    for (const n of ['wind', 'blad', 'weg', 'band']) G[n].G.gain.value = 0;
    const A = new GELUID.Andermotoren(G);
    // van links naar rechts, vier meter voor je langs, na vier tellen vlak voor je
    Object.assign(G.oor, { x: 0, y: 1.6, z: 0, kijk: 0 });
    const stap = (t) => A.tik(t < 7.5 ? [{ id: 'g1', soort, x: (t - 4) * v, y, z: -4, v, toeter }] : []);
    for (let t = 0.02; t < 7.98; t += 1 / 50) c.suspend(t).then(() => (stap(t), c.resume()));
    stap(0);
    const d = await c.startRendering();
    return [0, 1].map((i) => Array.from(d.getChannelData(i), (x) => Math.round(x * 32767)));
  };
  return {
    auto: await langs('auto', 30, 0, false),
    toeter: await langs('auto', 30, 0, true),
    trekker: await langs('trekker', 8, 0, false),
    heli: await langs('heli', 40, 40, false),
    f35: await langs('f35', 150, 60, false),
    chinook: await langs('chinook', 35, 60, false),
  };
}, SR);
await b.close();
const stuk = (d, a, e) => d.slice(a * SR, e * SR).map((x) => x / 32767),
  hard = (q) => Math.sqrt(q.reduce((s, x) => s + x * x, 0) / q.length),
  toon = (q, f) => {
    let re = 0,
      im = 0;
    q.forEach((x, i) => {
      re += x * Math.cos((2 * Math.PI * f * i) / SR);
      im += x * Math.sin((2 * Math.PI * f * i) / SR);
    });
    return Math.hypot(re, im) / q.length;
  },
  /** de sterkste toon tussen a en b */
  top = (q, a, b) => {
    let beste = [0, 0];
    for (let f = a; f <= b; f += 2) beste = [Math.max(beste[0], toon(q, f)), toon(q, f) > beste[0] ? f : beste[1]];
    return beste[1];
  };
for (const [naam, [l, r]] of Object.entries(uit)) {
  const piek = [...l, ...r].reduce((m, x) => Math.max(m, Math.abs(x)), 0) / 32767,
    voor = hard(stuk(l, 0.5, 1.2)),
    dicht = hard(stuk(l, 3.6, 4.4)),
    na = hard(stuk(l, 7.85, 7.99));
  console.log(
    `${naam}: top ${piek.toFixed(2)}, ver ${voor.toFixed(4)}, dichtbij ${dicht.toFixed(3)}, weg ${na.toFixed(4)}`,
  );
  assert.ok(piek < 1, naam + ' vervormt');
  assert.ok(dicht > 0.01 && dicht > voor * 1.35, naam + ' wordt niet harder als hij dichtbij komt');
  assert.ok(dicht < 0.35, naam + ' is te hard');
  assert.ok(na < dicht * 0.05, naam + ' stopt niet als hij weg is');
  assert.ok(hard(stuk(l, 3, 3.6)) > hard(stuk(r, 3, 3.6)) * 1.2, naam + ' komt niet van links');
  assert.ok(hard(stuk(r, 4.4, 5)) > hard(stuk(l, 4.4, 5)) * 1.2, naam + ' gaat niet naar rechts');
  if (process.env.WAV) {
    const w = Buffer.alloc(44 + l.length * 4);
    w.write('RIFF', 0);
    w.writeUInt32LE(36 + l.length * 4, 4);
    w.write('WAVEfmt ', 8);
    w.writeUInt32LE(16, 16);
    w.writeUInt16LE(1, 20);
    w.writeUInt16LE(2, 22);
    w.writeUInt32LE(SR, 24);
    w.writeUInt32LE(SR * 4, 28);
    w.writeUInt16LE(4, 32);
    w.writeUInt16LE(16, 34);
    w.write('data', 36);
    w.writeUInt32LE(l.length * 4, 40);
    l.forEach((x, i) => (w.writeInt16LE(x, 44 + i * 4), w.writeInt16LE(r[i], 46 + i * 4)));
    fs.mkdirSync(path.join(WORTEL, 'werk'), { recursive: true });
    fs.writeFileSync(path.join(WORTEL, 'werk', `langs_${naam}.wav`), w);
  }
}
// de toeter zakt als hij voorbij is: 392 keer 343/(343-30) is 430, en daarna 361
const heen = top(stuk(uit.toeter[0], 2.6, 3.2), 340, 450),
  weg = top(stuk(uit.toeter[1], 4.8, 5.4), 340, 450);
console.log(`toeter: ${heen} Hz aan komen rijden, ${weg} Hz erna`);
assert.ok(Math.abs(heen - 430) < 8 && Math.abs(weg - 361) < 8, 'de toon zakt niet als hij langsrijdt');
assert.deepEqual(fouten, []);
console.log('goed');
