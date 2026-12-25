// Rijdt een race zonder browser: het echte rijgedrag van de auto, met een automatische coureur achter het stuur.
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { Auto, SPORT, omtrek } from '../src/auto.js';
import { Race, RACEAUTO } from '../src/race.js';

const DATA = path.resolve(import.meta.dirname, '..', 'public', 'data'),
  json = (n) => JSON.parse(fs.readFileSync(path.join(DATA, n))),
  klem = (v, a, b) => Math.max(a, Math.min(b, v)),
  hoek = (a) => ((((a + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI,
  [x0, y0, w, h, r] = json('dorp.json').h,
  bots = zlib.gunzipSync(fs.readFileSync(path.join(DATA, 'bots.bin')));
/** staat er iets vast op deze plek, zoals Motor.vast */
export const vast = (x, z) => {
  const i = Math.floor((x - x0) / r),
    j = Math.floor((-z - y0) / r);
  return i < 0 || j < 0 || i >= w || j >= h || !!((bots[j * Math.ceil(w / 8) + (i >> 3)] >> (i & 7)) & 1);
};
export const wegen = json('wegen.json').wegen.map(([naam, s, b, a, e, d]) => {
  const P = [[d[0] / 10, -d[1] / 10]];
  for (let i = 2; i < d.length; i += 2) P.push([P.at(-1)[0] + d[i] / 10, P.at(-1)[1] - d[i + 1] / 10]);
  return { naam, s, h: b / 10, a, e, P };
});

/** een auto zonder model */
export function auto(race) {
  const a = Object.create(Auto.prototype);
  Object.assign(a, {
    M: { vast, hinder: () => null, bodem: () => 1, schans: (x, z) => race.schans(x, z) },
    wat: { ...SPORT, ...RACEAUTO },
    voet: SPORT.voet,
    omtrek: omtrek(SPORT.hoeken),
    in: { gas: 0, rem: 0, stuur: 0, hand: 0, turbo: 0 },
    motor: true,
    versnelling: 1,
    turbo: 0.5,
  });
  for (const k of ['v', 'vz', 'draai', 'stuur', 'duik', 'hel', 'toeren', 'pedaal', 'terug', 'schakel', 'slip', 'schok'])
    a[k] = 0;
  a.tijd = a.hop = a.op = a.druk = 0;
  a.plaats = () => {};
  return a;
}
/** houdt de snelste lijn aan; kunde = welk deel van de snelheid daarvan hij durft */
export function stuur(a, race, kunde = 0.9, turbo = false) {
  const { B, jij } = race,
    q = B.op(jij.s),
    v = B.op(jij.s + 7 + a.v * 0.42),
    // iemand voor je: erlangs aan de ruime kant
    b = race.L.find(
      (r) => r.s > jij.s - 3 && r.s < jij.s + 10 + a.v * 0.5 && r.v < a.v + 3 && Math.abs(r.o - v.o) < 2.6,
    ),
    o = !b ? v.o : klem(b.o - v.links > v.rechts - b.o ? b.o - 2.7 : b.o + 2.7, v.links, v.rechts),
    doel = B.op(jij.s + 7 + a.v * 0.42, o),
    e = hoek(Math.atan2(-(doel.x - a.x), -(doel.z - a.z)) - a.kijk),
    wil = Math.min(q.v, B.op(jij.s + a.v * 0.5).v) * kunde;
  a.in.stuur = klem(-e * 3.2, -1, 1);
  a.in.gas = a.v < wil ? 1 : 0;
  a.in.rem = a.v > wil + 2 ? 1 : 0;
  a.in.turbo = turbo && B.op(jij.s + 60).v > a.v + 6 && Math.abs(e) < 0.06 ? 1 : 0;
}
/** een hele race; geeft de uitslag en wat er onderweg gebeurde */
export function rijd(n, { kunde, turbo, tegen = 5, dt = 1 / 30 } = {}) {
  const log = { stoot: 0, duw: 0, terug: 0, sprong: 0, uitslag: null, door: 0, inIets: 0, beelden: 0 },
    race = new Race(
      {
        klaar: (u) => (log.uitslag = u),
        duw(v, opzij, klap) {
          a.v += v;
          a.vz += opzij;
          if (klap) log.duw++;
        },
        terug(p) {
          log.terug++;
          a.neerzetten(p.x, p.z, p.kijk);
        },
      },
      vast,
    ),
    a = auto(race),
    p = race.begin(n, wegen, tegen);
  a.neerzetten(p.x, p.z, p.kijk);
  a.turbo = 0.5;
  a.opStoot = () => log.stoot++;
  a.opNeer = (t) => (log.sprong = Math.max(log.sprong, t));
  for (let t = 0; t < 400 && race.aan; t += dt) {
    if (race.fase === 'race') stuur(a, race, kunde, turbo);
    for (let i = 0; i < 1; i++) a.stap(dt);
    race.tik(dt, { x: a.x, z: a.z, kijk: a.kijk, v: a.v, gas: a.in.gas, hoog: a.hop });
    log.top = Math.max(log.top || 0, a.v);
    for (const q of race.L) {
      log.beelden++;
      if (vast(q.x, q.z)) log.inIets++;
      for (const s of race.L) if (s.i > q.i && Math.hypot(s.x - q.x, s.z - q.z) < 1.8) log.door++;
    }
  }
  log.tegen = log.uitslag?.tegen || race.L.map((q) => q.klaar);
  return log;
}
