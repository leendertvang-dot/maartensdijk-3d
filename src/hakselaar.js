// De zelfrijdende maïshakselaar: het model met alles wat eraan beweegt. Hij rijdt nog niet zelf en staat nog nergens in het
// dorp: boerderijmissie 2 stuurt hem. Zet per beeld de standen hieronder en roep dan tik() aan.
import * as T from 'three';
import { groep } from './maaier.js';
import { Voertuig } from './voertuig.js';

const klem = (v, a, b) => Math.max(a, Math.min(b, v)),
  naar = (v, doel, stap) => v + klem(doel - v, -stap, stap),
  hoekje = (a) => Math.atan2(Math.sin(a), Math.cos(a)),
  OP = 0.42, // zo ver kantelt de maïsbek omhoog, in radialen
  PIJP = 1.95, // verder draait de uitwerppijp niet, naar links en naar rechts
  NR = 19; // er is geen eigen bewegingsnummer meer vrij, zie AGENTS.md

export class Hakselaar {
  /** model uit hakselaar.bin */
  constructor(M, model, nr = NR) {
    Object.assign(this, { M, model, nr });
    this.soort = 'hakselaar';
    this.x = this.z = this.kijk = this.h = 0;
    this.v = 0; // m/s vooruit, voor de lampen en het verkeer
    // ---- de standen: `wil` is waar het heen gaat, de rest is hoe het nu staat ----
    this.wil = { pijp: 0, klep: 0.3, laag: 0, toeren: 0, stuur: 0 };
    this.pijp = 0; // 0 = naar achteren, plus = naar links, min = naar rechts, in radialen
    this.klep = 0.3; // 0 = ver weg spuiten, 1 = recht omlaag
    this.laag = 0; // de maïsbek: 0 = opgetild, 1 = vlak boven de grond
    this.toeren = 0; // trommels en messen, 0 tot 1
    this.stuur = 0; // van de achterwielen, plus = hij gaat naar links
    this.draai = this.gerold = 0;
    this.p = new T.Vector3();
    this.q = new T.Quaternion();
    this.e = new T.Euler(0, 0, 0, 'YXZ');
    this.sch = new T.Group();
    M.sch?.add(this.sch);
    this.bouw();
    this.toon(false);
  }
  bouw() {
    const { M, model } = this,
      { wielen, voet, eind, ophang, trommels, stuur, stuurhoek } = model,
      W = (this.W = new Voertuig(M, model, this.nr));
    M.voertuigen.add(W.g);
    this.sch.add(W.sch);
    W.U.uLak.value.set(0.02, 0.14, 0.17); // blauwgroen
    W.U.uLak2.value.set(0.62, 0.6, 0.54);
    W.deel('hakselaar');
    this.G = {
      pijp: groep(W.g, voet[0], 0, voet[1]),
      bek: groep(W.g, ophang[0], 0, ophang[1]),
    };
    W.deel('pijp', this.G.pijp);
    this.G.klep = groep(this.G.pijp, eind[0], 0, eind[1]);
    W.deel('uitwerpklep', this.G.klep);
    W.deel('bek', this.G.bek);
    this.trommels = trommels.map(([x, y], i) => {
      const g = groep(this.G.bek, x, y, 0);
      W.deel('trommel', g);
      return { g, kant: y > 0 ? 1 : -1, voor: i * 0.4 };
    });
    // het stuur staat schuin op zijn kolom
    const kolom = groep(W.g, ...stuur);
    kolom.rotation.x = stuurhoek;
    this.G.stuur = new T.Group();
    kolom.add(this.G.stuur);
    W.deel('stuur', this.G.stuur);
    this.wielen = ['voor', 'achter'].flatMap((naam) => {
      const [x, y, r] = wielen[naam];
      return [1, -1].map((s) => {
        const g = groep(W.g, x, y * s, r),
          k = new T.Group();
        if (s < 0) k.rotation.y = Math.PI;
        g.add(k);
        return { g, m: W.deel(naam + 'wiel', k), k: -s / r, stuurt: naam === 'achter' };
      });
    });
    W.deel('glas');
  }
  toon(a) {
    this.zichtbaar = a;
    this.W.toon(a);
    this.sch.visible = a;
  }
  /** naar een plek { x, z, kijk }; de wielen rollen mee */
  verzet(p) {
    this.gerold += -(p.x - this.x) * Math.sin(p.kijk) - (p.z - this.z) * Math.cos(p.kijk);
    Object.assign(this, p);
    this.h = this.M.ophoging?.(p.x, p.z, this.h) || 0;
  }
  /** plek op de machine naar de wereld: v = vooruit, l = naar links */
  uit(v, l) {
    const s = Math.sin(this.kijk),
      c = Math.cos(this.kijk);
    return [this.x - s * v - c * l, this.z - c * v + s * l];
  }
  /** de lijn waar de maïs verdwijnt: [linker eind, rechter eind] */
  get messen() {
    const v = this.model.ophang[0] + 1.1,
      h = this.model.breed / 2;
    return [this.uit(v, h), this.uit(v, -h)];
  }
  /** haalt hij nu maïs van het land? */
  get haalt() {
    return this.laag === 1 && this.toeren > 0.7;
  }
  /** waar het haksel uit de pijp komt en waar het heen gaat: { plek: [x, y, z], heen: [x, y, z] } */
  get straal() {
    const { voet, eind } = this.model,
      s = Math.sin(this.pijp),
      c = Math.cos(this.pijp),
      // de pijp wijst naar achteren; draait hij, dan gaat het eind naar links
      ver = -eind[0] + 0.3,
      [x, z] = this.uit(voet[0] - c * ver, s * ver),
      [nx, nz] = this.uit(voet[0] - c * (ver + 1), s * (ver + 1)),
      omlaag = 0.35 + this.klep * 0.95;
    return {
      plek: [x, this.h + voet[1] + eind[1] - 0.12, z],
      heen: [(nx - x) * Math.cos(omlaag), -Math.sin(omlaag), (nz - z) * Math.cos(omlaag)],
    };
  }
  /** laat de pijp naar deze plek wijzen; geeft of hij zo ver kan draaien */
  richt(x, z) {
    const [vx, vz] = this.uit(this.model.voet[0], 0),
      dx = x - vx,
      dz = z - vz,
      s = Math.sin(this.kijk),
      c = Math.cos(this.kijk),
      hoek = hoekje(Math.atan2(-c * dx + s * dz, s * dx + c * dz));
    this.wil.pijp = klem(hoek, -PIJP, PIJP);
    return Math.abs(hoek) <= PIJP;
  }
  tik(dt) {
    if (!this.zichtbaar) return;
    const { wil } = this;
    this.pijp = naar(this.pijp, klem(wil.pijp, -PIJP, PIJP), dt * 0.7);
    this.klep = naar(this.klep, klem(wil.klep, 0, 1), dt * 0.9);
    this.laag = naar(this.laag, wil.laag, dt / 1.8);
    this.toeren = naar(this.toeren, wil.toeren, dt / (wil.toeren ? 1.6 : 3));
    this.stuur = naar(this.stuur, wil.stuur, dt * 0.9);
    this.draai = (this.draai + this.toeren * dt * 5) % (Math.PI * 2);
    this.plaats();
  }
  /** alles op zijn plek zetten om te tekenen */
  plaats() {
    const { W, G, M } = this,
      as = this.model.wielen.achter[0],
      [ax, az] = this.uit(as, 0),
      y = M.ophoging?.(this.x, this.z, this.h) || 0,
      ya = M.ophoging?.(ax, az, this.h) || 0;
    G.pijp.rotation.y = -this.pijp;
    G.klep.rotation.x = this.klep * 0.75;
    G.bek.rotation.x = (1 - this.laag) * OP;
    for (const t of this.trommels) t.g.rotation.y = t.kant * (this.draai + t.voor);
    G.stuur.rotation.y = this.stuur * 4;
    for (const w of this.wielen) {
      if (w.stuurt) w.g.rotation.y = -this.stuur;
      w.m.rotation.x = (w.m.rotation.x + w.k * this.gerold) % (2 * Math.PI);
    }
    this.gerold = 0;
    this.p.set(this.x, y, this.z);
    this.q.setFromEuler(this.e.set(Math.atan2(y - ya, -as), this.kijk, 0));
    W.zet(this.p, this.q);
    this.vers = true;
    const werkt = this.toeren > 0.1;
    W.U.uLamp.value.set(werkt ? 1 : 0, 0.35, 0, werkt ? 1 : 0);
  }
  set sprong(a) {
    if (a) this.W.sprong = true;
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
    const [x, z] = this.uit(-1.4, 0);
    return [x, this.M.ophoging?.(x, z, this.h) || 0, z, this.kijk, 1.4, 2.9, 0.6, 0.7];
  }
  /** staat hij hier? de romp, en vooraan de brede maïsbek */
  raak(x, z, h, zelf) {
    if (!this.zichtbaar || zelf === this || Math.abs((h || 0) - this.h) > 2) return null;
    const { achter, voor, breed, ophang } = this.model,
      dx = x - this.x,
      dz = z - this.z,
      s = Math.sin(this.kijk),
      c = Math.cos(this.kijk),
      v = -s * dx - c * dz,
      l = Math.abs(-c * dx + s * dz);
    return v > achter && v < voor && l < (v > ophang[0] ? breed / 2 + 0.1 : 1.52) ? this : null;
  }
  /** voor het verkeer */
  hindernis() {
    if (!this.zichtbaar) return [];
    const { achter, voor, breed } = this.model,
      [x, z] = this.uit((achter + voor) / 2, 0),
      { v } = this;
    return [
      { x, z, vx: -Math.sin(this.kijk) * v, vz: -Math.cos(this.kijk) * v, maat: [voor - achter, breed + 0.2, 3.8] },
    ];
  }
}
