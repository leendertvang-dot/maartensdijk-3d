// De trekker waar je zelf mee rijdt: rijdt en botst als de auto, maar zwaar, langzaam en ook goed in het gras.
import * as T from 'three';
import { Auto } from './auto.js';
import { kleedAan } from './trekker.js';
import { stuurMet } from './kar.js';

const NAAR_VOREN = 1.225, // midden tussen de assen, gezien vanaf de achteras waar het model op staat
  hoekje = (a) => Math.atan2(Math.sin(a), Math.cos(a));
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

// met een kar erachter: iets minder hard, rustig achteruit, en de camera verder weg zodat alles in beeld past
const MET_KAR = { top: 11.5, achteruit: 2.6, breedte: 7.6, ver: 13.5, op: 2.1, kijk: -0.5 };

export class Boer extends Auto {
  /** model uit trekker.bin, mens uit leven.bin */
  constructor(M, model, mens) {
    super(M, model, WAT);
    this.oog = [-0.22 - NAAR_VOREN, 0, 2.04];
    this.beeld = { kap: [0, 2.0, 0], wiel: [-1.6, 0.95, 0.75], ver: 8, op: 0.85, kijk: 0.35, buig: -0.16 };
    this.alleen = this.beeld;
    this.mens = kleedAan(this, this.romp, mens);
    this.haakUit = NAAR_VOREN - model.haak; // trekhaak achter het midden
    this.aan = null; // wat er aan de trekhaak hangt: { kar, verzet(plek), sprong, zwaar, werkt, gekiept, hooguit }
    this.volgt = null;
  }
  // ---- kar ----
  haak(x = this.x, z = this.z, kijk = this.kijk) {
    return [x + Math.sin(kijk) * this.haakUit, z + Math.cos(kijk) * this.haakUit];
  }
  /** iets aan de trekhaak hangen; staat het er al zo goed als aan, dan blijft het staan. Geeft of er plek voor is */
  hang(ding, staat) {
    const { kar } = ding,
      [hx, hz] = this.haak(),
      [ox, oz] = kar.oog();
    let p = null;
    if (staat && Math.hypot(ox - hx, oz - hz) < 2.4 && Math.abs(hoekje(this.kijk - kar.q.kijk)) < 1)
      p = kar.mee(hx, hz, this.kijk);
    for (const om of [0, 0.15, -0.15, 0.35, -0.35, 0.6, -0.6, 0.85, -0.85]) {
      if (p) break;
      const q = kar.achter(hx, hz, this.kijk - om);
      if (kar.past(q)) p = q;
    }
    this.zetKar(ding);
    if (p) ding.verzet(p);
    return !!p;
  }
  zetKar(ding) {
    this.aan = ding;
    this.volgt = null;
    this.wat = ding ? { ...WAT, top: MET_KAR.top, achteruit: MET_KAR.achteruit } : WAT;
    this.breedte = ding ? MET_KAR.breedte : WAT.breedte;
    const { ver, op, kijk } = MET_KAR,
      // op een smal scherm valt de kraan anders buiten beeld
      smal = this.M.cam?.aspect < 0.8;
    this.beeld = ding ? { ...this.alleen, ver: smal ? ver * 1.25 : ver, op, kijk } : this.alleen;
    this.ver = this.beeld.ver;
  }
  /** met een kar mag de trekker alleen ergens staan als de kar er ook past */
  vast(x, z, kijk, ruim = 0) {
    const r = super.vast(x, z, kijk, ruim);
    if (r.length || ruim || !this.aan) return r;
    this.volgt = this.aan.kar.mee(...this.haak(x, z, kijk), kijk);
    // de kar zit klem: dat voelt als een duw tegen de rijrichting in
    return this.volgt ? r : [[0, this.v < 0 ? 2 : -2]];
  }
  verzet(x, z, kijk) {
    super.verzet(x, z, kijk);
    if (this.aan && this.volgt) this.aan.verzet(this.volgt);
  }
  past(x, z, kijk) {
    if (!super.past(x, z, kijk)) return false;
    const kar = this.aan?.kar;
    return !kar || kar.past(kar.achter(...this.haak(x, z, kijk), kijk));
  }
  neerzetten(x, z, kijk, h = 0) {
    if (this.aan) {
      this.aan.h = h;
      this.aan.verzet(this.aan.kar.achter(...this.haak(x, z, kijk), kijk));
      this.aan.sprong = true;
    }
    super.neerzetten(x, z, kijk, h);
  }
  stap(dt) {
    const { in: i, aan } = this,
      wens = i.stuur;
    if (aan) {
      const uitslag = this.wat.uitslag / (1 + (Math.abs(this.v) / 11) ** 1.35),
        terug = this.v < -0.02 || (this.v < 0.4 && i.rem > 0 && !i.gas),
        maat = { basis: this.wat.basis, haak: this.haakUit, lang: aan.kar.lang, uitslag };
      i.stuur = -stuurMet(-wens * uitslag, terug ? -1 : 1, hoekje(this.kijk - aan.kar.q.kijk), maat) / uitslag;
      // een volle kar trekt zwaarder op, en voor de hydrauliek geeft de motor wat extra toeren
      this.wat.top = aan.hooguit || MET_KAR.top;
      this.wat.trek = WAT.trek.map((t) => t * (0.88 - 0.3 * (aan.zwaar || 0)));
      this.wat.toeren = { ...WAT.toeren, stil: WAT.toeren.stil + 480 * (aan.werkt || 0) };
      // bij het kiepen gaat de camera achteruit en valt de schaduw wijder, want alles komt achter de kar terecht
      const ruim = 1 + 0.6 * (aan.gekiept || 0);
      this.beeld.ver = this.ver * ruim;
      this.breedte = MET_KAR.breedte * ruim;
    }
    super.stap(dt);
    i.stuur = wens;
    this.opStap?.(dt);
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
  plaats(dt) {
    // zonder jou zit er niemand in, en van binnen kijk je door zijn ogen
    if (this.mens) this.mens.g.visible = this.motor && !this.U.uBinnen.value;
    super.plaats(dt);
    // camera en schaduw kijken naar trekker en kar samen
    if (this.aan) {
      const { x, z } = this.aan.kar.q;
      this.midden.x += (x - this.midden.x) * 0.52;
      this.midden.z += (z - this.midden.z) * 0.52;
    }
    // de zwaailamp op het dak in plaats van richtingaanwijzers
    this.U.uLamp.value.w = this.motor && this.tijd % 1 < 0.45 ? 1 : 0;
  }
}
