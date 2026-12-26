// De Sint-Maartenskerk in en uit lopen: knoopt maartenskerk.js, het beeld, het geluid en de knop aan elkaar.
import { t } from './taal.js';
import { GENOEG, KAARSEN, Maartenskerk } from './maartenskerk.js';
import { Maartenbeeld } from './maartenbeeld.js';
import { maartendeur } from './maartendeur.js';

const KNOP = {
  kaars: () => t('Steek een kaarsje aan'),
  uit: () => t('Blaas de kaarsjes uit'),
  touw: () => t('Trek aan het touw'),
  nu: () => t('Trek nu!'),
  lampion: () => t('Pak een lampion'),
  terug: () => t('Hang de lampion terug'),
  verhaal: () => t('Bekijk het glas'),
};

export class Maartenbezoek {
  /** op = { melding(tekst, ms), deur(plek, binnen), fietsWeg(), knop: element, vrij() } */
  constructor(M, S, G, op) {
    Object.assign(this, { M, S, G, op });
    this.K = new Maartenskerk();
    this.deur = maartendeur(M);
  }
  get binnen() {
    return this.K.binnen;
  }
  /** de knop in beeld, of de toets E; geeft of er iets gebeurde */
  doe() {
    const { K, S, G, op } = this;
    if (!op.vrij()) return false;
    const goed = K.raak,
      wat = K.doe(S.x, S.z);
    if (!wat) return false;
    G.maartenskerk?.(wat);
    if (wat === 'kaars' && K.kaarsen === KAARSEN.length) op.melding(t('Alle kaarsjes branden.'), 3500);
    else if (wat === 'lampion')
      op.melding(t('Het wordt avond. Op 11 november lopen kinderen met een lampion langs de deuren.'), 6000);
    else if (wat === 'verhaal')
      op.melding(
        t('Sint Maarten sneed zijn mantel doormidden en gaf de helft aan een bedelaar die het koud had.'),
        7000,
      );
    else if (wat === 'touw' && !K.slagen)
      op.melding(
        goed ? t('Trek steeds als het touw naar beneden gaat.') : t('Te vroeg! Wacht tot het touw naar beneden gaat.'),
        2600,
      );
    this.knopBij();
    return true;
  }
  in() {
    const { K, M, S, op } = this;
    try {
      this.beeld ||= new Maartenbeeld(M, K, S);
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
    op.melding(t('De Sint-Maartenskerk. Steek een kaarsje aan, luid de klok of pak een lampion.'), 6000);
  }
  /** meteen naar buiten, zonder verplaatsen: ook als je via de kaart weggaat */
  uit() {
    if (!this.K.binnen) return;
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
  tik(dt) {
    const { K, S, G, op } = this;
    if (this.kapot || (!K.binnen && !op.vrij())) return;
    for (const w of K.tik(dt, S)) {
      if (w === 'in') this.in();
      else if (w === 'uit') return this.naarBuiten();
      else {
        G.maartenskerk?.('slag', w[1]);
        if (w[2] === GENOEG) op.melding(t('Het hele dorp hoort de klok!'), 4500);
      }
    }
    if (!K.binnen) {
      if (!this.gezien && K.dichtbij(S.x, S.z)) {
        this.gezien = true;
        op.melding(t('De deur van de Sint-Maartenskerk is open. Loop maar naar binnen.'), 4200);
      }
      return;
    }
    this.beeld.tik(dt);
    this.knopBij();
  }
  knopBij() {
    const { K, S, op } = this;
    let wat = op.vrij() ? K.kan(S.x, S.z) : null;
    if (wat === 'touw' && K.raak && K.trok > 0.3) wat = 'nu';
    if (op.knop.hidden !== !wat) op.knop.hidden = !wat;
    if (wat && this.wat !== wat) op.knop.firstElementChild.textContent = KNOP[wat]();
    this.wat = wat;
  }
}
