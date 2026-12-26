// Het land langs de A27 in het noorden, tot in Hilversum: scherpe grond en huizen. Zie bouw/noord.py.
// Pas opgehaald als je die kant op gaat of hoog vliegt, want in het dorp zie je er niets van.
import * as T from 'three';
import { dichtbij, panden, MAAT, stoftex, Vlakte } from './buiten.js';
import { NOORD } from './omgeving.js';

const ZUID = 1730, // tot hier loopt het land rond het dorp
  RUIM = 40, // zover van de andere randen houdt het op
  GRENS = 500, // zover ten noorden van het midden van het dorp begint het laden
  HOOG = 90; // vanaf deze hoogte zie je het ook uit het dorp

export class Noord {
  constructor(M) {
    this.M = M;
    this.g = new T.Group();
    M.sc.add(this.g);
    this.bezig = this.net = null;
    /** kun je er lopen en rijden */
    this.klaar = false;
  }
  /** elk beeld: oog = waar de camera is, ver = hoe ver huizen getekend worden */
  tik(oog, ver) {
    if (!this.bezig && (oog.z < -GRENS || oog.y > HOOG)) this.laad();
    if (this.g.children.length) dichtbij(this.g, oog, ver);
    if (this.net) this.wegen();
  }
  /** lukt het niet, dan blijft de grove luchtfoto liggen */
  laad() {
    return (this.bezig ||= this.haal().catch(() => null));
  }
  async haal() {
    const { M } = this,
      { U } = M,
      [foto, huizen, bomen, grond, stof, ding, net] = await Promise.all([
        M.L.beeld('noord.webp', M.klein),
        M.L.bin('noord.bin'),
        M.L.bin('noord_bomen.bin'),
        M.L.bin('noord_grond.bin'),
        M.L.bin('noord_soort.bin'),
        M.L.json('noord_ding.json'),
        M.L.json('noord_wegen.json'),
      ]);
    U.tFotoN.value = M.O.tex(foto, M.ad);
    const rij = (MAAT / 4) ** 2,
      hoog = new Uint8Array(huizen, panden(huizen, U, this.g, NOORD[0], NOORD[1], rij), rij);
    const soort = new Uint8Array(stof);
    stoftex(U, 'tStofN', soort, M.klein);
    U.uNoord.value = 1;
    M.G.omgeving(bomen, 4);
    if (!M.buiten) return;
    M.zetBuiten(ding);
    const [west, noord] = NOORD;
    M.buiten.vlakten.push(
      new Vlakte(west, noord, [west + RUIM, ZUID, west + MAAT - RUIM, noord - RUIM], grond, hoog, soort),
    );
    this.net = net;
    this.klaar = true;
    this.wegen();
  }
  /** straatnamen, verkeer en strepen; het wegennet kan later komen dan dit land */
  wegen() {
    const W = this.M.wegennet;
    if (!W || !this.net) return;
    const n = W.wegen.length;
    W.erbij(this.net);
    this.M.strepen?.erbij(W, W.wegen.slice(n));
    this.M.wegErbij?.(W);
    this.net = null;
  }
}
