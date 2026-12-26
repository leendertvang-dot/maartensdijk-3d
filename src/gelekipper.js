// De hoge gele kipper op twee assen, voor de maïs. Hij koppelt, rijdt en kiept precies als de gewone kipper; alleen de maten,
// de kleuren en het model zijn anders. Hij staat nog nergens in het dorp: boerderijmissie 2 zet hem neer.
import { rondom } from './kar.js';
import { Kipper } from './kipper.js';

export class GeleKipper extends Kipper {
  /** model uit gelekipper.bin, met eigen wielen */
  constructor(M, model, land, op) {
    super(M, model, model, land, op);
  }
  maak(model) {
    super.maak();
    const [achter, voor, half, hoog] = model.bak;
    this.soort = 'gelekipper';
    this.los = achter - 1.1;
    this.maat = { achter: achter - 0.15, voor: voor + 0.1, half: half + 0.1, hoog };
    this.midden = [(achter + voor) / 2, 0];
    this.half = [(voor - achter) / 2, half];
    const h = half + 0.06,
      a = -this.maat.achter,
      v = -this.maat.voor;
    this.vorm = [
      ...rondom([
        [-h, v],
        [h, v],
        [h, a],
        [-h, a],
      ]),
      [0, 1 - model.dissel],
    ];
  }
  bouw(model) {
    super.bouw(model);
    this.W.U.uLak.value.set(0.6, 0.31, 0.006);
    this.W.U.uLak2.value.set(0.4, 0.022, 0.014);
  }
  /** hier moet de straal van de hakselaar in vallen: het midden van de bak, op de hoogte van de rand */
  get mond() {
    return [...this.uit(this.midden[0], 0), this.maat.hoog + this.h];
  }
  get vlek() {
    const [x, z] = this.uit(this.midden[0], 0);
    return [x, this.M.ophoging?.(x, z, this.h) || 0, z, this.kijk, 1.2, 2.8, 0.65, 0.7];
  }
  raak(x, z, h, zelf) {
    if (!this.zichtbaar || Math.abs((h || 0) - this.h) > 2 || zelf === this || (zelf && zelf === this.trekker))
      return null;
    const { achter, voor, half } = this.maat,
      dx = x - this.x,
      dz = z - this.z,
      s = Math.sin(this.kijk),
      c = Math.cos(this.kijk),
      v = -s * dx - c * dz,
      l = Math.abs(-c * dx + s * dz);
    return (v > achter && v < voor && l < half) || (v > 0 && v < this.model.dissel && l < 0.3) ? this : null;
  }
  hindernis() {
    if (!this.zichtbaar) return [];
    const [x, z] = this.uit(1, 0),
      v = this.v || 0;
    return [{ x, z, vx: -Math.sin(this.kijk) * v, vz: -Math.cos(this.kijk) * v, maat: [7.2, 2.7, 3.1] }];
  }
}
