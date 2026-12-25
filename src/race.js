// Racen met de auto: tegenstanders, ronden, plaats, tijd en schansen. Weet niets van beeld, knoppen of geluid.
import { BANEN, Baan } from './racebaan.js';
import { inStappen } from './stappen.js';

const klem = (v, a, b) => Math.max(a, Math.min(b, v)),
  naar = (dt, k) => 1 - Math.exp(-dt * k),
  AFTEL = 3,
  RIJ = 8.5, // meters tussen de rijen bij de start
  TREK = 8.5, // m/s2, zo hard trekken de tegenstanders hooguit op
  MAAT = [4.3, 1.85], // lengte en breedte van een tegenstander
  NAAST = 11, // zo ver van de baan telt het niet meer als meerijden
  TERUG = 2.6; // na zoveel seconden naast de baan of vast word je teruggezet
export const SCHANS = { lang: 8, breed: 3, hoog: 1.5 };
/** de auto tijdens een race: meer grip en trek, en de handrem laat je glijden zonder veel vaart te verliezen */
export const RACEAUTO = {
  top: 62,
  trek: [11.5, 10, 8.2, 6.6, 5.2, 4],
  greep: { weg: 15, los: 9, gras: 7 },
  stroef: { weg: 0.14, los: 0.7, gras: 1.1 },
  handrem: 1.6,
  // een paaltje raken kost vaart, maar je schampt erlangs in plaats van stil te staan
  schuin: 0.1,
  klap: 0.15,
};
export const sterren = (plaats) => Math.max(0, 4 - plaats);

export class Race {
  /**
   * op = seintjes: tel(n), ronde(n, tijd), plaats(nieuw, oud), terug(plek), verkeerd(), duw(v, opzij, klap), klaar(uitslag).
   * vast(x, z) = staat er iets; beeld = racebeeld.js, mag ontbreken
   */
  constructor(op = {}, vast, beeld = null) {
    Object.assign(this, { op, vast, beeld });
    this.fase = 'uit'; // uit, aftellen, race
    this.banen = [];
    this.L = [];
  }
  get aan() {
    return this.fase !== 'uit';
  }
  baan(n, wegen) {
    return (this.banen[n] ||= new Baan(wegen, BANEN[n], this.vast));
  }
  /** begint op baan n met zoveel tegenstanders; geeft waar je auto staat */
  begin(n, wegen, tegen = 5) {
    const B = (this.B = this.baan(n, wegen)),
      { wat } = B;
    this.n = n;
    this.ronden = wat.ronden;
    this.schansen = wat.schans.map(([deel, kant]) => {
      const s = deel * B.lang,
        q = B.op(s),
        o = kant > 0 ? q.rechts - 0.4 : q.links + 0.4;
      return { ...B.op(s, o), s, o };
    });
    const eerste = B.rond ? -6 : 14 + RIJ * Math.ceil((tegen + 1) / 2);
    this.streep = B.rond ? 0 : eerste + 6;
    this.eind = B.rond ? B.lang * wat.ronden : B.lang - 24;
    const rij = (i) => {
      const s = eerste - RIJ * Math.floor(i / 2) - (i % 2) * 3,
        q = B.op(s);
      return { s, o: klem(i % 2 ? 1.7 : -1.7, q.links, q.rechts) };
    };
    // de snelste vooraan, jij achteraan
    this.L = Array.from({ length: tegen }, (_, i) => ({
      i,
      ...rij(i),
      v: 0,
      y: 0,
      vy: 0,
      kijk: 0,
      rem: 0,
      kunde: wat.snel * (1 - i * 0.028),
      baan: 0,
      klaar: 0,
    }));
    const j = rij(tegen);
    this.jij = { ...j, v: 0, naast: 0, stil: 0, om: 0, klaar: 0 };
    this.tel = AFTEL;
    this.geteld = 0;
    this.tijd = 0;
    this.ronde = 1;
    this.rondeT = 0;
    this.beste = Infinity;
    this.plaats = tegen + 1;
    this.fase = 'aftellen';
    for (const a of this.L) this.zet(a, 0);
    this.beeld?.begin(this);
    return this.startplek();
  }
  startplek(s = this.jij.s, o = this.jij.o) {
    const q = this.B.op(s, o);
    return { x: q.x, z: q.z, kijk: Math.atan2(-q.dx, -q.dz) };
  }
  stop() {
    this.fase = 'uit';
    this.L = [];
    this.beeld?.stop();
  }
  /** hoogte van een schans op deze plek, 0 als er geen is */
  schans(x, z) {
    if (!this.aan) return 0;
    for (const q of this.schansen) {
      const dx = x - q.x,
        dz = z - q.z,
        lang = dx * q.dx + dz * q.dz,
        opzij = dz * q.dx - dx * q.dz;
      if (lang < 0 || lang > SCHANS.lang || Math.abs(opzij) > SCHANS.breed / 2) continue;
      // onderaan loopt hij vloeiend op
      const f = lang / SCHANS.lang;
      return SCHANS.hoog * f * Math.min(1, 0.35 + f * 1.6);
    }
    return 0;
  }
  /** tegen een tegenstander aan: allebei een zet, maar je blijft rijden. Geeft de klap door aan je auto. */
  duw(dt, auto) {
    const { jij } = this;
    if (jij.naast) return;
    for (const a of this.L) {
      const ds = a.s - jij.s,
        d = a.o - jij.o;
      if (Math.abs(ds) > MAAT[0] || Math.abs(d) > MAAT[1] || (auto.hoog || 0) > 1.1) {
        a.tegen = false;
        continue;
      }
      const achter = MAAT[0] - Math.abs(ds),
        zij = MAAT[1] - Math.abs(d),
        kant = Math.sign(d) || 1,
        dv = jij.v - a.v;
      let v = 0,
        opzij = 0;
      if (zij < achter * 0.6) {
        // zij aan zij
        a.vo = (a.vo || 0) + kant * 14 * dt;
        a.o += kant * Math.min(zij, 3 * dt);
        opzij = -kant * 16 * dt;
      } else {
        // van achteren: de voorste krijgt vaart, de achterste raakt die kwijt
        if (ds > 0 === dv > 0) {
          a.v += dv * 0.7;
          v = -dv * 0.35;
        }
        a.s += (Math.sign(ds) || 1) * Math.min(achter, 6 * dt);
      }
      this.op.duw?.(v, opzij, a.tegen ? 0 : Math.min(1, Math.abs(dv) / 14 + 0.15));
      a.tegen = true;
    }
  }
  /** een beeld verder; auto = {x, z, kijk, v, gas, hoog} van de speler */
  tik(dt, auto) {
    if (!this.aan) return;
    if (this.fase === 'aftellen') {
      this.tel -= dt;
      const n = Math.max(0, Math.ceil(this.tel));
      if (n !== this.geteld || !n) this.op.tel?.((this.geteld = n));
      if (!n) this.fase = 'race';
      this.beeld?.tik(dt, this, auto);
      return;
    }
    this.tijd += dt;
    this.rondeT += dt;
    this.volg(dt, auto);
    if (!this.aan) return;
    inStappen(dt, (h) => {
      for (const a of this.L) this.stuur(a, h);
    });
    this.duw(dt, auto);
    for (const a of this.L) this.zet(a, dt);
    const p = 1 + this.L.filter((a) => (a.klaar ? 1 : a.s > this.jij.s)).length;
    if (p !== this.plaats) {
      const oud = this.plaats;
      this.plaats = p;
      this.op.plaats?.(p, oud);
    }
    this.beeld?.tik(dt, this, auto);
  }
  /** waar de speler op de baan is; wie afsnijdt of vaststaat, gaat terug naar waar hij was */
  volg(dt, auto) {
    const { B, jij } = this,
      [s, o, ver] = B.bij(auto.x, auto.z, jij.s),
      op = ver < NAAST;
    if (op) {
      jij.s = s;
      jij.o = o;
    }
    jij.v = auto.v;
    const q = B.op(jij.s),
      mee = -Math.sin(auto.kijk) * q.dx - Math.cos(auto.kijk) * q.dz;
    jij.naast = op ? 0 : jij.naast + dt;
    // niet de teller telt, maar of je echt vooruitkomt
    const weg = Math.hypot(auto.x - (jij.x ?? auto.x - 9), auto.z - (jij.z ?? auto.z));
    jij.x = auto.x;
    jij.z = auto.z;
    jij.stil = weg < 1.2 * dt && auto.gas ? jij.stil + dt : Math.max(0, jij.stil - dt * 2);
    jij.om = mee < -0.3 && auto.v > 3 ? jij.om + dt : 0;
    if (jij.om > 1.2) {
      jij.om = -2;
      this.op.verkeerd?.();
    }
    if (jij.naast > TERUG || jij.stil > TERUG) {
      jij.naast = jij.stil = 0;
      this.op.terug?.(this.vrij(jij.s));
    }
    if (B.rond && jij.s >= B.lang * this.ronde && this.ronde <= this.ronden) {
      this.beste = Math.min(this.beste, this.rondeT);
      const t = this.rondeT;
      this.rondeT = 0;
      this.ronde++;
      if (this.ronde <= this.ronden) this.op.ronde?.(this.ronde, t);
    }
    if (jij.s >= this.eind) this.klaar();
  }
  /** een plek op de baan waar geen tegenstander staat, op de snelste lijn */
  vrij(s) {
    for (let d = 0; d < 40; d += 5)
      if (!this.L.some((a) => Math.abs(a.s - s + d) < 7)) return this.startplek(s - d, this.B.op(s - d).o);
    return this.startplek(s, this.B.op(s).o);
  }
  stuur(a, dt) {
    const { B, jij } = this,
      q = B.op(a.s);
    // wie ver voor ligt doet het rustiger aan, wie achterop raakt zet aan
    const gat = a.s - jij.s,
      band = klem(1 - gat / 900, 0.86, 1.12);
    let wil = q.v * a.kunde * band,
      o = q.o + a.baan;
    if (a.klaar) wil = B.rond ? 14 : klem((B.lang - 8 - a.s) * 0.6, 0, 20);
    // iemand voor me: erlangs aan de kant met de meeste ruimte, en anders afremmen
    let voor = null;
    for (const b of [jij, ...this.L]) {
      if (b === a) continue;
      const d = b.s - a.s;
      if (d <= 0.5 || d > 9 + a.v * 0.9 || Math.abs(b.o - a.o) > 2.3) continue;
      if (!voor || d < voor.d) voor = { d, b };
    }
    if (voor && voor.b.v < wil) {
      const { b, d } = voor,
        links = b.o - 2.3 - q.links,
        rechts = q.rechts - b.o - 2.3;
      if (Math.max(links, rechts) > 0) o = links > rechts ? b.o - 2.4 : b.o + 2.4;
      if (Math.abs(b.o - a.o) < 1.95) wil = Math.min(wil, b.v + (d - MAAT[0] - 1.6) * 1.4);
    }
    // schansen laten ze links liggen
    for (const c of this.schansen) {
      let d = c.s - a.s;
      if (B.rond) d = ((d % B.lang) + B.lang) % B.lang;
      if (d > B.lang - SCHANS.lang - 3) d = 0;
      if (d < 45) o = c.o > 0 ? Math.min(o, c.o - SCHANS.breed / 2 - 1.15) : Math.max(o, c.o + SCHANS.breed / 2 + 1.15);
    }
    // ook alvast binnen de ruimte van zo meteen blijven
    const straks = B.op(a.s + a.v * 0.6);
    o = klem(klem(o, q.links, q.rechts), straks.links, straks.rechts);
    const oud = a.v,
      trek = TREK * klem(1.15 - a.v / 75, 0.25, 1);
    a.v = Math.max(0, a.v + klem((wil - a.v) * 3, -13, trek) * dt);
    a.rem = a.v < oud - 2 * dt ? 1 : 0;
    // opzij gaat vloeiend, en niet als hij stilstaat
    a.vo = (a.vo || 0) + (klem((o - a.o) * 1.8, -3.4, 3.4) * Math.min(1, a.v / 6) - (a.vo || 0)) * naar(dt, 5);
    a.o += a.vo * dt;
    a.o += (klem(a.o, q.links, q.rechts) - a.o) * naar(dt, 8);
    // de binnenbocht is korter dan het midden van de weg
    a.s += (a.v * dt) / klem(1 - a.o * q.krom, 0.7, 1.4);
    if (!a.klaar && a.s >= this.eind) a.klaar = this.tijd;
  }
  zet(a, dt) {
    const q = this.B.op(a.s, a.o),
      wil = Math.atan2(-q.dx, -q.dz) - Math.atan2(a.vo || 0, Math.max(a.v, 4));
    a.x = q.x;
    a.z = q.z;
    const d = ((((wil - a.kijk + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI;
    a.kijk = dt ? a.kijk + d * naar(dt, 14) : wil;
  }
  klaar() {
    const { n, tijd, L } = this,
      plaats = 1 + L.filter((a) => a.klaar).length,
      uitslag = {
        n,
        tegen: L.map((a) => a.klaar),
        plaats,
        aantal: L.length + 1,
        tijd,
        ronde: this.B.rond ? this.beste : 0,
        sterren: sterren(plaats),
      };
    this.stop();
    this.op.klaar?.(uitslag);
  }
}
