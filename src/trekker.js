// Trekker met kipper: twee losse stukken die om de trekhaak scharnieren. Waar hij rijdt en remt bepaalt verkeer.js.
import * as T from 'three';
import { Voertuig } from './voertuig.js';

/** plek op een voertuig: x vooruit, y links, z omhoog, zoals in bouw/trekker.py */
const groep = (ouder, x, y, z) => {
  const g = new T.Group();
  g.position.set(-y, z, -x);
  ouder.add(g);
  return g;
};

/** lak en velgen, en een bestuurder op de stoel met zijn handen aan het stuur; g is de groep van de trekker zelf */
export function kleedAan(v, g, mens) {
  const [x, z] = v.model.stoel,
    [hx, hy, hz] = mens.heup,
    o = { schaduw: false },
    m = new Voertuig(v.M, mens, v.nr);
  v.U.uLak.value.set(0.33, 0.03, 0.012);
  v.U.uLak2.value.set(0.56, 0.52, 0.42);
  m.U.uLak.value.set(0.04, 0.07, 0.16);
  m.U.uLak2.value.set(0.05, 0.06, 0.09);
  g.add(m.g);
  m.deel('lijf2', groep(m.g, x - hx, 0, z - hz), o);
  for (const s of [1, -1]) {
    const heup = groep(m.g, x, hy * s, z),
      knie = new T.Group();
    heup.rotation.x = 1.35;
    knie.position.y = -mens.dij;
    knie.rotation.x = -1.2;
    heup.add(knie);
    m.deel('dij', heup, o);
    m.deel('scheen', knie, o);
  }
  return m;
}

class Stuk extends Voertuig {
  constructor(M, model, nr, maat, midden) {
    super(M, model, nr);
    this.nr = nr;
    this.maat = maat; // lengte, breedte, hoogte
    this.midden = midden; // midden van het stuk, zoveel meter voor de as
    this.rollers = [];
    this.p = new T.Vector3();
    this.q = new T.Quaternion();
    this.e = new T.Euler(0, 0, 0, 'YXZ');
  }
  wielen(naam, [x, y, r]) {
    for (const s of [1, -1]) {
      const g = groep(this.g, x, y * s, r);
      // de buitenkant van de velg zit aan een kant, dus rechts draait het wiel om
      if (s < 0) g.rotation.y = Math.PI;
      this.rollers.push({ m: this.deel(naam, g, { schaduw: false }), k: -s / r });
    }
  }
  /** as op (x, y, z), neus naar kijk, weg = gereden meters sinds het vorige beeld */
  rijd(x, y, z, kijk, hel, weg) {
    for (const { m, k } of this.rollers) m.rotation.x = (m.rotation.x + k * weg) % (2 * Math.PI);
    this.zet(this.p.set(x, y, z), this.q.setFromEuler(this.e.set(hel, kijk, 0)));
    this.kijk = kijk;
    this.x = x - Math.sin(kijk) * this.midden;
    this.z = z - Math.cos(kijk) * this.midden;
  }
}

/** plek op de lijn; voorbij het eind rechtdoor, want de combinatie is langer dan een punt */
const punt = (lijn, s, o, uit) => {
  const k = Math.max(0, Math.min(lijn.lang, s));
  lijn.op(k, o, uit);
  uit.x += uit.dx * (s - k);
  uit.z += uit.dz * (s - k);
};

export class Trekker {
  /** model uit trekker.bin, mens uit leven.bin, nr en nr + 1 voor de bewegingsvector */
  constructor(M, model, mens, nr) {
    this.M = M;
    this.model = model;
    const { wielen: w, haak, dissel, voor, achter } = model,
      o = { schaduw: false };
    this.g = new T.Group();
    this.lang = voor - haak + dissel + achter;
    this.maat = [this.lang, 2.3, 2.7];
    const kop = (this.kop = new Stuk(M, model, nr, [voor + 1, 2.1, 2.7], (voor - 1) / 2)),
      bak = (this.bak = new Stuk(M, model, nr + 1, [4.7, 2.36, 2.1], 0.35));
    this.stukken = [kop, bak];
    kop.deel('trekker', kop.g, o);
    kop.deel('glas', kop.g, o);
    kop.wielen('achterwiel', w.achter);
    kop.wielen('voorwiel', w.voor);
    for (const naam of ['kipper', 'bak', 'klep', 'vracht']) bak.deel(naam, bak.g, o);
    bak.wielen('karwiel', w.kar);
    bak.U.uLak.value.set(0.035, 0.1, 0.05);
    this.g.add(kop.g, bak.g);
    this.mens = kleedAan(kop, kop.g, mens);
    bak.U.uLak2.value.copy(kop.U.uLak2.value);
    this.u = {};
    this.w = {};
    this.tijd = 0;
  }
  set sprong(a) {
    for (const s of this.stukken) s.sprong ||= a;
  }
  /** a = regel uit verkeer.js: midden van de hele combinatie op a.s langs de lijn, a.o meter opzij, a.r de richting */
  rijd(a, lijn, dt) {
    const { model: m, u, w, kop, bak, M } = this,
      as = this.lang / 2 - m.voor, // achteras voor het midden
      schuin = a.v > 0.5 ? Math.max(-0.2, Math.min(0.2, a.vo / a.v)) : 0,
      hoog = (p) => 0.02 + (M.ophoging?.(p.x, p.z) || 0),
      weg = a.v * dt,
      wb = m.wielen.voor[0];
    // trekker: van achteras naar vooras
    punt(lijn, a.s + a.r * as, a.o + schuin * as, u);
    punt(lijn, a.s + a.r * (as + wb), a.o + schuin * (as + wb), w);
    const ax = u.x,
      az = u.z,
      y0 = hoog(u),
      y1 = hoog(w),
      l = Math.hypot(w.x - ax, w.z - az) || 1,
      dx = (w.x - ax) / l,
      dz = (w.z - az) / l;
    kop.rijd(ax, y0, az, Math.atan2(-dx, -dz), Math.atan2(y1 - y0, l), weg);
    // kipper: zijn as volgt de weg, de dissel hangt aan de haak
    const hx = ax + dx * m.haak,
      hz = az + dz * m.haak,
      yh = y0 + ((y1 - y0) / l) * m.haak,
      sb = as + m.haak - m.dissel;
    punt(lijn, a.s + a.r * sb, a.o + schuin * sb, u);
    const e = Math.hypot(hx - u.x, hz - u.z) || 1,
      ex = (hx - u.x) / e,
      ez = (hz - u.z) / e,
      yk = hoog(u);
    bak.rijd(hx - ex * m.dissel, yk, hz - ez * m.dissel, Math.atan2(-ex, -ez), Math.atan2(yh - yk, m.dissel), weg);
    // lampen: remlicht en de oranje zwaailamp op het dak
    this.tijd += dt;
    kop.U.uLamp.value.set(1, 0.35, a.rem, this.tijd % 1 < 0.45 ? 1 : 0);
    bak.U.uLamp.value.set(0, 0.35, a.rem, 0);
  }
  /** voor het tekenen: van ver weg geen bestuurder */
  bij(d, f) {
    this.g.visible = d < 700 * f;
    this.mens.g.visible = d < 60 * f;
    for (const s of this.stukken) s.ver(d > 70 * f, 0.13);
  }
}
