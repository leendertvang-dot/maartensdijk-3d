// node test/vergelijk-onderdelen.mjs ../voor ../na
// Twee checkouts met dezelfde spelgegevens. De tijden zijn per bewerking, geen FPS.
import assert from 'node:assert/strict';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { dorp, json } from './dorp.mjs';
import { leesWegen } from '../src/weg.js';
import { laadModel } from '../src/voertuig.js';

const M = dorp(),
  wegen = leesWegen(json('wegen.json')),
  vast = (x, z) => M.vast(x, z);
const trekker = await laadModel(M.L, 'trekker');
const delen = Object.values(trekker.delen);
const plekken = [
  [-20.5, 6],
  [-572, 302],
  [-676, 609],
  [-449.7, 221],
  [-1040, -16],
];
async function maak(map) {
  const haal = (naam) => import(pathToFileURL(path.resolve(map, 'src', naam + '.js')));
  const { Robotwegen, GANG, pad } = await haal('robotweg');
  const { grof } = await haal('voertuig');
  const { Vooruit } = await haal('vooruit');
  const W = new Robotwegen(wegen, vast),
    punten = plekken.map(([x, z]) => W.bij(x, z));
  const route = () => W.route(punten[0], punten[2], GANG.auto);
  const r = route();
  r.reken(Infinity);
  const vooruit = new Vooruit();
  vooruit.tik({ x: 0, y: 0, z: 0 }, 0, 'auto');
  vooruit.tik({ x: 1, y: 0, z: 2 }, 16, 'auto');
  const afstand = (x, z) => Math.hypot(x - 150, z - 50);
  return {
    zoeken: () => punten.map((p, i) => W.zoek(p, punten[(i + 1) % punten.length])),
    voetpad: () => pad((x, z) => Math.abs(x) < 0.6 && Math.abs(z) < 5, { x: -7, z: 0 }, { x: 7, z: 0 }),
    vrijeRuimte: () => {
      for (let i = 0; i < r.n; i++) r.ruimte(i);
      return r.n;
    },
    routeAfwerken: () => {
      r.maak();
      return [r.O, r.V];
    },
    heleRoute: () => {
      const a = route();
      a.reken(Infinity);
      return [a.rand, a.O, a.V];
    },
    schaduwTrekker: () =>
      delen.map((g) => {
        delete g.userData.grof;
        return grof(g, 0.06, false).index.array;
      }),
    vooruit: () => vooruit.ver(afstand),
  };
}
const [voor, na] = await Promise.all(process.argv.slice(2, 4).map(maak));
assert.ok(voor && na, 'geef de paden naar beide versies');
let controle = 0;
function tijd(f, n) {
  const t = performance.now();
  for (let i = 0; i < n; i++) {
    const u = f();
    controle += typeof u === 'number' ? u : u.length;
  }
  return (performance.now() - t) / n;
}
const mediaan = (a) => a.toSorted((a, b) => a - b)[Math.floor(a.length / 2)];
for (const naam of Object.keys(voor)) {
  const f = voor[naam],
    g = na[naam];
  assert.deepEqual(g(), f(), naam);
  let n = 1;
  while (n < 2 ** 20 && (tijd(f, n) + tijd(g, n)) * n < 30) n *= 2;
  const a = [],
    b = [];
  for (let i = 0; i < 12; i++) {
    if (i % 2 === 0) {
      a.push(tijd(f, n));
      b.push(tijd(g, n));
    } else {
      b.push(tijd(g, n));
      a.push(tijd(f, n));
    }
  }
  const voorMs = mediaan(a),
    naMs = mediaan(b);
  console.log(
    JSON.stringify({
      naam,
      n,
      voorMs,
      naMs,
      winstPct: 100 * (1 - naMs / voorMs),
      sneller: a.filter((v, i) => v > b[i]).length,
      paren: a.length,
    }),
  );
}
assert.ok(Number.isFinite(controle));
