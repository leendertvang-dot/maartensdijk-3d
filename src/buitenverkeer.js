// Auto's en fietsers in het land rond het dorp. Ze rijden op de echte wegen van wegennet.js, altijd ergens in jouw buurt.
import * as T from 'three';
import { volg } from './weg.js';
import { Route } from './wegennet.js';
import { Fietser, MAAT, Schaduwen, raakt } from './verkeer.js';

const DICHTBIJ = 110, // nieuw verkeer verschijnt tussen deze afstanden, waar je niet kijkt
  VERAF = 340,
  WEG = 470, // verder weg dan dit telt het niet meer mee
  // nummers voor de bewegingsvector die buiten het dorp niemand gebruikt; wie er geen heeft, krijgt 19: snel veranderend
  NRS = [35, 36, 37, 38, 26, 33],
  hoekje = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export class BuitenVerkeer {
  /** dorp = het gewone verkeer, voor de toeter */
  constructor(M, net, leven, [autos, fietsers] = [8, 3], dorp = null) {
    Object.assign(this, { M, net, dorp, aan: true, slot: new Map(), zoek: 0 });
    this.g = new T.Group();
    this.kijk = new T.Vector3();
    M.voertuigen.add(this.g);
    this.L = Array.from({ length: autos + fietsers }, (_, i) => {
      const a = { nr: 19, v: 0, wacht: 0, rol: 0, weg: true, x: 1e6, z: 1e6, kijk: 0 };
      if (i < autos) {
        const soort = [1, 0, 2, 3, 0, 2, 1, 0][i % 8];
        a.auto = M.D.los(soort, [4, 1, 7, 0, 9, 5, 2, 8][i % 8], 19);
        Object.assign(a, { maat: MAAT[soort], nu: new T.Matrix4(), vorig: new T.Matrix4(), g: a.auto.g });
      } else {
        a.fiets = new Fietser(M, leven, 19, i % 2, i);
        Object.assign(a, { maat: a.fiets.maat, nu: a.fiets.nu, vorig: a.fiets.vorig, g: a.fiets.g });
      }
      a.geduld = 5 + ((i * 2.7) % 8);
      a.pit = 0.92 + ((i * 0.37) % 0.16);
      a.g.visible = false;
      this.g.add(a.g);
      return a;
    });
    this.schaduw = new Schaduwen(M, this.L.length);
    this.g.add(this.schaduw.o);
  }
  get stukken() {
    return this.L.filter((a) => !a.weg);
  }
  toon(a) {
    this.aan = a;
    this.g.visible = a;
  }
  /** zet a ergens neer waar je hem niet ziet verschijnen; eerste = ook in beeld mag */
  nieuw(a, oog, eerste) {
    const K = this.net.plekken(oog.x, oog.z, eerste ? 40 : DICHTBIJ, VERAF, !!a.fiets),
      { kijk } = this;
    // op weinig weg hoort weinig verkeer
    if (this.stukken.length > 1 + K.length / 1.6) return false;
    for (let i = 0; i < 12 && K.length; i++) {
      const [p] = K.splice(Math.floor(Math.random() * K.length), 1),
        d = Math.hypot(p.x - oog.x, p.z - oog.z);
      if (!eerste && d < 300 && ((p.x - oog.x) * kijk.x + (p.z - oog.z) * kijk.z) / d > 0.45) continue;
      if (this.L.some((b) => !b.weg && Math.hypot(b.x - p.x, b.z - p.z) < 30)) continue;
      const route = new Route(this.net, p, !!a.fiets);
      Object.assign(a, { route, s: 3, v: route.tempo(p.q) * 0.7, weg: false, sprong: true, wacht: 0 });
      this.plaats(a, 0);
      return true;
    }
    return false;
  }
  weghalen(a) {
    a.weg = true;
    a.g.visible = false;
    a.x = a.z = 1e6;
    for (const [k, b] of this.slot) if (b === a) this.slot.delete(k);
  }
  /** jij en stil zoals in leven.js, overweg = die bij station Hollandsche Rading */
  tik(dt, jij, stil = [], overweg) {
    if (!this.aan) return;
    this.overweg = overweg;
    const { L } = this,
      oog = this.M.cam.position,
      leeg = L.every((a) => a.weg);
    this.M.cam.getWorldDirection(this.kijk).setY(0).normalize();
    this.zoek -= dt;
    for (const a of L) {
      if (a.weg) continue;
      const d = Math.hypot(a.x - oog.x, a.z - oog.z);
      if (d > WEG || (a.wacht > 25 && d > 90) || (a.route.eind && a.s > a.route.tot - 6 && d > 60)) this.weghalen(a);
    }
    if (this.zoek <= 0) {
      this.zoek = 0.7;
      if (leeg) for (const a of L) this.nieuw(a, oog, true);
      else {
        const a = L.find((q) => q.weg);
        if (a) this.nieuw(a, oog, false);
      }
    }
    const mens = (jij ? [jij, ...stil] : stil).map((j) => ({ vx: 0, vz: 0, ...j, eigen: true }));
    for (const a of L) if (!a.weg) this.rijd(a, mens, dt);
  }
  rijd(a, mens, dt) {
    const { route } = a,
      half = a.maat[0] / 2,
      rem = a.fiets ? 1.2 : 2;
    route.verder(a.s, 95);
    // wachten ze op elkaar, dan neemt een van de twee na een tijdje voorrang; voor jou blijft hij staan
    if (a.wacht > a.geduld) a.door = 5;
    a.door = Math.max(0, (a.door || 0) - dt);
    // zit het echt muurvast, dan rijdt hij er stapvoets langs
    if (a.wacht > a.geduld + 14) a.klem = 4;
    a.klem = Math.max(0, (a.klem || 0) - dt);
    let kop = null;
    const voor = (gat, v, eigen) => {
      if (!kop || gat < kop.gat) kop = { gat, v, eigen };
    };
    // wie staat of rijdt er op het stuk dat ik nog ga afleggen?
    const p = {},
      ver = Math.min(70, 12 + a.v * 4),
      dicht = [...mens, ...this.L].filter(
        (b) =>
          b !== a &&
          !b.weg &&
          (b.eigen || !a.klem) &&
          Math.hypot(b.x - a.x, b.z - a.z) < ver + 8 &&
          !this.tegen(a, b) &&
          !this.eerst(a, b),
      );
    if (dicht.length)
      for (let d = 0; d < ver; d += 1.5) {
        route.op(a.s + d, p);
        for (const b of dicht) {
          const breed = (a.maat[1] + b.maat[1]) / 2 + (b.eigen ? 0.5 : 0.25),
            u = (b.x - p.x) * -Math.sin(p.kijk) + (b.z - p.z) * -Math.cos(p.kijk),
            o = (b.x - p.x) * Math.cos(p.kijk) - (b.z - p.z) * Math.sin(p.kijk);
          if (Math.abs(o) > breed || u < -0.8 || u > 1.6 || (d < 1 && u < 0)) continue;
          const vb = b.eigen ? -b.vx * Math.sin(p.kijk) - b.vz * Math.cos(p.kijk) : b.v;
          voor(d + u - half - (b.maat[1] < 0.7 && b.eigen ? 0.4 : b.maat[0] / 2), Math.max(0, vb), b.eigen);
        }
      }
    // een kruispunt is voor een tegelijk
    for (const k of route.kruis) {
      const naar = k.in - half - 1 - a.s;
      if (a.s - half > (k.uit ?? 1e9)) {
        if (this.slot.get(k.k) === a) this.slot.delete(k.k);
      } else if (naar > -1 && naar < 10 + (a.v * a.v) / (2 * rem)) {
        const b = this.slot.get(k.k);
        if (!b || b.weg) this.slot.set(k.k, a);
        else if (b !== a && !a.door) voor(naar, 0, false);
      }
    }
    // rood licht bij het spoor: wie nog kan stoppen, wacht voor de streep
    if (this.overweg?.rood) {
      const naar = this.overweg.streep(a.x, a.z, a.kijk);
      if (naar !== null && naar - half > -1.5 && naar < 90 && (a.v < 1 || naar - half > (a.v * a.v) / 9))
        voor(naar - half, 0, false);
    }
    if (route.eind) voor(route.tot - half - a.s, 0, false);
    const wens = Math.max(1.5, Math.min(a.klem ? 2.5 : 99, route.tempo(route.q) * a.pit, route.hard(a.s, rem * 0.7)));
    volg(a, kop, dt, Math.max(wens, a.v * 0.8), a.fiets ? 0.9 : 1.6, a.fiets ? 4 : 8);
    // in de rij voor het spoor is wachten gewoon: niet ongeduldig worden en niet verdwijnen
    if (this.overweg?.rood && Math.hypot(a.x - this.overweg.m.x, a.z - this.overweg.m.z) < 120) a.wacht = 0;
    if (kop?.eigen && a.auto && a.wacht > 5) this.dorp?.toeter(a, true, dt);
    a.s += a.v * dt;
    this.plaats(a, dt);
  }
  /** staan ze op een kruispunt al tegen elkaar, dan rijdt een van de twee meteen door; anders wachten ze allebei */
  eerst(a, b) {
    return !b.eigen && Math.hypot(b.x - a.x, b.z - a.z) < 1.8 && this.L.indexOf(a) < this.L.indexOf(b);
  }
  /** wie de andere kant op rijdt, komt je op zijn eigen helft voorbij */
  tegen(a, b) {
    return !b.eigen && Math.cos(b.kijk - a.kijk) < -0.3;
  }
  plaats(a, dt) {
    const p = a.route.op(a.s, (this.p ||= {})),
      y = this.overweg?.hoogte(p.x, p.z) || 0;
    a.x = p.x;
    a.z = p.z;
    a.kijk = a.sprong ? p.kijk : a.kijk + Math.max(-2.4 * dt, Math.min(2.4 * dt, hoekje(p.kijk - a.kijk)));
    if (a.fiets) {
      a.fiets.sprong ||= a.sprong;
      a.fiets.beweeg(p.x, y, p.z, a.kijk, a.v, 0, dt);
    } else {
      a.rol += (a.v / 0.33) * dt;
      a.auto.zet(p.x, y, p.z, a.kijk, a.rol, a.rem);
      a.vorig.copy(a.nu);
      a.nu.makeRotationY(a.kijk).setPosition(p.x, y, p.z);
      if (a.sprong) a.vorig.copy(a.nu);
    }
    a.sprong = false;
  }
  bij(oog, f) {
    if (!this.aan) return;
    // midden in het dorp gebruiken anderen deze nummers
    const buiten = this.M.buitenRand(oog.x, oog.z, 60),
      rij = this.stukken.map((a) => [Math.hypot(a.x - oog.x, a.z - oog.z, oog.y), a]).sort((p, q) => p[0] - q[0]);
    rij.forEach(([d, a], i) => {
      const ziet = this.M.blik.ziet(a.x, (a.y || 0) + 1, a.z, 4);
      a.nr = (buiten && NRS[i]) || 19;
      if (a.fiets) {
        a.fiets.U.uNr.value = a.nr;
        a.g.visible = ziet && d < 420 * f;
      } else {
        a.auto.nummer(a.nr);
        a.g.visible = true;
        a.auto.bij(ziet ? d : Infinity, f);
      }
    });
    this.schaduw.zet(this.stukken, oog);
  }
  dingen() {
    return this.aan ? this.stukken.filter((a) => a.nr !== 19).map((a) => [a.nr, a.nu, a.vorig]) : [];
  }
  raak(x, z, h) {
    return this.aan && !(h > 2) ? raakt(this.stukken, x, z) : null;
  }
}
