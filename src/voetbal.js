// Het voetbalveld op het plein van de Kingschool: twee blauwe doelen en een bal die je kunt dribbelen en schieten.
import * as T from 'three';
import { Voertuig, laadModel } from './voertuig.js';
import { LANGSTE } from './stappen.js';

const NR = 26, // bewegingsnummer van de bal
  G = 9.81,
  STAP = 1 / 240,
  BEREIK = 2.2, // zo dichtbij moet de bal liggen om te schieten
  LADEN = 0.8; // zo lang houd je vast voor een vol schot
const klem = (v, a, b) => Math.max(a, Math.min(b, v)),
  recht = new T.Quaternion();

export class Voetbal {
  /** opDoel(kant) is gezet tijdens een wedstrijd: dan kan de bal uit gaan en telt die de punten. op = { schop(kracht), stuit(kracht, paal), doelpunt(aantal), binnen() } */
  constructor(M, op = {}) {
    this.M = M;
    this.op = op;
    this.doelpunten = 0;
    this.kracht = 0; // 0 tot 1 zolang je het schot oplaadt
    this.p = new T.Vector3();
    this.v = new T.Vector3();
    this.draai = new T.Quaternion();
  }
  async laad() {
    const { M } = this,
      m = await laadModel(M.L, 'voetbal'),
      veld = new Voertuig(M, m, 0),
      bal = new Voertuig(M, m, NR);
    this.m = m;
    this.x = m.plek[0];
    this.z = -m.plek[1];
    this.y = -M.I.kuil.diep; // het plein ligt verdiept
    veld.g.scale.setScalar(m.schaal);
    veld.deel('vloer', null, { schaduw: false });
    this.fijn = [veld.deel('spijl'), veld.deel('doel')];
    bal.deel('bal');
    veld.U.uLak2.value.set(0.012, 0.085, 0.5); // blauwe doelen
    bal.U.uLak2.value.set(0.78, 0.78, 0.76);
    M.voertuigen.add(veld.g, bal.g);
    veld.zet(new T.Vector3(this.x, this.y, this.z), recht);
    // de doelen staan stil en horen dus bij de vaste dingen in de schaduwkaart
    const [b, l] = m.half;
    veld.sch.userData.bol = new T.Box3(
      new T.Vector3(this.x - b - 1, this.y, this.z - l - 2),
      new T.Vector3(this.x + b + 1, m.doel[1] + 0.3, this.z + l + 2),
    );
    M.sch.add(veld.sch);
    M.schp = null;
    this.veld = veld;
    this.vloer = veld.U; // schaduwen van bal en spelers staan in de vloer
    this.bal = bal;
    M.leven.push(this);
    this.opnieuw();
    return this;
  }
  /** bal op de middenstip */
  opnieuw() {
    this.p.set(0, this.m.vloer + this.m.bal, 0);
    this.v.set(0, 0, 0);
    this.bocht = 0;
    this.waar = 'veld';
    this.terug = 0;
    this.bal.sprong = true;
    this.zet();
  }
  /** de bal tekenen waar hij is; ook elk beeld nodig als hij stilligt */
  zet() {
    if (!this.bal) return;
    const { p, x, y, z } = this;
    this.bal.zet((this.w ||= new T.Vector3()).set(p.x + x, p.y + y, p.z + z), this.draai);
    this.veld.U.uBal.value.set(p.x + x, p.y + y, p.z + z, this.m.bal);
  }
  /** alleen het beeld van de bal, voor de herhaling */
  toon(x, y, z, q) {
    const w = (this.w ||= new T.Vector3()).set(x + this.x, y + this.y, z + this.z);
    this.bal.zet(w, (this.q ||= new T.Quaternion()).fromArray(q));
    this.veld.U.uBal.value.set(w.x, w.y, w.z, this.m.bal);
  }
  /** ligt de bal dichtbij genoeg om te schieten? */
  bij_(S) {
    return Math.hypot(this.p.x + this.x - S.x, this.p.z + this.z - S.z) < BEREIK && this.p.y < 1.2 && !this.terug;
  }
  opVeld(x, z, om = 0) {
    if (!this.bal) return false;
    const [b, l] = this.m.half;
    return Math.abs(x - this.x) < b + om && Math.abs(z - this.z) < l + om;
  }
  /** S = de speler als die te voet is, anders niets; knop = schietknop ingedrukt */
  tik(dt, S, knop) {
    this.stap(dt, S, knop);
    this.zet();
  }
  /** wat tik doet zonder te tekenen: een wedstrijd rekent meer stappen in een beeld */
  stap(dt, S, knop) {
    if (!this.bal) return;
    if (this.terug && (this.terug -= dt) <= 0) this.opnieuw();
    if (S) {
      const op = this.opVeld(S.x, S.z);
      if (op && !this.erop) this.op.binnen?.();
      this.erop = op;
      if (knop) {
        // pas als je bij de bal begint; een ingedrukte spatie van ergens anders telt niet
        if (this.kracht || (!this.knop && this.bij_(S))) this.kracht = Math.min(1, this.kracht + dt / LADEN + 1e-4);
      } else if (this.kracht) {
        if (this.bij_(S)) this.schiet(S, this.kracht);
        this.kracht = 0;
      }
      this.knop = !!knop;
      if (!this.wachtS || (this.wachtS -= dt) <= 0) {
        this.wachtS = 0;
        this.dribbel(S);
      }
    } else {
      this.kracht = 0;
      this.erop = this.knop = false;
    }
    for (this.rest = Math.min(LANGSTE, (this.rest || 0) + dt); this.rest >= STAP; this.rest -= STAP) this.beweeg(STAP);
  }
  schiet(S, k) {
    const hard = 8 + 17 * k,
      op = klem(0.1 + 0.2 * k + S.hoogte * 0.6, 0.02, 0.75);
    this.v.set(-Math.sin(S.kijk) * Math.cos(op) * hard, Math.sin(op) * hard, -Math.cos(S.kijk) * Math.cos(op) * hard);
    this.wachtS = 0.35; // even niet meteen weer tegen je eigen voet
    this.op.schop?.(0.35 + 0.65 * k);
  }
  /** tegen de bal aan lopen tikt hem voor je uit */
  dribbel(S) {
    const { p, v } = this,
      dx = p.x + this.x - S.x,
      dz = p.z + this.z - S.z,
      d = Math.hypot(dx, dz),
      r = (S.fiets ? 0.55 : 0.36) + this.m.bal;
    if (d > r || p.y > 1.7) return;
    const nx = d > 0.01 ? dx / d : -Math.sin(S.kijk),
      nz = d > 0.01 ? dz / d : -Math.cos(S.kijk),
      naar = S.vx * nx + S.vz * nz, // hoe hard je op de bal af loopt
      weg = v.x * nx + v.z * nz;
    p.x += nx * (r - d);
    p.z += nz * (r - d);
    if (weg >= naar + 0.2) return;
    if (naar > 0.4) {
      // meer mee met je looprichting dan recht van je voet af, dan blijft hij voor je
      v.x = S.vx * 1.45 + nx * naar * 0.35;
      v.z = S.vz * 1.45 + nz * naar * 0.35;
      this.op.schop?.(Math.min(0.3, naar * 0.05));
    } else {
      v.x -= nx * weg * 1.4;
      v.z -= nz * weg * 1.4;
    }
  }
  stuit(as, naar, veer, paal = false) {
    const { p, v } = this,
      k = Math.abs(v[as]);
    p[as] = naar;
    v[as] *= -veer;
    this.bocht = 0;
    if (k > 1.2) this.op.stuit?.(Math.min(1, k / 16), paal);
  }
  beweeg(dt) {
    const { p, v, m } = this,
      r = m.bal,
      [b, l] = m.half,
      [db, dh, dd] = m.doel,
      grond = r + (Math.abs(p.x) < b + 0.15 && Math.abs(p.z) < l + 1.1 ? m.vloer : 0);
    // lucht, val en rollen
    const s = v.length();
    v.multiplyScalar(1 - Math.min(0.5, 0.012 * s * dt));
    if (this.bocht) {
      // een krulbal zwaait opzij, steeds minder
      v.x += this.bocht * dt;
      this.bocht *= 1 - 0.5 * dt;
    }
    if (p.y > grond + 0.002 || v.y > 0.05) v.y -= G * dt;
    p.addScaledVector(v, dt);
    if (p.y < grond) {
      if (v.y < -0.7) {
        this.stuit('y', grond, 0.62);
        v.x *= 0.94;
        v.z *= 0.94;
      } else {
        p.y = grond;
        v.y = 0;
      }
    }
    const vlak = Math.hypot(v.x, v.z);
    if (p.y < grond + 0.01 && vlak) {
      const f = Math.max(0, vlak - (0.55 + vlak * 0.35) * dt) / vlak;
      v.x *= f;
      v.z *= f;
    }
    this.rol(v.x * dt, v.z * dt);
    if (this.waar === 'veld' || this.waar === 'uit') this.opOfUit(r, b, l, db, dh, dd);
    else if (this.waar === 'doel') {
      // tussen de spijlen achter de doellijn
      const kant = Math.sign(p.z);
      if (Math.abs(p.x) > db - r) this.stuit('x', Math.sign(p.x) * (db - r), 0.3, true);
      if (p.y > dh - r) this.stuit('y', dh - r, 0.3, true);
      if (Math.abs(p.z) > l + dd - r) this.stuit('z', kant * (l + dd - r), 0.3, true);
      if (Math.abs(p.z) < l) this.waar = 'veld';
      else if (!this.terug && Math.abs(p.z) > l + r) {
        this.terug = 2.4;
        this.doelpunten++;
        this.opDoel ? this.opDoel(kant) : this.op.doelpunt?.(this.doelpunten);
      }
    } else if (!this.terug) this.terug = this.opDoel ? 1.2 : 2.4;
  }
  /** de bal draaien omdat hij zo ver gerold is */
  rol(x, z) {
    const d = Math.hypot(x, z);
    if (d < 1e-5 || d > 2) return;
    this.draai.premultiply(
      (this.q ||= new T.Quaternion()).setFromAxisAngle(
        (this.a ||= new T.Vector3()).set(z / d, 0, -x / d),
        d / this.m.bal,
      ),
    );
  }
  /** er staat geen hek: de bal rolt gewoon over de lijn */
  opOfUit(r, b, l, db, dh, dd) {
    const { p, v } = this,
      kx = Math.sign(p.x) || 1,
      kz = Math.sign(p.z) || 1,
      Z = Math.abs(p.z);
    // tegen de buitenkant van het doel
    if (Z > l + 0.1 && Z < l + dd + r && Math.abs(p.x) < db + r && p.y < dh + r) {
      if (l + dd + r - Z < db + r - Math.abs(p.x)) this.stuit('z', kz * (l + dd + r), 0.35, true);
      else this.stuit('x', kx * (db + r), 0.35, true);
    }
    const uit = Math.abs(p.x) > b + r || (Z > l + r && !(Math.abs(p.x) < db && p.y < dh));
    if (this.opDoel) {
      if (uit) this.waar = 'uit';
    } else if (Math.abs(p.x) > b + 7 || Z > l + 7) this.waar = 'buiten'; // te ver weg: terug naar de stip
    if (this.waar !== 'veld' || Math.abs(Z - l) > 0.5) return;
    // paal en lat zijn rond, daar kan de bal alle kanten op
    const paal = (as, plek, dik = 0.05) => {
      const da = p[as] - plek,
        dz = p.z - kz * (l - 0.03),
        d = Math.hypot(da, dz);
      if (d >= r + dik || d < 1e-4) return false;
      const na = da / d,
        nz = dz / d,
        k = v[as] * na + v.z * nz;
      p[as] = plek + na * (r + dik);
      p.z = kz * (l - 0.03) + nz * (r + dik);
      if (k < 0) {
        v[as] -= 1.7 * k * na;
        v.z -= 1.7 * k * nz;
        if (k < -1.2) this.op.stuit?.(Math.min(1, -k / 14), true);
      }
      return true;
    };
    if (p.y < dh && paal('x', kx * db)) return;
    if (Math.abs(p.x) < db && paal('y', dh)) return;
    if (Math.abs(p.x) < db && p.y < dh && Math.abs(p.z) > l && v.z * kz > 0) this.waar = 'doel';
  }
  // ---- wat de motor van alles wat beweegt wil weten ----
  bij(oog, f) {
    const d = Math.hypot(oog.x - this.x, oog.z - this.z, oog.y);
    this.veld.g.visible = d < 1600;
    for (const q of this.fijn) q.visible = d < 260 + 160 * f;
    this.bal.g.visible = d < 120;
  }
  dingen() {
    return this.bal.g.visible ? [[NR, this.bal.nu, this.bal.vorig]] : [];
  }
  /** staat hier een doel? */
  raak(x, z) {
    x -= this.x;
    z -= this.z;
    const [, l] = this.m.half,
      [db, , dd] = this.m.doel,
      X = Math.abs(x),
      Z = Math.abs(z),
      dik = 0.1,
      zijkant = Math.abs(X - db) < dik && Z > l - dik && Z < l + dd + dik,
      achter = Math.abs(Z - l - dd) < dik && X < db + dik;
    return zijkant || achter ? this : null;
  }
}
