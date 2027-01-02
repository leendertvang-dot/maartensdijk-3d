// De akker: per halve meter hoe ver hij is, van stoppels tot rijpe maïs. Alleen rekenen: ploegen, eggen, zaaien, groeien en
// bewaren. Hoe het eruitziet staat in akkerbeeld.js.
import { CEL, Land } from './land.js';
import { AKKERS } from './velden.js';

/** het lange land achter de voerplek, van sloot tot sloot; dat hier een akker ligt is verzonnen */
export const AKKER = { x: 64.8, noord: -390.4, graden: 18.4, breed: 46.5, lang: 200 };
export const STOPPEL = 0,
  PLOEG = 1,
  BED = 2,
  ZAAI = 3,
  RIJP = 255, // zo ver is de maïs als hij klaar is
  OOGSTBAAR = 200, // zo hoog moet hij zijn voor je hem kunt hakselen
  GROEIT = 480, // seconden van zaaien tot rijp
  GENOEG = 0.93, // vanaf dit deel is een klus klaar; de laatste hoekjes komen er vanzelf bij
  /** op een groot land hoef je niet alles zelf: na zoveel vierkante meter doet een collega de rest */
  SAMEN = 2600,
  RIJ = 0.75; // meter tussen de rijen maïs
const KAAL = 9; // grondsoort in grond.bin waar niets groeit
export const STAPPEN = ['ploegen', 'eggen', 'zaaien', 'groeien', 'rijp'];
const ALLE = [AKKER, ...AKKERS].map((maat) => new Land(maat));
const klem = (v, a, b) => Math.max(a, Math.min(b, v));

/** er groeit geen gras op de akker. G = grond.bin, twee vakjes per meter */
export function akkergrond(G, [x0, y0], breed) {
  for (const maat of [AKKER, ...AKKERS]) kaal(G, [x0, y0], breed, new Land(maat));
}
function kaal(G, [x0, y0], breed, A) {
  const r = Math.hypot(A.breed, A.lang) / 2 + 1;
  for (let x = A.x - r; x < A.x + r; x += 0.5)
    for (let z = A.z - r; z < A.z + r; z += 0.5) {
      const [p, q] = A.naar(x, z);
      if (p > -0.2 && q > -0.2 && p < A.breed + 0.2 && q < A.lang + 0.2)
        G[Math.floor((-z - y0) * 2) * breed + Math.floor((x - x0) * 2)] = KAAL;
    }
}

/** op de akker groeit ook niets, maar het is geen water */
export const opAkker = (x, z) =>
  ALLE.some((A) => {
    const [p, q] = A.naar(x, z);
    return p > -0.5 && q > -0.5 && p < A.breed + 0.5 && q < A.lang + 0.5;
  });

export class Akker extends Land {
  constructor(maat = AKKER) {
    super(maat);
    this.rust = 0;
    this.telling = [this.n * this.m, 0, 0, 0];
    this.som = 0; // hoe hoog alle maïs samen staat
    this.bezigMet = 0;
    this.nieuws = false; // iets om te bewaren
  }
  /** overal stoppels van vorig jaar */
  nieuw() {
    this.vak.fill(0);
    this.vuil = [0, 0, this.n - 1, this.m - 1];
    this.telling = [this.n * this.m, 0, 0, 0];
    this.som = 0;
    this.bezigMet = 0; // deze stap is nog niet als klaar gemeld
    this.nieuws = true;
  }
  /** overal rijpe maïs */
  rijpNu() {
    this.nieuw();
    for (let stap = 0; stap < 3; stap++) this.vul(stap);
    this.groeiStap(RIJP);
    this.bezigMet = 3;
  }
  zet(k, i, j, soort, groei = 0) {
    this.telling[this.vak[k]]--;
    this.telling[soort]++;
    this.som += groei - this.vak[k + 1];
    this.vak[k] = soort;
    this.vak[k + 1] = groei;
    this.raakAan(i, j);
    this.nieuws = true;
  }
  /** van de ene stand van het werktuig naar de volgende; geeft vierkante meters */
  bewerk(van, naar, mag, soort, groei) {
    let n = 0;
    this.onder(van, naar, (k, i, j) => {
      if (!mag(this.vak[k], this.vak[k + 1])) return;
      this.zet(k, i, j, soort, groei);
      n++;
    });
    return n * CEL * CEL;
  }
  /** staat er al maïs, dan blijft de ploeg eraf */
  ploeg(van, naar) {
    return this.bewerk(van, naar, (s) => s === STOPPEL, PLOEG);
  }
  eg(van, naar) {
    return this.bewerk(van, naar, (s) => s === PLOEG, BED);
  }
  zaai(van, naar) {
    return this.bewerk(van, naar, (s) => s === BED, ZAAI, 1);
  }
  oogst(van, naar) {
    return this.bewerk(van, naar, (s, g) => s === ZAAI && g > OOGSTBAAR, STOPPEL);
  }
  /** staat hier maïs die gehakseld kan worden? */
  rijp(x, z) {
    const v = this.bij(x, z);
    return !!v && v.gras === ZAAI && v.hooi > OOGSTBAAR;
  }
  /** welk deel is er al gehakseld? */
  get gehaald() {
    return this.telling[ZAAI] ? this.telling[STOPPEL] / (this.n * this.m) : 0;
  }
  /** is hij zo goed als leeg gehakseld? */
  get binnen() {
    return this.bezigMet > 2 && this.telling[STOPPEL] > GENOEG * this.n * this.m;
  }
  /** welk deel is minstens zo ver? */
  deel(soort) {
    let n = 0;
    for (let s = soort; s <= ZAAI; s++) n += this.telling[s];
    return n / (this.n * this.m);
  }
  /** hoe hoog staat de maïs gemiddeld, 0 tot 1 */
  get hoog() {
    return this.telling[ZAAI] ? this.som / this.telling[ZAAI] / RIJP : 0;
  }
  /** wat er nu te doen is: een plek in STAPPEN */
  get stap() {
    // stoppels tussen de maïs: je bent aan het hakselen
    if (this.telling[STOPPEL] && this.telling[ZAAI]) return 4;
    if (this.telling[STOPPEL]) return 0;
    if (this.telling[PLOEG]) return 1;
    if (this.telling[BED]) return 2;
    return this.hoog < 0.995 ? 3 : 4;
  }
  /** vanaf dit deel is ploegen, eggen of zaaien klaar */
  get genoeg() {
    return GENOEG * Math.min(1, SAMEN / (this.breed * this.lang));
  }
  /** is deze stap zo goed als klaar? Dan ook de laatste hoekjes. Geeft de naam van de klus die nu af is, of niets */
  rond() {
    // bij samen spelen komt er soms veel tegelijk binnen: dan is de stap al voorbij voor je het zag
    const stap = this.bezigMet;
    if (stap > 2 || this.deel(stap + 1) < this.genoeg) return null;
    this.bezigMet++;
    this.vul(stap);
    this.opWerk?.('vul', stap + 1);
    return STAPPEN[stap];
  }
  vul(stap) {
    for (let k = 0; k < this.vak.length; k += 2)
      if (this.vak[k] <= stap) {
        const c = k / 2;
        this.zet(k, c % this.n, Math.floor(c / this.n), stap + 1, stap + 1 === ZAAI ? 1 : 0);
      }
  }
  /** de maïs groeit; geeft of er iets veranderde */
  groei(dt) {
    // in de kamer van een ander groeit hij alleen daar
    if (!this.telling[ZAAI] || this.gast) return false;
    this.rust += (dt / GROEIT) * RIJP;
    const n = Math.floor(this.rust);
    if (n < 2) return false;
    this.rust -= n;
    this.opWerk?.('groei', n);
    return this.groeiStap(n);
  }
  groeiStap(n) {
    let anders = false;
    for (let k = 0; k < this.vak.length; k += 2)
      if (this.vak[k] === ZAAI && this.vak[k + 1] < RIJP) {
        const v = Math.min(RIJP, this.vak[k + 1] + n);
        this.som += v - this.vak[k + 1];
        this.vak[k + 1] = v;
        anders = true;
      }
    if (anders) {
      this.vuil = [0, 0, this.n - 1, this.m - 1];
      this.nieuws = true;
    }
    return anders;
  }
  /** kort opschrijven: steeds hoeveel vakken, soort en hoogte; nu = de klok in ms */
  schrijf(nu) {
    const r = [];
    for (let k = 0; k < this.vak.length; k += 2) {
      const s = this.vak[k],
        g = this.vak[k + 1],
        l = r.length;
      if (l && r[l - 2] === s && Math.abs(r[l - 1] - g) < 5) r[l - 3]++;
      else r.push(1, s, g);
    }
    return { t: nu, r };
  }
  /** en weer lezen; in de tijd ertussen groeide de maïs door. Klopt het niet, dan blijven het stoppels */
  lees(d, nu) {
    const goed = (v, max) => Number.isInteger(v) && v >= 0 && v <= max;
    if (!d || !Array.isArray(d.r) || d.r.length % 3) return false;
    let n = 0;
    for (let i = 0; i < d.r.length; i += 3) {
      if (!goed(d.r[i], this.n * this.m) || !goed(d.r[i + 1], ZAAI) || !goed(d.r[i + 2], RIJP)) return false;
      n += d.r[i];
    }
    if (n !== this.n * this.m) return false;
    this.nieuw();
    let k = 0;
    for (let i = 0; i < d.r.length; i += 3)
      for (let j = 0; j < d.r[i]; j++, k += 2) {
        const c = k / 2,
          [, s, g] = d.r.slice(i, i + 3);
        this.zet(k, c % this.n, Math.floor(c / this.n), s, s === ZAAI ? g : 0);
      }
    this.bezigMet = Math.min(3, this.stap);
    this.groei(klem((nu - d.t) / 1000 || 0, 0, GROEIT));
    return true;
  }
}
