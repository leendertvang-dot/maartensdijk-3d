// Kiezen op het erf: rijd er met de trekker heen en er komt een rij knoppen in beeld, een per machine, met erbij hoeveel werk je
// er al mee deed. Waar alles staat weet erf.js, aankoppelen doet balenklus.js.
import { Erf, MACHINES, opErf, START } from './erf.js';
import { bijTaal, getal, t } from './taal.js';

const $ = (s) => document.querySelector(s),
  LANGZAAM = 5, // m/s; rijd je harder, dan ga je ergens heen en zijn de knoppen weg
  NAAM = { balen: 'Balenwagen', kipper: 'Kipper', maaier: 'Maaier', hark: 'Hark', pers: 'Balenpers' },
  /** hoeveel ermee gedaan is */
  TELLER = {
    balen: (n) => (n === 1 ? t('1 baal') : t('{0} balen', n)),
    kipper: (n) => (n === 1 ? t('1 vracht') : t('{0} vrachten', n)),
    maaier: (n) => t('{0} ha', getal(n / 1e4, 1)),
    hark: (n) => t('{0} ha', getal(n / 1e4, 1)),
    pers: (n) => (n === 1 ? t('1 baal') : t('{0} balen', n)),
  };

export class Erfklus {
  /** app zoals in balenklus.js, met bewaar = { lees, zet }; BK = de balenklus zelf */
  constructor(app, BK) {
    Object.assign(this, { R: app.R, M: app.M, S: app.S, melding: app.melding, bewaar: app.bewaar, BK });
    this.E = new Erf(this.bewaar?.lees('erf', {}));
    this.klaar = this.zicht = false;
    this.wacht = 0;
    this.vak = $('#erfvak');
  }
  machine(naam) {
    const { MK, HK, PK, KK, B } = this.BK;
    return { balen: B.wagen, kipper: KK.W, maaier: MK.W, hark: HK.W, pers: PK.W }[naam];
  }
  /** alle machines zijn er: zet ze klaar en maak de knoppen */
  begin() {
    const { BK, E } = this,
      teken = $('#d_kar svg').innerHTML,
      { MK, HK, PK, KK } = BK,
      lijst = { kipper: KK, maaier: MK, hark: HK, pers: PK };
    for (const m of MACHINES) if (!this.machine(m).zichtbaar) E.zet(m, this.machine(m));
    this.knoppen = MACHINES.map((m, i) => {
      const b = document.createElement('button');
      b.innerHTML = `<svg viewBox="0 0 24 24">${lijst[m]?.wat.teken || teken}</svg><b></b><small></small><kbd>${i + 1}</kbd>`;
      b.onclick = () => {
        this.kies(m);
        b.blur();
      };
      b.setAttribute('aria-keyshortcuts', i + 1);
      this.vak.append(b);
      return b;
    });
    this.klaar = true;
    this.R.erf = (x, z) => opErf(x, z);
    E.tel(this.stand());
    bijTaal(() => this.toon());
  }
  /** wat elke machine dit bezoek deed */
  stand() {
    const { B, MK, HK, PK, KK } = this.BK;
    return {
      balen: B.gebracht,
      kipper: KK.W.vrachten,
      maaier: MK.W.gemaaid,
      hark: HK.W.geharkt,
      pers: PK.W.gemaakt,
    };
  }
  /** deze machine erachter; hangt hij er al, dan gaat hij terug naar zijn plek. Geeft of er iets veranderde */
  kies(naam) {
    const { BK, E } = this,
      v = BK.trekker;
    if (!this.klaar || !v) return false;
    if (v.snelheid > 0.6) {
      BK.zeg('stilstaan');
      return false;
    }
    const had = MACHINES.find((m) => this.machine(m).trekker === v);
    if (had) {
      BK.wagen(true);
      // de bak moet eerst zakken of de kraan is nog bezig; dat is dan al gemeld
      if (BK.hangt) return false;
    }
    // wat hier los staat gaat op zijn plek, dan is er ruimte om weg te rijden
    for (const m of MACHINES) {
      const W = this.machine(m);
      if (m === had || opErf(W.x, W.z, 12)) E.zet(m, W);
    }
    if (naam === had) {
      this.melding(t('Terug op zijn plek.'), 2000);
      this.toon();
      return true;
    }
    const van = [v.x, v.z, v.kijk, v.h];
    BK.hangAan(naam);
    if (!BK.hangt || !opErf(v.x, v.z)) {
      // geen ruimte achter de trekker: dan vanaf de vaste plek op het erf
      if (BK.hangt) this.los(v);
      v.neerzetten(...START);
      BK.hangAan(naam);
      if (!BK.hangt) v.neerzetten(...van);
    }
    this.toon();
    return BK.hangt;
  }
  los(v) {
    for (const m of MACHINES)
      if (this.machine(m).trekker === v) (m === 'balen' ? this.BK.B : this.machine(m)).koppel(null);
    v.zetKar(null);
  }
  /** toets ingedrukt; geeft of die hier iets betekent */
  toets(code) {
    const n = /^Digit([1-5])$/.exec(code)?.[1];
    if (!n || !this.zicht) return false;
    this.kies(MACHINES[n - 1]);
    return true;
  }
  toon() {
    const { vak, zicht, E, BK } = this;
    vak.hidden = !zicht;
    if (!zicht) return;
    this.knoppen.forEach((b, i) => {
      const m = MACHINES[i],
        n = E.gedaan[m];
      b.children[1].textContent = t(NAAM[m]);
      b.children[2].textContent = TELLER[m](n);
      b.setAttribute('aria-pressed', !!BK.trekker && this.machine(m).trekker === BK.trekker);
    });
  }
  tik(dt) {
    if (!this.klaar || (this.wacht -= dt) > 0) return;
    this.wacht = 0.25;
    const { E, BK, S } = this,
      v = BK.trekker,
      zicht = !!v && Math.abs(v.v) < LANGZAAM && opErf(v.x, v.z),
      meer = E.tel(this.stand());
    if (meer) this.bewaar?.zet('erf', E.gedaan);
    // hangt hij ergens anders achter, dan mag je hem weer van ver zien
    for (const m of MACHINES) if (this.machine(m).trekker) this.machine(m).ver = 0;
    if (zicht !== this.zicht || (meer && zicht)) {
      this.zicht = zicht;
      this.toon();
      if (zicht && !this.verteld) {
        this.verteld = true;
        this.melding(t('Dit is het erf. Kies bovenaan welke machine je achter de trekker wilt.'), 5200);
      }
    }
    // te voet: vertel een keer wat je hier kunt
    if (!this.gezien && !this.R.v && S && opErf(S.x, S.z) && !S.zaal) {
      this.gezien = true;
      this.melding(t('Hier staan de machines van de boerderij. Pak de trekker om er een aan te koppelen.'), 5200);
    }
  }
}
