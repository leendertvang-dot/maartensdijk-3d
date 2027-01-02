// Waar de maïs staat en waar je hem lost. De akker ligt achter de boerderij, naast het hooiland. In het echt is dat gras;
// deze akker is verzonnen.
import { losplek } from './kuilplaat.js';
import { Land } from './land.js';

/** het hele perceel, op dezelfde manier als WEILAND in land.js: p = meters naar het westen, q = meters van de boerderij af */
export const PERCEEL = { x: 151.21, noord: -306.61, graden: 197.5, breed: 54, lang: 204 };
/** de maïs daarin: van sloot tot sloot. Aan de oostkant blijft een strook vrij voor de eerste kipper, aan de korte kanten is ruimte
 *  om te keren; daar liggen stoppels */
export const MAIS = { p: 6, q: 12, breed: 42, lang: 174 };
/** hier ligt geen gras meer: de maïs, de strook ernaast en de stukken waar je keert */
export const LAND = { p: 0.5, q: 0.5, breed: 48.5, lang: 200 };
export const RIJ = 0.75, // meter tussen de rijen
  PLANT = 0.5; // zo lang is een vakje in een rij

const L = new Land(PERCEEL);
export const inPerceel = (x, z) => L.naar(x, z),
  uitPerceel = (p, q) => L.uit(p, q),
  /** kijkrichting van wie van de boerderij af het perceel op rijdt */
  NOORD = Math.atan2(-L.langs[0], -L.langs[1]);

const plek = (p, q) => {
  const [x, z] = uitPerceel(p, q);
  return { x, z, kijk: NOORD };
};
/** hier zet je de trekker met de kipper neer: naast de hakselaar aan het begin van de eerste baan */
export const LAADPLEK = plek(MAIS.p - 2, 9);
/** hier los je de maïs en hier het gras, zie kuilplaat.js; je rijdt er over de kuil heen naartoe */
export const KUIL = losplek('mais'),
  GRASKUIL = losplek('gras');
/** zoveel meter verder op de kuil, in de rijrichting */
export const naKuil = (m, { x, z, kijk } = KUIL) => ({ x: x - Math.sin(kijk) * m, z: z - Math.cos(kijk) * m, kijk });
/** hier staat de trekker als de kipper erachter goed staat om te lossen */
export const KUILWEG = naKuil(10.5);
/** en hier de hakselaar als het maïsland leeg is */
export const RUST = plek(-4, 18);
