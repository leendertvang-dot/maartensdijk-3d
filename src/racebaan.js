// De parcoursen van de race op de weg: over welke straten, hoe breed het daar is, en wat de snelste lijn is. Weet niets van beeld.
import { Lijn } from './weg.js';
import { RIT } from './rijdek.js';

const klem = (v, a, b) => Math.max(a, Math.min(b, v)),
  STAP = 2, // meters tussen twee punten van de baan
  VERDER = 3.4; // verder naast het midden hoort het niet meer bij de baan
/**
 * De tegenstanders per voertuig: half = halve breedte met wat speling, greep = hoe hard ze door een bocht durven en rem =
 * hoe hard ze remmen (m/s2), top en trek = hoe hard ze gaan en optrekken, maat = lengte en breedte, rij = meters tussen
 * de rijen bij de start, zij = hoe ver uit het midden ze daar staan, vast = na zoveel seconden stilstaan word je teruggezet
 */
export const RIJDERS = {
  auto: { half: 1.08, greep: 14, rem: 9, top: 60, trek: 8.5, maat: [4.3, 1.85], rij: 8.5, zij: 1.7, vast: 1.2 },
  trekker: { half: 1.25, greep: 5.5, rem: 5, top: 19.5, trek: 3, maat: [4.4, 2.2], rij: 8.5, zij: 1.6 },
  fiets: { half: 0.5, greep: 5, rem: 4, top: 8.8, trek: 2.4, maat: [1.9, 0.7], rij: 3.4, zij: 0.9 },
};

/**
 * via = kruispunten waar je langs komt (x oost, y noord); van het ene naar het volgende neem je de kortste weg.
 * soort = het voertuig; zonder soort is het de auto. Wie in de lucht racet, staat in luchtrace.js.
 * a27 = niet door het dorp maar over de snelweg, tussen het verkeer door
 * rond = een rondje, anders van begin tot eind. schans = waar er een schans staat: deel van de baan en kant (1 is rechts)
 */
export const BANEN = [
  {
    naam: 'Rondje dorpshart',
    rond: true,
    ronden: 3,
    start: 0.12,
    snel: 1.1,
    via: [
      [-663, 18],
      [-366, 17],
      [-496, -348],
      [-733, -330],
    ],
    schans: [[0.24, 1]],
  },
  {
    naam: 'Sprint over de Dorpsweg',
    rond: false,
    ronden: 1,
    snel: 0.9,
    via: [
      [-1086, 17],
      [510, 118],
    ],
    schans: [
      [0.09, 1],
      [0.42, -1],
    ],
  },
  {
    naam: 'Het zuiden rond',
    rond: true,
    ronden: 2,
    start: 0.03,
    snel: 1.09,
    via: [
      [-733, -330],
      [-416, -377],
      [-490, -580],
      [-540, -748],
      [-821, -658],
      [-760, -483],
    ],
    schans: [[0.3, 1]],
  },
  {
    naam: 'De grote ronde',
    rond: true,
    ronden: 2,
    start: 0.1,
    snel: 1.07,
    via: [
      [-1086, 17],
      [-118, -2],
      [-235, -440],
      [-416, -377],
      [-733, -330],
      [-833, -620],
    ],
    schans: [
      [0.12, 1],
      [0.3, -1],
    ],
  },
  {
    naam: 'Over de A27',
    a27: true,
    rond: false,
    ronden: 1,
    snel: 0.86,
    schans: [],
  },
  {
    soort: 'trekker',
    naam: 'Trekkers op de Dorpsweg',
    rond: false,
    ronden: 1,
    snel: 0.9,
    via: [
      [-663, 18],
      [200, 60],
    ],
    schans: [],
  },
  {
    soort: 'trekker',
    naam: 'Rondje kerk',
    rond: true,
    ronden: 1,
    start: 0.12,
    snel: 0.93,
    via: [
      [-663, 18],
      [-366, 17],
      [-496, -348],
      [-733, -330],
    ],
    schans: [],
  },
  {
    soort: 'fiets',
    naam: 'Sprint naar de Dorpsweg',
    rond: false,
    ronden: 1,
    snel: 0.92,
    via: [
      [-733, -330],
      [-663, 18],
      [-366, 17],
    ],
    schans: [],
  },
  {
    soort: 'fiets',
    naam: 'Wielerronde van het zuiden',
    rond: true,
    ronden: 1,
    start: 0.03,
    snel: 0.95,
    via: [
      [-733, -330],
      [-416, -377],
      [-490, -580],
      [-540, -748],
      [-821, -658],
      [-760, -483],
    ],
    schans: [],
  },
];

/** de straten van een baan als een lijst punten, [x, z] */
export function straten(wegen, { via, rond }) {
  const W = wegen.filter((w) => w.s === 0 || w.s === 3),
    K = new Map(),
    P = new Map(),
    lengte = (w) => w.P.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - w.P[i - 1][0], p[1] - w.P[i - 1][1]) : 0), 0);
  for (const w of W)
    for (const [k, p, om] of [
      [w.a, w.P[0], false],
      [w.e, w.P.at(-1), true],
    ]) {
      K.has(k) || K.set(k, []);
      K.get(k).push([w, om, lengte(w)]);
      P.set(k, p);
    }
  const knoop = ([x, y]) =>
      [...P].reduce(
        (b, [k, p]) => {
          const d = Math.hypot(p[0] - x, p[1] + y);
          return d < b[1] ? [k, d] : b;
        },
        [null, 1e9],
      )[0],
    kortst = (van, tot) => {
      const D = new Map([[van, [0]]]),
        open = [van];
      while (open.length) {
        open.sort((p, q) => D.get(p)[0] - D.get(q)[0]);
        const k = open.shift();
        if (k === tot) break;
        for (const [w, om, l] of K.get(k)) {
          const n = om ? w.a : w.e,
            d = D.get(k)[0] + l;
          if (D.has(n) && D.get(n)[0] <= d) continue;
          D.set(n, [d, k, w, om]);
          open.push(n);
        }
      }
      const R = [];
      for (let k = tot; k !== van && D.has(k); k = D.get(k)[1]) {
        const [, , w, om] = D.get(k);
        R.unshift(om ? [...w.P].reverse() : w.P);
      }
      return R.flat();
    },
    N = via.map(knoop);
  if (rond) N.push(N[0]);
  const uit = N.slice(1).flatMap((n, i) => kortst(N[i], n));
  // dubbele punten bij de knopen eruit
  return uit.filter((p, i) => !i || Math.hypot(p[0] - uit[i - 1][0], p[1] - uit[i - 1][1]) > 0.5);
}

/**
 * De oprit bij Maartensdijk op, de A27 naar het noorden en er bij Hilversum weer af. dek = rijdek.js. Een punt is
 * [x, z, hoogte, vrij naar links, vrij naar rechts].
 */
export function snelweg(dek) {
  const rit = (n, op) => dek.S.find((q) => q.s === RIT && q.n === n && q.baan === 1 && q.op === op),
    op = rit('32', 1),
    af = rit('33', 0),
    baan = dek.banen[1],
    waar = (q, eind) => {
      const [x, z] = dek.plek(q, eind ? q.lang - 1 : 1, 0);
      return dek.bij(x, z).find((p) => p.q === baan).s;
    },
    P = [],
    // o = zoveel meter rechts van het midden van de strook loopt het parcours, marge = zover van de vangrail
    stuk = (q, van, tot, o, marge) => {
      for (let s = van; s < tot; s += 4) {
        const [x, z, , y] = dek.plek(q, s, o),
          { b } = dek.bij(x, z).find((p) => p.q === q);
        P.push([x, z, y, marge - b - o, b - marge - o]);
      }
    };
  stuk(op, 6, op.lang - 34, 0, 1.3);
  stuk(baan, waar(op, true) + 24, waar(af, false) - 4, 2.5, 1.6);
  stuk(af, 60, af.lang - 4, 0, 1.3);
  return P;
}

/**
 * Een baan om op te racen. Q = punten om de twee meter: plek, normaal naar rechts, vrije ruimte (links, rechts) en de
 * snelste lijn (o). vast(x, z) zegt of er iets staat.
 */
export class Baan {
  constructor(wegen, wat, vast = () => false, dek = null) {
    this.wat = wat;
    this.rond = wat.rond;
    this.wie = RIJDERS[wat.soort || 'auto'];
    let P = wat.a27 ? snelweg(dek) : straten(wegen, wat);
    if (wat.rond) {
      // de naad op een recht stuk leggen, daar is de start
      const l = new Lijn([...P, P[0]], STAP, 0),
        n = l.Q.length - 1,
        k = Math.round(wat.start * n);
      P = [...l.Q.slice(k, n), ...l.Q.slice(0, k + 1)];
    }
    const l = new Lijn(P, STAP, 30);
    this.lang = l.lang;
    this.d = l.d;
    const n = (this.n = l.Q.length - 1);
    this.Q = l.Q.slice(0, wat.rond ? n : n + 1).map(([x, z, y = 0, links = 0, rechts = 0]) => ({
      x,
      z,
      y,
      links,
      rechts,
      o: 0,
    }));
    this.normalen();
    // op de snelweg staat er niets in de weg en is al bekend hoe breed het is
    if (!wat.a27) this.ruimte(vast);
    this.krapper(wat.a27 ? 14 : 8);
    this.lijn();
  }
  /** punt i, rondgaand als het een rondje is */
  p(i) {
    const { Q } = this,
      n = Q.length;
    return this.rond ? Q[((i % n) + n) % n] : Q[klem(i, 0, n - 1)];
  }
  normalen() {
    this.Q.forEach((q, i) => {
      const a = this.p(i - 1),
        b = this.p(i + 1),
        l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      q.dx = (b.x - a.x) / l;
      q.dz = (b.z - a.z) / l;
    });
    // hoe krom het midden van de weg is, een bocht naar rechts is plus
    this.Q.forEach((q, i) => {
      const a = this.p(i - 2),
        b = this.p(i + 2);
      q.krom = (a.dx * b.dz - a.dz * b.dx) / (4 * this.d);
    });
  }
  ruimte(vast) {
    for (const q of this.Q) {
      // in een bocht steken de hoeken verder uit
      const half = this.wie.half + Math.min(0.5, Math.abs(q.krom) * 6);
      const vrij = (o) => {
        // ook tussen de punten in kijken, anders blijft een lantaarnpaal onopgemerkt
        for (let l = -STAP / 2; l < STAP / 2; l += 0.24)
          for (let e = -half; e <= half; e += 0.24)
            if (vast(q.x - q.dz * (o + e) + q.dx * l, q.z + q.dx * (o + e) + q.dz * l)) return false;
        return true;
      };
      // het dichtstbijzijnde vrije stuk rond het midden
      let m = null;
      for (let o = 0; o < 4 && m === null; o += 0.2) m = vrij(o) ? o : vrij(-o) ? -o : null;
      q.dicht = m === null;
      m ??= 0;
      q.links = q.rechts = m;
      while (!q.dicht && q.rechts < VERDER && vrij(q.rechts + 0.2)) q.rechts += 0.2;
      while (!q.dicht && q.links > -VERDER && vrij(q.links - 0.2)) q.links -= 0.2;
    }
  }
  krapper(ver) {
    // om een losse boom of geparkeerde auto rijd je met een ruime boog heen, niet met een ruk
    const krap = this.Q.map((_, i) => {
        let l = -9,
          r = 9;
        for (let j = -ver; j <= ver; j++) {
          l = Math.max(l, this.p(i + j).links);
          r = Math.min(r, this.p(i + j).rechts);
        }
        return [l, r];
      }),
      n = krap.length,
      bij = (i) => krap[this.rond ? (i + n) % n : klem(i, 0, n - 1)];
    this.Q.forEach((q, i) => {
      let l = 0,
        r = 0;
      for (let j = -ver; j <= ver; j++) {
        l += bij(i + j)[0] / (2 * ver + 1);
        r += bij(i + j)[1] / (2 * ver + 1);
      }
      // past het zo niet, dan telt wat er op deze plek echt vrij is
      if (l > r) l = r = (l + r) / 2;
      q.links = klem(l, q.links, q.rechts);
      q.rechts = klem(r, q.links, q.rechts);
    });
  }
  /** de snelste lijn: een veerkrachtige lat die binnen de vrije ruimte zo min mogelijk buigt, en hoe hard het daar kan */
  lijn() {
    const { Q } = this,
      n = Q.length;
    for (const q of Q) q.o = klem(0, q.links, q.rechts);
    // eerst grof, dan fijn: zo is de lat snel recht over een lang stuk
    for (const [ver, keren] of [
      [16, 60],
      [8, 120],
      [4, 200],
      [2, 120],
    ])
      for (let keer = 0; keer < keren; keer++)
        for (let i = 0; i < n; i++) {
          const q = Q[i];
          let mx = 0,
            mz = 0;
          for (const [d, w] of [
            [ver, 4 / 6],
            [-ver, 4 / 6],
            [2 * ver, -1 / 6],
            [-2 * ver, -1 / 6],
          ]) {
            const a = this.p(i + d);
            mx += (a.x - a.dz * a.o) * w;
            mz += (a.z + a.dx * a.o) * w;
          }
          const wil = -(mx - q.x) * q.dz + (mz - q.z) * q.dx;
          q.o = klem(q.o + (wil - q.o) * 0.5, q.links, q.rechts);
        }
    const plek = (i) => {
      const q = this.p(i);
      return [q.x - q.dz * q.o, q.z + q.dx * q.o];
    };
    Q.forEach((q, i) => {
      const [ax, az] = plek(i - 3),
        [bx, bz] = plek(i),
        [cx, cz] = plek(i + 3),
        a = Math.hypot(bx - ax, bz - az),
        b = Math.hypot(cx - bx, cz - bz),
        c = Math.hypot(cx - ax, cz - az),
        kruis = (bx - ax) * (cz - az) - (bz - az) * (cx - ax);
      q.k = (2 * kruis) / (a * b * c || 1);
      q.v = Math.min(this.wie.top, Math.sqrt(this.wie.greep / Math.max(Math.abs(q.k), 1e-5)));
    });
    // op tijd remmen
    for (let i = (this.rond ? 2 : 1) * n - 1; i >= 0; i--) {
      const q = this.p(i),
        r = this.p(i + 1);
      if (r !== q) q.v = Math.min(q.v, Math.sqrt(r.v * r.v + 2 * this.wie.rem * this.d));
    }
  }
  /** plek op s meter vanaf de start, o meter rechts van het midden; ook de vrije ruimte, de snelste lijn en de snelheid */
  op(s, o = 0, uit = {}) {
    const f = s / this.d,
      i = Math.floor(f),
      t = this.rond ? f - i : klem(f - i, 0, 1),
      a = this.p(i),
      b = this.p(i + 1),
      m = (k) => a[k] + (b[k] - a[k]) * t,
      l = Math.hypot(m('dx'), m('dz')) || 1;
    uit.dx = m('dx') / l;
    uit.dz = m('dz') / l;
    uit.x = m('x') - uit.dz * o;
    uit.z = m('z') + uit.dx * o;
    uit.y = m('y');
    for (const k of ['links', 'rechts', 'o', 'v', 'krom']) uit[k] = m(k);
    return uit;
  }
  /** waar is dit punt, zoekend rond de vorige plek s: [nieuwe s, meters naar rechts] */
  bij(x, z, s, terug = 30, vooruit = 60) {
    let beste = [s, 0, 1e9];
    for (let i = Math.floor((s - terug) / this.d); i <= Math.ceil((s + vooruit) / this.d); i++) {
      if (!this.rond && (i < 0 || i > this.n)) continue;
      const q = this.p(i),
        e = Math.hypot(x - q.x, z - q.z);
      if (e < beste[2]) {
        const lang = (x - q.x) * q.dx + (z - q.z) * q.dz;
        beste = [i * this.d + klem(lang, -this.d, this.d), (z - q.z) * q.dx - (x - q.x) * q.dz, e];
      }
    }
    return beste;
  }
}
