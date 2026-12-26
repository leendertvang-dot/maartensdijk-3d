// Knoopt de geheime grapjes aan de knop, het geluid en het beeld; doet mee in de rij van gebouwen, maar je gaat nergens in.
import { t } from './taal.js';
import { Grapjes } from './grapjes.js';
import { Grapbeeld } from './grapbeeld.js';

const NAAM = 'md_grapjes';
const lees = () => {
  try {
    return JSON.parse(localStorage.getItem(NAAM)) || [];
  } catch {
    return [];
  }
};

export class Grapbezoek {
  /** op = zoals bij de andere gebouwen: { melding(tekst, ms), knop: element, vrij() } */
  constructor(M, S, G, op) {
    Object.assign(this, { M, S, G, op });
    this.K = new Grapjes(lees());
    this.binnen = false;
    this.koe = -1;
    try {
      this.beeld = new Grapbeeld(M, this.K, t);
    } catch (e) {
      // zonder grapjes is het dorp ook mooi
      console.error(e);
      this.kapot = true;
      return;
    }
    // wie alles gevonden heeft, heeft een andere toeter
    const toeter = G.toeter.bind(G);
    G.toeter = (aan, bel) => {
      if (!this.K.klaar || bel) return toeter(aan, bel);
      if (aan && !this.loeit) G.loei();
      this.loeit = aan;
    };
  }
  get koeien() {
    return (this.L ||= this.M.D.alle('koe'));
  }
  kwaak() {
    const { G } = this;
    if (!G.c || !G.aan) return;
    G.toon(720, 0.09, 0.09, 'triangle', G.uit, 0, 1500);
    G.toon(1450, 0.07, 0.13, 'triangle', G.uit, 0.1, 640);
  }
  doe() {
    if (this.kapot || this.koe < 0 || !this.op.vrij()) return false;
    const { wat, tip } = this.K.aai(),
      zeg = {
        boe: () => t('Boe.'),
        aardig: () => t('Boe. Volgens mij vindt ze je aardig.'),
        tip: () => t('Boe. Vrij vertaald: er zit iets geels {0}.', t(tip)),
        klaar: () => t('Boe. Vrij vertaald: wat een mooie toeter heb jij.'),
        dans: () => t('Boe-gie woe-gie!'),
      };
    this.G.loei?.();
    if (wat === 'dans') this.danser = [this.koeien[this.koe], this.koeien[this.koe][2]];
    this.op.melding(zeg[wat](), wat === 'tip' ? 5200 : 2800);
    return true;
  }
  uit() {}
  naarBuiten() {}
  tik(dt) {
    if (this.kapot) return;
    const { K, S, op } = this,
      vrij = op.vrij() && !this.M.zaal;
    if (vrij) this.gebeurt(K.tik(dt, { x: S.x, z: S.z, kijk: S.kijk }));
    this.koe = vrij ? K.koe(S.x, S.z, this.koeien) : -1;
    if (op.knop.hidden !== this.koe < 0) op.knop.hidden = this.koe < 0;
    this.dans();
    this.beeld.tik(dt);
  }
  gebeurt(wat) {
    if (!wat) return;
    const { K, G, op } = this,
      n = K.heb.size;
    if (wat[0] === 'bord')
      return op.melding(
        wat[1] ? t('En nu ook nog de achterkant. Jij bent niet te stoppen.') : t('Betrapt. Je las het toch.'),
        4200,
      );
    this.kwaak();
    if (wat[0] === 'kwaak') return;
    try {
      localStorage.setItem(NAAM, JSON.stringify([...K.heb]));
    } catch {
      // dan onthoudt hij het niet
    }
    if (wat[0] === 'eend')
      return op.melding(t('Kwaak! Een badeendje. Dat zijn er {0} van de {1}.', n, K.sprong.length), 4200);
    this.beeld.groot();
    G.loei?.();
    op.melding(
      t(
        'Kwaak! Dat was de laatste. Je toeter loeit voortaan, en in de vijver bij het Gerard de Witpad is hun grote broer.',
      ),
      9000,
    );
  }
  /** de koe wiegt heen en weer, en staat daarna weer precies zoals eerst */
  dans() {
    if (!this.danser) return;
    const [k, r] = this.danser,
      a = this.K.dans;
    k[2] = a > 0 ? r + 0.4 * Math.sin(a * 9) * Math.min(1, a * 2) : r;
    this.M.D.draai(k);
    if (a <= 0) this.danser = null;
  }
}
