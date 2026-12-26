// De balenwagens van de andere spelers in beeld. Ze staan net als de spelers zelf niet in de weg.
import { Balenwagen } from './balenwagen.js';
import { KLEUREN, PLEK, Volger, maakStand } from './samen.js';
import { Schaduwen } from './verkeer.js';

const // bewegingsnummers van de tegenstanders in een race; dan staan deze wagens er niet
  NRS = [3, 4, 5, 6, 7],
  VER = 160,
  MAAT = [6.4, 2.5, 1.7];

/** een balenwagen als stand, zie samen.js */
export function wagenStand(w, tijd) {
  const { p } = w.kraan;
  return maakStand('trekker', tijd, {
    x: w.x,
    y: w.h || 0,
    z: w.z,
    kijk: w.kijk,
    neig: p.om,
    rol: p.draai,
    vaart: w.kiep,
    extra: [w.open, w.poot, p.uit, p.op, p.open],
  });
}

class Gastwagen extends Balenwagen {
  constructor(M, model, trekker, id) {
    super(M, model, trekker);
    this.volger = new Volger();
    this.ver = VER;
    // het randje van de wagen in de kleur van de speler
    this.W.U.uLak.value.set(...KLEUREN[id][2]);
  }
  nummer(nr) {
    for (const s of this.stukken) s.nr = s.U.uNr.value = nr;
  }
  /** gast = de speler ervoor, voor zijn klok en zijn remlicht */
  volg(nu, gast) {
    // zelfde klok als zijn trekker, anders schuift de dissel heen en weer
    if (gast?.volger.klok != null) this.volger.klok = this.volger.doel = gast.volger.klok;
    const q = this.volger.op(nu);
    if (!q) return;
    const [, , x, h, z, kijk, om, draai, kiep, open, poot, uit, op, klauw] = q.s;
    if (q.sprong || !this.zichtbaar || Math.hypot(x - this.x, z - this.z) > 30) this.sprong = true;
    this.verzet({ x, z, kijk });
    this.h = h;
    Object.assign(this, { kiep, open, poot });
    Object.assign(this.kraan.p, { om, draai, uit, op, open: klauw });
    if (!this.zichtbaar) this.toon(true);
    this.plaats();
    const [ox, oz] = this.kar.oog(),
      vast = gast?.soort === 'trekker' && gast.v && Math.hypot(gast.x - ox, gast.z - oz) < 4;
    this.W.U.uLamp.value.set(0, vast ? 0.35 : 0, vast && gast.v.in.rem ? 1 : 0, 0);
    this.vaart = vast ? gast.vaart : 0;
  }
  /** kraan en klauw hebben hetzelfde nummer als de wagen, want er zijn er niet genoeg */
  dingen() {
    return this.zichtbaar ? [[this.W.nr, this.W.nu, this.W.vorig]] : [];
  }
}

export class Gastwagens {
  /** gast(id) = de speler zelf, uit gasten.js */
  constructor(M, gast) {
    Object.assign(this, { M, gast });
    this.G = new Map();
    this.schaduw = new Schaduwen(M, PLEK - 1);
    M.voertuigen.add(this.schaduw.o);
    M.leven.push(this);
  }
  /** model van de wagen, zodra dat er is */
  begin(model, trekker) {
    Object.assign(this, { model, trekker });
  }
  /** stand = zijn wagen, of 0 als die er niet is */
  stand(id, stand, nu) {
    let w = this.G.get(id);
    if (!stand) return w && this.weg(id);
    if (!w) {
      w = new Gastwagen(this.M, this.model, this.trekker, id);
      this.G.set(id, w);
    }
    w.er = true;
    w.volger.voeg(stand, nu);
  }
  weg(id) {
    const w = this.G.get(id);
    if (!w) return;
    w.er = false;
    w.volger = new Volger();
    w.toon(false);
  }
  leeg() {
    for (const id of this.G.keys()) this.weg(id);
  }
  wagen(id) {
    const w = this.G.get(id);
    return w?.er && w.zichtbaar ? w : null;
  }
  /** verstop = tijdens een wedstrijd, een race en binnen in de kerk */
  tik(nu, verstop) {
    let i = 0;
    for (const [id, w] of this.G) {
      if (!w.er) continue;
      w.nummer(NRS[i++]);
      w.volg(nu, this.gast(id));
      if (verstop && w.zichtbaar) w.toon(false);
    }
  }
  bij(oog, f) {
    const L = [];
    for (const w of this.G.values()) {
      if (!w.zichtbaar) continue;
      w.bij(oog, f);
      const [x, z] = w.uit(0.7, 0);
      if (w.W.g.visible) L.push({ x, z, kijk: w.kijk, v: 0, maat: MAAT });
    }
    this.schaduw.zet(L, oog);
  }
  /** nummers die nog vrij zijn, voor de werktuigen */
  get vrij() {
    return NRS.slice([...this.G.values()].filter((w) => w.er).length);
  }
  dingen() {
    return [...this.G.values()].flatMap((w) => (w.W.g.visible ? w.dingen() : []));
  }
  /** het verkeer hoort ervoor te remmen */
  hindernis() {
    return [...this.G.values()]
      .filter((w) => w.zichtbaar)
      .map((w) => {
        const [x, z] = w.uit(0.7, 0),
          v = w.vaart || 0;
        return { x, z, vx: -Math.sin(w.kijk) * v, vz: -Math.cos(w.kijk) * v, maat: [6.4, 2.5, 3] };
      });
  }
}
