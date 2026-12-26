// Racen door de lucht, met de helikopter, de Chinook of de F-35: door ringen heen, tegen drie anderen. Werkt voor app.js
// en racescherm.js hetzelfde als race.js. Weet niets van beeld, knoppen of geluid.
import { Ringen, route } from './ringen.js';
import { sterren } from './race.js';

const klem = (v, a, b) => Math.max(a, Math.min(b, v)),
  hoekje = (a) => Math.atan2(Math.sin(a), Math.cos(a)),
  naar = (dt, k) => 1 - Math.exp(-dt * k),
  AFTEL = 3,
  STAP = 8, // meters tussen twee punten van de lijn
  STRAF = 3, // seconden voor een gemiste ring
  VER = 420, // zo ver van de lijn ben je verdwaald
  TERUG = 4, // na zoveel seconden verdwaald of op de grond hang je weer voor de volgende ring
  G = 9.81,
  // waar de tegenstanders door de ring gaan, in delen van de straal: rechts en omhoog
  PLEK = [
    [-0.42, 0.22],
    [0.45, 0.1],
    [0.02, -0.4],
  ];
/** gat = meters tussen twee toestellen bij de start, naast = hetzelfde als je samen speelt, dwars = hoe scherp ze door de bocht gaan (m/s2) */
const VLIEGERS = {
  heli: { naast: 13, gat: 22, dwars: 5.5, aanloop: 260 },
  chinook: { naast: 21, gat: 34, dwars: 4.5, aanloop: 260 },
  f35: { naast: 15, gat: 45, dwars: 42, aanloop: 800 },
};
const keer = (n, ...stap) => Array.from({ length: n }, () => stap);
/** zie LEVELS in ringen.js; vaart = zo hard gaan de tegenstanders op een recht stuk */
export const LUCHTBANEN = [
  {
    soort: 'heli',
    naam: 'Rondje boven het dorp',
    van: [-500, 90, 55],
    kijk: 268,
    r: 19,
    vaart: 41,
    snel: 0.9,
    stappen: [[240, 0, 0], ...keer(8, 220, 40, 0), [240, -20, 8], [240, -20, -8]],
  },
  {
    soort: 'heli',
    naam: 'Slalom boven de A27',
    van: [-1040, 330, 48],
    kijk: 205,
    r: 18,
    vaart: 43,
    snel: 0.92,
    stappen: [-22, 28, -28, 28, -28, 28, -28, 22].map((d, i) => [250, d, i % 2 ? 9 : -7]),
  },
  {
    soort: 'chinook',
    naam: 'De vrachtroute',
    van: [180, -40, 75],
    kijk: 270,
    r: 26,
    vaart: 41,
    snel: 0.88,
    stappen: [[280, 0, 0], [280, 0, 0], ...keer(4, 280, -32, 0), ...keer(3, 280, 30, 8)],
  },
  {
    soort: 'chinook',
    naam: 'Dwars door de polder',
    van: [-1150, 120, 48],
    kijk: 70,
    r: 24,
    vaart: 44,
    snel: 0.92,
    stappen: [15, -25, -25, 25, 28, 28, 0, -28, -28, 15].map((d, i) => [270, d, i % 3 === 1 ? 14 : i % 3 ? -7 : 0]),
  },
  {
    soort: 'f35',
    naam: 'Laag over de A27',
    van: [-1420, -760, 70],
    kijk: 17,
    r: 26,
    vaart: 185,
    snel: 0.88,
    stappen: [[600, 6, 0], [600, 6, 0], [600, 8, 10], ...keer(6, 560, 30, 0), [600, 5, -10], [600, 0, 0], [600, 0, 0]],
  },
  {
    soort: 'f35',
    naam: 'De grote acht',
    van: [-300, -300, 90],
    kijk: 60,
    r: 27,
    vaart: 200,
    snel: 0.92,
    stappen: [...keer(9, 540, 38, 0), [560, 0, 25], ...keer(9, 540, -38, 0), [600, 0, -15]],
  },
];

/** een vloeiende lijn door alle ringen, met een punt om de acht meter */
export class Luchtlijn {
  constructor(ringen, { aanloop, dwars }, vaart) {
    const a = ringen[0],
      z = ringen.at(-1),
      op = (q, d) => ({ ...q, x: q.x + q.nx * d, z: q.z + q.nz * d }),
      K = [op(a, -aanloop), ...ringen, op(z, 900)],
      Q = (this.Q = []);
    this.ring = []; // waar elke ring langs de lijn hangt
    let s = 0;
    for (let i = 0; i + 1 < K.length; i++) {
      const p = K[i],
        q = K[i + 1],
        l = Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z),
        n = Math.max(2, Math.round(l / 2));
      if (i) this.ring.push(s);
      for (let j = 0; j < n; j++) {
        const t = j / n,
          t2 = t * t,
          t3 = t2 * t,
          h = (a, b, da, db) =>
            (2 * t3 - 3 * t2 + 1) * a + (t3 - 2 * t2 + t) * da + (3 * t2 - 2 * t3) * b + (t3 - t2) * db,
          x = h(p.x, q.x, p.nx * l, q.nx * l),
          z = h(p.z, q.z, p.nz * l, q.nz * l),
          y = h(p.y, q.y, 0, 0),
          v = this.laatst;
        if (v) s += Math.hypot(x - v.x, y - v.y, z - v.z);
        this.laatst = { x, y, z };
        if (!Q.length || s >= Q.length * STAP) Q.push({ x, y, z });
      }
    }
    this.lang = (Q.length - 1) * STAP;
    const n = Q.length,
      bij = (i) => Q[klem(i, 0, n - 1)];
    Q.forEach((q, i) => {
      const a = bij(i - 1),
        b = bij(i + 1),
        l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      q.dx = (b.x - a.x) / l;
      q.dz = (b.z - a.z) / l;
      q.klim = (b.y - a.y) / l;
    });
    Q.forEach((q, i) => {
      const a = bij(i - 3),
        b = bij(i + 3);
      q.krom = (a.dx * b.dz - a.dz * b.dx) / (6 * STAP);
      q.v = Math.min(vaart, Math.sqrt(dwars / Math.max(1e-5, Math.abs(q.krom))));
    });
    for (let i = n - 2; i >= 0; i--) Q[i].v = Math.min(Q[i].v, Math.sqrt(Q[i + 1].v ** 2 + dwars * STAP));
  }
  op(s, rechts = 0, omhoog = 0) {
    const f = klem(s / STAP, 0, this.Q.length - 1.001),
      i = Math.floor(f),
      a = this.Q[i],
      b = this.Q[i + 1],
      u = {};
    for (const k in a) u[k] = a[k] + (b[k] - a[k]) * (f - i);
    u.x -= u.dz * rechts;
    u.z += u.dx * rechts;
    u.y += omhoog;
    return u;
  }
  /** hoe ver is dit punt langs de lijn, zoekend rond s, en hoe ver ernaast */
  bij({ x, y, z }, s) {
    let beste = [s, 1e9];
    for (let i = Math.max(0, Math.floor(s / STAP) - 40); i < Math.min(this.Q.length, s / STAP + 60); i++) {
      const q = this.Q[i],
        d = Math.hypot(x - q.x, y - q.y, z - q.z);
      if (d < beste[1]) beste = [i * STAP, d];
    }
    return beste;
  }
}

export class Luchtrace {
  /** op en beeld: zie race.js; ringbeeld = ringbeeld.js. hoogte(x, z) = hoe hoog wat daar staat is */
  constructor(op = {}, hoogte = () => 0, beeld = null, ringbeeld = null) {
    Object.assign(this, { op, hoogte, beeld });
    this.R = new Ringen({ raak: () => op.ring?.(true), mis: () => this.mis() }, ringbeeld);
    this.lucht = true;
    this.mild = false; // zie race.js
    this.fase = 'uit';
    this.L = [];
    this.lijnen = new Map();
  }
  get aan() {
    return this.fase !== 'uit';
  }
  /** n = nummer in de lijst met alle parcoursen, wat = een van LUCHTBANEN; geeft waar je toestel begint. samen: zie race.js */
  begin(n, wat, tegen = 3, samen = null) {
    const wie = (this.wie = VLIEGERS[wat.soort]);
    if (!this.lijnen.has(n)) {
      const ringen = route(wat, this.hoogte);
      this.lijnen.set(n, { ringen, B: new Luchtlijn(ringen, wie, wat.vaart) });
    }
    const { ringen, B } = this.lijnen.get(n);
    Object.assign(this, { n, wat, B, ronden: 1, ronde: 1, tijd: 0, straf: 0, samen, geteld: 0 });
    this.tel = samen ? null : AFTEL;
    this.R.zet(ringen.map((q) => ({ ...q, af: '' })));
    this.eind = B.ring.at(-1);
    // de snelste vooraan, jij achteraan
    this.L = Array.from({ length: samen ? 0 : tegen }, (_, i) => {
      const [a, b] = PLEK[i];
      return {
        i,
        s: (tegen - i) * wie.gat,
        rechts: a * wat.r,
        omhoog: b * wat.r,
        v: 0,
        kunde: wat.snel * (1 - i * 0.03),
        kijk: null,
        rol: 0,
        neig: 0,
        klaar: 0,
      };
    });
    // samen begin je naast elkaar
    this.jij = { s: 0, v: 0, naast: 0, rechts: samen ? (samen.plek - 2.5) * wie.naast : 0 };
    this.start = Math.min(wat.vaart, 60 + wat.vaart * 0.35) * 0.62;
    this.plaats = tegen + 1;
    this.fase = 'aftellen';
    for (const a of this.L) {
      a.v = this.start;
      this.zet(a, 0);
    }
    this.beeld?.begin(this);
    return this.startplek();
  }
  startplek(s = this.jij.s, rechts = this.jij.rechts) {
    const q = this.B.op(s, rechts);
    return { x: q.x, y: q.y, z: q.z, kijk: Math.atan2(-q.dx, -q.dz), vaart: this.start };
  }
  stop() {
    this.fase = 'uit';
    this.L = [];
    this.R.stop();
    this.beeld?.stop();
  }
  mis() {
    this.straf += STRAF;
    this.op.ring?.(false, STRAF);
  }
  /** v = het toestel van de speler: midden, snelheid en of het op de grond staat */
  tik(dt, v) {
    if (!this.aan) return;
    const { jij, B } = this;
    if (this.fase === 'aftellen') {
      if (this.samen) {
        this.tel = this.samen.tel();
        this.L = this.samen.anderen();
        this.R.vorig = null;
        if (this.tel === null || this.tel > AFTEL) return this.toon(dt);
      } else this.tel -= dt;
      const n = Math.max(0, Math.ceil(this.tel));
      if (n !== this.geteld || !n) this.op.tel?.((this.geteld = n));
      // tot de start vliegt iedereen even hard, op een rij
      jij.s += this.start * dt;
      if (!this.samen)
        for (const a of this.L) {
          a.s += this.start * dt;
          this.zet(a, dt);
        }
      if (!n) this.fase = 'race';
      this.R.vorig = null;
      return this.toon(dt);
    }
    this.tijd += this.samen ? Math.max(0, -this.samen.tel() - this.tijd) : dt;
    if (this.samen) this.L = this.samen.anderen();
    const p = v.midden,
      was = this.R.vorig || { x: p.x, y: p.y, z: p.z };
    this.R.vorig = { x: p.x, y: p.y, z: p.z };
    this.R.kijkNa(was, p);
    const [s, ver] = B.bij(p, jij.s);
    if (ver < VER) jij.s = s;
    jij.v = v.snelheid;
    jij.naast = ver > VER || v.staat ? jij.naast + dt : 0;
    if (jij.naast > TERUG) {
      jij.naast = 0;
      this.R.vorig = null;
      jij.s = Math.max(0, B.ring[this.R.i] - this.wie.aanloop * 0.7);
      this.op.terug?.(this.startplek(jij.s, 0));
    }
    if (this.R.i >= this.R.ringen.length) return this.klaar();
    for (const a of this.samen ? [] : this.L) {
      const q = B.op(a.s),
        gat = (a.s - jij.s) / this.wat.vaart,
        band = this.mild ? klem(0.95 - gat / 6, 0.5, 1) : klem(1 - gat / 22, 0.84, 1.1);
      a.v += klem((q.v * a.kunde * band - a.v) * 1.5, -this.wat.vaart * 0.2, this.wat.vaart * 0.1) * dt;
      a.s += a.v * dt;
      if (!a.klaar && a.s >= this.eind) a.klaar = this.tijd;
      this.zet(a, dt);
    }
    const plaats =
      1 + this.L.filter((a) => (a.klaar ? a.klaar < this.tijd + this.straf : this.over(a) < this.over(jij))).length;
    if (plaats !== this.plaats) {
      const oud = this.plaats;
      this.plaats = plaats;
      this.op.plaats?.(plaats, oud);
    }
    this.toon(dt);
  }
  /** zo ver ben je, voor de anderen: een gemiste ring telt als achterstand */
  get ver() {
    return this.jij.s - this.straf * this.wat.vaart * 0.85;
  }
  toon(dt) {
    this.R.beeld?.tik(dt, this.R.i);
    this.beeld?.tik(dt, this);
  }
  /** hoeveel seconden iemand nog nodig heeft tot het einde, met zijn straf erbij */
  over(a) {
    return (this.eind - a.s) / (this.wat.vaart * 0.85) + (a === this.jij ? this.straf : 0);
  }
  zet(a, dt) {
    const q = this.B.op(a.s, a.rechts, a.omhoog),
      kijk = Math.atan2(-q.dx, -q.dz),
      heli = this.wat.soort !== 'f35',
      f = dt ? naar(dt, 3) : 1,
      // de helikopter hangt voorover, de F-35 wijst waar hij heen gaat
      neig = heli ? -0.004 * a.v : Math.atan(q.klim);
    a.x = q.x;
    a.y = q.y;
    a.z = q.z;
    a.kijk = a.kijk === null ? kijk : a.kijk + hoekje(kijk - a.kijk) * (dt ? naar(dt, 8) : 1);
    a.rol += (klem(Math.atan((-q.krom * a.v * a.v) / G), -1.25, 1.25) * (heli ? 0.75 : 1) - a.rol) * f;
    a.neig += (neig - a.neig) * f;
  }
  klaar() {
    const tijd = this.tijd + this.straf,
      plaats = 1 + this.L.filter((a) => (a.klaar || this.tijd + this.over(a)) < tijd).length,
      uitslag = {
        n: this.n,
        plaats,
        aantal: this.L.length + 1,
        tijd,
        tegen: this.L.map((a) => a.klaar),
        ronde: 0,
        gemist: Math.round(this.straf / STRAF),
        sterren: sterren(plaats),
        samen: !!this.samen,
      };
    this.stop();
    this.op.klaar?.(uitslag);
  }
}
