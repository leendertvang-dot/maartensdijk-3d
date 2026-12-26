// Racen over de weg, met de auto, trekker of fiets: tegenstanders, ronden, plaats, tijd en schansen. Weet niets van beeld, knoppen of geluid.
import { BANEN, Baan } from './racebaan.js';
import { inStappen } from './stappen.js';

const klem = (v, a, b) => Math.max(a, Math.min(b, v)),
  naar = (dt, k) => 1 - Math.exp(-dt * k),
  AFTEL = 3,
  NAAST = 11, // zo ver van de baan telt het niet meer als meerijden
  TOETER = [0.7, 7], // na zoveel seconden achter jou toetert er een, en daarna even niemand
  TERUG = 2.6; // na zoveel seconden naast de baan of vast word je teruggezet
export const SCHANS = { lang: 8, breed: 3, hoog: 1.5 };
/** de auto tijdens een race: meer grip en trek, en de handrem laat je glijden zonder veel vaart te verliezen */
export const RACEAUTO = {
  soepel: true, // rijdt met raceauto.js
  durf: 1.12, // met rijhulp zoveel harder door de bocht dan de tegenstanders durven
  top: 62,
  trek: [11.5, 10, 8.2, 6.6, 5.2, 4],
  greep: { weg: 24, los: 17, gras: 15 },
  stroef: { weg: 0.14, los: 0.9, gras: 1.8 },
  schuin: 0.1,
};
/** de trekker is opgevoerd, anders duurt een parcours te lang */
export const RACETREKKER = {
  top: 20,
  trek: [4.4, 4, 3.4, 2.8],
  versn: [5, 10, 15, 21],
  greep: { weg: 9.5, los: 7, gras: 7 },
  schuin: 0.1,
  klap: 0.15,
};
export const sterren = (plaats) => Math.max(0, 4 - plaats);

export class Race {
  /**
   * op = seintjes: tel(n), ronde(n, tijd), plaats(nieuw, oud), terug(plek), verkeerd(), duw(v, opzij, klap), klaar(uitslag).
   * vast(x, z) = staat er iets; beeld = racebeeld.js, mag ontbreken. dek() = rijdek.js en verkeer() = wat er op de A27
   * rijdt, alleen nodig voor een race daarover
   */
  constructor(op = {}, vast, beeld = null, { dek = null, verkeer = null } = {}) {
    Object.assign(this, { op, vast, beeld, dek, verkeer });
    this.V = []; // het verkeer waar de tegenstanders omheen moeten
    this.fase = 'uit'; // uit, aftellen, race
    this.mild = false; // kinderstand: wie voor je ligt, wacht een beetje op je
    this.banen = [];
    this.L = [];
  }
  get aan() {
    return this.fase !== 'uit';
  }
  baan(n, wegen) {
    return (this.banen[n] ||= new Baan(wegen, BANEN[n], this.vast, this.dek?.()));
  }
  /**
   * begint op baan n met zoveel tegenstanders; geeft waar je auto staat.
   * samen = race via internet: { plek, tel(), anderen() }, zie Samenspel. Dan zijn er geen tegenstanders van de computer.
   */
  begin(n, wegen, tegen = 5, samen = null) {
    const B = (this.B = this.baan(n, wegen)),
      { wat, wie } = B;
    this.n = n;
    this.samen = samen;
    this.wie = wie;
    this.V = [];
    this.toeterT = 0;
    this.ronden = wat.ronden;
    this.schansen = wat.schans.map(([deel, kant]) => {
      const s = deel * B.lang,
        q = B.op(s),
        o = kant > 0 ? q.rechts - 0.4 : q.links + 0.4;
      return { ...B.op(s, o), s, o };
    });
    const eerste = B.rond ? -6 : 14 + wie.rij * Math.ceil((tegen + 1) / 2);
    this.streep = B.rond ? 0 : eerste + 6;
    this.eind = B.rond ? B.lang * wat.ronden : B.lang - 24;
    const rij = (i) => {
      const s = eerste - wie.rij * Math.floor(i / 2) - (i % 2) * wie.rij * 0.35,
        q = B.op(s);
      return { s, o: klem(i % 2 ? wie.zij : -wie.zij, q.links, q.rechts) };
    };
    // de snelste vooraan, jij achteraan
    this.L = Array.from({ length: samen ? 0 : tegen }, (_, i) => ({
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
    const j = rij(samen ? samen.plek : tegen);
    this.jij = { ...j, v: 0, naast: 0, stil: 0, om: 0, klaar: 0, zuig: false };
    this.tel = samen ? null : AFTEL;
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
    return { x: q.x, y: q.y, z: q.z, kijk: Math.atan2(-q.dx, -q.dz) };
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
    const { jij } = this,
      MAAT = this.wie.maat;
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
      if (this.samen) {
        this.tel = this.samen.tel();
        this.L = this.samen.anderen();
        // nog aan het wachten, of het duurt nog even
        if (this.tel === null || this.tel > AFTEL) return this.beeld?.tik(dt, this, auto);
      } else this.tel -= dt;
      const n = Math.max(0, Math.ceil(this.tel));
      if (n !== this.geteld || !n) this.op.tel?.((this.geteld = n));
      if (!n) this.fase = 'race';
      this.beeld?.tik(dt, this, auto);
      return;
    }
    // samen loopt de tijd op de klok, ook als het beeld even stilstaat
    const erbij = this.samen ? Math.max(0, -this.samen.tel() - this.tijd) : dt;
    this.tijd += erbij;
    this.rondeT += erbij;
    if (this.samen) this.L = this.samen.anderen();
    this.volg(dt, auto);
    if (!this.aan) return;
    const { jij } = this;
    if (this.samen) {
      this.rangorde();
      return this.beeld?.tik(dt, this, auto);
    }
    this.kijkUit(dt);
    // vlak achter een ander heb je minder wind
    jij.zuig = this.L.some((a) => a.s - jij.s > 1 && a.s - jij.s < 7 && Math.abs(a.o - jij.o) < 1.1);
    inStappen(dt, (h) => {
      for (const a of this.L) this.stuur(a, h);
    });
    this.duw(dt, auto);
    for (const a of this.L) this.zet(a, dt);
    this.rangorde();
    this.beeld?.tik(dt, this, auto);
  }
  /**
   * rijhulp voor deze plek: grens = zo hard kun je hier met de bocht die eraan komt, stuur = de kant van de baan op (1 is
   * rechts). Je rijdt nog steeds zelf: de hulp remt op tijd en geeft het stuur een duwtje.
   */
  hulp({ x, z, kijk, v }) {
    const { B, jij } = this;
    if (this.fase !== 'race' || jij.naast) return null;
    const hier = B.op(jij.s),
      straks = B.op(jij.s + v * 0.3),
      ver = jij.s + 6 + v * 0.3,
      d = B.op(ver),
      // blijf aan de kant waar je zelf rijdt, maar wel op de weg
      p = B.op(ver, klem(B.wat.a27 ? jij.o : jij.o * 0.5 + d.o * 0.5, d.links, d.rechts)),
      e = Math.atan2(-(p.x - x), -(p.z - z)) - kijk;
    return {
      grens: Math.min(hier.v, straks.v) * 1.02,
      stuur: klem(Math.atan2(Math.sin(e), Math.cos(e)) * -3, -1, 1),
    };
  }
  /**
   * voor raceauto.js: waar de baan heen gaat, hoe ver je uit het midden zit (o), hoe hard je hooguit naar links en naar rechts mag
   * om binnen de randen te blijven (m/s), en in = naar het midden toe
   */
  leid() {
    if (this.fase !== 'race') return null;
    const { B, jij } = this,
      { o } = jij,
      v = Math.max(jij.v, 6),
      hier = B.op(jij.s),
      q = B.op(jij.s + v * 0.1);
    let links = -99,
      rechts = 99;
    // een versmalling zie je zo op tijd aankomen
    for (const t of [0.25, 0.4, 0.6, 0.85, 1.15]) {
      const r = B.op(jij.s + v * t);
      // een handbreed van de rand af, als de ruimte er is
      const ruim = klem((r.rechts - r.links - 0.4) / 2, 0, 0.3);
      links = Math.max(links, (r.links + ruim - o) / t);
      rechts = Math.min(rechts, (r.rechts - ruim - o) / t);
    }
    if (links > rechts) links = rechts = (links + rechts) / 2;
    const k = Math.sign((hier.links + hier.rechts) / 2 - o) || 1,
      naast = o < hier.links - 0.2 || o > hier.rechts + 0.2;
    return { dx: q.dx, dz: q.dz, krom: q.krom, o, links, rechts, naast, in: [-hier.dz * k, hier.dx * k] };
  }
  /** zo ver ben je, voor de anderen */
  get ver() {
    return this.jij.s;
  }
  rangorde() {
    const p = 1 + this.L.filter((a) => (a.klaar ? 1 : a.s > this.jij.s)).length;
    if (p !== this.plaats) {
      const oud = this.plaats;
      this.plaats = p;
      this.op.plaats?.(p, oud);
    }
  }
  /** het verkeer op de A27 in de buurt van de tegenstanders, in meters langs en naast de baan */
  kijkUit(dt) {
    const { B, V } = this;
    if (!B.wat.a27 || !this.verkeer) return;
    // tien keer per seconde opzoeken is genoeg, daartussen rijdt iedereen gewoon door
    for (const c of V) c.s += c.v * dt;
    if ((this.keek = (this.keek || 0) - dt) > 0) return;
    this.keek = 0.1;
    V.length = 0;
    for (const c of this.verkeer()) {
      let dicht = null;
      for (const a of [this.jij, ...this.L]) {
        if (a.x === undefined) continue;
        const dx = c.x - a.x,
          dz = c.z - a.z;
        if (Math.abs(dx) + Math.abs(dz) < 260 && (!dicht || Math.abs(dx) + Math.abs(dz) < dicht.d))
          dicht = { d: Math.abs(dx) + Math.abs(dz), a, dx, dz };
      }
      if (!dicht) continue;
      const q = B.op(dicht.a.s),
        [s, o, ver] = B.bij(c.x, c.z, dicht.a.s + dicht.dx * q.dx + dicht.dz * q.dz, 24, 24);
      // wie aan de overkant rijdt telt niet
      if (ver < 9) V.push({ s: s - (c.vracht ? 5.2 : 0), o, v: c.v, half: c.vracht ? 8.2 : 2.2 });
    }
  }
  /** op de snelweg: de vrijste plek naast elkaar kiezen, zo dicht mogelijk bij waar hij al rijdt */
  strook(a, wens, q) {
    if (a.keuzeT > this.tijd) return a.keuze;
    let beste = null;
    for (let o = q.links; o <= q.rechts; o += 0.5) {
      let kost = Math.abs(o - a.o) * 0.5 + Math.abs(o - wens) * 0.2;
      for (const b of [this.jij, ...this.L, ...this.V]) {
        if (b === a) continue;
        const half = (b.half || 2.2) + 2.2,
          d = b.s - a.s,
          naast = Math.abs(b.o - o);
        // niet dwars door wie er naast je rijdt
        if (Math.abs(d) < half && (b.o - a.o) * (b.o - o) < 0) kost += 25;
        if (naast > 2.5 || d < -half - 3) continue;
        // hoe snel ben ik daar, als ik niet uitwijk
        const tijd = Math.max(0, d - half) / Math.max(1, a.v - b.v);
        if (d > half && (b.v > a.v + 1 || tijd > 5)) continue;
        kost += (12 / (0.6 + tijd)) * (1.2 - naast / 2.6);
      }
      if (!beste || kost < beste[0]) beste = [kost, o];
    }
    a.keuzeT = this.tijd + 0.1;
    return (a.keuze = beste ? beste[1] : wens);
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
    jij.gang = (jij.gang ?? 9) + (weg / Math.max(dt, 1e-3) - (jij.gang ?? 9)) * naar(dt, 8);
    const vast = this.wie.vast ? jij.gang < 2.5 : weg < 1.2 * dt;
    jij.stil = vast && auto.gas ? jij.stil + dt : Math.max(0, jij.stil - dt * 2);
    jij.om = mee < -0.3 && auto.v > 3 ? jij.om + dt : 0;
    if (jij.om > 1.2) {
      jij.om = -2;
      this.op.verkeerd?.();
    }
    if (jij.naast > TERUG || jij.stil > (this.wie.vast || TERUG)) {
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
    const { B, jij, wie } = this,
      [lang, breed] = wie.maat,
      naast = breed + 0.45,
      q = B.op(a.s);
    // wie ver voor ligt doet het rustiger aan, wie achterop raakt zet aan
    const gat = a.s - jij.s,
      band = this.mild ? klem(0.92 - gat / 200, 0.6, 1) : klem(1 - gat / 900, 0.86, 1.12);
    let wil = q.v * a.kunde * band,
      o = q.o + a.baan;
    if (a.klaar) wil = B.rond ? 14 : klem((B.lang - 8 - a.s) * 0.6, 0, 20);
    // iemand voor me: erlangs aan de kant met de meeste ruimte, en anders afremmen
    let voor = null;
    if (B.wat.a27) o = this.strook(a, o, q);
    for (const b of [jij, ...this.L, ...this.V]) {
      if (b === a) continue;
      const d = b.s - a.s - (b.half ? b.half - lang / 2 : 0);
      if (d <= 0.5 || d > 9 + a.v * 0.9 || Math.abs(b.o - a.o) > naast) continue;
      if (!voor || d < voor.d) voor = { d, b };
    }
    // jij rijdt in de weg
    a.wacht = voor?.b === jij && voor.d < 8 + a.v * 0.3 && jij.v < wil - 2 && a.v > 3 ? (a.wacht || 0) + dt : 0;
    if (a.wacht > TOETER[0] && this.tijd > this.toeterT) {
      this.toeterT = this.tijd + TOETER[1];
      a.toetert = this.tijd + 0.5;
    }
    if (voor && voor.b.v < wil) {
      const { b, d } = voor,
        links = b.o - naast - q.links,
        rechts = q.rechts - b.o - naast;
      if (!B.wat.a27 && Math.max(links, rechts) > 0) o = links > rechts ? b.o - naast - 0.1 : b.o + naast + 0.1;
      if (Math.abs(b.o - a.o) < breed + 0.1) wil = Math.min(wil, b.v + (d - lang * 1.37) * 1.4);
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
      opzij = B.wat.a27 ? 5 : 3.4,
      trek = wie.trek * klem(1.15 - a.v / (wie.top * 1.25), 0.25, 1);
    a.v = Math.max(0, a.v + klem((wil - a.v) * 3, -13, trek) * dt);
    a.rem = a.v < oud - 2 * dt ? 1 : 0;
    // opzij gaat vloeiend, en niet als hij stilstaat
    a.vo = (a.vo || 0) + (klem((o - a.o) * 1.8, -opzij, opzij) * Math.min(1, a.v / 6) - (a.vo || 0)) * naar(dt, 5);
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
    a.y = q.y;
    a.z = q.z;
    const d = ((((wil - a.kijk + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI;
    a.kijk = dt ? a.kijk + d * naar(dt, 14) : wil;
  }
  klaar() {
    const { n, tijd, L } = this,
      plaats = 1 + L.filter((a) => a.klaar && a.klaar < tijd + 1e-6).length,
      uitslag = {
        n,
        tegen: L.map((a) => a.klaar),
        plaats,
        aantal: L.length + 1,
        tijd,
        ronde: this.B.rond ? this.beste : 0,
        sterren: sterren(plaats),
        samen: !!this.samen,
      };
    this.stop();
    this.op.klaar?.(uitslag);
  }
}
