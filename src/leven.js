// Alles wat uit zichzelf beweegt: verkeer op de Dorpsweg, de A27, treinen, vogels en eenden. Weet ook waar je op loopt en wat
// er waar te horen is.
import { laadModel } from './voertuig.js';
import { laadWegen } from './weg.js';
import { Verkeer } from './verkeer.js';
import { Snelweg } from './snelweg.js';
import { Trein } from './trein.js';
import { Vogels, Eenden } from './vogels.js';

export class Leven {
  constructor(M) {
    this.M = M;
    this.aan = true;
    this.klaar = false;
  }
  async laad(klein) {
    const { M } = this,
      [{ wegen, snelweg }, spoor, model, trekker, klank, stap] = await Promise.all([
        laadWegen(M),
        M.L.json('spoor.json'),
        laadModel(M.L, 'leven'),
        laadModel(M.L, 'trekker'),
        M.L.json('klank.json'),
        M.L.bin('stap.bin'),
        M.laadDak(),
      ]);
    this.stap = new Uint8Array(stap);
    const om = ([x, y]) => [x, -y];
    this.plekken = {
      toren: om(klank.toren),
      scholen: klank.scholen.map(om),
      koeien: (M.D.L.find((l) => l.n === 'koe')?.l || []).map(([x, z]) => [x, z]),
    };
    this.verkeer = new Verkeer(M, wegen, model, klein ? [2, 2, 2] : [5, 4, 6], trekker);
    this.snelweg = new Snelweg(M, snelweg);
    this.trein = new Trein(M, spoor, this.verkeer.lijn);
    this.vogels = new Vogels(M);
    this.eenden = new Eenden(
      M,
      model,
      // van Python (y naar het noorden) naar de wereld, op het water van dingen.js
      model.eenden.map(([x, y, dx, dy, ruim]) => [x, -y, -0.58, dx, -dy, ruim]),
    );
    M.leven.push(this.verkeer, this.snelweg, this.trein);
    this.klaar = true;
    this.toon(this.aan);
    return this;
  }
  toon(a) {
    this.aan = a;
    if (!this.klaar) return;
    this.verkeer.toon(a);
    this.snelweg.toon(a);
    this.trein.toon(a);
    this.vogels.o.visible = this.eenden.g.visible = a;
  }
  /** stilgezet beeld: niets schuift nog, dus ook geen bewegingsonscherpte */
  zet() {
    if (!this.klaar) return;
    for (const a of this.verkeer.stukken) a.vorig.copy(a.nu);
    this.trein.zet();
  }
  /** waar sta je op: 0 zacht, 1 asfalt, 2 klinkers en tegels, 3 grind, 4 zand, 5 water */
  grond(x, z) {
    const [x0, y0, x1] = this.M.I.rand;
    if (this.M.buitenRand(x, z)) return { 1: 1, 9: 5 }[this.M.bodem(x, z)] ?? 0;
    return this.stap?.[Math.floor(-z - y0) * (x1 - x0) + Math.floor(x - x0)] ?? (this.M.bodem(x, z) > 1 ? 0 : 2);
  }
  /** jij = {x, z, vx, vz, maat} zolang je op de grond bent, stil = wat er geparkeerd staat, bang = waar vogels voor wegvliegen */
  tik(dt, jij, stil, bang) {
    if (!this.klaar || !this.aan) return;
    this.trein.tik(dt, jij, stil, this.verkeer);
    this.verkeer.tik(dt, jij, stil, this.trein.overweg);
    this.snelweg.tik(dt);
    this.vogels.tik(dt, bang);
    this.eenden.tik(dt, jij);
  }
}
