// Parachutespringen: vrije val, doek open, sturen en landen. Volgt dezelfde afspraken als de andere voertuigen in rit.js.
import * as T from 'three';
import { Voertuig, stofNr } from './voertuig.js';
import { inStappen } from './stappen.js';
import { Lijnen, alsModel, doek, verf } from './valscherm.js';

const G = 9.81,
  VAL = 52, // eindsnelheid op je buik, in m/s; met het hoofd omlaag gaat het harder
  DUIK = 16,
  GLIJ = 13, // zoveel kom je in de vrije val per seconde vooruit
  OPEN = 1.9, // zo lang duurt het voor het doek vol lucht staat
  VOORUIT = 9.2, // onder het doek
  ZAK = 4.7,
  UITLOOP = 2.3, // na de landing: het doek zakt in elkaar, dan loop je weer
  OP_DAK = 4; // langer glijd je niet over een dak
export const LAAGSTE = 60; // lager kan het doek niet meer op tijd open
const klem = (v, a, b) => Math.max(a, Math.min(b, v)),
  naar = (dt, k) => 1 - Math.exp(-dt * k),
  zacht = (t) => t * t * (3 - 2 * t),
  meng = (a, b, t) => a + (b - a) * t;

export class Springer extends Voertuig {
  /** model = de pop uit speler.bin, nr voor de bewegingsvector */
  constructor(M, model, nr = 45) {
    super(M, model, nr);
    this.soort = 'parachute';
    this.lucht = true;
    this.spiegelt = false;
    this.voet = [0.25, 0.25];
    this.pos = new T.Vector3();
    this.v = new T.Vector3();
    this.midden = new T.Vector3();
    this.in = { v: 0, z: 0, d: 0, h: 0 };
    this.kijk = this.rol = this.neig = this.draai = 0;
    this.toeren = 0; // rit.js zet dit bij elk vliegend ding
    this.staat = true;
    this.fase = 'grond'; // val, open, zweef, grond
    this.bouw(model);
    this.toon(false);
  }
  bouw(model) {
    const { U } = this,
      o = {},
      groep = (x, y, z, ouder) => {
        const g = new T.Group();
        g.position.set(-y, z, -x);
        ouder.add(g);
        return g;
      };
    U.uLak.value.set(0.025, 0.05, 0.13); // springpak
    U.uLak2.value.set(0.035, 0.037, 0.045);
    verf(U);
    // armen en benen zijn bij de voetballer bloot, hier zit het pak eroverheen
    const pak = this.mat.clone();
    pak.uniforms = { ...U, uMa: { value: U.uMa.value.slice() }, uMb: { value: U.uMb.value.slice() } };
    pak.uniforms.uMa.value[model.huid] = U.uMa.value[stofNr('jas')];
    pak.uniforms.uMb.value[model.huid] = U.uMb.value[stofNr('jas')];
    o.mat = pak;
    // het lijf draait om de heup: plat in de val, rechtop onder het doek
    this.heup = model.heup[2];
    this.lijf = new T.Group();
    this.g.add(this.lijf);
    this.deel('romp', this.lijf);
    this.hoofd = new T.Group();
    this.lijf.add(this.hoofd);
    this.deel('hoofd0', this.hoofd);
    this.been = [1, -1].map((k) => {
      const h = groep(0, model.heup[1] * k, 0, this.lijf),
        n = groep(0, 0, -model.dij, h);
      this.deel('dij', h, o);
      this.deel('scheen', n, o);
      return { k, h, n };
    });
    this.schouderHoog = model.schouder[2] - model.heup[2];
    this.arm = [1, -1].map((k) => {
      const h = groep(0, model.schouder[1] * k, this.schouderHoog, this.lijf),
        n = groep(0, 0, -model.boven, h);
      this.deel('bovenarm', h, o);
      this.deel('onderarm', n, o);
      return { k, h, n };
    });
    const los = (g, stof, ouder) => {
      const naam = 'los' + Object.keys(model.delen).length;
      model.delen[naam] = alsModel(g, stof, 0.9);
      const m = this.deel(naam, ouder);
      delete model.delen[naam];
      return m;
    };
    // helm met een donkere bril, en de rugzak
    const helm = new T.SphereGeometry(0.135, 18, 12, 0, Math.PI * 2, 0, 1.75);
    helm.rotateX(0.3);
    helm.translate(0, 0.765, 0.005);
    los(helm, 'pianolak', this.hoofd);
    const bril = new T.CylinderGeometry(0.108, 0.104, 0.055, 16, 1, false, Math.PI - 1.05, 2.1);
    bril.translate(0, 0.755, -0.012);
    los(bril, 'chroom', this.hoofd);
    const zak = new T.CapsuleGeometry(0.13, 0.24, 4, 12);
    zak.scale(1.15, 1, 0.75);
    zak.translate(0, 0.31, 0.17);
    los(zak, 'kunststof', this.lijf);
    for (const s of [-1, 1]) {
      const riem = new T.TorusGeometry(0.2, 0.016, 6, 20);
      riem.rotateY(Math.PI / 2);
      riem.scale(1.4, 1.15, 0.72);
      riem.translate(0.11 * s, 0.32, 0.01);
      los(riem, 'kunststof', this.lijf);
    }
    this.kap = new T.Group();
    this.g.add(this.kap);
    for (const [g] of doek()) {
      model.delen.doek = g;
      this.deel('doek', this.kap);
    }
    delete model.delen.doek;
    this.lijnen = new Lijnen(this.M, this.nr);
    this.g.add(this.lijnen.m);
    const twee = () => [new T.Vector3(), new T.Vector3()];
    this.lus = { voor: twee(), achter: twee(), hand: twee(), schouder: twee() };
    this.p = new T.Vector3();
    this.q = new T.Quaternion();
    this.e = new T.Euler(0, 0, 0, 'YXZ');
  }
  /** eruit springen: plek en snelheid in de wereld */
  spring(x, y, z, v, kijk) {
    this.pos.set(x, y, z);
    this.v.copy(v);
    this.kijk = kijk;
    this.rol = this.neig = this.draai = 0;
    this.fase = 'val';
    this.staat = false;
    this.af = false; // klaar, je kunt weer lopen
    this.t = this.tijd = this.open = this.rem = this.glijT = this.plat = this.buig = 0;
    this.kracht = 1; // zoveel remkracht zit er nog in het doek
    this.los = false; // eerst de knop loslaten waarmee je nog aan het stijgen was
    this.landing = null;
    this.sprong = true;
    for (const k in this.in) this.in[k] = 0;
    this.toon(true);
    this.plaats(0);
  }
  /** aan het koord trekken */
  trek() {
    if (this.fase !== 'val') return false;
    this.fase = 'open';
    this.t = 0;
    this.opEffect?.('parachute');
    return true;
  }
  get x() {
    return this.pos.x;
  }
  get z() {
    return this.pos.z;
  }
  /** ook omlaag, want daar gaat het om */
  get snelheid() {
    return this.staat ? 0 : this.v.length();
  }
  get boven() {
    return this.pos.y - this.bodem(this.pos.x, this.pos.z);
  }
  /** van hoe ver en hoe hoog de camera kijkt; onder het doek moet dat er helemaal op */
  get beeld() {
    const o = zacht(this.open);
    return {
      ver: 5.5 + 9.5 * o,
      op: 0.4 + 0.4 * o,
      ruim: 3,
      boven: 38,
      langs: 4 + 4.5 * o,
      neer: -0.62 + 0.36 * o,
      voor: 1 + 2 * o,
    };
  }
  get breedte() {
    return 1.8 + 5.4 * this.open;
  }
  /** plek en kijkhoogte van je eigen ogen, voor de camera */
  ogen() {
    this.lijf.localToWorld(this.p.set(0, 0.76, -0.16));
    return { x: this.p.x, y: this.p.y, z: this.p.z, hoogte: meng(-0.85, -0.3, zacht(this.open)), rol: this.rol * 0.5 };
  }
  /** wat je zelf ziet: door je eigen ogen zit je eigen hoofd in de weg */
  binnenin(a) {
    this.hoofd.visible = !a;
  }
  bodem(x, z) {
    const d = this.M.dakhoogte(x, z);
    return d > 0.9 ? d : this.M.ophoging(x, z);
  }
  tik(dt) {
    inStappen(dt, (h) => this.stap(h));
    this.plaats(dt);
  }
  /** aan de rand van het dorp waait de wind je terug, want daarbuiten kun je niet lopen */
  wind() {
    const [x0, y0, x1, y1] = this.M.I.rand,
      duw = (p, a, b) => klem((a + 70 - p) * 0.3, 0, 18) - klem((p - b + 70) * 0.3, 0, 18);
    return [duw(this.pos.x, x0, x1), duw(this.pos.z, -y1, -y0)];
  }
  stap(dt) {
    const { v, pos, in: i } = this;
    this.t += dt;
    this.tijd += dt;
    if (this.fase === 'grond') {
      if (this.staat) {
        if (this.t > UITLOOP) this.af = true;
        return;
      }
      this.fase = 'zweef'; // via de kaart weer opgetild
    }
    if (i.h <= 0) this.los = true;
    const s = Math.sin(this.kijk),
      c = Math.cos(this.kijk),
      [wx, wz] = this.wind();
    if (this.fase === 'val') {
      // gaat vanzelf open als het moet, ook als je niets doet
      if ((i.h > 0 && this.los) || this.boven < 46 + Math.max(0, -v.y) * 1.8) this.trek();
      this.draai += (-i.d * 1.3 - this.draai) * naar(dt, 3);
      this.buig += (klem(i.v, -0.6, 1) - this.buig) * naar(dt, 2.2);
      // de lucht remt evenredig met de snelheid in het kwadraat; schuin liggen geeft vaart vooruit
      const eind = VAL + DUIK * this.buig,
        glij = GLIJ * this.buig * Math.min(1, Math.max(0, -v.y) / 30),
        rx = v.x - wx + s * glij,
        rz = v.z - wz + c * glij,
        k = (G / (eind * eind)) * Math.hypot(rx, v.y, rz);
      v.x -= k * rx * dt;
      v.z -= k * rz * dt;
      v.y -= (G + k * v.y) * dt;
      this.rol += (klem(this.draai * 0.35, -0.5, 0.5) - this.rol) * naar(dt, 4);
    } else {
      if (this.fase === 'open') {
        this.open = klem(this.t / OPEN, 0, 1);
        if (this.open === 1) this.fase = 'zweef';
      }
      const vol = zacht(this.open),
        trek = klem(-i.v, 0, 1) * vol,
        duw = klem(i.v, 0, 1) * vol;
      this.buig += (0 - this.buig) * naar(dt, 2);
      this.rem += (trek - this.rem) * naar(dt, 5);
      // remmen vangt je even op, maar niet eindeloos: daarna zak je juist harder
      this.kracht = klem(this.kracht + (0.3 * (1 - this.rem) - 0.24 * this.rem) * dt, 0, 1);
      this.draai += (-i.d * 1.05 * vol - this.draai) * naar(dt, 2.2);
      const vaart = (VOORUIT + 3.2 * duw) * (1 - 0.62 * this.rem) * vol,
        vang = Math.min(1, this.kracht * 1.8),
        zak = ZAK + 2.6 * duw + 1.5 * Math.abs(this.draai) + this.rem * meng(1.1, -3.7, vang),
        k = this.fase === 'open' ? 0.35 + 2.3 * this.open : 2.4;
      v.x += (-s * vaart + wx - v.x) * naar(dt, k * 0.7);
      v.z += (-c * vaart + wz - v.z) * naar(dt, k * 0.7);
      v.y += (-zak - v.y) * naar(dt, k);
      // in de bocht zwaai je naar buiten, bij remmen naar voren
      this.rol += (klem(this.draai * 0.52, -0.6, 0.6) - this.rol) * naar(dt, 2.6);
      this.neig += (0.2 * this.rem - 0.14 * duw - this.neig) * naar(dt, 2.6);
    }
    this.kijk += this.draai * dt;
    this.beweeg(dt);
  }
  /** verplaatsen; tegen een muur zak je er langs, op een dak glijd je door tot over de rand */
  beweeg(dt) {
    const { pos, v } = this,
      stoep = pos.y + 0.7,
      X = pos.x + v.x * dt,
      Z = pos.z + v.z * dt;
    if (this.bodem(X, Z) <= stoep) {
      pos.x = X;
      pos.z = Z;
    } else if (this.bodem(X, pos.z) <= stoep) {
      pos.x = X;
      v.z *= 0.3;
    } else if (this.bodem(pos.x, Z) <= stoep) {
      pos.z = Z;
      v.x *= 0.3;
    } else {
      v.x *= -0.2;
      v.z *= -0.2;
    }
    pos.y += v.y * dt;
    const grond = this.bodem(pos.x, pos.z);
    if (pos.y > grond) return;
    const klap = -v.y;
    pos.y = grond;
    if (this.M.dakhoogte(pos.x, pos.z) > 0.9 && (this.glijT += dt) < OP_DAK) {
      if (klap > 1) this.opStoot?.(klem(klap / 30, 0.08, 0.5));
      v.y = 0;
      return;
    }
    this.landing = klap < 2.7 ? 'zacht' : klap < 6.4 ? 'gewoon' : 'hard';
    this.staat = true;
    this.fase = 'grond';
    this.open = 1;
    this.t = 0;
    v.set(0, 0, 0);
    this.draai = 0;
    this.opStoot?.(klem(klap / 22, 0.06, 0.6));
    this.opGeland?.();
  }
  /** houding van het lijf, het doek en de lijnen */
  plaats(dt) {
    const o = zacht(this.open),
      vlak = 1 - zacht(klem(this.open * 1.7, 0, 1)),
      neer = this.staat ? zacht(klem(this.t / 0.5, 0, 1)) : 0,
      { rem } = this,
      stuur = klem(-this.draai / 1.05, -1, 1) * o,
      // vlak voor de landing gaan de benen naar voren
      laag = this.staat ? 0 : o * klem(1 - this.boven / 9, 0, 1),
      tril = vlak * (this.staat ? 0 : 1),
      w = (f, a) => Math.sin(this.tijd * f + a) * tril;
    this.lijf.position.y = this.heup - 0.16 * neer * (1 - klem((this.t - 0.7) / 0.6, 0, 1));
    this.lijf.rotation.set(
      vlak * (-1.42 - 0.62 * this.buig + 0.04 * w(5.1, 0)) + (1 - vlak) * (0.1 - 0.2 * neer),
      0,
      0.03 * w(3.7, 1),
    );
    this.hoofd.rotation.x = 0.35 * vlak;
    for (const { k, h, n } of this.been) {
      const loop = 0.06 * Math.sin(this.tijd * 1.7 + k) * o * (1 - neer);
      h.rotation.set(
        meng(-0.18 + 0.05 * w(9, k), 0.22 + 0.45 * laag + loop, 1 - vlak) * (1 - neer) +
          0.45 * neer * (k > 0 ? 1 : 0.4),
        0,
        -k * meng(0.34 - 0.2 * Math.max(0, this.buig), 0.07, 1 - vlak),
      );
      n.rotation.x = meng(-1.0 + 0.45 * Math.max(0, this.buig) + 0.06 * w(11, k), -0.42 + 0.15 * laag, 1 - vlak);
    }
    for (const { k, h, n } of this.arm) {
      // hand omlaag aan de kant waar je heen stuurt; k = 1 is links
      const trek = klem(rem + Math.max(0, -stuur * k), 0, 1),
        duik = Math.max(0, this.buig),
        a = meng(2.95, 1.35, trek) * (1 - 0.72 * neer);
      h.rotation.set((1 - vlak) * a, 0, -k * meng(1.5 - 1.15 * duik + 0.05 * w(8, k), 0.12 + 0.18 * trek, 1 - vlak));
      n.rotation.set((1 - vlak) * meng(0.25, 1.5, trek), 0, -k * vlak * (1.25 - 1.2 * duik));
    }
    // het doek trekt zich uit de rugzak: eerst de lijnen strak, dan vult het zich
    const strak = zacht(klem(this.open / 0.4, 0, 1)),
      vul = zacht(klem((this.open - 0.25) / 0.75, 0, 1)),
      adem = 1 + 0.012 * Math.sin(this.tijd * 6.3) * o,
      zakt = this.staat ? klem(this.t / UITLOOP, 0, 1) : 0,
      { kap } = this;
    kap.visible = this.lijnen.m.visible = this.open > 0;
    kap.scale.set(
      Math.max(0.01, (0.1 + 0.9 * vul) * adem * (1 - 0.25 * zakt)),
      Math.max(0.01, strak * (0.92 + 0.08 * vul)),
      Math.max(0.01, (0.2 + 0.8 * vul) * (1 - 0.35 * zakt)),
    );
    kap.position.set(0, this.schouderHoog, 0).applyEuler(this.lijf.rotation).add(this.lijf.position);
    kap.position.y -= 1.05 * zakt;
    // na de landing valt het voor je neer; het doek stuurt iets eerder de bocht in dan jij
    kap.rotation.set(-0.06 - 1.42 * zacht(zakt), 0, stuur * -0.1);
    this.e.set(this.neig * o, this.kijk, this.rol * (this.staat ? 1 - neer : 1));
    if (this.staat) this.e.x *= 1 - neer;
    this.zet(this.pos, this.q.setFromEuler(this.e));
    this.midden
      .set(0, this.heup + 3.1 * o, 0)
      .applyQuaternion(this.q)
      .add(this.pos);
    if (!kap.visible) return;
    const { lus } = this;
    for (const kant of [0, 1]) {
      const x = kant ? 0.17 : -0.17;
      this.lijf.localToWorld(lus.schouder[kant].set(x, this.schouderHoog + 0.03, 0.03));
      kap.localToWorld(lus.voor[kant].set(x * 1.35, 0.62, -0.09));
      kap.localToWorld(lus.achter[kant].set(x * 1.35, 0.62, 0.12));
      this.arm[kant].n.localToWorld(lus.hand[kant].set(0, -0.3, 0));
    }
    this.lijnen.zet(kap, lus);
  }
}
