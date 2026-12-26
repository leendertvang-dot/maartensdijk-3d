// Het klaslokaal in en uit lopen, rekenen op het bord en de rest: knoopt klas.js, het beeld, het geluid en de knop aan elkaar.
import { t } from './taal.js';
import { Klas } from './klas.js';
import { Klasbeeld } from './klasbeeld.js';
import { klasdeur } from './klasdeur.js';

const KNOP = {
  begin: () => t('Begin met de les'),
  kies: (K, i) => t('Kies {0}', K.les.som.keus[i]),
  bel: () => t('Luid de bel'),
  bol: () => t('Draai aan de wereldbol'),
  vis: () => t('Voer de vissen'),
};

export class Klasbezoek {
  /** op = { melding(tekst, ms), deur(plek, binnen), fietsWeg(), knop: element, vrij() } */
  constructor(M, S, G, op) {
    Object.assign(this, { M, S, G, op });
    this.K = new Klas();
    this.deur = klasdeur(M);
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
    if (wat === 'bel') {
      G.klas?.('bel');
      op.melding(t('Tingeling! Iedereen naar binnen.'), 2600);
    } else if (wat === 'bol') G.klas?.('bol');
    else if (wat === 'vis') {
      G.klas?.('vis');
      op.melding(t('Daar komen ze al. Etenstijd!'), 2600);
    } else {
      if (wat === 'kies') G.klas?.(K.les.juist ? 'goed' : 'fout');
      else G.klas?.('begin');
      this.beeld.bordBij();
    }
    this.knopBij();
    return true;
  }
  in() {
    const { K, M, S, op } = this;
    try {
      this.beeld ||= new Klasbeeld(M, K);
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
    op.melding(t('Het klaslokaal. Op het bord links staat een rekenles voor je klaar.'), 4200);
  }
  /** meteen naar buiten, zonder verplaatsen: ook als je via de kaart weggaat */
  uit() {
    if (!this.K.binnen) return;
    this.K.binnen = false;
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
    const wat = K.tik(dt, S);
    if (wat === 'in') this.in();
    else if (wat === 'uit') return this.naarBuiten();
    if (!K.binnen) {
      if (!this.gezien && K.dichtbij(S.x, S.z)) {
        this.gezien = true;
        op.melding(t('De deur van de klas is open. Loop maar naar binnen.'), 4200);
      }
      return;
    }
    if (wat === 'volgende' || wat === 'klaar') this.beeld.bordBij();
    if (wat === 'klaar') {
      const c = K.les.cijfer;
      if (c >= 6) G.klas?.('rapport');
      op.melding(
        c === 10
          ? t('Een tien met een griffel!')
          : c >= 6
            ? t('Goed gedaan, een {0}!', c)
            : t('Een {0}. Nog een keer?', c),
        3600,
      );
    }
    this.beeld.tik(dt);
    this.knopBij();
  }
  knopBij() {
    const { K, S, op } = this,
      w = op.vrij() ? K.kan(S.x, S.z) : null,
      tekst = w ? KNOP[w[0]](K, w[1]) : '';
    if (op.knop.hidden !== !w) op.knop.hidden = !w;
    if (w && this.tekst !== tekst) op.knop.firstElementChild.textContent = tekst;
    this.tekst = tekst;
  }
}
