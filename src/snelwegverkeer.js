// Het rijgedrag op de A27: afstand houden, inhalen, rechts houden en bij een afslag eraf, de kruising over en er weer op.
// Weet niets van beeld: snelweg.js tekent wat hier rijdt.
import { volg, Lijn } from './weg.js';
import { RIT } from './rijdek.js';

/** rijstroken vanaf de middenberm: midden van elke strook in meters, met de snelheid van wie daar thuishoort */
export const STROOK = [
  [2.75, 32.5],
  [6.25, 29.5],
  [9.75, 24.5],
];
const RECHTS = STROOK[2][0] - 7.25, // midden van de rechter strook, vanuit het midden van de rijbaan
  WISSEL = 3, // zo lang duurt van strook wisselen, in seconden
  KRUISING = 9, // zo hard rijdt wie bij een afslag de kruising over gaat
  KANS = 0.2, // welk deel van de auto's een afslag neemt die hij tegenkomt
  glad = (t) => t * t * (3 - 2 * t),
  neus = (a) => (a.vracht ? 3.2 : 2.2),
  staart = (a) => (a.vracht ? 13.5 : 2.2);

export class Snelwegverkeer {
  constructor(dek) {
    this.dek = dek;
    this.lijn = dek.lijnen();
    let zaad = 7;
    const r = () => ((zaad = (zaad * 16807) % 2147483647) % 10007) / 10007;
    this.A = [];
    this.lijn.forEach((l, b) =>
      STROOK.forEach(([q, v], k) => {
        // iedereen begint op zijn eigen strook; de tussenruimte verschilt
        for (let s = r() * 60; s < l.lang - 30; s += (k === 0 ? 70 : 52) + r() * r() * 420)
          this.A.push({
            l,
            b,
            k,
            q,
            s,
            v: v * (b ? 1 : 0.985),
            wens: v * (b ? 1 : 0.985),
            wacht: 0,
            vracht: k === 2 && r() < 0.32,
            soort: [0, 1, 2, 0, 1, 3][Math.floor(r() * 6)],
            lak: Math.floor(r() * 12),
          });
      }),
    );
    // een eigen rij toevalsgetallen voor wat onderweg beslist wordt
    let lot = 12345;
    this.toeval = () => ((lot = (lot * 16807) % 2147483647) % 10007) / 10007;
    for (const a of this.A)
      Object.assign(a, {
        baan: a.k, // de strook waar hij op rijdt of heen gaat
        van: null, // de strook die hij aan het verlaten is
        p: 1, // hoe ver hij is met wisselen
        q0: a.q,
        dwars: 0,
        rust: this.toeval() * 8,
        denk: this.toeval() * 0.5,
        volgt: 0,
        af: null, // de afslag die hij van plan is te nemen
        rit: null, // en waar hij daar rijdt
        s0: a.s,
      });
    this.opBaan = [0, 1].map((b) => this.A.filter((a) => a.b === b));
    this.uit = this.afslagen();
    this.tel = { wissel: 0, eraf: 0, erop: 0 };
    this.kop = { gat: 0, v: 0 };
    this.h = {};
    this.vanouds = false;
  }
  /**
   * Aan: iedereen terug op zijn eigen strook en snelheid, en niemand wisselt of slaat af. Voor de race over de A27:
   * de tegenstanders rekenen erop dat het verkeer zijn strook houdt.
   */
  alsVanouds(aan) {
    this.vanouds = aan;
    if (!aan) return;
    for (const u of this.uit) u.auto.length = 0;
    for (const a of this.A)
      Object.assign(a, {
        s: a.s0,
        v: a.wens,
        q: STROOK[a.k][0],
        baan: a.k,
        van: null,
        p: 1,
        dwars: 0,
        volgt: 0,
        af: null,
        rit: null,
      });
    this.opBaan = [0, 1].map((b) => this.A.filter((a) => a.b === b));
  }
  /** afritten waar je bovenaan rechtdoor de oprit weer op kunt */
  afslagen() {
    const uit = [];
    for (const af of this.dek.S) {
      if (af.s !== RIT || af.op !== 0) continue;
      const op = this.dek.S.find((q) => q.s === RIT && q.n === af.n && q.baan === af.baan && q.op === 1);
      if (!op) continue;
      const hoek = (p, q) => Math.atan2(q[1] - p[1], q[0] - p[0]),
        n = af.P.length;
      // een scherpe knik boven aan de afrit rijdt niemand vloeiend: die slaan we over
      if (Math.cos(hoek(af.P[n - 4], af.P[n - 1]) - hoek(op.P[0], op.P[3])) < 0.5) continue;
      const l = this.lijn[af.baan];
      uit.push({
        naam: `${af.n}/${af.baan}`,
        b: af.baan,
        weg: new Lijn([...af.P, ...op.P], 4, 4),
        knik: af.lang, // hier ligt de kruising
        begin: l.bij(af.P[0][0], af.P[0][1])[0],
        eind: l.bij(op.P[op.P.length - 1][0], op.P[op.P.length - 1][1])[0],
        auto: [],
      });
    }
    return uit;
  }
  /** jij = {x, z, vx, vz, maat, h}: wie achter je rijdt, remt. oog = waar de camera is */
  tik(dt, jij, oog) {
    if (dt > 0) this.rijden(dt, jij);
    for (const a of this.A) {
      this.plaats(a, dt);
      a.d = Math.hypot(a.x - oog.x, a.z - oog.z);
    }
  }
  rijden(dt, jij) {
    const speler = this.speler(jij);
    for (const L of this.opBaan) {
      L.sort((p, q) => p.s - q.s);
      for (let i = 0; i < L.length; i++) {
        const a = L[i];
        if (a.rit) continue; // die is aan het invoegen, zie hieronder
        a.rust -= dt;
        if ((a.denk -= dt) <= 0) {
          a.denk = 0.35 + this.toeval() * 0.2;
          this.beslis(L, i, a, speler);
        }
        this.volgen(L, i, a, dt, speler);
      }
    }
    for (const u of this.uit) this.opRit(u, dt, jij, speler);
    for (const a of this.A) if (!a.rit) this.verder(a, dt);
  }
  /** waar rij jij op de rijbaan, als je er rijdt */
  speler(jij) {
    const p = jij && this.dek.op(jij.x, jij.z, jij.h),
      b = p ? this.dek.banen.indexOf(p.q) : -1;
    if (b < 0) return null;
    const l = this.lijn[b],
      [s, o] = l.bij(jij.x, jij.z),
      u = l.op(s);
    return { b, s, q: o + u.b, v: jij.vx * u.dx + jij.vz * u.dz, half: jij.maat[0] / 2, breed: jij.maat[1] / 2 };
  }
  raakt(speler, q) {
    return Math.abs(speler.q - q) < 1.1 + speler.breed;
  }
  /** de eerste voor auto i op deze strook */
  voor(L, i, baan) {
    for (let n = 1; n < L.length; n++) {
      const c = L[(i + n) % L.length];
      if (c.baan === baan || c.van === baan) return c;
    }
    return null;
  }
  /** en de eerste achter hem */
  achter(L, i, baan) {
    for (let n = 1; n < L.length; n++) {
      const c = L[(i - n + L.length) % L.length];
      if (c.baan === baan || c.van === baan) return c;
    }
    return null;
  }
  /** vrije ruimte van de neus van a tot de achterkant van w, die voor hem rijdt */
  gat(a, w) {
    const lang = a.l.lang;
    return ((w.s - a.s + lang) % lang) - neus(a) - staart(w);
  }
  veilig(L, i, a, baan, speler) {
    const w = this.voor(L, i, baan),
      h = this.achter(L, i, baan);
    if (w && this.gat(a, w) < 6 + a.v * 0.5 + Math.max(0, a.v - w.v) * 3) return false;
    if (h && this.gat(h, a) < 6 + h.v * 0.5 + Math.max(0, h.v - a.v) * 3) return false;
    if (speler && speler.b === a.b && this.raakt(speler, STROOK[baan][0])) {
      const d = speler.s - a.s,
        vrij = Math.abs(d) - speler.half - 2.2;
      if (d >= 0 ? vrij < 10 + Math.max(0, a.v - speler.v) * 3 : vrij < 15 + Math.max(0, speler.v - a.v) * 3)
        return false;
    }
    return true;
  }
  wissel(a, baan) {
    a.van = a.baan;
    a.baan = baan;
    a.q0 = a.q;
    a.p = 0;
    a.rust = WISSEL + 3 + this.toeval() * 4;
    this.tel.wissel++;
  }
  /** naar links om in te halen, anders zo ver mogelijk naar rechts */
  beslis(L, i, a, speler) {
    if (this.vanouds || a.vracht || a.p < 1 || a.rust > 0) return;
    if (a.af) {
      // voor de afslag eerst naar de rechter strook
      if (a.baan < 2 && this.veilig(L, i, a, a.baan + 1, speler)) this.wissel(a, a.baan + 1);
      return;
    }
    const w = this.voor(L, i, a.baan);
    let gat = 1e9,
      v = 0;
    if (w && w.v < a.wens - 1) [gat, v] = [this.gat(a, w), w.v];
    if (speler && speler.b === a.b && this.raakt(speler, STROOK[a.baan][0])) {
      const d = speler.s - a.s - 2.2 - speler.half;
      if (d > -4 && d < gat && d < 200 && speler.v < a.wens - 1) {
        // achter wie stilstaat stopt hij; langs wie langzaam rijdt gaat hij na een paar tellen
        if (speler.v < 3 || a.volgt < 3) return;
        [gat, v] = [d, speler.v];
      }
    }
    if (gat < Math.max(0, a.wens - v) * 6 + a.v + 10) {
      // er moet ruimte zijn om weg te komen, en links moet het opschieten
      if (a.baan === 0 || gat < Math.max(8, (a.v - v) * 2.2 + 8, v < 2 ? 20 : 0)) return;
      if (!this.veilig(L, i, a, a.baan - 1, speler)) return;
      const l = this.voor(L, i, a.baan - 1);
      if (!l || l.v > v + 1 || this.gat(a, l) > gat + 25) this.wissel(a, a.baan - 1);
      return;
    }
    if (a.baan === 2) return;
    const r = this.voor(L, i, a.baan + 1);
    if (r && r.v < a.wens - 1 && this.gat(a, r) < (a.wens - r.v) * 12 + 50) return;
    if (speler && speler.b === a.b && this.raakt(speler, STROOK[a.baan + 1][0])) {
      const d = speler.s - a.s;
      if (d > 0 && d < Math.max(0, a.wens - speler.v) * 12 + 50) return;
    }
    if (this.veilig(L, i, a, a.baan + 1, speler)) this.wissel(a, a.baan + 1);
  }
  /** afstand houden tot wie voor je rijdt, op elke strook waar je op zit */
  volgen(L, i, a, dt, speler) {
    const kop = this.kop;
    let er = false;
    const neem = (gat, v) => {
      if (gat >= 160 || (er && gat >= kop.gat)) return;
      er = true;
      kop.gat = gat;
      kop.v = v;
    };
    // wie even hard wil als jij of harder, houdt je niet op
    let w = this.voor(L, i, a.baan);
    if (w && w.v < a.wens - 0.3) neem(this.gat(a, w), w.v);
    if (a.van !== null) {
      w = this.voor(L, i, a.van);
      if (w && w.v < a.wens - 0.3) neem(this.gat(a, w), w.v);
    }
    if (speler && speler.b === a.b && (this.raakt(speler, a.q) || (a.p < 1 && this.raakt(speler, STROOK[a.baan][0])))) {
      const d = speler.s - a.s;
      if (d > 0 && d < 160) neem(d - neus(a) - speler.half, Math.max(0, speler.v));
    }
    a.volgt = er ? a.volgt + dt : 0;
    if (er || a.v < a.wens - 0.02) {
      volg(a, er ? kop : null, dt, a.wens, 1.6, 8);
      if (!er && a.v > a.wens - 0.4) a.v = a.wens;
    } else a.rem = 0;
  }
  /** opzij naar de nieuwe strook, vooruit, en zo nodig de afrit op */
  verder(a, dt) {
    a.dwars = 0;
    if (a.p < 1) {
      a.p = Math.min(1, a.p + (dt / WISSEL) * Math.min(1, a.v / 8)); // stil schuif je niet opzij
      const q = a.q0 + (STROOK[a.baan][0] - a.q0) * glad(a.p);
      a.dwars = (q - a.q) / dt;
      a.q = q;
      if (a.van !== null && (a.p === 1 || Math.abs(q - STROOK[a.van][0]) > 2.2)) a.van = null;
    }
    const lang = a.l.lang;
    a.s = (a.s + a.v * dt) % lang;
    if (a.vracht || this.vanouds) return;
    for (const u of this.uit) {
      if (u.b !== a.b) continue;
      const tot = (u.begin - a.s + lang) % lang;
      if (!a.af && tot <= 500 && tot + a.v * dt > 500 && this.toeval() < KANS) a.af = u;
      if (a.af === u && tot > lang - 60) {
        a.af = null;
        if (a.baan === 2 && a.p === 1) this.eraf(a, u, lang - tot);
      }
    }
  }
  eraf(a, u, d) {
    a.rit = { u, d, m: 0, k: null, s: a.s };
    a.van = null;
    a.dwars = 0;
    this.opBaan[a.b].splice(this.opBaan[a.b].indexOf(a), 1);
    u.auto.push(a);
    this.tel.eraf++;
  }
  erop(a) {
    const { u, s, m } = a.rit;
    u.auto.splice(u.auto.indexOf(a), 1);
    if (!m) this.opBaan[a.b].push(a);
    a.rit = null;
    a.s = s;
    a.q = a.q0 = STROOK[2][0];
    a.baan = 2;
    a.p = 1;
    a.rust = 4;
    this.tel.erop++;
  }
  /** past hij nu tussen het verkeer op de rechter strook? s = hoe ver op de rijbaan */
  kanIn(a, s, speler) {
    const lang = a.l.lang,
      langs = (t) => ((((t - s) % lang) + lang * 1.5) % lang) - lang / 2;
    for (const c of this.opBaan[a.b]) {
      if (c === a || (c.baan !== 2 && c.van !== 2)) continue;
      const d = langs(c.s);
      if (d >= 0 ? d - 2.2 - staart(c) < 5 + Math.max(0, a.v - c.v) * 3 : -d - neus(c) - 2.2 < this.achterop(a, c))
        return false;
    }
    if (speler && speler.b === a.b && this.raakt(speler, STROOK[2][0])) {
      const d = langs(speler.s);
      if (d >= 0 ? d < 12 : -d - speler.half - 2.2 < this.achterop(a, speler)) return false;
    }
    return true;
  }
  /** zoveel ruimte moet er zijn voor wie achterop komt */
  achterop(a, c) {
    return 8 + c.v * 0.6 + Math.max(0, c.v - a.v) * 3;
  }
  /** de auto's op een afrit en oprit: afremmen, de kruising over, optrekken en invoegen */
  opRit(u, dt, jij, speler) {
    if (!u.auto.length) return;
    u.auto.sort((p, q) => q.rit.d - p.rit.d);
    // sta of rijd jij op deze op- of afrit?
    let jijOp = null;
    if (jij) {
      const [s, , ver] = u.weg.bij(jij.x, jij.z);
      if (ver < 3) {
        const p = u.weg.op(s, 0, this.h);
        if (Math.abs(p.y - (jij.h || 0)) < 1.5) jijOp = { s, v: jij.vx * p.dx + jij.vz * p.dz, half: jij.maat[0] / 2 };
      }
    }
    const L = this.opBaan[u.b],
      kop = this.kop;
    for (let i = 0; i < u.auto.length; i++) {
      const a = u.auto[i],
        r = a.rit,
        rest = u.weg.lang - r.d;
      let wens = Math.min(
          a.wens,
          Math.sqrt(KRUISING ** 2 + (r.d < u.knik ? 1.6 * (u.knik - r.d) : 2.4 * (r.d - u.knik))),
        ),
        er = false;
      const neem = (gat, v) => {
        if (gat >= 160 || (er && gat >= kop.gat)) return;
        er = true;
        kop.gat = gat;
        kop.v = v;
      };
      if (!r.m && rest < 200) {
        // invoegen op het stuk naast de snelweg, anders wachten voor het eind. Niemand dringt voor: wie achteraan staat
        // gaat pas als zijn voorganger bezig is, anders houden ze elkaar vast
        const vrij = !i || u.auto[i - 1].rit.m > 0;
        if (vrij && rest > a.v * 2.5 + 5 && this.kanIn(a, (u.eind - rest + a.l.lang) % a.l.lang, speler)) {
          r.m = 0.001;
          r.s = a.s = (u.eind - rest + a.l.lang) % a.l.lang;
          a.baan = 2;
          L.push(a);
          L.sort((p, q) => p.s - q.s);
        } else wens = Math.min(wens, Math.sqrt(Math.max(0, 3 * (rest - 30))));
      }
      if (i) neem(u.auto[i - 1].rit.d - r.d - 4.4, u.auto[i - 1].v);
      if (jijOp && jijOp.s > r.d) neem(jijOp.s - r.d - 2.2 - jijOp.half, Math.max(0, jijOp.v));
      if (r.m) {
        const w = this.voor(L, L.indexOf(a), 2);
        if (w && w !== a && w.v < a.wens - 0.3) neem(this.gat(a, w), w.v);
      }
      if (wens < 1) {
        a.v = Math.max(0, a.v - 5 * dt);
        a.rem = 1;
      } else volg(a, er ? kop : null, dt, wens, 1.6, 8);
      r.d += a.v * dt;
      if (r.m) r.m = Math.min(1, r.m + (dt / 2.5) * Math.min(1, a.v / 8));
    }
    for (const a of [...u.auto]) if (a.rit.m >= 1 || a.rit.d >= u.weg.lang - 1) this.erop(a);
  }
  /** waar staat hij in de wereld */
  plaats(a, dt) {
    const R = a.rit;
    let h, o, dwars;
    if (R) {
      h = R.u.weg.op(R.d, 0, this.h);
      // vlak na het begin en bij het invoegen schuift hij van en naar de rechter strook
      const f = R.d < 75 ? 1 - glad(Math.max(0, R.d) / 75) : R.m ? glad(Math.min(1, R.m)) : 0;
      o = 0;
      if (f > 0 || R.m) {
        const [s, opzij] = a.l.bij(h.x, h.z);
        o = (RECHTS - opzij) * f;
        if (R.m) R.s = a.s = s;
      }
      dwars = R.k === null || !dt ? 0 : (o - R.k) / dt;
      R.k = o;
    } else {
      h = a.l.op(a.s, 0, this.h);
      o = a.q - h.b;
      dwars = a.dwars;
    }
    a.x = h.x - h.dz * o;
    a.z = h.z + h.dx * o;
    a.y = h.y + 0.05;
    a.r = Math.atan2(-h.dz, h.dx) - Math.atan2(dwars, Math.max(a.v, 4));
  }
  /** meters tot de dichtstbijzijnde rijbaan, voor het geluid */
  afstand(x, z) {
    return Math.min(...this.lijn.map((l) => l.bij(x, z)[2]));
  }
}
