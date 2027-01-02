// De velden van andere boeren rond het dorp: maïsakkers en hooilanden. De percelen zijn echt, uit de open kaart van de
// Basisregistratie Gewaspercelen (RVO, via PDOK); wat er in het spel groeit en wie er boert is verzonnen. Een maïsakker vult het hele land, met een smalle grasrand langs de sloot. Alleen plekken en rekenen.
import { Land } from './land.js';
import { t } from './taal.js';

/** zoals AKKER in akker.js; nr = het nummer over de lijn, begin = zo ligt hij erbij als je hem nog nooit zag */
export const AKKERS = [
  { id: 'oost', nr: 2, x: 600.2, noord: -106.3, graden: 17.9, breed: 79.5, lang: 170, begin: 'rijp' },
  { id: 'midden', nr: 3, x: 6.4, noord: 265.3, graden: 19.2, breed: 73.5, lang: 120, begin: 'stoppel' },
  { id: 'west', nr: 4, x: -555.6, noord: 269.2, graden: 19.9, breed: 64.5, lang: 120, begin: 'rijp' },
];
/** zoals WEILAND in land.js */
export const HOOILANDEN = [
  { id: 'dorp', nr: 1, x: -73, noord: -207, graden: 19.1, breed: 46, lang: 126, begin: 'rijen' },
  { id: 'noord', nr: 2, x: -112, noord: 251, graden: 20, breed: 46, lang: 126, begin: 'hoog' },
  { id: 'snelweg', nr: 3, x: -859, noord: 220, graden: 20.6, breed: 46, lang: 126, begin: 'half' },
];
const NAAM = {
  oost: () => t('de akker in het oosten'),
  midden: () => t('de akker ten noorden van de Dorpsweg'),
  west: () => t('de akker in het westen'),
  dorp: () => t('het hooiland achter het dorp'),
  noord: () => t('het hooiland in het noorden'),
  snelweg: () => t('het hooiland bij de snelweg'),
};
export const veldnaam = (id) => NAAM[id]();
export const zoekVeld = (id) => [...AKKERS, ...HOOILANDEN].find((v) => v.id === id);

const WISSEL = 20, // zoveel meter dichterbij moet een ander veld zijn
  BEGIN = 11; // zo ver voor het land begin je
/** hier sta je klaar, met je neus naar het land en p meter van de linkerhoek */
export function inrit(maat, p = 8) {
  const land = new Plek(maat),
    [x, z] = land.uit(p, land.lang + BEGIN);
  return { x, z, kijk: Math.atan2(land.langs[0], land.langs[1]) };
}
/** alleen de maten van een land, zonder het gras */
class Plek {
  constructor({ x, noord, graden, breed, lang }) {
    const h = (graden * Math.PI) / 180;
    Object.assign(this, { x, z: -noord, breed, lang });
    this.langs = [Math.sin(h), -Math.cos(h)];
    this.dwars = [Math.cos(h), Math.sin(h)];
  }
  naar(x, z) {
    return Land.prototype.naar.call(this, x, z);
  }
  uit(p, q) {
    return Land.prototype.uit.call(this, p, q);
  }
  ver(x, z) {
    return verVan(this, x, z);
  }
}
/** zoveel meter van de rand van een land, 0 erop */
export function verVan(land, x, z) {
  const [p, q] = land.naar(x, z);
  return Math.hypot(Math.max(0, -p, p - land.breed), Math.max(0, -q, q - land.lang));
}
const PLEKKEN = [...AKKERS, ...HOOILANDEN].map((v) => new Plek(v));
/** ligt hier een veld van een andere boer, of vlak ernaast? */
export const opVeld = (x, z, rand = 0) => PLEKKEN.some((v) => v.ver(x, z) <= rand);

/** het hooiland van een andere boer, zoals het erbij ligt als je komt kijken */
export function hooiland(maat) {
  const L = new Land(maat),
    { id, nr, begin } = maat;
  Object.assign(L, { id, nr });
  if (begin === 'half') L.halverwege();
  if (begin === 'rijen') L.halverwege(Infinity);
  return L;
}

/** Alle hooilanden. Een ervan is het land waar je bent: daar werken de maaier, de hark, de pers en de wagens. */
export class Hooilanden {
  /** nu(land) = dit is voortaan het land waar gewerkt wordt */
  constructor(M, lijst, nu = () => {}) {
    Object.assign(this, { M, lijst, nu });
    M.weiland = lijst[0];
    M.weilanden = this;
  }
  get hier() {
    return this.M.weiland;
  }
  zoek(id) {
    return this.lijst.find((l) => l.id === id);
  }
  /** jij bent hier; geeft het nieuwe land als het een ander wordt */
  kies(x, z) {
    const { hier } = this,
      ver = (l) => verVan(l, x, z) + (l === hier ? 0 : WISSEL),
      land = this.lijst.reduce((a, b) => (ver(b) < ver(a) ? b : a));
    if (land === hier) return null;
    this.M.weiland = land;
    this.nu(land);
    return land;
  }
}
