// De toren van de Dorpskerk op en af: knoopt torenklim.js, het beeld, het geluid en de knop aan elkaar. Je begint in de kerk,
// bij het deurtje in het portaal, en komt boven buiten op de omloop uit.
import { t } from './taal.js';
import { DEUR as KERKDEUR, naarDorp, naarKerk } from './kerk.js';
import { PLEK, Torenklim } from './torenklim.js';
import { Torenkamer } from './torenkamer.js';

const KNOP = {
    op: () => t('De toren op'),
    klok: () => t('Geef de klok een zet'),
    wind: () => t('Wind het uurwerk op'),
    kijk: () => t('Verrekijker'),
    weg: () => t('Verrekijker weg'),
    in: () => t('Weer naar binnen'),
  },
  INKIJK = Math.atan2(KERKDEUR.u[1], -KERKDEUR.u[0]);

export class Torenbezoek {
  /** op = { melding(tekst, ms), deur(plek, binnen), knop: element, vrij(), rustig(), kerk: { binnen(), in(plek), uit() }, plekken() } */
  constructor(M, S, G, op) {
    Object.assign(this, { M, S, G, op, naam: '', beeldhoek: {} });
    this.K = new Torenklim();
    this.tel = 0;
  }
  get binnen() {
    return this.K.binnen;
  }
  /** boven sta je buiten: dan hoor je het dorp */
  get buiten() {
    return this.K.waar === 'boven';
  }
  /** hoe hoog je voeten zijn */
  get h() {
    return this.K.h;
  }
  /** wat de knop nu doet */
  kan() {
    const { K, S, op } = this;
    if (K.binnen) {
      const wat = op.vrij() ? K.kan(S.x, S.z) : null;
      return wat === 'kijk' && K.kijker ? 'weg' : wat;
    }
    if (this.kapot || !op.kerk.binnen() || !op.rustig()) return null;
    const [l, r] = naarKerk(S.x, S.z);
    return Math.abs(l - 2.4) < 0.9 && r > 0.7 ? 'op' : null;
  }
  /** de knop in beeld, of de toets E; geeft of er iets gebeurde */
  doe() {
    const { K, S, G, op } = this,
      kan = this.kan();
    if (!kan) return false;
    if (kan === 'op') this.in();
    else if (kan === 'in') this.naar('top');
    else {
      const wat = K.doe(S.x, S.z);
      if (wat === 'klok') {
        G.klok?.(1, PLEK.x, PLEK.z);
        if (!this.gebeierd) op.melding(t('Dat is hard, zo dichtbij!'), 2600);
        this.gebeierd = true;
      } else if (wat === 'wind') {
        G.uurwerk?.(true);
        if (K.gewicht >= 1) op.melding(t('Het gewicht hangt weer boven.'), 3000);
      } else if (wat === 'vol') op.melding(t('Het uurwerk is al helemaal opgewonden.'), 2400);
    }
    this.knopBij();
    return true;
  }
  in() {
    const { M, K, op } = this;
    try {
      this.beeld ||= new Torenkamer(M, K);
    } catch (e) {
      // lukt de toren niet, dan blijft het deurtje dicht
      console.error(e);
      this.kapot = true;
      return;
    }
    op.kerk.uit();
    this.naar('onder');
    op.melding(t('Loop de trap op naar boven, langs de klok.'), 4500);
  }
  /** naar een plek in of op de toren: 'onder', 'top' of 'boven' */
  naar(plek) {
    const { K, M, S, G, op } = this,
      p = K.begin(plek);
    S.zaal = K.vast;
    M.zaal = K.waar === 'trap' ? this.beeld : null;
    M.belVers = true;
    op.deur(p, K.waar === 'trap');
    document.body.classList.toggle('toren', K.waar === 'boven');
    G.deur?.();
    if (plek === 'boven' && !this.gezien) {
      this.gezien = true;
      op.melding(t('Boven! Loop rond de spits en kijk uit over het dorp.'), 5000);
    }
  }
  /** meteen weg, zonder verplaatsen: ook als je via de kaart weggaat */
  uit() {
    if (!this.K.binnen) return;
    this.K.stop();
    this.M.zaal = this.S.zaal = null;
    this.M.belVers = true;
    this.zoom();
    this.naam = '';
    this.op.knop.hidden = true;
    document.body.classList.remove('toren');
  }
  naarBuiten() {
    if (!this.K.binnen) return;
    this.uit();
    const [x, z] = naarDorp(-2, 0);
    this.op.deur({ x, z, kijk: Math.atan2(KERKDEUR.u[0], KERKDEUR.u[1]) }, false);
  }
  zoom() {
    const { K, S } = this;
    S.zoom = K.kijker ? 0.3 : 1;
    this.beeldhoek = K.kijker ? { fov: 17 } : {};
  }
  tik(dt) {
    const { K, S, G, op } = this;
    if (K.binnen) {
      const w = K.tik(dt, S);
      if (w === 'boven') this.naar('boven');
      else if (w === 'uit') {
        this.uit();
        const [x, z] = naarDorp(2.4, 1.3);
        G.deur?.();
        op.kerk.in({ x, z, kijk: INKIJK + Math.PI / 2 });
        return;
      }
      if (K.waar === 'trap') {
        this.beeld.tik(dt);
        // het uurwerk tikt
        const s = Math.floor(this.beeld.tijd);
        if (s !== this.tel && K.h < 9) G.uurwerk?.(false, 1 - (K.h - 4.6) / 5);
        this.tel = s;
      } else {
        const p = Math.abs(S.hoogte) < 0.4 ? K.wijs(S.x, S.z, S.kijk, op.plekken()) : null;
        this.naam = p ? p.naam : '';
      }
      this.zoom();
    }
    if (K.binnen || op.kerk.binnen() || !op.knop.hidden) this.knopBij();
  }
  knopBij() {
    const { op } = this,
      wat = this.kan();
    if (op.knop.hidden !== !wat) op.knop.hidden = !wat;
    if (wat && this.wat !== wat) op.knop.firstElementChild.textContent = KNOP[wat]();
    this.wat = wat;
  }
}
