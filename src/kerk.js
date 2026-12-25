// De Dorpskerk van binnen: waar je loopt, waar je tegenaan stoot, en hoe je naar binnen en naar buiten gaat.
// Weet niets van beeld, geluid of knoppen. De maten passen in het gebouw buiten; de inrichting is een aanname,
// op de eikenhouten preekstoel, het koorhek en de vorm (een beuk met dwarsarmen) na.

/** de deur in de toren, en de richting recht naar binnen (X en Z van three.js) */
export const DEUR = { x: -956.2, z: 3.1, u: [0.9781, -0.2079] };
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

/** maten in meters: begin en eind in de lengte, halve breedte */
export const MAAT = {
  hal: [0, 4.4, 1.9],
  schip: [4.4, 19, 4.6],
  arm: [13.2, 17.4, 7.4],
  koor: [19, 25, 3.2],
  doorgang: 1.25, // halve breedte van de opening tussen toren en schip
  hek: [18.95, 0.95], // koorhek: plek en halve opening
};
/** rijen banken: van, tot, en binnen- en buitenkant naast het gangpad */
export const BANKEN = { van: 6.3, tot: 12.4, stap: 1.02, r0: 0.85, r1: 3.95 };
export const ORGEL = { voor: 23.05, half: 2.35, bank: [22.05, 22.45, 0.62] };
export const PREEK = { l: 18.1, r: -3.35, straal: 0.72 };

const vloer = (l, r) => {
  const { hal, schip, arm, koor, doorgang } = MAAT,
    b = Math.abs(r);
  return (
    (l > hal[0] - 0.4 && l <= hal[1] && b < hal[2]) ||
    // de muur tussen toren en schip heeft een doorgang
    (l > hal[1] - 0.3 && l < schip[0] + 0.4 && b < doorgang) ||
    (l > schip[0] && l < schip[1] && b < schip[2]) ||
    (l > arm[0] && l < arm[1] && b < arm[2]) ||
    (l >= koor[0] && l < koor[1] && b < koor[2])
  );
};

/** staat hier iets vast, in maten van de kerk */
export function vastIn(l, r) {
  if (!vloer(l, r)) return true;
  const b = Math.abs(r),
    B = BANKEN;
  if (l > B.van - 0.1 && l < B.tot + 0.5 && b > B.r0 && b < B.r1) return true;
  if (Math.hypot(l - PREEK.l, r - PREEK.r) < PREEK.straal) return true;
  if (Math.abs(l - MAAT.hek[0]) < 0.12 && b > MAAT.hek[1]) return true;
  if (l > ORGEL.voor && b < ORGEL.half) return true;
  return l > ORGEL.bank[0] && l < ORGEL.bank[1] && b < ORGEL.bank[2];
}

export class Kerk {
  constructor() {
    this.binnen = false;
    this.vast = (x, z) => vastIn(...naarKerk(x, z));
  }
  /**
   * Een beeld verder. s = { x, z, vx, vz }: plek en snelheid van wie er loopt.
   * Geeft 'in' of 'uit' als die door de deur loopt.
   */
  tik(s) {
    const [l, r] = naarKerk(s.x, s.z),
      vaart = s.vx * DEUR.u[0] + s.vz * DEUR.u[1];
    if (this.binnen) return l < 0.6 && vaart < -0.2 ? 'uit' : null;
    return l > -0.85 && l < 0.6 && Math.abs(r) < 0.95 && vaart > 0.2 ? 'in' : null;
  }
  /** plek en kijkrichting vlak achter of voor de deur */
  bijDeur(binnen) {
    const [x, z] = naarDorp(binnen ? 1.5 : -2, 0);
    return { x, z, kijk: binnen ? KIJK : KIJK + Math.PI };
  }
  /** sta je voor de deur, buiten */
  dichtbij(x, z) {
    const [l, r] = naarKerk(x, z);
    return !this.binnen && l < 0.6 && Math.hypot(l, r) < 9;
  }
  /** sta je bij het orgel */
  bijOrgel(x, z) {
    const [l, r] = naarKerk(x, z);
    return this.binnen && l > 20.2 && Math.abs(r) < 2.6;
  }
  /** de camera als je op de orgelbank zit */
  opBank() {
    const [x, z] = naarDorp(19.5, 0);
    return { x, y: 1.7, z, kijk: KIJK, hoogte: -0.02 };
  }
}
