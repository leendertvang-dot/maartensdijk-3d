// Voetballen op het schoolplein: de wedstrijd laten lopen, de spelers neerzetten, de camera langs de zijlijn en de herhaling.
import * as T from 'three';
import { Wedstrijd, VELD, R } from './wedstrijd.js';
import { Spelers, Merk, laadSpeler } from './spelers.js';
import { Veld, PLEK } from './veld.js';

const klem = (v, a, b) => Math.max(a, Math.min(b, v)),
  naar = (dt, k) => 1 - Math.exp(-dt * k);
export const EERSTE = 32; // nummers voor de bewegingsvector: tien spelers en de bal
const TERUG = 2.1, // de herhaling begint zoveel seconden voor het doelpunt
  NA = 0.7,
  TRAAG = 0.5;
// kleuren in lineair licht; geel en blauw zijn ook voor kleurenblinden goed uit elkaar te houden
const TEAM = [
    { shirt: [0.82, 0.5, 0.014], broek: [0.012, 0.018, 0.05], kous: [0.82, 0.5, 0.014], keeper: [0.03, 0.34, 0.1] },
    { shirt: [0.016, 0.085, 0.42], broek: [0.64, 0.64, 0.62], kous: [0.016, 0.085, 0.42], keeper: [0.46, 0.05, 0.04] },
  ],
  HUID = [
    [0.52, 0.3, 0.2],
    [0.3, 0.155, 0.085],
    [0.58, 0.36, 0.25],
    [0.11, 0.052, 0.028],
    [0.45, 0.25, 0.16],
  ],
  HAAR = [
    [0.05, 0.028, 0.015],
    [0.012, 0.01, 0.009],
    [0.36, 0.23, 0.09],
    [0.01, 0.008, 0.007],
    [0.17, 0.06, 0.022],
  ],
  SCHOEN = [
    [0.62, 0.61, 0.58],
    [0.03, 0.03, 0.033],
    [0.55, 0.05, 0.03],
    [0.03, 0.2, 0.36],
  ];

export class Voetbal {
  constructor(M) {
    this.M = M;
    this.aan = false;
    this.o = {};
    this.uit = { x: 0, y: 0, z: 0, kijk: 0, hoogte: 0, o: {} };
    this.u = {};
    this.knop = {}; // knoppen op het scherm: schiet, pas, wissel
    this.getikt = {}; // ingedrukt sinds het vorige beeld, ook als hij alweer los is
    this.was = {};
  }
  /** model en veld ophalen; daarna staat het veld er ook voor wie voorbij loopt */
  haal() {
    return (this.bezig ||= laadSpeler(this.M.L)
      .then((model) => {
        const { M } = this;
        this.veld = new Veld(M);
        this.S = new Spelers(M, model, 10, EERSTE);
        this.merk = new Merk(M);
        M.voertuigen.add(this.S.g, this.merk.o);
        this.S.g.visible = this.merk.o.visible = false;
        // de schaduw van de spelers gaat door de kleine kaart die anders voor je voertuig is
        this.schim = {
          g: this.S.g,
          sch: this.S.sch,
          breedte: 14,
          midden: new T.Vector3(PLEK.x, 0, PLEK.z),
          kijk: 0,
          voet: [-50, -50], // geen vlek op de grond zoals onder een auto
          dof: true,
        };
        for (let i = 0; i < 10; i++) {
          const t = TEAM[i < 5 ? 0 : 1],
            k = i % 5 === 0;
          this.S.kleed(i, {
            shirt: k ? t.keeper : t.shirt,
            broek: k ? [0.02, 0.02, 0.022] : t.broek,
            kous: k ? t.keeper : t.kous,
            huid: HUID[(i * 3 + 1) % 5],
            haar: HAAR[(i * 2 + (i > 4 ? 1 : 0)) % 5],
            schoen: SCHOEN[(i * 7) % 4],
            kapsel: [1, 2, 1, 3, 2, 1, 1, 3, 2, 1][i],
            keeper: k,
            nummer: [1, 4, 7, 11, 9, 1, 5, 8, 10, 14][i],
          });
        }
        M.leven.push(this);
        return this;
      })
      .catch((e) => {
        this.bezig = null;
        throw e;
      }));
  }
  /** hoe ver je van het veld bent */
  afstand(x, z) {
    return Math.max(Math.abs(x - PLEK.x) - VELD.L, Math.abs(z - PLEK.z) - VELD.B);
  }
  begin(duur = 180) {
    this.w = new Wedstrijd({ duur, zaad: (Math.random() * 1e9) | 0 });
    this.aan = true;
    this.film = [];
    this.herhaal = null;
    this.t = 0;
    this.cx = 0;
    this.cz = 0;
    this.intro = 0;
    this.S.g.visible = this.merk.o.visible = true;
    this.S.sprong = true;
    this.veld.speel(true);
    this.meld();
  }
  stop() {
    if (!this.aan) return;
    this.aan = false;
    this.S.g.visible = this.merk.o.visible = false;
    this.veld.speel(false);
  }
  /** plek om weer verder te lopen: voor de ingang van het veld */
  get uitgang() {
    return [PLEK.x, PLEK.z + VELD.B + 2.4, 0];
  }
  // ---- knoppen: t = toetsen, joy = duim, pad = spelcontroller ----
  invoer({ t, joy, ren }, pad) {
    const { w } = this,
      as = (a, b) => (t[a] || 0) - (t[b] || 0),
      x = klem(as('r', 'l') + as('dr', 'dl') + joy[0] + (pad?.lx || 0), -1, 1),
      z = klem(as('a', 'v') + joy[1] + (pad?.ly || 0), -1, 1),
      l = Math.max(1, Math.hypot(x, z));
    w.in.x = x / l;
    w.in.z = z / l;
    w.in.ren = !!(t.snel || ren || pad?.rt > 0.3);
    const nu = {
      schiet: !!(t.op || this.knop.schiet || pad?.b || pad?.x),
      pas: !!(t.e || this.knop.pas || pad?.a),
      wissel: !!(t.q || this.knop.wissel || pad?.lb),
    };
    for (const k in this.getikt) nu[k] = true;
    this.getikt = {};
    for (const k in nu) {
      if (nu[k] === !!this.was[k]) continue;
      this.was[k] = nu[k];
      if (nu[k] && this.herhaal) this.herhaal.klaar = true;
      else if (nu[k]) w.druk(k);
      else w.laat(k);
    }
  }
  /** toets of knop gaat omlaag; zo telt een korte tik ook als er weinig beelden per seconde zijn */
  tikje(k) {
    this.getikt[k] = true;
  }
  /** een beeld verder; geeft de plek van de camera. stil = het menu staat open */
  tik(dt, spel, pad, stil) {
    const { w, S, M } = this;
    if (!stil) {
      this.t += dt;
      this.invoer(spel, pad);
      if (this.herhaal) this.speelAf(dt);
      else {
        w.tik(dt);
        this.zet(dt);
        this.neemOp();
      }
      for (const s of w.sein.splice(0)) this.seintje(s);
      this.veld.tik(dt);
      this.meld();
    }
    S.klaar();
    M.eigen = this.schim;
    return this.camera(stil ? 0 : dt);
  }
  /** spelers en bal neerzetten op waar ze tussen twee stappen in zijn */
  zet(dt) {
    const { w, S, u } = this;
    w.P.forEach((p, i) => {
      w.kijk(p, u);
      // in een bocht hangt hij naar binnen
      const draai = p.vorigK === undefined ? 0 : Math.atan2(Math.sin(p.k - p.vorigK), Math.cos(p.k - p.vorigK));
      p.vorigK = p.k;
      if (dt > 0)
        p.bocht = (p.bocht || 0) + (klem((-draai / dt) * p.snel * 0.012, -0.3, 0.3) - (p.bocht || 0)) * naar(dt, 8);
      S.beweeg(i, p, dt, this.t);
      S.plaats(i, PLEK.x + u.x, PLEK.y + u.y, PLEK.z + u.z, Math.atan2(-Math.cos(u.k), -Math.sin(u.k)));
    });
    w.kijk(w.bal, u);
    S.plaatsBal(PLEK.x + u.x, PLEK.y + u.y, PLEK.z + u.z, R);
    this.bal = [u.x, u.y, u.z];
    const j = w.P[w.jij];
    w.kijk(j, u);
    this.merk.zet(
      PLEK.x + u.x,
      PLEK.z + u.z,
      w.fase === 'spel' || w.fase === 'aftrap' ? 1 : 0,
      w.laad < 0 ? 0 : w.laad / 0.75,
    );
  }
  // ---- herhaling: de laatste seconden blijven bewaard als houdingen, niet als film ----
  neemOp() {
    const { film, S, w } = this,
      f =
        film.length > 260
          ? film.shift()
          : { D: new Float32Array(S.D.length), rol: new T.Quaternion(), nu: S.dingen.map(() => new T.Matrix4()) };
    f.t = this.t;
    f.D.set(S.D);
    f.bal = [...this.bal];
    f.rol.copy(S.rol);
    f.nu.forEach((m, i) => m.copy(S.dingen[i][1]));
    film.push(f);
    if (w.fase === 'doelpunt' && !this.gehad && w.t > 1.7) {
      this.gehad = true;
      const tot = this.t - w.t + NA,
        van = Math.max(film[0].t, this.t - w.t - TERUG);
      this.herhaal = {
        t: van,
        van,
        tot,
        kant: Math.sign(w.bal.x) || 1,
        hoek: (w.stand[0] + w.stand[1]) % 2,
        eerst: true,
      };
    } else if (w.fase !== 'doelpunt') this.gehad = false;
  }
  speelAf(dt) {
    const { herhaal: h, film, S } = this;
    h.t += dt * TRAAG;
    if (h.t >= h.tot || h.klaar) {
      this.herhaal = null;
      this.film = [];
      S.sprong = true;
      this.w.opstellen(1 - this.w.scoorde);
      this.w.bewaar();
      this.zet(0);
      this.cx = 0;
      this.opSnede?.();
      return;
    }
    let i = film.findIndex((f) => f.t > h.t);
    i = klem(i < 0 ? film.length - 1 : i, 1, film.length - 1);
    const a = film[i - 1],
      b = film[i],
      f = klem((h.t - a.t) / Math.max(1e-4, b.t - a.t), 0, 1);
    for (let j = 0; j < S.D.length; j++) S.D[j] = a.D[j] + (b.D[j] - a.D[j]) * f;
    S.dingen.forEach((d, j) => {
      d[2].copy(d[1]);
      for (let k = 0; k < 16; k++)
        d[1].elements[k] = a.nu[j].elements[k] + (b.nu[j].elements[k] - a.nu[j].elements[k]) * f;
      if (h.eerst) d[2].copy(d[1]);
    });
    this.bal = a.bal.map((v, k) => v + (b.bal[k] - v) * f);
    S.zetBal(PLEK.x + this.bal[0], PLEK.y + this.bal[1], PLEK.z + this.bal[2], a.rol.clone().slerp(b.rol, f), R);
    this.merk.o.visible = false;
    if (h.eerst) this.opSnede?.();
    h.eerst = false;
  }
  // ---- camera ----
  camera(dt) {
    const { M, w, uit, herhaal: h } = this,
      [bx, by, bz] = this.bal || [0, 0, 0],
      breed = M.cam.aspect;
    let x, y, z, kx, ky, kz, fov;
    if (h) {
      // laag bij de hoekvlag, of van achter het doel
      const s = h.kant,
        u = (h.t - h.van) / (h.tot - h.van);
      if (h.hoek) [x, y, z] = [s * (VELD.L - 1.5 - 2 * u), 1.5, VELD.B - 0.6];
      else [x, y, z] = [s * (VELD.L + 5.6), 3.3, 1.2 - 0.9 * u];
      [kx, ky, kz] = [bx * 0.75 + s * VELD.L * 0.25, 0.5 + by * 0.6, bz * 0.8];
      fov = (h.hoek ? 42 : 40) + (breed < 1 ? 16 : 0);
    } else {
      // schuin van boven langs de zijlijn, meebewegend met de bal
      const smal = breed < 1,
        ruim = klem(1.75 - breed, 0, 0.6) * 5,
        max = smal ? VELD.L - 3.5 : VELD.L - 6.2,
        baas = w.baas,
        voor = baas ? baas.dir * 1.6 : klem(w.bal.vx * 0.12, -2, 2);
      this.voor = (this.voor || 0) + (voor - (this.voor || 0)) * naar(dt, 1.3);
      this.cx += (klem(bx + this.voor, -max, max) - this.cx) * naar(dt, 3.4);
      this.cz += (klem(bz * 0.3, -2, 2) - this.cz) * naar(dt, 2.2);
      this.intro = Math.min(1, this.intro + dt / 2.6);
      const i = (1 - this.intro) ** 3; // in het begin komt hij van hoger aanzweven
      [x, y, z] = [this.cx * 0.93 - i * 9, 11.6 + ruim * 0.5 + i * 9, 20.4 + ruim + this.cz * 0.5 + i * 6];
      [kx, ky, kz] = [this.cx, 0.4 - i * 1.5, this.cz - 0.5];
      fov = smal ? 50 : 31;
    }
    const X = PLEK.x + x,
      Z = PLEK.z + z;
    if (!h) y = Math.max(y, M.hoogte(X, Z) + 1.2);
    const dx = kx - x,
      dy = ky - y,
      dz = kz - z;
    Object.assign(uit, { x: X, y, z: Z, kijk: Math.atan2(-dx, -dz), hoogte: Math.atan2(dy, Math.hypot(dx, dz)) });
    uit.o.fov = fov;
    uit.o.near = 0.3;
    this.schim.midden.set(PLEK.x + kx, 0.5, PLEK.z + (h ? bz : kz + 0.6));
    this.schim.breedte = h ? 9 : 13.5;
    return uit;
  }
  // ---- naar buiten ----
  seintje({ soort, k, x, z }) {
    if (soort === 'net') {
      const b = this.w.bal;
      this.veld.bol(b.x, b.y, b.z, b.vx || Math.sign(b.x), b.vy, b.vz);
      if (b.in) this.veld.bol(b.x, b.y, b.z, Math.sign(b.x) * 14 * k, 1, 0);
    }
    this.opSein?.(soort, k, klem((x - this.cx) / 16, -0.8, 0.8), z);
  }
  meld() {
    const { w } = this;
    this.opStand?.({ stand: w.stand, klok: w.klok, fase: w.fase, t: w.t, scoorde: w.scoorde, herhaal: !!this.herhaal });
  }
  // ---- voor de motor ----
  bij(oog) {
    this.veld.bij(oog);
    this.merk.o.visible = this.aan && !this.herhaal;
  }
  dingen() {
    return this.aan ? this.S.dingen : [];
  }
  raak(x, z) {
    return this.aan ? null : this.veld.raak(x, z);
  }
}
