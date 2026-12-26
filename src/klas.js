// Een klaslokaal in de Kingschool: waar je loopt, waar je tegenaan stoot en wat je er kunt doen. Weet niets van beeld, geluid
// of knoppen. De plek is een raam in de echte gevel aan het plein; de deur en de hele inrichting zijn verzonnen.

/** midden van de deur in de westgevel, en de richting recht naar binnen (X en Z van three.js) */
export const DEUR = { x: -833.89, z: 218.64, u: [0.99987, 0.0159] };
/** kijkrichting recht naar binnen */
export const KIJK = Math.atan2(-DEUR.u[0], -DEUR.u[1]);

/** van dorp naar lokaal: hoe ver naar binnen, en hoe ver naar rechts */
export function naarKlas(x, z) {
  const [a, b] = DEUR.u,
    dx = x - DEUR.x,
    dz = z - DEUR.z;
  return [dx * a + dz * b, -dx * b + dz * a];
}
export function naarDorp(l, r) {
  const [a, b] = DEUR.u;
  return [DEUR.x + l * a - r * b, DEUR.z + l * b + r * a];
}

/** het lokaal: diep naar binnen, van links tot rechts, en de halve breedte van de deur */
export const MAAT = { diep: 8.6, links: -2.4, rechts: 8.6, hoog: 3, deur: 0.9, deurhoog: 2.3 };
/** het digibord op de linkerwand: van, tot, onder, boven */
export const BORD = [2.7, 5.5, 0.92, 2.42];
/** tafels voor twee, met de stoelen erachter: linkerkant en voorkant */
export const TAFELS = [1.9, 3.5, 5.1].flatMap((r) => [1.25, 3.55, 5.85].map((l) => [l, r]));
export const TAFEL = { breed: 1.3, diep: 0.52, met: 0.88, hoog: 0.68 };
/** wat er verder staat: [van, tot] naar binnen, [van, tot] naar rechts */
export const SPUL = {
  bureau: [6.35, 7.75, -1.35, -0.65],
  kasten: [8.12, 8.6, 0.3, 8.6],
  bak: [2.7, 4.1, 8.05, 8.6],
  kastje: [5.2, 6.5, 8.05, 8.6],
};
export const BEL = [6.6, -0.85];
export const BOL = [5.85, 8.3];
export const VIS = [3.4, 8.32];

const BREED = 0.27;
/** staat hier iets vast, in maten van het lokaal */
export function vastIn(l, r) {
  const { diep, links, rechts, deur } = MAAT,
    b = BREED,
    in_ = ([a, c, d, e]) => l > a - b && l < c + b && r > d - b && r < e + b;
  if (l < b && Math.abs(r) > deur - b) return true;
  if (l > diep - b || r < links + b || r > rechts - b) return true;
  return Object.values(SPUL).some(in_) || TAFELS.some(([a, d]) => in_([a, a + TAFEL.breed, d, d + TAFEL.met]));
}

export const AANTAL = 8;
/** een som die past bij hoe ver je bent, met drie antwoorden waar je uit kiest */
export function som(n, kans = Math.random) {
  const heel = (a, b) => a + Math.floor(kans() * (b - a + 1));
  let tekst, goed;
  if (n < 2) {
    const a = heel(6, 30),
      b = heel(5, 25);
    [tekst, goed] = [`${a} + ${b}`, a + b];
  } else if (n < 4) {
    const a = heel(24, 60),
      b = heel(6, 23);
    [tekst, goed] = [`${a} − ${b}`, a - b];
  } else if (n < 7) {
    const a = heel(3, 9),
      b = heel(4, 9);
    [tekst, goed] = [`${a} × ${b}`, a * b];
  } else {
    const a = heel(6, 9),
      b = heel(6, 9);
    [tekst, goed] = [`${a * b} : ${a}`, b];
  }
  // foute antwoorden liggen dichtbij, maar zijn nooit gelijk of negatief
  const keus = [goed];
  while (keus.length < 3) {
    const q = goed + (kans() < 0.3 && goed > 12 ? 10 : heel(1, 3)) * (kans() < 0.5 ? -1 : 1);
    if (q > 0 && !keus.includes(q)) keus.push(q);
  }
  for (let i = 2; i > 0; i--) {
    const j = heel(0, i);
    [keus[i], keus[j]] = [keus[j], keus[i]];
  }
  return { tekst, goed, keus };
}
/** rapportcijfer: alles fout is een 1, alles goed een 10 */
export const cijfer = (goed) => Math.round(1 + (9 * goed) / AANTAL);

export class Klas {
  constructor(kans = Math.random) {
    this.kans = kans;
    this.binnen = false;
    // de les op het bord: dicht, vraag, antwoord (even kijken of het goed was) of klaar
    this.les = { staat: 'dicht', n: 0, goed: 0, som: null, gekozen: -1, wacht: 0 };
    this.best = 0;
    this.bel = 0; // hoe lang de bel nog zwaait
    this.voer = 0; // hoe lang er nog voer in het water zweeft
    this.draai = 0; // hoe hard de wereldbol draait
    this.hoek = 0.6;
    this.vast = (x, z) => vastIn(...naarKlas(x, z));
  }
  /** wat de knop doet op deze plek: [wat, welk antwoord] of niets */
  kan(x, z) {
    if (!this.binnen) return null;
    const [l, r] = naarKlas(x, z),
      bij = ([a, b], d) => Math.hypot(l - a, r - b) < d;
    if (bij(BEL, 1.25)) return this.bel > 0 ? null : ['bel'];
    if (bij(BOL, 1.3)) return ['bol'];
    if (bij(VIS, 1.35)) return this.voer > 0 ? null : ['vis'];
    if (r > 0.9 || l < BORD[0] - 0.35 || l > BORD[1] + 0.2) return null;
    if (this.les.staat === 'dicht' || this.les.staat === 'klaar') return ['begin'];
    if (this.les.staat !== 'vraag') return null;
    // je kiest het antwoord waar je voor staat
    const i = Math.floor(((l - BORD[0]) / (BORD[1] - BORD[0])) * 3);
    return ['kies', Math.max(0, Math.min(2, i))];
  }
  doe(x, z) {
    const w = this.kan(x, z);
    if (!w) return null;
    const [wat, i] = w,
      { les } = this;
    if (wat === 'bel') this.bel = 2.2;
    else if (wat === 'bol') this.draai = Math.min(9, this.draai + 4.5);
    else if (wat === 'vis') this.voer = 14;
    else if (wat === 'begin')
      this.les = { staat: 'vraag', n: 0, goed: 0, som: som(0, this.kans), gekozen: -1, wacht: 0 };
    else {
      les.gekozen = i;
      les.juist = les.som.keus[i] === les.som.goed;
      if (les.juist) les.goed++;
      les.staat = 'antwoord';
      les.wacht = les.juist ? 0.9 : 2;
    }
    return wat;
  }
  /**
   * Een beeld verder. s = { x, z, vx, vz }: plek en snelheid van wie er loopt. Geeft 'in' of 'uit' als die door de deur
   * loopt, 'volgende' bij een nieuwe som en 'klaar' na de laatste.
   */
  tik(dt, s) {
    const [l, r] = naarKlas(s.x, s.z),
      vaart = s.vx * DEUR.u[0] + s.vz * DEUR.u[1];
    if (!this.binnen) return l > -1 && l < 0.6 && Math.abs(r) < 1 && vaart > 0.2 ? 'in' : null;
    if (l < 0.55 && vaart < -0.2) return 'uit';
    this.bel = Math.max(0, this.bel - dt);
    this.voer = Math.max(0, this.voer - dt);
    this.draai *= Math.exp(-dt * 0.55);
    if (this.draai < 0.02) this.draai = 0;
    this.hoek = (this.hoek + this.draai * dt) % (2 * Math.PI);
    const { les } = this;
    if (les.staat !== 'antwoord' || (les.wacht -= dt) > 0) return null;
    les.gekozen = -1;
    if (++les.n < AANTAL) {
      les.staat = 'vraag';
      les.som = som(les.n, this.kans);
      return 'volgende';
    }
    les.staat = 'klaar';
    les.cijfer = cijfer(les.goed);
    this.best = Math.max(this.best, les.cijfer);
    return 'klaar';
  }
  /** plek en kijkrichting vlak achter of voor de deur */
  bijDeur(binnen) {
    const [x, z] = naarDorp(binnen ? 0.95 : -2.1, 0);
    return { x, z, kijk: binnen ? KIJK - 0.5 : KIJK + Math.PI };
  }
  dichtbij(x, z) {
    const [l, r] = naarKlas(x, z);
    return !this.binnen && l < 0.6 && Math.hypot(l, r) < 9;
  }
}
