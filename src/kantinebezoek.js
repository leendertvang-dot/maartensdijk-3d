// De kantine in en uit lopen en tafelvoetballen: knoopt kantine.js, het beeld, het geluid en de knoppen aan elkaar.
import { t } from './taal.js';
import { Kantine } from './kantine.js';
import { Kantinebeeld } from './kantinebeeld.js';

const KNOP = {
    speel: () => t('Speel tafelvoetbal'),
    schiet: () => t('Schiet!'),
    bel: () => t('Luid de bel'),
  },
  VAART = 3; // zo snel gaan de stangen met een toets: heen en weer in twee derde tel

export class Kantinebezoek {
  /** op = { melding(tekst, ms), deur(plek, binnen), fietsWeg(), knop: element, vrij() } */
  constructor(M, S, G, op) {
    Object.assign(this, { M, S, G, op });
    this.K = new Kantine();
    this.balk = document.querySelector('#tafelstand');
    this.cijfers = this.balk.querySelector('output');
    this.balk.querySelector('button').onclick = () => this.stopSpel();
  }
  get binnen() {
    return this.K.binnen;
  }
  /** de knop in beeld, of de toets E; geeft of er iets gebeurde */
  doe() {
    const { K, S, G, op } = this;
    if (!op.vrij()) return false;
    const wat = K.doe(S.x, S.z);
    if (!wat) return false;
    if (wat === 'speel') {
      this.balk.hidden = false;
      this.kijk = null;
      G.kantine?.('begin');
      op.melding(
        this.staand
          ? t('Jij bent blauw. Schuif met je duim naar links en rechts. Wie het eerst vijf heeft, wint.')
          : this.duim
            ? t('Jij bent blauw. Schuif met je duim op en neer. Wie het eerst vijf heeft, wint.')
            : t('Jij bent blauw. Schuif met W en S of met de muis, schiet met E of spatie. Vijf punten wint.'),
        6500,
      );
    } else if (wat === 'bel') {
      G.kantine?.('bel');
      op.melding(t('Rondje van de zaak!'), 3000);
    }
    this.knopBij();
    return true;
  }
  /** aan de tafel sta je stil, en bepaalt kantine.js waar je ogen zijn */
  get zit() {
    return !!this.K.spel;
  }
  get staand() {
    return innerHeight > innerWidth;
  }
  get duim() {
    return matchMedia('(pointer: coarse)').matches;
  }
  stopSpel() {
    if (!this.K.spel) return;
    this.K.stopSpel();
    this.klaar();
  }
  /** de tafel los: je mag weer lopen */
  klaar() {
    this.balk.hidden = true;
    this.S.hoogte = 0;
    this.knopBij();
  }
  in() {
    const { K, M, S, op } = this;
    try {
      this.beeld ||= new Kantinebeeld(M, K);
    } catch (e) {
      // lukt de binnenkant niet, dan blijft de deur gewoon dicht
      console.error(e);
      this.kapot = true;
      return;
    }
    if (S.fiets) op.fietsWeg();
    K.binnen = true;
    M.zaal = this.beeld;
    S.zaal = K.vast;
    this.beeld.tik(0.01);
    op.deur(K.bijDeur(true), true);
    this.G.deur?.();
    op.melding(t('De kantine. Speel tafelvoetbal, of luid de bel aan de bar.'), 6000);
  }
  /** meteen naar buiten, zonder verplaatsen: ook als je via de kaart weggaat */
  uit() {
    if (!this.K.binnen) return;
    if (this.K.spel) this.stopSpel();
    this.K.stop();
    this.M.zaal = this.S.zaal = null;
    this.M.belVers = true;
    this.op.knop.hidden = true;
  }
  naarBuiten() {
    if (!this.K.binnen) return;
    this.uit();
    this.op.deur(this.K.bijDeur(false), false);
    this.G.deur?.();
  }
  /** hoe hard je de stangen schuift: toetsen, duim, controller, en slepen of de muis */
  duw(dt) {
    const { S, staand, kijk } = this,
      T = S.t,
      p = S.pad;
    let d = staand
      ? (T.l || 0) - (T.r || 0) - S.joy[0] - (p?.lx || 0)
      : (T.v || 0) - (T.a || 0) - S.joy[1] - (p?.ly || 0);
    d = Math.max(-1, Math.min(1, d)) * VAART;
    // de speler draait zijn hoofd als je de muis beweegt; hier schuift dat de stangen
    if (kijk && dt > 0) d += ((staand ? S.kijk - kijk[0] : S.hoogte - kijk[1]) * 3.2) / dt;
    return d;
  }
  tik(dt) {
    const { K, S, G, op } = this;
    if (this.kapot || (!K.binnen && !op.vrij())) return;
    let duw = 0;
    if (K.spel) {
      duw = this.duw(dt);
      if (S.t.op && !this.sprong) K.spel.schiet();
      this.sprong = S.t.op;
      if (S.t.q) return this.stopSpel();
    }
    for (const w of K.tik(dt, S, duw)) {
      if (w === 'in') this.in();
      else if (w === 'uit') return this.naarBuiten();
      else if (w[0] === 'weg') this.klaar();
      else if (w[0] === 'nieuw') op.melding(t('Nieuwe bal!'), 1200);
      else {
        G.kantine?.(w[0], w[1]);
        if (w[0] === 'doel' && !K.spel.klaar) op.melding(w[1] ? t('Goal voor rood.') : t('Goal!'), 1400);
        else if (w[0] === 'klaar')
          op.melding(
            w[1]
              ? t('Rood wint met {0}. Volgende keer beter!', this.uitslag())
              : t('Gewonnen met {0}!', this.uitslag()),
            4200,
          );
      }
    }
    if (!K.binnen) {
      if (!this.gezien && K.dichtbij(S.x, S.z)) {
        this.gezien = true;
        op.melding(t('De kantine is open. Loop door de glazen deuren naar binnen.'), 4200);
      }
      return;
    }
    if (K.spel) {
      this.kijk = K.sta(S, dt, this.staand) ? [S.kijk, S.hoogte] : null;
      const stand = K.spel.stand.join(' – ');
      if (this.cijfers.value !== stand) this.cijfers.value = stand;
    }
    this.beeld.tik(dt);
    this.knopBij();
  }
  uitslag() {
    return [...this.K.spel.stand].sort((a, b) => b - a).join(' – ');
  }
  knopBij() {
    const { K, S, op } = this,
      wat = op.vrij() ? K.kan(S.x, S.z) : null;
    if (op.knop.hidden !== !wat) op.knop.hidden = !wat;
    if (wat && this.wat !== wat) op.knop.firstElementChild.textContent = KNOP[wat]();
    this.wat = wat;
  }
}
