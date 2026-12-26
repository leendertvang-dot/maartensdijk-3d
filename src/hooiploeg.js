// Samen op het hooiland: knoopt het gras en de werktuigen van de anderen aan de lijn van samen spelen.
import { MACHINES, plek } from './erf.js';
import { Gastwerktuigen, werktuigStand } from './gastwerktuig.js';
import { Samenland } from './samenland.js';

const BEURT = 1 / 20;

export class Hooiploeg {
  /** BK = Balenklus met alles geladen, SM = Samenspel, verstopt() = nu geen andere spelers in beeld */
  constructor(BK, SM, { verstopt }) {
    Object.assign(this, { BK, SM, verstopt });
    const { M, B, ploeg } = BK,
      klus = (soort) => BK.klussen.find((k) => k.W.soort === soort);
    this.W = new Gastwerktuigen(M, {
      maak(soort) {
        const { wat, W, land } = klus(soort);
        return new wat.Soort(M, W.model, B.trekkermodel, land);
      },
      gast: (id) => SM.gasten.G.get(id),
      vrij: () => ploeg.W.vrij,
    });
    this.L = new Samenland(M.weiland, (id, soort) => this.W.werkte(id, soort, performance.now()));
    this.T = 0;
    // het verkeer remt voor allebei
    B.gasten = { hindernis: () => [...ploeg.W.hindernis(), ...this.W.hindernis()] };
  }
  /** kwam je net in een kamer, of ging je eruit? */
  bijKamer(nu) {
    const { SM, L } = this,
      code = SM.aan ? SM.code + SM.id : null;
    if (code === this.code) return;
    this.code = code;
    this.W.leeg();
    L.eind();
    if (code) L.begin(SM.id, nu);
  }
  hoor(id, d) {
    const nu = performance.now();
    this.bijKamer(nu);
    if (!this.L.aan) return;
    if (d.w !== null) this.W.stand(id, d.w, nu);
    this.L.hoor(id, d, nu);
  }
  weg(id) {
    this.W.weg(id);
    this.L.weg(id);
  }
  /** het werktuig waar je mee bezig bent of dat je ergens hebt laten staan; op het erf heeft iedereen zijn eigen rij */
  get eigen() {
    const { BK } = this,
      nu = BK.klussen.find((k) => k.W.trekker);
    if (nu) this.laatste = nu.W;
    const w = this.laatste;
    if (!w?.zichtbaar) return 0;
    if (!w.trekker) {
      const { x, z } = plek(MACHINES.indexOf(w.soort));
      if (Math.hypot(w.x - x, w.z - z) < 2) return 0;
    }
    return werktuigStand(w, performance.now());
  }
  stuur() {
    const b = this.L.bericht(performance.now(), this.eigen);
    if (b) this.SM.lijn.stuurLand(b);
  }
  tik(dt) {
    const nu = performance.now();
    this.bijKamer(nu);
    if (!this.L.aan) return;
    this.L.nu = nu;
    this.W.tik(dt, nu, this.verstopt());
    this.T += dt;
    if (this.T < BEURT) return;
    this.T %= BEURT;
    this.stuur();
  }
}
