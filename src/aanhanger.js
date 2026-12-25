// Rekenen aan een aanhanger: waar loopt hij als de trekker rijdt, en hoe moet de trekker sturen om hem achteruit te krijgen
// waar jij wilt. Weet niets van beeld, botsen of knoppen.
// Een kijkrichting k wijst met de neus naar (-sin k, -cos k); rechts is (cos k, -sin k). Zo rekent auto.js ook.
// maat = { basis: afstand tussen de assen van de trekker, haak: trekhaak achter zijn midden, lang: haak tot as van de kar,
//          knik: verder mag de combinatie niet dichtklappen }

export const hoekje = (a) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));

/** plek achter (en rechts van) een punt, langs een kijkrichting */
export const achter = (x, z, kijk, terug, rechts = 0) => {
  const s = Math.sin(kijk),
    c = Math.cos(kijk);
  return [x + s * terug + c * rechts, z + c * terug - s * rechts];
};

/** de as loopt het oog van de dissel na en kan niet opzij: nieuwe stand als het oog naar (hx, hz) gaat */
export function volg(kar, hx, hz, lang) {
  const kijk = Math.atan2(kar.x - hx, kar.z - hz),
    [x, z] = achter(hx, hz, kijk, lang);
  return { x, z, kijk };
}

// Hoe snel de trekker moet draaien om de knik naar zijn doel te laten gaan. knik = kijkrichting van de kar min die van de
// trekker, dus plus is met de staart naar rechts; v = snelheid, min is achteruit. Per meter die je rijdt gaat er een vast deel
// van het verschil af.
const draai = (knik, doel, v, { haak, lang }) =>
  (Math.min(Math.abs(v), 3) * 0.6 * (knik - doel) - (v * Math.sin(knik)) / lang) / (1 + (haak / lang) * Math.cos(knik));
const wiel = (d, v, { basis }) => Math.atan2(d * basis, Math.abs(v)) * Math.sign(v);

/**
 * Achteruit is een aanhanger van zichzelf niet stabiel: elke kleine knik wordt groter. Jij stuurt daarom de kar (doel is de
 * knik die je wilt) en dit geeft hoe de voorwielen daarvoor moeten staan, plus is naar links.
 */
export const stuurTerug = (knik, doel, v, maat) => wiel(draai(knik, doel, v, maat), v, maat);

/** vooruit: hoe ver de voorwielen naar rechts en naar links mogen zonder dat de kar tegen de trekker klapt */
export const stuurGrens = (knik, v, maat) => [
  wiel(draai(knik, maat.knik, v, maat), v, maat),
  wiel(draai(knik, -maat.knik, v, maat), v, maat),
];
