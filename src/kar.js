// Een kar achter je eigen trekker: loopt mee om de trekhaak, botst zelf ook en laat zich achteruit sturen.
// Alleen rekenen. Wat voor kar het is en wat erop ligt, weet dit onderdeel niet.

const klem = (v, a, b) => Math.max(a, Math.min(b, v)),
  hoekje = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export const KNIK = 1.1, // verder dan dit komt het achterwiel van de trekker tegen de dissel
  ACHTERUIT = 0.78, // zo schuin zet hij de kar bij achteruit met het stuur helemaal om
  VOLG = 0.75; // hoe vlot hij naar die stand toe stuurt, per meter

/** de haak gaat naar (hx, hz); q = { x, z, kijk } is de plek midden tussen de assen, lang = van daar tot de haak */
export function trek(q, lang, hx, hz, uit = {}) {
  const dx = hx - (q.x - Math.sin(q.kijk) * lang),
    dz = hz - (q.z - Math.cos(q.kijk) * lang),
    draai = (k) => (dz * Math.sin(k) - dx * Math.cos(k)) / lang,
    // halverwege opnieuw kijken, dan klopt het ook als de haak een groter stuk opschuift
    kijk = q.kijk + draai(q.kijk + draai(q.kijk) / 2);
  uit.kijk = kijk;
  uit.x = hx + Math.sin(kijk) * lang;
  uit.z = hz + Math.cos(kijk) * lang;
  return uit;
}

/**
 * Stuurhoek van de trekker met een kar erachter. wil = de hoek die de bestuurder vraagt (plus = links), met = +1 vooruit
 * en -1 achteruit, knik = hoeveel de trekker linksom staat ten opzichte van de kar, m = { basis, haak, lang, uitslag }.
 * Vooruit mag je sturen wat je wilt, tot de kar klem komt te staan. Achteruit stuurt de trekker zelf bij, zodat de kar
 * gaat waar jij heen stuurt en niet dubbelklapt.
 */
export function stuurMet(wil, met, knik, m) {
  const { basis, haak, lang, uitslag } = m,
    // zoveel sturen (als tangens) houdt de knik gelijk, en zoveel meer verandert hem met een radiaal per meter
    n = 1 + (haak / lang) * Math.cos(knik),
    vast = (basis * Math.sin(knik)) / lang / n,
    per = basis / n;
  if (met < 0) {
    const doel = klem(wil / uitslag, -1, 1) * ACHTERUIT; // links sturen: de achterkant van de kar gaat naar links
    return klem(Math.atan(vast + per * VOLG * (knik - doel)), -uitslag, uitslag);
  }
  const hoog = Math.atan(vast + per * VOLG * (KNIK - knik)),
    laag = Math.atan(vast - per * VOLG * (KNIK + knik));
  return klem(wil, Math.max(-uitslag, laag), Math.min(uitslag, hoog));
}

/** punten rond een omtrek [[rechts, achteruit], ...], zo dicht op elkaar dat een paaltje er niet tussendoor glipt */
export const rondom = (hoeken, stap = 0.19) =>
  hoeken.flatMap(([a, b], i) => {
    const [c, d] = hoeken[(i + 1) % hoeken.length],
      n = Math.ceil(Math.hypot(c - a, d - b) / stap);
    return Array.from({ length: n }, (_, j) => [a + ((c - a) * j) / n, b + ((d - b) * j) / n]);
  });

export class Kar {
  /**
   * lang = haak tot midden van de assen, omtrek = punten [rechts, achteruit] die nergens tegenaan mogen, vast = (x, z) =>
   * staat hier iets?
   */
  constructor({ lang, omtrek, vast }) {
    this.lang = lang;
    this.omtrek = omtrek;
    this.vast = vast;
    // bij het neerzetten mag er ook niets onder de kar of tussen de kar en de trekker staan. De stappen zijn kleiner dan een
    // vakje van de botsingskaart, anders glipt er een paaltje doorheen
    this.vlak = [];
    const einde = Math.max(...omtrek.map((o) => o[1]));
    for (let a = -1; a <= 1; a += 0.17) for (let b = -lang; b < einde; b += 0.17) this.vlak.push([a, b]);
    this.q = { x: 0, z: 0, kijk: 0 };
  }
  /** plek van het oog van de dissel */
  oog(q = this.q) {
    return [q.x - Math.sin(q.kijk) * this.lang, q.z - Math.cos(q.kijk) * this.lang];
  }
  /** waar raakt de kar iets als hij zo staat? */
  raakt(q, punten = this.omtrek) {
    const s = Math.sin(q.kijk),
      c = Math.cos(q.kijk),
      r = [];
    for (const [a, b] of punten) if (this.vast(q.x + c * a + s * b, q.z - s * a + c * b)) r.push([a, b]);
    return r;
  }
  /** kan de kar hier neergezet worden, met de trekker ervoor? */
  past(q) {
    return !this.raakt(q).length && !this.raakt(q, this.vlak).length;
  }
  /**
   * Waar komt de kar als de haak naar (hx, hz) gaat? Schampt hij iets, dan schuift hij er een stukje langs, zoals een
   * echte kar over zijn banden. kijk = richting van de trekker. Geeft niets als hij echt klem zit.
   */
  mee(hx, hz, kijk) {
    const p = trek(this.q, this.lang, hx, hz);
    // niet verder dubbelklappen dan kan
    const knik = hoekje(kijk - p.kijk);
    if (Math.abs(knik) > KNIK + 0.12) this.om(p, hx, hz, kijk - Math.sign(knik) * (KNIK + 0.12));
    if (!this.raakt(p).length) return p;
    const weg = Math.hypot(hx - this.oog()[0], hz - this.oog()[1]),
      midden = p.kijk;
    for (const k of [0.4, 0.8, 1.3, 2])
      for (const s of [1, -1]) {
        const w = midden + s * k * Math.min(0.1, weg * 0.35);
        if (Math.abs(hoekje(kijk - w)) > KNIK + 0.12) continue;
        this.om(p, hx, hz, w);
        if (!this.raakt(p).length) return p;
      }
    return null;
  }
  om(p, hx, hz, kijk) {
    p.kijk = kijk;
    p.x = hx + Math.sin(kijk) * this.lang;
    p.z = hz + Math.cos(kijk) * this.lang;
  }
  /** recht achter een trekker die daar gaat staan */
  achter(hx, hz, kijk) {
    const p = {};
    this.om(p, hx, hz, kijk);
    return p;
  }
}
