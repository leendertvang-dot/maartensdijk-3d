// Instappen, rijden of vliegen en weer uitstappen. Houdt auto, trekker, helikopter, F-35, Chinook en parachute bij, ook als ze ergens geparkeerd staan.
import { laadModel } from './voertuig.js';
import { laadWegen } from './weg.js';
import { Auto } from './auto.js';
import { Heli } from './heli.js';
import { Boer, VORMEN } from './boer.js';
import { F35 } from './f35.js';
import { Chinook } from './chinook.js';
import { Springer, LAAGSTE } from './parachute.js';
import { Regie, BINNEN } from './camera.js';
import { Klokken } from './klokken.js';

const klem = (v, a, b) => Math.max(a, Math.min(b, v)),
  WEIDE = 4; // grondsoort uit grond.bin
export const CAMERA = {
  heli: {
    achter: 'Achter de helikopter',
    cockpit: 'In de cockpit',
    neus: 'Camera onder de neus',
    zij: 'Uit het zijraam',
    rondom: 'Vrij rondom',
    grond: 'Vanaf de grond',
    boven: 'Recht van boven',
  },
  f35: {
    achter: 'Achter de F-35',
    cockpit: 'In de cockpit',
    neus: 'Camera onder de neus',
    vleugel: 'Vanaf de vleugel',
    rondom: 'Vrij rondom',
    grond: 'Vanaf de grond',
    boven: 'Recht van boven',
  },
  chinook: {
    achter: 'Achter de Chinook',
    cockpit: 'In de cockpit',
    neus: 'Camera onder de neus',
    rondom: 'Vrij rondom',
    grond: 'Vanaf de grond',
    boven: 'Recht van boven',
  },
  parachute: {
    achter: 'Achter de springer',
    ogen: 'Door je eigen ogen',
    rondom: 'Vrij rondom',
    grond: 'Vanaf de grond',
    boven: 'Recht van boven',
  },
  auto: {
    achter: 'Achter de auto',
    stuur: 'Achter het stuur',
    kap: 'Op de motorkap',
    wiel: 'Naast het voorwiel',
    rondom: 'Vrij rondom',
    weg: 'Langs de weg',
    boven: 'Van boven',
  },
  trekker: {
    achter: 'Achter de trekker',
    stuur: 'Achter het stuur',
    kap: 'Op de motorkap',
    wiel: 'Naast het voorwiel',
    rondom: 'Vrij rondom',
    weg: 'Langs de weg',
    boven: 'Van boven',
  },
};

/**
 * een nieuw toestel met zijn model; ook voor de voertuigen van wie met je meespeelt, met een eigen bewegingsnummer.
 * vorm = welke trekker, zie VORMEN in boer.js
 */
export async function maakToestel(M, soort, nr, vorm = 'klein') {
  const model = (naam) => laadModel(M.L, naam);
  if (soort === 'parachute') return new Springer(M, await model('speler'), nr);
  const [Soort, naam] = {
    heli: [Heli, 'helikopter'],
    f35: [F35, 'f35'],
    chinook: [Chinook, 'chinook'],
    auto: [Auto, 'sportwagen'],
  }[soort] || [Boer, VORMEN[vorm].model];
  const v = new Soort(M, await model(naam), ...(soort === 'trekker' ? [await model('leven'), vorm] : []));
  if (nr) v.U.uNr.value = v.nr = nr;
  return v;
}

/** toetsen zijn aan of uit: sturen komt vlot op en gaat nog vlotter terug naar het midden */
export const inloop = (nu, wil, dt) => {
  const vlot = dt * (Math.abs(wil) < Math.abs(nu) || wil * nu < 0 ? 12 : 8);
  return nu + klem(wil - nu, -vlot, vlot);
};

export class Rit {
  constructor({ M, S, kaart, naam }) {
    Object.assign(this, { M, S, kaart, naam });
    this.v = null;
    this.vloot = {};
    this.vorm = 'klein'; // welke trekker je kiest
    this.R = new Regie(M);
    this.wegen = null;
    this.pad = null; // spelcontroller
    this.duim = { op: 0, neer: 0, hand: 0, turbo: 0, gas: 0, rem: 0 }; // knoppen en pedalen op het scherm
    this.zelf = null; // kinderstand in een race: geeft de invoer in plaats van je toetsen
    this.tempo = null; // snelheidsregeling voor de auto; zonder rij je vrij
  }
  /** modellen alvast ophalen, zodat instappen meteen gaat */
  async haal(soort) {
    const q = (this.bezig ||= {});
    return (q[soort] ||= (async () => {
      const { M } = this,
        lucht = soort === 'heli' || soort === 'f35' || soort === 'chinook';
      this.wegen ||= (await laadWegen(M)).wegen;
      await M.laadDak();
      const v = await maakToestel(M, soort, 0, this.vorm);
      if (lucht || soort === 'auto' || soort === 'trekker') {
        v.k = new Klokken(lucht ? 1024 : 512, lucht ? 320 : 256, this.kaart, M.I.rand);
        v.U.tScherm.value = v.k.t;
        if (soort === 'auto') this.opAuto?.(v);
      }
      v.opStoot = (k) => this.opStoot?.(k, v);
      v.opGeland = () => this.v === v && this.opGeland?.();
      v.opEffect = (wat) => this.opEffect?.(wat, v);
      v.opSchakel = (r) => this.opSchakel?.(r);
      v.opZelf = () => this.opZelf?.();
      v.toon(false);
      M.voeg(v);
      return (this.vloot[soort] = v);
    })().catch((e) => {
      q[soort] = null;
      throw e;
    }));
  }
  /** de andere trekker, op dezelfde plek; geeft of het paste */
  async wissel(vorm) {
    const v = this.vloot.trekker,
      past = !v || v.wissel(vorm, await laadModel(this.M.L, VORMEN[vorm].model));
    if (past) this.vorm = vorm;
    if (past && v) v.toon(v.g.visible);
    return past;
  }
  /** dichtstbijzijnde plek op de rechterweghelft waar dit voertuig past; de trekker mag ook in het weiland staan */
  wegplek(x, z, kijk, a = this.vloot.auto, h) {
    const op = this.M.dek?.wegplek(x, z, h, kijk);
    if (op) return op;
    const K = [],
      // hij moet er ook weg kunnen rijden; met een kar erachter kom je een doodlopend stukje niet zomaar weer uit
      ver = a.aan ? [3.5, 7, 10.5] : [3.5],
      /** hoeveel van die stukken recht vooruit vrij zijn */
      vrij = (X, Z, k) => {
        const n = ver.findIndex((m) => !a.past(X - Math.sin(k) * m, Z - Math.cos(k) * m, k));
        return n < 0 ? ver.length : n;
      };
    let krap = null,
      ruimst = -1;
    if (a.soort === 'trekker' && (this.M.bodem(x, z) === WEIDE || this.erf?.(x, z)))
      for (const om of [0, 0.5, -0.5, 1.1, -1.1, 1.8, -1.8, 2.6, -2.6])
        if (a.past(x, z, kijk + om) && vrij(x, z, kijk + om) === ver.length) return [x, z, kijk + om];
    if (this.M.buiten && this.M.buitenRand(x, z)) {
      const p = this.M.buiten.wegplek(x, z, kijk, a);
      if (p) return p;
    }
    for (const w of this.wegen) {
      if (w.s === 1 || w.s === 2 || w.h < 1.4) continue;
      for (let i = 0; i + 1 < w.P.length; i++) {
        const [ax, az] = w.P[i],
          [bx, bz] = w.P[i + 1],
          l = Math.hypot(bx - ax, bz - az) || 1,
          ux = (bx - ax) / l,
          uz = (bz - az) / l,
          t = klem((x - ax) * ux + (z - az) * uz, 0, l);
        for (const e of [0, 6, -6, 13, -13, 22, -22]) {
          const q = t + e;
          if (q < 0 || q > l) continue;
          const px = ax + ux * q,
            pz = az + uz * q;
          K.push([Math.hypot(px - x, pz - z), px, pz, ux, uz, w.h]);
        }
      }
    }
    K.sort((p, q) => p[0] - q[0]);
    for (const [, px, pz, ux, uz, h] of K.slice(0, 400)) {
      const mee = -Math.sin(kijk) * ux - Math.cos(kijk) * uz >= 0 ? 1 : -1;
      for (const r of [mee, -mee]) {
        const dx = ux * r,
          dz = uz * r,
          k = Math.atan2(-dx, -dz);
        for (const o of [Math.min(1.5, h * 0.52), 0.6, 0]) {
          const X = px - dz * o,
            Z = pz + dx * o;
          if (!a.past(X, Z, k)) continue;
          const n = vrij(X, Z, k);
          if (n === ver.length) return [X, Z, k];
          // nergens echt ruim? Dan de plek met de meeste ruimte ervoor
          if (n > ruimst) [krap, ruimst] = [[X, Z, k], n];
        }
      }
    }
    return krap;
  }
  /** klaarzetten: staat hij al in de buurt, dan loop je ernaartoe; anders wordt hij gebracht */
  async neem(soort) {
    const v = await this.haal(soort),
      { S } = this,
      d = v.g.visible ? Math.hypot(v.x - S.x, v.z - S.z) : 1e9;
    // een Chinook die na een sprong nog zonder jou rondvliegt, haalt je op
    if (d > (v.lucht ? 60 : 40) || v.buiten || (v.lucht && !v.staat)) {
      const p = v.lucht
        ? v.vrijePlek(S.x - Math.sin(S.kijk) * v.voorJe, S.z - Math.cos(S.kijk) * v.voorJe, 220)
        : this.wegplek(S.x, S.z, S.kijk, v, S.h);
      if (!p) return null;
      v.neerzetten(p[0], p[1], p[2] ?? S.kijk + (v.lucht ? 0.5 : 0), p[3]);
    }
    v.toon(true);
    v.motor = true;
    v.landt = v.doel = null;
    v.klepOpen = false;
    this.uit = false;
    this.v = this.M.eigen = v;
    this.R.begin(v);
    this.zetBinnen();
    return v;
  }
  /** verplaatsen via de kaart, zonder uit te stappen */
  breng(x, z) {
    const { v } = this;
    if (v.lucht) {
      const y = Math.max(v.pos.y, this.M.hoogte(x, z) + 45);
      v.pos.set(x, y, z);
      v.v.multiplyScalar(0.2);
      v.staat = false;
      v.landt = null;
      v.toeren = 1;
      v.sprong = true;
    } else {
      const p = this.wegplek(x, z, v.kijk, v);
      if (p) v.neerzetten(...p);
    }
    this.R.begin(v);
  }
  /** uit de Chinook springen; geeft waarom het niet kan, of niets als je springt */
  async spring() {
    const c = this.v,
      mag = () =>
        this.v !== c || c?.soort !== 'chinook'
          ? 'niet'
          : c.staat || c.boven < LAAGSTE
            ? 'laag'
            : this.opHetLand(c.x, c.z)
              ? ''
              : 'buiten';
    if (mag()) return mag();
    const v = await this.haal('parachute');
    if (mag()) return mag();
    // eerst gaat de laadklep open; stil() laat weten wanneer
    c.klepOpen = true;
    await new Promise((klaar) => (this.opKlep = klaar));
    // net over de rand gevlogen geeft niet: de wind blaast je terug
    if (mag() && mag() !== 'buiten') {
      c.klepOpen = false;
      return mag();
    }
    // van de laadklep af, met de vaart van de Chinook nog mee
    const s = Math.sin(c.kijk),
      n = Math.cos(c.kijk);
    for (const l of [c.in, c.traag]) for (const k in l) l[k] = 0;
    // de copiloot blijft rondjes vliegen en landt als jij beneden bent
    c.landt = null;
    c.doel = { x: c.x, z: c.z, r: 90, h: c.pos.y };
    c.U.uBinnen.value = 0;
    this.uit = false;
    v.spring(c.x + s * 8.7, c.pos.y + 0.6, c.z + n * 8.7, c.v, c.kijk);
    this.v = this.M.eigen = v;
    this.R.begin(v);
    this.zetBinnen();
  }
  /** wil uitstappen. Geeft een tekst als dat nog niet meteen kan. */
  stapUit() {
    const { v } = this;
    if (!v) return;
    if (v.soort === 'parachute') return v.staat ? this.klaar() : 'hangt';
    if (v.lucht && !v.staat) {
      if (v.landt) {
        // tweede keer: meteen op de grond
        v.neerzetten(v.landt[0], v.landt[1], v.kijk);
        return this.klaar();
      }
      this.uit = true;
      if (this.opHetLand(v.x, v.z)) {
        v.land();
        return 'landt';
      }
      // zover weg is niets om op te lopen: hij brengt je naar de dichtstbijzijnde rand
      v.land(...this.M.naarLand(v.x, v.z, 90));
      return 'terug';
    }
    if (v.lucht && !this.opHetLand(v.x, v.z)) return 'buiten';
    if (!v.lucht && v.snelheid > 1.2) {
      this.uit = true;
      return 'remt';
    }
    return this.klaar();
  }
  opHetLand(x, z) {
    return this.M.opLand(x, z, 20);
  }
  /** de dichtstbijzijnde plek waar je kunt lopen; onder een parachute kom je ook midden in het spoor of een sloot neer */
  loopplek(x, z) {
    const { S } = this;
    for (let r = 0; r < 600; r += r < 40 ? 0.5 : 4)
      for (let i = 0, n = Math.max(1, Math.min(64, Math.ceil(r * 3))); i < n; i++) {
        const w = (i / n) * 2 * Math.PI,
          X = x + Math.cos(w) * r,
          Z = z + Math.sin(w) * r;
        if (!S.raak(X, Z) && !S.stoot(X, Z)) return [X, Z];
      }
    return [x, z];
  }
  klaar() {
    const { v, S } = this,
      s = Math.sin(v.kijk),
      c = Math.cos(v.kijk),
      o = v.lucht ? v.voet[0] + 1.15 : v.voet[0] + 0.84;
    v.motor = false;
    v.landt = null;
    this.uit = false;
    this.v = null;
    v.U.uBinnen.value = 0;
    for (const k in v.in) v.in[k] = 0;
    if (v.soort === 'parachute') {
      const c = this.vloot.chinook;
      v.toon(false);
      S.zet(...this.loopplek(...this.M.naarLand(v.x, v.z, 24)), v.kijk);
      c.doel = null;
      if (!c.staat) c.land(S.x, S.z);
      this.opUit?.(v);
      return 'uit';
    }
    // links ernaast, en er schuin naar kijken
    S.zet(v.x - c * o - s * 0.4, v.z + s * o - c * 0.4, v.kijk - 0.5, v.h);
    this.opUit?.(v);
    return 'uit';
  }
  zetBinnen() {
    if (!this.v) return;
    const s = this.R.stand[this.v.soort];
    this.v.U.uBinnen.value = BINNEN.has(s) ? 1 : 0;
    this.v.binnenin?.(s === 'ogen');
  }
  camera(n, terug) {
    const s = n === undefined ? this.R.volgende(this.v, terug ? -1 : 1) : this.R.kies(this.v, n);
    this.zetBinnen();
    return CAMERA[this.v.soort][s];
  }
  invoer(dt) {
    const { v, S, pad: p, duim: d } = this,
      t = S.t,
      i = v.in;
    if (this.zelf) {
      Object.assign(i, this.zelf(v), { tempo: null });
      if (this.wachten) Object.assign(i, { gas: 0, turbo: 0, hand: 1 });
      return;
    }
    const as = (a, b) => (t[a] || 0) - (t[b] || 0),
      x = klem(as('r', 'l') + as('dr', 'dl') + S.joy[0] + (p?.lx || 0), -1, 1),
      y = klem(as('v', 'a') - S.joy[1] - (p?.ly || 0), -1, 1);
    if (v.lucht) {
      i.v = y;
      i.d = x;
      i.z = klem(as('e', 'q') + (p?.rb || 0) - (p?.lb || 0), -1, 1);
      i.h = klem((t.op || 0) - (t.snel || 0) + d.op - d.neer + (p?.rt || 0) - (p?.lt || 0), -1, 1);
    } else {
      // met een duim op een pedaal is de joystick alleen om te sturen
      const joy = d.gas || d.rem ? 0 : S.joy[1],
        g = klem((t.v || 0) - (joy < 0 ? joy * 1.15 : 0) + (p?.rt || 0) + (d.gas || 0), 0, 1),
        // een klein stukje naar achter is nog sturen, daarna rem je zo hard als je trekt
        r = klem((t.a || 0) + Math.max(0, joy - 0.2) * 1.4 + (p?.lt || 0) + (d.rem || 0), 0, 1);
      // toetsen zijn aan of uit; een klein beetje inloop maakt sturen rustig
      i.stuur = inloop(i.stuur, x, dt);
      i.gas = this.uit ? 0 : g;
      i.rem = this.uit ? 1 : r;
      i.hand = t.op || d.hand || p?.b ? 1 : 0;
      i.turbo = t.snel || d.turbo || p?.a ? 1 : 0;
      // bij het aftellen van een race sta je nog op de rem
      if (this.wachten) Object.assign(i, { gas: 0, turbo: 0, hand: 1 });
      i.tempo = null;
      if (v.soort === 'auto' && !this.uit) this.tempo?.stuur(i, v, dt);
    }
    if (p && (p.rx || p.ry)) this.R.draai(-p.rx * dt * 2.4, -p.ry * dt * 1.7);
  }
  /** een stap verder; geeft de plek van de camera */
  tik(dt) {
    const { v, S } = this;
    this.invoer(dt);
    v.tik(dt);
    if (this.uit && !v.lucht && v.snelheid < 0.4) {
      this.klaar();
      return null;
    }
    if (v.af) {
      this.klaar();
      return null;
    }
    S.x = v.x;
    S.z = v.z;
    S.kijk = v.kijk;
    S.h = v.lucht ? 0 : v.h;
    if (v.lucht) v.k?.heli(v, this.naam(v.x, v.z));
    else v.k?.auto(v, this.naam(v.x, v.z));
    return this.R.tik(dt, v);
  }
  /** wat geparkeerd staat: rotor uit laten draaien, schaduw van het dichtstbijzijnde voertuig tekenen */
  stil(dt) {
    // de laadklep is ver genoeg open om te springen, of je zit er niet meer in
    if (this.opKlep && !(this.v?.soort === 'chinook' && this.v.klepStand < 0.8)) {
      this.opKlep();
      this.opKlep = null;
    }
    let beste = null;
    for (const v of Object.values(this.vloot)) {
      if (!v.g.visible || v === this.v) continue;
      v.tik(dt);
      if (v.lucht) {
        // zonder jou geland: motor uit. In de lucht hoort zijn schaduw niet bij de vaste dingen
        if (v.staat) v.motor = false;
        if (v.sch.visible !== v.staat) {
          v.sch.visible = v.staat;
          this.M.schp = null;
        }
      }
      const d = Math.hypot(v.x - this.S.x, v.z - this.S.z);
      if (!beste || d < beste[0]) beste = [d, v];
    }
    this.M.eigen = this.v || (beste && beste[0] < 260 ? beste[1] : null);
  }
}
