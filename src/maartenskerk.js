// De Sint-Maartenskerk van binnen: kaarsjes, een lampion en de klok, die als een echte slinger zwaait. Weet niets van beeld,
// geluid of knoppen. De vijfhoek is van het gebouw in het dorp; de deur en hoe het er binnen uitziet zijn verzonnen.

const n = Math.hypot(1, 0.0156);
/** midden van de deur, en de richting recht naar binnen (X en Z van three.js) */
export const DEUR = { x: -749.67, z: 298.95, u: [-1 / n, -0.0156 / n] };
/** kijkrichting recht naar binnen */
export const KIJK = Math.atan2(-DEUR.u[0], -DEUR.u[1]);

/** van dorp naar kerk: hoe ver naar binnen, en hoe ver naar rechts */
export function naarKerk(x, z) {
  const [a, b] = DEUR.u,
    dx = x - DEUR.x,
    dz = z - DEUR.z;
  return [dx * a + dz * b, -dx * b + dz * a];
}
export function naarDorp(l, r) {
  const [a, b] = DEUR.u;
  return [DEUR.x + l * a - r * b, DEUR.z + l * b + r * a];
}

/** het voorportaal, en de vijfhoek eromheen: midden, straal, muur, onderkant van het dak en de punt */
export const MAAT = {
  diep: 5.1,
  half: 3.4,
  laag: 2.9,
  deur: 1,
  midden: 14,
  straal: 11,
  muur: 3.2,
  goot: 4.4,
  nok: 8.9,
};
/** van het midden naar een muur */
export const APO = MAAT.straal * Math.cos(Math.PI / 5);
/** de vijf hoeken; de eerste is de punt achter het altaar, muur i loopt van hoek i naar hoek i + 1 */
export const HOEK = Array.from({ length: 5 }, (_, i) => {
  const a = (i * 2 * Math.PI) / 5;
  return [MAAT.midden + MAAT.straal * Math.cos(a), MAAT.straal * Math.sin(a)];
});
/** per muur de richting naar buiten */
export const BUITEN = HOEK.map((_, i) => {
  const a = ((i + 0.5) * 2 * Math.PI) / 5;
  return [Math.cos(a), Math.sin(a)];
});
/** in de derde muur zit de doorgang van het portaal */
export const DOORGANG = 2;

/** wat er staat: [van, tot] naar binnen, [van, tot] naar rechts */
export const SPUL = {
  altaar: [19.7, 20.7, -1.35, 1.35],
  glas: [22.35, 22.75, -1.35, 1.35],
  bankL: [8.3, 16.7, -5.5, -1.05],
  bankR: [8.3, 16.7, 1.05, 5.5],
  kaarsen: [12, 13.8, -8.45, -7.85],
  vont: [12.45, 13.35, 7, 7.9],
  rek: [6.1, 7.5, 5.95, 6.3],
};
/** kaarsjes op drie treden */
export const KAARSEN = Array.from({ length: 12 }, (_, i) => {
  const t = Math.floor(i / 4);
  return [12.24 + (i % 4) * 0.44, 0.86 + t * 0.17, -7.98 - t * 0.17];
});
/** hier hangt het touw, en de klok in de punt van het dak */
export const TOUW = [6.3, -5.2];
/** waar je wat doet, en van hoe ver */
export const PLEK = {
  kaars: [12.9, -7.2, 1.7],
  touw: [...TOUW, 1.3],
  lampion: [6.8, 5.5, 1.6],
  verhaal: [21.9, 0, 1.9],
};

const BREED = 0.27;
export function vastIn(l, r) {
  const b = BREED,
    { diep, half, deur, midden } = MAAT;
  if (l < b) return Math.abs(r) > deur - b;
  if (l < diep + b) {
    if (Math.abs(r) > half - b) return true;
  } else if (BUITEN.some(([a, c]) => (l - midden) * a + r * c > APO - b)) return true;
  if (Math.hypot(l - TOUW[0], r - TOUW[1]) < 0.3) return true;
  return Object.values(SPUL).some(([a, c, d, e]) => l > a - b && l < c + b && r > d - b && r < e + b);
}

/** de klok: een tik per seconde of zo, en hij slaat pas als hij ver genoeg uitzwaait */
const TEMPO = (2 * Math.PI) / 1.9,
  WRIJVING = 0.07,
  RUK = 0.5,
  SLAAT = 0.5,
  VOL = 1.15;
export const GENOEG = 12;

export class Maartenskerk {
  constructor() {
    this.binnen = false;
    this.vast = (x, z) => vastIn(...naarKerk(x, z));
    this.kaarsen = 0; // zoveel branden er
    this.stop();
  }
  /** naar buiten: de kaarsjes blijven branden, de lampion hangt weer aan het rek */
  stop() {
    this.binnen = false;
    this.lampion = false;
    this.hoek = this.vaart = 0;
    this.slagen = 0;
    this.trok = 9;
  }
  /** wat de knop hier doet: kaars, uit, touw, lampion, terug, verhaal of niets */
  kan(x, z) {
    if (!this.binnen) return null;
    const [l, r] = naarKerk(x, z),
      wat = Object.keys(PLEK).find((w) => Math.hypot(l - PLEK[w][0], r - PLEK[w][1]) < PLEK[w][2]);
    if (wat === 'kaars' && this.kaarsen === KAARSEN.length) return 'uit';
    if (wat === 'lampion' && this.lampion) return 'terug';
    return wat || null;
  }
  /** nu trekken helpt: het touw is op weg naar beneden, of de klok hangt stil */
  get raak() {
    return Math.abs(this.hoek) + Math.abs(this.vaart) / TEMPO < 0.06 || this.vaart > 0.25;
  }
  doe(x, z) {
    const wat = this.kan(x, z);
    if (wat === 'kaars') this.kaarsen++;
    else if (wat === 'uit') this.kaarsen = 0;
    else if (wat === 'lampion') this.lampion = true;
    else if (wat === 'terug') this.lampion = false;
    else if (wat === 'touw') {
      if (this.trok < 0.3) return null;
      // tegen de zwaai in trekken remt de klok af
      this.vaart += this.raak ? RUK * TEMPO * 0.5 : -Math.sign(this.vaart || 1) * Math.min(Math.abs(this.vaart), RUK);
      this.trok = 0;
    }
    return wat;
  }
  /** hoe ver het touw omlaag is, in meters */
  get touw() {
    return this.hoek * 0.32 + 0.12 * Math.exp(-this.trok * 5);
  }
  /**
   * Een beeld verder. s = { x, z, vx, vz }. Geeft een lijst met wat er gebeurde: 'in', 'uit' of ['slag', hoe hard, de hoeveelste].
   */
  tik(dt, s) {
    const [l, r] = naarKerk(s.x, s.z),
      vaart = s.vx * DEUR.u[0] + s.vz * DEUR.u[1],
      uit = [];
    if (!this.binnen) return l > -1.1 && l < 0.6 && Math.abs(r) < 1.1 && vaart > 0.2 ? ['in'] : uit;
    if (l < 0.55 && vaart < -0.2) return ['uit'];
    this.trok += dt;
    for (let w = dt; w > 1e-6; w -= 1 / 240) {
      const d = Math.min(w, 1 / 240),
        was = this.vaart;
      this.vaart -= (TEMPO * TEMPO * Math.sin(this.hoek) + WRIJVING * this.vaart) * d;
      this.hoek += this.vaart * d;
      if (Math.abs(this.hoek) > VOL) {
        this.hoek = Math.sign(this.hoek) * VOL;
        this.vaart = 0;
      }
      // aan het eind van een zwaai komt de klepel tegen de rand
      if (was * this.vaart <= 0 && was && Math.abs(this.hoek) > SLAAT)
        uit.push(['slag', Math.min(1, Math.abs(this.hoek) / VOL), ++this.slagen]);
    }
    if (Math.abs(this.hoek) < 0.05 && Math.abs(this.vaart) < 0.15) {
      this.slagen = 0;
      if (this.trok > 1) this.vaart *= 1 - Math.min(1, dt * 3);
    }
    return uit;
  }
  /** plek en kijkrichting vlak achter of voor de deur */
  bijDeur(binnen) {
    const [x, z] = naarDorp(binnen ? 1.3 : -2.2, 0);
    return { x, z, kijk: binnen ? KIJK : KIJK + Math.PI };
  }
  dichtbij(x, z) {
    const [l, r] = naarKerk(x, z);
    return !this.binnen && l < 0.6 && Math.hypot(l, r) < 11;
  }
}
