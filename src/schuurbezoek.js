// De groene schuur in en uit lopen, de koeien voeren en de rest: knoopt schuur.js, het beeld, het geluid en de knop aan elkaar.
import { t } from './taal.js';
import { Schuur } from './schuur.js';
import { Schuurbeeld } from './schuurbeeld.js';

const KNOP = {
  voer: () => t('Geef hooi'),
  aai: () => t('Aai de koe'),
  radio: () => t('Radio'),
  poes: () => t('Aai de poes'),
};

export class Schuurbezoek {
  /** op = { melding(tekst, ms), deur(plek, binnen), fietsWeg(), knop: element, vrij(), balen } */
  constructor(M, S, G, op) {
    Object.assign(this, { M, S, G, op });
    this.K = new Schuur();
    this.boe = 4;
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
    if (wat === 'voer') G.hooi?.();
    else if (wat === 'aai') {
      G.loei?.();
      op.melding(t('Ze vindt het prima. Je hand ruikt nu wel naar koe.'), 3000);
    } else if (wat === 'poes') {
      G.spin?.();
      op.melding(t('Prrrr. De baas van de schuur keurt je goed.'), 3200);
    } else {
      G.radio?.(K.radio);
      op.melding(K.radio ? t('De koeien houden van een walsje.') : t('Radio uit.'), 2400);
    }
    this.knopBij();
    return true;
  }
  in() {
    const { K, M, S, op } = this;
    try {
      this.beeld ||= new Schuurbeeld(M, K, op.balen());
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
    const n = op.balen()?.binnen || 0;
    op.melding(
      n
        ? t('De schuur van binnen. Je eigen balen liggen vooraan: {0}.', n)
        : t('De schuur van binnen. De koeien hebben trek in hooi.'),
      4200,
    );
  }
  /** meteen naar buiten, zonder verplaatsen: ook als je via de kaart weggaat */
  uit() {
    if (!this.K.binnen) return;
    this.K.binnen = false;
    if (this.K.radio) this.G.radio?.((this.K.radio = false));
    this.M.zaal = this.S.zaal = null;
    this.M.belVers = true;
    this.op.knop.hidden = true;
  }
  naarBuiten() {
    if (!this.K.binnen) return;
    this.uit();
    this.op.deur(this.K.bijDeur(false), false);
  }
  tik(dt) {
    const { K, S, G, op } = this;
    if (this.kapot || (!K.binnen && !op.vrij())) return;
    const wat = K.tik(dt, S);
    if (wat === 'in') this.in();
    else if (wat === 'uit') return this.naarBuiten();
    else if (wat === 'gevoerd') op.melding(t('Aanvallen! Dit gaat er wel in.'), 2600);
    if (!K.binnen) {
      if (!this.gezien && K.dichtbij(S.x, S.z)) {
        this.gezien = true;
        op.melding(t('Loop door de grote groene deuren de schuur in.'), 4200);
      }
      return;
    }
    this.beeld.tik(dt);
    if ((this.boe -= dt) < 0) {
      this.boe = 9 + Math.random() * 14;
      G.loei?.();
    }
    this.knopBij();
  }
  knopBij() {
    const { K, S, op } = this,
      wat = op.vrij() ? K.kan(S.x, S.z) : null;
    if (op.knop.hidden !== !wat) op.knop.hidden = !wat;
    if (wat && this.wat !== wat) op.knop.firstElementChild.textContent = KNOP[wat]();
    this.wat = wat;
  }
}
