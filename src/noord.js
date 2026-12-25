// Het land langs de A27 in het noorden, tot in Hilversum: scherpe grond en huizen. Zie bouw/noord.py.
// Pas opgehaald als je die kant op gaat of hoog vliegt, want in het dorp zie je er niets van.
import * as T from 'three';
import { dichtbij, panden } from './buiten.js';
import { NOORD } from './omgeving.js';

const GRENS = 500, // zover ten noorden van het midden van het dorp begint het laden
  HOOG = 90; // vanaf deze hoogte zie je het ook uit het dorp

export class Noord {
  constructor(M) {
    this.M = M;
    this.g = new T.Group();
    M.sc.add(this.g);
    this.bezig = null;
  }
  /** elk beeld: oog = waar de camera is, ver = hoe ver huizen getekend worden */
  tik(oog, ver) {
    if (!this.bezig && (oog.z < -GRENS || oog.y > HOOG)) this.laad();
    if (this.g.children.length) dichtbij(this.g, oog, ver);
  }
  /** lukt het niet, dan blijft de grove luchtfoto liggen */
  laad() {
    return (this.bezig ||= this.haal().catch(() => null));
  }
  async haal() {
    const { M } = this,
      { U } = M,
      [foto, huizen] = await Promise.all([M.L.beeld('noord.webp', M.klein), M.L.bin('noord.bin')]);
    U.tFotoN.value = M.O.tex(foto, M.ad);
    panden(huizen, U, this.g, NOORD[0], NOORD[1]);
    U.uNoord.value = 1;
  }
}
