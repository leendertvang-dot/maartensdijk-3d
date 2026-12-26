// De kipper achter je eigen trekker: dezelfde als die op de Dorpsweg, maar nu kan de bak omhoog. Dan zwaait de klep open en
// glijdt het gras eruit, op een hoop. Koppelen gaat zoals bij de maaier, de knoppen staan in kipklus.js.
import { rondom } from './kar.js';
import { groep, Maaier } from './maaier.js';
import { Snippers } from './snippers.js';
import { inStappen } from './stappen.js';
import { Voertuig } from './voertuig.js';

const NR = 52, // nummer voor de bewegingsvector, zie beeld.js
  SCHUIN = 0.84, // zo ver gaat de bak omhoog, in radialen
  GLIJDT = 0.5, // vanaf hier begint het gras te schuiven
  LEEG = 3.2, // zo lang duurt het tot alles eruit is, in seconden
  HOOP = -3, // de hoop komt zo ver achter de as
  STAP = 1.4, // m/s; harder mag je niet met de bak omhoog
  WEIDE = 4,
  klem = (v, a, b) => Math.max(a, Math.min(b, v)),
  naar = (v, doel, stap) => v + klem(doel - v, -stap, stap);

export class Kipper extends Maaier {
  /** alles wat vastligt voor de eerste stap; de maaier roept dit aan */
  maak() {
    this.soort = 'kipper';
    this.nr = NR;
    this.midden = [0.35, 0];
    this.half = [2.35, 1.2];
    this.vol = 1; // hoeveel er nog in zit, 0 tot 1
    this.gelost = 0; // hoeveel er op de hoop ligt
    this.kiep = 0;
    this.vrachten = 0; // sinds het begin
    this.los = HOOP;
    this.vorm = [
      ...rondom([
        [-1.08, -2.65],
        [1.08, -2.65],
        [1.08, 2],
        [-1.08, 2],
      ]),
      [0, -3.1],
    ];
  }
  bouw(model) {
    const { M } = this,
      { kiep, klep, vloer, cilinder, wielen } = model,
      [, y, r] = wielen.kar,
      W = (this.W = new Voertuig(M, model, NR));
    M.voertuigen.add(W.g);
    this.sch.add(W.sch);
    // zelfde kleuren als die op de Dorpsweg
    W.U.uLak.value.set(0.035, 0.1, 0.05);
    W.U.uLak2.value.set(0.56, 0.52, 0.42);
    W.deel('kipper');
    // de bak draait om zijn achterkant; het model zelf staat op de as, dus dat schuift terug
    this.bak = groep(W.g, kiep[0], 0, kiep[1]);
    const terug = (ouder, x, z) => groep(ouder, -x, 0, -z);
    W.deel('bak', terug(this.bak, ...kiep));
    this.klep = groep(this.bak, klep[0] - kiep[0], 0, klep[1] - kiep[1]);
    W.deel('klep', terug(this.klep, ...klep));
    this.vracht = groep(this.bak, -kiep[0], 0, vloer - kiep[1]);
    W.deel('vracht', terug(this.vracht, 0, vloer));
    this.cilinder = groep(W.g, cilinder[0][0], 0, cilinder[0][1]);
    W.deel('cilinder', this.cilinder);
    // de gele kipper heeft twee assen, zie gelekipper.js
    this.wielen = (model.assen || [0]).flatMap((as) =>
      [1, -1].map((s) => {
        const g = groep(W.g, as, y * s, r);
        if (s < 0) g.rotation.y = Math.PI;
        return { g, m: W.deel('karwiel', g), k: -s / r };
      }),
    );
    // de hoop ligt stil, dus zonder eigen nummer
    this.H = new Voertuig(M, model, 0);
    M.voertuigen.add(this.H.g);
    M.sch?.add(this.H.sch);
    this.H.deel('hoop');
    this.H.toon(false);
    if (M.sc) this.snippers = new Snippers(M, { vooruit: -2.5, breed: 2, naarMidden: 0.2 });
  }
  get zij() {
    return 0;
  }
  get lang() {
    return this.model.dissel;
  }
  get messen() {
    return null;
  }
  get hooguit() {
    return this.kiep > 0 || this.wil ? STAP : 0;
  }
  zetOpzij() {
    this.kar.omtrek = this.vorm;
  }
  /** een nieuwe lading als je hem opnieuw aanhangt */
  koppel(trekker) {
    super.koppel(trekker);
    if (trekker) this.vol = 1;
  }
  /** mag er hier gekiept worden? geeft waarom niet */
  waarom() {
    if (Math.abs(this.v) > 0.6) return 'stilstaan';
    if (!this.vol) return 'leeg';
    if (this.M.bodem(...this.uit(this.los, 0), this.h) !== WEIDE) return 'ver';
    for (const v of [this.los + 0.7, this.los, this.los - 0.8])
      for (const l of [-1, 0, 1]) if (this.M.vast(...this.uit(v, l), this.h)) return 'geenplek';
    return null;
  }
  beweeg(dt) {
    const was = this.kiep;
    this.kiep = naar(was, this.wil ? SCHUIN : 0, dt * (this.wil ? 0.24 : 0.36));
    this.werkt = this.kiep > was ? 1 : this.kiep < was ? 0.35 : 0;
    this.glijdt = this.kiep > GLIJDT && this.vol > 0;
    if (!this.glijdt) return;
    if (!this.gelost || !this.vlakbij()) this.leg();
    // eerst een beetje, dan alles tegelijk
    const stap = Math.min(this.vol, (dt / LEEG) * klem((this.kiep - GLIJDT) / 0.12, 0.15, 1));
    this.vol = this.vol - stap < 1e-6 ? 0 : this.vol - stap;
    this.gelost = Math.min(1, this.gelost + stap);
    if (!this.vol) {
      this.vrachten++;
      this.wil = false;
      this.op.zeg?.('leeg');
    }
  }
  /** ligt de hoop nog achter de bak? */
  vlakbij() {
    const [x, z] = this.uit(this.los, 0);
    return Math.hypot(x - this.hoop.x, z - this.hoop.z) < 1.2;
  }
  /** hier komt een nieuwe hoop, de vorige is dan weg */
  leg() {
    const [x, z] = this.uit(this.los, 0);
    this.hoop = { x, z, kijk: this.kijk, y: this.M.ophoging?.(x, z, this.h) || 0 };
    this.gelost = 0;
    this.H.sprong = true;
    this.H.toon(true);
  }
  tik(dt) {
    if (!this.zichtbaar) return;
    const t = this.trekker;
    this.v = t ? t.v : 0;
    this.glijdt = false;
    if (t?.motor) inStappen(dt, (h) => this.beweeg(h));
    else this.werkt = 0;
    this.zwaar = 0.1 + 0.65 * this.vol;
    this.plaats();
    this.snippers?.tik(dt, this.glijdt ? 1 : 0, this);
  }
  plaats() {
    const { W, H, M, vol, hoop } = this,
      [hx, hz] = this.kar.oog(),
      y = M.ophoging?.(this.x, this.z, this.h) || 0,
      yh = M.ophoging?.(hx, hz, this.h) || 0;
    this.bak.rotation.x = this.kiep;
    // de klep blijft recht hangen, en het gras duwt hem verder open
    const duwt = klem((this.kiep - GLIJDT) / 0.15, 0, 1) * klem(vol * 6, 0, 1);
    this.duw = naar(this.duw || 0, duwt, 0.05);
    this.klep.rotation.x = -this.kiep - this.duw * 0.35;
    // de cilinder wijst van het raam naar zijn oog onder de bak
    const { kiep, cilinder } = this.model,
      [[cx, cz], [ox, oz]] = cilinder,
      s = Math.sin(this.kiep),
      c = Math.cos(this.kiep),
      dx = kiep[0] + (ox - kiep[0]) * c - (oz - kiep[1]) * s - cx,
      dz = kiep[1] + (ox - kiep[0]) * s + (oz - kiep[1]) * c - cz;
    this.cilinder.rotation.x = -Math.atan2(dx, dz);
    this.cilinder.scale.y = Math.hypot(dx, dz);
    // wat erin zit zakt in en schuift naar de klep
    this.vracht.visible = vol > 0.02;
    this.vracht.scale.set(0.985, Math.max(0.02, vol), 1);
    this.vracht.position.z = this.model.kiep[0] + (1 - vol) * 0.25;
    for (const w of this.wielen) w.m.rotation.x = (w.m.rotation.x + w.k * this.gerold) % (2 * Math.PI);
    this.gerold = 0;
    this.p.set(this.x, y, this.z);
    this.q.setFromEuler(this.e.set(Math.atan2(yh - y, this.kar.lang), this.kijk, 0));
    W.zet(this.p, this.q);
    if (hoop) {
      const maat = Math.cbrt(this.gelost);
      H.g.scale.set(maat, maat, maat);
      H.zet(this.p.set(hoop.x, hoop.y, hoop.z), this.q.setFromEuler(this.e.set(0, hoop.kijk, 0)));
      this.p.y = y;
    }
    this.vers = true;
    this.lampen();
  }
  bij(oog, f) {
    super.bij(oog, f);
    const { hoop } = this;
    if (hoop) this.H.g.visible = Math.hypot(oog.x - hoop.x, oog.z - hoop.z, oog.y) < 300 * f;
  }
  get vlek() {
    const [x, z] = this.uit(0.35, 0);
    return [x, this.M.ophoging?.(x, z, this.h) || 0, z, this.kijk, 1.15, 2.3, 0.6, 0.7];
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
    return (v > -2.05 && v < 2.7 && l < 1.2) || (v > 0 && v < this.model.dissel && l < 0.3) ? this : null;
  }
  hindernis() {
    if (!this.zichtbaar) return [];
    const [x, z] = this.uit(0.8, 0),
      v = this.v || 0;
    return [{ x, z, vx: -Math.sin(this.kijk) * v, vz: -Math.cos(this.kijk) * v, maat: [5.6, 2.5, 2.3] }];
  }
}
