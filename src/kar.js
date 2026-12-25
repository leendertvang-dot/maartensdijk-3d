// De balenkar achter je trekker: loopt mee aan de trekhaak, botst, kipt en laadt met zijn kraan. Weet niet waar er balen
// liggen en welke knop je indrukt, dat hoort bij oogst.js. Hoe hij achter de trekker aan loopt staat in aanhanger.js.
import * as T from 'three';
import { Voertuig } from './voertuig.js';
import { WAT } from './boer.js';
import { achter, hoekje, stuurGrens, stuurTerug, volg } from './aanhanger.js';
import { Kraan } from './kraan.js';

const klem = (v, a, b) => Math.max(a, Math.min(b, v)),
  naar = (dt, k) => 1 - Math.exp(-dt * k),
  HAAK = 2.175, // trekhaak achter het midden van de trekker
  KNIK = 1.15, // verder klapt de combinatie niet dicht, in radialen
  SCHEEF = 0.62, // zoveel knik geef je achteruit met vol stuur
  KIP = 0.84, // zo schuin gaat de bak
  NIEUW = 39; // nummer voor de bewegingsvector, zie AGENTS.md
// met een kar erachter trekt hij langzamer op en gaat hij minder hard
const ZWAAR = { ...WAT, top: 11.5, achteruit: 2.8, trek: [2.7, 2.2, 1.6, 1.1] };
// camera achter de hele combinatie, en iets meer van boven
const VERWEG = { ver: 15, op: 1.1, kijk: -1.3, hoek: -0.3, voor: 3.2 };
/** plek op de kar: x vooruit, y links, z omhoog, zoals in bouw/kar.py */
const groep = (ouder, x, y, z) => {
  const g = new T.Group();
  g.position.set(-y, z, -x);
  ouder.add(g);
  return g;
};

export class Kar extends Voertuig {
  constructor(M, model) {
    super(M, model, NIEUW);
    const { bak, kraan: k, baal, sleuf } = model,
      los = { schaduw: false };
    this.soort = 'kar';
    this.spiegelt = false;
    this.breedte = 3.4;
    this.voet = [1.3, 2.62];
    this.lang = model.dissel;
    this.straal = baal.straal;
    this.midden = new T.Vector3();
    this.x = this.z = this.kijk = 0;
    this.trekker = null; // waar hij achter hangt
    this.lading = []; // { b, kant, f, l, v }: baal, linker of rechter rij, plek op de bak en rolsnelheid
    this.hoek = this.open = 0; // bak omhoog en klep open
    this.kip = false; // hoort de bak omhoog
    this.poot = 1; // steunpoot: 1 = op de grond
    this.na = [0, 0, 0]; // bij het aankoppelen schuift hij het laatste stukje bij
    this.tijd = this.hobbel = 0;
    this.kraan = new Kraan(k, baal.straal, bak.vloer);
    // van achter naar voren vullen, links en rechts om en om
    this.sleuven = [...sleuf[0]].reverse().flatMap((f) => sleuf[1].map((l) => [f, l]));
    // omtrek die nergens tegenaan mag: de bak, de kraan en de dissel, [rechts, achteruit]
    this.omtrek = [];
    for (let b = -bak.x1; b <= -bak.x0 + 0.06; b += 0.28) this.omtrek.push([-1.29, b], [1.29, b]);
    for (let a = -1.05; a <= 1.06; a += 0.35) this.omtrek.push([a, -bak.x1], [a, 0.06 - bak.x0]);
    for (const b of [2.8, 3.2, 3.6]) this.omtrek.push([0, -b]);

    this.U.uLak.value.set(0.33, 0.03, 0.012);
    this.U.uLak2.value.set(0.56, 0.52, 0.42);
    this.deel('raam', this.g);
    this.steun = groep(this.g, 0, 0, 0);
    this.deel('poot', this.steun);
    this.wielen = [];
    const [as, opzij, straal] = model.wielen;
    for (const x of [as, -as])
      for (const s of [1, -1]) {
        const g = groep(this.g, x, opzij * s, straal);
        if (s < 0) g.rotation.y = Math.PI;
        this.wielen.push({ m: this.deel('wiel', g), k: -s / straal });
      }
    const [kx, kz] = bak.kip,
      [lx, lz] = bak.klep;
    this.bak = groep(this.g, kx, 0, kz);
    this.deel('bak', this.bak);
    this.klep = groep(this.bak, lx - kx, 0, lz - kz);
    this.deel('klep', this.klep);
    // de kraan: zuil, giek, stok, kop en twee bekken
    this.zuil = groep(this.g, k.zuil[0], 0, k.zuil[1]);
    this.deel('zuil', this.zuil);
    this.giek = groep(this.zuil, 0, 0, k.schouder);
    this.deel('giek', this.giek);
    this.stok = groep(this.giek, k.giek, 0, 0);
    this.deel('stok', this.stok);
    this.pols = groep(this.stok, k.stok, 0, 0);
    this.kop = groep(this.pols, 0, 0, 0);
    this.deel('kop', this.kop);
    this.bekken = [0, Math.PI].map((om) => {
      const kant = new T.Group(),
        g = groep(kant, k.bek[0], 0, k.bek[1]);
      kant.rotation.y = om;
      this.kop.add(kant);
      this.deel('bek', g);
      return g;
    });
    // cilinders: een buis en een stang tussen twee ogen
    const cilinder = (ouder, dik) => ({
      ouder,
      buis: this.deel('buis', groep(ouder, 0, 0, 0), los),
      stang: this.deel('stang', groep(ouder, 0, 0, 0), los),
      dik,
    });
    this.hef = cilinder(this.zuil, 1.05);
    this.strek = cilinder(this.giek, 0.85);
    this.pers = cilinder(this.g, 1.5);
    this.p = new T.Vector3();
    this.q = new T.Quaternion();
    this.e = new T.Euler(0, 0, 0, 'YXZ');
    this.toon(false);
  }

  // ---- meerijden ----
  /** aan de haak; de eerste keer schuift hij het laatste stukje naar de trekker toe */
  koppel(t) {
    const [hx, hz] = achter(t.x, t.z, t.kijk, HAAK),
      p = volg(this, hx, hz, this.lang);
    this.na = [this.x - p.x, this.z - p.z, hoekje(this.kijk - p.kijk)];
    Object.assign(this, p);
    this.vastaan(t);
  }
  vastaan(t) {
    this.trekker = t;
    t.sleept = this;
    t.wat = { ...ZWAAR };
    this.gewoon ||= t.beeld;
    t.beeld = { ...this.gewoon, ...VERWEG };
    this.gewicht();
  }
  ontkoppel() {
    const t = this.trekker;
    if (!t) return;
    this.kraan.stop();
    t.sleept = this.trekker = null;
    t.wat = WAT;
    t.beeld = this.gewoon;
    t.breedte = WAT.breedte;
    t.blik = undefined;
  }
  /** elke baal is ruim 250 kilo: vol trekt hij trager op */
  gewicht() {
    const t = this.trekker;
    if (t) t.wat.trek = ZWAAR.trek.map((v) => v * (1 - 0.045 * this.lading.length));
  }
  /** staat de trekker met zijn haak bij het oog van de dissel? */
  dichtbij(t) {
    const [hx, hz] = achter(t.x, t.z, t.kijk, HAAK),
      [ox, oz] = achter(this.x, this.z, this.kijk, -this.lang);
    return Math.hypot(hx - ox, hz - oz) < 1.4 && Math.abs(hoekje(this.kijk - t.kijk)) < 1;
  }
  /** past hij recht achter een trekker die hier staat? */
  pastAchter(x, z, kijk) {
    const [a, b] = achter(x, z, kijk, HAAK + this.lang);
    return !this.raakt(a, b, kijk);
  }
  rechtAchter(t) {
    const [x, z] = achter(t.x, t.z, t.kijk, HAAK + this.lang);
    Object.assign(this, { x, z, kijk: t.kijk, sprong: true });
    this.na = [0, 0, 0];
  }
  /** de kar laten brengen: recht achter de trekker, of met een knik als dat past. Geeft of er plek was. */
  breng(t) {
    const [hx, hz] = achter(t.x, t.z, t.kijk, HAAK);
    for (const d of [0, 0.25, -0.25, 0.5, -0.5, 0.75, -0.75, 1, -1]) {
      const kijk = t.kijk + d,
        [x, z] = achter(hx, hz, kijk, this.lang);
      if (this.raakt(x, z, kijk, t)) continue;
      Object.assign(this, { x, z, kijk, sprong: true });
      this.na = [0, 0, 0];
      this.poot = 0;
      this.vastaan(t);
      return true;
    }
    return false;
  }
  /** hoeveel punten van zijn omtrek ergens in zitten */
  raakt(x, z, kijk, ook) {
    const s = Math.sin(kijk),
      c = Math.cos(kijk);
    let n = 0;
    for (const [a, b] of this.omtrek) {
      const X = x + c * a + s * b,
        Z = z - s * a + c * b,
        h = this.M.vast(X, Z) || this.M.hinder(X, Z, this);
      if (h && h !== ook) n++;
    }
    return n;
  }
  /** jij stuurt: vooruit de trekker, achteruit de kar */
  meesturen(t, stuur) {
    const knik = hoekje(this.kijk - t.kijk),
      maat = { basis: t.wat.basis, haak: HAAK, lang: this.lang, knik: KNIK },
      { gas, rem } = t.in,
      // wat hij gaat doen telt, want de wielen moeten al goed staan voordat hij rolt
      v = Math.abs(t.v) > 0.15 ? t.v : rem > 0 && !gas ? -0.3 : 0.3,
      hooguit = t.wat.uitslag / (1 + (Math.abs(t.v) / 11) ** 1.35);
    let wiel = -stuur * hooguit;
    if (v < 0) wiel = stuurTerug(knik, stuur * SCHEEF, v, maat);
    else {
      const [rechts, links] = stuurGrens(knik, v, maat);
      wiel = klem(wiel, Math.min(rechts, 0.02), Math.max(links, -0.02));
    }
    return klem(-wiel / hooguit, -1, 1);
  }
  /** een stap van de trekker met de kar eraan; rijd() is wat de trekker anders ook zou doen */
  sleep(t, rijd) {
    const i = t.in,
      stuur = i.stuur,
      { x, z, kijk } = t;
    // met de kraan aan het werk of de bak omhoog rijd je stapvoets
    const traag = this.kraan.bezig || this.hoek > 0.03;
    if (traag && Math.abs(t.v) > 1.6) t.v *= 0.93;
    i.stuur = this.meesturen(t, stuur);
    rijd();
    i.stuur = stuur;
    const [hx, hz] = achter(t.x, t.z, t.kijk, HAAK),
      p = volg(this, hx, hz, this.lang),
      nu = this.raakt(this.x, this.z, this.kijk);
    // schampt hij ergens langs, dan schuift hij een paar centimeter opzij; lukt dat niet, dan staat alles stil
    for (const d of [0, 0.008, -0.008, 0.025, -0.025, 0.05, -0.05]) {
      const k = p.kijk + d,
        [a, b] = achter(hx, hz, k, this.lang);
      if (this.raakt(a, b, k) > nu) continue;
      this.weg = (this.weg || 0) - ((a - this.x) * Math.sin(k) + (b - this.z) * Math.cos(k));
      Object.assign(this, { x: a, z: b, kijk: k });
      if (d) t.v *= 0.985;
      return;
    }
    if (Math.abs(t.v) > 1.2) t.opStoot?.(Math.min(1, Math.abs(t.v) / 12));
    Object.assign(t, { x, z, kijk, v: 0, vz: 0, draai: 0 });
  }
  /** voor geluid.js: hoe hard de pomp werkt */
  get klank() {
    const { w, r, z } = this.kraan.v,
      k = Math.abs(w) * 0.4 + Math.abs(r) * 0.25 + Math.abs(z) * 0.35 + Math.abs(this.vaart || 0) * 2.2;
    return { x: this.midden.x, z: this.midden.z, k: k < 0.03 ? 0 : Math.min(1, 0.25 + k) };
  }
  /** de camera kijkt naar het midden van de combinatie, en achteruit langs de kar */
  meekijken(t, dt) {
    const [x, z] = achter(this.x, this.z, this.kijk, -this.kraan.voor),
      om = hoekje(this.kijk - t.kijk);
    t.midden.x = x;
    t.midden.z = z;
    t.breedte = 6.6; // zo groot is het vlak waar hun schaduw in valt
    this.terug = klem((this.terug || 0) + (t.v < -0.25 ? dt : t.v > 0.25 ? -dt * 1.5 : 0) * 0.9, 0, 1);
    const s = this.terug * this.terug * (3 - 2 * this.terug);
    t.blik = t.kijk + om * s;
    // achteruit iets hoger en verder naar achteren, zodat je ziet waar hij heen gaat
    t.beeld.hoek = VERWEG.hoek - 0.2 * s;
    t.beeld.voor = VERWEG.voor - 7 * s;
  }

  // ---- laden en lossen ----
  /** van de wereld naar de kar: naar voren en naar links */
  naarKar(x, z) {
    const dx = x - this.x,
      dz = z - this.z,
      s = Math.sin(this.kijk),
      c = Math.cos(this.kijk);
    return [-dx * s - dz * c, -dx * c + dz * s];
  }
  get vol() {
    return this.lading.length + (this.kraan.vast ? 1 : 0) >= this.sleuven.length;
  }
  /** eerste vrije plek van achteren, het liefst aan de kant waar de baal ligt */
  plek(l) {
    const vrij = this.sleuven.filter((s) => !this.lading.some((q) => Math.abs(q.f - s[0]) < 0.8 && q.l * s[1] > 0));
    return vrij.find((s) => s[0] === vrij[0][0] && s[1] * l > 0) || vrij[0];
  }
  /** kan de kraan bij deze baal? */
  kan(b) {
    return this.kraan.kan(...this.naarKar(b.x, b.z));
  }
  laad(b) {
    const plek = this.plek(this.naarKar(b.x, b.z)[1]);
    if (!plek || this.hoek > 0.01 || this.kip) return false;
    this.kraan.pak(b, plek);
    return true;
  }
  /** een baal die de kraan net op de bak heeft gelegd */
  leg(b, [f, l]) {
    this.lading.push({ b, f, l, v: 0 });
    this.gewicht();
  }
  /** plek op de bak naar plek op de kar: draait mee als hij kipt. h = hoogte boven de vloer */
  opBak(f, l, h) {
    const { kip, vloer } = this.model.bak,
      a = f - kip[0],
      b = vloer + h - kip[1],
      s = Math.sin(this.hoek),
      c = Math.cos(this.hoek);
    return [kip[0] + a * c - b * s, l, kip[1] + a * s + b * c];
  }
  /** balen rollen van de schuine bak; geeft via opVal door welke eraf gaan en hoe hard */
  rolAf(dt) {
    const { x0 } = this.model.bak,
      R = this.straal,
      s = Math.sin(this.hoek),
      c = Math.cos(this.hoek),
      // hooi rolt niet licht: pas als de bak flink schuin staat komen ze los
      a = s > 0.2 ? -6.54 * (s - 0.13 * c) : 0;
    for (const kant of [1, -1]) {
      let rand = this.open > 0.9 ? -99 : x0 + 0.04 + R,
        v = 0;
      for (const q of this.lading.filter((q) => q.l * kant > 0).sort((p, q) => p.f - q.f)) {
        q.v = a ? q.v + a * dt : q.v * Math.exp(-dt * 8);
        const was = q.f;
        q.f += q.v * dt;
        if (q.f < rand) {
          q.f = rand;
          q.v = Math.max(q.v, v);
        }
        q.b.rol -= (q.f - was) / R;
        rand = q.f + 2 * R + 0.015;
        v = q.v;
      }
    }
    for (const q of this.lading.filter((q) => q.f < x0 - 0.42)) {
      this.lading.splice(this.lading.indexOf(q), 1);
      // een klein beetje scheef, dan rollen ze niet allemaal precies achter elkaar aan
      q.b.kijk += (q.b.zaad - 0.5) * 0.16;
      this.opVal?.(q.b, -q.v * c, q.v * s);
      this.gewicht();
    }
    // is de bak weer plat, dan schuiven balen die zijn blijven liggen op een vaste plek
    if (!this.kip && this.hoek < 0.02)
      for (const kant of [1, -1]) {
        const rij = this.sleuven.filter((p) => p[1] * kant > 0);
        for (const [i, q] of this.lading
          .filter((q) => q.l * kant > 0)
          .sort((p, q) => p.f - q.f)
          .entries())
          q.f += (rij[i][0] - q.f) * naar(dt, 6);
      }
  }

  // ---- bewegen en tekenen ----
  /** elk beeld een keer, na de trekker. b = de baal waar de kraan mee bezig is: naar voren, links, hoogte, draaiing */
  tik(dt, b) {
    const { kraan: k } = this,
      t = this.trekker,
      rust = { plek: this.sleuven[0], vol: this.lading.some((q) => q.f < -1.4 && q.l > 0) };
    this.tijd += dt;
    // kippen: eerst de kraan opzij en de klep open, dan pas omhoog; harder rijden laat hem vanzelf zakken
    if (this.kip && t && t.v > 2.2) this.kip = false;
    k.tik(dt, { baal: b, vol: this.lading.length > 0, rust, opzij: this.kip || this.hoek > 0.02 });
    const mag = this.kip && Math.abs(k.s.w) > 1.2 && !k.bezig;
    this.open = klem(this.open + (mag || this.hoek > 0.04 ? dt * 1.6 : -dt * 1.6), 0, 1);
    const wil = mag && this.open > 0.6 ? 0.34 : !this.kip ? -0.42 : 0;
    this.vaart = (this.vaart || 0) + (wil - (this.vaart || 0)) * naar(dt, 4);
    this.hoek = klem(this.hoek + this.vaart * dt, 0, KIP);
    if ((this.hoek === 0 && this.vaart < 0) || (this.hoek === KIP && this.vaart > 0)) this.vaart = 0;
    if (this.hoek > 0 || this.lading.some((q) => q.v)) this.rolAf(dt);
    else if (this.lading.length) this.rolAf(dt);
    this.poot += ((t ? 0 : 1) - this.poot) * naar(dt, 5);
    for (const [i, v] of this.na.entries()) this.na[i] = Math.abs(v) < 0.002 ? 0 : v * Math.exp(-dt * 7);
    this.zetten(dt);
  }
  zetten(dt) {
    const { M, trekker: t, kraan: k } = this,
      [ax, az, ak] = this.na,
      x = this.x + ax,
      z = this.z + az,
      kijk = this.kijk + ak,
      grond = (p, q) => M.ophoging?.(p, q) || 0,
      y = grond(x, z),
      y1 = grond(...achter(x, z, kijk, -this.lang)),
      snel = t ? Math.abs(t.v) : 0,
      los = M.bodem(x, z) > 1;
    // op gras en grind deint hij een beetje
    this.hobbel += ((los ? 1 : 0.2) * Math.min(1, snel / 5) - this.hobbel) * naar(dt, 3);
    const d = this.hobbel * 0.006,
      w = this.tijd;
    for (const r of this.wielen) r.m.rotation.x = (r.m.rotation.x + r.k * (this.weg || 0)) % (2 * Math.PI);
    this.weg = 0;
    this.steun.position.y = 0.42 * (1 - this.poot);
    this.steun.visible = true;
    this.bak.rotation.x = this.hoek;
    this.klep.rotation.x = this.open * (Math.PI / 2 + 0.06);
    this.houding(k);
    this.U.uLamp.value.set(
      0,
      t?.motor ? 0.45 : 0.1,
      t?.U.uLamp.value.z || 0,
      this.hoek > 0.01 && w % 0.9 < 0.45 ? 1 : 0,
    );
    this.e.set(Math.atan2(y1 - y, this.lang) + d * Math.sin(w * 7.1) * 0.6, kijk, d * Math.sin(w * 5.3 + 1), 'YXZ');
    this.zet(this.p.set(x, y + d * 0.5 * Math.sin(w * 9.7), z), this.q.setFromEuler(this.e));
    this.midden.set(x, y + 1.1, z);
    // zijn schaduw hoort bij die van de trekker zolang hij eraan hangt
    const thuis = t ? t.sch : M.sch;
    if (this.sch.parent !== thuis) {
      thuis.add(this.sch);
      M.schp = null;
    }
  }
  /** de armen, de bekken en de cilinders */
  houding(k) {
    const { zuil, giek, stok, pols, kop, model: m } = this,
      { w, kop: draai, bek } = k.s,
      [a, b] = k.hoeken,
      om = Math.PI - w;
    zuil.rotation.y = om;
    giek.rotation.x = a;
    stok.rotation.x = b;
    pols.rotation.x = -a - b;
    kop.rotation.y = draai - om;
    for (const g of this.bekken) g.rotation.x = bek * 0.72;
    // [vooruit, omhoog] van beide ogen; het verste draait mee met wat hij optilt
    const draaien = ([p, q], h) => [p * Math.cos(h) - q * Math.sin(h), p * Math.sin(h) + q * Math.cos(h)],
      hef = draaien([0.98, -0.17], a),
      strek = draaien([-0.28, 0.11], b),
      [kx, kz] = m.bak.kip,
      [van, tot] = m.cilinder,
      pers = draaien([tot[0] - kx, tot[1] - kz], this.hoek);
    this.span(this.hef, [0.21, 0.39], [hef[0], m.kraan.schouder + hef[1]], 0.58);
    this.span(this.strek, [1.02, 0.23], [m.kraan.giek + strek[0], strek[1]], 0.72);
    this.span(this.pers, van, [kx + pers[0], kz + pers[1]], 0.5);
  }
  /** cilinder tussen twee ogen: de buis blijft even lang, de stang schuift eruit */
  span({ buis, stang, dik }, [x0, z0], [x1, z1], lang) {
    const l = Math.hypot(x1 - x0, z1 - z0),
      h = Math.atan2(z1 - z0, x1 - x0);
    for (const [m, r, s] of [
      [buis, dik, Math.min(lang, l)],
      [stang, dik * 0.58, l],
    ]) {
      const g = m.parent;
      g.position.set(0, z0, -x0);
      g.rotation.x = h;
      g.scale.set(r, r, s);
    }
  }
}
