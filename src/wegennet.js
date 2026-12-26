// Het wegennet in het land rond het dorp: straatnamen, kruispunten en een route voor het verkeer. Zonder beeld.
import { leesWegen } from './weg.js';

const VAK = 64; // meter
export const WEG = 0,
  FIETSPAD = 1;

/** punten op een vloeiende bocht van het ene punt en de ene richting naar het andere */
function bocht([ax, az, adx, adz], [bx, bz, bdx, bdz], stap) {
  const recht = Math.hypot(bx - ax, bz - az),
    // terug waar je vandaan kwam: daar is een ruimere lus voor nodig
    k = adx * bdx + adz * bdz < -0.8 ? Math.max(6, recht) : recht * 0.42,
    n = Math.max(2, Math.ceil((recht + k * 0.6) / stap)),
    uit = [];
  for (let i = 1; i < n; i++) {
    const t = i / n,
      u = 1 - t,
      [p, q, r, s] = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
    uit.push([
      p * ax + q * (ax + adx * k) + r * (bx - bdx * k) + s * bx,
      p * az + q * (az + adz * k) + r * (bz - bdz * k) + s * bz,
    ]);
  }
  return uit;
}

export class Wegennet {
  /** w = buiten_wegen.json, zie bouw/buiten.py; rand = grenzen van het dorp */
  constructor(w, rand) {
    this.namen = [];
    this.rand = rand;
    this.wegen = [];
    this.knoop = new Map();
    this.vakken = new Map();
    this.erbij(w);
  }
  /** nog een stuk land erbij, zie bouw/noord.py; w.open = wegen die eerst doodliepen aan de rand: [nummer, richting] */
  erbij(w) {
    for (const [i, richting] of w.open || []) this.wegen[i].richting = richting;
    this.vergeet();
    const n = this.wegen.length,
      nieuw = leesWegen(w).map((q, i) => ({ ...q, i: n + i, richting: w.wegen[i][6], straat: !!w.wegen[i][7] }));
    this.namen.push(...w.namen);
    this.wegen.push(...nieuw);
    for (const q of nieuw) {
      q.L = [0];
      for (let i = 1; i < q.P.length; i++)
        q.L.push(q.L[i - 1] + Math.hypot(q.P[i][0] - q.P[i - 1][0], q.P[i][1] - q.P[i - 1][1]));
      q.lang = q.L[q.L.length - 1];
      for (const k of [q.a, q.e]) (this.knoop.has(k) || this.knoop.set(k, []), this.knoop.get(k).push(q));
      for (let i = 1; i < q.P.length; i++) {
        const [a, b] = [q.P[i - 1], q.P[i]],
          [x0, x1, z0, z1] = [0, 1].flatMap((j) => [Math.min(a[j], b[j]), Math.max(a[j], b[j])]);
        for (let x = Math.floor((x0 - 20) / VAK); x <= Math.floor((x1 + 20) / VAK); x++)
          for (let z = Math.floor((z0 - 20) / VAK); z <= Math.floor((z1 + 20) / VAK); z++) {
            const k = x * 10000 + z;
            (this.vakken.has(k) || this.vakken.set(k, []), this.vakken.get(k).push([q, a, b]));
          }
      }
    }
  }
  vergeet() {
    for (const q of this.wegen) q.samenA = q.samenF = undefined;
  }
  /** laat verkeer toe op een weg die dicht was */
  open(q) {
    if (q.richting !== 2) return;
    q.richting = 0;
    this.vergeet();
  }
  /** hoeveel meter weg er aan dit stuk vastzit: op een los straatje zou verkeer alleen heen en weer rijden */
  samen(q, fiets) {
    const naam = fiets ? 'samenF' : 'samenA';
    if (q[naam] === undefined) {
      const bij = new Set([q]);
      let som = 0;
      for (const w of bij) {
        som += w.lang;
        for (const k of [w.a, w.e]) for (const v of this.knoop.get(k)) if (this.mag(v, fiets)) bij.add(v);
      }
      for (const w of bij) w[naam] = som;
    }
    return q[naam];
  }
  /** straatnaam op deze plek, of niets */
  naam(x, z) {
    let beste = '',
      d = 1e9;
    for (const [q, a, b] of this.vakken.get(Math.floor(x / VAK) * 10000 + Math.floor(z / VAK)) || []) {
      if (!q.naam) continue;
      const ux = b[0] - a[0],
        uz = b[1] - a[1],
        t = Math.max(0, Math.min(1, ((x - a[0]) * ux + (z - a[1]) * uz) / (ux * ux + uz * uz || 1))),
        // de naam van de rijbaan gaat voor die van een pad ernaast
        e = Math.hypot(x - a[0] - ux * t, z - a[1] - uz * t) - q.h + (q.s ? 3 : 0);
      if (e < d && e < 9) [beste, d] = [this.namen[q.naam - 1], e];
    }
    return beste;
  }
  inDorp([x, z]) {
    const [x0, y0, x1, y1] = this.rand;
    return x > x0 && x < x1 && -z > y0 && -z < y1;
  }
  mag(q, fiets) {
    return q.richting !== 2 && (q.s === WEG || (fiets && q.s === FIETSPAD)) && q.lang > 1;
  }
  /** zoveel wegen komen er voor dit verkeer samen op een kruispunt */
  drukte(k, fiets) {
    return this.knoop.get(k).filter((q) => this.mag(q, fiets)).length;
  }
  /** hoe ver van het kruispunt de rijbaan ophoudt en de bocht begint */
  hap(q, k) {
    const hier = this.knoop.get(k).filter((w) => w.s === WEG);
    return Math.min(q.lang * 0.42, hier.length > 2 ? Math.max(...hier.map((w) => w.h)) + 4 : 4.5);
  }
  /** plek en richting op s meter langs de weg, o meter naar rechts; om = tegen de tekenrichting in */
  op(q, s, o, om) {
    const g = om ? q.lang - s : s;
    let i = 1;
    while (i < q.L.length - 1 && q.L[i] < g) i++;
    const [a, b] = [q.P[i - 1], q.P[i]],
      l = q.L[i] - q.L[i - 1] || 1,
      t = Math.max(0, Math.min(1, (g - q.L[i - 1]) / l)),
      r = om ? -1 : 1,
      dx = ((b[0] - a[0]) / l) * r,
      dz = ((b[1] - a[1]) / l) * r;
    return [a[0] + (b[0] - a[0]) * t - dz * o, a[1] + (b[1] - a[1]) * t + dx * o, dx, dz];
  }
  /** plekken op de weg op zo'n afstand van een punt, voor nieuw verkeer */
  plekken(x, z, van, tot, fiets, gok = Math.random) {
    const uit = [];
    for (const q of this.wegen) {
      if (!this.mag(q, fiets) || q.lang < 24 || this.samen(q, fiets) < 700) continue;
      for (let s = 12; s < q.lang - 6; s += 25) {
        const om = q.richting ? false : gok() < 0.5,
          p = this.op(q, s, 0, om),
          d = Math.hypot(p[0] - x, p[1] - z);
        if (d > van && d < tot && !this.inDorp(p)) uit.push({ q, s, om, x: p[0], z: p[1] });
      }
    }
    return uit;
  }
}

/** De weg die een auto of fietser aflegt: hij wordt vooraan langer en achteraan korter */
export class Route {
  constructor(net, { q, s, om }, fiets, gok = Math.random) {
    Object.assign(this, { net, fiets, gok, P: [], S: [], klem: [], kruis: [], q, om, eind: false });
    this.stuk(q, om, s);
  }
  opzij(q) {
    return this.fiets ? Math.max(0.35, q.h - 0.7) : q.richting ? 0 : Math.max(0.95, Math.min(1.6, q.h / 2));
  }
  tempo(q) {
    return this.fiets ? 5 : q.straat ? 7.5 : q.h < 2.2 ? 10 : 14.5;
  }
  punt(x, z, v) {
    const { P, S, klem } = this,
      n = P.length;
    if (n && Math.hypot(x - P[n - 1][0], z - P[n - 1][1]) < 0.05) return;
    S.push(n ? S[n - 1] + Math.hypot(x - P[n - 1][0], z - P[n - 1][1]) : 0);
    P.push([x, z]);
    klem.push(v);
  }
  get tot() {
    return this.S[this.S.length - 1];
  }
  stuk(q, om, van = 0) {
    const { net } = this,
      [k0, k1] = om ? [q.e, q.a] : [q.a, q.e],
      o = this.opzij(q),
      v = this.tempo(q),
      s0 = Math.max(van, net.hap(q, k0)),
      s1 = q.lang - net.hap(q, k1),
      n = Math.max(1, Math.ceil((s1 - s0) / 3));
    const p = net.op(q, s0, o, om);
    if (this.eindP) {
      const e = this.eindP,
        draai = Math.max(-1, Math.min(1, e[2] * p[2] + e[3] * p[3])),
        // recht door mag met gewone vaart, haaks de hoek om stapvoets
        rustig = draai < -0.8 ? 2.2 : Math.max(this.fiets ? 3 : 3.6, v * Math.max(0, draai) ** 1.5);
      for (const [x, z] of bocht(e, p, 1.2)) this.punt(x, z, rustig);
    }
    for (const kr of this.kruis) if (kr.uit === undefined) kr.uit = this.S.length ? this.tot + 1 : 0;
    for (let i = 0; i <= n; i++) {
      const w = net.op(q, s0 + ((s1 - s0) * i) / n, o, om);
      this.punt(w[0], w[1], v);
      this.eindP = w;
    }
    this.q = q;
    this.om = om;
    this.knoop = k1;
  }
  /** zorg dat er vanaf s nog zoveel meter ligt */
  verder(s, ver) {
    const { net } = this;
    for (let i = 0; i < 40 && !this.eind && this.tot < s + ver; i++) {
      const k = this.knoop,
        kan = net.knoop
          .get(k)
          .filter((q) => q !== this.q && net.mag(q, this.fiets) && !(q.richting === 1 && q.a !== k)),
        einde = this.q.P[this.om ? 0 : this.q.P.length - 1];
      if (net.inDorp(einde)) {
        this.eind = true;
        break;
      }
      let kies = this.q,
        om = !this.om;
      if (kan.length) {
        // meestal rechtdoor over de grote weg, soms een zijweg in
        const [, , dx, dz] = this.eindP,
          w = kan.map((q) => {
            const p = net.op(q, Math.min(4, q.lang / 2), 0, q.a !== k);
            return 0.12 + Math.max(0, dx * p[2] + dz * p[3]) * (q.naam === this.q.naam ? 2.4 : 1) + q.h * 0.06;
          });
        let g = this.gok() * w.reduce((a, b) => a + b, 0),
          j = 0;
        while (j < w.length - 1 && (g -= w[j]) > 0) j++;
        kies = kan[j];
        om = kies.a !== k;
      } else if (this.q.richting === 1) {
        this.eind = true;
        break;
      }
      if (net.drukte(k, false) > 2 || kies === this.q) this.kruis.push({ k, in: this.tot });
      this.stuk(kies, om);
    }
    while (this.S.length > 4 && this.S[2] < s - 12) {
      this.P.shift();
      this.S.shift();
      this.klem.shift();
    }
    while (this.kruis.length && this.kruis[0].uit < s - 8) this.kruis.shift();
  }
  /** plek op s meter; de richting wordt over de lengte van het voertuig genomen, zo snijdt het geen bocht aan stukken */
  op(s, uit = {}) {
    const { P, S } = this,
      waar = (s) => {
        let i = 1;
        while (i < S.length - 1 && S[i] < s) i++;
        const t = Math.max(0, Math.min(1, (s - S[i - 1]) / (S[i] - S[i - 1] || 1)));
        return [P[i - 1][0] + (P[i][0] - P[i - 1][0]) * t, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * t];
      },
      r = this.fiets ? 0.8 : 1.9,
      [a, b] = [waar(s - r), waar(s + r)];
    uit.x = (a[0] + b[0]) / 2;
    uit.z = (a[1] + b[1]) / 2;
    if (a[0] !== b[0] || a[1] !== b[1]) uit.kijk = Math.atan2(a[0] - b[0], a[1] - b[1]);
    return uit;
  }
  /** zo hard mag het hier, als er straks een bocht komt */
  hard(s, rem) {
    let v = 99;
    for (let i = 0; i < this.S.length; i++) {
      const d = this.S[i] - s;
      if (d > 90) break;
      if (d > -2) v = Math.min(v, Math.sqrt(this.klem[i] ** 2 + 2 * rem * Math.max(0, d)));
    }
    return v;
  }
}
