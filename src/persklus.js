// Balen persen op het scherm: uitleg, hoe vol de pers is, en op de kaart waar nog rijen liggen. Het werk zelf doet pers.js. De
// rest gaat zoals bij het maaien, zie maaiklus.js.
import { RIJ } from './land.js';
import { Maaiklus } from './maaiklus.js';
import { Pers } from './pers.js';

export const HULP = {
  toetsen: [
    ['E', 'persen of optillen'],
    ['W S', 'gas en rem'],
    ['A D', 'sturen, ook achteruit'],
    ['C', 'andere camera'],
    ['B', 'balenpers afkoppelen'],
    ['X', 'uitstappen'],
  ],
  tik: [
    ['Baal', 'persen of optillen'],
    ['Wagen', 'balenpers afkoppelen'],
    ['Links slepen', 'gas, rem en sturen'],
  ],
  pad: [
    ['RB', 'persen of optillen'],
    ['RT LT', 'gas en rem'],
    ['Linker stick', 'sturen, ook achteruit'],
    ['Kruisje rechts', 'balenpers afkoppelen'],
  ],
};
const ZIN = {
  stilstaan: ['Zet de trekker eerst stil.', 2000],
  geenplek: ['Achter de pers is geen plek voor de baal. Til de pers op en rijd een stukje verder.', 4200],
  inklappen: ['De pers is nog bezig. Druk daarna nog een keer.', 3000],
  net: ['De baal is klaar. De trekker stopt even, dan rolt hij eruit.', 3200],
  ver: ['Hier liggen geen rijen. Ze staan geel op de kaart. Geen geel? Hark dan eerst.', 4200],
  af: ['Alle rijen zijn op. Koppel de balenwagen aan en breng de balen naar de schuur.', 6500],
  plek: ['Hier is geen plek voor de pers. Rijd naar een recht stuk weg of het land in.', 4200],
  tik: ['Rijd recht over een gele rij op de kaart en tik op de baal. Is hij vol, dan rolt er een baal uit.', 6500],
  pad: ['Rijd recht over een gele rij op de kaart en druk op RB. Is hij vol, dan rolt er een baal uit.', 6500],
  toets: ['Rijd recht over een gele rij op de kaart en druk op E. Is hij vol, dan rolt er een baal uit.', 6500],
};
const TEKEN =
  '<circle cx="12" cy="12" r="8.500"/><path d="M12 12a2 2 0 0 1 2-2 4 4 0 0 1 2 4 5 5 0 0 1-5 3 6 6 0 0 1-5-6 7 7 0 0 1 6-5"/>';

export class Persklus extends Maaiklus {
  /** app zoals in balenklus.js, met B erbij: de balen */
  constructor(app) {
    super(app, {
      model: 'pers',
      Soort: Pers,
      vak: 'm_persvak',
      zin: ZIN,
      hulp: HULP,
      teken: TEKEN,
      knop: 'Persen of optillen',
      eenheid: '% van de baal',
      kleur: '#f2c230',
    });
  }
  async laad() {
    await super.laad();
    Object.assign(this.W.op, {
      baal: (...a) => this.B.uitPers(...a),
      geluid: (wat, k, x, z) => this.G[wat](k, x, z),
    });
  }
  /** hij klapt niet in, maar maakt wel eerst de baal af */
  los(v) {
    const { W } = this;
    if (v.snelheid > 0.6) this.zeg('stilstaan');
    else if (W.wil || W.laag > 0 || W.fase !== 'raapt') {
      W.wil = false;
      this.zeg('inklappen');
    } else {
      W.koppel(null);
      v.zetKar(null);
      return true;
    }
    return false;
  }
  meet() {
    const { vak } = this.land,
      { W } = this;
    let rij = 0;
    for (let k = 1; k < vak.length; k += 2) if (vak[k] > RIJ) rij++;
    this.rij = rij;
    this.teller.textContent = Math.floor(W.vol * 100);
    if (rij > 40) this.af = false;
    else if (!this.af && W.fase === 'raapt' && (W.gemaakt || W.vol > 0)) {
      // wat er nog in zit wordt de laatste baal
      if (W.wil) W.afronden();
      if (W.vol < 1) {
        this.af = true;
        this.zeg('af');
      }
    }
  }
  verder() {}
  /** ligt hier een rij? */
  teDoen({ hooi }) {
    return hooi > RIJ;
  }
}
