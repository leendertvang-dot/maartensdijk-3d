// Fietst een rondje als bezoeker en kijkt of je eigen fiets klopt. Beelden komen in werk/fiets_*.jpg.
//   node test/fiets.mjs            laptop
//   MOB=1 node test/fiets.mjs      telefoon      BEELD=0  zonder beelden
import fs from 'fs';
import path from 'path';
import assert from 'node:assert/strict';
import { browser, luister, server, WERK } from './gereedschap.mjs';

const mob = !!process.env.MOB,
  metBeeld = process.env.BEELD !== '0';
const s = await server(),
  b = await browser(),
  p = await (
    await b.newContext(
      mob
        ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }
        : { viewport: { width: 960, height: 540 } },
    )
  ).newPage();
const fouten = [];
p.on('pageerror', (e) => fouten.push(e.message));
luister(p);
await p.addInitScript(
  ([kw]) => {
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
      localStorage.setItem('md_progressie', JSON.stringify({ voertuigen: ['fiets'] }));
      localStorage.setItem('md_kw', JSON.stringify(kw));
      localStorage.setItem('md_geluid', 'false');
    } catch {}
  },
  [process.env.K || (mob ? 'laag' : 'midden')],
);
const stap = (n, blind = true) => p.evaluate(([n, b]) => __stap(n, b), [n, blind]);
const lees = () =>
  p.evaluate(() => {
    const { S, M } = __md,
      f = __md.fiets();
    if (!f) return null;
    const hand = f.armen.map((r) => {
      // waar komt de hand uit, en waar zit het handvat
      const a = r.rust.clone().applyQuaternion(r.g.quaternion).multiplyScalar(r.g.scale.x).add(r.g.position),
        h = f.mens.worldToLocal(r.greep.getWorldPosition(a.clone()));
      return a.distanceTo(h);
    });
    return {
      x: S.x,
      y: -S.z,
      vaart: S.vaart,
      sturen: f.stuur.rotation.y,
      hel: f.hel,
      kijk: f.kijk,
      wiel: f.wiel,
      trap: f.trap,
      hand: Math.max(...hand),
      staat: f.g.visible && f.mens.visible,
      zichtbaar: f.g.visible,
      eigen: M.eigen === f,
      schuin: Math.hypot(f.pos.x - S.x, f.pos.z - S.z),
      los: M.hinder(f.pos.x, f.pos.z) !== f,
    };
  });
const beeld = async (n) => {
  if (!metBeeld) return;
  await stap(8, false);
  const [jpg, tri] = await p.evaluate(() => {
    __stap(1, false);
    return [document.querySelector('canvas').toDataURL('image/jpeg', 0.93), __md.M.R.info.render.triangles];
  });
  fs.writeFileSync(path.join(WERK, `fiets_${mob ? 'mob_' : ''}${n}.jpg`), Buffer.from(jpg.split(',')[1], 'base64'));
  console.log('beeld', n, tri, 'driehoeken');
};
const toets = (k, aan) => p.evaluate(([k, a]) => (__md.S.t[k] = a), [k, aan ? 1 : 0]);

await p.goto(s.url + (process.env.HASH || '#-60,-5.5,268'));
await p.waitForFunction(() => window.__md, null, { timeout: 120000, polling: 200 });
await p.evaluate(() => __md.M.maat(innerWidth, innerHeight, 1));
await stap(3);
if (mob) await p.tap('#loop');
else await p.click('#loop');
await p.waitForTimeout(500); // je wordt pas na een echte 0,2 s op je plek gezet, niet na een aantal beelden
await stap(3);
await beeld('lopend'); // om het aantal driehoeken mee te vergelijken
if (mob) await p.tap('#k_fiets');
else await p.keyboard.press('f');
await p.waitForFunction(() => __md.fiets(), null, { timeout: 60000, polling: 100 });
await stap(30);
let q = await lees();
assert.ok(q.staat && q.eigen, 'de fiets is niet te zien');
assert.ok(await p.isVisible('#k_camera'), 'geen cameraknop op de fiets');
await beeld('stil');

await toets('v', 1);
await stap(240);
q = await lees();
console.log('rechtdoor', JSON.stringify(q));
assert.ok(q.vaart > 5 && q.vaart < 6, 'verkeerde snelheid ' + q.vaart);
assert.ok(q.hand < 0.01, 'de handen zitten niet op het stuur: ' + q.hand);
assert.ok(q.los, 'je botst tegen je eigen fiets');
await beeld('ogen');
await p.evaluate(() => (__md.S.hoogte = -0.42));
await beeld('omlaag');
await p.evaluate(() => (__md.S.hoogte = 0));

const voor = q;
await toets('l', 1);
await stap(22);
q = await lees();
console.log('links', JSON.stringify(q));
assert.ok(q.kijk > voor.kijk + 0.1 && q.sturen > 0.02 && q.hel > 0.02, 'links sturen, draaien of hellen klopt niet');
assert.ok(q.hand < 0.01, 'de handen laten het stuur los in de bocht: ' + q.hand);
await beeld('bocht');
await toets('l', 0);
await toets('r', 1);
await stap(50);
q = await lees();
assert.ok(q.sturen < -0.02 && q.hel < -0.02, 'rechts sturen klopt niet');
await toets('r', 0);

if (mob) await p.tap('#k_camera');
else await p.keyboard.press('c');
await stap(40);
await beeld('achter');
await toets('v', 0);
const trap = (await lees()).trap;
await stap(30);
q = await lees();
assert.equal(q.trap, trap, 'hij trapt door zonder gas');
assert.ok(q.vaart > 2, 'hij rolt niet uit');
await toets('a', 1);
await stap(90);
await toets('a', 0);
await stap(120);
q = await lees();
assert.ok(Math.abs(q.vaart) < 0.3, 'hij komt niet tot stilstand');
if (mob) await p.tap('#k_fiets');
else await p.keyboard.press('f');
await stap(20);
q = await lees();
assert.ok(q.zichtbaar && !q.staat, 'na het afstappen hoort de fiets er zonder berijder te staan');
await p.evaluate(() => {
  const { S } = __md,
    f = __md.fiets();
  S.zet(f.pos.x + 2.1, f.pos.z + 1.6);
  S.kijk = Math.atan2(S.x - f.pos.x, S.z - f.pos.z);
  S.hoogte = -0.35;
});
await stap(5);
await beeld('geparkeerd');
assert.deepEqual(fouten, []);
console.log('goed');
await b.close();
s.stop();
