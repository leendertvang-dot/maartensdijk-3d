// De dubbele cirkelhark achter de trekker: veegt gemaaid gras naar een rij in het midden. Koppelen, meelopen en optillen gaat
// zoals bij de maaier, alleen klappen hier twee armen uit. Wat er met het gras gebeurt staat in land.js.
import * as T from 'three';
import { rondom } from './kar.js';
import { CEL } from './land.js';
import { groep, Maaier } from './maaier.js';
import { Snippers } from './snippers.js';
import { Voertuig } from './voertuig.js';

const NR = 50, // nummer voor de bewegingsvector, zie beeld.js
  RECHTOP = 1.36, // zo ver staan de armen omhoog op de weg, in radialen
  LOS = 0.17, // en zo ver van de grond als hij even niet harkt
  SMAL = 1.18, // halve breedte op de weg
  zacht = (t) => t * t * (3 - 2 * t);

export class Hark extends Maaier {
  /** alles wat vastligt voor de eerste stap; de maaier roept dit aan */
  maak() {
    this.soort = 'hark';
    this.nr = NR;
    this.geharkt = 0; // vierkante meters, sinds het begin
    this.midden = [1.3, 0];
    this.half = [1.2, 1.9];
    this.over = 0; // gras dat nog niet op de rij paste
    this.vorm = rondom(
      [
        [-SMAL, -3.2],
        [SMAL, -3.2],
        [SMAL, 0.6],
        [-SMAL, 0.6],
      ],
      0.08,
    );
  }
  bouw(model) {
    const { M } = this,
      { rotor, arm, wiel, poot } = model,
      W = (this.W = new Voertuig(M, model, NR));
    M.voertuigen.add(W.g);
    this.sch.add(W.sch);
    W.U.uLak.value.set(0.02, 0.085, 0.24);
    W.U.uLak2.value.set(0.42, 0.42, 0.4);
    W.deel('frame');
    this.steun = groep(W.g, poot[0], poot[1], 0);
    W.deel('poot', this.steun);
    this.armen = [1, -1].map((s) => {
      const g = groep(W.g, rotor[0], arm[0] * s, arm[1]);
      W.deel(s > 0 ? 'arml' : 'armr', g);
      const r = groep(g, 0, (rotor[1] - arm[0]) * s, -arm[1]);
      W.deel('rotor', r);
      return { g, r, s };
    });
    this.wielen = [1, -1].map((s) => {
      const g = groep(W.g, 0, wiel[0] * s, wiel[1]);
      if (s < 0) g.rotation.y = Math.PI;
      return { g, m: W.deel('karwiel', g), k: -s / wiel[1] };
    });
    if (M.sc) this.snippers = new Snippers(M, { vooruit: model.rij + 0.5, breed: 3.4, naarMidden: 1.1, hooi: 1 });
  }
  get zij() {
    return 0;
  }
  get lang() {
    return this.model.lang;
  }
  get messen() {
    const h = this.model.breed / 2,
      v = this.model.rotor[0];
    return [this.uit(v, h), this.uit(v, -h)];
  }
  /** uitklappen: de omtrek wordt breder */
  zetOpzij(v) {
    this.opzij = v;
    const k = 1 + (this.model.breed / 2 / SMAL - 1) * zacht(v);
    this.kar.omtrek = this.vorm.map(([a, b]) => [a * k, b]);
  }
  /** in stukjes van een kwart meter, anders komen er bij trage beelden gaten in de rij */
  werk(was, nu) {
    const { land } = this,
      mix = ([a, b], [c, d], t) => [a + (c - a) * t, b + (d - b) * t],
      lijn = (t) => [mix(was[0], nu[0], t), mix(was[1], nu[1], t)],
      n = Math.ceil(Math.max(...[0, 1].map((k) => Math.hypot(nu[k][0] - was[k][0], nu[k][1] - was[k][1]))) / (CEL / 2));
    let som = 0;
    for (let i = 0; i < n; i++) {
      const tot = lijn((i + 1) / n),
        [[ax, az], [bx, bz]] = tot,
        // de rij ligt recht achter het midden van de rotors
        achter = (this.model.rotor[0] - this.model.rij) / this.model.breed,
        op = land.raap(lijn(i / n), tot);
      som += op;
      if (op || this.over)
        this.over = land.leg(op + this.over, (ax + bx) / 2 - (bz - az) * achter, (az + bz) / 2 + (bx - ax) * achter);
    }
    // voor de teller op het erf: vierkante meters waar echt gras lag
    if (som) this.geharkt += this.model.breed * Math.hypot(nu[0][0] - was[0][0], nu[0][1] - was[0][1]);
    return som / 100;
  }
  plaats() {
    const { W, M, model } = this,
      { haak } = model,
      [hx, hz] = this.kar.oog(),
      y = M.ophoging?.(this.x, this.z, this.h) || 0,
      yh = M.ophoging?.(hx, hz, this.h) || 0,
      a = (1 - zacht(this.opzij)) * (RECHTOP - LOS) + (1 - zacht(this.laag)) * LOS;
    this.steun.position.y = haak - 0.56 + 0.1 + 0.4 * (1 - this.poot) - 0.1 * this.poot;
    for (const { g, r, s } of this.armen) {
      g.rotation.z = -s * a;
      // samen vegen ze naar het midden: links draait rechtsom, rechts linksom
      r.rotation.y = -s * this.draai * 0.18;
    }
    for (const w of this.wielen) w.m.rotation.x = (w.m.rotation.x + w.k * this.gerold) % (2 * Math.PI);
    this.gerold = 0;
    this.p.set(this.x, y, this.z);
    this.q.setFromEuler(this.e.set(Math.atan2(yh - y, this.kar.lang), this.kijk, 0));
    W.zet(this.p, this.q);
    this.vers = true;
    this.lampen();
  }
  get vlek() {
    const uit = this.opzij * 1.3;
    const [x, z] = this.uit(1.2, 0);
    return [x, this.M.ophoging?.(x, z, this.h) || 0, z, this.kijk, 1.1 + uit, 1.6, 0.55, 0.45];
  }
  raak(x, z, h, zelf) {
    if (!this.zichtbaar || Math.abs((h || 0) - this.h) > 2 || zelf === this || (zelf && zelf === this.trekker))
      return null;
    const dx = x - this.x,
      dz = z - this.z;
    if (dx * dx + dz * dz > 42) return null;
    const s = Math.sin(this.kijk),
      c = Math.cos(this.kijk),
      v = -s * dx - c * dz,
      l = Math.abs(-c * dx + s * dz),
      breed = SMAL + (this.model.breed / 2 - SMAL) * zacht(this.opzij);
    return (v > -0.6 && v < 3.2 && l < breed) || (v > 0 && v < this.model.lang && l < 0.25) ? this : null;
  }
  hindernis() {
    if (!this.zichtbaar) return [];
    const [x, z] = this.uit(1.6, 0),
      v = this.v || 0;
    return [{ x, z, vx: -Math.sin(this.kijk) * v, vz: -Math.cos(this.kijk) * v, maat: [6, 2.4 + 3 * this.opzij, 2.6] }];
  }
}
