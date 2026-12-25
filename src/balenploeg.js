// Samen balen halen: knoopt de balen en de wagens van de anderen aan de lijn van samen spelen.
import { Gastwagens, wagenStand } from './gastwagen.js';
import { Samenbalen } from './samenbalen.js';
import { KLEUREN } from './samen.js';
import { MACHINES, plek } from './erf.js';
import { t } from './taal.js';

const BEURT = 1 / 20;

export class Balenploeg {
  /** BK = Balenklus, SM = Samenspel, verstopt() = nu geen andere spelers in beeld, melding(tekst, ms) */
  constructor(BK, SM, { verstopt, melding }) {
    Object.assign(this, { BK, SM, verstopt });
    const { B, M } = BK;
    this.W = new Gastwagens(M, (id) => SM.gasten.G.get(id));
    this.W.begin(B.m, B.trekkermodel);
    B.gasten = this.W;
    this.K = new Samenbalen(B, (id) => this.W.wagen(id), {
      gepakt: () => melding(t('Die baal is net door een ander gepakt.'), 2600),
      // alleen als je zelf ook met de trekker bezig bent
      erbij: (id, n, over) =>
        BK.trekker &&
        melding(
          over
            ? t('{0}: {1} erbij bij de schuur, nog {2} in het land.', t(KLEUREN[id][0]), n, over)
            : t('Alle balen zijn binnen. Goed gewerkt!'),
          4200,
        ),
    });
    this.T = 0;
  }
  /** kwam je net in een kamer, of ging je eruit? */
  bijKamer(nu) {
    const { SM, K } = this,
      code = SM.aan ? SM.code + SM.id : null;
    if (code === this.code) return;
    this.code = code;
    this.W.leeg();
    K.eind();
    if (code) K.begin(SM.id, nu);
  }
  hoor(id, d) {
    const nu = performance.now();
    this.bijKamer(nu);
    if (!this.K.aan) return;
    this.K.hoor(id, d);
    this.W.stand(id, d.w, nu);
  }
  weg(id) {
    this.W.weg(id);
    this.K.weg(id);
  }
  /** je eigen wagen; staat hij leeg op zijn plek op het erf, dan heeft een ander er niets aan */
  get eigen() {
    const { B } = this.BK,
      w = B.wagen,
      { x, z } = plek(MACHINES.indexOf('balen'));
    if (!w.zichtbaar || (!w.trekker && !B.aantal && Math.hypot(w.x - x, w.z - z) < 2)) return 0;
    return wagenStand(w, performance.now());
  }
  stuur() {
    const b = this.K.bericht(performance.now(), this.eigen);
    if (b) this.SM.lijn.stuurBalen(b);
  }
  tik(dt) {
    const nu = performance.now();
    this.bijKamer(nu);
    if (!this.K.aan) return;
    this.W.tik(nu, this.verstopt());
    this.K.tik(dt, nu);
    this.T += dt;
    if (this.T < BEURT) return;
    this.T %= BEURT;
    this.stuur();
  }
}
