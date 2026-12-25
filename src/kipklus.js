// Kiepen op het scherm: uitleg, en hoe vol de bak nog is. Het werk zelf doet kipper.js. De rest gaat zoals bij het maaien,
// zie maaiklus.js.
import { Kipper } from './kipper.js';
import { Maaiklus } from './maaiklus.js';

export const HULP = {
  toetsen: [
    ['E', 'kiepen of laten zakken'],
    ['W S', 'gas en rem'],
    ['A D', 'sturen, ook achteruit'],
    ['C', 'andere camera'],
    ['B', 'kipper afkoppelen'],
    ['X', 'uitstappen'],
  ],
  tik: [
    ['Bak', 'kiepen of laten zakken'],
    ['Wagen', 'kipper afkoppelen'],
    ['Links slepen', 'gas, rem en sturen'],
  ],
  pad: [
    ['RB', 'kiepen of laten zakken'],
    ['RT LT', 'gas en rem'],
    ['Linker stick', 'sturen, ook achteruit'],
    ['Kruisje rechts', 'kipper afkoppelen'],
  ],
};
const ZIN = {
  stilstaan: ['Zet de trekker eerst stil.', 2000],
  geenplek: ['Achter de kipper is geen plek. Rijd een stukje naar voren.', 3600],
  inklappen: ['De bak zakt nog. Druk daarna nog een keer.', 3000],
  ver: ['Kiep de lading in een weiland, niet hier.', 3200],
  leeg: ['De bak is leeg. Hang hem opnieuw aan voor een nieuwe lading.', 4600],
  plek: ['Hier is geen plek voor de kipper. Rijd naar een recht stuk weg of het land in.', 4200],
  tik: ['Breng het gras naar een weiland. Sta stil en tik op de bak om te kiepen.', 6500],
  pad: ['Breng het gras naar een weiland. Sta stil en druk op RB om te kiepen.', 6500],
  toets: ['Breng het gras naar een weiland. Sta stil en druk op E om te kiepen.', 6500],
};
const TEKEN =
  '<path d="M4 16 17 4l3 3.500-9 9zM3 20h18M4 16l3 .5"/><circle cx="8" cy="19" r="2"/><circle cx="16" cy="19" r="2"/>';

export class Kipklus extends Maaiklus {
  constructor(app) {
    super(app, {
      model: 'trekker',
      Soort: Kipper,
      vak: 'm_kipvak',
      zin: ZIN,
      hulp: HULP,
      teken: TEKEN,
      knop: 'Kiepen of laten zakken',
      eenheid: '% vol',
    });
  }
  los(v) {
    const { W } = this;
    if (v.snelheid > 0.6) this.zeg('stilstaan');
    else if (W.wil || W.kiep > 0) {
      W.wil = false;
      this.zeg('inklappen');
    } else {
      W.koppel(null);
      v.zetKar(null);
      return true;
    }
    return false;
  }
  werk() {
    const { W } = this,
      nee = !W.wil && W.waarom();
    if (nee) return this.zeg(nee);
    W.wil = !W.wil;
    this.toon(true);
  }
  meet() {
    this.teller.textContent = Math.ceil(this.W.vol * 100);
  }
  verder() {}
  /** op de kaart is niets te kleuren */
  mini() {}
}
