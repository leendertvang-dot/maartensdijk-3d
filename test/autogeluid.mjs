// Speelt een ritje met de auto af zonder luidspreker en meet wat je hoort: starten, stationair, optrekken, schakelen, gas los.
//   node test/autogeluid.mjs          WAV=1 bewaart het ook als werk/auto.wav
import assert from 'assert/strict';
import { buildSync } from 'esbuild';
import fs from 'fs';
import path from 'path';
import { browser, luister, WORTEL } from './gereedschap.mjs';

const SR = 48000,
  code = buildSync({
    entryPoints: [process.env.BRON || path.join(WORTEL, 'src', 'geluid.js')],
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
  const { Geluid } = GELUID,
    // [tot tijd, toeren begin, eind, gas, snelheid]
    RIT = [
      [2.5, 900, 900, 0, 0],
      [4.5, 1200, 6900, 1, 14],
      [6, 4300, 6900, 1, 26],
      [7, 4600, 5800, 1, 34],
      [9, 5800, 2600, 0, 22],
      [10, 2600, 2600, 0.3, 20],
    ],
    rij = async (binnen) => {
      const c = new OfflineAudioContext(1, SR * 10, SR),
        G = new Geluid();
      const t0 = performance.now();
      G.maak(c);
      G.uit.gain.cancelScheduledValues(0);
      G.uit.gain.value = 0.8;
      G.buiten.gain.value = 0;
      let i = 0;
      const stap = (t) => {
        while (t >= RIT[i][0]) {
          i++;
          if (i === 2 || i === 3) G.schakel();
        }
        const [tot, a, e, gas, v] = RIT[i],
          van = i ? RIT[i - 1][0] : 0,
          f = (t - van) / (tot - van);
        G.tikAuto({ toeren: a + (e - a) * f, gas, v, slip: 0, x: 0, z: 0, zit: true, binnen, los: false });
      };
      for (let t = 0.02; t < 9.99; t += 1 / 50)
        c.suspend(t).then(() => {
          stap(t);
          c.resume();
        });
      stap(0);
      const klaar = performance.now() - t0,
        d = (await c.startRendering()).getChannelData(0);
      return { klaar, d: Array.from(d, (x) => Math.round(x * 32767)) };
    };
  // de trekkers: twee tellen stationair en dan vol gas bij 1800 toeren
  const boer = async (groot) => {
    const c = new OfflineAudioContext(1, SR * 5, SR),
      G = new Geluid();
    G.maak(c);
    G.uit.gain.cancelScheduledValues(0);
    G.uit.gain.value = 0.8;
    G.buiten.gain.value = 0;
    const stap = (t) =>
      G.tikTrekker({ x: 0, z: 0, zit: true, groot, v: 5, toeren: t < 2 ? 800 : 1800, gas: t < 2 ? 0 : 1 });
    for (let t = 0.02; t < 4.99; t += 1 / 50)
      c.suspend(t).then(() => {
        stap(t);
        c.resume();
      });
    stap(0);
    return Array.from((await c.startRendering()).getChannelData(0), (x) => Math.round(x * 32767));
  };
  return {
    ritten: { buiten: await rij(false), binnen: await rij(true) },
    oud: await boer(false),
    groot: await boer(true),
  };
}, SR);
await b.close();

const stuk = (d, a, e) => d.slice(a * SR, e * SR).map((x) => x / 32767),
  hard = (q) => Math.sqrt(q.reduce((s, x) => s + x * x, 0) / q.length),
  // hoe sterk een toon erin zit
  toon = (q, f) => {
    let re = 0,
      im = 0;
    q.forEach((x, i) => {
      re += x * Math.cos((2 * Math.PI * f * i) / SR);
      im += x * Math.sin((2 * Math.PI * f * i) / SR);
    });
    return Math.hypot(re, im) / q.length;
  };
for (const [naam, { d, klaar }] of Object.entries(uit.ritten)) {
  const top = d.reduce((m, x) => Math.max(m, Math.abs(x)), 0) / 32767,
    stil = hard(stuk(d, 1.6, 2.4)),
    gas = hard(stuk(d, 3.5, 4.4)),
    los = hard(stuk(d, 8, 8.9));
  console.log(
    `${naam}: top ${top.toFixed(2)}, stationair ${stil.toFixed(3)}, vol gas ${gas.toFixed(3)}, gas los ${los.toFixed(3)}, klaar in ${klaar.toFixed(0)} ms`,
  );
  assert.ok(top < 1, naam + ': te hard, het vervormt');
  assert.ok(stil > 0.008 && gas > stil * 1.5 && gas < 0.4, naam + ': stationair en vol gas kloppen niet');
  assert.ok(los < gas * 0.8, naam + ': gas los is niet zachter');
  if (process.env.WAV) {
    const w = Buffer.alloc(44 + d.length * 2);
    w.write('RIFF', 0);
    w.writeUInt32LE(36 + d.length * 2, 4);
    w.write('WAVEfmt ', 8);
    w.writeUInt32LE(16, 16);
    w.writeUInt16LE(1, 20);
    w.writeUInt16LE(1, 22);
    w.writeUInt32LE(SR, 24);
    w.writeUInt32LE(SR * 2, 28);
    w.writeUInt16LE(2, 32);
    w.writeUInt16LE(16, 34);
    w.write('data', 36);
    w.writeUInt32LE(d.length * 2, 40);
    d.forEach((x, i) => w.writeInt16LE(Math.max(-32768, Math.min(32767, x)), 44 + i * 2));
    fs.mkdirSync(path.join(WORTEL, 'werk'), { recursive: true });
    fs.writeFileSync(path.join(WORTEL, 'werk', `auto_${naam}.wav`), w);
  }
}
// bij 2600 toeren vuurt hij 173 keer per tel: die toon hoort erin te zitten, een toon ernaast niet
const q = stuk(uit.ritten.buiten.d, 9.2, 9.9);
assert.ok(toon(q, (2600 / 120) * 8) > 3 * toon(q, (2600 / 120) * 8 + 9), 'de toon past niet bij de toeren');
// de oude trekker heeft vier cilinders en de grote zes, en alleen de grote heeft een turbo die fluit
const klappen = { oud: 60, groot: 90 };
for (const naam of ['oud', 'groot']) {
  const d = uit[naam],
    vol = stuk(d, 4, 4.9),
    [zelf, ander] = [klappen[naam], klappen[naam === 'oud' ? 'groot' : 'oud']].map((f) => toon(vol, f)),
    // de fluit loopt langzaam op, dus alleen het laatste stukje telt
    fluit = toon(stuk(d, 4.85, 4.9), 4690);
  console.log(
    `trekker ${naam}: stationair ${hard(stuk(d, 1, 1.9)).toFixed(3)}, vol gas ${hard(vol).toFixed(3)}, klappen ${zelf.toFixed(4)} tegen ${ander.toFixed(4)}, fluit ${fluit.toFixed(5)}`,
  );
  assert.ok(Math.max(...vol.map(Math.abs)) < 1, `trekker ${naam} vervormt`);
  assert.ok(hard(vol) > 1.3 * hard(stuk(d, 1, 1.9)), `trekker ${naam}: gas geven hoor je niet`);
  assert.ok(zelf > 1.5 * ander, `trekker ${naam}: de klappen passen niet bij het aantal cilinders`);
  assert.equal(fluit > 0.0008, naam === 'groot', `trekker ${naam}: de turbo klopt niet`);
}
assert.deepEqual(fouten, []);
console.log('goed');
