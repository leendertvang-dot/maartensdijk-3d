// De balenpers achter de trekker: raapt de rij op, en is de kamer vol dan remt de trekker vanzelf af, gaat het net eromheen en
// rolt er een baal uit. Koppelen gaat zoals bij de maaier. Wat er met het gras gebeurt staat in land.js, de baal in balen.js.
import { rondom } from './kar.js';
import { groep, Maaier } from './maaier.js';
import { Snippers } from './snippers.js';
import { Voertuig } from './voertuig.js';

const NR = 51, // nummer voor de bewegingsvector, zie beeld.js
  BAAL = 46000, // zoveel los gras gaat er in een baal, dat is ongeveer 50 meter rij
  NET = 1.7, // zo lang duurt het om het net eromheen te draaien, in seconden
  KLEP = 1.25, // zo ver gaat de klep open, in radialen
  TIL = 0.42, // en zo ver gaat de opraper omhoog
  KRUIP = 0.02, // m/s; zo stil staat de trekker, 0 betekent geen grens
  STIL = 0.6, // m/s; zo langzaam moet hij staan om te lossen
  klem = (v, a, b) => Math.max(a, Math.min(b, v)),
  naar = (v, doel, stap) => v + klem(doel - v, -stap, stap),
  zacht = (t) => t * t * (3 - 2 * t);

export class Pers extends Maaier {
  /** alles wat vastligt voor de eerste stap; de maaier roept dit aan */
  maak() {
    this.soort = 'pers';
    this.nr = NR;
    this.midden = [0.5, 0];
    this.half = [1.2, 1.4];
    this.inhoud = 0; // los gras in de kamer
    this.gemaakt = 0; // balen, sinds het begin
    this.fase = 'raapt'; // raapt, net, open, dicht
    this.duurt = 0;
    this.klep = 0; // 0 = dicht, 1 = open
    this.vorm = rondom([
      [-1.2, -1.75],
      [1.2, -1.75],
      [1.2, 0.95],
      [-1.2, 0.95],
    ]);
  }
  bouw(model) {
    const { M } = this,
      { klep, draai, haspel, wiel, poot } = model,
      W = (this.W = new Voertuig(M, model, NR));
    M.voertuigen.add(W.g);
    this.sch.add(W.sch);
    W.U.uLak.value.set(0.4, 0.13, 0.015);
    W.U.uLak2.value.set(0.045, 0.05, 0.055);
    W.deel('frame');
    this.steun = groep(W.g, poot[0], poot[1], 0);
    W.deel('poot', this.steun);
    this.achter = groep(W.g, klep[0], 0, klep[1]);
    W.deel('klep', this.achter);
    this.voor = groep(W.g, draai[0], 0, draai[1]);
    W.deel('opraper', this.voor);
    this.haspel = groep(this.voor, haspel[0] - draai[0], 0, haspel[1] - draai[1]);
    W.deel('haspel', this.haspel);
    this.wielen = [1, -1].map((s) => {
      const g = groep(W.g, 0, wiel[0] * s, wiel[1]);
      if (s < 0) g.rotation.y = Math.PI;
      return { g, m: W.deel('karwiel', g), k: -s / wiel[1] };
    });
    if (M.sc) this.snippers = new Snippers(M, { vooruit: haspel[0], breed: 1.5, naarMidden: 0.3, hooi: 1 });
  }
  get zij() {
    return 0;
  }
  get lang() {
    return this.model.lang;
  }
  /** de lijn waar de tanden de grond raken */
  get messen() {
    const h = this.model.breed / 2,
      v = this.model.haspel[0];
    return [this.uit(v, h), this.uit(v, -h)];
  }
  /** is hij vol, dan komt de trekker vanzelf tot stilstand, ook met het gas erop */
  get hooguit() {
    const { fase, wil } = this;
    // opgetild mag hij wel weg, als er achter hem geen plek is
    if (fase === 'net') return wil ? KRUIP : super.hooguit;
    // en verder pas als de opraper weer op de grond staat
    if (fase !== 'raapt' || (wil && !this.maait)) return KRUIP;
    return super.hooguit;
  }
  /** hoe vol de kamer is, 0 tot 1 */
  get vol() {
    return Math.min(1, this.inhoud / BAAL);
  }
  /** maak van wat erin zit ook een baal, voor de laatste */
  afronden() {
    if (this.fase === 'raapt' && this.vol > 0.35) this.inhoud = BAAL;
  }
  zetOpzij(v) {
    this.opzij = v;
    this.kar.omtrek = this.vorm;
  }
  naarFase(fase) {
    this.fase = fase;
    this.duurt = 0;
  }
  beweeg(dt) {
    const omlaag = this.wil ? 1 : 0, // ook tijdens het lossen, anders blijft daar een stuk rij liggen
      was = this.laag;
    this.laag = naar(this.laag, omlaag, dt / 1.1);
    this.toeren = naar(this.toeren, this.wil || this.fase === 'net' ? 1 : 0, dt / 1.6);
    this.draai = (this.draai + this.toeren * (this.fase === 'raapt' ? 1 : 0.25) * dt * 13) % (Math.PI * 2);
    this.duurt += dt;
    this.lossen(dt);
    this.werkt = Math.max(
      this.laag !== was || this.fase === 'open' || this.fase === 'dicht' ? 1 : 0,
      this.toeren * 0.8,
    );
  }
  /** vol: net eromheen, klep open, baal eruit, klep dicht */
  lossen(dt) {
    const { fase, op } = this;
    if (fase === 'raapt') {
      if (this.inhoud < BAAL) return;
      this.naarFase('net');
      op.zeg?.('net');
      op.geluid?.('greep', 0.7, this.x, this.z);
    } else if (fase === 'net') {
      if (this.duurt < NET || Math.abs(this.v) > STIL) return;
      if (!this.ruimte()) {
        // achter hem staat iets: dan mag de trekker een stukje verder
        if (!this.gewaarschuwd) op.zeg?.('geenplek');
        this.gewaarschuwd = true;
        return;
      }
      this.gewaarschuwd = false;
      this.naarFase('open');
    } else if (fase === 'open') {
      const was = this.klep;
      this.klep = naar(was, 1, dt / 1.1);
      if (was < 0.75 && this.klep >= 0.75) {
        const { kamer } = this.model,
          [x, z] = this.uit(kamer[0] - 0.5, 0);
        this.inhoud = Math.max(0, this.inhoud - BAAL);
        this.gemaakt++;
        op.baal?.(x, z, this.kijk, this.p.y + kamer[1]);
      }
      if (this.duurt > 2) this.naarFase('dicht');
    } else {
      this.klep = naar(this.klep, 0, dt / 1.1);
      if (!this.klep) this.naarFase('raapt');
    }
  }
  /** past er een baal achter? */
  ruimte() {
    const { M } = this;
    for (const v of [-1.6, -2.3, -3])
      for (const l of [-0.65, 0, 0.65]) if (M.vast(...this.uit(v, l), this.h)) return false;
    return true;
  }
  werk(was, nu) {
    const op = this.land.raap(was, nu);
    this.inhoud += op;
    if (op) this.land.opWerk?.('raap', was, nu);
    return op / 100;
  }
  plaats() {
    const { W, M, model } = this,
      { haak } = model,
      [hx, hz] = this.kar.oog(),
      y = M.ophoging?.(this.x, this.z, this.h) || 0,
      yh = M.ophoging?.(hx, hz, this.h) || 0;
    this.steun.position.y = haak - 0.56 + 0.1 + 0.4 * (1 - this.poot) - 0.1 * this.poot;
    this.achter.rotation.x = -zacht(this.klep) * KLEP;
    this.voor.rotation.x = (1 - zacht(this.laag)) * TIL;
    this.haspel.rotation.x = this.draai;
    for (const w of this.wielen) w.m.rotation.x = (w.m.rotation.x + w.k * this.gerold) % (2 * Math.PI);
    this.gerold = 0;
    this.p.set(this.x, y, this.z);
    // tijdens het draaien van het net schudt hij een beetje
    const tril = this.toeren * 0.0012 * Math.sin(this.draai * 5) * (this.v || this.fase === 'net' ? 1 : 0.4);
    this.q.setFromEuler(this.e.set(Math.atan2(yh - y, this.kar.lang) + tril, this.kijk, 0));
    W.zet(this.p, this.q);
    this.vers = true;
    this.lampen();
  }
  get vlek() {
    const [x, z] = this.uit(0.35, 0);
    return [x, this.M.ophoging?.(x, z, this.h) || 0, z, this.kijk, 1.05, 1.25, 0.6, 0.7];
  }
  raak(x, z, h, zelf) {
    if (!this.zichtbaar || Math.abs((h || 0) - this.h) > 2 || zelf === this || (zelf && zelf === this.trekker))
      return null;
    const dx = x - this.x,
      dz = z - this.z;
    if (dx * dx + dz * dz > 26) return null;
    const s = Math.sin(this.kijk),
      c = Math.cos(this.kijk),
      v = -s * dx - c * dz,
      l = Math.abs(-c * dx + s * dz);
    return (v > -0.95 && v < 1.75 && l < 1.2) || (v > 0 && v < this.model.lang && l < 0.3) ? this : null;
  }
  hindernis() {
    if (!this.zichtbaar) return [];
    const [x, z] = this.uit(1.2, 0),
      v = this.v || 0;
    return [{ x, z, vx: -Math.sin(this.kijk) * v, vz: -Math.cos(this.kijk) * v, maat: [5, 2.5, 2.3] }];
  }
}
