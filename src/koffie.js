// Op de koffie in een verzonnen huisje buiten het dorp: waar het staat, waar je loopt, en wat er na wat komt.
// Weet niets van beeld, geluid of knoppen. Het huisje bestaat niet echt; er hoort geen adres of bewoner bij.
import { naarHuis, naarDorp, DEUR, KIJK } from './koffieplek.js';

/** binnenmaten in meters: hoe diep, halve breedte en hoogte */
export const KAMER = { diep: 6.4, half: 3.2, hoog: 2.55 };
/** de buitenkant steekt er een muur omheen */
export const HUIS = { diep: 6.8, half: 3.6 };
/** meubels waar je tegenaan loopt: van en tot in de diepte, van en tot naar rechts */
export const MEUBELS = {
  tafel: [3.0, 4.7, -1.62, -0.72],
  aanrecht: [5.78, 6.4, -0.6, 3.2],
  koelkast: [5.7, 6.4, -1.3, -0.62],
  bank: [2.0, 4.1, 2.25, 3.2],
  kast: [0.35, 1.45, 2.8, 3.2],
};
/** jouw stoel en die van de gastheer: diepte en naar rechts */
export const STOEL = { jij: [3.85, -2.0], gast: [3.85, -0.34] };
/** plekken op tafel */
export const TAFEL = { hoog: 0.76, kop: [4.02, -1.3], bord: [3.66, -1.32], kan: [4.38, -1.0] };
const SCHENK = [4.95, -1.15],
  AANRECHT = [5.45, 0.5],
  DEURMAT = [2.3, 0.75];

/** staat hier iets vast, in maten van het huisje */
export function vastIn(l, r) {
  if (l < -0.4 || l > KAMER.diep || Math.abs(r) > KAMER.half) return true;
  // alleen de deuropening is open
  if (l < 0.05 && Math.abs(r) > 0.5) return true;
  return Object.values(MEUBELS).some(([a, b, c, d]) => l > a && l < b && r > c && r < d);
}

// Wat de gastheer doet na het zitten: [seconden, plek, kijkrichting ten opzichte van naar binnen, wat]
const hoek = (dl, dr) => Math.atan2(-dr, dl);
const ROUTE = [
  [1.9, AANRECHT, 0, 'loop'],
  [1.7, AANRECHT, 0, 'pakt'],
  [0.6, [5.2, -0.3], hoek(-0.3, -1), 'draagt'],
  [1.2, SCHENK, Math.PI, 'draagt'],
  [0.7, SCHENK, Math.PI, 'bord'],
  [3.4, SCHENK, Math.PI, 'schenkt'],
  [0.7, SCHENK, Math.PI, 'zet'],
  [1.3, [4.75, -0.34], hoek(-1, 0), 'loop'],
  [0.9, STOEL.gast, hoek(0, -1), 'zit'],
];
const HAP = 1.9,
  zacht = (k) => k * k * (3 - 2 * k),
  meng = (a, b, k) => a + (b - a) * k;

export class Koffie {
  constructor() {
    this.binnen = false;
    this.vast = (x, z) => vastIn(...naarHuis(x, z));
    this.begin();
  }
  begin() {
    this.fase = 'sta'; // sta, bedient, tafel, slok, hap
    this.t = 0;
    this.kop = 0; // hoe vol je kopje is
    this.bord = 0; // staat er gebak
    this.happen = 0; // hoeveel happen er al op zijn
    this.slokken = 0;
    this.man = { l: DEURMAT[0], r: DEURMAT[1], kijk: Math.PI, doet: 'zwaait', zit: 0, v: 0 };
  }
  get zit() {
    return this.binnen && this.fase !== 'sta';
  }
  get op() {
    return this.happen >= 3 && this.slokken >= 3;
  }
  /** wat kun je hier doen: 'bel', 'zitten', 'slok', 'hap', 'opstaan' of niets */
  kan(x, z) {
    if (!this.binnen) {
      const [l, r] = naarHuis(x, z);
      return !this.belt && l < 0 && l > -2.4 && Math.abs(r) < 1.6 ? 'bel' : null;
    }
    if (this.fase === 'sta') return this.t > 1.2 ? 'zitten' : null;
    if (this.fase !== 'tafel') return null;
    return this.op ? 'opstaan' : this.slokken > this.happen ? 'hap' : 'slok';
  }
  /** doe wat er kan; geeft terug wat dat was */
  doe(x, z) {
    const wat = this.kan(x, z);
    if (wat === 'bel') this.belt = 1.7;
    else if (wat === 'zitten') {
      this.begin();
      this.man.doet = 'loop';
      this.fase = 'bedient';
      this.van = [this.man.l, this.man.r, this.man.kijk];
      this.stap = 0;
    } else if (wat === 'slok' || wat === 'hap') {
      this.fase = wat;
      this.t = 0;
    } else if (wat === 'opstaan') {
      this.fase = 'sta';
      this.t = 0;
      this.man.doet = 'dag';
    }
    return wat;
  }
  /** een beeld verder; geeft wat er net gebeurde: 'in', 'uit', 'schenkt', 'bord', 'klaar', 'slok', 'hap', 'op' */
  tik(dt, s) {
    this.t += dt;
    if (!this.binnen) {
      if (!this.belt) return null;
      // loop je weg voor de deur open gaat, dan gaat het niet door
      const [l, r] = naarHuis(s.x, s.z);
      if (Math.hypot(l + 1, r) > 4) this.belt = 0;
      else if ((this.belt -= dt) <= 0) {
        this.belt = 0;
        return 'in';
      }
      return null;
    }
    this.man.v = 0;
    if (this.fase === 'sta') {
      const [l] = naarHuis(s.x, s.z);
      return l < 0.55 && s.vx * DEUR.u[0] + s.vz * DEUR.u[1] < -0.2 ? 'uit' : null;
    }
    if (this.fase === 'bedient') return this.bedient();
    if (this.fase === 'slok' || this.fase === 'hap') return this.proeft();
    return null;
  }
  bedient() {
    const [duur, plek, kijk, doet] = ROUTE[this.stap],
      { man, van } = this,
      k = Math.min(1, this.t / duur),
      e = zacht(k);
    const was = [man.l, man.r];
    man.l = meng(van[0], plek[0], e);
    man.r = meng(van[1], plek[1], e);
    man.v = Math.hypot(plek[0] - van[0], plek[1] - van[1]) > 0.1 ? Math.hypot(man.l - was[0], man.r - was[1]) : 0;
    // lopen: eerst kijken waar je heen gaat, op het laatst draaien
    const ga = man.v ? hoek(plek[0] - van[0], plek[1] - van[1]) : kijk,
      doel = k < 0.65 ? ga : kijk,
      d = Math.atan2(Math.sin(doel - man.kijk), Math.cos(doel - man.kijk));
    man.kijk += d * 0.13;
    man.doet = doet;
    man.k = k;
    man.zit = doet === 'zit' ? e : 0;
    if (doet === 'schenkt') this.kop = Math.max(0, Math.min(1, (this.t - 0.8) / 2.1));
    if (doet === 'bord' && k > 0.55) this.bord = 1;
    if (k < 1) return null;
    this.t = 0;
    this.van = [plek[0], plek[1], man.kijk];
    this.stap++;
    if (this.stap === ROUTE.length) {
      this.fase = 'tafel';
      man.zit = 1;
      return 'klaar';
    }
    const nu = ROUTE[this.stap][3];
    return nu === 'schenkt' || nu === 'bord' ? nu : null;
  }
  proeft() {
    const k = this.t / HAP;
    if (this.fase === 'slok') this.kop = 1 - (this.slokken + zacht(Math.max(0, Math.min(1, (k - 0.4) / 0.25)))) / 3;
    if (k < 1) return null;
    const wat = this.fase;
    if (wat === 'slok') this.slokken++;
    else this.happen++;
    this.fase = 'tafel';
    this.t = 0;
    return this.op ? 'op' : wat;
  }
  /** hoe dicht is het kopje of het vorkje bij je mond, 0 tot 1 */
  get bijMond() {
    if (this.fase !== 'slok' && this.fase !== 'hap') return 0;
    const k = this.t / HAP;
    return zacht(Math.max(0, Math.min(1, k < 0.5 ? (k - 0.14) / 0.26 : (0.88 - k) / 0.26)));
  }
  /** hoe ver is je hand al bij je kopje of vork, 0 tot 1 */
  get hand() {
    if (this.fase !== 'slok' && this.fase !== 'hap') return 0;
    const k = this.t / HAP;
    return zacht(Math.max(0, Math.min(1, k / 0.13, (1 - k) / 0.12)));
  }
  /** plek en kijkrichting vlak achter of voor de deur */
  bijDeur(binnen) {
    const [x, z] = naarDorp(binnen ? 0.85 : -1.6, 0);
    return { x, z, kijk: binnen ? KIJK : KIJK + Math.PI };
  }
  /** plek en kijkrichting op je stoel */
  opStoel() {
    const [x, z] = naarDorp(...STOEL.jij);
    return { x, y: 1.2, z, kijk: KIJK - Math.PI / 2 };
  }
  /** naast je stoel, als je opstaat */
  naastStoel() {
    const [x, z] = naarDorp(2.5, -1.9);
    return { x, z, kijk: KIJK - Math.PI / 2 };
  }
  dichtbij(x, z) {
    const [l, r] = naarHuis(x, z);
    return !this.binnen && l < 1 && Math.hypot(l, r) < 13;
  }
}
