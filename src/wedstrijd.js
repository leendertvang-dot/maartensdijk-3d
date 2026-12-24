// De voetbalwedstrijd in getallen: bal, spelers, keepers en spelregels. Tekent niets en weet niets van de rest van de site.
// x = langs het veld (wij vallen aan naar +x), z = naar de camera toe, y = omhoog. Meters en seconden, vaste tijdstap.

const klem = (v, a, b) => Math.max(a, Math.min(b, v)),
  hoekje = (a) => Math.atan2(Math.sin(a), Math.cos(a)),
  ver = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// halve lengte en breedte, halve breedte, hoogte en diepte van het doel, ruimte tot de boarding, hoogte van de boarding
export const VELD = { L: 16, B: 10, doel: 1.5, hoog: 2, diep: 1, rand: 0.35, bord: 0.9 };
export const R = 0.115; // straal van de bal
export const STAP = 1 / 120;
const G = 9.81,
  PAAL = 0.05,
  LOOP = 4.5, // snelheid zonder en met sprinten; met de bal gaat het iets langzamer
  SPRINT = 6.5,
  SCHIET = 0.13, // zolang duurt het tot de voet de bal raakt
  PAS = 0.09;
// plek per rol, [vooruit, opzij], als je de bal hebt en als je hem niet hebt
const ROL = [
  [
    [-15, 0],
    [-15.3, 0],
  ],
  [
    [-5.5, 0],
    [-10.5, 0],
  ],
  [
    [3, -6.4],
    [-6.5, -4],
  ],
  [
    [3, 6.4],
    [-6.5, 4],
  ],
  [
    [8.5, 0],
    [-1.5, 0],
  ],
];

/** een stukje verder met de losse bal: zwaartekracht, lucht, effect, stuiten, rollen, boarding, palen en net */
export function rolBal(b, dt, sein) {
  const n = Math.max(1, Math.ceil((Math.hypot(b.vx, b.vy, b.vz) * dt) / 0.06)),
    d = dt / n,
    { L, B, doel, hoog, diep, rand, bord } = VELD;
  for (let i = 0; i < n; i++) {
    const v = Math.hypot(b.vx, b.vy, b.vz),
      w = 0.0133 * v,
      vx = b.vx,
      was = b.x;
    b.vx += (0.0045 * b.effect * b.vz - w * b.vx) * d;
    b.vz += (-0.0045 * b.effect * vx - w * b.vz) * d;
    b.vy -= (G + w * b.vy) * d;
    b.x += b.vx * d;
    b.y += b.vy * d;
    b.z += b.vz * d;
    if (b.y <= R) {
      b.y = R;
      if (b.vy < -1) {
        sein?.('stuit', -b.vy);
        b.vy *= -0.58;
        b.vx *= 0.92;
        b.vz *= 0.92;
        b.effect *= 0.7;
      } else {
        b.vy = 0;
        const h = Math.hypot(b.vx, b.vz),
          rem = (1.25 + 0.17 * h) * d,
          f = h > rem ? 1 - rem / h : 0;
        b.vx *= f;
        b.vz *= f;
        b.effect *= Math.exp(-d * 2);
      }
    }
    const s = Math.sign(b.x) || 1,
      t = Math.sign(b.z) || 1;
    // palen en lat
    for (const [p, q, vp, vq, over] of [
      ['x', 'z', 'vx', 'vz', b.y < hoog + PAAL],
      ['x', 'y', 'vx', 'vy', Math.abs(b.z) < doel + PAAL],
    ]) {
      if (!over) continue;
      const e = b[p] - s * L,
        f = b[q] - (q === 'z' ? t * doel : hoog),
        l = Math.hypot(e, f);
      if (l > R + PAAL || !l) continue;
      const nx = e / l,
        nq = f / l,
        in_ = b[vp] * nx + b[vq] * nq;
      b[p] += nx * (R + PAAL - l);
      b[q] += nq * (R + PAAL - l);
      if (in_ < 0) {
        b[vp] -= nx * in_ * 1.68;
        b[vq] -= nq * in_ * 1.68;
        b.vy = Math.min(b.vy, 6.5); // via de lat hoogstens een paar meter omhoog
        sein?.('paal', -in_);
      }
    }
    // over de lijn tussen de palen: daarna houdt het net hem vast
    if (!b.in && Math.abs(b.x) > L && Math.abs(was) <= L + 0.02 && Math.abs(b.z) < doel && b.y < hoog) b.in = true;
    else if (b.in && Math.abs(b.x) < L) b.in = false;
    const kaats = (as, va, max, k, naam, buiten = Math.sign(b[as])) => {
      if (b[as] * buiten <= max) return;
      b[as] = buiten * max;
      const in_ = b[va] * buiten;
      if (in_ <= 0) return;
      b[va] = -buiten * in_ * k;
      for (const o of ['vx', 'vy', 'vz']) if (o !== va) b[o] *= naam === 'net' ? 0.7 : 0.92;
      b.effect *= 0.5;
      sein?.(naam, in_);
    };
    if (b.in) {
      kaats('x', 'vx', L + diep - R, 0.1, 'net');
      kaats('z', 'vz', doel - R, 0.12, 'net');
      if (b.y > hoog - R) {
        b.y = hoog - R;
        b.vy = Math.min(0, -b.vy * 0.1);
      }
      continue;
    }
    // naast het doel kom je niet van opzij het net in
    if (Math.abs(b.x) > L && Math.abs(b.z) < doel + R && b.y < hoog) {
      b.z = t * (doel + R);
      b.vz = t * Math.abs(b.vz) * 0.3;
    }
    // boven de boarding hangt een vangnet
    const muur = b.y < bord + R ? ['bord', 0.62] : ['net', 0.18];
    kaats('x', 'vx', L + rand - R, muur[1], muur[0]);
    kaats('z', 'vz', B + rand - R, muur[1], muur[0]);
  }
}

export class Wedstrijd {
  /** duur in seconden; mens = false laat beide teams zichzelf spelen; niveau: hoe goed de tegenstander is, 1 = gewoon */
  constructor({ duur = 180, zaad = 1, mens = true, niveau = 1 } = {}) {
    Object.assign(this, { duur, mens, niveau });
    this.zaad = zaad >>> 0 || 1;
    this.tijd = 0; // hele looptijd
    this.klok = duur; // wat er nog te spelen is
    this.stand = [0, 0];
    this.telling = [0, 1].map(() => ({ schoten: 0, passes: 0, raak: 0, bezit: 0, reddingen: 0 }));
    this.over = this.deel = 0;
    this.sein = []; // wat er gebeurde: { soort, k, x, z }, voor geluid en meldingen
    this.in = { x: 0, z: 0, ren: false };
    this.laad = -1; // hoe lang de schietknop is ingedrukt, of -1
    this.straks = null; // een knop die net te vroeg kwam
    this.jij = 4;
    this.wisselT = 0;
    this.bal = { x: 0, y: R, z: 0, vx: 0, vy: 0, vz: 0, effect: 0, van: -1, naar: -1, laatst: 0, sinds: 0, in: false };
    this.P = Array.from({ length: 10 }, (_, i) => ({
      i,
      team: i < 5 ? 0 : 1,
      dir: i < 5 ? 1 : -1,
      rol: i % 5,
      keeper: i % 5 === 0,
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vz: 0,
      k: 0, // kijkrichting: (cos k, sin k)
      wx: 0, // gewenste snelheid
      wz: 0,
      staat: 'vrij', // vrij, schop, hap, glij, val, duik, vast, gooi, juich, baal
      t: 0,
      daad: null,
      los: 0, // zolang kan hij de bal niet aannemen
      denk: 0,
      doel: null,
      fase: i * 1.3,
      been: 1,
      snel: 0,
    }));
    this.opstellen(this.kans() < 0.5 ? 0 : 1);
    this.bewaar();
  }
  kans() {
    let t = (this.zaad = (this.zaad + 0x6d2b79f5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  /** ruwweg normaal verdeeld rond 0 */
  ruis() {
    return (this.kans() + this.kans() + this.kans() - 1.5) * 1.15;
  }
  meld(soort, k = 1, bij = this.bal) {
    this.sein.push({ soort, k, x: bij.x, z: bij.z });
  }
  /** iedereen op zijn plek voor de aftrap van dit team */
  opstellen(team) {
    this.fase = 'aftrap';
    this.t = 0;
    this.begint = team;
    this.laad = -1;
    this.straks = null;
    Object.assign(this.bal, { x: 0, y: R, z: 0, vx: 0, vy: 0, vz: 0, effect: 0, van: -1, naar: -1, in: false });
    for (const p of this.P) {
      const [u, w] = ROL[p.rol][1],
        eerste = p.team === team && p.rol === 4,
        tweede = p.team === team && p.rol === 3;
      p.x = p.dir * (eerste ? -0.5 : tweede ? -1.2 : Math.min(u, -3.7));
      p.z = eerste ? 0 : tweede ? 3.4 : w * 1.15;
      Object.assign(p, {
        y: 0,
        vx: 0,
        vz: 0,
        wx: 0,
        wz: 0,
        staat: 'vrij',
        t: 0,
        daad: null,
        los: 0,
        denk: 0,
        doel: null,
      });
      p.k = Math.atan2(-p.z, -p.x);
    }
    this.jij = 4;
    this.sprong = true; // niet vloeiend overgaan van de oude plek
  }
  bewaar() {
    for (const p of this.P) p.oud = [p.x, p.y, p.z, p.k];
    const b = this.bal;
    b.oud = [b.x, b.y, b.z];
  }
  /** plek van een speler of de bal tussen twee stappen in, voor het tekenen */
  kijk(p, uit = {}) {
    const a = this.deel,
      [x, y, z, k] = p.oud;
    uit.x = x + (p.x - x) * a;
    uit.y = y + (p.y - y) * a;
    uit.z = z + (p.z - z) * a;
    if (k !== undefined) uit.k = k + hoekje(p.k - k) * a;
    return uit;
  }
  tik(dt) {
    this.over += Math.min(dt, 0.25);
    while (this.over >= STAP) {
      this.over -= STAP;
      this.bewaar();
      this.stap(STAP);
      if (this.sprong) {
        this.bewaar();
        this.sprong = false;
      }
    }
    this.deel = this.over / STAP;
  }
  // ---- knoppen ----
  get baas() {
    return this.bal.van >= 0 ? this.P[this.bal.van] : null;
  }
  druk(knop) {
    const p = this.P[this.jij],
      b = this.baas;
    if (this.fase === 'aftrap' && this.begint === 0 && this.t > 0.4) this.aftrap();
    if (this.fase !== 'spel') return;
    if (knop === 'wissel') return this.wissel();
    const tegen = b && b.team === 1;
    if (knop === 'schiet') {
      if (tegen && !b.keeper) this.glij(p);
      else this.laad = 0;
    } else if (knop === 'pas') {
      if (b?.keeper && b.team === 0) this.gooi(b, this.gericht(b));
      else if (b === p) this.pas(p, this.gericht(p));
      else if (tegen) this.hap(p);
      else this.straks = { knop, t: 0.45 };
    }
  }
  laat(knop) {
    if (knop !== 'schiet' || this.laad < 0) return;
    const k = klem(this.laad / 0.75, 0.12, 1);
    this.laad = -1;
    if (this.fase !== 'spel') return;
    if (this.bal.van === this.jij) this.schiet(this.P[this.jij], k, this.in);
    else this.straks = { knop, k, t: 0.5 };
  }
  /** de medespeler in de richting van de stick, of niets als daar niemand loopt */
  gericht(p) {
    const { x, z } = this.in,
      l = Math.hypot(x, z),
      [rx, rz] = l > 0.25 ? [x / l, z / l] : [Math.cos(p.k), Math.sin(p.k)];
    let beste = null;
    for (const q of this.P) {
      if (q.team !== p.team || q === p || q.keeper) continue;
      const d = ver(p, q),
        c = ((q.x - p.x) * rx + (q.z - p.z) * rz) / (d || 1),
        w = c * 1.2 - Math.abs(d - 8) * 0.025 + 0.35 * this.baan(p.x, p.z, q.x, q.z, p.team);
      if (c > 0.35 && (!beste || w > beste[0])) beste = [w, q];
    }
    return beste ? beste[1] : { x: p.x + rx * 9, z: p.z + rz * 9, vx: 0, vz: 0, i: -1 };
  }
  wissel() {
    const b = this.bal;
    let beste = null;
    for (const p of this.P) {
      if (p.team || p.keeper || p.i === this.jij) continue;
      // liefst iemand die tussen de bal en het eigen doel staat
      const w = ver(p, b) + (p.x > b.x ? 2.5 : 0);
      if (!beste || w < beste[0]) beste = [w, p.i];
    }
    if (beste) this.word(beste[1]);
  }
  word(i) {
    if (i === this.jij || this.P[i].keeper || this.P[i].team) return;
    this.jij = i;
    this.wisselT = this.tijd;
  }
  // ---- wat een speler kan ----
  begin(p, staat, daad = null) {
    p.staat = staat;
    p.t = 0;
    p.daad = daad;
  }
  /** k = 0..1; mik = {x, z} van de stick, of niets voor de computer */
  schiet(p, k, mik) {
    if (p.staat !== 'vrij') return;
    const { L, doel } = VELD,
      gx = p.dir * L,
      d = Math.hypot(gx - p.x, p.z),
      m = mik ? Math.hypot(mik.x, mik.z) : 0;
    let tz, ty;
    if (m > 0.3 && (mik.x * (gx - p.x) - mik.z * p.z) / (m * d) < 0.2) {
      // van het doel af: gewoon een harde trap die kant op
      this.begin(p, 'schop', {
        soort: 'schiet',
        x: p.x + (mik.x / m) * 14,
        z: p.z + (mik.z / m) * 14,
        y: 0.4,
        v: 8 + k * 12,
      });
      return;
    }
    const keeper = this.P[p.team ? 0 : 5];
    if (m > 0.3 && Math.abs(mik.z) > 0.25) tz = klem(mik.z * 1.45, -1.2, 1.2);
    else tz = (keeper.z > p.z * 0.1 ? -1 : 1) * 1.02;
    ty = 0.18 + 1.45 * k ** 1.5;
    // wie onder druk staat of hard uithaalt, mikt slechter
    const pers = klem(1.6 - this.dichtst(p, 1 - p.team), 0, 1),
      mis = (0.1 + 0.032 * d) * (0.55 + 0.75 * k * k + 0.5 * pers) * (mik ? 0.85 : 1.15);
    tz += this.ruis() * mis * 1.5;
    ty = Math.max(0.12, ty + this.ruis() * mis * 0.85);
    this.begin(p, 'schop', {
      soort: 'schiet',
      x: gx,
      z: tz,
      y: ty,
      v: 13 + 9 * k,
      effect: klem(-tz * p.dir * 7, -14, 14),
    });
    if (Math.abs(tz) < doel + 1.5) this.telling[p.team].schoten++;
  }
  pas(p, q) {
    if (p.staat !== 'vrij') return;
    this.begin(p, 'schop', { soort: 'pas', naar: q });
  }
  hap(p) {
    if (p.staat === 'vrij' && !(p.los > 0)) this.begin(p, 'hap');
  }
  glij(p, x, z) {
    if (p.staat !== 'vrij' || p.los > 0) return;
    const b = this.bal;
    let rx = x ?? this.in.x,
      rz = z ?? this.in.z;
    const l = Math.hypot(rx, rz);
    // zonder richting, of ongeveer naar de bal: naar waar de bal straks is
    const bx = b.x + b.vx * 0.22 - p.x,
      bz = b.z + b.vz * 0.22 - p.z,
      e = Math.hypot(bx, bz) || 1;
    if (l < 0.25 || (rx * bx + rz * bz) / (l * e) > 0.6) [rx, rz] = [bx / e, bz / e];
    else [rx, rz] = [rx / l, rz / l];
    p.k = Math.atan2(rz, rx);
    p.vx = rx * 7.4;
    p.vz = rz * 7.4;
    this.begin(p, 'glij', { rx, rz, raak: false });
    this.meld('glij', 1, p);
  }
  gooi(p, q) {
    if (p.staat === 'vast' && p.t > 0.35) this.begin(p, 'gooi', { naar: q });
  }
  /** de voet raakt de bal */
  trap(p) {
    const b = this.bal,
      o = p.daad;
    b.van = -1;
    b.laatst = p.i;
    p.los = 0.32;
    if (o.soort === 'pas') {
      const q = o.naar;
      let tx = q.x,
        tz = q.z,
        d = Math.hypot(tx - b.x, tz - b.z),
        v = 0;
      for (let i = 0; i < 3; i++) {
        v = klem(Math.sqrt(22 + 4.6 * d) + 0.12 * d, 6.5, 17);
        const t = d / (v * 0.78);
        tx = klem(q.x + q.vx * t * 0.85, 0.6 - VELD.L, VELD.L - 0.6);
        tz = klem(q.z + q.vz * t * 0.85, 0.5 - VELD.B, VELD.B - 0.5);
        d = Math.hypot(tx - b.x, tz - b.z) || 1;
      }
      const mis = this.ruis() * (0.035 + 0.05 * klem(1.5 - this.dichtst(p, 1 - p.team), 0, 1)),
        a = Math.atan2(tz - b.z, tx - b.x) + mis,
        // staat er iemand tussen, dan gaat hij erover
        lob = d > 6 && this.baan(b.x, b.z, tx, tz, p.team, 0.5) < 0.25;
      if (lob) {
        const t = klem(d / 11.5, 0.55, 1.15);
        b.vx = (Math.cos(a) * d * 0.93) / t;
        b.vz = (Math.sin(a) * d * 0.93) / t;
        b.vy = 0.5 * G * t;
      } else {
        b.vx = Math.cos(a) * v;
        b.vz = Math.sin(a) * v;
        b.vy = 0.3;
      }
      b.naar = q.i;
      b.effect = 0;
      this.telling[p.team].passes++;
      if (p.i === this.jij && this.mens && q.i >= 0) this.word(q.i);
      this.meld('schop', lob ? 0.5 : 0.35);
      return;
    }
    const dx = o.x - b.x,
      dz = o.z - b.z,
      d = Math.hypot(dx, dz) || 1,
      t = (d / o.v) * (1 + 0.0075 * d);
    b.vx = dx / t;
    b.vz = dz / t;
    b.vy = (o.y - b.y) / t + 0.5 * G * t;
    b.effect = (o.effect || 0) * (1 + 0.2 * this.ruis());
    // het effect buigt de bal, dus er iets naast mikken
    const krom = (0.0045 * b.effect * o.v * t * t) / 2;
    b.vz += (krom * Math.sign(b.vx)) / t;
    b.naar = -1;
    b.schot = { team: p.team, t: this.tijd, v: o.v };
    this.meld('schop', 0.4 + o.v / 30);
  }
  // ---- meten ----
  /** afstand tot de dichtstbijzijnde speler van een team */
  dichtst(p, team) {
    let d = 99;
    for (const q of this.P)
      if (q.team === team && q !== p && !q.keeper && q.staat !== 'val') d = Math.min(d, ver(p, q));
    return d;
  }
  /** hoe vrij de lijn van a naar b is van tegenstanders: 0 = dicht, 1 = open */
  baan(ax, az, bx, bz, team, ruim = 1.1) {
    const dx = bx - ax,
      dz = bz - az,
      l2 = dx * dx + dz * dz || 1;
    let m = 1;
    for (const q of this.P) {
      if (q.team === team || q.keeper || q.staat === 'val') continue;
      const t = ((q.x - ax) * dx + (q.z - az) * dz) / l2;
      if (t < 0.05 || t > 1.02) continue;
      const e = Math.hypot(q.x - ax - dx * t, q.z - az - dz * t);
      m = Math.min(m, klem((e - 0.35) / (0.3 + ruim * t * Math.min(1, Math.sqrt(l2) / 9)), 0, 1));
    }
    return m;
  }
  /** hoe kansrijk een schot vanaf deze plek is, 0..1 */
  kansrijk(p) {
    const dx = p.dir * VELD.L - p.x,
      d = Math.hypot(dx, p.z);
    return (
      klem(1.25 - d / 13.5, 0, 1) *
      (0.25 + 0.75 * this.baan(p.x, p.z, p.dir * VELD.L, klem(p.z * 0.1, -1, 1), p.team, 0.8)) *
      Math.max(0, (dx * p.dir) / (d || 1)) ** 1.3
    );
  }
  /** waar de losse bal de komende seconden is; een lijst voor iedereen, een paar keer per seconde ververst */
  voorspel() {
    if (this.tijd < this.padT) return this.pad;
    this.padT = this.tijd + 0.07;
    const b = { ...this.bal },
      l = (this.pad = []);
    for (let i = 0; i < 60; i++) {
      l.push([b.x, b.y, b.z]);
      for (let j = 0; j < 2; j++) rolBal(b, 1 / 50);
    }
    return l;
  }
  /** wanneer en waar kan deze speler bij de bal zijn: [tijd, x, z] */
  onderschep(p, v = SPRINT * 0.92) {
    const b = this.bal;
    if (b.van >= 0) return [ver(p, b) / v, b.x, b.z];
    const l = this.voorspel();
    for (let i = 0; i < l.length; i++) {
      const [x, y, z] = l[i],
        t = i / 25;
      if (y < 1 && Math.hypot(x - p.x, z - p.z) < v * t + 0.45) return [t, x, z];
    }
    const [x, , z] = l[l.length - 1];
    return [2.4 + Math.hypot(x - p.x, z - p.z) / v, x, z];
  }
  // ---- de spelers van de computer ----
  ga(p, x, z, v = LOOP) {
    const dx = klem(x, 0.3 - VELD.L, VELD.L - 0.3) - p.x,
      dz = klem(z, 0.3 - VELD.B, VELD.B - 0.3) - p.z,
      d = Math.hypot(dx, dz),
      w = d < 0.12 ? 0 : Math.min(v, d * 3.4) / d;
    p.wx = dx * w;
    p.wz = dz * w;
  }
  tempo(p) {
    return p.team ? 0.9 + 0.05 * this.niveau : 0.95;
  }
  /** een keer per 0,12 s: wie jaagt op de bal, wie dekt wie */
  verdeel() {
    if (this.tijd < (this.deelT || 0)) return;
    this.deelT = this.tijd + 0.12;
    const b = this.bal,
      baas = this.baas;
    this.bezit = baas ? baas.team : b.naar >= 0 ? this.P[b.naar].team : -1;
    this.taak = [];
    for (const team of [0, 1]) {
      const E = this.P.filter((p) => p.team === team && !p.keeper && p.staat !== 'val')
        .map((p) => ({ p, t: this.onderschep(p)[0] - (p.jaagt ? 0.18 : 0) }))
        .sort((x, y) => x.t - y.t);
      for (const { p } of E) p.jaagt = false;
      if (this.bezit === team) continue;
      const vast = baas?.keeper && baas.staat === 'vast';
      if (!vast && E[0]) {
        // sta jij er het dichtst bij, dan jaagt er alleen iemand mee als jij niet beweegt
        const eerste = E[0];
        eerste.p.jaagt = true;
        this.taak[eerste.p.i] = 'jaag';
        if (this.mens && eerste.p.i === this.jij && E[1] && E[1].t < eerste.t + 0.9 && b.van >= 0)
          this.taak[E[1].p.i] = 'dek';
      }
      if (this.bezit < 0) continue;
      const rest = E.map((e) => e.p).filter((p) => !this.taak[p.i]),
        T = this.P.filter((p) => p.team !== team && !p.keeper && p.i !== b.van).sort(
          (x, y) => this.gevaar(y) - this.gevaar(x),
        );
      // de ene speler dekt de ruimte achter de jager, de rest neemt een man
      for (const q of T) {
        if (!rest.length) break;
        rest.sort((x, y) => ver(x, q) - ver(y, q));
        this.taak[rest.shift().i] = q;
      }
    }
  }
  gevaar(p) {
    return klem(1.5 - Math.hypot(p.dir * VELD.L - p.x, p.z) / 18, 0, 1.5);
  }
  denk(p, d) {
    const b = this.bal,
      baas = this.baas,
      v = this.tempo(p);
    p.denk -= d;
    p.kijkBal = false;
    if (p.staat !== 'vrij') return;
    if (this.fase !== 'spel') {
      if (this.fase === 'einde' || this.fase === 'doelpunt') p.wx = p.wz = 0;
      return;
    }
    if (p.keeper) return this.keep(p);
    if (baas === p) return this.metBal(p, v);
    const taak = this.taak?.[p.i];
    if (taak === 'jaag' || b.naar === p.i) return this.jaag(p, v);
    if (this.bezit === p.team || this.bezit < 0) return this.zoekRuimte(p, v);
    // verdedigen: tussen de man en het eigen doel
    const gx = -p.dir * VELD.L,
      q = typeof taak === 'object' ? taak : baas;
    if (q) {
      const dx = gx - q.x,
        dz = -q.z * 0.8,
        l = Math.hypot(dx, dz) || 1,
        r = taak === 'dek' ? 2.6 : 1.1 + klem(ver(q, b) * 0.12, 0, 1.6);
      // een beetje naar de bal toe, zodat hij de pass kan onderscheppen
      const x = q.x + (dx / l) * r + (b.x - q.x) * 0.1,
        z = q.z + (dz / l) * r + (b.z - q.z) * 0.1;
      p.kijkBal = true;
      this.ga(p, x, z, (Math.hypot(x - p.x, z - p.z) > 3 ? SPRINT : LOOP) * v);
    } else this.thuis(p, v);
  }
  thuis(p, v, aanval = this.bezit === p.team) {
    const [x, z] = this.plek(p, aanval);
    this.ga(p, x, z, (Math.hypot(x - p.x, z - p.z) > 6 ? SPRINT : LOOP * 0.85) * v);
  }
  plek(p, aanval) {
    const [u, w] = ROL[p.rol][aanval ? 0 : 1],
      b = this.bal;
    return [klem(p.dir * u + b.x * 0.5, 1.5 - VELD.L, VELD.L - 1.8), klem(w + b.z * 0.22, 1 - VELD.B, VELD.B - 1)];
  }
  /** naar de losse bal, of druk zetten op wie hem heeft */
  jaag(p, v) {
    const b = this.bal,
      baas = this.baas;
    if (!baas) {
      const [, x, z] = this.onderschep(p);
      // op een pass wachten mag, maar loop hem tegemoet
      return this.ga(p, x, z, Math.hypot(x - p.x, z - p.z) > 1.2 || b.naar !== p.i ? SPRINT * v : LOOP * v);
    }
    const d = ver(p, b),
      gx = -p.dir * VELD.L,
      dx = gx - baas.x,
      dz = -baas.z,
      l = Math.hypot(dx, dz) || 1;
    if (d > 1.7) {
      // eerst ervoor komen, met wat voorsprong op waar hij heen loopt
      const r = klem(d * 0.35, 0.5, 1.6);
      this.ga(p, baas.x + baas.vx * 0.3 + (dx / l) * r, baas.z + baas.vz * 0.3 + (dz / l) * r, SPRINT * v);
      if (p.denk <= 0) {
        p.denk = 0.3 + this.kans() * 0.3;
        // hij is er bijna voorbij: laatste redmiddel
        const weg = (baas.x - p.x) * -p.dir > 0.4 && Math.abs(baas.x - gx) < 11;
        if (d < 2.3 && weg && this.kans() < 0.22 * this.niveau) this.glij(p, b.x - p.x, b.z - p.z);
      }
      return;
    }
    p.kijkBal = true;
    this.ga(p, b.x + baas.vx * 0.12, b.z + baas.vz * 0.12, (d < 0.9 ? LOOP : SPRINT * 0.85) * v);
    if (p.denk <= 0) {
      p.denk = 0.28 + this.kans() * 0.4;
      if (d < 1.15 && this.kans() < 0.42 * this.niveau) this.hap(p);
    }
  }
  /** vrijlopen: een plek zoeken waar je aanspeelbaar bent */
  zoekRuimte(p, v) {
    if (p.denk <= 0 || !p.doel) {
      p.denk = 0.45 + this.kans() * 0.35;
      const [hx, hz] = this.plek(p, true),
        b = this.bal;
      let beste = null;
      for (let i = 0; i < 8; i++) {
        const a = this.kans() * 6.283,
          r = i ? 1 + this.kans() * 3.6 : 0,
          x = klem((i === 1 ? p.x : hx) + Math.cos(a) * r, 1 - VELD.L, VELD.L - 1.6),
          z = klem((i === 1 ? p.z : hz) + Math.sin(a) * r, 0.8 - VELD.B, VELD.B - 0.8),
          q = { x, z, team: p.team, dir: p.dir };
        let maat = 0;
        for (const o of this.P)
          if (o.team === p.team && o !== p && !o.keeper) maat += Math.max(0, 3.6 - Math.hypot(o.x - x, o.z - z));
        const w =
          Math.min(3.5, this.dichtst(q, 1 - p.team)) * 0.5 +
          this.baan(b.x, b.z, x, z, p.team) * 1.5 +
          this.kansrijk(q) * 1.4 -
          Math.hypot(x - hx, z - hz) * 0.12 -
          Math.hypot(x - p.x, z - p.z) * 0.05 -
          maat * 0.35;
        if (!beste || w > beste[0]) beste = [w, x, z];
      }
      p.doel = beste;
    }
    const [, x, z] = p.doel,
      d = Math.hypot(x - p.x, z - p.z);
    this.ga(p, x, z, (d > 3.2 ? SPRINT * 0.95 : LOOP * 0.8) * v);
  }
  /** wat doe je met de bal: schieten, afspelen of zelf gaan */
  metBal(p, v) {
    const b = this.bal,
      tegen = 1 - p.team,
      heeft = this.tijd - b.sinds;
    if (p.denk > 0 && p.koers) return this.dribbel(p, v);
    p.denk = 0.11 + this.kans() * 0.08;
    const druk = this.dichtst(p, tegen),
      s = this.kansrijk(p),
      scherp = p.team ? this.niveau : 1;
    if (heeft > 0.22 && s > 0.36 + this.kans() * 0.3 - (druk < 1.2 ? 0.07 : 0)) {
      const d = Math.hypot(p.dir * VELD.L - p.x, p.z);
      return this.schiet(p, klem(0.25 + d * 0.045 + this.ruis() * 0.2, 0.15, 0.95));
    }
    let beste = null;
    for (const q of this.P) {
      if (q.team !== p.team || q === p || q.keeper || q.staat !== 'vrij') continue;
      const d = ver(p, q);
      if (d < 3 || d > 21) continue;
      const vrij = klem((this.dichtst(q, tegen) - 0.7) / 2.8, 0, 1),
        w =
          this.baan(p.x, p.z, q.x, q.z, p.team) *
          (0.22 + 0.4 * vrij + 0.95 * this.kansrijk(q) + 0.022 * (q.x - p.x) * p.dir);
      if (!beste || w > beste[0]) beste = [w, q];
    }
    const drempel = (druk < 1.5 ? 0.27 : 0.55) - heeft * 0.05 + this.kans() * 0.16 + (1 - scherp) * 0.1;
    if (heeft > (druk < 1.1 ? 0.2 : 0.45) && beste && beste[0] > drempel) return this.pas(p, beste[1]);
    // zelf gaan: van een paar richtingen de beste
    const naar = Math.atan2(-p.z * 0.7, p.dir * VELD.L - p.x);
    let kies = null;
    for (let i = -4; i <= 4; i++) {
      const a = naar + i * 0.42;
      let w = Math.cos(i * 0.42) * 1.1 + (p.koers !== undefined ? 0.35 * Math.cos(a - p.koers) : 0);
      for (const r of [1.3, 2.8]) {
        const x = p.x + Math.cos(a) * r,
          z = p.z + Math.sin(a) * r;
        w -= Math.max(0, Math.abs(z) - VELD.B + 0.7) * 1.6 + Math.max(0, Math.abs(x) - VELD.L + 0.8) * 1.6;
        for (const q of this.P)
          if (q.team === tegen && q.staat !== 'val')
            w -= Math.max(0, 1.75 - Math.hypot(q.x + q.vx * 0.2 - x, q.z + q.vz * 0.2 - z)) * 0.75;
      }
      if (!kies || w > kies[0]) kies = [w, a];
    }
    p.koers = kies[1];
    p.vaart = druk > 2.6 && Math.cos(p.koers) * p.dir > 0.3 ? SPRINT * 0.88 : LOOP * 0.95;
    this.dribbel(p, v);
  }
  dribbel(p, v) {
    p.wx = Math.cos(p.koers) * p.vaart * v;
    p.wz = Math.sin(p.koers) * p.vaart * v;
  }
  // ---- keeper ----
  keep(p) {
    const b = this.bal,
      { L, doel, hoog } = VELD,
      gx = -p.dir * L,
      baas = this.baas,
      nadert = b.vx * -p.dir;
    p.kijkBal = true;
    // een schot op het doel: uitrekenen waar hij de keeper voorbij komt
    if (b.van < 0 && nadert > 5) {
      const lijn = p.x + p.dir * 0.1,
        t = (lijn - b.x) / b.vx;
      if (t > 0 && t < 1.1) {
        if (p.schrik === undefined)
          p.schrik = this.tijd + 0.15 + this.kans() * (p.team ? 0.27 - 0.09 * this.niveau : 0.18);
        const l = this.voorspel(),
          i = Math.min(l.length - 1, Math.round(t * 25)),
          z = b.z + b.vz * t,
          y = l[i][1],
          // hoort die bal in het doel te komen?
          dz = b.z + b.vz * ((gx - b.x) / b.vx);
        if (Math.abs(dz) < doel + 0.55 && this.tijd > p.schrik) {
          const zij = z - p.z;
          if (Math.abs(zij) > 0.5 || y > 1.7) {
            if (t < 0.42 + Math.abs(zij) * 0.06) {
              const kant = Math.sign(zij) || 1,
                sprong = klem((Math.abs(zij) - 0.8) / Math.max(t, 0.1), 0.5, 3.3);
              p.vx = 0;
              p.vz = kant * sprong;
              p.k = Math.atan2(b.z - p.z, b.x - p.x);
              this.begin(p, 'duik', { kant, y: klem(y, 0.25, hoog + 0.1), raak: false });
              return;
            }
            return this.ga(p, p.x, klem(z, -doel, doel), 3.2);
          }
          return this.ga(p, p.x, z, 4);
        }
        p.wx = p.wz = 0;
        return;
      }
    }
    p.schrik = undefined;
    // losse bal vlak voor het doel: eropaf als hij er eerder is
    if (b.van < 0 && Math.hypot(b.x - gx, b.z) < 6.5) {
      const [t, x, z] = this.onderschep(p, 5.4);
      let eerder = 9;
      for (const q of this.P) if (q.team !== p.team && !q.keeper) eerder = Math.min(eerder, this.onderschep(q)[0]);
      if (t < eerder - 0.08 && Math.hypot(x - gx, z) < 5) return this.ga(p, x, z, 5.6);
    }
    // uitlopen als iemand alleen op hem afkomt
    const d = Math.hypot(b.x - gx, b.z),
      alleen = baas && baas.team !== p.team && d < 8 && this.baan(baas.x, baas.z, gx, 0, baas.team, 1.4) > 0.75,
      uit = alleen ? klem(d * 0.42, 0.7, 3) : klem(0.45 + d * 0.05, 0.5, 1.5),
      l = d || 1;
    this.ga(p, gx + ((b.x - gx) / l) * uit, klem((b.z / l) * uit * 1.15, -1.25, 1.25), alleen ? 5 : 3.6);
  }
  /** pakt of keert de keeper de bal? */
  redding(p) {
    const b = this.bal;
    if (b.van >= 0 || p.los > 0 || b.in) return;
    let raak = false;
    if (p.staat === 'duik') {
      const f = klem(p.t / 0.3, 0, 1),
        { kant, y } = p.daad,
        reik = 0.3 + 0.68 * f,
        hy = 0.75 + (y - 0.75) * f;
      // langs het lijf van heup tot handen
      for (const u of [0.15, 0.55, 1])
        if (Math.hypot(b.x - p.x, b.z - p.z - kant * reik * u, (b.y - (0.75 + (hy - 0.75) * u)) * 0.85) < 0.24 + R)
          raak = true;
    } else if (p.staat === 'vrij')
      raak = Math.hypot(b.x - p.x, b.z - p.z) < 0.52 && b.y < 2.05 && !(b.laatst === p.i && this.tijd - b.sinds < 0.4);
    if (!raak) return;
    const v = Math.hypot(b.vx, b.vy, b.vz),
      schot = b.schot && this.tijd - b.schot.t < 2 && b.schot.team !== p.team;
    b.laatst = p.i;
    if (schot) this.telling[p.team].reddingen++;
    if (v < (p.staat === 'duik' ? 12 : 17) && this.kans() < 0.72) {
      if (schot) this.meld('redding', klem(v / 18, 0.3, 1));
      b.van = p.i;
      b.sinds = this.tijd;
      b.naar = -1;
      if (p.staat === 'duik') p.daad.vast = true;
      else this.begin(p, 'vast');
    } else {
      // wegstompen, naar de zijkant
      const kant = p.daad?.kant || Math.sign(b.z - p.z) || 1;
      b.vx = p.dir * (1.5 + Math.abs(b.vx) * 0.28);
      b.vz = kant * (2.5 + this.kans() * 3.5);
      b.vy = 1 + this.kans() * 2.2;
      p.los = 0.5;
      this.meld('redding', 1);
    }
  }
  // ---- een stap ----
  aftrap() {
    if (this.fase !== 'aftrap') return;
    this.fase = 'spel';
    const p = this.P[this.begint ? 9 : 4];
    this.neem(p);
    this.meld('fluit', 1);
  }
  neem(p) {
    const b = this.bal,
      vorige = b.laatst;
    if (b.naar === p.i && this.P[vorige].team === p.team && vorige !== p.i) this.telling[p.team].raak++;
    b.van = p.i;
    b.laatst = p.i;
    b.naar = -1;
    b.sinds = this.tijd;
    b.schot = null;
    p.koers = undefined;
    p.denk = 0;
    if (this.mens && !p.team && !p.keeper) this.word(p.i);
  }
  stap(d) {
    this.tijd += d;
    this.t += d;
    const { P, bal: b } = this;
    if (this.fase === 'aftrap') {
      const zelf = this.mens && this.begint === 0;
      if (this.t > (zelf ? 4 : 1.1) || (zelf && this.t > 0.6 && Math.hypot(this.in.x, this.in.z) > 0.4)) this.aftrap();
    } else if (this.fase === 'spel') {
      this.klok -= d;
      if (this.baas) this.telling[this.baas.team].bezit += d;
      if (this.klok <= 0) {
        this.klok = 0;
        this.fase = 'einde';
        this.t = 0;
        this.meld('fluit', 3);
        const [w, l] = this.stand;
        for (const p of P) if (p.staat === 'vrij' && w !== l) this.begin(p, w > l === !p.team ? 'juich' : 'baal');
      }
    } else if (this.fase === 'doelpunt' && this.t > (this.wacht || 3.4)) this.opstellen(1 - this.scoorde);
    this.verdeel();
    for (const p of P) {
      if (this.mens && p.i === this.jij && this.fase === 'spel') this.stuur(p, d);
      else this.denk(p, d);
      this.beweeg(p, d);
    }
    this.duw();
    this.balStap(d);
  }
  /** jouw speler: stick, sprinten, en knoppen die net te vroeg kwamen */
  stuur(p, d) {
    const b = this.bal,
      { x, z, ren } = this.in,
      l = Math.hypot(x, z);
    p.kijkBal = false;
    if (this.laad >= 0) this.laad = Math.min(0.75, this.laad + d);
    if (this.straks) {
      const s = this.straks;
      s.t -= d;
      if (b.van === p.i) {
        this.straks = null;
        s.knop === 'pas' ? this.pas(p, this.gericht(p)) : this.schiet(p, s.k, this.in);
      } else if (s.t < 0) this.straks = null;
    }
    // een losse bal ver van jou: de besturing gaat naar wie er duidelijk eerder bij is
    if (b.van < 0 && this.tijd - this.wisselT > 1.2 && !(b.naar >= 0 && this.P[b.naar].team)) {
      const mijn = this.onderschep(p)[0];
      let beste = null;
      for (const q of this.P)
        if (!q.team && !q.keeper && q !== p) {
          const t = this.onderschep(q)[0];
          if (t < mijn - 0.9 && (!beste || t < beste[0])) beste = [t, q.i];
        }
      if (beste) this.word(beste[1]);
    }
    if (p.staat !== 'vrij') return;
    if (l < 0.15) {
      // niets doen op een pass naar jou: dan loopt hij er zelf naartoe
      if (b.naar === p.i) this.jaag(p, 1);
      else p.wx = p.wz = 0;
      p.kijkBal = true;
      return;
    }
    const m = Math.min(1, l),
      v = (b.van === p.i ? (ren ? SPRINT * 0.9 : LOOP * 0.98) : ren ? SPRINT : LOOP) * m;
    p.wx = (x / l) * v;
    p.wz = (z / l) * v;
  }
  beweeg(p, d) {
    const b = this.bal;
    p.t += d;
    p.los = Math.max(0, p.los - d);
    let grip = 15;
    switch (p.staat) {
      case 'schop': {
        const raak = p.daad.soort === 'pas' ? PAS : SCHIET;
        p.wx = p.vx * 0.8;
        p.wz = p.vz * 0.8;
        if (!p.daad.klaar) {
          // het lijf draait naar waar de bal heen gaat
          const o = p.daad.soort === 'pas' ? p.daad.naar : p.daad;
          p.k += klem(hoekje(Math.atan2(o.z - p.z, o.x - p.x) - p.k), -16 * d, 16 * d);
          if (p.t >= raak) {
            p.daad.klaar = true;
            if (b.van === p.i || (b.van < 0 && ver(p, b) < 0.9 && b.y < 1)) this.trap(p);
          }
        }
        if (p.t > raak + 0.24) this.begin(p, 'vrij');
        break;
      }
      case 'hap':
        // uitval met een been: korte tijd verder reiken, daarna even uit balans
        grip = 9;
        if (p.t < 0.2) {
          const e = Math.atan2(b.z - p.z, b.x - p.x);
          p.wx = Math.cos(e) * 5.2;
          p.wz = Math.sin(e) * 5.2;
          const baas = this.baas;
          if (baas && baas.team !== p.team && !baas.keeper && ver(p, b) < 0.86) {
            const rug = (p.x - baas.x) * (b.x - baas.x) + (p.z - baas.z) * (b.z - baas.z) < 0;
            if (this.kans() < (rug ? 1.2 : 7.5) * d) this.verover(p, baas);
          }
        } else p.wx = p.wz = 0;
        if (p.t > 0.5) this.begin(p, 'vrij');
        break;
      case 'glij': {
        grip = 7.5;
        p.wx = p.wz = 0;
        if (p.t < 0.55 && !p.daad.raak) {
          const { rx, rz } = p.daad,
            voor = (b.x - p.x) * rx + (b.z - p.z) * rz,
            zij = Math.abs((b.x - p.x) * rz - (b.z - p.z) * rx),
            baas = this.baas;
          if (voor > -0.2 && voor < 1.05 && zij < 0.42 && b.y < 0.6 && !(baas?.keeper && baas.staat !== 'vrij')) {
            p.daad.raak = true;
            if (baas) {
              baas.los = 0.7;
              if (ver(baas, p) < 1.15 && baas !== p) this.begin(baas, 'val');
            }
            b.van = -1;
            b.laatst = p.i;
            b.naar = -1;
            b.vx = rx * 6.5 + this.ruis() * 2;
            b.vz = rz * 6.5 + this.ruis() * 2;
            b.vy = 1.2 * this.kans();
            p.los = 0.5;
            this.meld('tackel', 1, p);
          }
        }
        if (p.t > 1.05) this.begin(p, 'vrij');
        break;
      }
      case 'val':
        grip = 5;
        p.wx = p.wz = 0;
        if (p.t > 1.25) this.begin(p, 'vrij');
        break;
      case 'duik':
        grip = p.t < 0.32 ? 0 : 9;
        p.wx = p.wz = 0;
        if (p.t > (p.daad.vast ? 1.1 : 0.95)) this.begin(p, p.daad.vast ? 'vast' : 'vrij');
        break;
      case 'vast':
        this.ga(p, -p.dir * (VELD.L - 1.4), klem(p.z, -2, 2), 2);
        p.kijkBal = false;
        p.k += klem(hoekje((p.dir > 0 ? 0 : Math.PI) - p.k), -5 * d, 5 * d);
        if (p.t > (this.mens && !p.team ? 3 : 0.9 + (p.i % 3) * 0.2) && this.fase === 'spel') {
          let beste = null;
          for (const q of this.P)
            if (q.team === p.team && !q.keeper) {
              const w =
                this.baan(p.x, p.z, q.x, q.z, p.team) * 2 +
                Math.min(4, this.dichtst(q, 1 - p.team)) * 0.4 +
                this.kans() * 0.5;
              if (!beste || w > beste[0]) beste = [w, q];
            }
          this.gooi(p, beste[1]);
        }
        break;
      case 'gooi': {
        const o = p.daad;
        p.wx = p.wz = 0;
        if (!o.klaar) {
          p.k += klem(hoekje(Math.atan2(o.naar.z - p.z, o.naar.x - p.x) - p.k), -12 * d, 12 * d);
          if (p.t > 0.28) {
            o.klaar = true;
            this.trap({ ...p, daad: { soort: 'pas', naar: o.naar } });
            p.los = 0.6;
          }
        }
        if (p.t > 0.6) this.begin(p, 'vrij');
        break;
      }
      case 'juich':
      case 'baal':
        grip = 6;
        p.wx = p.wz = 0;
        if (p.daad?.naar) this.ga(p, ...p.daad.naar, 4.6);
        if (p.daad?.naar && Math.hypot(p.wx, p.wz) < 0.4) p.daad = null;
        break;
    }
    if (this.fase === 'aftrap') p.wx = p.wz = 0;
    let ax = p.wx - p.vx,
      az = p.wz - p.vz;
    const l = Math.hypot(ax, az),
      m = grip * d;
    if (l > m) {
      ax *= m / l;
      az *= m / l;
    }
    p.vx += ax;
    p.vz += az;
    this.schuif(p, p.vx * d, p.vz * d);
    const v = (p.snel = Math.hypot(p.vx, p.vz));
    if (p.staat === 'vrij' || p.staat === 'juich' || p.staat === 'baal') {
      const naarBal = Math.atan2(b.z - p.z, b.x - p.x),
        kijk = v < 0.7 || (p.kijkBal && v < 4 && b.van !== p.i) ? naarBal : Math.atan2(p.vz, p.vx);
      if (b.van !== p.i || v > 0.7) p.k += klem(hoekje(kijk - p.k), -10 * d, 10 * d);
    }
    // passen: een hele cyclus is twee stappen
    p.fase += ((6.283 * v) / (1.25 + 0.33 * v)) * d;
  }
  /** opschuiven en binnen de lijnen blijven */
  schuif(p, dx, dz) {
    const L = VELD.L + (p.keeper ? 0.2 : 0);
    p.x = klem(p.x + dx, -L, L);
    p.z = klem(p.z + dz, -VELD.B, VELD.B);
  }
  /** spelers lopen niet door elkaar heen */
  duw() {
    const { P } = this;
    for (let i = 0; i < 10; i++)
      for (let j = i + 1; j < 10; j++) {
        const p = P[i],
          q = P[j],
          dx = q.x - p.x,
          dz = q.z - p.z,
          l = Math.hypot(dx, dz);
        if (l > 0.62 || p.staat === 'val' || q.staat === 'val' || p.staat === 'glij' || q.staat === 'glij') continue;
        const e = (0.62 - l) * 0.5,
          nx = l > 1e-4 ? dx / l : 1,
          nz = l > 1e-4 ? dz / l : 0;
        this.schuif(p, -nx * e, -nz * e);
        this.schuif(q, nx * e, nz * e);
      }
  }
  /** de bal gaat van de een naar de ander */
  verover(p, van) {
    van.los = 0.55;
    this.meld('tackel', 0.6, p);
    this.neem(p);
  }
  balStap(d) {
    const { P, bal: b } = this,
      baas = this.baas;
    if (baas?.keeper && baas.staat !== 'vrij') {
      // in de handen
      const c = Math.cos(baas.k),
        s = Math.sin(baas.k),
        duik = baas.staat === 'duik',
        [f, y, zij] = duik
          ? [0.1, 0.4, baas.daad.kant * 0.85]
          : baas.staat === 'gooi'
            ? [0.35, 1.15, 0]
            : [0.34, 1.08, 0];
      const tx = baas.x + (duik ? 0 : c * f),
        tz = baas.z + (duik ? zij : s * f);
      b.x += (tx - b.x) * 0.35;
      b.y += (y - b.y) * 0.35;
      b.z += (tz - b.z) * 0.35;
      b.vx = baas.vx;
      b.vz = baas.vz;
      b.vy = 0;
      return;
    }
    if (baas) {
      // aan de voet: de bal wordt steeds een stukje vooruit getikt
      const v = baas.snel,
        c = Math.cos(baas.k),
        s = Math.sin(baas.k),
        tik = 0.36 + 0.035 * v + 0.028 * v * Math.max(0, Math.sin(baas.fase * 2)),
        dx = baas.x + c * tik - s * 0.08 - b.x,
        dz = baas.z + s * tik + c * 0.08 - b.z,
        l = Math.hypot(dx, dz),
        w = Math.min(l * 11, 6.5) / (l || 1);
      b.vx = baas.vx + dx * w;
      b.vz = baas.vz + dz * w;
      b.vy = 0;
      b.x = klem(b.x + b.vx * d, R - VELD.L - VELD.rand, VELD.L + VELD.rand - R);
      b.z = klem(b.z + b.vz * d, R - VELD.B - VELD.rand, VELD.B + VELD.rand - R);
      b.y += (R - b.y) * Math.min(1, d * 14);
      if (l > 1.35 || baas.staat === 'val') {
        b.van = -1;
        baas.los = 0.25;
        return;
      }
      if (this.fase !== 'spel' || baas.staat === 'schop') return;
      // wie er dichter bij is dan de man aan de bal, pikt hem in
      const eigen = ver(baas, b);
      for (const p of P) {
        if (p.team === baas.team || p.los > 0 || p.staat === 'val' || p.staat === 'glij') continue;
        const e = ver(p, b);
        if (p.keeper) {
          // de keeper duikt op de voeten
          if (e < 0.75 && this.kans() < 5 * d) {
            baas.los = 0.6;
            b.van = p.i;
            b.laatst = p.i;
            b.sinds = this.tijd;
            this.begin(p, 'vast');
            this.meld('redding', 0.6);
            return;
          }
          continue;
        }
        if (e > 0.52) continue;
        const rug = (p.x - baas.x) * (b.x - baas.x) + (p.z - baas.z) * (b.z - baas.z) < 0;
        if (e < eigen - 0.06 || this.kans() < (rug ? 0.15 : 1.5) * d) return this.verover(p, baas);
      }
      return;
    }
    rolBal(b, d, (soort, k) => k > 0.6 && this.meld(soort, klem(k / 16, 0.05, 1)));
    if (b.in && Math.abs(b.x) > VELD.L + R && this.fase === 'spel') return this.doelpunt();
    if (this.fase !== 'spel') return;
    const v = Math.hypot(b.vx, b.vz);
    let beste = null;
    for (const p of P) {
      if (p.keeper) {
        this.redding(p);
        if (b.van >= 0) return;
        continue;
      }
      if (p.los > 0 || p.staat === 'val' || p.staat === 'glij' || p.staat === 'schop') continue;
      const e = ver(p, b);
      if (e < 0.34 + R && b.y < 1.75) {
        const rel = Math.hypot(b.vx - p.vx, b.vz - p.vz);
        if (rel > 13.5 || b.y > 1.05) {
          // te hard of te hoog om aan te nemen: hij ketst af
          const nx = (b.x - p.x) / (e || 1),
            nz = (b.z - p.z) / (e || 1),
            in_ = (b.vx - p.vx) * nx + (b.vz - p.vz) * nz;
          if (in_ < 0) {
            b.vx -= nx * in_ * 1.35;
            b.vz -= nz * in_ * 1.35;
            b.vy = Math.abs(b.vy) * 0.5 + 0.6;
            b.laatst = p.i;
            b.naar = -1;
            p.los = 0.12;
            this.meld('schop', 0.3);
          }
          continue;
        }
      }
      // een pass neem je makkelijker aan dan een bal die toevallig langskomt
      const reik = b.naar === p.i ? 0.72 : v > 9 ? 0.42 : 0.6;
      if (e < reik && b.y < 1 && (!beste || e < beste[0])) beste = [e, p];
    }
    if (beste) this.neem(beste[1]);
  }
  doelpunt() {
    const team = this.bal.x > 0 ? 0 : 1;
    this.stand[team]++;
    this.scoorde = team;
    this.fase = 'doelpunt';
    this.t = 0;
    this.laad = -1;
    this.bal.van = -1;
    const maker = this.P[this.bal.laatst];
    this.maker = maker.team === team && !maker.keeper ? maker.i : -1;
    this.meld('doelpunt', 1);
    const held = this.maker >= 0 ? maker : this.P[team ? 9 : 4],
      hoek = [held.dir * (VELD.L - 3.2), (Math.sign(held.z) || 1) * (VELD.B - 2.2)];
    for (const p of this.P) {
      if (p.staat === 'val' || p.staat === 'glij' || p.staat === 'duik') continue;
      if (p.team !== team) this.begin(p, 'baal');
      else if (p.keeper) this.begin(p, 'juich');
      else {
        // de maker rent naar de hoek, de rest eromheen
        const a = p.i * 1.9;
        this.begin(p, 'juich', {
          naar: p === held ? hoek : [hoek[0] + Math.cos(a) * 1.3, klem(hoek[1] + Math.sin(a) * 1.3, -9.4, 9.4)],
        });
      }
    }
  }
}
