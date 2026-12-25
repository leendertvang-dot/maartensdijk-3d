// Rijden met de sportwagen: model, rijgedrag, botsen en versnellingen. De trekker (boer.js) rijdt met eigen getallen op dezelfde manier.
import * as T from 'three';
import { Voertuig } from './voertuig.js';
import { inStappen } from './stappen.js';
import { afketsen, soepelStap } from './raceauto.js';

const klem = (v, a, b) => Math.max(a, Math.min(b, v)),
  naar = (dt, k) => 1 - Math.exp(-dt * k);
// omtrek die nergens in mag komen: [rechts, achteruit]
const HOEKEN = [
  [-0.82, -2.06],
  [0, -2.22],
  [0.82, -2.06],
  [0.93, -1.3],
  [0.9, -0.45],
  [0.9, 0.45],
  [0.95, 1.3],
  [0.82, 2.08],
  [0, 2.2],
  [-0.82, 2.08],
  [-0.95, 1.3],
  [-0.9, 0.45],
  [-0.9, -0.45],
  [-0.93, -1.3],
];
// zo dicht op elkaar dat een lantaarnpaal er niet tussendoor glipt
export const omtrek = (hoeken) =>
  hoeken.flatMap(([a, b], i) => {
    const [c, d] = hoeken[(i + 1) % hoeken.length],
      n = Math.ceil(Math.hypot(c - a, d - b) / 0.19);
    return Array.from({ length: n }, (_, j) => [a + ((c - a) * j) / n, b + ((d - b) * j) / n]);
  });
/** rijhulp stuurt een stukje mee naar de baan; stuur je zelf de andere kant op, dan win jij */
const meesturen = (jij, hulp) => klem(jij ? jij * (jij * hulp < 0 ? 0.5 : 0.35) + hulp * 0.8 : hulp * 0.5, -1, 1);
export const SPORT = {
  soort: 'auto',
  nr: 1, // nummer voor de bewegingsvector
  basis: 2.66, // afstand tussen de assen
  top: 58,
  achteruit: 9,
  bocht: 2, // je gaat hooguit top * pedaal ** bocht, dus een licht pedaal is stapvoets
  // snelheid waarbij elke versnelling is uitgedraaid, in m/s, en hoe hard hij daarin trekt
  versn: [15, 24, 33, 42, 51, 62],
  trek: [9.4, 7.8, 5.9, 4.4, 3.3, 2.5],
  toeren: { stil: 880, gas: 2600, top: 7100, weg: 900 },
  uitslag: 0.56, // van de voorwielen
  greep: { weg: 15, los: 7.5, gras: 6.5 },
  stroef: { weg: 0.14, los: 0.9, gras: 1.5 },
  handrem: 5.2, // zo hard remt die
  turbo: true,
  breedte: 2.75, // van het vlak waarin zijn schaduw valt
  hoog: 0.6, // midden boven de weg
  voet: [0.86, 2.12], // halve breedte en lengte op de grond
  hoeken: HOEKEN,
};

export class Auto extends Voertuig {
  constructor(M, model, wat = SPORT) {
    super(M, model, wat.nr);
    this.wat = wat;
    this.soort = wat.soort;
    this.breedte = wat.breedte;
    this.voet = wat.voet;
    this.omtrek = omtrek(wat.hoeken);
    this.midden = new T.Vector3();
    // de carrosserie veert los van de wielen
    this.kast = this.anker = new T.Group();
    this.g.add(this.kast);
    this.wielen = [];
    this.bouw(model);
    this.x = this.z = this.kijk = 0;
    this.h = 0; // hoogte van de weg waar hij op staat
    this.v = this.vz = this.draai = this.stuur = 0;
    this.duik = this.hel = this.duikV = this.helV = this.deining = 0;
    this.toeren = 900;
    this.pedaal = this.terug = 0; // gas vooruit en achteruit, loopt geleidelijk op
    this.vlot = 0; // hoe snel hij met de snelheidsregeling optrekt of afremt, in m/s²
    this.versnelling = 1;
    this.schakel = 0;
    this.slip = 0;
    this.ruig = false; // naast de weg
    this.schok = 0;
    this.hop = this.op = 0; // hoogte boven de weg na een schans, en hoe snel hij stijgt
    this.zweeft = false;
    this.turbo = 0.5; // wat er in de fles zit
    this.turboAan = false;
    this.druk = 0; // loopt met de turbo mee, voor de camera
    this.tijd = 0;
    this.motor = false;
    this.hulp = null; // geeft de rijhulp in een race, zie Race.hulp
    this.in = { gas: 0, rem: 0, stuur: 0, hand: 0, turbo: 0, tempo: null };
    this.p = new T.Vector3();
    this.q = new T.Quaternion();
    this.e = new T.Euler();
  }
  /** de delen van het model op hun plek */
  bouw(model) {
    for (const n of ['romp', 'binnen', 'glas']) this.deel(n, this.kast);
    const [sx, sy, sz] = model.stuur,
      kolom = new T.Group();
    kolom.position.set(-sy, sz, -sx);
    kolom.rotation.x = -model.stuurhoek;
    this.kast.add(kolom);
    this.stuurwiel = this.deel('stuur', kolom);
    for (const [i, [x, y]] of model.assen.entries())
      for (const s of [-1, 1]) {
        const n = new T.Group(),
          kant = new T.Group();
        n.position.set(s * y, model.straal, -x);
        if (s > 0) kant.rotation.y = Math.PI;
        n.add(kant);
        this.g.add(n);
        this.deel('klauw', kant);
        this.wielen.push({ n, w: this.deel('wiel', kant), s, voor: !i, straal: model.straal });
      }
  }
  neerzetten(x, z, kijk, h = 0) {
    this.h = this.M.ophoging?.(x, z, h) || 0;
    Object.assign(this, { x, z, kijk, v: 0, vz: 0, draai: 0, stuur: 0, slip: 0, pedaal: 0, terug: 0, vlot: 0 });
    Object.assign(this, { hop: 0, op: 0, zweeft: false, turboAan: false, druk: 0, sprong: true });
    Object.assign(this, { drift: 0, glij: 0, glijV: 0, driftT: 0, bocht: 0, stuurt: 0, trekt: 0, duwV: 0, opzij: 0 }); // zie raceauto.js
    this.plaats(0);
  }
  get snelheid() {
    return Math.abs(this.v);
  }
  /** past de auto hier, met deze neus? geeft de punten die vastzitten */
  vast(x, z, kijk, ruim = 0) {
    const s = Math.sin(kijk),
      c = Math.cos(kijk),
      r = [];
    this.geraakt = null; // het voertuig waar hij tegenaan komt, als het geen muur is
    for (const [a, b] of this.omtrek) {
      const e = 1 + ruim,
        X = x + c * a * e + s * b * e,
        Z = z - s * a * e + c * b * e;
      if (this.M.vast(X, Z, this.h)) r.push([a, b]);
      else {
        const wie = this.M.hinder(X, Z, this);
        if (!wie) continue;
        this.geraakt = wie;
        r.push([a, b]);
      }
    }
    return r;
  }
  /** past hij hier: niets tegen de omtrek en ook niets eronder */
  past(x, z, kijk) {
    if (this.vast(x, z, kijk, 0.08).length) return false;
    const s = Math.sin(kijk),
      c = Math.cos(kijk);
    // stappen kleiner dan een vakje van de botsingskaart, anders blijft een paaltje onder de vloer onopgemerkt
    const [hb, hl] = this.voet;
    for (let b = 0.17 - hl; b < hl - 0.02; b += 0.17)
      for (let a = 0.2 - hb; a < hb - 0.16; a += 0.17)
        if (this.M.vast(x + c * a + s * b, z - s * a + c * b, this.h)) return false;
    return true;
  }
  /** staat er gras, grind of straat onder de wielen */
  ondergrond() {
    const g = this.M.bodem(this.x, this.z, this.h);
    return g === 1 || g === 0 ? 'weg' : g === 7 || g === 8 ? 'los' : 'gras';
  }
  tik(dt) {
    inStappen(dt, (h) => this.stap(h));
    this.plaats(dt);
  }
  stap(dt) {
    if (this.wat.soepel) {
      const { o, lang, uit } = soepelStap(this, dt);
      this.rijden(dt);
      this.veer(dt);
      this.schakelen(dt, null);
      this.wiegen(dt, lang, uit, o);
      return;
    }
    const i = this.in,
      { wat } = this,
      { versn } = wat;
    this.tijd += dt;
    const o = this.ondergrond(),
      greep = wat.greep[o],
      av = Math.abs(this.v);
    this.ruig = o !== 'weg';
    this.spuit(dt);
    // sturen: bij hoge snelheid minder uitslag
    const hulp = this.hulp?.(this),
      // helemaal om is net iets meer dan de banden bij deze vaart kunnen
      maxS = Math.min(wat.uitslag, Math.atan((wat.basis * greep * 1.25) / Math.max(av * av, 1))),
      doel = -(hulp ? meesturen(i.stuur, hulp.stuur) : i.stuur) * maxS,
      // rijhulp: gas los en remmen als je te hard op een bocht af gaat
      teHard = hulp && this.v > hulp.grens ? klem((this.v - hulp.grens) * 0.3, 0, 0.95) : 0,
      gas = teHard ? 0 : i.gas;
    this.stuur += klem(doel - this.stuur, -dt * (1.5 + maxS * 2), dt * (1.5 + maxS * 2));
    const weer = 0.0009 * this.v * av + wat.stroef[o] * klem(this.v, -1, 1),
      tempo = this.motor && !this.zweeft && !this.turboAan && i.tempo;
    // een toets is aan of uit, dus het pedaal komt geleidelijk op: vlot tot een rustig tempo, daarna langzaam
    const vul = (nu, naar_) => nu + klem(naar_ - nu, -dt * 6, dt * (nu < 0.35 ? 1.4 : 0.4));
    if (!tempo) {
      this.pedaal = vul(this.pedaal, this.v < -0.4 ? 0 : i.gas);
      this.terug = vul(this.terug, this.v > 0.4 ? 0 : i.rem);
      this.vlot = 0;
    }
    // gas en rem; rem bij stilstand is achteruit
    let a = 0,
      rem = 0,
      opMotor = 0; // minder gas dan je snelheid vraagt: de motor remt mee
    // in de lucht grijpen de wielen niet
    if (this.zweeft) opMotor = 0;
    else if (tempo) a = this.opTempo(tempo, weer, greep, dt);
    else if (this.turboAan && !teHard) a = 6 + 14 * klem(1 - this.v / (wat.top * 1.3), -0.4, 0.6);
    else if (gas > 0) {
      if (this.v < -0.4) rem = gas;
      else {
        const n = klem(this.versnelling - 1, 0, versn.length - 1),
          trek = Math.min(wat.trek[n], greep * 0.82),
          g = this.pedaal,
          hooguit = wat.top * g ** wat.bocht;
        a = g * trek * (this.schakel > 0 ? 0.15 : 1) * klem((hooguit - this.v) / (1 + 5 * g), 0, 1);
        opMotor = klem((this.v - hooguit - 1) * 0.35, 0, 2);
      }
    }
    if (i.rem > 0 && !this.zweeft && !tempo) {
      if (this.v > 0.4) rem = i.rem;
      else {
        const g = this.terug;
        a = -g * 4.2 * klem((wat.achteruit * g + this.v) / (1 + 2 * g), 0, 1);
      }
    }
    rem = Math.max(rem, this.zweeft ? 0 : teHard);
    let rem_ = rem * greep * 0.98 + (i.hand ? wat.handrem || 5.2 : 0) + opMotor;
    if (!i.gas && !rem && !i.rem && !tempo) rem_ += 0.55; // motorrem
    if (!this.motor) rem_ += 3;
    if (this.zweeft) rem_ = 0;
    const voor = this.v;
    this.v += (a - weer) * dt;
    if (rem_) this.v = Math.abs(this.v) <= rem_ * dt ? (a ? this.v : 0) : this.v - Math.sign(this.v) * rem_ * dt;
    if (tempo && !tempo.doel && Math.abs(this.v) < 0.12) this.v = this.vlot = 0; // echt stilstaan
    const lang = (this.v - voor) / Math.max(dt, 1e-3);
    // draaien om de achteras, begrensd door de grip; handrem laat de achterkant los
    const grens = (greep * (i.hand ? 1.35 : 1)) / Math.max(av, 1.5),
      vraagt = (this.v * Math.tan(this.stuur)) / wat.basis,
      wil = klem(vraagt, -grens, grens) * (i.hand && av > 5 ? 1.7 : 1);
    this.draai += ((this.zweeft ? this.draai * 0.6 : wil) - this.draai) * naar(dt, i.hand ? 4.5 : 10);
    // vraag je meer dan de banden kunnen, dan schuren ze vaart weg: zo kom je de bocht alsnog door
    if (!i.hand && !this.zweeft && av > 5) {
      const over = klem(Math.abs(vraagt) / grens - 1, 0, 1);
      this.v -= Math.sign(this.v) * over * greep * 0.6 * dt;
    }
    // dwars wegglijden (vz: snelheid opzij, naar rechts)
    const uit = this.draai * this.v,
      houd = i.hand ? 2.2 : o === 'weg' ? 11 : 5;
    this.vz += uit * dt * (i.hand ? 0.85 : 0.16);
    this.vz -= klem(this.vz * houd, -greep * 1.3, greep * 1.3) * dt;
    this.slip =
      klem((Math.abs(this.vz) - 0.9) / 3.2 + (rem_ > 9 && av > 6 ? 0.25 : 0), 0, 1) * (o === 'weg' ? 1 : 0.35);
    this.rijden(dt);
    this.veer(dt);
    this.schakelen(dt, tempo);
    this.wiegen(dt, lang, uit, o);
  }
  /** versnelling en toerental bij deze vaart */
  schakelen(dt, tempo) {
    const { wat, in: i } = this,
      { versn } = wat,
      av = Math.abs(this.v);
    // versnellingen en toeren
    this.schakel -= dt;
    // wie rustig rijdt, schakelt vroeg op
    const n = this.versnelling,
      [hoog, laag] = tempo ? [0.4, 0.26] : this.pedaal > 0.6 ? [0.96, 0.72] : [0.62, 0.42];
    if (this.v > 0.2) {
      if (n < versn.length && this.v > versn[n - 1] * hoog && this.schakel < -0.25) {
        this.versnelling++;
        this.schakel = 0.2;
        this.opSchakel?.(1);
      } else if (n > 1 && this.v < versn[n - 2] * laag && this.schakel < -0.25) {
        this.versnelling--;
        this.schakel = 0.14;
        this.opSchakel?.(-1);
      }
    } else this.versnelling = 1;
    const t = !this.motor
      ? 0
      : Math.max(
          wat.toeren.stil + this.pedaal * (av < 1 ? wat.toeren.gas : 0),
          (av / versn[this.versnelling - 1]) * wat.toeren.top * (this.v < 0 ? 1.6 : 1) +
            (i.gas && av < 6 ? wat.toeren.weg * (tempo ? this.pedaal : 1) : 0),
        );
    this.toeren += (t - this.toeren) * naar(dt, this.schakel > 0 ? 14 : 9);
  }
  /** de carrosserie op zijn veren; lang en uit = hoe hard hij optrekt en opzij wil, o = de ondergrond */
  wiegen(dt, lang, uit, o) {
    const av = Math.abs(this.v);
    // veren: neus omhoog bij gas, omlaag bij remmen, overhellen in de bocht
    // als een echte veer, dus hij schiet een beetje door en zakt dan terug
    const veer = (n, doel) => {
      const s = `${n}V`;
      this[s] += ((doel - this[n]) * 130 - this[s] * 11) * dt;
      this[n] += this[s] * dt;
    };
    veer('duik', klem(lang, -11, 9) * 0.0036);
    veer('hel', klem(uit, -11, 11) * -0.0058);
    const ruw = (o === 'weg' ? 0.0011 : 0.0055) * Math.min(1, av / 9);
    this.deining = (Math.sin(this.tijd * 31) + Math.sin(this.tijd * 47 + 1)) * ruw;
    this.schok *= Math.exp(-dt * 6);
  }
  /**
   * De snelheidsregeling (tempo.js): in een vast tempo naar de gevraagde snelheid, en die precies aanhouden, ook in het gras.
   * Geeft hoe hard de motor trekt of remt, in m/s². De eerste halve tel komt op, zodat je geen schok voelt.
   */
  opTempo({ doel, op, af }, weer, greep, dt) {
    const erbij = doel * this.v >= 0 && Math.abs(doel) > Math.abs(this.v),
      most = erbij ? op : af,
      wil = klem((doel - this.v) * 2.4, -most, most);
    this.vlot += klem(wil - this.vlot, -dt * 12, dt * 12);
    const a = klem(this.vlot + weer, -greep * 0.9, greep * 0.82);
    // voor het geluid: hoe hard de motor daarvoor werkt
    this.pedaal += (klem(Math.abs(erbij ? a : 0) / 6, 0, 1) - this.pedaal) * naar(dt, 7);
    this.in.gas = this.pedaal;
    this.terug = 0;
    return a;
  }
  /** turbo: knijpt de fles leeg; driften en springen vullen hem weer */
  spuit(dt) {
    const i = this.in;
    if (!this.wat.turbo) return;
    const was = this.turboAan;
    // hij begint pas als er weer een beetje in zit, anders stottert hij
    this.turboAan = !!i.turbo && this.motor && this.v > -0.4 && this.turbo > (was ? 0 : 0.1);
    if (this.turboAan) this.turbo -= dt / 3;
    else this.turbo += dt * (this.zweeft ? 0.45 : this.slip > 0.25 && Math.abs(this.v) > 7 ? 0.24 : 0.02);
    this.turbo = klem(this.turbo, 0, 1);
    this.druk += ((this.turboAan ? 1 : 0) - this.druk) * naar(dt, 5);
    if (this.turboAan && !was) this.opTurbo?.();
  }
  /** over een schans omhoog, en daarna door de lucht tot hij weer op de weg staat */
  veer(dt) {
    const h = this.M.schans?.(this.x, this.z) || 0;
    if (!this.zweeft) {
      if (h < this.hop - 0.06) {
        this.zweeft = true;
        this.vlucht = 0;
      } else {
        // langs een schans rijden tilt hem niet ineens op
        const op = Math.min(h, this.hop + Math.max(1.2, Math.abs(this.v) * 0.5) * dt);
        this.op = klem((op - this.hop) / Math.max(dt, 1e-3), 0, 9.5);
        this.hop = op;
        return;
      }
    }
    this.vlucht += dt;
    this.op -= 12 * dt;
    this.hop += this.op * dt;
    if (this.hop > h) return;
    const klap = klem(-this.op / 14, 0, 0.6);
    this.zweeft = false;
    this.hop = h;
    this.op = 0;
    this.schok = Math.max(this.schok, klap);
    this.opNeer?.(this.vlucht, klap);
  }
  rijden(dt) {
    // kleine stappen; in een bocht zwaaien de hoeken extra ver uit
    const stap = Math.max(
        1,
        Math.ceil(((Math.abs(this.v) + Math.abs(this.vz) + Math.abs(this.draai) * this.voet[1]) * dt) / 0.12),
      ),
      d = dt / stap;
    let geraakt = 0;
    for (let k = 0; k < stap; k++) {
      const kijk = this.kijk + this.draai * d,
        s = Math.sin(kijk),
        c = Math.cos(kijk),
        zij = this.vz + (this.opzij || 0), // opzij: een zet van een ander, zie raceauto.js
        x = this.x + (-s * this.v + c * zij) * d,
        z = this.z + (-c * this.v - s * zij) * d,
        raak = this.vast(x, z, kijk);
      if (!raak.length) {
        this.verzet(x, z, kijk);
        continue;
      }
      if (Math.abs(this.v) < 1.5 && this.wring(dt)) return;
      // van de geraakte kant af duwen en langs het obstakel schuiven
      const { schuin = 0.55, klap = 0.45 } = this.wat;
      let nx = 0,
        nz = 0;
      for (const [a, b] of raak) {
        nx -= c * a + s * b * schuin;
        nz -= -s * a + c * b * schuin;
      }
      const l = Math.hypot(nx, nz) || 1;
      nx /= l;
      nz /= l;
      if (this.wat.soepel) {
        if (!this.glijLangs(nx, nz, s, c) || ++geraakt > 3) return;
        continue;
      }
      const wx = -s * this.v + c * this.vz,
        wz = -c * this.v - s * this.vz,
        in_ = wx * nx + wz * nz;
      if (in_ < 0) {
        const ux = wx - nx * in_ * 1.18,
          uz = wz - nz * in_ * 1.18;
        this.v = -s * ux - c * uz;
        this.vz = c * ux - s * uz;
        // schampen draait de neus van de muur af
        const a = raak.reduce((t, q) => t + q[0], 0) / raak.length,
          b = raak.reduce((t, q) => t + q[1], 0) / raak.length;
        this.draai += klem((a * (b < 0 ? 1 : -1) * -in_) / 26, -0.9, 0.9);
        if (in_ < -1.2) {
          const kr = Math.min(1, -in_ / 14);
          this.v *= 1 - kr * klap;
          if (kr > this.schok) {
            this.schok = kr;
            this.opStoot?.(kr);
          }
        }
      }
      for (const m of [0.05, 0.12, 0.25])
        if (!this.vast(this.x + nx * m, this.z + nz * m, this.kijk).length) {
          this.verzet(this.x + nx * m, this.z + nz * m, this.kijk);
          return;
        }
      // echt klem: dan loopt de snelheid niet op, en kan hij zich eruit wringen
      this.v = klem(this.v, -1.4, 1.4);
      this.vz = 0;
      return;
    }
  }
  /** in een race: langs het obstakel verder met bijna dezelfde vaart. Geeft of hij verder kan */
  glijLangs(nx, nz, s, c) {
    const leid = this.leid?.(),
      wie = this.geraakt,
      // rijdt de ander zelf ook, dan telt alleen het verschil in vaart
      heen = wie ? (wie.kijk ?? wie.r - Math.PI / 2) : 0, // op de snelweg is r de hoek vanaf het oosten
      mee = wie?.v > 3 ? [-Math.sin(heen) * wie.v, -Math.cos(heen) * wie.v] : null,
      [mx, mz] = mee || [0, 0],
      { ga, klap } = afketsen(
        [nx, nz],
        [-s * this.v + c * this.vz - mx, -c * this.v - s * this.vz - mz],
        mee ? null : leid,
      ),
      nieuw = this.tijd - (this.raakte ?? -9) > 0.35;
    this.raakte = this.tijd;
    // alleen de eerste tik kost vaart, daarna schuur je er gewoon langs
    const f = nieuw ? 1 - klap * 0.22 : 1,
      [x, z] = [ga[0] * f + mx, ga[1] * f + mz],
      hard = Math.hypot(x, z);
    if (hard > 2) {
      // de neus draait mee met waar je heen gaat
      const scheef = Math.atan2(-x, -z) - this.kijk,
        e = Math.atan2(Math.sin(scheef), Math.cos(scheef));
      this.draai = klem(e * 5, -2.4, 2.4);
      this.bocht = this.glijV = 0;
      this.v = -s * x - c * z;
      this.vz = c * x - s * z;
    } else {
      this.v *= 0.5;
      this.vz = this.trekt = 0;
    }
    if (nieuw && klap > 0.06) {
      this.schok = Math.max(this.schok, klap * 0.7);
      this.opStoot?.(klap);
    }
    const [ix, iz] = leid ? leid.in : [0, 0];
    for (const [a, b] of [
      [nx * 0.04, nz * 0.04],
      [ix * 0.06, iz * 0.06],
      [nx * 0.12, nz * 0.12],
      [ix * 0.16, iz * 0.16],
      [(nx + ix) * 0.2, (nz + iz) * 0.2],
    ])
      if ((a || b) && !this.vast(this.x + a, this.z + b, this.kijk).length) {
        this.verzet(this.x + a, this.z + b, this.kijk);
        return true;
      }
    if (!mee) this.v *= 0.7; // wie zelf rijdt, is zo weer weg
    return false;
  }
  /** klem tussen twee dingen: stapvoets verder door de neus iets te draaien. Geeft of dat lukte. */
  wring(dt) {
    const stap = Math.sign(this.v) * dt * 0.8;
    for (const draai of [0.35, -0.35, 1, -1]) {
      const kijk = this.kijk + draai * dt,
        x = this.x - Math.sin(kijk) * stap,
        z = this.z - Math.cos(kijk) * stap;
      if (this.vast(x, z, kijk).length) continue;
      this.verzet(x, z, kijk);
      this.vz = this.draai = 0;
      return true;
    }
    return false;
  }
  /** naar een plek waar vast() net niets vond; de trekker neemt hier zijn kar mee */
  verzet(x, z, kijk) {
    this.x = x;
    this.z = z;
    this.kijk = kijk;
    this.h = this.M.ophoging?.(x, z, this.h) || 0;
  }
  plaats(dt) {
    const weg = this.v * dt,
      { basis, hoog } = this.wat;
    for (const r of this.wielen) {
      if (r.voor) r.n.rotation.y = this.stuur;
      if (r.voor || !this.in.hand) r.w.rotation.x += (weg / r.straal) * r.s;
    }
    if (this.stuurwiel) this.stuurwiel.rotation.z = this.stuur * 7.5;
    const tr = this.schok * 0.03 * Math.sin(this.tijd * 57);
    this.kast.position.y = this.deining + tr;
    this.kast.rotation.set(this.duik + tr * 0.4, 0, this.hel + tr * 0.3, 'YXZ');
    this.U.uLamp.value.set(
      this.motor ? 1 : 0.25,
      this.motor ? 0.55 : 0.12,
      (this.in.rem > 0 && this.v > 0.4) || this.vlot * Math.sign(this.v) < -1 ? 1 : 0,
      Math.abs(this.stuur) > 0.2 && Math.abs(this.v) < 9 && this.tijd % 0.8 < 0.42 ? 1 : 0,
    );
    // op de overweg loopt de weg iets omhoog
    const op = (b) =>
        this.M.ophoging?.(this.x + Math.sin(this.kijk) * b, this.z + Math.cos(this.kijk) * b, this.h) || 0,
      voor = op(-basis / 2),
      achter = op(basis / 2),
      y = (voor + achter) / 2 + this.hop,
      // op een schans en in de lucht wijst de neus de kant op die hij gaat
      neus = Math.atan2(this.op, Math.max(12, Math.abs(this.v))) * 0.8;
    this.neus = (this.neus || 0) + (neus - (this.neus || 0)) * naar(dt, 8);
    this.midden.set(this.x, hoog + y, this.z);
    this.e.set(Math.atan((voor - achter) / basis) + this.neus, this.kijk, 0, 'YXZ');
    this.zet(this.p.set(this.x, y, this.z), this.q.setFromEuler(this.e));
  }
}
