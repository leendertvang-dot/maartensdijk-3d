// Maaien op het scherm: aankoppelen, de knop, uitleg, hoeveel er al gemaaid is en het weiland op de kaart. Het werk zelf doet
// maaier.js. Hoort bij balenklus.js: die verdeelt de toetsen tussen de balenwagen en de maaier.
import { HOOG, STOPPEL } from './land.js';
import { Maaier } from './maaier.js';
import { bijTaal, t } from './taal.js';
import { laadModel } from './voertuig.js';

const $ = (s) => document.querySelector(s),
  STAAT = (HOOG + STOPPEL) / 2,
  VAK = 5, // meter, op de kaart
  KLAAR = 0.97, // de hoek langs de schuine sloot is lastig, dus een randje mag blijven staan
  GROEI = 1 / 60; // dagen per seconde: in tien minuten staat het gras weer hoog

const HULP = {
  toetsen: [
    ['E', 'maaien of optillen'],
    ['W S', 'gas en rem'],
    ['A D', 'sturen, ook achteruit'],
    ['C', 'andere camera'],
    ['B', 'maaier afkoppelen'],
    ['X', 'uitstappen'],
  ],
  tik: [
    ['Schijven', 'maaien of optillen'],
    ['Wagen', 'maaier afkoppelen'],
    ['Links slepen', 'gas, rem en sturen'],
  ],
  pad: [
    ['RB', 'maaien of optillen'],
    ['RT LT', 'gas en rem'],
    ['Linker stick', 'sturen, ook achteruit'],
    ['Kruisje rechts', 'maaier afkoppelen'],
  ],
};
const ZIN = {
  stilstaan: ['Zet de trekker eerst stil.', 2000],
  geenplek: ['De maaier kan hier niet opzij. Rijd een stukje verder het land in.', 3600],
  inklappen: ['De maaier klapt in. Druk daarna nog een keer.', 3000],
  ver: ['Hier valt niets te maaien. Het weiland staat groen op de kaart.', 3600],
  plek: ['Hier is geen plek voor de maaier. Rijd naar een recht stuk weg of het land in.', 4200],
  tik: ['Rijd naar het groene weiland op de kaart en tik op de schijven. De maaier werkt rechts naast je.', 6500],
  pad: ['Rijd naar het groene weiland op de kaart en druk op RB. De maaier werkt rechts naast je.', 6500],
  toets: ['Rijd naar het groene weiland op de kaart en druk op E. De maaier werkt rechts naast je.', 6500],
  af: ['Het hele weiland is gemaaid. Goed gewerkt! Het gras groeit vanzelf weer.', 6500],
};
const TEKEN =
  '<circle cx="6.500" cy="16" r="3.500"/><circle cx="17.500" cy="16" r="3.500"/><path d="M6.500 16h.01M17.500 16h.01M4 10C4 7 3 5 2 4M9 10c0-3 1-5 2-6M14 10c0-3-1-5-1.500-6M20 10c0-3 1-5 2-6"/>';

export class Maaiklus {
  /** app zoals in balenklus.js; wat = wat bij de hark anders is */
  constructor(app, wat = {}) {
    Object.assign(this, app);
    this.wat = {
      model: 'maaier',
      Soort: Maaier,
      vak: 'm_maaivak',
      zin: ZIN,
      hulp: HULP,
      teken: TEKEN,
      knop: 'Maaien of optillen',
      eenheid: '% gemaaid',
      kleur: '#3f9c35',
      ...wat,
    };
    this.klaar = this.af = false;
    this.wacht = 0;
    this.deel = 0; // hoeveel er gemaaid is, 0 tot 1
    // de teller staat naast die van de balen
    const p = document.createElement('p'),
      s = document.createElement('small');
    p.id = this.wat.vak;
    p.hidden = true;
    this.teller = document.createElement('b');
    p.append(this.teller, s);
    $('#m_baalvak').after(p);
    this.vak = p;
    bijTaal(() => (s.textContent = t(this.wat.eenheid)));
  }
  /** kan pas als het weiland er is, zie landbeeld.js */
  async laad() {
    const land = this.M.weiland;
    const [m, trekker] = await Promise.all([laadModel(this.M.L, this.wat.model), laadModel(this.M.L, 'trekker')]);
    this.land = land;
    this.W = new this.wat.Soort(this.M, m, trekker, land, { zeg: (wat) => this.zeg(wat) });
    this.M.leven.push(this.W);
    this.klaar = true;
  }
  /** staat deze trekker bij het weiland? */
  bijLand(v) {
    if (!this.klaar) return false;
    const [p, q] = this.land.naar(v.x, v.z);
    return p > -40 && q > -60 && p < this.land.breed + 40 && q < this.land.lang + 60;
  }
  hangt(v) {
    return this.klaar && !!v && this.W.trekker === v;
  }
  /** geeft of het gelukt is */
  koppel(v) {
    const { W, R } = this,
      staat = W.zichtbaar;
    W.koppel(v);
    if (!v.hang(W, staat)) {
      const p = R.wegplek(v.x, v.z, v.kijk, v);
      if (!p) {
        W.koppel(null);
        v.zetKar(null);
        W.toon(staat);
        this.zeg('plek');
        return false;
      }
      v.neerzetten(...p);
    }
    R.R.begin(v);
    this.M.belVers = true;
    this.zeg(this.tik ? 'tik' : this.pad() ? 'pad' : 'toets');
    return true;
  }
  /** geeft of hij los is */
  los(v) {
    const { W } = this;
    if (v.snelheid > 0.6) this.zeg('stilstaan');
    else if (W.wil || W.opzij > 0 || W.laag > 0) {
      // eerst netjes erachter; daarna nog een keer drukken
      W.wil = false;
      W.inklap = true;
      this.zeg('inklappen');
    } else {
      W.koppel(null);
      v.zetKar(null);
      return true;
    }
    return false;
  }
  /** maaien of optillen */
  werk() {
    const { W } = this;
    W.inklap = false;
    if (!W.wil && !this.bijLand(W.trekker)) return this.zeg('ver');
    W.wil = !W.wil;
    this.toon(true);
  }
  zeg(wat) {
    const [zin, ms] = this.wat.zin[wat];
    this.melding(t(zin), ms);
  }
  toon(aan) {
    this.vak.hidden = !aan;
    $('#d_laad').classList.toggle('in', aan && this.W.wil);
  }
  meet() {
    const { vak } = this.land;
    let n = 0;
    for (let k = 0; k < vak.length; k += 2) if (vak[k] > STAAT) n++;
    this.deel = 1 - n / (vak.length / 2);
    this.teller.textContent = this.deel > KLAAR ? 100 : Math.floor(this.deel * 100);
  }
  beweeg(dt) {
    if (!this.klaar) return;
    const { W } = this;
    W.tik(dt);
    this.verder(dt);
    if ((this.wacht -= dt) > 0) return;
    this.wacht = 0.4;
    if (W.trekker || this.af || this.land.hulp) this.meet();
    if (W.trekker) $('#d_laad').classList.toggle('in', W.wil);
  }
  /** is alles gemaaid, dan groeit het gras terug */
  verder(dt) {
    const { land, W } = this;
    if (!this.af && this.deel > KLAAR && (W.gemaaid || land.hulp)) {
      this.af = true;
      if (W.trekker) this.zeg('af');
    }
    // hoort dit land bij de kamer van een ander, dan groeit het gras daar
    if (!this.af || W.wil || land.gast) {
      if (this.deel < 0.05) this.af = false;
      return;
    }
    land.hulp = false;
    land.groei(dt * GROEI);
    if (this.deel < 0.05) this.af = false;
  }
  /** is op deze plek nog werk? */
  teDoen({ gras }) {
    return gras >= STAAT;
  }
  get klank() {
    const { W } = this;
    return this.klaar && W.werkt ? { x: W.x, z: W.z, k: W.werkt } : null;
  }
  /** het weiland op de minikaart: gekleurd waar nog werk is */
  mini(x, punt) {
    const { land } = this,
      n = Math.round(land.breed / VAK),
      m = Math.round(land.lang / VAK),
      vorm = (p0, q0, p1, q1) => {
        x.beginPath();
        for (const [p, q] of [
          [p0, q0],
          [p1, q0],
          [p1, q1],
          [p0, q1],
        ])
          x.lineTo(...punt(...land.uit(p, q)));
        x.closePath();
      };
    x.fillStyle = this.wat.kleur;
    for (let i = 0; i < n; i++)
      for (let j = 0; j < m; j++) {
        const [a, b] = land.uit((i + 0.5) * VAK, (j + 0.5) * VAK);
        if (!this.teDoen(land.bij(a, b))) continue;
        vorm(i * VAK, j * VAK, (i + 1) * VAK + 0.3, (j + 1) * VAK + 0.3);
        x.fill();
      }
    vorm(0, 0, land.breed, land.lang);
    x.lineWidth = 3;
    x.strokeStyle = '#fff';
    x.stroke();
  }
}
