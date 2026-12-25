// Racet met de trekker, de fiets en over de A27, en vliegt alle luchtraces met een automatische piloot.
//   node test/race2.mjs             beelden komen in werk/race2_*.png
//   DEEL=weg                        alleen rekenen, zonder browser
//   DEEL=grond, heli, chinook, f35  alleen dat stuk in de browser
import path from 'path';
import assert from 'node:assert/strict';
import { browser, luister, server, WERK } from './gereedschap.mjs';
import { BANEN } from '../src/racebaan.js';
import { LUCHTBANEN } from '../src/luchtrace.js';
import { rijd } from './coureur.mjs';

const { DEEL } = process.env;
if (!DEEL || DEEL === 'weg')
  BANEN.forEach(({ naam, soort, a27 }, n) => {
    if (!soort && !a27) return;
    const rustig = rijd(n, { kunde: 0.7 }),
      goed = rijd(n, { kunde: 0.9, turbo: true });
    for (const u of [rustig, goed]) {
      assert.ok(u.uitslag, `${naam} is niet uit te rijden`);
      assert.ok(u.inIets < u.beelden * 0.001, 'Tegenstanders rijden door een muur of boom');
      assert.ok(u.inVerkeer < u.beelden * 0.01, 'Tegenstanders rijden door het verkeer');
      assert.ok(u.door < u.beelden * 0.12, 'Tegenstanders rijden door elkaar heen');
    }
    console.log(`${naam}: rustig plaats ${rustig.uitslag.plaats}, goed plaats ${goed.uitslag.plaats}`);
    assert.equal(rustig.uitslag.plaats, rustig.uitslag.aantal, 'Wie rustig rijdt hoort niet te winnen');
    assert.ok(goed.uitslag.plaats <= 3, `${naam} is te moeilijk`);
  });
if (DEEL === 'weg') {
  console.log('goed');
  process.exit();
}

const s = await server(),
  b = await browser(),
  p = await b.newPage({ viewport: { width: 960, height: 540 } });
let fouten = 0;
p.on('pageerror', () => fouten++);
p.on('console', (m) => /THREE.WebGLProgram|INVALID_OPERATION/.test(m.text()) && fouten++);
luister(p);
await p.addInitScript(() => {
  let rij = [],
    nu = 0;
  window.requestAnimationFrame = (f) => rij.push(f);
  window.__frame = () => {
    nu = Math.max(nu + 33, performance.now());
    const l = rij;
    rij = [];
    for (const f of l) f(nu);
    window.__md?.M.R.getContext().finish();
  };
  localStorage.setItem('md_kw', '"laag"');
  // alles vrijgespeeld
  localStorage.setItem('md_race', JSON.stringify(Array(15).fill({ plaats: 1, tijd: 999 })));
});
const foto = (n) => p.screenshot({ path: path.join(WERK, `race2_${n}.png`), timeout: 120000 }),
  stap = async (n) => {
    for (let i = 0; i < n; i++) await p.evaluate(() => __frame());
  },
  wacht = (f) => p.waitForFunction(f, null, { timeout: 60000, polling: 100 });
await p.goto(s.url);
await wacht(() => window.__md?.R.vloot.auto && __md.V.klaar && __md.M.dek);
await p.evaluate(() => __md.M.maat(innerWidth, innerHeight, 1));
await stap(2);
await p.click('#b_race');
await p.waitForSelector('#racekies[open]');
await stap(1);
await foto('kiezen');
await p.evaluate(() => {
  const { S, R, M } = __md,
    klem = (v, a, b) => Math.max(a, Math.min(b, v)),
    hoek = (a) => Math.atan2(Math.sin(a), Math.cos(a)),
    invoer = R.invoer;
  /** vliegt naar de volgende ring */
  window.piloot = () => {
    const { RC } = __md,
      { v } = R;
    if (!RC.lucht) return invoer.call(R, 1 / 30);
    Object.assign(v.in, { v: 0, z: 0, d: 0, h: 0 });
    if (RC.fase !== 'race') return;
    // ver genoeg vooruit kijken: een zwaar toestel draait pas na een tel mee
    const [zicht, na, hard] = { heli: [1.5, 1, 0.6], chinook: [1.8, 1.4, 0.45], f35: [0.5, 0.4, 0.9] }[v.soort],
      // een helikopter glijdt in de bocht nog wat door: kijken naar waar hij heen gaat, niet naar zijn neus
      koers = v.soort === 'f35' ? v.kijk : Math.atan2(-v.v.x, -v.v.z),
      m = RC.B.op(RC.jij.s + 8 + v.snelheid * zicht),
      q = RC.B.op(RC.jij.s + v.snelheid * na),
      e = hoek(Math.atan2(-(m.x - v.pos.x), -(m.z - v.pos.z)) - koers),
      // de bocht van de lijn volgen, en bijsturen naar het midden
      wil = -q.krom * v.snelheid + (e - (-q.krom * (8 + v.snelheid * zicht)) / 2) * hard;
    v.in.d = klem(-wil / (v.soort === 'f35' ? 64 / Math.max(40, v.snelheid) : 10 / Math.max(6, v.snelheid)), -1, 1);
    v.in.v = v.snelheid < q.v ? 1 : v.snelheid > q.v * 1.08 ? -0.5 : 0;
    v.in.h = klem((m.y - v.midden.y - v.v.y * 0.7) * 0.12, -1, 1);
  };
  R.invoer = piloot;
  /** laat de race lopen zonder te tekenen tot f waar is */
  window.door = (f, max = 200) => {
    const { RC } = __md;
    let t = 0;
    for (; t < max && RC.aan && !f(RC); t += 1 / 30) {
      const telt = RC.fase === 'aftellen';
      R.tik(1 / 30);
      RC.tik(1 / 30, R.v);
      if (telt) R.v.volg(RC.startplek());
    }
    M.belVers = true;
    return t;
  };
  void S;
});
const kies = async (soort, n) => {
  if (!(await p.isVisible('#racekies')))
    await p.evaluate(() => (document.querySelector('#raceuit').close(), __md.RZ.kiezen()));
  await p.locator('#ck_soort button', { hasText: soort }).click();
  await p.locator('#ck_lijst button').nth(n).click();
  await wacht(() => __md.RC.aan);
  await stap(1);
  // de tegenstanders laden hun model
  await wacht(() =>
    __md.RC.beeld.L.every((q) => q.auto || q.wie.v || (q.wie.stand(__md.RC.beeld.stand(q.a), 0), q.wie.v)),
  );
};

// ---- op de weg ----
for (const [soort, n, naam] of [
  ['Auto', 4, 'a27'],
  ['Trekker', 0, 'trekker'],
  ['Fiets', 0, 'fiets'],
]) {
  if (DEEL && DEEL !== 'grond') break;
  if (soort === 'Trekker') {
    // met de balenwagen er nog achter: die hoort niet mee te racen
    await wacht(() => __md.BK.klaar);
    const hing = await p.evaluate(async () => {
      if (__md.R.v) __md.R.klaar();
      await __md.R.neem('trekker');
      return __md.BK.wagen() && __md.BK.hangt;
    });
    assert.ok(hing, 'de balenwagen wil niet aan de trekker');
  }
  await kies(soort, n);
  await stap(2);
  if (soort === 'Trekker') assert.equal(await p.evaluate(() => __md.BK.hangt), false, 'de balenwagen racet mee');
  await foto(naam);
  assert.ok(await p.isVisible('#racestand'));
  // tijdens het aftellen sta je stil, ook met de toets ingedrukt; daarna rijd je weg
  const plek = () => p.evaluate(() => (__md.R.v ? [__md.R.v.x, __md.R.v.z] : [__md.S.x, __md.S.z])),
    a = await plek();
  await p.keyboard.down('w');
  await stap(4);
  const c = await p.evaluate(() => [__md.RC.fase, __md.S.x, __md.S.z]);
  assert.equal(c[0], 'aftellen');
  assert.ok(Math.hypot(a[0] - c[1], a[1] - c[2]) < 0.3, `${naam} rijdt al weg tijdens het aftellen: ${a} ${c}`);
  await p.evaluate(() => (__md.RC.tel = 0.1));
  // hoe lang een beeld duurt verschilt per computer: wacht tot hij rijdt, hooguit vier tellen
  let weg = 0;
  for (let i = 0; i < 60 && weg < 2.2; i++) {
    await stap(2);
    const d = await plek();
    weg = Math.hypot(a[0] - d[0], a[1] - d[1]);
  }
  await p.keyboard.up('w');
  assert.ok(weg > 2, `${naam} komt niet van zijn plek`);
  await foto(naam + '_weg');
  if (naam === 'a27') {
    // tik het echte verkeer aan met 10 m/s verschil: je houdt vaart in plaats van stil te vallen
    const tik = await p.evaluate(() => {
      const { v } = __md.R,
        lijn = __md.M.dek.lijnen(),
        a = __md.M.leven
          .flatMap((q) => q.A || [])
          .find((q) => q.v > 20 && !q.vracht && q.x !== undefined && q.b !== undefined),
        [dx, dz] = [Math.cos(a.r), -Math.sin(a.r)];
      v.neerzetten(a.x - dx * 4.05, a.z - dz * 4.05, a.r - Math.PI / 2, a.y);
      v.v = a.v + 10;
      v.rijden(0.05);
      return { van: a.v + 10, ander: a.v, na: v.v, geraakt: v.geraakt === a || v.schok > 0, lijn: lijn.length };
    });
    console.log('aangetikt op de A27', JSON.stringify(tik));
    assert.ok(tik.geraakt && tik.na > tik.ander - 2 && tik.na < tik.van, 'Een tik op de A27 klopt niet');
  }
  await p.click('#ck_stop');
  assert.equal(await p.evaluate(() => __md.RC.aan), false);
  await p.evaluate(() => __md.RZ.kiezen());
}

// ---- door de lucht ----
const fout = [];
const LIJST = { heli: 'Helikopter', chinook: 'Chinook', f35: 'F-35' },
  teller = {};
for (const { soort, naam } of LUCHTBANEN) {
  const n = (teller[soort] = (teller[soort] ?? -1) + 1);
  if (DEEL && DEEL !== soort) continue;
  await kies(LIJST[soort], n);
  await p.evaluate(() => door((r) => r.fase === 'race'));
  await stap(4);
  await foto(`${soort}${n}`);
  if (!n) {
    await p.evaluate(() => door((r) => r.R.i >= 3));
    await stap(4);
    await foto(`${soort}${n}_ring`);
  }
  const spoor = await p.evaluate(() => {
    const L = [];
    let k = 0;
    door((r) => {
      if (r.R.i !== k) {
        const v = __md.R.v,
          q = r.R.ringen[k];
        L.push(
          [k, q.af, v.pos.x - q.x, v.midden.y - q.y, v.pos.z - q.z, v.snelheid, r.tijd]
            .map((a) => (a.toFixed ? +a.toFixed(0) : a))
            .join(' '),
        );
        k = r.R.i;
      }
      return false;
    }, 150);
    return L;
  });
  if (process.env.SPOOR) console.log(spoor.join('\n'));
  await stap(1);
  const u = await p.evaluate(() => ({
    aan: __md.RC.aan,
    i: __md.RC.R.i,
    s: __md.RC.jij.s,
    tekst: [...document.querySelectorAll('#cu_kop,#cu_tijd,#cu_uitleg')].map((q) => q.textContent).join(' '),
    straf: __md.RC.straf,
    tijd: __md.RC.tijd,
  }));
  console.log(naam, JSON.stringify(u));
  assert.equal(u.aan, false, `${naam} is niet uit te vliegen`);
  if (u.straf > 3) fout.push(`${naam}: ${u.straf / 3} ringen gemist`);
}
await foto(`uitslag_${DEEL || 'alles'}`);
assert.deepEqual(fout, []);
await b.close();
s.stop();
console.log(fouten ? `MISLUKT: ${fouten} fout(en)` : 'goed');
process.exitCode = fouten ? 1 : 0;
