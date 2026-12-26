// De kantine bij het voetbalveld van binnen: waar je loopt, de tafelvoetbaltafel en de bel aan de bar. Weet niets van beeld, geluid
// of knoppen. De ingang en de ramen zitten waar ze buiten ook zitten; de inrichting is verzonnen.
import { Tafelvoetbal } from './tafelvoetbal.js';

const n = Math.hypot(0.942, 0.337);
/** midden van de glazen deuren, en de richting recht naar binnen (X en Z van three.js) */
export const DEUR = { x: -1139.54, z: 540.12, u: [0.942 / n, 0.337 / n] };
/** kijkrichting recht naar binnen */
export const KIJK = Math.atan2(-DEUR.u[0], -DEUR.u[1]);

/** van dorp naar kantine: hoe ver naar binnen, en hoe ver naar rechts */
export function naarKantine(x, z) {
  const [a, b] = DEUR.u,
    dx = x - DEUR.x,
    dz = z - DEUR.z;
  return [dx * a + dz * b, -dx * b + dz * a];
}
export function naarDorp(l, r) {
  const [a, b] = DEUR.u;
  return [DEUR.x + l * a - r * b, DEUR.z + l * b + r * a];
}

export const MAAT = { diep: 9.4, links: -11.5, rechts: 8.1, hoog: 2.78, deur: 1.42, deurhoog: 2.4 };
/** ramen: van, tot, onder en boven. Voor zitten ze langs r, opzij langs l */
export const RAAM = {
  voor: [-10, -6.67, -3.33, 3.33, 6.67].map((r) => [r - 1.29, r + 1.29]),
  zij: [1.95, 5.72].map((l) => [l - 1.5, l + 1.5]),
  y: [0.98, 2.62],
};
/** de tafel: midden, hoogte van het speelveld, en halve maten van de kast */
export const TAFEL = { l: 3.7, r: -6.9, y: 0.88, lang: 0.72, breed: 0.43 };
export const BAR = { l0: 6.75, l1: 7.4, r0: -5.4, r1: 3.4, hoog: 1.12 };
export const BEL = { l: 7.05, y: 1.98, r: -1.4 };
/** tafeltjes, met hun halve maat en waar de stoelen staan: [l, r, hoek] vanaf het midden */
const STOEL4 = [
  [-0.72, 0, 0],
  [0.72, 0, Math.PI],
  [0, -0.74, Math.PI / 2],
  [0, 0.74, -Math.PI / 2],
];
export const TAFELS = [
  { l: 2.2, r: 3.5, stoelen: STOEL4 },
  { l: 2.3, r: 6.2, stoelen: STOEL4 },
  { l: 4.9, r: 4.9, stoelen: STOEL4 },
  { l: 1.7, r: -3.4, stoelen: [STOEL4[1], STOEL4[2], STOEL4[3]] },
];
export const KRUKKEN = [-4.6, -3.5, -2.3, -0.2, 0.9, 2.1].map((r) => [6.32, r]);
/** wat er verder staat: [van, tot] naar binnen, [van, tot] naar rechts */
export const SPUL = {
  bar: [BAR.l0, MAAT.diep, BAR.r0, BAR.r1],
  prijzen: [8.95, 9.4, -9.6, -6.6],
  kapstok: [8.7, 9.4, 4.6, 7],
  tafel: [TAFEL.l - TAFEL.breed, TAFEL.l + TAFEL.breed, TAFEL.r - TAFEL.lang, TAFEL.r + TAFEL.lang],
};

const BREED = 0.27;
/** staat hier iets vast, in maten van de kantine */
export function vastIn(l, r) {
  const { diep, links, rechts, deur } = MAAT,
    b = BREED;
  if (l < b && Math.abs(r) > deur - b) return true;
  if (l > diep - b || r < links + b || r > rechts - b) return true;
  if (Object.values(SPUL).some(([a, c, d, e]) => l > a - b && l < c + b && r > d - b && r < e + b)) return true;
  if (KRUKKEN.some(([a, c]) => Math.hypot(l - a, r - c) < b + 0.13)) return true;
  return TAFELS.some(
    (q) =>
      Math.hypot(l - q.l, r - q.r) < b + 0.42 ||
      q.stoelen.some(([a, c]) => Math.hypot(l - q.l - a, r - q.r - c) < b + 0.16),
  );
}

export const FEEST = 14; // zo lang draaien de lampjes, in seconden
const LOOP = 0.45; // zo lang duurt het om achter de tafel te gaan staan

export class Kantine {
  constructor(kans = Math.random) {
    this.kans = kans;
    this.binnen = false;
    this.spel = null; // de wedstrijd aan de tafel
    this.gewonnen = 0; // hoe vaak, dit bezoek; de ander wordt er beter van
    this.feest = 0;
    this.klok = { hoek: 0, vaart: 0 }; // van de bel
    this.na = 0;
    this.vast = (x, z) => vastIn(...naarKantine(x, z));
  }
  /** wat de knop doet op deze plek: 'speel', 'schiet' of 'bel', of niets */
  kan(x, z) {
    if (!this.binnen) return null;
    if (this.spel) return this.spel.klaar ? null : 'schiet';
    const [l, r] = naarKantine(x, z);
    if (Math.abs(l - TAFEL.l) < TAFEL.breed + 0.95 && Math.abs(r - TAFEL.r) < TAFEL.lang + 0.95) return 'speel';
    if (l < BAR.l0 && l > BAR.l0 - 1.3 && Math.abs(r - BEL.r) < 1.1) return 'bel';
    return null;
  }
  doe(x, z) {
    const wat = this.kan(x, z);
    if (wat === 'speel') {
      this.spel = new Tafelvoetbal(this.kans, Math.min(0.95, 0.5 + 0.12 * this.gewonnen));
      this.van = null;
      this.na = 0;
    } else if (wat === 'schiet') this.spel.schiet();
    else if (wat === 'bel') {
      this.klok.vaart += 7;
      this.feest = FEEST;
    }
    return wat;
  }
  stopSpel() {
    this.spel = null;
  }
  /**
   * Waar je staat en kijkt tijdens het spel: over de lange kant gebogen, of achter je eigen doel als het scherm hoger is dan
   * breed. S = de speler, die gaat er in een halve tel heen.
   */
  sta(S, dt, staand) {
    const [l, r, kijk, hoogte] = staand
        ? [TAFEL.l, TAFEL.r + 1.2, KIJK + Math.PI / 2, -0.98]
        : [TAFEL.l + 0.74, TAFEL.r, KIJK + Math.PI, -1.02],
      hoog = staand ? 2.6 : 1.98;
    const [x, z] = naarDorp(l, r);
    if (!this.van || this.staand !== staand) {
      const dk = kijk - S.kijk;
      this.van = { x: S.x, z: S.z, h: S.hoogte, y: S.oog, dk: Math.atan2(Math.sin(dk), Math.cos(dk)), t: 0 };
      this.staand = staand;
    }
    const v = this.van;
    v.t = Math.min(1, v.t + dt / LOOP);
    const q = v.t * v.t * (3 - 2 * v.t);
    S.x = v.x + (x - v.x) * q;
    S.z = v.z + (z - v.z) * q;
    S.kijk = kijk - v.dk * (1 - q);
    S.hoogte = v.h + (hoogte - v.h) * q;
    S.vx = S.vz = 0;
    this.ogen = v.y + (hoog - v.y) * q;
    this.plek = [S.x, S.z];
    return v.t === 1;
  }
  /** waar je ogen zijn aan de tafel, voor het beeld */
  opStoel() {
    const [x, z] = this.plek;
    return { x, y: this.ogen, z };
  }
  /**
   * Een beeld verder. s = { x, z, vx, vz }, duw = hoe hard je de stangen schuift. Geeft wat er gebeurde: 'in', 'uit', of wat
   * tafelvoetbal.js geeft.
   */
  tik(dt, s, duw = 0) {
    const [l, r] = naarKantine(s.x, s.z),
      vaart = s.vx * DEUR.u[0] + s.vz * DEUR.u[1];
    if (!this.binnen) return l > -1.0 && l < 0.6 && Math.abs(r) < 1.6 && vaart > 0.2 ? ['in'] : [];
    if (!this.spel && l < 0.5 && vaart < -0.2) return ['uit'];
    this.feest = Math.max(0, this.feest - dt);
    // de bel zwaait uit
    const k = this.klok;
    k.vaart -= (k.hoek * 90 + k.vaart * 1.6) * dt;
    k.hoek += k.vaart * dt;
    if (!this.spel) return [];
    const uit = this.spel.tik(dt, duw);
    for (const w of uit)
      if (w[0] === 'klaar' && w[1] === 0) {
        this.gewonnen++;
        this.feest = FEEST;
      }
    // na de laatste goal nog even kijken, dan stap je bij de tafel weg
    if (this.spel.klaar && (this.na += dt) > 2.6) {
      this.stopSpel();
      uit.push(['weg']);
    }
    return uit;
  }
  stop() {
    this.binnen = false;
    this.spel = null;
    this.feest = 0;
    this.klok = { hoek: 0, vaart: 0 };
  }
  /** plek en kijkrichting vlak achter of voor de deur */
  bijDeur(binnen) {
    const [x, z] = naarDorp(binnen ? 1.2 : -2.0, 0);
    return { x, z, kijk: binnen ? KIJK + 0.45 : KIJK + Math.PI };
  }
  dichtbij(x, z) {
    const [l, r] = naarKantine(x, z);
    return !this.binnen && l < 0.6 && Math.hypot(l, r) < 11;
  }
}
