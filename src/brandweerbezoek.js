// De brandweerkazerne in en uit lopen en het oefenhuis blussen: knoopt brandweer.js, het beeld, het geluid en de knop aan elkaar.
import { getal, t } from './taal.js';
import { Brandweer } from './brandweer.js';
import { Brandweerbeeld } from './brandweerbeeld.js';

const KNOP = {
    alarm: () => t('Luid het alarm'),
    pak: () => t('Trek je pak aan'),
    slang: () => t('Pak de slang'),
    open: () => t('Water aan'),
    dicht: () => t('Water uit'),
    zwaai: () => t('Zwaailicht'),
  },
  ZEG = {
    alarm: () => t('Brand! Ren naar de kapstok en trek je pak aan.'),
    pak: () => t('Pak aan, helm op. Haal de slang bij de brandweerwagen.'),
    slang: () => t('Richt op het vuur en zet het water aan. Blus alle zes de ramen.'),
  },
  SLEUTEL = 'md_brandweer';

export class Brandweerbezoek {
  /** op = { melding(tekst, ms), deur(plek, binnen), fietsWeg(), knop: element, vrij() } */
  constructor(M, S, G, op) {
    Object.assign(this, { M, S, G, op });
    this.K = new Brandweer();
    this.klok = 0;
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
    const wat = K.doe(S.x, S.z);
    if (!wat) return false;
    G.brandweer?.(wat);
    if (ZEG[wat]) op.melding(ZEG[wat](), 4500);
    this.knopBij();
    return true;
  }
  in() {
    const { K, M, S, op } = this;
    try {
      this.beeld ||= new Brandweerbeeld(M, K, S);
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
    op.melding(t('De brandweerkazerne. Links naast de deur zit de alarmknop, voor een oefening.'), 6000);
  }
  /** meteen naar buiten, zonder verplaatsen: ook als je via de kaart weggaat */
  uit() {
    if (!this.K.binnen) return;
    this.K.stop();
    this.K.zwaai = false;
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
      else if (w[0] === 'raak') {
        this.beeld.stoom(w[1], w[2], w[3]);
        if (Math.random() < 0.35) G.brandweer?.('sis');
      } else if (w[0] === 'uitgeblust') {
        G.brandweer?.('raam');
        if (w[1]) op.melding(w[1] === 1 ? t('Nog een raam.') : t('Nog {0} ramen.', w[1]), 1600);
      } else if (w[0] === 'klaar') this.klaar(w[1], w[2]);
    }
    if (!K.binnen) {
      if (!this.gezien && K.dichtbij(S.x, S.z)) {
        this.gezien = true;
        op.melding(t('Loop door de grote witte deur de brandweerkazerne in.'), 4200);
      }
      return;
    }
    // sirene, knetteren en ruisend water, in korte stukjes
    this.klok += dt;
    if (this.klok > 0.2) {
      this.klok = 0;
      if (K.water) G.brandweer?.('straal');
      if (K.branden && Math.random() < 0.6) G.brandweer?.('knetter');
      this.maat = ((this.maat ?? 0) + 1) % 8;
      if (this.maat % 4 === 0 && (K.fase === 'pak' || K.fase === 'slang')) G.brandweer?.(this.maat ? 'laag' : 'hoog');
    }
    this.beeld.tik(dt);
    this.knopBij();
  }
  klaar(tijd, record) {
    this.G.brandweer?.('klaar');
    const s = getal(tijd, 1);
    this.op.melding(
      record
        ? t('Brand meester in {0} seconden. Je snelste tijd!', s)
        : t('Brand meester in {0} seconden. Goed gedaan!', s),
      5500,
    );
    if (!record) return;
    try {
      localStorage.setItem(SLEUTEL, String(tijd));
    } catch {}
  }
  knopBij() {
    const { K, S, op } = this,
      wat = op.vrij() ? K.kan(S.x, S.z) : null;
    if (op.knop.hidden !== !wat) op.knop.hidden = !wat;
    if (wat && this.wat !== wat) op.knop.firstElementChild.textContent = KNOP[wat]();
    this.wat = wat;
  }
}
