// De balenwagen achter de trekker: model, kiepvloer, achterhek, steunpoten en de kraan. Hoe hij meeloopt staat in kar.js,
// hoe de kraan beweegt in kraan.js. Welke baal waar ligt weet balen.js.
import * as T from 'three';
import { Voertuig } from './voertuig.js';
import { Kar, rondom } from './kar.js';
import { Kraan, knik } from './kraan.js';

const klem = (v, a, b) => Math.max(a, Math.min(b, v)),
  naar = (v, doel, stap) => v + klem(doel - v, -stap, stap),
  SCHUIN = 0.44, // zo ver kiept de vloer
  OPEN = 1.72, // en zo ver klapt het hek naar achteren
  OPRIT = 0.72; // lengte van het hek

/** nummers voor de bewegingsvector: de wagen met zijn lading, de kraan, en de klauw met een baal */
export const NR = { wagen: 46, kraan: 47, klauw: 48 };

/** groep op een plek van het voertuig: x vooruit, y links, z omhoog, zoals in bouw/balen.py */
const groep = (ouder, x, y, z) => {
  const g = new T.Group();
  g.position.set(-y, z, -x);
  ouder.add(g);
  return g;
};

export class Balenwagen {
  /** model uit balen.bin; het wiel komt van de kipper uit trekker.bin */
  constructor(M, model, trekker) {
    this.M = M;
    this.model = model;
    this.soort = 'balenwagen';
    this.trekker = null; // waar hij aan hangt
    this.kar = new Kar({
      lang: model.dissel,
      // iets smaller dan hij is: hij mag overal door waar de trekker ook past
      omtrek: [
        ...rondom([
          [-1.05, -3.7],
          [1.05, -3.7],
          [1.05, 2.36],
          [-1.05, 2.36],
        ]),
        [0, -4.1],
      ],
      vast: (x, z) => M.vast(x, z, this.trekker?.h ?? this.h) || !!M.hinder(x, z, this.trekker || this),
    });
    this.kraan = new Kraan(model.kraan);
    this.kiep = this.open = 0; // stand van de vloer (radialen) en het hek (0 tot 1)
    this.poot = 0; // steunpoten uit
    this.wilKiep = false;
    this.werkt = 0;
    this.v = 0;
    this.h = 0; // hoogte van de weg waar hij op staat
    this.p = new T.Vector3();
    this.q = new T.Quaternion();
    this.e = new T.Euler(0, 0, 0, 'YXZ');
    this.m = new T.Matrix4();
    this.sch = new T.Group();
    this.bouw({ ...model, delen: { ...model.delen, karwiel: trekker.delen.karwiel } });
    this.toon(false);
  }
  bouw(model) {
    const { M } = this,
      { bed, hek, wiel, kraan: k } = model,
      W = (this.W = new Voertuig(M, model, NR.wagen)),
      K = (this.K = new Voertuig(M, model, NR.kraan)),
      G = (this.G = new Voertuig(M, model, NR.klauw));
    this.stukken = [W, K, G];
    for (const s of this.stukken) {
      M.voertuigen.add(s.g);
      this.sch.add(s.sch);
    }
    // groene wagen met roomwitte velgen, okergele kraan
    W.U.uLak.value.set(0.03, 0.1, 0.045);
    W.U.uLak2.value.set(0.56, 0.52, 0.42);
    for (const s of [K, G]) {
      s.U.uLak.value.set(0.62, 0.3, 0.018);
      s.U.uLak2.value.set(0.5, 0.24, 0.015);
    }
    W.deel('wagen');
    this.bed = groep(W.g, bed[0], 0, bed[1]);
    W.deel('bed', this.bed);
    this.hek = groep(this.bed, hek[0] - bed[0], 0, hek[1] - bed[1]);
    W.deel('hek', this.hek);
    this.wielen = [];
    for (const as of [wiel[0], -wiel[0]])
      for (const s of [1, -1]) {
        const g = groep(W.g, as, wiel[1] * s, wiel[2]);
        if (s < 0) g.rotation.y = Math.PI;
        this.wielen.push({ m: W.deel('karwiel', g), k: -s / wiel[2] });
      }
    this.poten = [1, -1].map((s) => {
      const g = groep(W.g, k.x, k.poot * s, 0);
      W.deel('poot', g);
      return g;
    });
    // de kraan: elk deel draait om het eind van het vorige
    this.zuil = groep(K.g, k.x, 0, 0);
    K.deel('zuil', this.zuil);
    this.giek = groep(this.zuil, k.schouder[0], 0, k.schouder[1]);
    K.deel('giek', this.giek);
    this.arm = groep(this.giek, k.giek, 0, 0);
    K.deel('arm', this.arm);
    this.schuif = groep(this.arm, 0, 0, 0);
    K.deel('schuif', this.schuif);
    this.top = groep(this.schuif, k.arm, 0, 0);
    K.anker = this.arm;
    // cilinders: aan twee kanten een oog, ze wijzen altijd naar elkaar
    this.cil = [
      [this.zuil, k.laag[0], this.giek, k.laag[1], 1.2],
      [this.giek, k.hoog[0], this.arm, k.hoog[1], 0.8],
    ].map(([a, pa, b, pb, maat]) => {
      const van = groep(a, pa[0], 0, pa[1]),
        tot = groep(b, pb[0], 0, pb[1]),
        c = new T.Group(),
        s = new T.Group();
      c.scale.z = s.scale.z = maat;
      van.add(c);
      tot.add(s);
      K.deel('cilinder', c);
      K.deel('stang', s);
      return { van, tot, c, s };
    });
    // de klauw hangt recht naar beneden en is een eigen stuk, want hij beweegt anders dan de arm
    G.deel('kop');
    this.klauwen = [1, -1].map((s) => {
      const g = groep(G.g, k.klauw[0] * s, 0, k.klauw[1]),
        h = new T.Group();
      if (s < 0) g.rotation.y = Math.PI;
      g.add(h);
      G.deel('klauw', h);
      return h;
    });
  }
  toon(a) {
    this.zichtbaar = a;
    for (const s of this.stukken) s.toon(a);
    this.sch.visible = a;
  }
  set sprong(a) {
    if (a) for (const s of this.stukken) s.sprong = true;
  }
  get x() {
    return this.kar.q.x;
  }
  get z() {
    return this.kar.q.z;
  }
  get kijk() {
    return this.kar.q.kijk;
  }
  /** plek op de wagen naar de wereld: v = vooruit, l = naar links */
  uit(v, l) {
    const s = Math.sin(this.kijk),
      c = Math.cos(this.kijk);
    return [this.x - s * v - c * l, this.z - c * v + s * l];
  }
  /** en terug: hoeveel vooruit en naar links ligt dit punt */
  in(x, z) {
    const s = Math.sin(this.kijk),
      c = Math.cos(this.kijk),
      dx = x - this.x,
      dz = z - this.z;
    return [-s * dx - c * dz, -c * dx + s * dz];
  }
  /** naar een nieuwe plek; hoeveel hij daarbij rolt telt mee voor de wielen */
  verzet(p) {
    const { q } = this.kar,
      weg = -(p.x - q.x) * Math.sin(p.kijk) - (p.z - q.z) * Math.cos(p.kijk);
    Object.assign(q, p);
    this.h = this.M.ophoging?.(p.x, p.z, this.h) || 0;
    this.gerold = (this.gerold || 0) + weg;
  }
  // ---- kraan ----
  /** stand van de kraan boven een punt in de wereld; op = hoogte van de top van de arm */
  boven(x, z, kijk, op) {
    const [v, l] = this.in(x, z);
    return this.stand(v, l, kijk - this.kijk, op);
  }
  stand(v, l, kijk, op) {
    const f = v - this.model.kraan.x,
      om = Math.atan2(l, f);
    // een baal heeft twee gelijke kanten, dus de kop draait nooit verder dan een kwartslag
    let draai = (kijk - om) % Math.PI;
    if (draai > Math.PI / 2) draai -= Math.PI;
    if (draai < -Math.PI / 2) draai += Math.PI;
    return { om, uit: Math.hypot(l, f), op, draai };
  }
  /** kan de kraan daar iets pakken? geeft hoe ver het is, of niets */
  reikt(x, z) {
    const { om, uit } = this.boven(x, z, 0, 0);
    // recht voor de zuil staat de trekker
    return uit > 1.25 && uit < this.kraan.bereik && Math.abs(om) > 0.62 ? uit : null;
  }
  // ---- kiepen ----
  /** de vloer en het hek van opzij gezien: punten [achteruit vanaf de assen, hoogte], van voor naar achter */
  get vloer() {
    const [bx, bz, bodem] = this.model.bed,
      [hx, hz] = this.model.hek,
      s = Math.sin(this.kiep),
      c = Math.cos(this.kiep),
      punt = (x, z) => [-(bx + (x - bx) * c - (z - bz) * s), bz + (x - bx) * s + (z - bz) * c],
      // het opengeklapte hek, gemeten in de stand van de vloer
      a = this.open * OPEN,
      eind = punt(hx - Math.sin(a) * OPRIT, hz + Math.cos(a) * OPRIT);
    return [punt(2.9, bodem), punt(hx, bodem), eind];
  }
  // ---- een beeld verder ----
  tik(dt) {
    const uit = this.kraan.bezig || !this.kraan.rust,
      was = this.kiep;
    // de poten staan ook uit als de wagen los staat, anders valt hij voorover
    this.poot = naar(this.poot, (uit || !this.trekker) && Math.abs(this.v) < 0.3 ? 1 : 0, dt * 1.6);
    this.kraan.tik(dt);
    // eerst de kraan opzij en het hek open, dan pas omhoog; terug andersom
    if (this.wilKiep && this.kraan.rust) {
      this.open = naar(this.open, 1, dt * 1.5);
      if (this.open === 1) this.kiep = naar(this.kiep, SCHUIN, dt * 0.2);
    } else {
      this.kiep = naar(this.kiep, 0, dt * 0.3);
      if (this.kiep < 0.05) this.open = naar(this.open, 0, dt * 1.5);
    }
    // hoe hard de pomp werkt, voor het geluid en het toerental van de trekker
    const { v } = this.kraan;
    this.werkt = Math.min(
      1,
      Math.abs(v.om) * 0.5 + (Math.abs(v.uit) + Math.abs(v.op)) * 0.35 + (this.kiep > was ? 1 : 0),
    );
  }
  /** alles op zijn plek zetten om te tekenen */
  plaats() {
    const { W, K, G, M, kraan, model } = this,
      { p } = kraan,
      [hx, hz] = this.kar.oog(),
      y = M.ophoging?.(this.x, this.z, this.h) || 0,
      yh = M.ophoging?.(hx, hz, this.h) || 0,
      k = knik(model.kraan, p.uit, p.op);
    for (const w of this.wielen) w.m.rotation.x = (w.m.rotation.x + w.k * (this.gerold || 0)) % (2 * Math.PI);
    this.gerold = 0;
    this.bed.rotation.x = this.kiep;
    this.hek.rotation.x = this.open * OPEN;
    for (const q of this.poten) q.position.y = -0.055 + (1 - this.poot) * 0.42;
    this.p.set(this.x, y, this.z);
    this.q.setFromEuler(this.e.set(Math.atan2(yh - y, this.kar.lang), this.kijk, 0));
    W.zet(this.p, this.q);
    this.zuil.rotation.y = p.om;
    this.giek.rotation.x = k.giek;
    this.arm.rotation.x = k.arm;
    this.schuif.position.z = -k.schuif;
    K.g.position.copy(this.p);
    K.g.quaternion.copy(this.q);
    K.g.updateMatrixWorld(true);
    // de cilinders tussen hun ogen richten
    const a = (this.a ||= new T.Vector3());
    for (const c of this.cil) {
      c.van.worldToLocal(a.setFromMatrixPosition(c.tot.matrixWorld));
      c.c.rotation.x = Math.atan2(a.y, -a.z);
      c.tot.worldToLocal(a.setFromMatrixPosition(c.van.matrixWorld));
      c.s.rotation.x = Math.atan2(a.y, -a.z);
    }
    K.zet(this.p, this.q);
    a.setFromMatrixPosition(this.top.matrixWorld);
    const [zu, zd] = kraan.zwaai;
    for (const h of this.klauwen) h.rotation.x = p.open * 0.42;
    G.zet(a, this.q.setFromEuler(this.e.set(zu, this.kijk + p.om, zd)).multiply(this.r(p.draai)));
    // remlicht en richting zoals de trekker
    const t = this.trekker?.U.uLamp.value;
    W.U.uLamp.value.set(0, this.trekker ? 0.35 : 0, this.trekker && this.v > 0.4 && this.rem ? 1 : 0, 0);
    if (t) for (const s of this.stukken) s.U.uKubus.value = this.trekker.U.uKubus.value;
  }
  r(hoek) {
    return (this.qr ||= new T.Quaternion()).setFromAxisAngle((this.as ||= new T.Vector3(0, 1, 0)), hoek);
  }
  /** waar een baal op vak i ligt; straal = halve dikte */
  vak(i, straal, uit) {
    const [bx, bz, bodem] = this.model.bed,
      [x, y] = this.model.vakken[i];
    return uit.makeTranslation(-y, bodem + straal - bz, -(x - bx)).premultiply(this.bed.matrixWorld);
  }
  /** en waar een baal in de klauw hangt */
  greep(uit) {
    return uit.makeTranslation(0, -this.model.kraan.hart, 0).premultiply(this.G.g.matrixWorld);
  }
  // ---- wat de motor van alles wat beweegt wil weten ----
  bij(oog, f) {
    const d = Math.hypot(oog.x - this.x, oog.z - this.z, oog.y);
    for (const s of this.stukken) s.g.visible = this.zichtbaar && d < (this.ver || 900) * f;
  }
  dingen() {
    return this.zichtbaar ? this.stukken.map((s) => [s.nr, s.nu, s.vorig]) : [];
  }
  /** staat de wagen hier? voor de trekker waar hij aan hangt niet, die draait eromheen */
  raak(x, z, h, zelf) {
    if (!this.zichtbaar || Math.abs((h || 0) - this.h) > 2 || zelf === this || (zelf && zelf === this.trekker))
      return null;
    if ((x - this.x) ** 2 + (z - this.z) ** 2 > 28) return null;
    const [v, l] = this.in(x, z),
      o = Math.abs(l);
    return (v > -2.4 && v < 3.75 && o < 1.22) || (v > 3 && v < 4.95 && o < 0.3) ? this : null;
  }
  /** hoe ver de vloer omhoog staat, 0 tot 1 */
  get gekiept() {
    return this.kiep / SCHUIN;
  }
  get rustig() {
    return this.kraan.rust && !this.wilKiep && this.kiep === 0;
  }
}
