// De trekker waar je zelf mee rijdt: rijdt en botst als de auto, maar zwaar, langzaam en ook goed in het gras.
import * as T from 'three';
import { Auto } from './auto.js';
import { kleedAan } from './trekker.js';

const NAAR_VOREN = 1.225; // midden tussen de assen, gezien vanaf de achteras waar het model op staat
export const WAT = {
  soort: 'trekker',
  nr: 24,
  basis: 2.45,
  top: 14.5, // 50 km/u
  achteruit: 5,
  bocht: 1.5,
  versn: [3.5, 6.5, 10, 15],
  trek: [3.4, 2.8, 2.1, 1.5],
  toeren: { stil: 850, gas: 700, top: 2200, weg: 250 },
  uitslag: 0.72,
  greep: { weg: 8.5, los: 7, gras: 7 },
  stroef: { weg: 0.2, los: 0.3, gras: 0.4 },
  breedte: 3.3,
  hoog: 1.25,
  voet: [1.02, 2.12],
  hoeken: [
    [-0.45, -1.98],
    [0.45, -1.98],
    [0.98, -1.75],
    [0.98, -0.7],
    [1.07, 0.35],
    [1.07, 2.02],
    [0.45, 2.2],
    [-0.45, 2.2],
    [-1.07, 2.02],
    [-1.07, 0.35],
    [-0.98, -0.7],
    [-0.98, -1.75],
  ],
};

export class Boer extends Auto {
  /** model uit trekker.bin, mens uit leven.bin */
  constructor(M, model, mens) {
    super(M, model, WAT);
    this.oog = [-0.22 - NAAR_VOREN, 0, 2.04];
    this.beeld = { kap: [0, 2.0, 0], wiel: [-1.6, 0.95, 0.75], ver: 8, op: 0.85, kijk: 0.35, buig: -0.16 };
    this.mens = kleedAan(this, this.romp, mens);
  }
  bouw(model) {
    this.romp = new T.Group();
    this.romp.position.z = NAAR_VOREN;
    this.kast.add(this.romp);
    this.deel('trekker', this.romp);
    this.deel('glas', this.romp);
    for (const naam of ['voor', 'achter']) {
      const [x, y, straal] = model.wielen[naam];
      for (const s of [-1, 1]) {
        const n = new T.Group(),
          kant = new T.Group();
        n.position.set(s * y, straal, NAAR_VOREN - x);
        if (s > 0) kant.rotation.y = Math.PI;
        n.add(kant);
        this.g.add(n);
        this.wielen.push({ n, w: this.deel(naam + 'wiel', kant), s, voor: naam === 'voor', straal });
      }
    }
  }
  /** voor geluid.js */
  get klank() {
    return { x: this.x, z: this.z, v: this.snelheid, toeren: this.toeren, gas: this.in.gas };
  }
  // Trekt hij iets, dan bepaalt dat mee hoe hij stuurt en waar hij past. Wat het is weet hij niet, zie kar.js.
  stap(dt) {
    if (this.sleept) this.sleept.sleep(this, () => super.stap(dt));
    else super.stap(dt);
  }
  past(x, z, kijk) {
    return super.past(x, z, kijk) && (!this.sleept || this.sleept.pastAchter(x, z, kijk));
  }
  neerzetten(x, z, kijk) {
    super.neerzetten(x, z, kijk);
    this.sleept?.rechtAchter(this);
  }
  plaats(dt) {
    // zonder jou zit er niemand in, en van binnen kijk je door zijn ogen
    if (this.mens) this.mens.g.visible = this.motor && !this.U.uBinnen.value;
    super.plaats(dt);
    // de zwaailamp op het dak in plaats van richtingaanwijzers
    this.U.uLamp.value.w = this.motor && this.tijd % 1 < 0.45 ? 1 : 0;
    this.sleept?.meekijken(this, dt);
  }
}
