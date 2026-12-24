// Voetballen: eerst een stapel wedstrijden zonder te tekenen, daarna de site zoals een bezoeker hem gebruikt.
//   node test/voetbal.mjs         alles
//   node test/voetbal.mjs snel    alleen de wedstrijden, zonder browser
//   node test/voetbal.mjs beeld   ook beelden in werk/voetbal_*.png
import path from 'path';
import assert from 'node:assert/strict';
import { Wedstrijd, VELD, STAP } from '../src/wedstrijd.js';

const wat = process.argv[2];
// ---- computer tegen computer: niets ontsnapt, niets loopt vast, er wordt gescoord ----
const N = 16,
  som = { doelpunten: 0, schoten: 0, passes: 0, raak: 0, reddingen: 0, nul: 0, stil: 0 };
for (let i = 1; i <= N; i++) {
  const w = new Wedstrijd({ mens: false, zaad: i * 7919 }),
    { bal: b } = w;
  let stil = 0,
    [x, z] = [0, 0];
  for (let t = 0; w.fase !== 'einde'; t += 1 / 60) {
    assert.ok(t < 600, 'De wedstrijd houdt niet op');
    w.tik(1 / 60);
    w.sein.length = 0;
    assert.ok(
      Math.abs(b.x) <= VELD.L + VELD.diep && Math.abs(b.z) <= VELD.B + VELD.rand && b.y > 0 && b.y < 8,
      `De bal is weg: ${b.x}, ${b.y}, ${b.z}`,
    );
    for (const p of w.P)
      assert.ok(Math.abs(p.x) < VELD.L + 0.3 && Math.abs(p.z) <= VELD.B, 'Een speler loopt van het veld');
    if (w.fase === 'spel' && Math.hypot(b.x - x, b.z - z) < 0.5) stil += 1 / 60;
    else [x, z, stil] = [b.x, b.z, 0];
    som.stil = Math.max(som.stil, stil);
  }
  for (const s of w.telling) for (const k of ['schoten', 'passes', 'raak', 'reddingen']) som[k] += s[k] / N;
  som.doelpunten += (w.stand[0] + w.stand[1]) / N;
  som.nul += w.stand[0] + w.stand[1] ? 0 : 1;
}
console.log(
  'per wedstrijd',
  Object.entries(som)
    .map(([k, v]) => `${k} ${v.toFixed(1)}`)
    .join(', '),
);
assert.ok(som.doelpunten > 2.5 && som.doelpunten < 9, 'Er vallen te weinig of te veel doelpunten');
assert.ok(som.raak / som.passes > 0.5, 'Meer dan de helft van de passes komt niet aan');
assert.ok(som.stil < 8, 'De bal blijft ergens liggen');
// ---- op een traag apparaat verloopt de wedstrijd precies hetzelfde ----
const speel = (dt) => {
  const w = new Wedstrijd({ mens: false, zaad: 5 });
  while (w.tijd < 40 - STAP / 2) w.tik(Math.min(dt, 40 - w.tijd + STAP / 4));
  return [w.stand, w.bal.x.toFixed(3), w.bal.z.toFixed(3), w.P.map((p) => p.x.toFixed(3))].flat(3).join(' ');
};
const vlot = speel(1 / 144);
for (const fps of [60, 24, 9]) assert.equal(speel(1 / fps), vlot, `Bij ${fps} beelden per seconde loopt het anders`);
console.log('zelfde wedstrijd bij 144, 60, 24 en 9 beelden per seconde');
if (wat === 'snel') process.exit(0);

// ---- in de site ----
const { browser, luister, server, WERK } = await import('./gereedschap.mjs'),
  s = await server(),
  b = await browser(),
  p = await b.newPage({ viewport: { width: 960, height: 540 } });
let fouten = 0;
p.on('pageerror', () => fouten++);
luister(p);
await p.addInitScript(() => {
  // de tekenlus zelf doorstappen, 33 ms per beeld
  let rij = [],
    t = 0;
  window.requestAnimationFrame = (f) => rij.push(f);
  window.__frame = (n = 1, dt = 33) => {
    for (let i = 0; i < n; i++) {
      t += dt;
      const l = rij;
      rij = [];
      for (const f of l) f(t);
      window.__md?.M.R.getContext().finish();
    }
  };
  try {
    localStorage.setItem('md_kw', '"laag"');
  } catch {}
});
const stap = async (n) => {
    for (let i = 0; i < n; i += 4) await p.evaluate((n) => __frame(n), Math.min(4, n - i));
  },
  foto = (n) => wat === 'beeld' && p.screenshot({ path: path.join(WERK, `voetbal_${n}.png`) }),
  w = (f) => p.evaluate(`(() => { const w = __md.VB.w, b = w.bal; return ${f}; })()`),
  // alleen rekenen, zonder te tekenen
  reken = (tellen, klaar = 'false') =>
    p.evaluate(
      ([tellen, klaar]) => {
        const { VB, S } = __md,
          stop = new Function('w', 'VB', 'return ' + klaar);
        for (let t = 0; t < tellen && !stop(VB.w, VB); t += 1 / 30) VB.tik(1 / 30, S, null);
      },
      [tellen, klaar],
    );
await p.goto(s.url);
await p.waitForFunction(() => window.__md?.VB.veld, null, { timeout: 180000, polling: 200 });
await p.evaluate(() => __md.M.maat(innerWidth, innerHeight, 1));
await stap(1);
await p.click('#b_voetbal');
await p.waitForFunction(() => __md.VB.aan, null, { timeout: 60000, polling: 100 });
await stap(2);
assert.ok(await p.isVisible('#vb_bord'));
assert.equal(await p.isVisible('#vervoer'), false);
assert.equal(await w('w.fase'), 'aftrap');

// lopen, schieten en overspelen; de tegenstanders staan even aan de kant
await p.evaluate(() => {
  const { w } = __md.VB;
  w.begint = 0;
  w.opstellen(0);
  w.verdeel = () => (w.taak = []);
  w.wacht = 99;
  for (const q of w.P) if (q.team) Object.assign(q, { x: 15, z: q.i - 7 < 0 ? -9 : 9, denkt: 0, los: 1e9 });
});
await p.keyboard.down('KeyD');
await reken(1.6);
assert.equal(await w('w.fase'), 'spel', 'Lopen begint de aftrap niet');
const x = await w('w.P[w.jij].x');
assert.ok(x > 1.5, 'De speler loopt niet naar rechts: ' + x);
assert.equal(await w('b.van === w.jij'), true, 'De bal blijft niet aan de voet');
await foto('dribbel');
const jij = await w('w.jij');
// terug spelen, met een heel korte tik op de toets
await p.keyboard.up('KeyD');
await p.keyboard.down('KeyA');
await p.keyboard.press('KeyE');
await reken(0.2);
await p.keyboard.up('KeyA');
await reken(1.5, 'w.bal.van >= 0');
assert.notEqual(await w('w.jij'), jij, 'Na een pass speel je niet met de ontvanger verder');
await p.keyboard.down('Space');
await reken(0.4);
assert.ok((await w('w.laad')) > 0.3, 'De schietknop laadt niet op');
await stap(2);
await foto('schieten');
await p.keyboard.up('Space');
await reken(0.35);
assert.ok((await w('Math.hypot(b.vx, b.vz)')) > 9, 'De bal gaat niet hard genoeg weg');

// doelpunt, herhaling en weer aftrappen
await p.evaluate(() => {
  const { w } = __md.VB;
  w.P[5].z = 9;
  Object.assign(w.bal, { x: 11, y: 0.6, z: 0.4, vx: 21, vy: 1, vz: 0, van: -1, naar: -1, laatst: 4, in: false });
});
await reken(1);
await stap(1);
assert.deepEqual(await w('w.stand'), [1, 0]);
assert.match(await p.textContent('#vb_kop'), /Doelpunt/);
await foto('doelpunt');
await reken(4, 'VB.herhaal');
await reken(1.2);
await stap(2);
assert.match(await p.textContent('#vb_kop'), /Herhaling/);
await foto('herhaling');
await reken(9, '!VB.herhaal');
assert.equal(await w('w.fase'), 'aftrap');
assert.equal(await w('w.begint'), 1, 'Wie een doelpunt tegen krijgt, trapt af');

// het menu zet de wedstrijd stil
await p.click('#k_menu');
const klok = await w('w.tijd');
await stap(3);
assert.equal(await w('w.tijd'), klok, 'De wedstrijd loopt door achter het menu');
await p.keyboard.press('Escape');

// laatste fluitsignaal, uitslag, nog een keer, en terug naar het dorp
await p.evaluate(() => Object.assign(__md.VB.w, { klok: 0.1, fase: 'spel' }));
await stap(8);
await p.waitForSelector('#vb_eind', { state: 'visible', timeout: 5000 });
assert.equal(await p.textContent('#vb_titel'), 'Gewonnen!');
await foto('uitslag');
await p.click('#vb_opnieuw');
await stap(2);
assert.deepEqual(await w('w.stand'), [0, 0]);
const maat = await p.evaluate(() => __md.M.R.info.render.triangles);
console.log('driehoeken tijdens het spelen', maat);
assert.ok(maat < 450000, 'Te veel driehoeken in beeld');
await p.keyboard.press('v');
await stap(2);
assert.equal(await p.evaluate(() => __md.VB.aan), false);
assert.ok(await p.isVisible('#vervoer'));

// lopend: door de poort mag, door de boarding niet
const loop = (x, z, kijk) =>
  p.evaluate(
    ([x, z, kijk]) => {
      const { S } = __md;
      [S.x, S.z, S.kijk] = [-794 + x, 265 + z, kijk];
      S.t.v = 1;
      for (let i = 0; i < 90; i++) S.tik(1 / 30);
      S.t.v = 0;
      return [S.x + 794, S.z - 265];
    },
    [x, z, kijk],
  );
assert.ok((await loop(0, 12, 0))[1] < 8, 'Je kunt het veld niet op');
assert.ok((await loop(6, 12, 0))[1] > 10.3, 'Je loopt door de boarding');
await stap(1);
assert.ok(await p.isVisible('#vb_mee'), 'Bij het veld staat geen knop om mee te doen');
await b.close();
s.stop();
console.log(fouten ? `MISLUKT: ${fouten} fout(en)` : 'goed');
process.exitCode = fouten ? 1 : 0;
