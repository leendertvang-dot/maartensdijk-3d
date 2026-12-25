// Rekenwerk achter de automatische beeldkwaliteit: wanneer weet je genoeg, hoeveel moet eraf, en wat lukte de vorige keer.
const GENOEG = 70, // zoveel beelden voor een rustig oordeel
  WEEK = 7 * 24 * 3600 * 1000,
  STANDEN = ['laag', 'midden', 'hoog', 'ultra'];

const midden = (t) => [...t].sort((a, b) => a - b)[t.length >> 1];
/** Genoeg beelden om te oordelen? Op een trage computer duurt zeventig beelden te lang: daar volstaat anderhalve seconde. */
export function klaar(t, stand) {
  if (t.length >= GENOEG) return true;
  if (t.length < 6) return false;
  const som = t.reduce((a, b) => a + b, 0);
  return som > (stand === 'ultra' ? 2000 : 1500) && midden(t) > 40;
}
/** de resolutie waarmee een beeld van m milliseconden er ongeveer 20 kost, in een of twee stappen */
export const kleiner = (schaal, m, bodem) =>
  Math.max(bodem, schaal * Math.min(m > 34 ? 0.86 : 0.93, Math.max(0.6, Math.sqrt(20 / m))));
/** van zeer hoog terug: hoe trager, hoe verder */
export const terug = (m) => (m > 150 ? 'laag' : m > 34 ? 'midden' : 'hoog');

/** Onthoudt een week wat deze computer aankon, zodat een volgend bezoek niet weer hapert. */
export const geheugen = (bewaar, nu = Date.now) => ({
  lees() {
    const q = bewaar.lees('soepel', null),
      oud = nu() - q?.op;
    return STANDEN.includes(q?.stand) && oud >= 0 && oud < WEEK ? q.stand : null;
  },
  zet(stand) {
    bewaar.zet('soepel', { stand, op: nu() });
  },
});
