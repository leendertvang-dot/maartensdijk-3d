// Harken op het scherm: uitleg, hoeveel van het gras al op rijen ligt, en op de kaart waar nog los gras ligt. Het werk zelf doet
// hark.js. De rest gaat zoals bij het maaien, zie maaiklus.js.
import { Hark } from './hark.js';
import { RIJ } from './land.js';
import { Maaiklus } from './maaiklus.js';

const KLAAR = 0.95;

export const HULP = {
  toetsen: [
    ['E', 'harken of optillen'],
    ['W S', 'gas en rem'],
    ['A D', 'sturen, ook achteruit'],
    ['C', 'andere camera'],
    ['B', 'hark afkoppelen'],
    ['X', 'uitstappen'],
  ],
  tik: [
    ['Hark', 'harken of optillen'],
    ['Wagen', 'hark afkoppelen'],
    ['Links slepen', 'gas, rem en sturen'],
  ],
  pad: [
    ['RB', 'harken of optillen'],
    ['RT LT', 'gas en rem'],
    ['Linker stick', 'sturen, ook achteruit'],
    ['Kruisje rechts', 'hark afkoppelen'],
  ],
};
const ZIN = {
  stilstaan: ['Zet de trekker eerst stil.', 2000],
  geenplek: ['De hark kan hier niet uitklappen. Rijd een stukje verder het land in.', 3600],
  inklappen: ['De hark klapt op. Druk daarna nog een keer.', 3000],
  ver: ['Hier valt niets te harken. Het losse gras staat geel op de kaart.', 3600],
  af: ['Al het gemaaide gras ligt op rijen. Goed gewerkt!', 6000],
  plek: ['Hier is geen plek voor de hark. Rijd naar een recht stuk weg of het land in.', 4200],
  tik: ['Rijd over het gele stuk op de kaart en tik op de hark. De rij komt achter je te liggen.', 6500],
  pad: ['Rijd over het gele stuk op de kaart en druk op RB. De rij komt achter je te liggen.', 6500],
  toets: ['Rijd over het gele stuk op de kaart en druk op E. De rij komt achter je te liggen.', 6500],
};
const TEKEN = '<path d="M12 3v11M5 14h14M5 14v5M8.500 14v5M12 14v5M15.500 14v5M19 14v5"/>';

export class Harkklus extends Maaiklus {
  constructor(app) {
    super(app, {
      model: 'hark',
      Soort: Hark,
      vak: 'm_harkvak',
      zin: ZIN,
      hulp: HULP,
      teken: TEKEN,
      knop: 'Harken of optillen',
      eenheid: '% op rijen',
      kleur: '#f2c230',
    });
  }
  meet() {
    const { vak } = this.land;
    let rij = 0,
      los = 0;
    for (let k = 1; k < vak.length; k += 2) vak[k] > RIJ ? (rij += vak[k]) : (los += vak[k]);
    this.deel = rij + los ? rij / (rij + los) : 0;
    this.teller.textContent = this.deel > KLAAR ? 100 : Math.floor(this.deel * 100);
    if (this.deel < KLAAR - 0.1) this.af = false;
    else if (!this.af && this.deel > KLAAR && this.W.gemaaid) {
      this.af = true;
      this.zeg('af');
    }
  }
  verder() {}
  /** ligt hier gras dat nog niet op een rij ligt? */
  teDoen({ hooi }) {
    return hooi > 0 && hooi <= RIJ;
  }
}
