// De A27 met zijn afslagen als wegdek op hoogte: hoe hoog ligt de weg hier, waar staat een vangrail en waar houdt hij op.
// Wie iets vraagt, geeft zijn eigen hoogte mee: onder een viaduct geldt een andere weg dan erop.
import { Lijn } from './weg.js';

const VAK = 32, // zo groot is een vakje waarin je weg wordt opgezocht
  STAP = 1.1, // meer dan dit kan een weg niet hoger of lager liggen dan waar je nu staat
  LAAG = 0.6, // hierboven kun je er niet meer zomaar af
  BERM = 1.5,
  TALUD = 1.6,
  KEER = 130; // zover voor het einde van de snelweg keer je om
export const BAAN = 0,
  RIT = 1,
  WEG = 2,
  RING = 3,
  OVER = 4,
  NATUUR = 5,
  ONDER = 6,
  KRUIS = 7;

export class Rijdek {
  /** stroken = a27.json; land = tot waar je zonder deze weg kunt komen; dorp(x, z) = ligt dit in het gebouwde dorp */
  constructor(stroken, land, dorp) {
    this.land = land;
    this.dorp = dorp;
    this.S = stroken.map((q, nr) => {
      const P = [];
      for (let i = 0; i < q.P.length; i += 4) P.push([q.P[i], -q.P[i + 1], q.P[i + 2], q.P[i + 3]]);
      const L = [0];
      for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
      return { ...q, nr, P, L, lang: L[L.length - 1], z: Math.max(...P.map((p) => p[2])) };
    });
    this.banen = this.S.filter((q) => q.s === BAAN);
    this.vakken = new Map();
    for (const q of this.S) {
      const ruim = Math.max(...q.P.map((p) => p[3])) + BERM + q.z * TALUD + 2;
      for (let i = 0; i + 1 < q.P.length; i++) {
        const [a, b] = [q.P[i], q.P[i + 1]],
          om = (v) => Math.floor(v / VAK);
        for (let X = om(Math.min(a[0], b[0]) - ruim); X <= om(Math.max(a[0], b[0]) + ruim); X++)
          for (let Z = om(Math.min(a[1], b[1]) - ruim); Z <= om(Math.max(a[1], b[1]) + ruim); Z++) {
            const k = X * 4096 + Z;
            if (!this.vakken.has(k)) this.vakken.set(k, []);
            this.vakken.get(k).push(q, i);
          }
      }
    }
    for (const q of this.S) this.rails(q);
  }
  /** per strook in de buurt het dichtstbijzijnde punt: {q, i, s, y, b, d, o}; d = meters uit het midden, o = rechts ervan */
  bij(x, z) {
    // auto's vragen tientallen keren per stap naar bijna hetzelfde punt
    const L = this.vakken.get(Math.floor(x / VAK) * 4096 + Math.floor(z / VAK));
    if (!L) return NIETS;
    const uit = [];
    let nu = null;
    for (let k = 0; k < L.length; k += 2) {
      const q = L[k],
        i = L[k + 1],
        a = q.P[i],
        b = q.P[i + 1],
        ux = b[0] - a[0],
        uz = b[1] - a[1],
        l = q.L[i + 1] - q.L[i],
        r = ((x - a[0]) * ux + (z - a[1]) * uz) / (l * l),
        t = Math.max(0, Math.min(1, r)),
        ex = x - a[0] - ux * t,
        ez = z - a[1] - uz * t,
        d = Math.hypot(ex, ez);
      if (nu?.q !== q) uit.push((nu = { q, d: 1e9 }));
      if (d >= nu.d) continue;
      nu.d = d;
      nu.i = i;
      nu.s = q.L[i] + l * t;
      nu.y = a[2] + (b[2] - a[2]) * t;
      nu.b = a[3] + (b[3] - a[3]) * t;
      nu.o = (ez * ux - ex * uz) / l;
      // voorbij het begin of het eind van de strook
      nu.uit = (i === 0 && r < 0) || (i === q.P.length - 2 && r > 1) ? Math.abs(r < 0 ? r : r - 1) * l : 0;
    }
    return uit;
  }
  /** de strook waar je op staat als je op hoogte h bent, of niets */
  op(x, z, h = 0) {
    let beste = null;
    for (const p of this.bij(x, z))
      if (p.d <= p.b && p.uit < 0.3 && Math.abs(p.y - h) <= STAP && (!beste || p.y > beste.y)) beste = p;
    return beste;
  }
  naam(x, z, h) {
    const p = this.op(x, z, h);
    return p ? (p.q.s === RIT ? 'A27' : p.q.s <= WEG ? p.q.n : '') : '';
  }
  /** hoogte van de weg hier, of niets als je naast de weg staat */
  hoogte(x, z, h) {
    return this.op(x, z, h)?.y;
  }
  /** hoe hoog ligt hier de dijk of de weg, waar je niet onderdoor kunt */
  dijk(x, z) {
    let h = 0;
    for (const p of this.bij(x, z))
      if (!p.uit && !this.brug(p)) h = Math.max(h, p.y - Math.max(0, p.d - p.b - BERM) / TALUD);
    return h;
  }
  brug(p) {
    return p.q.b.some(([a, b]) => p.s > a - 1 && p.s < b + 1);
  }
  /** true = hier sta je tegen een vangrail of een dijk, false = hier ligt de weg waar je op rijdt, niets = vraag het de kaart */
  vast(x, z, h = 0) {
    const L = this.bij(x, z);
    let dijk = false,
      rail = false;
    for (const p of L) {
      const dy = p.y - h;
      if (p.uit < 0.3 && p.d <= p.b && Math.abs(dy) <= STAP) return false;
      if (p.d > p.b && p.d < p.b + 0.9 && Math.abs(dy) <= STAP && p.q.rail[p.o > 0 ? 1 : 0][p.i]) rail = true;
      // tegen een talud omhoog rijden gaat niet, onder een brug door wel
      if (dy > STAP && !this.brug(p) && p.y - 1 - (p.d - p.b - BERM) / TALUD > 0.5) dijk = true;
    }
    if (rail) return true;
    if (h > LAAG) return true;
    return dijk && !this.dorp(x, z) ? true : undefined;
  }
  /** aan welke kant van elk stuk staat een vangrail: overal waar je er anders af zou vallen of een andere baan op zou rijden */
  rails(q) {
    q.rail = [[], []];
    for (let i = 0; i + 1 < q.P.length; i++) {
      const [ax, az, ay, ab] = q.P[i],
        [bx, bz, by, bb] = q.P[i + 1],
        l = q.L[i + 1] - q.L[i],
        dx = (bx - ax) / l,
        dz = (bz - az) / l,
        x = (ax + bx) / 2,
        z = (az + bz) / 2,
        y = (ay + by) / 2,
        [x0, y0, x1, y1] = this.land,
        weg = !(x > x0 && x < x1 && -z > y0 && -z < y1);
      for (const k of [0, 1]) {
        const o = ((ab + bb) / 2) * (k ? 1 : -1),
          // sluit hier een andere weg aan
          open = [0.6, 1.6].some((e) => {
            const X = x - dz * (o + Math.sign(o) * e),
              Z = z + dx * (o + Math.sign(o) * e);
            return this.bij(X, Z).some((p) => p.q !== q && p.d <= p.b && p.uit < 0.3 && Math.abs(p.y - y) < STAP);
          });
        q.rail[k].push(!open && q.s !== ONDER && !this.dorp(x, z) && (y > LAAG || weg || (q.s === BAAN && !k)));
      }
    }
  }
  /** plek op de weg in de buurt, in de rijrichting, voor een voertuig: [x, z, kijk, hoogte] */
  wegplek(x, z, h, kijk = 0) {
    let beste = null;
    for (const p of this.bij(x, z)) {
      if (
        (p.q.s > RING && p.q.s !== KRUIS) ||
        p.d > p.b + 2 ||
        (h === undefined ? this.brug(p) : Math.abs(p.y - h) > STAP)
      )
        continue;
      if (!beste || p.q.s < beste.q.s) beste = p;
    }
    if (!beste) return null;
    const { q, s, b } = beste;
    if (q.s !== WEG) return this.plek(q, s, q.s === BAAN ? b - 4.5 : 0);
    // een gewone weg gaat twee kanten op: rechts houden, de kant op die je al uit keek
    const p = this.plek(q, s, 0),
      mee = Math.cos(p[2] - kijk) >= 0;
    const [X, Z] = this.plek(q, s, (mee ? 1 : -1) * Math.min(3, b * 0.45));
    return [X, Z, mee ? p[2] : p[2] + Math.PI, p[3]];
  }
  /** s meter langs een strook, o meter rechts van het midden */
  plek(q, s, o) {
    let i = 0;
    while (i < q.P.length - 2 && q.L[i + 1] < s) i++;
    const a = q.P[i],
      b = q.P[i + 1],
      l = q.L[i + 1] - q.L[i],
      t = (s - q.L[i]) / l,
      dx = (b[0] - a[0]) / l,
      dz = (b[1] - a[1]) / l;
    return [
      a[0] + (b[0] - a[0]) * t - dz * o,
      a[1] + (b[1] - a[1]) * t + dx * o,
      Math.atan2(-dx, -dz),
      a[2] + (b[2] - a[2]) * t,
    ];
  }
  /** wie het eind van de A27 haalt, begint aan de andere kant aan de terugweg: de plek daar, of niets */
  keer(x, z, h) {
    const p = this.op(x, z, h);
    if (!p || p.q.s !== BAAN || (p.s > 40 && p.s < p.q.lang - KEER)) return null;
    const eind = p.s > 40,
      q = this.banen.find((b) => b !== p.q);
    return this.plek(q, eind ? KEER + 40 : q.lang - KEER - 40, q.P[0][3] - 4.5);
  }
  /** de rijbanen als lijn voor het verkeer */
  lijnen() {
    return this.banen.map((q) => new Lijn(q.P, 10, 0));
  }
  /** voor de minikaart */
  kaart(c, x, z, s, half) {
    const ver = half / s + 40;
    c.lineCap = 'butt';
    c.lineJoin = 'round';
    for (const rand of [1, 0])
      for (const q of this.S) {
        if (q.s >= OVER && q.s !== KRUIS) continue;
        c.beginPath();
        let pen = false;
        for (const [px, pz] of q.P) {
          const in_ = Math.abs(px - x) < ver && Math.abs(pz - z) < ver;
          if (in_) c[pen ? 'lineTo' : 'moveTo'](half + (px - x) * s, half + (pz - z) * s);
          pen = in_;
        }
        c.lineWidth = (q.P[q.P.length >> 1][3] * 2 + (rand ? 3 : 0)) * s;
        c.strokeStyle = rand ? '#8a8f86' : q.s === BAAN ? '#f2b36b' : '#ffffff';
        c.stroke();
      }
  }
}
const NIETS = [];
