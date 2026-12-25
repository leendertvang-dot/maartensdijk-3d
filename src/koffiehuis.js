// Op de koffie: knoopt het verhaal (koffie.js), het beeld, het geluid en de knop aan elkaar. app.js roept dit elk beeld aan.
import { t } from './taal.js';
import { Koffie } from './koffie.js';
import { Koffiebeeld } from './koffiebeeld.js';
import { koffiehuisje } from './koffiebuiten.js';
import { muur, naarHuis } from './koffieplek.js';
import { laadModel } from './voertuig.js';

const KNOP = {
  bel: () => t('Aanbellen'),
  zitten: () => t('Ga aan tafel'),
  slok: () => t('Neem een slok'),
  hap: () => t('Neem een hap'),
  opstaan: () => t('Sta op'),
};

export class Koffiehuis {
  /** op = { melding(tekst, ms), deur(plek), knop: element, vrij() } */
  constructor(M, S, G, op) {
    Object.assign(this, { M, S, G, op });
    this.K = new Koffie();
    this.keer = 0;
    this.huis = koffiehuisje(M);
    M.muurBij = muur;
  }
  get binnen() {
    return this.K.binnen;
  }
  get zit() {
    return this.K.zit;
  }
  /** de knop in beeld, of de toets E; geeft of er iets gebeurde */
  doe() {
    const { K, S, G, op } = this;
    if (!op.vrij() || (K.binnen && !this.beeld)) return false;
    const wat = K.doe(S.x, S.z);
    if (!wat) return false;
    if (wat === 'bel') {
      G.deurbel?.();
      // vast ophalen terwijl de gastheer naar de deur loopt
      this.haal();
    } else if (wat === 'zitten') {
      S.stop();
      const p = K.opStoel();
      S.x = p.x;
      S.z = p.z;
      S.kijk = p.kijk;
      S.hoogte = -0.12;
      this.zeg(t('Ga lekker zitten. De koffie is bijna klaar!'), 3600);
    } else if (wat === 'opstaan') {
      const p = K.naastStoel();
      S.zet(p.x, p.z, p.kijk);
      this.zeg(t('Gezellig dat je er was! Kom je gauw weer? De deur staat altijd open. Nou ja, na de bel dan.'), 5200);
    }
    this.knopBij();
    return true;
  }
  zeg(tekst, ms) {
    this.K.praat = (this.beeld?.tijd || 0) + ms / 1400;
    this.op.melding(tekst, ms);
  }
  async haal() {
    try {
      return (this.beeld ||= new Koffiebeeld(this.M, await laadModel(this.M.L, 'speler'), this.K));
    } catch (e) {
      console.error(e);
      return null;
    }
  }
  in() {
    // lukt het beeld niet, dan is er gewoon niemand thuis
    if (!this.beeld) return this.op.melding(t('Er doet niemand open. Probeer het zo nog eens.'), 3000);
    const { K, M, S } = this;
    if (S.fiets) this.op.fietsWeg();
    K.binnen = true;
    K.begin();
    M.zaal = this.beeld;
    S.zaal = K.vast;
    this.beeld.tik(1, [0.8, 0]);
    this.op.deur(K.bijDeur(true), true);
    this.G.deur?.();
    this.zeg(
      [
        t('Hé, visite! Kom binnen, kom binnen. Voeten vegen hoeft niet, dat doet de hond wel.'),
        t('Daar ben je weer! Ik rook je al aankomen. Of was dat de koffie?'),
        t('Kom erin! Ik had net per ongeluk een gebakje te veel gehaald. Alweer.'),
      ][this.keer++ % 3],
      5200,
    );
  }
  /** meteen naar buiten, zonder verplaatsen: ook als je via de kaart weggaat */
  uit() {
    if (!this.K.binnen) return;
    this.K.binnen = false;
    this.K.begin();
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
    const { K, S, G } = this,
      vrij = this.op.vrij();
    if (!K.binnen && !vrij) {
      K.belt = 0;
      this.knopBij();
      return;
    }
    const wat = K.tik(dt, S);
    if (wat === 'in') this.in();
    else if (wat === 'uit') this.naarBuiten();
    else if (wat === 'bord') G.servies?.(0.7);
    else if (wat === 'schenkt') {
      G.schenk?.(2.4);
      this.zeg(t('Kijk eens, met slagroom. Zonder slagroom is het gewoon brood.'), 3800);
    } else if (wat === 'klaar') this.zeg(t('Zo, en nu vertellen. Hoe is het buiten?'), 3400);
    else if (wat === 'slok') G.servies?.(1);
    else if (wat === 'hap') {
      G.servies?.(0.6);
      if (K.happen === 1) this.zeg(t('Er zit slagroom op je neus. Laat zitten, staat je goed.'), 3600);
    } else if (wat === 'op') this.zeg(t('Schoon op! Zo hoort dat.'), 3000);
    if (K.binnen) this.beeld.tik(dt, naarHuis(S.x, S.z));
    else if (!this.gezien && vrij && K.dichtbij(S.x, S.z)) {
      this.gezien = true;
      this.op.melding(t('Het ruikt hier naar verse koffie. Zou er iemand thuis zijn?'), 4200);
    }
    this.knopBij();
  }
  knopBij() {
    const { K, S } = this,
      { knop } = this.op,
      wat = this.op.vrij() ? K.kan(S.x, S.z) : null;
    if (knop.hidden !== !wat) knop.hidden = !wat;
    if (wat && this.wat !== wat) knop.firstElementChild.textContent = KNOP[wat]();
    this.wat = wat;
  }
}
