// Balen halen: ronde balen hooi en stro in het weiland en op het erf, die je met de kraan van de balenwagen laadt, vervoert
// en weer lost. Een baal blijft liggen waar hij terechtkomt en kan opnieuw mee. Het beeld van de balen zit in baalbeeld.js.
import * as T from 'three';
import { laadModel } from './voertuig.js';
import { Balenwagen, NR } from './balenwagen.js';
import { Baalbeeld } from './baalbeeld.js';
import { inStappen, LANGSTE } from './stappen.js';

const klem = (v, a, b) => Math.max(a, Math.min(b, v)),
  G = 9.81,
  STAP = 1 / 120,
  STROEF = { vloer: 0.1, grond: 0.19, zij: 0.7 }, // rollen over de planken, over het land, en opzij schuiven
  ERBIJ = 32, // zoveel balen van de pers kunnen er liggen; daarna wordt de oudste opnieuw gebruikt
  HOOG = 1.35, // zoveel tilt de kraan een baal op voordat hij opzij draait
  UITROL = 0.9, // wie zo langzaam rijdt, staat zo stil: dan wacht de kraan even
  NUMMER = { ligt: 0, rolt: 19, vloer: 19, kar: NR.wagen, klauw: NR.klauw }; // voor de bewegingsvector

/**
 * Een rol met straal r op afstand d boven een profiel van rechte stukken [[afstand, hoogte], ...]: hoe hoog zit zijn
 * midden, en hoe steil loopt dat daar? Buiten het profiel ligt hij op de grond.
 */
export function overProfiel(P, r, d, grond = 0) {
  let h = grond + r,
    helling = 0;
  const kies = (H, s) => {
    if (H > h) {
      h = H;
      helling = s;
    }
  };
  for (let i = 0; i < P.length; i++) {
    const [px, ph] = P[i],
      e = d - px;
    // op een hoek rust hij met zijn ronding
    if (Math.abs(e) < r * 0.995) {
      const q = Math.sqrt(r * r - e * e);
      kies(ph + q, -e / q);
    }
    if (i + 1 === P.length) break;
    const [qx, qh] = P[i + 1],
      s = (qh - ph) / (qx - px),
      c = 1 / Math.sqrt(1 + s * s),
      raakt = d + s * c * r;
    if (raakt >= px && raakt <= qx) kies(ph + (raakt - px) * s + r * c, s);
  }
  return [h, helling];
}

class Baal {
  /** kring = { ik, bezet }: met wie je samen balen haalt, zie samenbalen.js */
  constructor(i, [x, y, graden, laag, stro, groep], maat, grond, kring) {
    Object.assign(this, { i, maat, groep, stro: !!stro, kring });
    this.n = this.van = 0; // hoe vaak hij van zijn plek ging, en door wie het laatst
    this.kijk = (-graden * Math.PI) / 180; // hier rolt hij heen, de as ligt dwars
    this.rol = i * 1.7;
    this.grond = grond;
    this.laag = laag; // op de hoeveelste laag van een stapel
    this.p = new T.Vector3(x, 0, -y);
    this.q = new T.Quaternion();
    this.v = [0, 0];
    this.vak = -1;
    this.steunt = []; // balen die eronder liggen
    this.draagt = 0; // en hoeveel erop
    this.val = this.valV = 0; // hoogte boven de grond en vaart omlaag, als hij uit de pers valt
    this.vers = 0; // zo lang duwt de pers er nog niet tegen
    this.zet('ligt');
  }
  zet(waar) {
    if (this.waar === 'ligt' && waar !== 'ligt' && waar !== 'ver') {
      this.n++;
      this.van = this.kring.ik;
    }
    this.waar = waar;
    this.nr = NUMMER[waar] ?? 19;
    this.beweegt = waar !== 'ligt';
  }
  /** plek op de grond naar plek in beeld */
  leg(h = this.maat.straal + this.laag * this.maat.straal * 1.68) {
    this.p.y = this.grond + h;
    this.q.setFromEuler(EULER.set(this.rol, this.kijk, 0));
  }
}
const EULER = new T.Euler(0, 0, 0, 'YXZ');

export class Balen {
  /** op = { zeg(wat, n, over), geluid(wat, kracht, x, z) } */
  constructor(M, op = {}) {
    this.M = M;
    this.op = op;
    this.L = [];
    this.wagen = null;
    this.werktuigen = []; // maaier en hark, hangen soms in plaats van de wagen achter de trekker, zie maaiklus.js
    this.laadt = false; // de kraan gaat door tot er niets meer ligt of de kar vol is
    this.bezig = null; // baal die de kraan nu pakt of vasthoudt
    this.rest = 0;
    this.binnen = 0;
    this.gebracht = 0; // hoeveel jij er zelf thuisbracht
    this.bereik = 0;
    this.gerold = 0; // hoeveel balen er al van de wagen rolden
    this.kring = { ik: 0, bezet: new Map() }; // jouw nummer bij samen spelen, en balen waar een ander net naar reikt
    this.gasten = null; // de wagens van de anderen, zie gastwagen.js
    this.m4 = new T.Matrix4();
    this.schaal = new T.Vector3();
  }
  async laad() {
    const { M } = this,
      o = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' },
      [m, trekker, beeld] = await Promise.all([
        laadModel(M.L, 'balen'),
        laadModel(M.L, 'trekker'),
        M.L.beeld('balen.webp', M.klein),
      ]),
      h = beeld.height,
      delen = await Promise.all([
        createImageBitmap(beeld, 0, 0, h * 2, h, o),
        createImageBitmap(beeld, h * 2, 0, h, h, o),
      ]);
    return this.begin(m, trekker, new Baalbeeld(M, m.baal, delen, m.plekken.length + ERBIJ));
  }
  /** alles klaarzetten; beeld tekent de balen. Rekenen gaat ook zonder beeld, zie test/balen.mjs */
  begin(m, trekker, beeld) {
    const { M } = this;
    this.m = m;
    this.maat = m.baal;
    this.beeld = beeld;
    this.trekkermodel = trekker;
    this.leg();
    this.wagen = new Balenwagen(M, m, trekker);
    // wat rolt of op de wagen ligt, hoort bij de schaduw van de wagen
    if (beeld.los) this.wagen.sch.add(beeld.los.o);
    this.vakken = m.vakken.map(() => null);
    M.leven.push(this);
    this.binnen = this.tel();
    this.beeld.schaduw(this.L);
    this.tik(0);
    return this;
  }
  /** alle balen op de plek waar ze in het begin liggen */
  leg() {
    const { m, M, kring } = this;
    this.L = m.plekken.map((p, i) => new Baal(i, p, m.baal, M.ophoging?.(p[0], -p[1]) || 0, kring));
    this.stapels();
    for (const b of this.L) b.leg();
  }
  /** opnieuw beginnen, ook met een lege wagen */
  opnieuw() {
    const { wagen: w } = this;
    this.leg();
    this.vakken.fill(null);
    this.bezig = null;
    this.reikt = this.laadt = w.wilKiep = false;
    this.gelost = 0;
    if (!w.kraan.rust) w.kraan.vouw();
    this.binnen = this.tel();
    this.beeld.schaduw(this.L);
  }
  /** zoveel balen kunnen er hooguit zijn */
  get meest() {
    return this.m.plekken.length + ERBIJ;
  }
  /** een baal van de pers erbij, met nummer i */
  erbij(i, x = 0, z = 0) {
    const b = new Baal(i, [x, -z, 0, 0, 0, 'land'], this.maat, 0, this.kring);
    b.gemaakt = this.gemaakt = (this.gemaakt || 0) + 1;
    this.L.push(b);
    return b;
  }
  /** een vrij nummer voor een baal van de pers; iedere speler begint ergens anders te zoeken */
  nummer() {
    const van = this.m.plekken.length,
      op = new Set(this.L.map((b) => b.i));
    for (let k = 0; k < ERBIJ; k++) {
      const i = van + ((this.kring.ik * 5 + k) % ERBIJ);
      if (!op.has(i)) return i;
    }
    return -1;
  }
  /** er rolt een baal uit de pers: kijk = de richting van de pers, y = hoogte van zijn midden */
  uitPers(x, z, kijk, y) {
    const { M, maat } = this,
      gemaakt = this.L.filter((b) => b.gemaakt),
      i = this.nummer();
    let b;
    if (i >= 0) b = this.erbij(i, x, z);
    else {
      // liever een die al bij de schuur ligt
      const vrij = gemaakt.filter((q) => q.waar === 'ligt' && !q.draagt).sort((p, q) => p.gemaakt - q.gemaakt);
      b = vrij.find((q) => this.thuis(q)) || vrij[0];
      if (!b) return;
      this.los(b);
    }
    b.gemaakt = this.gemaakt = (this.gemaakt || 0) + 1;
    b.grond = M.ophoging?.(x, z) || 0;
    Object.assign(b, { kijk, laag: 0, opWeg: false, val: Math.max(0, y - b.grond - maat.straal), valV: 0, vers: 1.6 });
    b.p.set(x, y, z);
    b.zet('rolt');
    // naar achteren eruit
    b.v = [Math.sin(kijk) * 2.3, Math.cos(kijk) * 2.3];
    b.leg(maat.straal + b.val);
    this.beeld.schaduw(this.L);
    return b;
  }
  /** wie ligt er op wie? een baal met iets erop kan niet weg */
  stapels() {
    for (const a of this.L)
      if (a.laag)
        for (const b of this.L)
          if (b.laag === a.laag - 1 && Math.hypot(a.p.x - b.p.x, a.p.z - b.p.z) < 1.1) {
            a.steunt.push(b);
            b.draagt++;
          }
  }
  /** zoveel balen liggen er op de wagen */
  get aantal() {
    return this.vakken ? this.vakken.filter((b) => b?.waar === 'kar' || b?.waar === 'vloer').length : 0;
  }
  get vol() {
    return !!this.vakken && this.vakken.every((b) => b);
  }
  get trekker() {
    return this.wagen?.trekker || null;
  }
  /** ligt deze baal bij de schuur? */
  thuis(b) {
    const [x, y, r] = this.m.schuur;
    return b.waar === 'ligt' && Math.hypot(b.p.x - x, b.p.z + y) < r;
  }
  /** balen die erheen gebracht zijn; wat al op het erf lag telt niet */
  tel() {
    return this.L.filter((b) => b.groep !== 'erf' && this.thuis(b)).length;
  }
  /** balen uit het hooiland die nog niet bij de schuur zijn */
  get over() {
    return this.L.filter((b) => b.groep === 'land' && !this.thuis(b)).length;
  }
  // ---- laden ----
  /** wat de kraan nu kan pakken, de handigste eerst */
  pakbaar() {
    const { wagen: w } = this;
    if (!w?.trekker) return [];
    const uit = [];
    const bezet = new Set(this.kring.bezet.values());
    for (const b of this.L) {
      if (b.waar !== 'ligt' || b.draagt || bezet.has(b.i)) continue;
      const d = w.reikt(b.p.x, b.p.z);
      if (d) uit.push([d + 0.8 * Math.abs(hoekje(w.boven(b.p.x, b.p.z, 0, 0).om - w.kraan.p.om)), b]);
    }
    return uit.sort((a, b) => a[0] - b[0]).map((q) => q[1]);
  }
  /** de knop: begint met laden, of houdt ermee op na deze baal */
  laden() {
    const { wagen: w } = this;
    if (!w?.trekker) return this.op.zeg?.('geenkar');
    if (this.laadt) {
      this.laadt = false;
      if (!this.bezig) w.kraan.vouw();
      return this.op.zeg?.('stopt');
    }
    if (w.wilKiep || w.kiep) return this.op.zeg?.('kiept');
    if (this.vol) return this.op.zeg?.('vol');
    if (Math.abs(w.trekker.v) > UITROL) return this.op.zeg?.('stilstaan');
    if (!this.pakbaar().length) return this.op.zeg?.('ver');
    this.laadt = true;
  }
  /** de volgende baal, zodra de wagen stilstaat */
  verder() {
    const { wagen: w } = this;
    if (!this.laadt || this.bezig) return;
    if (Math.abs(w.v) < 0.12) this.pak();
    else if (Math.abs(w.v) > UITROL) {
      this.laadt = false;
      w.kraan.vouw();
      this.op.zeg?.('stilstaan');
    }
  }
  pak() {
    const { wagen: w } = this,
      { kraan: k, model: m } = w,
      vak = this.vakken.indexOf(null),
      b = vak >= 0 ? this.pakbaar()[0] : null;
    if (!b) {
      this.laadt = false;
      k.vouw();
      this.op.zeg?.(this.vol ? 'vol' : 'op', this.aantal);
      return;
    }
    const hart = m.kraan.hart,
      op = b.p.y + hart,
      bij = w.boven(b.p.x, b.p.z, b.kijk, op),
      [vx, vy] = m.vakken[vak],
      r = this.maat.straal,
      daar = w.stand(vx, vy, 0, m.bed[2] + r + hart),
      reis = Math.max(daar.op + 0.75, op + 0.4);
    this.bezig = b;
    this.vakken[vak] = b;
    b.vak = vak;
    this.reikt = true; // zolang hij nog niets vastheeft moet de wagen stil blijven staan
    this.van = [w.x, w.z];
    k.stap({ ...bij, op: Math.max(op + 0.7, Math.min(k.p.op, 3)), open: 1 }, 0.3);
    k.stap({ ...bij });
    k.stap({ open: 0 }, 0.06, () => {
      this.reikt = false;
      this.los(b);
      b.zet('klauw');
      this.beeld.schaduw(this.L);
      this.op.geluid?.('greep', 0.6, b.p.x, b.p.z);
    });
    k.stap({ op: Math.min(reis, op + HOOG) }, 0.75);
    k.stap({ ...daar, op: reis }, 0.12);
    k.stap({ ...daar }, 0, () => {
      b.zet('kar');
      b.laag = 0;
      this.op.geluid?.('plof', 0.5, w.x, w.z);
      this.op.zeg?.('geladen', this.aantal);
    });
    k.stap({ open: 1 }, 0.1);
    k.stap({ op: daar.op + 0.6 }, 0.3, () => {
      this.bezig = null;
      if (!this.laadt) k.vouw();
    });
  }
  /** een baal van zijn plek halen: wat eronder lag is weer vrij */
  los(b) {
    for (const q of b.steunt) q.draagt--;
    b.steunt = [];
  }
  /** een ander heeft deze baal: haal hem uit de kraan of van de wagen */
  verlies(b) {
    const w = this.wagen;
    this.los(b);
    if (this.vakken[b.vak] === b) this.vakken[b.vak] = null;
    b.vak = -1;
    if (this.bezig !== b) return;
    this.bezig = null;
    this.reikt = this.laadt = false;
    w.kraan.vouw();
  }
  /** stil op de grond, waar hij nu is */
  neer(b) {
    b.vak = -1;
    b.laag = b.val = 0;
    b.v = [0, 0];
    b.zet('ligt');
    this.opGrond(b);
    b.opWeg = this.M.bodem?.(b.p.x, b.p.z) === 1;
  }
  opGrond(b, h) {
    b.grond = this.M.ophoging?.(b.p.x, b.p.z) || 0;
    b.leg(h);
  }
  /** een baal gaat mee met een wagen, op zijn vak of in de klauw */
  mee(b, w, klauw) {
    const { m4 } = this;
    if (klauw) w.greep(m4);
    else w.vak(b.vak, this.maat.straal, m4);
    b.nr = klauw ? w.G.nr : w.W.nr;
    m4.decompose(b.p, b.q, this.schaal);
    b.q.multiply(QX.setFromAxisAngle(XAS, b.rol));
    b.grond = this.M.ophoging?.(b.p.x, b.p.z) || 0;
    b.kijk = w.kijk;
  }
  /** de wagen rijdt weg terwijl de kraan nog naar een baal reikt */
  breekAf() {
    const b = this.bezig;
    if (!b || !this.reikt) return;
    this.vakken[b.vak] = null;
    b.vak = -1;
    this.bezig = null;
    this.reikt = this.laadt = false;
    this.wagen.kraan.vouw();
    this.op.zeg?.('weggereden');
  }
  // ---- lossen ----
  /** de knop: kiept de vloer, of laat hem weer zakken */
  lossen() {
    const { wagen: w } = this;
    if (!w?.trekker) return this.op.zeg?.('geenkar');
    if (w.wilKiep) {
      w.wilKiep = false;
      return;
    }
    if (this.bezig) return this.op.zeg?.('kraan');
    if (!this.aantal) return this.op.zeg?.('leeg');
    if (Math.abs(w.trekker.v) > 0.8) return this.op.zeg?.('stilstaan');
    if (!this.ruimteAchter()) return this.op.zeg?.('geenplek');
    w.wilKiep = true;
    w.kraan.vouw();
    this.kiepT = 0;
    this.gelost = 0;
    this.op.zeg?.('kiepen');
  }
  ruimteAchter() {
    const { wagen: w, M } = this;
    for (const d of [-3.2, -3.9, -4.6]) for (const l of [-0.9, 0, 0.9]) if (M.vast(...w.uit(d, l))) return false;
    return true;
  }
  /** aan- en afkoppelen */
  koppel(trekker) {
    const { wagen: w, M } = this;
    if (trekker) {
      w.trekker = trekker;
      trekker.sch.add(w.sch);
      if (!w.zichtbaar) w.toon(true);
      w.sprong = true;
    } else {
      this.breekAf();
      this.laadt = false;
      w.wilKiep = false;
      w.trekker = null;
      M.sch.add(w.sch);
    }
    M.schp = null;
  }
  // ---- een beeld verder ----
  tik(dt) {
    const { wagen: w } = this;
    if (!w) return;
    if (w.zichtbaar) {
      const t = w.trekker;
      w.v = t ? t.v : 0;
      w.rem = t?.in.rem > 0;
      w.zwaar = this.aantal / this.vakken.length;
      if (this.reikt && Math.hypot(w.x - this.van[0], w.z - this.van[1]) > 0.12) this.breekAf();
      this.verder();
      // zonder draaiende trekker geen hydrauliek: dan blijft alles staan zoals het staat
      if (!t || t.motor)
        inStappen(dt, (h) => {
          w.tik(h);
          this.kiept(h);
        });
      else w.werkt = 0;
      w.plaats();
    }
    if (dt) {
      this.zoekBoer();
      this.rest = Math.min(LANGSTE, this.rest + dt);
      const rollers = this.L.filter((b) => b.waar === 'rolt' || b.waar === 'vloer');
      if (rollers.length) {
        for (; this.rest >= STAP; this.rest -= STAP) this.rol(STAP, rollers);
        this.rustig(rollers);
      } else this.rest = 0;
    }
    // wat op de wagen of in de klauw zit, gaat mee
    for (const b of this.L) if (b.waar === 'kar' || b.waar === 'klauw') this.mee(b, w, b.waar === 'klauw');
    if ((this.wacht = (this.wacht || 0) - dt) <= 0) {
      this.wacht = 0.15;
      this.bereik = w.trekker && !this.vol && Math.abs(w.v) < 4 ? this.pakbaar().length : 0;
    }
    this.vers = true;
  }
  /** tijdens het kiepen komen de balen los van hun plek en rollen ze over de vloer */
  kiept(dt) {
    const { wagen: w } = this;
    if (w.kiep > 0.02 && w.wilKiep) {
      for (const b of this.vakken)
        if (b?.waar === 'kar') {
          const [x, y] = this.m.vakken[b.vak];
          b.zet('vloer');
          Object.assign(b, { d: -x, l: y, u: 0 });
        }
      // alles eraf, of het ligt al een tijdje stil: vloer weer omlaag
      const op = this.vakken.filter((b) => b);
      this.kiepT = w.kiep > 0.4 && op.every((b) => b.u < 0.05) ? this.kiepT + dt : 0;
      if (!op.length || this.kiepT > 1.6) {
        w.wilKiep = false;
        if (op.length) this.op.zeg?.('vastgelopen');
      }
    }
    if (!w.wilKiep && w.kiep < 0.12)
      // wat niet van de vloer kon, zakt terug op zijn plek
      for (const b of this.vakken) if (b?.waar === 'vloer') this.terug(b);
  }
  terug(b) {
    const vrij = this.m.vakken
      .map(([x, y], i) => [Math.abs(-x - b.d) + (Math.sign(y) === Math.sign(b.l) ? 0 : 9), i])
      .filter(([, i]) => !this.vakken[i] || this.vakken[i] === b)
      .sort((p, q) => p[0] - q[0])[0][1];
    this.vakken[b.vak] = null;
    this.vakken[vrij] = b;
    b.vak = vrij;
    b.zet('kar');
  }
  /** alle rollende balen een kleine stap verder */
  rol(h, L) {
    const { wagen: w, M } = this,
      r = this.maat.straal,
      P = w.kiep || w.open ? w.vloer : null;
    for (const b of L) {
      if (b.waar === 'vloer') {
        const [hoog, s] = overProfiel(P || w.vloer, r, b.d, b.grond),
          f = 1 / (1 + s * s),
          a = -G * s * f * 0.667,
          rem = STROEF.vloer * G * f;
        if (b.u > 0.01 || a > rem * 1.4) b.u = Math.max(0, b.u + (a - rem) * h);
        b.d += b.u * h;
        b.hoog = hoog - b.grond;
        b.rol += (b.u * h) / r;
        [b.p.x, b.p.z] = w.uit(-b.d, b.l);
        b.kijk = w.kijk;
        if (hoog < b.grond + r + 0.015 && b.d > 2.6) {
          // op de grond: hij rolt zelf verder, niet allemaal even hard en recht
          const toeval = (++this.gerold * 0.618) % 1,
            n = (b.u - w.v) * (0.86 + 0.24 * toeval);
          b.kijk += (((toeval * 7) % 1) - 0.5) * 0.3;
          b.v = [Math.sin(b.kijk) * n, Math.cos(b.kijk) * n];
          this.vakken[b.vak] = null;
          b.vak = -1;
          b.zet('rolt');
          this.gelost = (this.gelost || 0) + 1;
          this.op.geluid?.('plof', klem(0.35 + b.u * 0.2, 0, 1), b.p.x, b.p.z);
        }
        continue;
      }
      // over het land: makkelijk in de rolrichting, zwaar opzij
      const fx = -Math.sin(b.kijk),
        fz = -Math.cos(b.kijk);
      let voor = b.v[0] * fx + b.v[1] * fz,
        zij = b.v[0] * -fz + b.v[1] * fx;
      voor = rem(voor, STROEF.grond * G * h);
      zij = rem(zij, STROEF.zij * G * h);
      b.v = [fx * voor - fz * zij, fz * voor + fx * zij];
      const x = b.p.x + b.v[0] * h,
        z = b.p.z + b.v[1] * h;
      if (this.staatVrij(b, x, z)) {
        b.p.x = x;
        b.p.z = z;
        b.rol -= (voor * h) / r;
      } else b.v = [-b.v[0] * 0.15, -b.v[1] * 0.15];
      b.grond = M.ophoging?.(b.p.x, b.p.z) || 0;
    }
    // tegen elkaar
    for (const b of L) {
      for (const o of this.L) {
        if (o === b || o.waar === 'kar' || o.waar === 'klauw' || o.waar === 'ver' || (o.beweegt && o.i < b.i)) continue;
        if (Math.abs(o.p.x - b.p.x) < 1.4 && Math.abs(o.p.z - b.p.z) < 1.4) this.bots(b, o, L);
      }
    }
    for (const b of L) {
      if (b.val > 0) {
        b.valV += G * h;
        b.val = Math.max(0, b.val - b.valV * h);
        if (!b.val) this.op.geluid?.('plof', 0.8, b.p.x, b.p.z);
      }
      if (b.vers > 0) b.vers -= h;
      b.leg(b.waar === 'vloer' ? b.hoog : r + b.val);
    }
  }
  /** twee balen duwen elkaar weg; wat stil lag begint mee te rollen */
  bots(a, b, L) {
    const r = this.maat.straal,
      dx = b.p.x - a.p.x,
      dz = b.p.z - a.p.z,
      dy = (b.waar === 'vloer' ? b.hoog : r) - (a.waar === 'vloer' ? a.hoog : r);
    let nx = dx,
      nz = dz,
      diep;
    const fx = -Math.sin(a.kijk),
      fz = -Math.cos(a.kijk);
    if (Math.abs(Math.cos(a.kijk - b.kijk)) > 0.92) {
      // naast elkaar met de platte kanten, of achter elkaar met de ronde
      const opzij = dx * -fz + dz * fx,
        langs = dx * fx + dz * fz;
      if (Math.abs(opzij) > this.maat.breed - 0.05) return;
      const nodig = Math.sqrt(Math.max(0, 4 * r * r - dy * dy));
      diep = nodig - Math.abs(langs);
      nx = fx * (Math.sign(langs) || 1);
      nz = fz * (Math.sign(langs) || 1);
    } else {
      const d = Math.hypot(dx, dy, dz);
      diep = 2 * r - 0.02 - d;
      const l = Math.hypot(dx, dz) || 1;
      nx /= l;
      nz /= l;
    }
    if (diep <= 0) return;
    const vast = b.waar === 'ligt' && (b.draagt || b.laag),
      snel = (q) => (q.waar === 'vloer' ? [Math.sin(q.kijk) * q.u, Math.cos(q.kijk) * q.u] : q.v),
      [ax, az] = snel(a),
      [bx, bz] = snel(b),
      op = (ax - bx) * nx + (az - bz) * nz;
    if (b.waar === 'ligt' && !vast && (op > 0.05 || diep > 0.01)) {
      b.zet('rolt');
      b.v = [0, 0];
      L.push(b);
    }
    this.schuif(a, -nx, -nz, vast ? diep : diep / 2);
    if (!vast) this.schuif(b, nx, nz, diep / 2);
    if (op > 0) {
      const k = op * (vast ? 1.05 : 0.56);
      this.stoot(a, -nx * k, -nz * k);
      if (!vast) this.stoot(b, nx * k, nz * k);
    }
  }
  schuif(b, nx, nz, m) {
    if (b.waar === 'vloer') {
      // op de vloer kan hij alleen naar achteren of naar voren
      b.d += (Math.sin(b.kijk) * nx + Math.cos(b.kijk) * nz) * m;
      [b.p.x, b.p.z] = this.wagen.uit(-b.d, b.l);
    } else if (this.staatVrij(b, b.p.x + nx * m, b.p.z + nz * m)) {
      b.p.x += nx * m;
      b.p.z += nz * m;
    }
  }
  stoot(b, dx, dz) {
    if (b.waar === 'vloer') b.u = Math.max(0, b.u + Math.sin(b.kijk) * dx + Math.cos(b.kijk) * dz);
    else b.v = [b.v[0] + dx, b.v[1] + dz];
  }
  /** geen muur, boom of sloot onder de rand van de baal, en ook niet de wagen als die los staat? */
  staatVrij(b, x, z) {
    const { M, wagen: w } = this,
      s = Math.sin(b.kijk),
      c = Math.cos(b.kijk);
    for (const [q, l] of RAND) {
      const X = x + c * q + s * l,
        Z = z - s * q + c * l;
      if (M.vast(X, Z) || (!w.trekker && w.raak(X, Z, w.h))) return false;
    }
    return true;
  }
  /** wie bijna stilstaat, blijft liggen */
  rustig(L) {
    let klaar = 0;
    for (const b of L)
      if (b.waar === 'rolt' && Math.hypot(...b.v) < 0.05) {
        b.zet('ligt');
        b.laag = 0;
        b.leg();
        b.opWeg = this.M.bodem?.(b.p.x, b.p.z) === 1;
        klaar++;
      }
    if (!klaar) return;
    this.beeld.schaduw(this.L);
    if (this.L.some((b) => b.waar === 'rolt' || b.waar === 'vloer')) return;
    // alles ligt stil: hoeveel zijn er thuis?
    const was = this.binnen;
    this.binnen = this.tel();
    this.gebracht += Math.max(0, this.binnen - was);
    if (this.gelost)
      this.op.zeg?.(
        this.binnen > was ? 'binnen' : 'gelost',
        this.binnen > was ? this.binnen - was : this.gelost,
        this.over,
      );
    this.gelost = 0;
  }
  /** de trekker duwt bij elke stap die hij zet, anders springt hij bij trage beelden over een baal heen */
  zoekBoer() {
    if (this.boer) return;
    this.boer = this.M.vloot.find((v) => v.soort === 'trekker');
    if (this.boer) this.boer.opStap = (h) => this.duw(h, this.boer);
  }
  /** de trekker en de wagen duwen losse balen voor zich uit; zit zo'n baal klem, dan stopt de trekker */
  duw(dt, t) {
    const { wagen: w } = this,
      ding = [[t.x, t.z, t.kijk, t.voet[0] + 0.05, t.voet[1], t]];
    if (w.trekker === t) ding.push([...w.uit(0.68, 0), w.kijk, 1.15, 3.05, w]);
    for (const m of this.werktuigen) if (m.trekker === t) ding.push([...m.uit(...m.midden), m.kijk, ...m.half, m]);
    for (const b of this.L) {
      if ((b.waar !== 'ligt' && b.waar !== 'rolt') || b.draagt || b.laag || b.vers > 0) continue;
      for (const [x, z, kijk, hb, hl, wie] of ding) {
        const dx = b.p.x - x,
          dz = b.p.z - z;
        if (dx * dx + dz * dz > 18) continue;
        const s = Math.sin(kijk),
          c = Math.cos(kijk),
          q = dx * c - dz * s, // naar rechts
          l = dx * s + dz * c, // naar achteren
          kq = klem(q, -hb, hb),
          kl = klem(l, -hl, hl);
        let eq = q - kq,
          el = l - kl,
          d = Math.hypot(eq, el);
        if (d > 0.595) continue;
        if (d < 1e-3) {
          // hij zit er al onder: naar de kortste kant eruit
          [eq, el] = hb - Math.abs(q) < hl - Math.abs(l) ? [Math.sign(q) || 1, 0] : [0, Math.sign(l) || 1];
          d = 0;
        } else {
          eq /= d;
          el /= d;
        }
        const nx = c * eq + s * el,
          nz = -s * eq + c * el,
          m = 0.6 - d,
          // zo hard duwt het voertuig die kant op
          hard = -(s * nx + c * nz) * t.v;
        if (this.staatVrij(b, b.p.x + nx * m, b.p.z + nz * m)) {
          b.p.x += nx * m;
          b.p.z += nz * m;
          if (b.waar === 'ligt') {
            b.zet('rolt');
            b.v = [0, 0];
            this.beeld.schaduw(this.L);
          }
          const nu = b.v[0] * nx + b.v[1] * nz;
          if (hard > nu) b.v = [b.v[0] + nx * (hard - nu) * 1.02, b.v[1] + nz * (hard - nu) * 1.02];
          t.v *= 1 - Math.min(0.5, dt * 0.9);
        } else if (wie === t && hard > 0) {
          const X = t.x - nx * m,
            Z = t.z - nz * m;
          if (!t.vast(X, Z, t.kijk).length) t.verzet(X, Z, t.kijk);
          t.v *= Math.max(0, 1 - dt * 14);
        }
      }
    }
  }
  // ---- wat de motor van alles wat beweegt wil weten ----
  bij(oog, f) {
    const { wagen: w } = this;
    w.bij(oog, f);
    // donker onder de wagen, breder waar de wielen staan
    const vlekken = w.zichtbaar
      ? [[w.x, this.M.ophoging?.(w.x, w.z, w.h) || 0, w.z, w.kijk, 0.95, 1.9, 0.75, 0.62]]
      : [];
    for (const m of this.werktuigen) if (m.zichtbaar) vlekken.push(m.vlek);
    this.beeld.bij(this.L, vlekken, oog, f);
  }
  dingen() {
    // staat het beeld stil, dan beweegt er ook niets
    if (!this.vers) for (const s of this.wagen.stukken) s.vorig.copy(s.nu);
    this.vers = false;
    return this.wagen.dingen();
  }
  /** staat hier een baal of de wagen? losse balen duwt de trekker zelf opzij */
  raak(x, z, h, zelf) {
    const { wagen: w } = this;
    if (!w) return null;
    const boer = zelf && (zelf === w || zelf.soort === 'trekker');
    for (const b of this.L) {
      const dx = x - b.p.x,
        dz = z - b.p.z;
      if (
        dx > 0.9 ||
        dx < -0.9 ||
        dz > 0.9 ||
        dz < -0.9 ||
        b.waar === 'kar' ||
        b.waar === 'klauw' ||
        b.waar === 'vloer' ||
        b.waar === 'ver'
      )
        continue;
      if (boer && !b.draagt && !b.laag) continue;
      const s = Math.sin(b.kijk),
        c = Math.cos(b.kijk);
      if (Math.abs(dx * c - dz * s) < 0.6 && Math.abs(dx * s + dz * c) < 0.56) return b;
    }
    return w.raak(x, z, h, zelf);
  }
  /** wat het verkeer in de weg kan staan: de wagen, en balen op straat */
  hindernis() {
    const uit = [...this.werktuigen.flatMap((m) => m.hindernis()), ...(this.gasten?.hindernis() || [])],
      { wagen: w } = this;
    if (w?.zichtbaar) {
      const [x, z] = w.uit(0.7, 0);
      uit.push({ x, z, vx: -Math.sin(w.kijk) * w.v, vz: -Math.cos(w.kijk) * w.v, maat: [6.4, 2.5, 3] });
    }
    for (const b of this.L) if (b.opWeg && b.waar === 'ligt') uit.push({ x: b.p.x, z: b.p.z, maat: [1.3, 1.3, 1.3] });
    return uit;
  }
}
const hoekje = (a) => Math.atan2(Math.sin(a), Math.cos(a)),
  rem = (v, m) => (Math.abs(v) <= m ? 0 : v - Math.sign(v) * m),
  XAS = new T.Vector3(1, 0, 0),
  QX = new T.Quaternion(),
  // punten langs de rand van een baal: opzij, in de rolrichting
  RAND = [-0.55, 0, 0.55].flatMap((a) => [-0.5, 0, 0.5].map((b) => [a, b]));
