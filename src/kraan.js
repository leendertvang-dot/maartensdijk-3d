// De kraan op de balenwagen, alleen het rekenwerk: hoe staan giek en arm als de punt ergens moet zijn, en hoe komt hij daar.
// Alle hoeken en maten gelden ten opzichte van de zuil. Tekenen doet balenwagen.js.

const klem = (v, a, b) => Math.max(a, Math.min(b, v)),
  vloei = (t) => t * t * (3 - 2 * t),
  hoekje = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// zo snel gaat elke beweging hooguit, per tel; de laatste is het openen van de klauw (1 = helemaal open)
const VAART = { om: 1.9, uit: 3.2, op: 2.6, draai: 2.8, open: 3.4 },
  TREK = { om: 3.6, uit: 7, op: 7, draai: 8, open: 26 }; // en zo snel komt hij op gang

/** in rust staat hij opgevouwen dwars achter de trekker, binnen de breedte van de wagen */
export const RUST = { om: Math.PI / 2, uit: 0.62, op: 2.95, draai: 0, open: 0 };

/** giek en arm in hoeken (0 = waterpas naar voren, plus = omhoog), schuif in meters. k = maten uit balen.json */
export function knik(k, uit, op) {
  const dx = uit - k.schouder[0],
    dy = op - k.schouder[1],
    L = k.giek + k.arm,
    // de arm schuift pas uit als het nodig is, en dan geleidelijk
    ver = Math.min(Math.hypot(dx, dy), L + k.schuif - 0.02),
    schuif = k.schuif * vloei(klem((ver - 2.9) / (L + k.schuif - 0.25 - 2.9), 0, 1)),
    b = k.arm + schuif,
    d = klem(ver, Math.abs(k.giek - b) + 0.05, k.giek + b - 0.01),
    giek = Math.atan2(dy, dx) + Math.acos(klem((k.giek ** 2 + d * d - b * b) / (2 * k.giek * d), -1, 1)),
    arm = Math.acos(klem((k.giek ** 2 + b * b - d * d) / (2 * k.giek * b), -1, 1)) - Math.PI;
  return { giek, arm, schuif };
}

export class Kraan {
  constructor(maten) {
    this.k = maten;
    this.p = { ...RUST };
    this.v = { om: 0, uit: 0, op: 0, draai: 0, open: 0 };
    this.lijst = []; // wat er nog moet gebeuren: { naar, los, klaar }
    this.zwaai = [0, 0]; // hoe scheef de kop hangt, in de richting van de arm en dwars
    this.zv = [0, 0];
  }
  /** verste plek die hij haalt, vanaf de zuil */
  get bereik() {
    return this.k.schouder[0] + this.k.giek + this.k.arm + this.k.schuif - 0.35;
  }
  get bezig() {
    return this.lijst.length > 0;
  }
  /** staat hij opgevouwen? */
  get rust() {
    return !this.bezig && Math.abs(hoekje(this.p.om - RUST.om)) < 0.02 && Math.abs(this.p.uit - RUST.uit) < 0.03;
  }
  /** naar = wat er moet veranderen; los = zo ver ernaast mag de volgende stap al beginnen; klaar() = daarna */
  stap(naar, los = 0, klaar = null) {
    this.lijst.push({ naar, los, klaar });
  }
  /** alles laten vallen en opvouwen */
  vouw() {
    this.lijst.length = 0;
    // eerst omhoog, dan opzij: zo blijft hij van de balen af
    this.stap({ op: Math.max(this.p.op, 3.1), open: 0 }, 0.4);
    this.stap({ ...RUST });
  }
  /** elk onderdeel op weg naar zijn doel, met een begrensde snelheid en versnelling */
  tik(dt) {
    const { p, v } = this,
      s = this.lijst[0],
      voor = [v.om * p.uit, v.uit];
    let ver = 0;
    for (const n in p) {
      const doel = s && n in s.naar ? s.naar[n] : p[n],
        rond = n === 'om' || n === 'draai',
        d = rond ? hoekje(doel - p[n]) : doel - p[n],
        // zo hard dat hij precies op tijd kan afremmen
        wil = Math.sign(d) * Math.min(VAART[n], Math.sqrt(2 * TREK[n] * 0.8 * Math.abs(d)));
      v[n] += klem(wil - v[n], -TREK[n] * dt, TREK[n] * dt);
      const stap = v[n] * dt;
      if (Math.abs(stap) >= Math.abs(d) && Math.abs(v[n]) <= TREK[n] * dt * 2.5) {
        p[n] += d;
        v[n] = 0;
      } else p[n] += stap;
      ver = Math.max(ver, Math.abs(rond ? hoekje(doel - p[n]) * (n === 'om' ? p.uit : 0.4) : doel - p[n]));
    }
    // de kop hangt aan een pen en slingert na
    const na = [(v.uit - voor[1]) / Math.max(dt, 1e-3), (v.om * p.uit - voor[0]) / Math.max(dt, 1e-3)];
    for (let i = 0; i < 2; i++) {
      this.zv[i] += (-klem(na[i], -6, 6) * 0.35 - this.zwaai[i] * 11 - this.zv[i] * 3.2) * dt;
      this.zwaai[i] = klem(this.zwaai[i] + this.zv[i] * dt, -0.3, 0.3);
    }
    if (s && ver <= s.los + 0.004) {
      this.lijst.shift();
      s.klaar?.();
    }
  }
}
