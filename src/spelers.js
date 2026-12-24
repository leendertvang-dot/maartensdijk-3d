// De voetballers in beeld: zes poppen die rennen, schieten en duiken, en de camera langs de zijlijn.
import * as T from 'three';
import { Voertuig, laadModel } from './voertuig.js';

const NRS = [27, 28, 29, 30, 31, 8], // bewegingsnummers
  SHIRT = [
    [0.012, 0.075, 0.42],
    [0.72, 0.16, 0.012],
  ],
  KEEPER = [
    [0.5, 0.46, 0.03],
    [0.03, 0.26, 0.09],
  ],
  BROEK = [
    [0.55, 0.56, 0.56],
    [0.02, 0.02, 0.024],
  ],
  HUID = [
    [0.5, 0.27, 0.18],
    [0.16, 0.075, 0.04],
    [0.36, 0.18, 0.1],
  ];

class Pop extends Voertuig {
  constructor(M, model, nr, s) {
    super(M, model, nr);
    this.s = s;
    this.U.uLak.value.set(...(s.keeper ? KEEPER : SHIRT)[s.ploeg]);
    this.U.uLak2.value.set(...BROEK[s.ploeg]);
    const { mat, U } = this;
    this.lijf = new T.Group();
    this.g.add(this.lijf);
    const o = { schaduw: false },
      groep = ([x, y, z], ouder) => {
        const g = new T.Group();
        g.position.set(-y, z, -x);
        ouder.add(g);
        return g;
      };
    // huidskleur per speler; de rest van de materialen blijft gedeeld
    const huid = model.huid;
    U.uMa.value[huid].set(...HUID[(s.i + s.ploeg * 2) % 3], 0.55);
    this.romp = groep([0, 0, model.heup[2]], this.lijf);
    this.deel('romp', this.romp, o).material = mat;
    this.deel('hoofd' + ((s.i + s.ploeg) % 2), this.romp, o);
    this.been = [1, -1].map((k) => {
      const h = groep([0, model.heup[1] * k, model.heup[2]], this.lijf),
        n = groep([0, 0, -model.dij], h);
      this.deel('dij', h, o);
      this.deel('scheen', n, o);
      return { k, h, n };
    });
    this.arm = [1, -1].map((k) => {
      const h = groep([0, model.schouder[1] * k, model.schouder[2] - model.heup[2]], this.romp),
        n = groep([0, 0, -model.boven], h);
      this.deel('bovenarm', h, o);
      this.deel('onderarm', n, o);
      return { k, h, n };
    });
    this.p = new T.Vector3();
    this.q = new T.Quaternion();
    this.e = new T.Euler(0, 0, 0, 'YXZ');
  }
  /** houding uit de stand van de speler; X, Z = middenstip */
  beweeg(X, Z, vloer, tijd, juicht) {
    const { s } = this,
      hard = Math.min(1, s.v / 5.5),
      f = s.loop * (2.9 - hard * 0.75),
      uit = Math.min(1, s.v / 1.6) * (0.35 + 0.5 * hard),
      adem = Math.sin(tijd * 2.1 + s.i * 2 + s.ploeg),
      duik = s.duik * (s.kijk > Math.PI / 2 || s.kijk < -Math.PI / 2 ? 1 : -1);
    for (const { k, h, n } of this.been) {
      const a = Math.sin(f + (k > 0 ? Math.PI : 0)),
        b = Math.cos(f + (k > 0 ? Math.PI : 0));
      h.rotation.x = a * uit + 0.1 * hard + (s.keeper ? 0.22 : 0.05);
      n.rotation.x = -(0.12 + uit * (0.55 + 0.75 * Math.max(0, b)) + (s.keeper ? 0.35 : 0));
      if (s.schop && k < 0) {
        // zwaai door na het schot
        h.rotation.x = 1.15 * Math.sin(s.schop * Math.PI * 0.8);
        n.rotation.x = -0.9 * (1 - s.schop) * s.schop * 2;
      }
      h.rotation.z = -k * (s.keeper ? 0.13 : 0.03);
    }
    for (const { k, h, n } of this.arm) {
      const a = Math.sin(f + (k > 0 ? 0 : Math.PI));
      h.rotation.set(a * uit * 1.05 + (s.keeper ? 0.5 : 0), 0, -k * (s.keeper ? 0.45 : 0.14 + 0.02 * adem));
      n.rotation.x = 0.3 + uit * 1.5 + (s.keeper ? 0.5 : 0);
      if (juicht) {
        h.rotation.set(2.7 + 0.2 * Math.sin(tijd * 9 + k), 0, -k * 0.35);
        n.rotation.x = 0.25;
      }
      if (Math.abs(duik) > 0.05) h.rotation.x += 2.2 * Math.abs(duik);
    }
    this.romp.rotation.set(-(0.06 + 0.2 * hard + (s.keeper ? 0.18 : 0)), Math.sin(f) * 0.13 * uit, 0);
    this.lijf.rotation.z = duik * 0.95;
    const op =
      Math.abs(Math.sin(f)) * 0.05 * uit -
      (s.keeper ? 0.045 : 0.01) +
      (juicht ? Math.abs(Math.sin(tijd * 7)) * 0.16 : 0);
    this.zet(
      this.p.set(s.x + X, vloer + op + Math.abs(duik) * 0.08, s.z + Z),
      this.q.setFromEuler(this.e.set(0, s.kijk, 0)),
    );
  }
}

export class Spelers {
  static async laad(M, veld) {
    return new Spelers(M, veld, await laadModel(M.L, 'speler'));
  }
  constructor(M, veld, model) {
    this.M = M;
    this.veld = veld;
    this.model = model;
    this.g = new T.Group();
    M.voertuigen.add(this.g);
    this.poppen = [];
    this.tijd = 0;
    this.oog = null;
  }
  /** nieuwe wedstrijd: spelers aan de poppen koppelen */
  begin(w) {
    this.w = w;
    this.poppen = w.spelers.map((s, i) => {
      const p = this.poppen[i] || new Pop(this.M, this.model, NRS[i], s);
      p.s = s;
      p.sprong = true;
      this.g.add(p.g);
      return p;
    });
    this.oog = null;
    this.g.visible = true;
    if (!this.M.leven.includes(this)) this.M.leven.push(this);
  }
  stop() {
    this.g.visible = false;
    this.w = null;
    this.veld.vloer.uSpeler.value.forEach((v) => (v.w = 0));
    this.veld.vloer.uJij.value.w = 0;
  }
  zet() {
    for (const p of this.poppen) p.vorig.copy(p.nu);
  }
  tik(dt) {
    const { w, veld } = this,
      U = veld.vloer;
    this.tijd += dt;
    this.poppen.forEach((p, i) => {
      const s = w.spelers[i];
      p.beweeg(veld.x, veld.z, veld.m.vloer, this.tijd, w.fase === 'doel' && s.ploeg !== w.volgende && !s.keeper);
      U.uSpeler.value[i].set(s.x + veld.x, veld.m.vloer, s.z + veld.z, 1);
    });
    U.uJij.value.set(w.jij.x, w.jij.z, w.heeft === w.jij ? 1 : 0.55, 1);
  }
  /** camera schuin van boven langs de westelijke zijlijn, loopt mee met de bal; geeft wat M.teken nodig heeft */
  camera(dt, staand) {
    const { p } = this.veld,
      { jij } = this.w,
      mik = [p.x * 0.55 + jij.x * 0.12, klem(p.z * 0.8 + jij.z * 0.12, -10.5, 10.5)],
      k = 1 - Math.exp(-dt * 3.2);
    this.oog ||= [...mik];
    for (const i of [0, 1]) this.oog[i] += (mik[i] - this.oog[i]) * k;
    const [mx, mz] = this.oog,
      x = -this.veld.m.half[0] - (staand ? 4.2 : 3.2) + mx * 0.25,
      y = staand ? 9.6 : 6.4,
      z = mz * 0.82,
      dx = mx + 0.6 - x,
      dz = mz - z;
    return {
      x: x + this.veld.x,
      y,
      z: z + this.veld.z,
      kijk: Math.atan2(-dx, -dz),
      hoogte: -Math.atan2(y - 0.6, Math.hypot(dx, dz)),
      o: { fov: staand ? 62 : 52 },
    };
  }
  bij() {}
  dingen() {
    return this.w ? this.poppen.map((p) => [p.nr, p.nu, p.vorig]) : [];
  }
}
const klem = (v, a, b) => Math.max(a, Math.min(b, v));
