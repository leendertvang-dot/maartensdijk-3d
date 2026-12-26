// Een paar geheime grapjes in het dorp: het rekenwerk. Weet niets van beeld of geluid.
// Zoek je ze liever zelf? Lees dan niet verder. Zet de plekken ook niet in de documentatie.

/** badeendjes: x, noord, kijkrichting, en wat een koe erover zegt */
export const EENDJES = [
  [-1105.7, 4.8, 1.2, 'bij het spoor, waar de weg onder de snelweg door gaat'],
  [-1145.2, -607.2, 2.4, 'op het sportpark, waar niemand een bal zoekt'],
  [-544.2, -369.7, 4, 'vlak bij de winkels, om een hoekje'],
  [-1135.2, -804.7, 0.4, 'tussen de sla en de bonen'],
  [-813.7, -246.7, 5.2, 'bij de school, waar je je verstopt met verstoppertje'],
  [-966.2, -12.2, 3.3, 'in een hoekje naast de oude kerk'],
  [566.2, 281.8, 2, 'in het bos, voorbij het eind van het dorp'],
];
/** het bord: x, noord, de kant waar het naartoe kijkt */
export const BORD = [557, -685, 0.4];
/** de grote eend in de vijver: x, noord, kijkrichting en lengte in meters */
export const REUS = [-810, -304, 2.2, 5.2];
const PAK = 1.5, // zo dichtbij kwaakt een eendje
  AAI = 2.6,
  LEES = 6,
  DANS = 2.6; // seconden

const hoekbij = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export class Grapjes {
  /** gevonden = nummers van de eendjes van de vorige keer */
  constructor(gevonden = []) {
    this.heb = new Set((Array.isArray(gevonden) ? gevonden : []).filter((i) => EENDJES[i]));
    this.bij = -1; // het eendje waar je nu naast staat
    this.sprong = EENDJES.map(() => 0); // zo lang springt hij nog
    this.aaien = 0;
    this.dans = 0;
    this.las = [false, false];
  }
  get klaar() {
    return this.heb.size === EENDJES.length;
  }
  /** de dichtstbijzijnde koe binnen bereik, uit een lijst van [x, z] */
  koe(x, z, koeien) {
    let beste = -1,
      d0 = AAI;
    koeien.forEach((k, i) => {
      const d = Math.hypot(k[0] - x, k[1] - z);
      if (d < d0) [d0, beste] = [d, i];
    });
    return beste;
  }
  /** een koe aaien; geeft wat ze zegt: boe, aardig, tip, klaar of dans */
  aai() {
    this.aaien++;
    if (this.aaien % 7 === 0) {
      this.dans = DANS;
      return { wat: 'dans' };
    }
    if (this.aaien === 1) return { wat: 'boe' };
    if (this.aaien === 2) return { wat: 'aardig' };
    if (this.klaar) return { wat: 'klaar' };
    const over = EENDJES.map((_, i) => i).filter((i) => !this.heb.has(i));
    return { wat: 'tip', tip: EENDJES[over[this.aaien % over.length]][3] };
  }
  /** geeft [soort, nummer] als er iets gebeurt: ['eend', i], ['alles', i], ['kwaak', i], ['bord', 0 voor, 1 achter] */
  tik(dt, { x, z, kijk }) {
    this.dans = Math.max(0, this.dans - dt);
    this.sprong = this.sprong.map((s) => Math.max(0, s - dt));
    const i = EENDJES.findIndex(([a, b]) => Math.hypot(a - x, b + z) < PAK);
    if (i !== this.bij) {
      this.bij = i;
      if (i >= 0) {
        this.sprong[i] = 0.9;
        if (this.heb.has(i)) return ['kwaak', i];
        this.heb.add(i);
        return [this.klaar ? 'alles' : 'eend', i];
      }
    }
    const [bx, by, bk] = BORD,
      dx = bx - x,
      dz = -by - z,
      d = Math.hypot(dx, dz);
    if (d < LEES && d > 0.3 && Math.abs(hoekbij(Math.atan2(-dx, -dz) - kijk)) < 0.45) {
      // sta je aan de voorkant, dan kijk je tegen de richting bk in
      const voor = -Math.cos(Math.atan2(dx, dz) - bk),
        k = voor > 0.35 ? 0 : voor < -0.35 ? 1 : -1;
      if (k >= 0 && !this.las[k]) {
        this.las[k] = true;
        return ['bord', k];
      }
    } else if (d > 40) this.las = [false, false];
    return null;
  }
}
