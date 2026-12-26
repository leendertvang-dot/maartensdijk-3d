// De brandweerkazerne van binnen: het alarm, je pak, de slang en een oefenhuis dat je blust. Rekent elke druppel water uit. Weet
// niets van beeld, geluid of knoppen. De deur is de echte; hoe het er binnen uitziet is verzonnen.

const n = Math.hypot(0.926, 0.377);
/** midden van de grote deur, en de richting recht naar binnen (X en Z van three.js) */
export const DEUR = { x: -1372.04, z: 68.93, u: [0.926 / n, 0.377 / n] };
/** kijkrichting recht naar binnen */
export const KIJK = Math.atan2(-DEUR.u[0], -DEUR.u[1]);

/** van dorp naar hal: hoe ver naar binnen, en hoe ver naar rechts */
export function naarHal(x, z) {
  const [a, b] = DEUR.u,
    dx = x - DEUR.x,
    dz = z - DEUR.z;
  return [dx * a + dz * b, -dx * b + dz * a];
}
export function naarDorp(l, r) {
  const [a, b] = DEUR.u;
  return [DEUR.x + l * a - r * b, DEUR.z + l * b + r * a];
}

/** goot en nok: het dak loopt schuin */
export const MAAT = { diep: 12, half: 5.5, goot: 4.6, nok: 8.2, deur: 1.75, deurhoog: 3.5 };
/** wat er staat: [van, tot] naar binnen, [van, tot] naar rechts */
export const SPUL = {
  wagen: [2.5, 9.3, 1.75, 4.25],
  huis: [10.3, 12, -4.7, 0.6],
  kapstok: [2.7, 6.1, -5.5, -4.95],
  bank: [10.9, 11.8, 2, 5],
  rek: [0.05, 0.6, 3.1, 5.2],
};
/** het oefenhuis: de voorkant staat op l, de ramen zijn [naar rechts, hoogte] van hun midden */
export const HUIS = { l: 10.3, r0: -4.7, r1: 0.6, hoog: 4.1, breed: 0.52, raam: 0.62 };
export const RAMEN = [-3.85, -2.05, -0.25].flatMap((r) => [
  [r, 1.25],
  [r, 3.0],
]);
/** waar je wat doet, en van hoe ver */
export const PLEK = {
  alarm: [0.1, -2.75, 1.6],
  pak: [4.4, -5.2, 2.1],
  slang: [6.7, 1.75, 1.7],
  zwaai: [3.3, 1.75, 1.4],
};
/** hier komt de slang uit de wagen */
export const POMP = [6.7, 0.95, 1.7];

const BREED = 0.27;
export function vastIn(l, r) {
  const { diep, half, deur } = MAAT,
    b = BREED;
  if (l < b && Math.abs(r) > deur - b) return true;
  if (l > diep - b || Math.abs(r) > half - b) return true;
  return Object.values(SPUL).some(([a, c, d, e]) => l > a - b && l < c + b && r > d - b && r < e + b);
}

export const STRAAL = 15; // zo hard komt het water eruit
const G = 9.81,
  PER_TEL = 110, // druppels per seconde
  BLUS = 0.0075, // zoveel zwakker wordt een vuur van een druppel midden erin
  RAAK = 0.72, // en tot hoe ver ernaast het nog helpt
  GROEI = 0.13;

export class Brandweer {
  constructor() {
    this.binnen = false;
    this.vast = (x, z) => vastIn(...naarHal(x, z));
    this.best = 0; // snelste tijd, 0 = nog geen
    this.zwaai = false;
    this.zaad = 7;
    this.stop();
  }
  /** vast rijtje willekeurige getallen, zodat de test elke keer hetzelfde ziet */
  kans() {
    this.zaad = (this.zaad * 16807) % 2147483647;
    return this.zaad / 2147483647;
  }
  stop() {
    this.binnen = false;
    this.rust();
    this.nat = 0;
  }
  rust() {
    this.fase = 'rust'; // rust, pak, slang, blus
    this.tijd = 0;
    this.water = false;
    this.druppels = [];
    this.rest = 0;
    this.vuur = RAMEN.map(() => ({ k: 0, droog: 9 }));
  }
  get branden() {
    return this.vuur.filter((v) => v.k > 0).length;
  }
  /** wat de knop hier doet: alarm, pak, slang, open, dicht, zwaai of niets */
  kan(x, z) {
    if (!this.binnen) return null;
    if (this.fase === 'blus') return this.water ? 'dicht' : 'open';
    const [l, r] = naarHal(x, z),
      bij = (w) => Math.hypot(l - PLEK[w][0], r - PLEK[w][1]) < PLEK[w][2],
      nu = this.fase === 'rust' ? 'alarm' : this.fase;
    return bij(nu) ? nu : bij('zwaai') ? 'zwaai' : null;
  }
  doe(x, z) {
    const wat = this.kan(x, z);
    if (wat === 'alarm') {
      this.fase = 'pak';
      this.zwaai = true;
      this.tijd = 0;
      this.vuur = RAMEN.map((_, i) => ({ k: 0.55 + 0.12 * (i % 3), droog: 9 }));
    } else if (wat === 'pak') this.fase = 'slang';
    else if (wat === 'slang') this.fase = 'blus';
    else if (wat === 'open') this.water = true;
    else if (wat === 'dicht') this.water = false;
    else if (wat === 'zwaai') this.zwaai = !this.zwaai;
    return wat;
  }
  /** de punt van de straalpijp en de richting, in maten van de hal. oog = hoogte van je ogen, h = hoe ver je omhoog kijkt */
  straalpijp(s) {
    const [l, r] = naarHal(s.x, s.z),
      [a, b] = DEUR.u,
      c = Math.cos(s.hoogte),
      dx = -Math.sin(s.kijk) * c,
      dz = -Math.cos(s.kijk) * c,
      v = [dx * a + dz * b, Math.sin(s.hoogte), -dx * b + dz * a],
      // naar rechts en naar beneden van waar je kijkt
      h = Math.hypot(v[0], v[2]) || 1,
      re = [-v[2] / h, 0, v[0] / h],
      op = [(-v[1] * v[0]) / h, h, (-v[1] * v[2]) / h],
      p = [l, s.oog, r].map((q, i) => q + v[i] * 0.95 + re[i] * 0.15 - op[i] * 0.2);
    // de straal kruist je blik op een meter of vijf
    return { p, v: v.map((q, i) => q - re[i] * 0.03 + op[i] * 0.04) };
  }
  /**
   * Een beeld verder. s = { x, z, vx, vz, kijk, hoogte, oog }. Geeft een lijst met wat er gebeurde: 'in', 'uit', ['uitgeblust', hoeveel
   * er nog branden], ['raak', l, y, r] voor water op vuur en ['klaar', tijd, record].
   */
  tik(dt, s) {
    const [l, r] = naarHal(s.x, s.z),
      vaart = s.vx * DEUR.u[0] + s.vz * DEUR.u[1],
      uit = [];
    if (!this.binnen) return l > -1.1 && l < 0.6 && Math.abs(r) < 1.9 && vaart > 0.2 ? ['in'] : uit;
    if (l < 0.55 && vaart < -0.2) return ['uit'];
    if (this.fase !== 'rust') this.tijd += dt;
    for (const v of this.vuur) {
      v.droog += dt;
      if (v.k > 0 && v.droog > 0.9) v.k = Math.min(1, v.k + GROEI * dt);
    }
    if (this.water) {
      const { p, v } = this.straalpijp(s);
      this.rest += dt * PER_TEL;
      for (; this.rest >= 1; this.rest--) {
        const w = () => (this.kans() - 0.5) * 0.045,
          t = this.kans() * dt;
        this.druppels.push({
          p: p.map((q, i) => q + v[i] * STRAAL * t),
          v: v.map((q) => (q + w()) * STRAAL),
        });
      }
      this.nat = Math.min(1, this.nat + dt * 0.05);
    }
    this.spat = [];
    this.druppels = this.druppels.filter((d) => {
      const { p, v } = d,
        was = p[0];
      v[1] -= G * dt;
      for (let i = 0; i < 3; i++) p[i] += v[i] * dt;
      const { diep, half } = MAAT,
        H = HUIS;
      if (was <= H.l && p[0] > H.l) {
        const t = (H.l - was) / (p[0] - was),
          y = p[1] - v[1] * dt * (1 - t),
          q = p[2] - v[2] * dt * (1 - t);
        if (q > H.r0 && q < H.r1 && y < H.hoog) {
          this.spat.push([H.l, y, q]);
          RAMEN.forEach(([a, b], i) => {
            const f = this.vuur[i],
              ver = Math.hypot(q - a, y - b);
            if (f.k <= 0 || ver > RAAK) return;
            f.k -= BLUS * (1.35 - ver / RAAK);
            f.droog = 0;
            if (this.kans() < 0.2) uit.push(['raak', H.l, y, q]);
            if (f.k > 0) return;
            f.k = 0;
            uit.push(['uitgeblust', this.branden]);
          });
          return false;
        }
      }
      if (p[1] < 0.01 || p[0] > diep || p[0] < 0 || Math.abs(p[2]) > half) {
        this.spat.push([
          Math.min(diep, Math.max(0, p[0])),
          Math.max(0.01, p[1]),
          Math.min(half, Math.max(-half, p[2])),
        ]);
        return false;
      }
      const [a, b, c, d2] = SPUL.wagen;
      return !(p[0] > a && p[0] < b && p[2] > c && p[2] < d2 && p[1] < 3);
    });
    if (!this.water) this.nat = Math.max(0, this.nat - dt * 0.012);
    if (this.fase === 'blus' && !this.branden) {
      const tijd = Math.round(this.tijd * 10) / 10,
        record = !this.best || tijd < this.best;
      if (record) this.best = tijd;
      const { druppels } = this;
      this.rust();
      this.druppels = druppels;
      this.zwaai = false;
      uit.push(['klaar', tijd, record]);
    }
    return uit;
  }
  /** plek en kijkrichting vlak achter of voor de deur */
  bijDeur(binnen) {
    const [x, z] = naarDorp(binnen ? 1.3 : -2.2, binnen ? -0.6 : 0);
    return { x, z, kijk: binnen ? KIJK + 0.12 : KIJK + Math.PI };
  }
  dichtbij(x, z) {
    const [l, r] = naarHal(x, z);
    return !this.binnen && l < 0.6 && Math.hypot(l, r) < 11;
  }
}
