// De sporthal in en uit lopen en ballen in de basket gooien: knoopt sporthal.js, het beeld, het geluid, de knop en de meter aan
// elkaar.
import { t } from './taal.js';
import { Sporthal } from './sporthal.js';
import { Sporthalbeeld } from './sporthalbeeld.js';

const KNOP = { mik: () => t('Mik'), gooi: () => t('Gooi!') },
  SLEUTEL = 'md_basket';

export class Sporthalbezoek {
  /** op = { melding(tekst, ms), deur(plek, binnen), fietsWeg(), knop: element, vrij() } */
  constructor(M, S, G, op) {
    Object.assign(this, { M, S, G, op });
    this.K = new Sporthal();
    this.meter = document.querySelector('#worpmeter');
    this.naald = this.meter.firstElementChild;
    try {
      this.K.best = Math.max(0, Number(localStorage.getItem(SLEUTEL)) || 0);
    } catch {}
  }
  get binnen() {
    return this.K.binnen;
  }
  /** de knop in beeld, of de toets E; geeft of er iets gebeurde */
  doe() {
    const { K, S, G, op } = this;
    if (!op.vrij()) return false;
    const wat = K.doe(S.x, S.z, S.kijk, S.oog);
    if (!wat) return false;
    if (wat === 'gooi') G.sporthal?.('worp', 1);
    this.knopBij();
    return true;
  }
  in() {
    const { K, M, S, op } = this;
    try {
      this.beeld ||= new Sporthalbeeld(M, K, S);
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
    op.melding(t('De sporthal. Kijk naar een basket, druk op Mik en gooi als de streep in het groen staat.'), 6000);
  }
  /** meteen naar buiten, zonder verplaatsen: ook als je via de kaart weggaat */
  uit() {
    if (!this.K.binnen) return;
    this.K.stop();
    this.M.zaal = this.S.zaal = null;
    this.M.belVers = true;
    this.op.knop.hidden = this.meter.hidden = true;
  }
  naarBuiten() {
    if (!this.K.binnen) return;
    this.uit();
    this.op.deur(this.K.bijDeur(false), false);
    this.G.deur?.();
  }
  tik(dt) {
    const { K, S, G, op } = this;
    if (this.kapot || (!K.binnen && !op.vrij())) return;
    for (const w of K.tik(dt, S)) {
      if (w === 'in') this.in();
      else if (w === 'uit') return this.naarBuiten();
      else if (w[0] === 'klank') G.sporthal?.(w[1], w[2]);
      else if (w[0] === 'raak') {
        op.melding(w[1] === 3 ? t('Drie punten!') : t('Raak! Twee punten.'), 1500);
        this.beeld.raak(K.ballen.findLast((b) => b.raak).kant);
      } else if (w[0] === 'klaar') this.klaar(w[1], w[2]);
    }
    if (!K.binnen) {
      if (!this.gezien && K.dichtbij(S.x, S.z)) {
        this.gezien = true;
        op.melding(t('Loop door de glazen deuren de sporthal in.'), 4200);
      }
      return;
    }
    this.beeld.tik(dt);
    this.knopBij();
  }
  klaar(punten, record) {
    this.G.sporthal?.('toeter', 1);
    this.op.melding(
      record && punten
        ? t('Tijd! {0} punten, een nieuw record!', punten)
        : t('Tijd! {0} punten. Nog een keer?', punten),
      4500,
    );
    if (!record) return;
    try {
      localStorage.setItem(SLEUTEL, String(punten));
    } catch {}
  }
  knopBij() {
    const { K, S, op, meter } = this,
      wat = op.vrij() ? K.kan(S.x, S.z) : null;
    if (op.knop.hidden !== !wat) op.knop.hidden = !wat;
    if (wat && this.wat !== wat) op.knop.firstElementChild.textContent = KNOP[wat]();
    this.wat = wat;
    if (meter.hidden === K.mikt) meter.hidden = !K.mikt;
    if (K.mikt) this.naald.style.left = 50 + 48 * K.wijzer + '%';
  }
}
