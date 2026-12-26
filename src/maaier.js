// De schijvenmaaier achter de trekker: model, opzij draaien, zakken en optillen, en het gras dat eronder valt. Hoe hij
// meeloopt staat in kar.js, hoe het gras verandert in land.js. De knoppen staan in maaiklus.js.
import * as T from 'three';
import { Kar, rondom } from './kar.js';
import { inStappen } from './stappen.js';
import { Voertuig } from './voertuig.js';
import { Snippers } from './snippers.js';

const klem = (v, a, b) => Math.max(a, Math.min(b, v)),
  naar = (v, doel, stap) => v + klem(doel - v, -stap, stap),
  zacht = (t) => t * t * (3 - 2 * t),
  OPZIJ = 2.4, // zo ver rechts van de trekker maait hij: dan rijd je zelf over het gemaaide gras
  WEIDE = 4;

export const NR = 49, // nummer voor de bewegingsvector, zie beeld.js
  WERKTOP = 6.6; // harder rijdt de trekker niet tijdens het maaien, in m/s

/** groep op een plek van het voertuig: x vooruit, y links, z omhoog, zoals in bouw/maaier.py */
export const groep = (ouder, x, y, z) => {
  const g = new T.Group();
  g.position.set(-y, z, -x);
  ouder.add(g);
  return g;
};

export class Maaier {
  /** model uit maaier.bin, het wiel komt van de kipper uit trekker.bin; land = wat er te maaien valt */
  constructor(M, model, trekker, land, op = {}) {
    Object.assign(this, { M, model, land, op });
    this.trekker = null; // waar hij aan hangt
    this.wil = false; // moet hij maaien?
    this.inklap = false; // terug achter de trekker, ook op het weiland
    this.opzij = 0; // 0 = recht achter de trekker, 1 = helemaal opzij
    this.laag = 0; // 0 = opgetild, 1 = op de grond
    this.toeren = 0; // van de schijven, 0 tot 1
    this.poot = 1;
    this.werkt = this.zwaar = 0;
    this.gemaaid = 0; // vierkante meters, sinds het begin
    this.klemt = 0;
    this.gerold = 0;
    this.draai = 0;
    this.h = 0; // hoogte van de weg waar hij op staat, op een viaduct
    this.p = new T.Vector3();
    this.q = new T.Quaternion();
    this.e = new T.Euler(0, 0, 0, 'YXZ');
    this.sch = new T.Group();
    this.maak(model);
    this.kar = new Kar({
      lang: this.lang,
      omtrek: this.vorm,
      vast: (x, z) => M.vast(x, z, this.trekker?.h ?? this.h) || !!M.hinder(x, z, this.trekker || this),
    });
    this.bouw({ ...model, delen: { ...model.delen, karwiel: trekker.delen.karwiel } });
    this.toon(false);
  }
  /** wat bij de hark anders is, zie hark.js */
  maak(model) {
    const h = model.breed / 2 - 0.05;
    this.soort = 'maaier';
    this.nr = NR;
    this.midden = [0.6, 0]; // hiermee duw je balen weg: het midden en de halve maten
    this.half = [1.5, 1.05];
    this.vorm = rondom([
      [-h, -1.62],
      [h, -1.62],
      [h, 0.45],
      [-h, 0.45],
    ]);
  }
  bouw(model) {
    const { M } = this,
      { kop, arm, wiel, schijven, mes, poot } = model,
      W = (this.W = new Voertuig(M, model, NR));
    M.voertuigen.add(W.g);
    this.sch.add(W.sch);
    W.U.uLak.value.set(0.42, 0.035, 0.018);
    W.U.uLak2.value.set(0.05, 0.054, 0.058);
    this.romp = groep(W.g, 0, 0, 0); // schuift opzij
    this.bak = groep(this.romp, 0, 0, 0); // gaat op en neer
    W.deel('bak', this.bak);
    this.schijven = schijven.map((y, i) => {
      const g = groep(this.bak, mes, y, 0);
      g.rotation.y = i * 0.8;
      W.deel('schijf', g);
      return g;
    });
    this.dissel = groep(this.bak, kop[0], 0, kop[1]);
    W.deel('dissel', this.dissel);
    this.steun = groep(this.dissel, poot[0], poot[1], 0);
    W.deel('poot', this.steun);
    this.armen = [1, -1].map((s) => {
      const g = groep(this.bak, arm[0], s, arm[1]);
      W.deel('arm', g);
      return g;
    });
    this.wielen = [1, -1].map((s) => {
      const g = groep(this.romp, 0, wiel[0] * s, wiel[1]);
      if (s < 0) g.rotation.y = Math.PI;
      return { g, m: W.deel('karwiel', g), k: -s / wiel[1] };
    });
    if (M.sc) this.snippers = new Snippers(M);
  }
  // ---- maten die meebewegen ----
  /** zoveel meter staat hij naar rechts */
  get zij() {
    return zacht(this.opzij) * OPZIJ;
  }
  /** van de trekhaak tot de wielen: de dissel zelf wordt niet korter, dus schuin komt de maaier dichterbij */
  get lang() {
    return this.model.kop[0] + Math.sqrt(this.model.dissel ** 2 - this.zij ** 2);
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
  /** plek op de maaier naar de wereld: v = vooruit, l = naar links vanaf het midden van de kap */
  uit(v, l) {
    const s = Math.sin(this.kijk),
      c = Math.cos(this.kijk);
    l -= this.zij;
    return [this.x - s * v - c * l, this.z - c * v + s * l];
  }
  /** de lijn van de messen: [linker eind, rechter eind] */
  get messen() {
    const h = this.model.breed / 2;
    return [this.uit(this.model.mes, h), this.uit(this.model.mes, -h)];
  }
  /** staat hij beneden en draaien de messen? */
  get maait() {
    return !!this.trekker && this.laag === 1 && this.toeren > 0.7;
  }
  /** zo hard mag de trekker, zie boer.js */
  get hooguit() {
    return this.wil || this.laag > 0 ? WERKTOP : 0;
  }
  set sprong(a) {
    if (a) {
      this.W.sprong = true;
      this.was = null;
    }
  }
  toon(a) {
    this.zichtbaar = a;
    this.W.toon(a);
    this.sch.visible = a;
  }
  verzet(p) {
    const { q } = this.kar;
    this.gerold += -(p.x - q.x) * Math.sin(p.kijk) - (p.z - q.z) * Math.cos(p.kijk);
    Object.assign(q, p);
    this.h = this.M.ophoging?.(p.x, p.z, this.h) || 0;
  }
  /** aan- en afkoppelen */
  koppel(trekker) {
    const { M } = this;
    this.wil = this.inklap = false;
    this.was = null;
    if (trekker) {
      if (!this.zichtbaar) this.toon(true);
      // aankoppelen gaat altijd met de maaier recht achter de trekker
      this.zetOpzij(0);
      this.laag = 0;
      trekker.sch.add(this.sch);
      this.sprong = true;
    } else M.sch.add(this.sch);
    this.trekker = trekker;
    M.schp = null;
  }
  // ---- een beeld verder ----
  /** opzij draaien; de omtrek en de lengte tot de trekhaak gaan mee */
  zetOpzij(v) {
    this.opzij = v;
    const { zij } = this;
    this.kar.lang = this.lang;
    this.kar.omtrek = this.vorm.map(([a, b]) => [a + zij, b]);
  }
  /** een stukje opzij of terug; past het niet, dan blijft hij staan en geeft hij niets terug */
  schuif(doel, stap) {
    const { kar, opzij: was } = this;
    this.zetOpzij(naar(was, doel, stap));
    if (!this.trekker) return true;
    const p = kar.achter(...this.trekker.haak(), kar.q.kijk);
    if (kar.raakt(p).length) {
      this.zetOpzij(was);
      return false;
    }
    Object.assign(kar.q, p);
    return true;
  }
  beweeg(dt) {
    const t = this.trekker,
      // op het weiland blijft hij opzij, anders vouwt hij bij elke keer keren in en weer uit
      uit =
        this.wil || (!this.inklap && this.opzij > 0 && t && this.M.bodem(t.x, t.z, t.h) === WEIDE && Math.abs(t.v) < 9);
    let bezig = 0;
    if (this.laag > 0 && !this.wil) {
      this.laag = naar(this.laag, 0, dt / 1.3);
      bezig = 1;
    } else if (this.opzij !== (uit ? 1 : 0)) {
      if (this.schuif(uit ? 1 : 0, dt / 2.4)) {
        this.klemt = 0;
        bezig = 1;
      } else if ((this.klemt += dt) > 0.6 && this.wil) {
        this.wil = false;
        this.klemt = 0;
        this.op.zeg?.('geenplek');
      }
    } else if (this.wil && this.laag < 1) {
      this.laag = naar(this.laag, 1, dt / 1.3);
      bezig = 1;
    }
    this.toeren = naar(this.toeren, this.wil && this.opzij === 1 ? 1 : 0, dt / (this.wil ? 1.4 : 2.6));
    this.draai = (this.draai + this.toeren * dt * 47) % (Math.PI * 2);
    this.werkt = Math.max(bezig, this.toeren * 0.85);
  }
  /** van de vorige plek naar deze; geeft hoeveel er te doen was */
  werk(was, nu) {
    const m2 = this.land.maai(was, nu);
    if (m2) this.land.opWerk?.('maai', was, nu);
    return m2;
  }
  tik(dt) {
    if (!this.zichtbaar) return;
    const t = this.trekker;
    this.v = t ? t.v : 0;
    this.poot = naar(this.poot, t ? 0 : 1, dt * 1.6);
    // zonder draaiende trekker geen hydrauliek en geen aftakas
    if (t?.motor) inStappen(dt, (h) => this.beweeg(h));
    else {
      this.werkt = 0;
      this.toeren = naar(this.toeren, 0, dt / 2.6);
    }
    const nu = this.maait ? this.messen : null;
    let m2 = 0;
    if (nu && this.was) m2 = this.werk(this.was, nu);
    this.was = nu;
    this.gemaaid += m2;
    // hoe meer gras, hoe zwaarder hij trekt
    this.zwaar = naar(this.zwaar, m2 ? 0.75 : 0.15, dt * 1.5);
    this.plaats();
    this.snippers?.tik(dt, m2, this);
  }
  /** alles op zijn plek zetten om te tekenen */
  plaats() {
    const { W, M, model } = this,
      { kop, arm, wiel, dissel, haak, lift } = model,
      [hx, hz] = this.kar.oog(),
      y = M.ophoging?.(this.x, this.z, this.h) || 0,
      yh = M.ophoging?.(hx, hz, this.h) || 0,
      op = (1 - zacht(this.laag)) * lift,
      { zij } = this;
    this.romp.position.x = zij;
    this.bak.position.y = op;
    this.dissel.rotation.set(-Math.asin(klem(op / dissel, -1, 1)), Math.asin(zij / dissel), 0, 'YXZ');
    // de steunpoot staat met zijn voet op de grond, of zit opgetrokken
    this.steun.position.y = haak - kop[1] - 0.56 + 0.4 * (1 - this.poot);
    // de wielen blijven op de grond als de rest omhoog gaat
    const a = Math.asin(klem((arm[1] + op - wiel[1]) / arm[2], -1, 1));
    for (const g of this.armen) g.rotation.x = a;
    for (const w of this.wielen) {
      w.g.position.z = -(arm[0] - Math.cos(a) * arm[2]);
      w.m.rotation.x = (w.m.rotation.x + w.k * this.gerold) % (2 * Math.PI);
    }
    this.gerold = 0;
    this.schijven.forEach((g, i) => (g.rotation.y = (i % 2 ? -1 : 1) * this.draai + i * 0.8));
    this.p.set(this.x, y, this.z);
    this.q.setFromEuler(this.e.set(Math.atan2(yh - y, this.kar.lang), this.kijk, 0));
    W.zet(this.p, this.q);
    this.vers = true;
    this.lampen();
  }
  lampen() {
    const { W, trekker: t } = this;
    W.U.uLamp.value.set(0, t ? 0.35 : 0, t && t.in.rem > 0 && t.v > 0.4 ? 1 : 0, 0);
    if (t) W.U.uKubus.value = t.U.uKubus.value;
  }
  // ---- wat de motor van alles wat beweegt wil weten ----
  bij(oog, f) {
    this.W.g.visible = this.zichtbaar && Math.hypot(oog.x - this.x, oog.z - this.z, oog.y) < (this.ver || 900) * f;
  }
  dingen() {
    if (!this.vers) this.W.vorig.copy(this.W.nu);
    this.vers = false;
    return this.zichtbaar ? [[this.nr, this.W.nu, this.W.vorig]] : [];
  }
  /** donkere vlek op de grond eronder, zie baalbeeld.js */
  get vlek() {
    const [x, z] = this.uit(0.6, 0);
    return [x, this.M.ophoging?.(x, z, this.h) || 0, z, this.kijk, 1.4, 1.1, 0.7, 0.6];
  }
  /** staat de maaier hier? voor de trekker waar hij aan hangt niet */
  raak(x, z, h, zelf) {
    if (!this.zichtbaar || Math.abs((h || 0) - this.h) > 2 || zelf === this || (zelf && zelf === this.trekker))
      return null;
    const dx = x - this.x,
      dz = z - this.z;
    if (dx * dx + dz * dz > 42) return null;
    const s = Math.sin(this.kijk),
      c = Math.cos(this.kijk),
      v = -s * dx - c * dz,
      l = -c * dx + s * dz + this.zij;
    if (v > -1 && v < 1.7 && Math.abs(l) < 1.55) return this;
    // de dissel, van de kap naar de trekhaak
    const deel = (v - this.model.kop[0]) / (this.kar.lang - this.model.kop[0]);
    return deel > 0 && deel < 1 && Math.abs(l - this.zij * deel) < 0.25 ? this : null;
  }
  /** voor het verkeer */
  hindernis() {
    if (!this.zichtbaar) return [];
    const [x, z] = this.uit(1, 0),
      v = this.v || 0;
    return [{ x, z, vx: -Math.sin(this.kijk) * v, vz: -Math.cos(this.kijk) * v, maat: [4.4, 3, 1.4] }];
  }
}
