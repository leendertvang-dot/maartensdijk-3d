// Orgel spelen: de toetsen, de registers en de wijsjes. Rekent alleen; het geluid komt uit geluid.js.
// Alle wijsjes zijn van voor 1850 en dus vrij van rechten; de begeleiding is hier zelf gemaakt.

/** de laagste en hoogste toets: c' tot en met f'' */
export const LAAGST = 60,
  HOOGST = 77;
export const zwart = (n) => [1, 3, 6, 8, 10].includes(n % 12);
/** witte toetsen links van deze toets */
export const witVoor = (n) => {
  let w = 0;
  for (let i = LAAGST; i < n; i++) if (!zwart(i)) w++;
  return w;
};
/** toets op het toetsenbord naar toon: de onderste rij en de rij daarboven, daarna QWERTY met de cijfers */
export const TOETS = Object.fromEntries(
  [
    'KeyZ KeyS KeyX KeyD KeyC KeyV KeyG KeyB KeyH KeyN KeyJ KeyM',
    'KeyQ Digit2 KeyW Digit3 KeyE KeyR Digit5 KeyT Digit6 KeyY Digit7 KeyU',
  ].flatMap((rij, i) => rij.split(' ').map((k, j) => [k, LAAGST + i * 12 + j])),
);
for (const k in TOETS) if (TOETS[k] > HOOGST) delete TOETS[k];
/** wat er op de toets staat */
export const LETTER = Object.fromEntries(Object.entries(TOETS).map(([k, n]) => [n, k.replace(/Key|Digit/, '')]));

export const frequentie = (n) => 440 * 2 ** ((n - 69) / 12);

/** registers: voet = lengte van de pijp, tonen = sterkte van de boventonen, g = hoe hard */
export const REGISTERS = [
  { id: 'bourdon', naam: 'Bourdon 16', maal: [0.5], tonen: [1, 0.05, 0.16, 0.02, 0.05], g: 0.5 },
  { id: 'prestant', naam: 'Prestant 8', maal: [1], tonen: [1, 0.62, 0.42, 0.26, 0.17, 0.11, 0.07, 0.04], g: 0.4 },
  { id: 'fluit', naam: 'Fluit 4', maal: [2], tonen: [1, 0.12, 0.05], g: 0.24 },
  { id: 'mixtuur', naam: 'Mixtuur', maal: [3, 4, 6], tonen: [1, 0.4, 0.2, 0.1], g: 0.055 },
  {
    id: 'trompet',
    naam: 'Trompet 8',
    maal: [1],
    tonen: [0.7, 0.9, 1, 0.85, 0.7, 0.55, 0.42, 0.32, 0.24, 0.18, 0.13, 0.09],
    g: 0.17,
  },
];

const NOOT = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
/** 'g5' of 'fis4' of 'bes3' naar een nummer; r is rust */
export function toon(s) {
  const m = /^([a-g])(is|es|s)?(\d)$/.exec(s);
  if (!m) return null;
  return 12 * (+m[3] + 1) + NOOT[m[1]] + (m[2] === 'is' ? 1 : m[2] ? -1 : 0);
}
const lijn = (s) =>
    s
      .trim()
      .split(/\s+/)
      .map((q) => {
        const [n, d] = q.split(':');
        return [n === 'r' ? null : toon(n), +d];
      }),
  AKKOORD = { C: 'c3 g3 e4', G: 'g2 g3 b3', F: 'f2 a3 c4', D: 'd3 a3 fis3', a: 'a2 a3 c4', d: 'd3 a3 f3' },
  bas = (s) =>
    s
      .trim()
      .split(/\s+/)
      .map((q) => {
        const [n, d] = q.split(':');
        return [(AKKOORD[n] || '').split(' ').map(toon), +d];
      });

/** wijs = [toon, tellen], bas = [akkoord, tellen]; slag = tellen per minuut */
export const WIJSJES = [
  {
    id: 'jacob',
    naam: 'Vader Jacob',
    slag: 112,
    wijs: lijn(
      `f4:1 g4:1 a4:1 f4:1 f4:1 g4:1 a4:1 f4:1 a4:1 bes4:1 c5:2 a4:1 bes4:1 c5:2
       c5:.5 d5:.5 c5:.5 bes4:.5 a4:1 f4:1 c5:.5 d5:.5 c5:.5 bes4:.5 a4:1 f4:1 f4:1 c4:1 f4:2 f4:1 c4:1 f4:2`,
    ),
    bas: bas('F:4 F:4 F:4 F:4 F:4 F:4 F:1 C:1 F:2 F:1 C:1 F:2'),
  },
  {
    id: 'kortjakje',
    naam: 'Altijd is Kortjakje ziek',
    slag: 108,
    wijs: lijn(
      `c4:1 c4:1 g4:1 g4:1 a4:1 a4:1 g4:2 f4:1 f4:1 e4:1 e4:1 d4:1 d4:1 c4:2
       g4:1 g4:1 f4:1 f4:1 e4:1 e4:1 d4:2 g4:1 g4:1 f4:1 f4:1 e4:1 e4:1 d4:2
       c4:1 c4:1 g4:1 g4:1 a4:1 a4:1 g4:2 f4:1 f4:1 e4:1 e4:1 d4:1 d4:1 c4:2`,
    ),
    bas: bas('C:4 F:2 C:2 F:2 C:2 G:2 C:2 C:2 F:2 C:2 G:2 C:2 F:2 C:2 G:2 C:4 F:2 C:2 F:2 C:2 G:2 C:2'),
  },
  {
    id: 'vreugde',
    naam: 'Ode aan de vreugde',
    slag: 116,
    wijs: lijn(
      `e4:1 e4:1 f4:1 g4:1 g4:1 f4:1 e4:1 d4:1 c4:1 c4:1 d4:1 e4:1 e4:1.5 d4:.5 d4:2
       e4:1 e4:1 f4:1 g4:1 g4:1 f4:1 e4:1 d4:1 c4:1 c4:1 d4:1 e4:1 d4:1.5 c4:.5 c4:2
       d4:1 d4:1 e4:1 c4:1 d4:1 e4:.5 f4:.5 e4:1 c4:1 d4:1 e4:.5 f4:.5 e4:1 d4:1 c4:1 d4:1 g4:2
       e4:1 e4:1 f4:1 g4:1 g4:1 f4:1 e4:1 d4:1 c4:1 c4:1 d4:1 e4:1 d4:1.5 c4:.5 c4:2`,
    ),
    bas: bas('C:4 G:4 C:4 G:4 C:4 G:4 C:4 G:2 C:2 G:4 G:4 G:4 a:2 G:2 C:4 G:4 C:4 G:2 C:2'),
  },
  {
    id: 'nacht',
    naam: 'Stille nacht',
    slag: 92,
    wijs: lijn(
      `g4:1.5 a4:.5 g4:1 e4:3 g4:1.5 a4:.5 g4:1 e4:3 d5:2 d5:1 b4:3 c5:2 c5:1 g4:3
       a4:2 a4:1 c5:1.5 b4:.5 a4:1 g4:1.5 a4:.5 g4:1 e4:3 a4:2 a4:1 c5:1.5 b4:.5 a4:1 g4:1.5 a4:.5 g4:1 e4:3
       d5:2 d5:1 f5:1.5 d5:.5 b4:1 c5:3 e5:3 c5:1.5 g4:.5 e4:1 g4:1.5 f4:.5 d4:1 c4:3`,
    ),
    bas: bas('C:6 C:6 G:6 C:6 F:6 C:6 F:6 C:6 G:6 C:3 C:3 C:3 G:3 C:3'),
  },
];

/** begin van elke noot in tellen, met de akkoorden erbij: [{ op, duur, toon, akkoord, basduur }] */
export function partituur(w) {
  const uit = [];
  let t = 0;
  for (const [n, d] of w.wijs) {
    uit.push({ op: t, duur: d, toon: n, bas: null });
    t += d;
  }
  let b = 0;
  for (const [a, d] of w.bas) {
    const n = uit.find((q) => Math.abs(q.op - b) < 1e-6);
    if (n) Object.assign(n, { bas: a, basduur: d });
    b += d;
  }
  return Object.assign(uit, { lengte: t, baslengte: b });
}

/**
 * Speelt een wijsje voor, of wacht op jou.
 * op = { aan(toon, laag), uit(toon, laag), wijs(toon of null), klaar(fout, soort) }; laag is 'wijs' of 'bas',
 * zodat dezelfde toon in de wijs en in de begeleiding niet door elkaar loopt
 */
export class Orgelspel {
  constructor(op) {
    this.op = op;
    this.soort = null; // 'voor' of 'mee'
    this.in = new Set(); // wat er nu klinkt van het wijsje zelf
  }
  begin(id, soort) {
    this.stop();
    this.w = WIJSJES.find((w) => w.id === id);
    this.p = partituur(this.w);
    Object.assign(this, { soort, i: 0, t: -0.6, fout: 0, rust: 0 });
    if (soort === 'mee') this.op.wijs(this.p[0].toon);
  }
  get bezig() {
    return !!this.soort;
  }
  stop() {
    for (const q of this.in) this.op.uit(q.toon, q.laag);
    this.in.clear();
    this.soort = null;
    this.op.wijs(null);
  }
  /** laat een toon klinken tot tel e */
  klink(toon, e, laag) {
    if (toon === null) return;
    this.op.aan(toon, laag);
    this.in.add({ toon, e, laag });
  }
  /** dt in seconden */
  tik(dt) {
    if (!this.soort) return;
    const { p, w } = this,
      per = w.slag / 60;
    this.t += dt * per;
    for (const q of this.in)
      if (this.t >= q.e) {
        this.op.uit(q.toon, q.laag);
        this.in.delete(q);
      }
    if (this.soort !== 'voor') return;
    while (this.i < p.length && this.t >= p[this.i].op) {
      const n = p[this.i++];
      this.op.wijs(n.toon);
      this.klink(n.toon, n.op + n.duur * 0.92, 'wijs');
      for (const b of n.bas || []) this.klink(b, n.op + n.basduur * 0.96, 'bas');
    }
    if (this.t > p.lengte + 0.8) this.af();
  }
  /** jij drukt een toets in; geeft of het de goede was, of niets als er geen wijsje loopt */
  druk(toon) {
    if (this.soort !== 'mee') return null;
    const n = this.p[this.i];
    if (toon !== n.toon) {
      this.fout++;
      return false;
    }
    // de begeleiding volgt jouw tempo: een nieuw akkoord neemt het vorige over
    if (n.bas) {
      for (const q of this.in) this.op.uit(q.toon, q.laag);
      this.in.clear();
      for (const b of n.bas) this.klink(b, this.t + n.basduur * 1.6, 'bas');
    }
    this.i++;
    if (this.i >= this.p.length) this.af();
    else this.op.wijs(this.p[this.i].toon);
    return true;
  }
  get deel() {
    return this.p ? this.i / this.p.length : 0;
  }
  af() {
    const { soort, fout } = this;
    // het laatste akkoord mag nog even uitklinken
    if (soort === 'voor') this.stop();
    else {
      this.soort = 'na';
      this.op.wijs(null);
    }
    this.op.klaar(fout, soort);
  }
}
