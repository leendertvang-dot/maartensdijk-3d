// Rijdt een race zonder browser: het echte rijgedrag van de auto, met een automatische coureur.
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { Auto, SPORT, omtrek } from '../src/auto.js';
import { WAT as TREKKER } from '../src/boer.js';
import { overDeWeg } from '../src/kinderstand.js';
import { Race, RACEAUTO, RACETREKKER } from '../src/race.js';
import { BANEN } from '../src/racebaan.js';
import { inloop } from '../src/rit.js';
import { Rijdek } from '../src/rijdek.js';
import { Speler } from '../src/speler.js';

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

/** de A27, en wat verkeer dat daar rijdt */
export const dek = new Rijdek(
  json('a27.json').stroken,
  [-2284, -2286, 1732, 1730],
  (x, z) => x >= -1378 && x < 670 && -z >= -920 && -z < 360,
);
export function verkeer() {
  const l = dek.lijnen()[1],
    A = [];
  let zaad = 7;
  const r = () => ((zaad = (zaad * 16807) % 2147483647) % 10007) / 10007;
  [
    [2.6, 35],
    [6.2, 30],
    [9.8, 24.5],
  ].forEach(([q, v], k) => {
    for (let s = r() * 60; s < l.lang - 30; s += (k ? 52 : 70) + r() * r() * 420)
      A.push({ s, q, v, vracht: k === 2 && r() < 0.32 });
  });
  const u = {};
  return (dt) => {
    for (const a of A) {
      a.s = (a.s + a.v * dt) % l.lang;
      l.op(a.s, 0, u);
      const o = a.q - u.b;
      a.x = u.x - u.dz * o;
      a.z = u.z + u.dx * o;
      a.r = Math.atan2(-u.dz, u.dx);
    }
    return A;
  };
}
/** een fiets zonder pagina */
export function fiets() {
  const s = Object.create(Speler.prototype);
  Object.assign(s, {
    muur: vast,
    t: {},
    joy: [0, 0],
    aan: true,
    fiets: true,
    zuig: 1,
    h: 0,
    stap: 0,
    gelopen: 0,
    oog: 1.64,
  });
  Object.assign(s, { in: { gas: 0, rem: 0, stuur: 0 }, hop: 0, koers: 0, kijk: 0, vaart: 0 });
  Object.defineProperty(s, 'v', { get: () => s.vaart, set: (v) => (s.vaart = v) });
  s.vz = 0;
  s.neerzetten = (x, z, kijk) => Object.assign(s, { x, z, kijk, koers: kijk, vaart: 0 });
  s.stapje = (dt) => {
    s.joy = [s.in.stuur, s.in.rem ? 1 : s.in.gas ? -1 : 0];
    s.t.snel = 1;
    Speler.prototype.tik.call(s, dt);
  };
  return s;
}
/** een auto of trekker zonder model */
export function auto(race, soort = 'auto') {
  const wat = soort === 'auto' ? { ...SPORT, ...RACEAUTO } : { ...TREKKER, ...RACETREKKER };
  const a = Object.create(Auto.prototype);
  Object.assign(a, {
    M: {
      vast: (x, z, h) => dek.vast(x, z, h) ?? vast(x, z),
      hinder: (x, z) => race.raakt?.(x, z) || null,
      bodem: () => 1,
      schans: (x, z) => race.schans(x, z),
      ophoging: (x, z, h) => dek.hoogte(x, z, h) || 0,
    },
    wat,
    voet: wat.voet,
    omtrek: omtrek(wat.hoeken),
    h: 0,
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
    ruim = race.wie.maat[1] + 0.85,
    b = [...race.L, ...race.V].find(
      (r) =>
        r.s > jij.s - 3 - (r.half || 0) &&
        r.s < jij.s + 10 + a.v * (race.B.wat.a27 ? 1 : 0.5) &&
        r.v < a.v + 3 &&
        Math.abs(r.o - v.o) < ruim - 0.1,
    ),
    o = !b ? v.o : klem(b.o - v.links > v.rechts - b.o ? b.o - ruim : b.o + ruim, v.links, v.rechts),
    baan = B.wat.a27 ? race.strook(jij, v.o, v) : o,
    doel = B.op(jij.s + 7 + a.v * 0.42, baan),
    e = hoek(Math.atan2(-(doel.x - a.x), -(doel.z - a.z)) - a.kijk),
    wil = Math.min(q.v, B.op(jij.s + a.v * 0.5).v) * kunde;
  a.in.stuur = klem(-e * 3.2, -1, 1);
  a.in.gas = a.v < wil ? 1 : 0;
  a.in.rem = a.v > wil + 2 ? 1 : 0;
  a.in.turbo = turbo && B.op(jij.s + 60).v > a.v + 6 && Math.abs(e) < 0.06 ? 1 : 0;
}
/**
 * een gewone speler met toetsen: stuurt vol of niet, ziet alles een kwart tel te laat en houdt het gas bijna altijd in.
 * remt hij, dan pas als hij al veel te hard op de bocht af gaat
 */
export function mens(a, race, dt) {
  const { B, jij } = race,
    ver = jij.s + 5 + a.v * 0.45,
    v = B.op(ver),
    doel = B.op(ver, klem(0, v.links, v.rechts));
  a.zag ||= [];
  a.zag.push([hoek(Math.atan2(-(doel.x - a.x), -(doel.z - a.z)) - a.kijk), a.v > B.op(jij.s + a.v * 0.5).v * 1.4 + 2]);
  if (a.zag.length > 0.25 / dt) a.zag.shift();
  const [e, hard] = a.zag[0],
    toets = a.los || Math.abs(e) < 0.05 ? 0 : -Math.sign(e);
  a.in.stuur = inloop(a.in.stuur, toets, dt);
  a.in.rem = hard ? 1 : 0;
  a.in.gas = hard ? 0 : 1;
}
/** een kind in de kinderstand: drukt altijd op gas, of steeds twee tellen wel en een tel niet */
const drukt = (kind, t) => kind === 'altijd' || t % 3 < 2;
/** een hele race; geeft de uitslag en wat er onderweg gebeurde */
export function rijd(n, { kunde, turbo, tegen, gewoon, kind, hulp = true, dt = 1 / 30 } = {}) {
  const soort = BANEN[n].soort || 'auto',
    rijdt = BANEN[n].a27 && verkeer(),
    los = gewoon === 'los',
    log = { stoot: 0, duw: 0, terug: 0, sprong: 0, uitslag: null, door: 0, inIets: 0, inVerkeer: 0, beelden: 0 },
    race = new Race(
      {
        klaar: (u) => (log.uitslag = u),
        duw(v, opzij, klap) {
          if (a.wat?.soepel) {
            a.duwV += v;
            a.opzij += opzij;
          } else {
            a.v += v;
            a.vz += opzij;
          }
          if (klap) log.duw++;
        },
        terug(p) {
          log.terug++;
          a.neerzetten(p.x, p.z, p.kijk, p.y);
        },
      },
      vast,
      null,
      { dek: () => dek, verkeer: () => rijdt?.(0) || [] },
    ),
    a = soort === 'fiets' ? fiets() : auto(race, soort),
    p = ((race.mild = !!kind), race.begin(n, wegen, tegen ?? (soort === 'trekker' ? 4 : 5)));
  a.neerzetten(p.x, p.z, p.kijk, p.y);
  a.turbo = 0.5;
  a.los = los;
  a.hulp = hulp && gewoon ? (v) => race.hulp(v) : null;
  a.leid = () => race.leid();
  a.opStoot = () => log.stoot++;
  a.opNeer = (t) => (log.sprong = Math.max(log.sprong, t));
  for (let t = 0; t < 400 && race.aan; t += dt) {
    if (kind) Object.assign(a.in, overDeWeg(a, race, drukt(kind, t)));
    else if (race.fase === 'race') gewoon ? mens(a, race, dt) : stuur(a, race, kunde, turbo);
    if (race.jij.naast || Math.abs(race.jij.o) > 5) log.naast = (log.naast || 0) + dt;
    if (rijdt) {
      const L = rijdt(dt),
        hier = L.filter((q) => Math.abs(q.x - a.x) + Math.abs(q.z - a.z) < 24);
      race.raakt = (x, z) => {
        const q = race.B.op(race.jij.s);
        return hier.find((c) => {
          const l = (x - c.x) * q.dx + (z - c.z) * q.dz;
          return (
            Math.abs((x - c.x) * -q.dz + (z - c.z) * q.dx) < (c.vracht ? 1.27 : 0.9) &&
            l < 2.4 &&
            l > (c.vracht ? -13.4 : -2.2)
          );
        });
      };
    }
    if (soort === 'fiets') {
      if (race.fase === 'race') a.stapje(dt);
      a.zuig = race.jij.zuig ? 1.14 : 1;
    } else {
      a.stap(dt);
    }
    race.tik(dt, { x: a.x, z: a.z, kijk: a.kijk, v: a.v, gas: a.in.gas, hoog: a.hop });
    log.top = Math.max(log.top || 0, a.v);
    for (const q of race.L) {
      log.beelden++;
      if (!rijdt && vast(q.x, q.z)) log.inIets++;
      if (race.V.some((c) => Math.abs(c.s - q.s) < c.half && Math.abs(c.o - q.o) < 1.6)) log.inVerkeer++;
      for (const s of race.L) if (s.i > q.i && Math.hypot(s.x - q.x, s.z - q.z) < race.wie.maat[1]) log.door++;
    }
  }
  log.tegen = log.uitslag?.tegen || race.L.map((q) => q.klaar);
  return log;
}
