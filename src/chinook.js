// De Chinook: vliegt als de helikopter, maar zwaarder, met twee rotoren die in elkaar grijpen en tegen elkaar in draaien.
import * as T from 'three';
import { Heli } from './heli.js';

const SCHIJF = 1.83, // de draaiende schijf van heli.js is 5 meter, deze rotor 9,15
  TOEREN = 23.6, // radialen per seconde: 225 omwentelingen per minuut
  HART = 1.9, // zo hoog zit het zwaartepunt
  MIDDEN = 5.95, // van het midden naar het hart van elke rotor
  KLEP_VLAK = 0.5, // zover klapt de laadklep in de lucht open, in radialen
  KLEP_GROND = 0.68, // en zover op de grond, dan is het een oprit
  KLEP_TIJD = 1.6; // zo lang duurt het openen
const klem = (v, a, b) => Math.max(a, Math.min(b, v)),
  naar = (dt, k) => 1 - Math.exp(-dt * k);
const WAT = {
  soort: 'chinook',
  nr: 32,
  breedte: 17,
  voet: [1.9, 7.8],
  voorJe: 21,
  steun: [
    [0, 0],
    [1.42, -2.35],
    [-1.42, -2.35],
    [1.52, 4.05],
    [-1.52, 4.05],
    [0, -7],
    [0, 7],
  ],
  ruimte: [
    [0, 1, 0.3],
    [2.4, 10, 0.4],
    [5, 16, 0.9],
    [7.8, 24, 1.4],
    [11, 30, 3],
    [14.8, 38, 3.8],
  ],
  // rond het hart van elke rotor
  ringen: [
    [2, 8, 0.8],
    [5.2, 14, 3.2],
    [9.2, 24, 3.9],
  ],
  ver: 900,
};

export class Chinook extends Heli {
  constructor(M, model) {
    super(M, model, WAT);
    this.beeld = { neus: [0, 0.35, -6.6], ver: 27, op: 1.6, ruim: 12, boven: 82, langs: 16, buig: -0.2 };
    this.traag = { v: 0, z: 0, d: 0, h: 0 };
    this.klepStand = 0; // 0 dicht, 1 open
    this.klepOpen = false; // open houden om te springen
  }
  bouw(model) {
    super.bouw(model);
    // mat donkergroen
    this.U.uLak.value.set(0.042, 0.06, 0.03);
    this.U.uLak2.value.set(0.03, 0.042, 0.023);
    this.klep = new T.Group();
    const [kx, ky, kz] = model.klep;
    this.klep.position.set(-ky, kz, -kx);
    this.g.add(this.klep);
    this.deel('klep', this.klep);
    // achterste rotor: dezelfde schijf in spiegelbeeld
    this.rotor2 = this.deel('rotor2', this.vin, { mat: this.bladMat });
    for (const m of [this.rotor, this.kop, this.rotor2, this.staart]) m.scale.setScalar(model.schaal);
    const mat = this.schijf.material.clone();
    this.SU2 = { ...this.SU, uHoek: { value: 0 } };
    mat.uniforms = this.SU2;
    this.schijf2 = new T.Mesh(this.schijf.geometry, mat);
    this.schijf2.frustumCulled = false;
    this.schijf2.renderOrder = 13;
    this.vin.add(this.schijf2);
    this.schijf.scale.setScalar(SCHIJF);
    this.schijf2.scale.set(-SCHIJF, SCHIJF, SCHIJF);
  }
  /** vijftien ton reageert niet meteen: de stuurknuppel komt vertraagd aan */
  tik(dt) {
    const echt = this.in,
      { traag } = this;
    for (const [k, snel] of [
      ['v', 1.1],
      ['z', 1.3],
      ['d', 1.6],
      ['h', 3],
    ]) {
      traag[k] += (echt[k] - traag[k]) * naar(dt, snel);
      if (Math.abs(traag[k] - echt[k]) < 0.02) traag[k] = echt[k];
    }
    // remmen en zelf landen luisteren wel direct
    if (this.staat || (this.landt && !echt.h && !echt.v)) traag.v = traag.z = traag.d = 0;
    this.in = traag;
    super.tik(dt);
    this.in = echt;
  }
  /** de laadklep: open voor een sprong, en als hij geparkeerd staat */
  beweegKlep(dt) {
    const doel = this.klepOpen || (this.staat && !this.motor && this.toeren < 0.4) ? 1 : 0,
      was = this.klepStand;
    this.klepStand = klem(was + Math.sign(doel - was) * (dt / KLEP_TIJD), 0, 1);
    if (this.sprong) this.klepStand = doel;
    const t = this.klepStand,
      hoek = t * t * (3 - 2 * t) * (this.staat ? KLEP_GROND : KLEP_VLAK);
    this.klep.rotation.x += (hoek - this.klep.rotation.x) * (this.sprong ? 1 : naar(dt, 12));
    // zijn schaduw hoort bij de vaste dingen: nog een keer tekenen als de klep stilhangt
    if (was !== t && t === doel) this.M.schp = null;
  }
  /** beide rotoren hebben ruimte nodig, dus om allebei heen voelen */
  bots(dt) {
    const s = Math.sin(this.kijk),
      c = Math.cos(this.kijk);
    for (const l of [MIDDEN, -MIDDEN]) {
      this.pos.x -= s * l;
      this.pos.z -= c * l;
      super.bots(dt);
      this.pos.x += s * l;
      this.pos.z += c * l;
    }
  }
  /** voor geluid.js */
  get klank() {
    return {
      x: this.x,
      y: this.pos.y,
      z: this.z,
      toeren: this.toeren,
      kracht: 0.6 + 0.4 * this.traag.h,
      slag: Math.min(1, 0.25 + Math.abs(this.rol) * 1.1 + Math.max(0, this.snelheid - 34) / 20),
    };
  }
  plaats(dt) {
    const { toeren: t } = this,
      w = t * TOEREN,
      // de bladen van voor en achter gaan om en om tussen elkaar door
      om = Math.PI / 3;
    this.hoek = (this.hoek + w * dt) % (Math.PI * 2);
    this.rotor.rotation.y = this.kop.rotation.y = this.hoek;
    this.rotor2.rotation.y = this.staart.rotation.y = om - this.hoek;
    const vaag = klem((w - 5) / 9, 0, 1);
    this.bladMat.uniforms.uVaag.value = vaag;
    this.rotor.userData.schaduw.visible = this.rotor2.userData.schaduw.visible = vaag < 0.5;
    this.SU.uHoek.value = this.hoek;
    this.SU2.uHoek.value = this.hoek - om;
    this.SU.uVeeg.value = Math.min(0.55, w * 0.032);
    this.SU.uZien.value = klem((w - 3) / 9, 0, 1);
    this.schijf.visible = this.schijf2.visible = w > 3;
    const i = this.in,
      kn = naar(dt, 9);
    for (const k of this.knuppels) {
      k.rotation.x += (-i.v * 0.16 - k.rotation.x) * kn;
      k.rotation.z += ((-i.z - i.d * 0.6) * 0.14 - k.rotation.z) * kn;
    }
    this.beweegKlep(dt);
    this.U.uFlits.value = t > 0.05 && this.tijd % 1.5 < 0.09 ? 1 : 0;
    this.U.uLamp.value.set(t > 0.05 ? 1 : 0, 0, 0, 0);
    // de zware rotoren laten de romp zachtjes schudden
    const tr = this.schok * 0.04 * Math.sin(this.tijd * 47) + t * 0.0006 * Math.sin(this.tijd * 71);
    this.e.set(this.neig + tr, this.kijk, this.rol + tr * 0.7);
    this.q.setFromEuler(this.e);
    const op = new T.Vector3(0, HART, 0),
      p = new T.Vector3().copy(this.pos).add(op).sub(op.applyQuaternion(this.q));
    this.zet(p, this.q);
    this.midden.set(0, 2.3, 0).applyQuaternion(this.q).add(this.g.position);
    if (this.motor || t > 0.02)
      this.M.U.uWas.value.set(this.pos.x, this.pos.z, klem(1 - (this.boven - 1) / 26, 0, 1) * t * t, 0);
  }
}
