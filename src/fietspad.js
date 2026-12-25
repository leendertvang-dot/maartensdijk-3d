// Fietsers bij de rotonde: van de rode strook op de Dorpsweg naar het fietspad langs de weg naar het zuiden, en terug.
// Wie uit het dorp komt, steekt over bij het middeneiland en laat het verkeer voorgaan.
import { Lijn, uitElkaar } from './weg.js';

const NAAR_ZUID = 500, // zover fietsen ze door voor ze uit beeld gaan
  RECHTS = 0.6, // op het fietspad rijden er twee naast elkaar langs
  BEGIN = -1303, // hier gaat een fietser over van de lijn van de Dorpsweg op het fietspad
  STROOK = 2.35,
  // over de weg bij het middeneiland, [oost, min noord]
  OVER = [
    [-1326, -37.3],
    [-1331.5, -38.1],
    [-1335.2, -36.4],
    [-1337.6, -31.2],
    [-1339.4, -25.6],
    [-1342.2, -21.8],
  ],
  // de strook aan de zuidkant, waar je vanaf het fietspad zo op rijdt
  LANGS = [
    [-1340.4, -22.6],
    [-1336.5, -24.4],
    [-1328, -25.9],
    [-1316, -26.9],
  ],
  WACHT = 3.2, // zover voor de rijbaan staan ze stil
  EILAND = [-1337.4, -31.2];

/** de lijn van het fietspad, vanaf het dorp naar het zuiden */
function pad(wegen, namen) {
  const P = [[OVER[OVER.length - 1][0], OVER[OVER.length - 1][1]]],
    los = wegen.filter((w) => w.s === 1 && ['Fietspad', 'Koningin Wilhelminaweg'].includes(namen[w.naam]));
  for (;;) {
    const [x, z] = P[P.length - 1];
    let beste = null;
    for (const w of los)
      for (const Q of [w.P, [...w.P].reverse()]) {
        const d = Math.min(...Q.slice(0, 2).map((p) => Math.hypot(p[0] - x, p[1] - z)));
        // alleen verder naar het zuiden
        if (d < 12 && Q[Q.length - 1][1] > z + 3 && (!beste || d < beste.d)) beste = { d, w, Q };
      }
    if (!beste) break;
    los.splice(los.indexOf(beste.w), 1);
    P.push(...beste.Q.filter((p) => p[1] > z + 2));
  }
  return new Lijn(P, 2, 2);
}

/** twee routes in de rijrichting: het dorp uit en het dorp in */
export function maakFietsroutes(wegen, namen, dorp) {
  const p = pad(wegen, namen),
    naad = dorp.bij(BEGIN, -30)[0],
    lang = Math.min(NAAR_ZUID, p.lang),
    baan = (kant) => {
      const P = [];
      for (let s = 6; s <= lang; s += 4) {
        const u = p.op(s, kant * RECHTS, {});
        P.push([u.x, u.z]);
      }
      return P;
    },
    strook = (kant) =>
      [0, 6, 12, 18, 24].map((s) => {
        const u = dorp.op(naad + s, kant * STROOK, {});
        return [u.x, u.z];
      }),
    route = (P, x) => {
      const lijn = new Lijn(P, 1.5, 3);
      return { lijn, fiets: true, top: lijn.Q.map(() => 13.2), haai: -1, zebra: [], uit: 0, in: 0, ...x };
    },
    // waar het fietspad begint komen heen en terug anders te dicht bij elkaar
    [heen, terug] = uitElkaar(
      [...strook(-1).reverse(), ...OVER, ...baan(1)],
      [...baan(-1).reverse(), ...LANGS, ...strook(1)],
      2 * RECHTS,
    ),
    weg = route(heen, { van: 'dorp', tot: 'zuid' });
  weg.over = weg.lijn.bij(...EILAND)[0] - 5 - WACHT;
  return { naad, weg, terug: route(terug, { van: 'zuid', tot: 'dorp' }) };
}

/** hoe dicht staat de carrosserie van b bij de lijn waarover je oversteekt? */
function vanOversteek(b) {
  const punt = (x, z) => {
      let e = 1e9;
      for (let i = 1; i < OVER.length; i++) {
        const [ax, az] = OVER[i - 1],
          ux = OVER[i][0] - ax,
          uz = OVER[i][1] - az,
          t = Math.max(0, Math.min(1, ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz)));
        e = Math.min(e, Math.hypot(x - ax - ux * t, z - az - uz * t));
      }
      return e;
    },
    half = b.maat[0] / 2,
    // zonder kijkrichting telt hij naar alle kanten even lang
    los = b.kijk === undefined;
  if (los) return punt(b.x, b.z) - half;
  return (
    Math.min(
      ...[-1, -0.5, 0, 0.5, 1].map((q) => punt(b.x - Math.sin(b.kijk) * half * q, b.z - Math.cos(b.kijk) * half * q)),
    ) -
    b.maat[1] / 2
  );
}

/** hoe staat het met de oversteek? 'komt': er is zo een auto, 'bezet': er staat er een stil op, anders 'vrij' */
export function oversteek(a, anderen) {
  let komt = false;
  for (const b of anderen) {
    if (b === a || b.fiets || b.lopend) continue;
    const x = EILAND[0] - b.x,
      z = EILAND[1] - b.z,
      d = Math.hypot(x, z) - b.maat[0] / 2,
      vx = b.vx || 0,
      vz = b.vz || 0,
      v = Math.hypot(vx, vz);
    if (v <= 0.3) {
      if (d < 12 && vanOversteek(b) < 0.7) return 'bezet';
    } else if (d < 6 || (d < 8 + v * 4.2 && x * vx + z * vz > 0.6 * d * v)) komt = true;
  }
  return komt ? 'komt' : 'vrij';
}
