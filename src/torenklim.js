// De toren van de Dorpskerk op: de trap langs de muren, het uurwerk, de klok en de omloop. Weet niets van beeld, geluid of
// knoppen. De maten van de toren en de omloop zijn echt (bouw/kerkmaat.py); de trap en de inrichting zijn verzonnen.
// Torenmaat: a = naar het oosten langs de kerk, b = naar het zuiden, vanaf het midden van de toren.

const H = (10 * Math.PI) / 180,
  U = [Math.cos(H), -Math.sin(H)]; // de as van de kerk, X en Z van three.js
/** midden van de toren in het dorp */
export const PLEK = {
  x: -955.66 + 2.49 * Math.cos(H) - 2.49 * Math.sin(H),
  z: 5.72 - 2.49 * Math.sin(H) - 2.49 * Math.cos(H),
  u: U,
};
export function naarToren(x, z) {
  const dx = x - PLEK.x,
    dz = z - PLEK.z;
  return [dx * U[0] + dz * U[1], -dx * U[1] + dz * U[0]];
}
export function vanToren(a, b) {
  return [PLEK.x + a * U[0] - b * U[1], PLEK.z + a * U[1] + b * U[0]];
}
/** kijkrichting voor iets dat in torenmaat naar (a, b) wijst */
export const kijkNaar = (a, b) => {
  const [x, z] = vanToren(a, b);
  return Math.atan2(PLEK.x - x, PLEK.z - z);
};

export const HALF = 1.95, // halve binnenmaat
  BREED = 0.8, // van de trap
  GAT = HALF - BREED,
  VLOER = 4.6, // boven het portaal van de kerk
  TREDEN = 8, // per kant van de toren
  KANTEN = 9,
  TOP = 18.2, // bovenkant van het metselwerk
  OMLOOP = 18.37, // hier loop je buiten
  RIJS = (TOP - VLOER) / KANTEN; // omhoog per kant
export const KLOK = { y: 14.6, r: 0.52 }; // onderkant van de klok, en zijn straal
export const UURWERK = [-0.45, 0.45, -0.35, 0.35]; // op de vloer: a van, tot, b van, tot
/** halve breedte van de deur naar de kerk (in de zuidmuur) en van de deur naar de omloop (bovenaan in de westmuur) */
export const DEUR = 0.42;

// De trap begint in de zuidwesthoek en gaat met de klok mee: west, noord, oost, zuid.
const HOEK = [
  [-1, 1],
  [-1, -1],
  [1, -1],
  [1, 1],
];
/** begin en richting van kant k, in torenmaat */
export function kant(k) {
  const [a, b] = HOEK[k % 4],
    [c, d] = HOEK[(k + 1) % 4];
  return { a: a * (HALF - BREED / 2), b: b * (HALF - BREED / 2), u: [(c - a) / 2, (d - b) / 2] };
}
/** hoogte van de tree op kant k, op afstand s van het midden van de hoek waar die begint */
function tree(k, s) {
  const l = 2 * GAT,
    n = Math.ceil(((s - BREED / 2) / l) * TREDEN);
  return VLOER + RIJS * (k + Math.max(0, Math.min(TREDEN, n)) / TREDEN);
}
/** alle hoogten waarop je hier kunt staan */
export function vloeren(a, b) {
  if (Math.abs(a) > HALF || Math.abs(b) > HALF) return [];
  const uit = [];
  for (let k = 0; k < KANTEN; k++) {
    const q = kant(k),
      s = (a - q.a) * q.u[0] + (b - q.b) * q.u[1],
      opzij = Math.abs((a - q.a) * q.u[1] - (b - q.b) * q.u[0]);
    if (opzij <= BREED / 2 && s >= -BREED / 2 && s <= 2 * GAT + BREED * 1.5) uit.push(tree(k, s));
  }
  // onder de trap sta je op de vloer, als je er rechtop kunt staan
  const [c, d, e, f] = UURWERK,
    onder = Math.min(...uit, 99);
  if (onder > VLOER + 1.95 && !(a > c && a < d && b > e && b < f)) uit.push(VLOER);
  return uit;
}
/** de vloer die bij deze voeten hoort, of null */
export function vloer(a, b, h) {
  let best = null;
  for (const y of vloeren(a, b)) if (Math.abs(y - h) < 0.5 && (best === null || y > best)) best = y;
  return best;
}

/** halve breedte van de spits op ooghoogte van je voeten, en de rand van het hek; daartussen loop je */
export const RING = { spits: 1.73, hek: 2.47 };
const spits = (a, b) => Math.max(Math.abs(a), Math.abs(b), (Math.abs(a) + Math.abs(b)) / Math.SQRT2);
/** hier stap je de omloop op en weer af */
export const LUIK = [-2.1, -2.1];

export class Torenklim {
  constructor() {
    this.waar = null; // null, 'trap' of 'boven'
    this.h = 0;
    this.kijker = false; // verrekijker
    this.slag = { hoek: 0, v: 0, rust: 0 }; // de klok
    this.gewicht = 0.35; // van het uurwerk: 0 = beneden, 1 = opgewonden
    this.vast = (x, z) => {
      const [a, b] = naarToren(x, z);
      if (this.waar === 'boven') return Math.max(Math.abs(a), Math.abs(b)) > RING.hek || spits(a, b) < RING.spits;
      return vloer(a, b, this.h) === null;
    };
  }
  get binnen() {
    return !!this.waar;
  }
  /** begin op een plek: 'onder' vlak binnen de deur, 'top' bovenaan de trap, 'boven' op de omloop */
  begin(plek) {
    this.waar = plek === 'boven' ? 'boven' : 'trap';
    this.kijker = false;
    this.h = plek === 'boven' ? OMLOOP : plek === 'top' ? TOP : VLOER;
    const [a, b, naar] =
        plek === 'boven' ? [...LUIK, [-1, -0.25]] : plek === 'top' ? [-1.35, -1.55, [1, 0]] : [0, 1.35, [-0.55, -1]],
      [x, z] = vanToren(a, b);
    return { x, z, h: this.h, kijk: kijkNaar(...naar) };
  }
  stop() {
    this.waar = null;
    this.kijker = false;
  }
  /** wat je hier kunt doen */
  kan(x, z) {
    const [a, b] = naarToren(x, z);
    if (this.waar === 'boven') return Math.hypot(a - LUIK[0], b - LUIK[1]) < 0.75 ? 'in' : 'kijk';
    if (this.waar !== 'trap') return null;
    if (this.h < VLOER + 0.7 && Math.hypot(a, b) < 1.5 && b < 1.1) return 'wind';
    return this.h > KLOK.y - 2.6 && this.h < KLOK.y + 0.6 ? 'klok' : null;
  }
  doe(x, z) {
    const wat = this.kan(x, z);
    if (wat === 'klok') {
      if (this.slag.rust > 0) return null;
      this.slag.v += 1.5;
      this.slag.rust = 1.6;
    } else if (wat === 'wind') {
      if (this.gewicht >= 1) return 'vol';
      this.gewicht = Math.min(1, this.gewicht + 0.14);
    } else if (wat === 'kijk') this.kijker = !this.kijker;
    return wat;
  }
  /** Een beeld verder; s = wie er loopt. Geeft 'uit' (terug de kerk in) of 'boven' (de omloop op) als die door een deur gaat. */
  tik(dt, s) {
    const k = this.slag;
    k.rust = Math.max(0, k.rust - dt);
    k.v += (-k.hoek * 14 - k.v * 0.55) * dt;
    k.hoek += k.v * dt;
    this.gewicht = Math.max(0, this.gewicht - dt / 900);
    if (this.waar !== 'trap') return null;
    const [a, b] = naarToren(s.x, s.z),
      y = vloer(a, b, this.h);
    if (y !== null) this.h = Math.abs(y - this.h) < 0.004 ? y : this.h + (y - this.h) * Math.min(1, dt * 14);
    const va = s.vx * U[0] + s.vz * U[1],
      vb = -s.vx * U[1] + s.vz * U[0];
    if (this.h < VLOER + 0.2 && Math.abs(a) < DEUR && b > 1.6 && vb > 0.2) return 'uit';
    if (this.h > TOP - 0.25 && b < -GAT && a < -1.6 && va < -0.2) return 'boven';
    return null;
  }
  /** naam van wat er recht voor je ligt; plekken = [{ naam, x, z }] */
  wijs(x, z, kijk, plekken) {
    let best = null,
      ver = 0.07;
    for (const p of plekken) {
      const d = Math.hypot(p.x - x, p.z - z);
      if (d < 60) continue;
      const hoek = Math.atan2(x - p.x, z - p.z) - kijk,
        q = Math.abs(Math.atan2(Math.sin(hoek), Math.cos(hoek)));
      if (q < ver) [best, ver] = [p, q];
    }
    return best && { naam: best.naam, ver: Math.hypot(best.x - x, best.z - z) };
  }
}
