// Zelf de trein rijden: gas, remmen, de dienstregeling en hoe goed je stopt. Kent geen beeld; trein.js laat de trein bewegen.
import { BAK, TOP } from './trein.js';

const klem = (v, a, b) => Math.max(a, Math.min(b, v)),
  BAKKEN = 4,
  HANDEL = 2.2, // zo snel gaat de hendel mee met je toets, per tel
  TREK = 0.95, // optrekken vanuit stilstand, m/s²
  REM = 1.05,
  NOOD = 2.3,
  ROL = 0.018, // zonder gas loopt hij heel langzaam uit
  TOPJE = 40; // hier houdt de motor op
export const RAAK = 4, // zo dichtbij het stopbord is precies goed
  RITTEN = [
    // voor = zoveel meter voor de overweg in de Dorpsweg; anders vanaf het begin van het spoor
    { naam: 'Langs het dorp', b: 1, voor: 1300 },
    { naam: 'Vanuit Hilversum', b: 0, vanaf: 260 },
  ];

export const kracht = (v, hendel) =>
  hendel > 0 ? hendel * TREK * (1 - (v / TOPJE) ** 3) : hendel < 0 ? hendel * REM : -ROL;

/** zo lang doet een vlotte machinist erover, van stand v over zoveel meter */
export function rijtijd(meter, v) {
  let t = 0;
  for (let s = 0; s < meter && t < 900; t += 0.1) {
    const rem = v * v > 2 * 0.72 * (meter - s);
    v = klem(v + (rem ? -0.72 : kracht(v, 1)) * 0.1, 0.4, TOP);
    s += v * 0.1;
  }
  return t;
}

export class Machinist {
  constructor(trein) {
    this.trein = trein;
    this.t = null;
    this.in = { gas: 0, rem: 0, nood: 0 };
  }
  get aan() {
    return !!this.t;
  }
  begin(n) {
    this.stop();
    const { trein } = this,
      rit = RITTEN[n],
      t = trein.stellen[rit.b],
      p = trein.perron.L[rit.b];
    t.vorige = 0;
    trein.begin(t); // na soort 0 komt soort 1: de trein met vier bakken
    t.s = rit.voor ? trein.overweg.kruis[rit.b] - rit.voor : rit.vanaf;
    t.v = 20;
    t.rem = false;
    Object.assign(this, { n, t, p, hendel: 0, tijd: 0, fase: 'rijdt', kort: false });
    this.doel = trein.perron.doel(p, BAKKEN, BAK);
    this.ruim = (p.s1 - p.s0 - BAKKEN * BAK) / 2;
    this.rijtijd = Math.round(rijtijd(this.doel - t.s, t.v) * 1.1 + 6);
    t.rijd = (dt) => this.vaart(dt);
  }
  /** jij stapt uit; de trein rijdt zelf weer verder */
  stop() {
    if (this.t) Object.assign(this.t, { rijd: null, binnen: false, gas: 0 });
    this.t = null;
  }
  /** meters tot het stopbord; onder nul ben je er voorbij */
  get over() {
    return this.doel - this.t.s;
  }
  /** zo hard moet je nu remmen om nog op tijd stil te staan, m/s² */
  get nodig() {
    return this.over > 0.5 ? this.t.v ** 2 / (2 * this.over) : 9;
  }
  /** nieuwe snelheid van de trein */
  vaart(dt) {
    const { t, in: i } = this,
      // aan het eind van het spoor stopt hij uit zichzelf
      rest = t.l.lang - 30 - t.s,
      eind = t.v ** 2 / (2 * Math.max(0.3, rest)) > 0.8,
      wil = i.nood || i.rem || eind || this.fase === 'perron' ? -Math.max(i.rem, eind || i.nood ? 1 : 0, 0.7) : i.gas;
    this.hendel += klem(wil - this.hendel, -HANDEL * dt, HANDEL * dt);
    t.gas = Math.max(0, this.hendel);
    if (rest < 1) return 0;
    const a = i.nood ? -NOOD : kracht(t.v, this.hendel),
      v = klem(t.v + a * dt, 0, TOP);
    return a < 0 && v < 0.02 ? 0 : v;
  }
  /** elk beeld, nadat de trein verschoven is; geeft wat er gebeurde: 'kort', 'voorbij', 'perron', 'eind' of niets */
  tik(dt) {
    const { t, over, ruim } = this;
    if (this.fase === 'rijdt') {
      this.tijd += dt;
      if (over < -ruim) return this.klaar(0);
      if (t.v > 0) this.kort = false;
      else if (Math.abs(over) <= ruim) return this.klaar(1);
      else if (!this.kort) {
        this.kort = true;
        return 'kort';
      }
    } else if (this.fase === 'vrij' && t.l.lang - 32 < t.s) {
      this.fase = 'eind';
      return 'eind';
    }
  }
  klaar(goed) {
    const over = this.over,
      precies = goed && Math.abs(over) <= RAAK,
      optijd = goed && this.tijd <= this.rijtijd;
    this.uitslag = {
      n: this.n,
      goed: !!goed,
      over,
      precies: !!precies,
      optijd: !!optijd,
      tijd: this.tijd,
      sterren: goed ? 1 + !!precies + !!optijd : 0,
    };
    this.fase = goed ? 'perron' : 'vrij';
    return goed ? 'perron' : 'voorbij';
  }
  /** weg van het perron, zonder opdracht */
  verder() {
    if (this.fase === 'perron') this.fase = 'vrij';
  }
}
