// Blijft het spel vlot? Telt per plek het rekenwerk en de opdrachten aan de videokaart, en vliegt een stuk om te zien of het beeld niet
// stilstaat terwijl er land bij komt. Zegt niets over de videokaart zelf: daarvoor is Meer, Meet de snelheid.
//   node test/fps.mjs
import assert from 'node:assert/strict';
import { browser, luister, server } from './gereedschap.mjs';

// ruim boven wat er op 1-1-2027 gemeten is, op stand Normaal: 163 opdrachten, 550 instellingen, 3 ms
const GRENS = { tekenen: 260, instellen: 900, rekenen: 14 },
  STIL = 600; // langer mag een beeld nooit duren, ook niet op een drukke testcomputer; zonder src/rustig.js was het 870
const PLEKKEN = [
  ['laan', -20.5, 6, -1.6],
  ['Maertensplein', -572, 302, -0.24],
  ['weiland', -624, -175, -3.5],
];
// Een vaste meetreeks vergelijkt alleen de drie cameraplekken. De gewone test houdt ook de vlucht.
const aantal = Number(process.env.MD_FPS_MEETREEKS ?? 0);
assert.ok(Number.isInteger(aantal) && aantal >= 0 && aantal <= 1000, 'ongeldige MD_FPS_MEETREEKS');
const stand = process.env.MD_FPS_STAND || 'midden';
assert.ok(['laag', 'midden', 'hoog', 'ultra'].includes(stand), 'ongeldige MD_FPS_STAND');
const s = await server(),
  b = await browser(),
  p = await (await b.newContext({ viewport: { width: 240, height: 135 }, voorwerk: true, robots: 5 })).newPage(),
  fouten = [];
luister(p);
p.on('pageerror', (e) => fouten.push(e.message));
await p.addInitScript((stand) => {
  // de Sandbox hoort de gekozen beeldkwaliteit van het gewone spel te gebruiken
  localStorage.setItem('md_kw', JSON.stringify(stand));
  localStorage.setItem('md_geluid', 'false');
  // Pak ook het allereerste beeld op. Bij later omschakelen kan de echte browser nog de enige spelcallback bezitten.
  let zaad = 71;
  Math.random = () => ((zaad = (zaad * 16807) % 2147483647) - 1) / 2147483646;
  const P = WebGL2RenderingContext.prototype,
    C = (window.__tel = { tekenen: 0, instellen: 0 });
  let rij = [],
    tijd = 0;
  window.requestAnimationFrame = (f) => rij.push(f);
  for (const n of Object.getOwnPropertyNames(P)) {
    const k = /^draw(Arrays|Elements|Range)/.test(n) ? 'tekenen' : /^uniform(\d|Matrix)/.test(n) ? 'instellen' : null;
    if (!k) continue;
    const o = P[n];
    P[n] = function (...a) {
      C[k]++;
      return o.apply(this, a);
    };
  }
  window.__beeld = () => {
    if (!rij.length) throw Error('Geen spelbeeld in de wachtrij');
    const voor = C.tekenen;
    tijd += 16.7;
    const nu = rij,
      van = performance.now();
    rij = [];
    for (const f of nu) f(1e6 + tijd);
    if (C.tekenen === voor) throw Error('Spelbeeld zonder tekenopdrachten');
    return performance.now() - van;
  };
}, stand);
await p.goto(s.url + '?modus=sandbox');
const wacht = (f) => p.waitForFunction(f, null, { polling: 100, timeout: 240000 });
await wacht(() => window.__md && !document.querySelector('#loop').disabled);
console.log(
  'startknop',
  JSON.stringify(
    await p.evaluate(() => ({
      ms: Math.round(performance.now()),
      breedte: __md.M.b,
      hoogte: __md.M.h,
      stand: __md.M.stand,
    })),
  ),
);
await p.evaluate(() => document.querySelector('#loop').click());
assert.equal(await p.evaluate(() => __md.M.stand), stand, 'de Sandbox vergeet je beeldkwaliteit');
await wacht(() => !!__md.RO);
console.log(
  'wereld',
  JSON.stringify(await p.evaluate(() => ({ ms: Math.round(performance.now()), plekken: __md.RO.W.plekken.length }))),
);
for (const [naam, x, z, k] of PLEKKEN) {
  const u = await p.evaluate(
    async ([x, z, k, aantal]) => {
      const { M, S } = __md;
      if (!M.compleet || M.laadStuk) throw Error('Wereld is onvolledig');
      S.zet(x, z, k);
      // Warm alle zichtbare materialen op. Anders meten we vooral hoeveel er nog ontbreekt.
      const gl = M.R.getContext(),
        pixel = new Uint8Array(4),
        klaar = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
      M.voorwerk.aan = false;
      __beeld();
      M.voorwerk.aan = true;
      for (let i = 0; i < (aantal ? 4 : 20); i++) {
        __beeld();
        await new Promise((r) => setTimeout(r, 10));
      }
      if (__md.RO.R.length !== 5) throw Error('Geen vijf robots actief');
      if (aantal) klaar();
      const N = aantal || 120,
        t = [],
        totaal = [];
      for (const k in __tel) __tel[k] = 0;
      for (let i = 0; i < N; i++) {
        S.kijk += 0.01;
        const begin = performance.now();
        t.push(__beeld());
        if (aantal) klaar();
        else gl.finish();
        totaal.push(performance.now() - begin);
      }
      if (gl.isContextLost() || gl.getError() !== gl.NO_ERROR) throw Error('Ongeldige WebGL-meting');
      t.sort((a, b) => a - b);
      totaal.sort((a, b) => a - b);
      const pct = (p) => +t[Math.ceil(p * N) - 1].toFixed(1);
      return {
        robots: __md.RO.R.length,
        driehoeken: M.R.info.render.triangles,
        ...(aantal && {
          msPerBeeld: totaal.reduce((a, b) => a + b) / N,
          boven50Totaal: totaal.filter((v) => v > 50).length,
        }),
        rekenen: +t[N >> 1].toFixed(1),
        p95: pct(0.95),
        p99: pct(0.99),
        inclusiefGpuWachtP95: +totaal[Math.ceil(0.95 * N) - 1].toFixed(1),
        inclusiefGpuWachtP99: +totaal[Math.ceil(0.99 * N) - 1].toFixed(1),
        langste: pct(1),
        boven50: t.filter((v) => v > 50).length,
        monsters: N,
        tekenen: Math.round(__tel.tekenen / N),
        instellen: Math.round(__tel.instellen / N),
        wacht: M.voorwerk.rij.size,
      };
    },
    [x, z, k, aantal],
  );
  console.log(naam.padEnd(15), JSON.stringify(u));
  if (stand === 'midden')
    for (const q in GRENS) assert.ok(u[q] <= GRENS[q], `${naam}: ${q} is ${u[q]}, hooguit ${GRENS[q]}`);
  assert.ok(u.tekenen > 40, `${naam}: er wordt bijna niets getekend`);
}
if (!aantal) {
  // vliegen over land dat nog geladen moet worden
  const vlucht = await p.evaluate(async () => {
    const { M } = __md,
      teken = M.teken.bind(M),
      t = [];
    let i = 0;
    M.teken = (a, b, c, d, e, dt, o) => teken(-400 - i * 1.4, 200, 300 - i * 1.4, 0.785, -0.15, 1 / 60, o);
    for (; i < 900; i++) {
      t.push(__beeld());
      await new Promise((r) => setTimeout(r, 4));
    }
    t.sort((a, b) => a - b);
    return {
      midden: +t[450].toFixed(1),
      p95: +t[Math.ceil(t.length * 0.95) - 1].toFixed(1),
      p99: +t[Math.ceil(t.length * 0.99) - 1].toFixed(1),
      monsters: t.length,
      langste: Math.round(t[899]),
      boven50: t.filter((v) => v > 50).length,
      land: !!M.kernland?.klaar,
      // wat in beeld is en te lang op zijn tekenprogramma wacht, blijft onzichtbaar
      wacht: [...M.voorwerk.rij.values()].filter((q) => q.gezien > M.voorwerk.beeld - 2 && q.n > 120).length,
      rij: [...M.voorwerk.rij.values()].map((q) => [M.voorwerk.beeld - q.gezien, q.n, q.bezig, q.o.name]),
    };
  });
  console.log('vliegen        ', JSON.stringify(vlucht));
  assert.ok(vlucht.land, 'tijdens de vlucht kwam er geen land bij, dus dit zegt niets');
  assert.ok(vlucht.langste < STIL, `het beeld stond ${vlucht.langste} ms stil`);
  assert.equal(vlucht.wacht, 0, 'er wacht nog iets op zijn tekenprogramma');
}
assert.deepEqual(fouten, []);
await b.close();
s.stop();
console.log('goed');
