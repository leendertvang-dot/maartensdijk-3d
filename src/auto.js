// De sportwagen: model, rijgedrag, botsen en versnellingen.
import * as T from 'three';
import { Voertuig } from './voertuig.js';

const klem = (v, a, b) => Math.max(a, Math.min(b, v)),
  naar = (dt, k) => 1 - Math.exp(-dt * k),
  BASIS = 2.66, // afstand tussen de assen
  TOP = 58,
  // snelheid waarbij elke versnelling is uitgedraaid, in m/s
  VERSN = [15, 24, 33, 42, 51, 62];
// omtrek die nergens in mag komen: [rechts, achteruit]
const HOEKEN = [
  [-0.82, -2.06],
  [0, -2.22],
  [0.82, -2.06],
  [0.93, -1.3],
  [0.9, -0.45],
  [0.9, 0.45],
  [0.95, 1.3],
  [0.82, 2.08],
  [0, 2.2],
  [-0.82, 2.08],
  [-0.95, 1.3],
  [-0.9, 0.45],
  [-0.9, -0.45],
  [-0.93, -1.3],
];
// zo dicht op elkaar dat een lantaarnpaal er niet tussendoor glipt
const OMTREK = HOEKEN.flatMap(([a, b], i) => {
  const [c, d] = HOEKEN[(i + 1) % HOEKEN.length],
    n = Math.ceil(Math.hypot(c - a, d - b) / 0.19);
  return Array.from({ length: n }, (_, j) => [a + ((c - a) * j) / n, b + ((d - b) * j) / n]);
});

export class Auto extends Voertuig {
  constructor(M, model) {
    super(M, model, 1);
    this.soort = 'auto';
    this.breedte = 2.75;
    this.voet = [0.86, 2.12]; // halve breedte en lengte op de grond
    this.midden = new T.Vector3();
    // de carrosserie veert los van de wielen
    this.kast = this.anker = new T.Group();
    this.g.add(this.kast);
    for (const n of ['romp', 'binnen', 'glas']) this.deel(n, this.kast);
    const [sx, sy, sz] = model.stuur,
      kolom = new T.Group();
    kolom.position.set(-sy, sz, -sx);
    kolom.rotation.x = -model.stuurhoek;
    this.kast.add(kolom);
    this.stuurwiel = this.deel('stuur', kolom);
    this.wielen = [];
    for (const [i, [x, y]] of model.assen.entries())
      for (const s of [-1, 1]) {
        const n = new T.Group(),
          kant = new T.Group();
        n.position.set(s * y, model.straal, -x);
        if (s > 0) kant.rotation.y = Math.PI;
        n.add(kant);
        this.g.add(n);
        this.deel('klauw', kant);
        this.wielen.push({ n, w: this.deel('wiel', kant), s, voor: !i, h: 0 });
      }
    this.x = this.z = this.kijk = 0;
    this.v = this.vz = this.draai = this.stuur = 0;
    this.duik = this.hel = this.deining = 0;
    this.toeren = 900;
    this.versnelling = 1;
    this.schakel = 0;
    this.slip = 0;
    this.ruig = false; // naast de weg
    this.schok = 0;
    this.tijd = 0;
    this.motor = false;
    this.in = { gas: 0, rem: 0, stuur: 0, hand: 0 };
    this.p = new T.Vector3();
    this.q = new T.Quaternion();
    this.e = new T.Euler();
  }
  neerzetten(x, z, kijk) {
    Object.assign(this, { x, z, kijk, v: 0, vz: 0, draai: 0, stuur: 0, slip: 0, sprong: true });
    this.plaats(0);
  }
  get snelheid() {
    return Math.abs(this.v);
  }
  /** past de auto hier, met deze neus? geeft de punten die vastzitten */
  vast(x, z, kijk, ruim = 0) {
    const s = Math.sin(kijk),
      c = Math.cos(kijk),
      r = [];
    for (const [a, b] of OMTREK) {
      const e = 1 + ruim,
        X = x + c * a * e + s * b * e,
        Z = z - s * a * e + c * b * e;
      if (this.M.vast(X, Z) || this.M.hinder(X, Z, this)) r.push([a, b]);
    }
    return r;
  }
  /** past hij hier: niets tegen de omtrek en ook niets eronder */
  past(x, z, kijk) {
    if (this.vast(x, z, kijk, 0.08).length) return false;
    const s = Math.sin(kijk),
      c = Math.cos(kijk);
    for (let b = -1.95; b < 2.1; b += 0.38)
      for (let a = -0.66; a < 0.7; a += 0.33) if (this.M.vast(x + c * a + s * b, z - s * a + c * b)) return false;
    return true;
  }
  /** staat er gras, grind of straat onder de wielen */
  ondergrond() {
    const g = this.M.bodem(this.x, this.z);
    return g === 1 || g === 0 ? 'weg' : g === 7 || g === 8 ? 'los' : 'gras';
  }
  tik(dt) {
    const i = this.in;
    this.tijd += dt;
    const o = this.ondergrond(),
      greep = o === 'weg' ? 10.6 : o === 'los' ? 6.5 : 5.6,
      av = Math.abs(this.v);
    this.ruig = o !== 'weg';
    // sturen: bij hoge snelheid minder uitslag
    const maxS = 0.56 / (1 + (av / 11) ** 1.35),
      doel = -i.stuur * maxS;
    this.stuur += klem(doel - this.stuur, -dt * (1.5 + maxS * 2), dt * (1.5 + maxS * 2));
    // gas en rem; rem bij stilstand is achteruit
    let a = 0,
      rem = 0;
    if (i.gas > 0) {
      if (this.v < -0.4) rem = i.gas;
      else {
        const n = klem(this.versnelling - 1, 0, 5),
          trek = [9.4, 7.8, 5.9, 4.4, 3.3, 2.5][n];
        a = i.gas * Math.min(trek, greep * 0.82) * (this.schakel > 0 ? 0.15 : 1) * klem((TOP - this.v) / 6, 0, 1);
      }
    }
    if (i.rem > 0) {
      if (this.v > 0.4) rem = i.rem;
      else a = -i.rem * 4.2 * klem((9 + this.v) / 3, 0, 1);
    }
    const weer = 0.0009 * this.v * av + (o === 'gras' ? 1.5 : o === 'los' ? 0.9 : 0.14) * klem(this.v, -1, 1);
    let rem_ = rem * greep * 0.98 + (i.hand ? 5.2 : 0);
    if (!i.gas && !rem && !i.rem) rem_ += 0.55; // motorrem
    if (!this.motor) rem_ += 3;
    const voor = this.v;
    this.v += (a - weer) * dt;
    if (rem_) this.v = Math.abs(this.v) <= rem_ * dt ? (a ? this.v : 0) : this.v - Math.sign(this.v) * rem_ * dt;
    const lang = (this.v - voor) / Math.max(dt, 1e-3);
    // draaien om de achteras, begrensd door de grip; handrem laat de achterkant los
    const grens = (greep * (i.hand ? 1.35 : 1)) / Math.max(av, 1.5),
      wil = klem((this.v * Math.tan(this.stuur)) / BASIS, -grens, grens) * (i.hand && av > 5 ? 1.7 : 1);
    this.draai += (wil - this.draai) * naar(dt, i.hand ? 4.5 : 10);
    // dwars wegglijden (vz: snelheid opzij, naar rechts)
    const uit = this.draai * this.v,
      houd = i.hand ? 2.2 : o === 'weg' ? 11 : 5;
    this.vz += uit * dt * (i.hand ? 0.85 : 0.16);
    this.vz -= klem(this.vz * houd, -greep * 1.3, greep * 1.3) * dt;
    this.slip =
      klem((Math.abs(this.vz) - 0.9) / 3.2 + (rem_ > 9 && av > 6 ? 0.25 : 0), 0, 1) * (o === 'weg' ? 1 : 0.35);
    this.rijden(dt);
    // versnellingen en toeren
    this.schakel -= dt;
    const n = this.versnelling;
    if (this.v > 0.2) {
      if (n < 6 && this.v > VERSN[n - 1] * (i.gas > 0.6 ? 0.96 : 0.62) && this.schakel < -0.25) {
        this.versnelling++;
        this.schakel = 0.2;
        this.opSchakel?.(1);
      } else if (n > 1 && this.v < VERSN[n - 2] * (i.gas > 0.6 ? 0.72 : 0.42) && this.schakel < -0.25) {
        this.versnelling--;
        this.schakel = 0.14;
        this.opSchakel?.(-1);
      }
    } else this.versnelling = 1;
    const t = !this.motor
      ? 0
      : Math.max(
          880 + i.gas * (av < 1 ? 2600 : 0),
          (av / VERSN[this.versnelling - 1]) * 7100 * (this.v < 0 ? 1.6 : 1) + (i.gas && av < 6 ? 900 : 0),
        );
    this.toeren += (t - this.toeren) * naar(dt, this.schakel > 0 ? 14 : 9);
    // veren: neus omhoog bij gas, omlaag bij remmen, overhellen in de bocht
    this.duik += (klem(lang, -11, 9) * 0.0032 - this.duik) * naar(dt, 7);
    this.hel += (klem(uit, -11, 11) * -0.0052 - this.hel) * naar(dt, 7);
    const ruw = (o === 'weg' ? 0.0011 : 0.0055) * Math.min(1, av / 9);
    this.deining = (Math.sin(this.tijd * 31) + Math.sin(this.tijd * 47 + 1)) * ruw;
    this.schok *= Math.exp(-dt * 6);
    this.plaats(dt);
  }
  rijden(dt) {
    const stap = Math.max(1, Math.ceil(((Math.abs(this.v) + Math.abs(this.vz)) * dt) / 0.18)),
      d = dt / stap;
    for (let k = 0; k < stap; k++) {
      const kijk = this.kijk + this.draai * d,
        s = Math.sin(kijk),
        c = Math.cos(kijk),
        x = this.x + (-s * this.v + c * this.vz) * d,
        z = this.z + (-c * this.v - s * this.vz) * d,
        raak = this.vast(x, z, kijk);
      if (!raak.length) {
        this.x = x;
        this.z = z;
        this.kijk = kijk;
        continue;
      }
      // van de geraakte kant af duwen en langs het obstakel schuiven
      let nx = 0,
        nz = 0;
      for (const [a, b] of raak) {
        nx -= c * a + s * b * 0.55;
        nz -= -s * a + c * b * 0.55;
      }
      const l = Math.hypot(nx, nz) || 1;
      nx /= l;
      nz /= l;
      const wx = -s * this.v + c * this.vz,
        wz = -c * this.v - s * this.vz,
        in_ = wx * nx + wz * nz;
      if (in_ < 0) {
        const ux = wx - nx * in_ * 1.18,
          uz = wz - nz * in_ * 1.18;
        this.v = -s * ux - c * uz;
        this.vz = c * ux - s * uz;
        // schampen draait de neus van de muur af
        const a = raak.reduce((t, q) => t + q[0], 0) / raak.length,
          b = raak.reduce((t, q) => t + q[1], 0) / raak.length;
        this.draai += klem((a * (b < 0 ? 1 : -1) * -in_) / 26, -0.9, 0.9);
        if (in_ < -1.2) {
          const kr = Math.min(1, -in_ / 14);
          this.v *= 1 - kr * 0.45;
          if (kr > this.schok) {
            this.schok = kr;
            this.opStoot?.(kr);
          }
        }
      }
      for (const m of [0.05, 0.12, 0.25])
        if (!this.vast(this.x + nx * m, this.z + nz * m, this.kijk).length) {
          this.x += nx * m;
          this.z += nz * m;
          break;
        }
      return;
    }
  }
  plaats(dt) {
    const w = (this.v / this.model.straal) * dt;
    for (const r of this.wielen) {
      if (r.voor) r.n.rotation.y = this.stuur;
      if (r.voor || !this.in.hand) r.w.rotation.x += w * r.s;
    }
    this.stuurwiel.rotation.z = this.stuur * 7.5;
    const tr = this.schok * 0.03 * Math.sin(this.tijd * 57);
    this.kast.position.y = this.deining + tr;
    this.kast.rotation.set(this.duik + tr * 0.4, 0, this.hel + tr * 0.3, 'YXZ');
    this.U.uLamp.value.set(
      this.motor ? 1 : 0.25,
      this.motor ? 0.55 : 0.12,
      this.in.rem > 0 && this.v > 0.4 ? 1 : 0,
      Math.abs(this.stuur) > 0.2 && Math.abs(this.v) < 9 && this.tijd % 0.8 < 0.42 ? 1 : 0,
    );
    // op de overweg loopt de weg iets omhoog
    const op = (b) => this.M.ophoging?.(this.x + Math.sin(this.kijk) * b, this.z + Math.cos(this.kijk) * b) || 0,
      voor = op(-BASIS / 2),
      achter = op(BASIS / 2),
      y = (voor + achter) / 2;
    this.midden.set(this.x, 0.6 + y, this.z);
    this.e.set(Math.atan((voor - achter) / BASIS), this.kijk, 0, 'YXZ');
    this.zet(this.p.set(this.x, y, this.z), this.q.setFromEuler(this.e));
  }
}
