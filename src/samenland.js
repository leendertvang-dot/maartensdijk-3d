// Samen op het hooiland, het rekenwerk. Wie maait, harkt of perst stuurt zijn streken rond, en iedereen doet ze op zijn eigen
// kaart van het land na. Raakt er toch iets kwijt, dan herstelt dat vanzelf: wie de kamer maakte stuurt van elk stukje land dat
// even met rust is gelaten een controlegetal, en wie iets anders heeft vraagt dat stukje op. Weet niets van internet of beeld.
import { CEL } from './land.js';
import { SOORTEN, keurStand } from './samen.js';

export const WERKTUIGEN = ['maaier', 'hark', 'pers', 'kipper'];
const MAAI = 0,
  RAAP = 1,
  VEEG = 2,
  GROEI = 3,
  LANG = 11, // getallen per streek: nummer, soort, vier punten in centimeters en waar de rij komt
  BLOK = 20, // vakken per stukje land
  STREEK = 0.4, // meters: zo lang mag een streek worden voor hij de lijn op gaat
  NOG = 350, // zo lang na een streek sturen we hem nog een keer mee, in ms
  RUST = 1500, // zo lang moet een stukje land met rust zijn voor het vergeleken wordt
  LIJST = 2000, // zoveel ms tussen twee rondjes controlegetallen
  VRAAG = 600, // en tussen twee keer vragen
  PER = 3, // stukjes land in een bericht
  VER = 4e6,
  DATA = 2200; // tekens van een stukje land, meer kan niet

const cm = (n) => Math.round(n * 100),
  heelTussen = (n, a, b) => Number.isInteger(n) && n >= a && n <= b;

/** een bericht nakijken: { t: tijd, w: [werktuig, stand], 0 of niets nieuws, s: streken, h: controlegetallen, b: stukjes land, v: vragen } */
export function keurLand(d) {
  if (!d || typeof d !== 'object' || !heelTussen(d.t, 0, 1e12)) return null;
  const { t, w = null, s = [], h = 0, b = [], v = [] } = d;
  if (w !== 0 && w !== null) {
    if (!Array.isArray(w) || w.length !== 2 || !WERKTUIGEN[w[0]] || !keurStand(w[1])) return null;
    if (SOORTEN[w[1][0]] !== 'trekker') return null;
  }
  const rij = (l, meest, goed) => Array.isArray(l) && l.length <= meest && l.every(goed);
  if (
    !rij(
      s,
      60,
      (r) =>
        Array.isArray(r) &&
        r.length === LANG &&
        r.every((n) => heelTussen(n, -VER, 1e9)) &&
        r[0] > 0 &&
        heelTussen(r[1], 0, 3) &&
        (r[1] !== GROEI || heelTussen(r[2], 1, 255)),
    )
  )
    return null;
  if (h !== 0 && !rij(h, 999, (n) => heelTussen(n, 0, 2 ** 32))) return null;
  if (
    !rij(b, PER, (q) => Array.isArray(q) && heelTussen(q[0], 0, 998) && typeof q[1] === 'string' && q[1].length < DATA)
  )
    return null;
  if (!rij(v, 999, (n) => heelTussen(n, 0, 998))) return null;
  return { t, w, s, h, b, v };
}

export class Samenland {
  /** gewerkt(id, soort) = een ander deed daar net iets met het gras */
  constructor(land, gewerkt) {
    Object.assign(this, { land, gewerkt });
    this.bw = Math.ceil(land.n / BLOK);
    this.bh = Math.ceil(land.m / BLOK);
    this.aan = false;
    this.nr = 0; // telt door, ook in een volgende kamer
  }
  begin(id, nu) {
    const { land } = this,
      n = this.bw * this.bh;
    Object.assign(this, { aan: true, ik: id, nu, lijst: -Infinity, bezig: null, vroeg: undefined, bewoog: undefined });
    this.raakt = new Float64Array(n).fill(-Infinity); // wanneer er voor het laatst op dit stukje gewerkt is
    this.streken = []; // [streek, wanneer]
    this.laatst = new Map(); // speler -> tijd van zijn laatste bericht
    this.klaar = new Map(); // speler -> nummer van zijn laatste streek
    this.over = new Map(); // speler -> gras dat nog aan zijn hark hangt
    this.vraag = new Set(); // stukjes die bij ons anders zijn
    this.geef = new Set(); // stukjes die een ander wil hebben
    land.opWerk = (...a) => this.werk(...a);
    // alleen wie de kamer maakte laat het gras groeien, de rest hoort dat van hem
    land.gast = id > 0;
  }
  eind() {
    if (!this.aan) return;
    this.aan = false;
    this.land.opWerk = null;
    this.land.gast = false;
  }
  weg(id) {
    for (const m of [this.laatst, this.klaar, this.over]) m?.delete(id);
  }
  /** jij deed iets: van en naar zijn [[x, z], [x, z]], of hoeveel het gras groeide */
  werk(soort, van, naar, achter = 0) {
    if (soort === 'groei') return this.noteer([++this.nr, GROEI, van, 0, 0, 0, 0, 0, 0, 0, 0]);
    const s = ['maai', 'raap', 'veeg'].indexOf(soort),
      { bezig: b } = this,
      punt = (l) => l.flat().map(cm),
      eind = punt(naar);
    this.raak(van, naar);
    // sluit het aan op de vorige streek, dan wordt die langer
    if (b && b.s === s && b.eind.every((n, i) => Math.abs(n - punt(van)[i]) < 2)) b.eind = eind;
    else {
      this.sluit();
      this.bezig = { s, van: punt(van), eind, achter: Math.round(achter * 1000) };
    }
    const { van: a, eind: e } = this.bezig;
    if (Math.max(Math.hypot(e[0] - a[0], e[1] - a[1]), Math.hypot(e[2] - a[2], e[3] - a[3])) > STREEK * 100)
      this.sluit();
  }
  sluit() {
    const { bezig: b } = this;
    this.bezig = null;
    if (b) this.noteer([++this.nr, b.s, ...b.van, ...b.eind, b.achter]);
  }
  noteer(r) {
    this.streken.push([r, this.nu]);
  }
  /** onthouden dat hier net gewerkt is; een rij mag iets naast het werktuig liggen */
  raak(van, naar) {
    const V = [...van, ...naar].map(([x, z]) => this.land.naar(x, z)),
      stuk = (k, kant, meest) =>
        Math.max(
          0,
          Math.min(meest - 1, Math.floor((Math[kant](...V.map((v) => v[k])) + (kant === 'min' ? -3 : 3)) / CEL / BLOK)),
        );
    for (let j = stuk(1, 'min', this.bh); j <= stuk(1, 'max', this.bh); j++)
      for (let i = stuk(0, 'min', this.bw); i <= stuk(0, 'max', this.bw); i++) this.raakt[j * this.bw + i] = this.nu;
  }
  rustig(k) {
    return this.nu - this.raakt[k] > RUST;
  }
  hoor(id, d, nu) {
    if (!this.aan || id === this.ik) return;
    this.nu = nu;
    // berichten kunnen elkaar inhalen; een veel kleinere tijd is een ververste pagina
    const was = this.laatst.get(id);
    if (was !== undefined && d.t <= was) {
      // wat erin stond kwam ook met het volgende bericht mee
      if (d.t > was - 5000) return;
      this.klaar.delete(id);
    }
    this.laatst.set(id, d.t);
    for (const r of d.s) this.neem(id, r);
    if (!this.ik) for (const k of d.v) k < this.raakt.length && this.geef.add(k);
    if (id) return;
    for (const [k, data] of d.b) this.pak(k, data);
    if (d.h && d.h.length === this.raakt.length) {
      this.vraag.clear();
      d.h.forEach((h, k) => h && this.rustig(k) && h !== this.getal(k) && this.vraag.add(k));
    }
  }
  /** de streek van een ander nadoen */
  neem(id, r) {
    const { land } = this,
      [nr, soort, ax, az, bx, bz, cx, cz, dx, dz, achter] = r;
    if (nr <= (this.klaar.get(id) ?? 0)) return;
    this.klaar.set(id, nr);
    if (soort === GROEI) return id ? undefined : land.groeiStap(ax);
    const van = [
        [ax / 100, az / 100],
        [bx / 100, bz / 100],
      ],
      naar = [
        [cx / 100, cz / 100],
        [dx / 100, dz / 100],
      ];
    // geen werktuig is zo breed of zo snel
    if ([van[1], ...naar].some((p) => Math.hypot(p[0] - van[0][0], p[1] - van[0][1]) > 15)) return;
    this.raak(van, naar);
    if (soort === MAAI) {
      land.maai(van, naar);
      land.hulp = true;
    } else if (soort === RAAP) land.raap(van, naar);
    else if (soort === VEEG) this.over.set(id, land.veeg(van, naar, achter / 1000, this.over.get(id) || 0).over);
    this.gewerkt?.(id, WERKTUIGEN[[0, 2, 1][soort]]);
  }
  /** alle vakken van een stukje land, als plaats in land.vak */
  *vakken(k) {
    const { n, m } = this.land,
      i0 = (k % this.bw) * BLOK,
      j0 = Math.floor(k / this.bw) * BLOK;
    for (let j = j0; j < Math.min(m, j0 + BLOK); j++)
      for (let i = i0; i < Math.min(n, i0 + BLOK); i++) yield [(j * n + i) * 2, i, j];
  }
  /** controlegetal van een stukje land; 0 betekent: nu even niet vergelijken */
  getal(k) {
    const { vak } = this.land;
    let h = 2166136261;
    for (const [p] of this.vakken(k)) {
      h = Math.imul(h ^ vak[p], 16777619);
      h = Math.imul(h ^ vak[p + 1], 16777619);
    }
    return h >>> 0 || 1;
  }
  /** een stukje land als tekst: steeds hoeveel vakken hetzelfde zijn, het gras en het hooi */
  tekst(k) {
    const { vak } = this.land,
      R = [];
    for (const [p] of this.vakken(k)) {
      const l = R.length;
      if (l && R[l - 2] === vak[p] && R[l - 1] === vak[p + 1] && R[l - 3] < 255) R[l - 3]++;
      else R.push(1, vak[p], vak[p + 1]);
    }
    return btoa(String.fromCharCode(...R));
  }
  pak(k, data) {
    // wie hier net zelf werkte wacht even: dat weet de ander nog niet
    if (k >= this.raakt.length || !this.rustig(k)) return;
    let s;
    try {
      s = atob(data);
    } catch {
      return;
    }
    const V = [...this.vakken(k)],
      W = [];
    for (let i = 0; i + 2 < s.length && W.length <= V.length; i += 3)
      for (let n = s.charCodeAt(i); n > 0; n--) W.push([s.charCodeAt(i + 1), s.charCodeAt(i + 2)]);
    if (W.length !== V.length) return;
    const { land } = this;
    V.forEach(([p, i, j], q) => {
      if (land.vak[p] === W[q][0] && land.vak[p + 1] === W[q][1]) return;
      [land.vak[p], land.vak[p + 1]] = W[q];
      land.raakAan(i, j);
    });
    this.vraag.delete(k);
  }
  /** wat er nu de lijn op moet; w = [werktuig, stand] of 0 */
  bericht(nu, w) {
    if (!this.aan) return null;
    this.nu = nu;
    this.sluit();
    this.streken = this.streken.filter((q) => nu - q[1] < NOG);
    const d = { t: Math.round(nu) };
    // staat het werktuig stil, dan hoeft het niet steeds mee
    const stand = w ? w[0] + ',' + w[1].with(1, 0).join() : '';
    if (stand !== this.stand) this.bewoog = nu;
    this.stand = stand;
    const rondje = nu - this.lijst >= LIJST;
    if (rondje || nu - (this.bewoog ?? -NOG) < NOG) d.w = w;
    if (this.streken.length) d.s = this.streken.map((q) => q[0]);
    if (rondje) {
      this.lijst = nu;
      if (!this.ik) d.h = Array.from(this.raakt, (_, k) => (this.rustig(k) ? this.getal(k) : 0));
    }
    // blijft een stukje weg, dan vragen we het nog eens
    if (this.vraag.size && nu - (this.vroeg ?? -Infinity) >= VRAAG) {
      this.vroeg = nu;
      d.v = [...this.vraag];
    }
    if (this.geef.size) {
      d.b = [...this.geef].slice(0, PER).map((k) => [k, this.tekst(k)]);
      for (const [k] of d.b) this.geef.delete(k);
    }
    // w = niets betekent: niets nieuws over het werktuig
    return Object.keys(d).length > 1 ? d : null;
  }
}
