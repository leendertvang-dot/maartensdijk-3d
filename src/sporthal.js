// De sporthal van De Vierstee van binnen: waar je loopt, en ballen in de basket gooien. Rekent de bal echt uit: ring, bord, vloer
// en wanden. Weet niets van beeld, geluid of knoppen. De ingang is de echte; hoe het er binnen uitziet is verzonnen.

const n = Math.hypot(0.9433, 0.3317);
/** midden van de glazen ingang, en de richting recht naar binnen (X en Z van three.js) */
export const DEUR = { x: -749.84, z: 147.43, u: [-0.9433 / n, -0.3317 / n] };
/** kijkrichting recht naar binnen */
export const KIJK = Math.atan2(-DEUR.u[0], -DEUR.u[1]);

/** van dorp naar hal: hoe ver naar binnen, en hoe ver naar rechts */
export function naarHal(x, z) {
  const [a, b] = DEUR.u,
    dx = x - DEUR.x,
    dz = z - DEUR.z;
  return [dx * a + dz * b, -dx * b + dz * a];
}
export function naarDorp(l, r) {
  const [a, b] = DEUR.u;
  return [DEUR.x + l * a - r * b, DEUR.z + l * b + r * a];
}

export const MAAT = { diep: 18, half: 15, hoog: 7.6, deur: 1.45, deurhoog: 2.5 };
/** het veld: van, tot naar binnen, en de halve lengte */
export const VELD = { l0: 2.2, l1: 16.2, half: 13 };
/** de basket: midden, hoogte, hoe ver de ring en het bord van het midden van de hal zitten, en de maten van een echte */
export const RING = { l: 9.2, y: 3.05, r: 11.42, straal: 0.225, bord: 11.8, breed: 0.9, onder: 2.9, boven: 3.95 };
export const BAL = 0.121;
/** driepuntslijn: straal, en langs de zijkant recht */
export const DRIE = { straal: 6.75, zij: 6.1 };
/** wat er staat: [van, tot] naar binnen, [van, tot] naar rechts */
export const SPUL = {
  bank1: [0.35, 0.75, 4.9, 8.2],
  bank2: [0.35, 0.75, -8.2, -4.9],
  rek: [1.0, 1.6, 8.6, 10.4],
  kast: [16.9, 17.7, -11.6, -9.9],
  mat: [16.6, 17.8, 9.4, 12],
  doel1: [7.7, 10.7, 14, 15],
  doel2: [7.7, 10.7, -15, -14],
};

const BREED = 0.27;
/** staat hier iets vast, in maten van de hal */
export function vastIn(l, r) {
  const { diep, half, deur } = MAAT,
    b = BREED;
  if (l < b && Math.abs(r) > deur - b) return true;
  if (l > diep - 0.25 - b || Math.abs(r) > half - b) return true;
  return Object.values(SPUL).some(([a, c, d, e]) => l > a - b && l < c + b && r > d - b && r < e + b);
}
/** twee of drie punten vanaf deze plek, op de basket aan kant s (-1 of 1) */
export function punten(l, r, s) {
  const dl = Math.abs(l - RING.l);
  return dl > DRIE.zij || Math.hypot(dl, r - s * RING.r) > DRIE.straal ? 3 : 2;
}

/** zo breed is het groen op de meter, van het midden af; staat ook in stijl.css */
export const GROEN = 0.17;
export const TIJD = 60; // zo lang duurt een ronde
const G = 9.81,
  STAP = 1 / 240,
  METER = 1.8; // zo lang doet de wijzer over heen en weer

/** de worp die precies raak is van deze plek: snelheid vooruit en omhoog */
export function ideaal(ver, hoog) {
  const hoek = Math.max(0.9, 1.25 - ver * 0.06, Math.atan2(hoog, ver) + 0.45),
    v = Math.sqrt((G * ver * ver) / (2 * Math.cos(hoek) ** 2 * Math.max(0.05, ver * Math.tan(hoek) - hoog)));
  return [v * Math.cos(hoek), v * Math.sin(hoek)];
}

/** een bal in de lucht. p = plek [l, y, r], v = snelheid */
export class Bal {
  constructor(p, v, waard) {
    this.p = [...p];
    this.v = [...v];
    this.waard = waard;
    this.raak = false;
    this.oud = 0;
    this.rol = 0; // hoe ver hij gedraaid is
    this.klank = null;
  }
  /** botst tegen iets met normaal m; e = hoe hard hij terugkomt */
  kaats(m, e, wat) {
    const s = this.v[0] * m[0] + this.v[1] * m[1] + this.v[2] * m[2];
    if (s >= 0) return;
    for (let i = 0; i < 3; i++) this.v[i] -= (1 + e) * s * m[i];
    if (s < -0.6) this.klank = [wat, Math.min(1, -s / 7)];
  }
  stap(dt) {
    const { p, v } = this,
      was = p[1];
    v[1] -= G * dt;
    for (let i = 0; i < 3; i++) p[i] += v[i] * dt;
    // vloer, wanden en plafond
    if (p[1] < BAL) {
      p[1] = BAL;
      this.kaats([0, 1, 0], 0.74, 'vloer');
      if (Math.abs(v[1]) < 0.35) v[1] = 0;
      const w = v[1] ? 0.985 : Math.exp(-dt * 0.5);
      v[0] *= w;
      v[2] *= w;
    }
    for (const [i, a, b] of [
      [0, BAL, MAAT.diep - 0.25 - BAL],
      [2, -MAAT.half + BAL, MAAT.half - BAL],
    ])
      if (p[i] < a || p[i] > b) {
        const m = [0, 0, 0];
        m[i] = p[i] < a ? 1 : -1;
        p[i] = p[i] < a ? a : b;
        this.kaats(m, 0.6, 'wand');
      }
    if (p[1] > MAAT.hoog - 0.6) v[1] = Math.min(v[1], 0);
    // de twee baskets
    for (const s of [-1, 1]) {
      const R = RING,
        z = p[2] * s; // naar de kant van deze basket toe is plus
      if (z < R.r - 1) continue;
      // het bord: een dunne plaat
      const dl = Math.max(0, Math.abs(p[0] - R.l) - R.breed) * Math.sign(p[0] - R.l),
        dy = p[1] < R.onder ? p[1] - R.onder : p[1] > R.boven ? p[1] - R.boven : 0,
        dz = z < R.bord ? z - R.bord : z > R.bord + 0.04 ? z - R.bord - 0.04 : 0,
        d = Math.hypot(dl, dy, dz);
      if (d < BAL) {
        const m = d > 1e-6 ? [dl / d, dy / d, (dz / d) * s] : [0, 0, -s];
        for (let i = 0; i < 3; i++) p[i] += m[i] * (BAL - d);
        this.kaats(m, 0.62, 'bord');
      }
      // de ring: het dichtstbijzijnde punt op de cirkel
      const a = p[0] - R.l,
        c = p[2] - s * R.r,
        h = Math.hypot(a, c) || 1e-6,
        q = [a - (a / h) * R.straal, p[1] - R.y, c - (c / h) * R.straal],
        e = Math.hypot(...q);
      if (e < BAL + 0.009) {
        const m = q.map((w) => w / (e || 1));
        for (let i = 0; i < 3; i++) p[i] += m[i] * (BAL + 0.009 - e);
        this.kaats(m, 0.5, 'ring');
      }
      if (!this.raak && was > R.y && p[1] <= R.y && h < R.straal - 0.03 && v[1] < 0) {
        this.raak = true;
        this.net = 0.35;
        this.kant = s;
        this.klank = ['net', 1];
      }
    }
    // het net remt de bal en houdt hem in het midden
    if (this.net > 0) {
      this.net -= dt;
      const w = Math.exp(-dt * 9);
      v[0] *= w;
      v[2] *= w;
      v[1] = Math.max(v[1], -3.4);
    }
    this.rol += Math.hypot(v[0], v[2]) * dt * 5;
    this.oud += dt;
  }
}

export class Sporthal {
  constructor() {
    this.binnen = false;
    this.ballen = []; // in de lucht of op de grond
    this.mikt = false;
    this.fase = 0; // van de wijzer
    this.wacht = 0; // even geen bal in je handen, vlak na een worp
    this.ronde = null; // { tijd, punten, raak, worpen }
    this.best = 0;
    this.vast = (x, z) => vastIn(...naarHal(x, z));
  }
  /** de wijzer: -1 te zacht, 0 precies goed, 1 te hard */
  get wijzer() {
    return -Math.cos((this.fase / METER) * 2 * Math.PI);
  }
  heeftBal() {
    return this.binnen && this.wacht <= 0;
  }
  /** wat de knop doet: 'mik' of 'gooi', of niets als je naast het veld staat */
  kan(x, z) {
    if (!this.heeftBal()) return null;
    const [l, r] = naarHal(x, z);
    if (!this.mikt && (l < 1.6 || Math.abs(r) > MAAT.half - 0.8)) return null;
    return this.mikt ? 'gooi' : 'mik';
  }
  /** kijk = waar je heen kijkt, zoals bij de speler; oog = hoe hoog je ogen zitten */
  doe(x, z, kijk, oog = 1.65) {
    const wat = this.kan(x, z);
    if (wat === 'mik') {
      this.mikt = true;
      this.fase = 0;
    } else if (wat === 'gooi') this.gooi(x, z, kijk, oog);
    return wat;
  }
  gooi(x, z, kijk, oog) {
    const [l, r] = naarHal(x, z),
      [a, b] = DEUR.u,
      [dx, dz] = [-Math.sin(kijk), -Math.cos(kijk)];
    let fl = dx * a + dz * b,
      fr = -dx * b + dz * a;
    const s = fr < 0 ? -1 : 1;
    // waar hij je handen verlaat
    const p = [l + fl * 0.3, oog + 0.35, r + fr * 0.3],
      nl = RING.l - p[0],
      nr = s * RING.r - p[2],
      ver = Math.hypot(nl, nr);
    // kijk je ongeveer naar de basket, dan helpt je hand een beetje mee
    let mis = Math.atan2(fl * nr - fr * nl, fl * nl + fr * nr);
    const richt = Math.abs(mis) < 0.3 && ver > 0.4;
    if (richt) {
      const h = Math.atan2(nr, nl) - mis * 0.08;
      fl = Math.cos(h);
      fr = Math.sin(h);
    }
    const [v, w] = ideaal(richt ? ver : 5, RING.y - p[1]),
      m = this.wijzer,
      // in het groen is de worp precies goed, daarbuiten gaat het snel mis
      k = 1 + 0.17 * Math.sign(m) * (Math.max(0, Math.abs(m) - GROEN) / (1 - GROEN)) ** 1.4;
    this.ballen.push(new Bal(p, [fl * v * k, w * k, fr * v * k], punten(l, r, s)));
    if (this.ballen.length > 6) this.ballen.shift();
    this.mikt = false;
    this.wacht = 0.75;
    this.ronde ||= { tijd: TIJD, punten: 0, raak: 0, worpen: 0 };
    this.ronde.worpen++;
  }
  /**
   * Een beeld verder. s = { x, z, vx, vz }. Geeft een lijst met wat er gebeurde: 'in', 'uit', ['raak', punten], ['klank', wat,
   * hoe hard] en ['klaar', punten, record].
   */
  tik(dt, s) {
    const [l, r] = naarHal(s.x, s.z),
      vaart = s.vx * DEUR.u[0] + s.vz * DEUR.u[1],
      uit = [];
    if (!this.binnen) return l > -1.1 && l < 0.6 && Math.abs(r) < 3.6 && vaart > 0.2 ? ['in'] : uit;
    if (l < 0.55 && vaart < -0.2) return ['uit'];
    if (this.mikt) this.fase = (this.fase + dt) % METER;
    this.wacht = Math.max(0, this.wacht - dt);
    for (const b of this.ballen) {
      this.rest = 0;
      const was = b.raak;
      for (let t = dt; t > 1e-6; t -= STAP) {
        b.stap(Math.min(t, STAP));
        if (b.klank) {
          uit.push(['klank', ...b.klank]);
          b.klank = null;
        }
      }
      if (b.raak && !was) {
        if (this.ronde) {
          this.ronde.punten += b.waard;
          this.ronde.raak++;
        }
        uit.push(['raak', b.waard]);
      }
    }
    this.ballen = this.ballen.filter((b) => b.oud < 9);
    // de tijd loopt door, maar een bal die al vliegt telt nog mee
    if (this.ronde && (this.ronde.tijd = Math.max(0, this.ronde.tijd - dt)) === 0) {
      this.mikt = false;
      if (!this.ballen.some((b) => !b.raak && b.oud < 2.2)) {
        const { punten: p } = this.ronde,
          record = p > this.best;
        this.best = Math.max(this.best, p);
        this.laatst = this.ronde;
        this.ronde = null;
        this.wacht = 1.5;
        uit.push(['klaar', p, record]);
      } else this.wacht = Math.max(this.wacht, 0.2);
    }
    return uit;
  }
  stop() {
    this.binnen = this.mikt = false;
    this.ballen = [];
    this.ronde = null;
    this.wacht = 0;
  }
  /** plek en kijkrichting vlak achter of voor de deur */
  bijDeur(binnen) {
    const [x, z] = naarDorp(binnen ? 1.4 : -2.2, 0);
    return { x, z, kijk: binnen ? KIJK + 0.6 : KIJK + Math.PI };
  }
  dichtbij(x, z) {
    const [l, r] = naarHal(x, z);
    return !this.binnen && l < 0.6 && Math.hypot(l, r) < 10;
  }
}
