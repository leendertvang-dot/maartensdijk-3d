// De maaier, de hark, de balenpers en de kipper van de andere spelers in beeld. Ze doen na wat hun eigenaar doet en staan net
// als de spelers zelf niet in de weg. Wat er met het gras gebeurt staat in samenland.js.
import { PLEK, Volger, maakStand } from './samen.js';
import { WERKTUIGEN } from './samenland.js';
import { Schaduwen } from './verkeer.js';

const VER = 160,
  LOS = 19, // nummer voor wat geen eigen bewegingsnummer heeft, zie beeld.js
  WERKT = 300, // zo lang na een streek vliegt er nog gras op, in ms
  // lengte, breedte en hoogte van de schaduw, en waar het midden zit
  MAAT = { maaier: [2.2, 2.9, 1], hark: [3.4, 2.6, 1.2], pers: [2.6, 2.4, 2.2], kipper: [4.7, 2.4, 1.9] };

/** een werktuig als [soort, stand], zie samen.js */
export function werktuigStand(w, tijd) {
  return [
    WERKTUIGEN.indexOf(w.soort),
    maakStand('trekker', tijd, {
      x: w.x,
      y: w.h || 0,
      z: w.z,
      kijk: w.kijk,
      neig: w.kiep || 0,
      vaart: w.opzij,
      extra: [w.laag, w.toeren, w.soort === 'pers' ? w.klep : (w.vol ?? 0), w.poot, w.gelost || 0],
    }),
  ];
}

/** W = het werktuig zelf, dat hier alleen maar meedoet */
class Gastwerktuig {
  constructor(W) {
    this.W = W;
    W.ver = VER;
    this.volger = new Volger();
    this.werkte = -WERKT;
  }
  volg(dt, nu, gast) {
    const { W } = this;
    // zelfde klok als zijn trekker, anders schuift de dissel heen en weer
    if (gast?.volger.klok != null) this.volger.klok = this.volger.doel = gast.volger.klok;
    const q = this.volger.op(nu);
    if (!q) return;
    const [, , x, h, z, kijk, kiep, , opzij, laag, toeren, a, poot, gelost] = q.s;
    if (q.sprong || !W.zichtbaar || Math.hypot(x - W.x, z - W.z) > 30) W.sprong = true;
    W.h = h;
    if (W.opzij !== opzij) W.zetOpzij(opzij);
    W.verzet({ x, z, kijk });
    W.h = h;
    Object.assign(W, { laag, toeren, poot });
    W.draai = (W.draai + toeren * dt * (W.soort === 'pers' ? 13 : 47)) % (Math.PI * 2);
    if (W.soort === 'pers') W.klep = a;
    if (W.soort === 'kipper') {
      // loopt hij leeg, dan komt er een hoop achter
      if (gelost > 0 && a < W.vol && (!W.hoop || !W.vlakbij())) W.leg();
      Object.assign(W, { kiep, vol: a, gelost });
      W.glijdt = kiep > 0 && a < (this.vol ?? a);
      this.vol = a;
    }
    if (!W.zichtbaar) W.toon(true);
    const [ox, oz] = W.kar.oog(),
      vast = gast?.soort === 'trekker' && gast.v && Math.hypot(gast.x - ox, gast.z - oz) < 4;
    W.v = vast ? gast.vaart : 0;
    W.plaats();
    W.W.U.uLamp.value.set(0, vast ? 0.35 : 0, vast && gast.v.in.rem ? 1 : 0, 0);
    W.snippers?.tik(dt, W.glijdt || nu - this.werkte < WERKT ? 1 : 0, W);
  }
  weg() {
    this.volger = new Volger();
    this.vol = undefined;
    const { W } = this;
    W.toon(false);
    W.H?.toon(false);
    W.hoop = undefined;
    if (W.snippers) W.snippers.o.visible = false;
  }
}

export class Gastwerktuigen {
  /** maak(soort) = een nieuw werktuig, gast(id) = de speler zelf, vrij() = bewegingsnummers die nog over zijn */
  constructor(M, { maak, gast, vrij }) {
    Object.assign(this, { M, maak, gast, vrij });
    this.G = new Map(); // speler -> { soort, alle: soort -> Gastwerktuig }
    this.schaduw = new Schaduwen(M, PLEK - 1);
    M.voertuigen.add(this.schaduw.o);
    M.leven.push(this);
  }
  /** w = [soort, stand], of 0 als hij niets heeft */
  stand(id, w, nu) {
    const g = this.G.get(id) || { soort: null, alle: new Map() };
    this.G.set(id, g);
    const soort = w ? WERKTUIGEN[w[0]] : null;
    if (g.soort !== soort) {
      this.nu(id)?.weg();
      g.soort = soort;
    }
    if (!w) return;
    if (!g.alle.has(soort)) g.alle.set(soort, new Gastwerktuig(this.maak(soort)));
    g.alle.get(soort).volger.voeg(w[1], nu);
  }
  /** wat deze speler nu heeft */
  nu(id) {
    const g = this.G.get(id);
    return g?.soort ? g.alle.get(g.soort) : null;
  }
  werktuig(id) {
    const W = this.nu(id)?.W;
    return W?.zichtbaar ? W : null;
  }
  /** hij deed net iets met het gras */
  werkte(id, soort, nu) {
    const q = this.nu(id);
    if (q?.W.soort === soort) q.werkte = nu;
  }
  weg(id) {
    this.nu(id)?.weg();
    const g = this.G.get(id);
    if (g) g.soort = null;
  }
  leeg() {
    for (const id of this.G.keys()) this.weg(id);
  }
  get zichtbaar() {
    return [...this.G.keys()].map((id) => this.werktuig(id)).filter(Boolean);
  }
  /** verstop = tijdens een wedstrijd, een race en binnen in de kerk */
  tik(dt, nu, verstop) {
    const vrij = this.vrij();
    for (const id of this.G.keys()) {
      const q = this.nu(id);
      if (!q) continue;
      const nr = vrij.shift() ?? LOS;
      q.W.nr = q.W.W.nr = q.W.W.U.uNr.value = nr;
      q.volg(dt, nu, this.gast(id));
      if (!verstop || !q.W.zichtbaar) continue;
      q.W.toon(false);
      q.W.H?.toon(false);
    }
  }
  bij(oog, f) {
    const L = [];
    for (const W of this.zichtbaar) {
      W.bij(oog, f);
      const [x, z] = W.uit(W.midden[0], 0);
      if (W.W.g.visible) L.push({ x, z, kijk: W.kijk, v: 0, y: W.h, maat: MAAT[W.soort] });
    }
    this.schaduw.zet(L, oog);
  }
  dingen() {
    return this.zichtbaar.flatMap((W) => (W.W.g.visible && W.nr !== LOS ? W.dingen() : []));
  }
  hindernis() {
    return this.zichtbaar.flatMap((W) => W.hindernis());
  }
}
