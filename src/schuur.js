// De groene schuur van binnen: waar je loopt, waar je tegenaan stoot en wat je er kunt doen. Weet niets van beeld, geluid
// of knoppen. De buitenmaten komen van het gebouw in het dorp; de inrichting is verzonnen.

/** midden van de grote deuren in de kopgevel, en de richting recht naar binnen (X en Z van three.js) */
export const DEUR = { x: -57.02, z: -45.22, u: [0.2889, -0.9574] };
/** kijkrichting recht naar binnen */
export const KIJK = Math.atan2(-DEUR.u[0], -DEUR.u[1]);

/** van dorp naar schuur: hoe ver naar binnen, en hoe ver naar rechts */
export function naarSchuur(x, z) {
  const [a, b] = DEUR.u,
    dx = x - DEUR.x,
    dz = z - DEUR.z;
  return [dx * a + dz * b, -dx * b + dz * a];
}
export function naarDorp(l, r) {
  const [a, b] = DEUR.u;
  return [DEUR.x + l * a - r * b, DEUR.z + l * b + r * a];
}

export const MAAT = { diep: 24.6, half: 7.3, goot: 4.6, nok: 7.2, deur: 1.95, deurhoog: 3.5 };
/** het voerhek langs het stro, met de koeien erachter: plek, soort (model in koe.py) */
export const HEK = { r: -2.45, van: 2.6, tot: 18.4 };
export const KOEIEN = [
  { l: 4.1, soort: 1 },
  { l: 6.3, soort: 4 },
  { l: 8.8, soort: 1 },
  { l: 11.2, soort: 1 },
  { l: 13.5, soort: 4 },
  { l: 16.2, soort: 1 },
];
/** wat er staat: [van, tot] naar binnen, [van, tot] naar rechts */
export const SPUL = {
  balen: [12.2, 24.6, 3.1, 7.3],
  werkbank: [5.6, 8.6, 6.4, 7.3],
  kruiwagen: [3, 4.6, 5.5, 6.4],
  zakken: [1, 2.6, 5.4, 6.9],
  silo: [20.2, 23.2, -6.2, -3.2],
};
export const RADIO = [8, 6.85];
export const POES = [12.75, 3.75]; // op de voorste baal

const BREED = 0.27;
/** staat hier iets vast, in maten van de schuur */
export function vastIn(l, r) {
  const { diep, half, deur } = MAAT,
    b = BREED;
  if (l < b && Math.abs(r) > deur - b) return true;
  if (l > diep - b || Math.abs(r) > half - b) return true;
  // achter het voerhek lopen de koeien, daar kom je niet
  if (r < HEK.r + b && l < HEK.tot + b) return true;
  return Object.values(SPUL).some(([a, c, d, e]) => l > a - b && l < c + b && r > d - b && r < e + b);
}

export class Schuur {
  constructor() {
    this.binnen = false;
    this.voer = 0; // hoeveel hooi er voor het hek ligt, 0 tot 1
    this.koeien = KOEIEN.map((k, i) => ({ ...k, eet: 0, aai: 0, wacht: 0.3 + ((i * 0.77) % 1.9) }));
    this.radio = false;
    this.poes = 0; // hoe lang de poes nog spint
    this.gooi = 0; // het hooi is onderweg
    this.vast = (x, z) => vastIn(...naarSchuur(x, z));
  }
  /**
   * Wat de knop doet op deze plek: 'voer', 'aai', 'radio', 'poes' of niets. Ver weg van een koe kun je nog wel voeren.
   */
  kan(x, z) {
    if (!this.binnen) return null;
    const [l, r] = naarSchuur(x, z);
    if (Math.hypot(l - RADIO[0], r - RADIO[1]) < 1.7) return 'radio';
    if (Math.hypot(l - POES[0], r - POES[1]) < 1.6) return this.poes > 0 ? null : 'poes';
    if (r > -0.7 || l < HEK.van - 0.3 || l > HEK.tot + 0.3) return null;
    if (this.voer < 0.12 && !this.gooi) return 'voer';
    const k = this.koe(l);
    return k && !k.aai ? 'aai' : null;
  }
  /** de koe waar je voor staat */
  koe(l) {
    const k = this.koeien.reduce((a, b) => (Math.abs(b.l - l) < Math.abs(a.l - l) ? b : a));
    return Math.abs(k.l - l) < 1.1 ? k : null;
  }
  doe(x, z) {
    const wat = this.kan(x, z);
    if (wat === 'voer') this.gooi = 0.9;
    else if (wat === 'aai') this.koe(naarSchuur(x, z)[0]).aai = 3;
    else if (wat === 'radio') this.radio = !this.radio;
    else if (wat === 'poes') this.poes = 6;
    return wat;
  }
  /**
   * Een beeld verder. s = { x, z, vx, vz }: plek en snelheid van wie er loopt. Geeft 'in' of 'uit' als die door de deur
   * loopt, en 'gevoerd' als het hooi er ligt.
   */
  tik(dt, s) {
    const [l, r] = naarSchuur(s.x, s.z),
      vaart = s.vx * DEUR.u[0] + s.vz * DEUR.u[1];
    if (!this.binnen) return l > -0.95 && l < 0.6 && Math.abs(r) < 1.7 && vaart > 0.2 ? 'in' : null;
    let uit = l < 0.6 && vaart < -0.2 ? 'uit' : null;
    if (this.gooi && (this.gooi = Math.max(0, this.gooi - dt)) === 0) {
      this.voer = 1;
      uit ||= 'gevoerd';
    }
    this.poes = Math.max(0, this.poes - dt);
    let eters = 0;
    for (const k of this.koeien) {
      k.aai = Math.max(0, k.aai - dt);
      // een geaaide koe tilt even haar kop op
      const wil = this.voer > 0.02 && !k.aai;
      k.traag = wil ? (k.traag || 0) + dt : 0;
      const doel = wil && k.traag > k.wacht ? 1 : 0;
      k.eet += Math.max(-dt / 1.1, Math.min(dt / 1.4, doel - k.eet));
      if (k.eet > 0.9) eters++;
    }
    this.voer = Math.max(0, this.voer - (dt * eters) / this.koeien.length / 50);
    return uit;
  }
  /** plek en kijkrichting vlak achter of voor de deur */
  bijDeur(binnen) {
    const [x, z] = naarDorp(binnen ? 1.5 : -2.2, 0);
    return { x, z, kijk: binnen ? KIJK : KIJK + Math.PI };
  }
  dichtbij(x, z) {
    const [l, r] = naarSchuur(x, z);
    return !this.binnen && l < 0.6 && Math.hypot(l, r) < 11;
  }
}
