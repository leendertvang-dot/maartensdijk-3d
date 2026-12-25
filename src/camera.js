// Camerastanden voor auto en helikopter. Elke stand geeft een plek, kijkrichting, rol en beeldhoek.
import * as T from 'three';

const naar = (dt, k) => 1 - Math.exp(-dt * k),
  klem = (v, a, b) => Math.max(a, Math.min(b, v)),
  hoekje = (a) => ((((a + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI;
export const STANDEN = {
  heli: ['achter', 'cockpit', 'neus', 'zij', 'rondom', 'grond', 'boven'],
  f35: ['achter', 'cockpit', 'neus', 'vleugel', 'rondom', 'grond', 'boven'],
  chinook: ['achter', 'cockpit', 'neus', 'rondom', 'grond', 'boven'],
  parachute: ['achter', 'ogen', 'rondom', 'grond', 'boven'],
  auto: ['achter', 'stuur', 'kap', 'wiel', 'rondom', 'weg', 'boven'],
  trekker: ['achter', 'stuur', 'kap', 'wiel', 'rondom', 'weg', 'boven'],
};
// waar de vaste camera's zitten, en hoe ver en hoe hoog je er achteraan rijdt
const HELI = { neus: [0, 0.62, -2.35], ver: 14.5, op: 0.6, ruim: 5, boven: 58, langs: 7.5, buig: -0.1 };
const AUTO = { kap: [0, 1.03, -0.72], wiel: [-1.36, 0.62, 0.35], ver: 5.7, op: 0.42, kijk: 0.18, buig: -0.05 };
export const BINNEN = new Set(['cockpit', 'stuur']);
const LOS = new Set(['achter', 'rondom', 'boven']);

export class Regie {
  constructor(M) {
    this.M = M;
    this.stand = {
      heli: 'achter',
      f35: 'achter',
      chinook: 'achter',
      parachute: 'achter',
      auto: 'achter',
      trekker: 'achter',
    };
    this.dk = this.dh = 0; // eigen kijkrichting, bovenop de stand
    this.rust = 9;
    this.zoom = 1;
    this.volg = 0;
    this.af = 0;
    this.post = null;
    this.uit = { x: 0, y: 0, z: 0, kijk: 0, hoogte: 0, o: {} };
    this.a = new T.Vector3();
    this.b = new T.Vector3();
    this.q = new T.Quaternion();
    this.e = new T.Euler(0, 0, 0, 'YXZ');
  }
  begin(v) {
    this.dk = this.dh = 0;
    this.rust = 9;
    this.volg = v.kijk;
    this.af = 0;
    this.post = null;
    this.hoogDoel = undefined;
  }
  kies(v, n) {
    const l = STANDEN[v.soort];
    this.stand[v.soort] = typeof n === 'number' ? l[((n % l.length) + l.length) % l.length] : n;
    this.begin(v);
    return this.stand[v.soort];
  }
  volgende(v, stap = 1) {
    return this.kies(v, STANDEN[v.soort].indexOf(this.stand[v.soort]) + stap);
  }
  draai(dk, dh) {
    this.dk += dk;
    this.dh = klem(this.dh + dh, -1.5, 1.5);
    this.rust = 0;
  }
  schuif(f) {
    this.zoom = klem(this.zoom * f, 0.55, 2.6);
  }
  /** kijken vanaf een vast punt op het voertuig, meebewegend met de romp */
  vast(v, x, y, z, kijk, hoogte, fov, near) {
    const u = this.uit,
      m = v.anker || v.g;
    m.localToWorld(this.a.set(x, y, z));
    m.getWorldQuaternion(this.q);
    this.q.multiply(new T.Quaternion().setFromEuler(this.e.set(hoogte + this.dh, kijk + this.dk, 0)));
    this.e.setFromQuaternion(this.q, 'YXZ');
    Object.assign(u, { x: this.a.x, y: this.a.y, z: this.a.z, kijk: this.e.y, hoogte: this.e.x });
    u.o = { rol: this.e.z, fov, near };
    return u;
  }
  /** van plek a naar punt b kijken */
  richt(ax, ay, az, bx, by, bz, fov, near) {
    const dx = bx - ax,
      dy = by - ay,
      dz = bz - az;
    Object.assign(this.uit, {
      x: ax,
      y: ay,
      z: az,
      kijk: Math.atan2(-dx, -dz),
      hoogte: Math.atan2(dy, Math.hypot(dx, dz)),
    });
    this.uit.o = { fov, near };
    return this.uit;
  }
  /** hoe ver kan de camera naar achteren zonder in een muur, dak of boom te komen; heli: zoveel meter is sowieso vrij, in de lucht */
  ruimte(p, dx, dy, dz, ver, heli) {
    const M = this.M;
    for (let t = heli || 1.5; t <= ver; t += 0.5) {
      const x = p.x + dx * t,
        y = p.y + dy * t,
        z = p.z + dz * t,
        h = heli ? M.hoogte(x, z) : M.dakhoogte(x, z);
      if (y < h + 0.25 || y < 0.35) return Math.max(heli || 1.6, t - 0.7);
    }
    return ver;
  }
  tik(dt, v, dtEcht = dt) {
    this.rust += dt;
    const heli = !!v.lucht,
      s = this.stand[v.soort],
      snel = v.snelheid,
      plek = v.beeld || (heli ? HELI : AUTO);
    // na een tijdje niet kijken draait de blik terug, behalve als je zelf rondkijkt of stilstaat
    if (s !== 'rondom' && this.rust > 1.8 && (snel > 3 || !LOS.has(s))) {
      const k = naar(dt, 2.2);
      this.dk += hoekje(-this.dk) * k;
      if (snel > 3 || BINNEN.has(s)) this.dh += -this.dh * k;
    }
    const breed = this.M.fov - 54;
    if (s === 'cockpit') {
      const [x, y, z] = v.model.oog;
      this.dk = klem(this.dk, -2.7, 2.7);
      return this.vast(v, -y, z, -x, 0, plek.buig, 66 + breed, 0.06);
    }
    if (s === 'ogen') {
      const o = v.ogen();
      Object.assign(this.uit, { x: o.x, y: o.y, z: o.z, kijk: v.kijk + this.dk });
      this.uit.hoogte = klem(o.hoogte + this.dh, -1.5, 1.4);
      this.uit.o = { rol: o.rol, fov: 66 + breed, near: 0.06 };
      return this.uit;
    }
    if (s === 'stuur') {
      const [x, y, z] = v.oog || v.model.oog;
      this.dk = klem(this.dk, -2.7, 2.7);
      // het hoofd leunt een beetje mee in de bocht
      return this.vast(
        v,
        -y + klem(-v.stuur * snel * 0.004, -0.03, 0.03),
        z,
        -x,
        v.stuur * 0.16,
        plek.buig,
        60 + breed,
        0.05,
      );
    }
    if (s === 'kap') return this.vast(v, ...plek.kap, 0, -0.07, 60 + breed + snel * 0.12, 0.12);
    if (s === 'wiel') return this.vast(v, ...plek.wiel, 0.1, -0.05, 56 + breed + snel * 0.14, 0.1);
    if (s === 'neus') {
      // camera in een bol onder de neus: blijft waterpas
      const m = v.g;
      m.localToWorld(this.a.set(...plek.neus));
      this.uit.kijk = v.kijk + this.dk;
      this.uit.hoogte = klem(-0.34 + this.dh, -1.55, 0.7);
      Object.assign(this.uit, { x: this.a.x, y: this.a.y, z: this.a.z });
      this.uit.o = { rol: v.rol * 0.35, fov: (62 + breed) / Math.sqrt(this.zoom) };
      return this.uit;
    }
    if (s === 'vleugel') return this.vast(v, -4.6, 3.1, 4.6, -0.62, -0.1, 62 + breed, 0.1);
    if (s === 'zij') return this.vast(v, -1.02, 1.62, 0.12, 1.12, -0.24, 62 + breed, 0.08);
    const p = this.b.copy(v.midden);
    if (heli) p.addScaledVector(v.v, 0);
    if (s === 'boven') {
      const h = (heli ? plek.boven : 30) * this.zoom;
      this.volg += hoekje(v.kijk - this.volg) * naar(dt, 1.4);
      const f = Math.min(heli ? 15 : 8, snel * (heli ? 0.4 : 0.45)) * Math.min(1, this.zoom);
      this.af += (f - this.af) * naar(dt, 1.2);
      Object.assign(this.uit, {
        x: p.x - Math.sin(v.kijk) * this.af,
        y: Math.max(p.y + h, 0),
        z: p.z - Math.cos(v.kijk) * this.af,
        kijk: this.volg + this.dk,
        hoogte: klem(-1.5 + Math.max(0, this.dh), -1.5, -0.6),
      });
      this.uit.o = { fov: 50 + breed };
      return this.uit;
    }
    if (s === 'grond' || s === 'weg') return this.langs(dt, v, heli, p);
    if (v.doel && s === 'achter') return this.gids(dt, v, p);
    this.gk = undefined;
    // achter en rondom: een onzichtbare arm
    if (s === 'rondom') {
      if (this.rust > 2.5) this.dk += dt * 0.16;
      this.volg = v.kijk * 0; // vaste windrichting, de wereld draait niet mee
    } else {
      // in een race kijkt hij waar je heen gaat en al een beetje de bocht in, dus in een drift zie je de zijkant van de auto
      const race = v.wat?.soepel && s === 'achter',
        wil = race ? v.kijk - v.glij * 0.75 + v.bocht * 0.1 : v.kijk;
      this.volg += hoekje(wil - this.volg) * naar(dt, heli ? 2.1 : race ? 5 : 3.2 + snel * 0.05);
    }
    // bij hard optrekken blijft de camera even achter
    this.sleep = (this.sleep || 0) + ((v.naduw || 0) * 5 - (this.sleep || 0)) * naar(dt, 1.6);
    // in een race rekt de arm mee met optrekken en remmen
    const soepel = v.wat?.soepel ? 1 : 0;
    this.rek = (this.rek || 0) + (soepel * klem((v.trekt || 0) * 0.055, -0.7, 0.9) - (this.rek || 0)) * naar(dt, 3);
    this.leun =
      (this.leun || 0) + (soepel * klem((v.bocht || 0) * snel * 0.0024, -0.05, 0.05) - (this.leun || 0)) * naar(dt, 4);
    const basis = heli
        ? plek.ver + this.sleep + Math.min(4, snel * 0.07)
        : plek.ver + Math.min(1.5, snel * 0.03) + (v.druk || 0) * 0.9 + this.rek,
      ver = basis * this.zoom * (s === 'rondom' ? 1.1 : 1),
      hk = klem((plek.neer ?? (heli ? -0.3 : -0.17)) + this.dh, -1.35, 0.5),
      k = this.volg + this.dk,
      dx = Math.sin(k) * Math.cos(hk),
      dy = -Math.sin(hk),
      dz = Math.cos(k) * Math.cos(hk);
    p.y += plek.op;
    const r = this.ruimte(p, dx, dy, dz, ver, heli ? plek.ruim : 0);
    // een paal of tak langs de weg laat de camera in een race niet verspringen
    this.af = this.af ? (r < this.af && !soepel ? r : this.af + (r - this.af) * naar(dt, r < this.af ? 9 : 3)) : r;
    const d = Math.min(this.af, ver),
      cx = p.x + dx * d,
      cz = p.z + dz * d,
      cy = Math.max(p.y + dy * d, this.M.dakhoogte(cx, cz) + 0.4);
    // iets voor het voertuig uit kijken: zo zie je waar je heen gaat
    const vk = s === 'achter' ? (plek.voor ?? (heli ? 9 : 2.4)) : 0;
    this.richt(
      cx,
      cy,
      cz,
      p.x - Math.sin(k) * vk,
      p.y + (heli ? 0.3 + vk * 0.16 : plek.kijk),
      p.z - Math.cos(k) * vk,
      (heli ? 54 : 52) + breed + Math.min(13, snel * (heli ? 0.16 : 0.3)) + (v.druk || 0) * 9,
      heli ? undefined : 0.12,
    );
    if (heli && vk) this.uit.o.rol = v.rol * 0.1;
    if (soepel && vk) this.uit.o.rol = this.leun;
    if (v.tril && s === 'achter') {
      this.uit.kijk += v.tril * 0.0016 * Math.sin(v.tijd * 67);
      this.uit.hoogte += v.tril * 0.0022 * Math.sin(v.tijd * 79 + 1);
    }
    return this.uit;
  }
  /** iemand langs de kant die meekijkt; kiest een nieuwe plek als je voorbij bent */
  /** rondvlucht: schuin achter de helikopter, met de bezienswaardigheid ernaast in beeld */
  gids(dt, v, p) {
    const g = v.doel,
      k = Math.atan2(p.x - g.x, p.z - g.z);
    this.gk = (this.gk ?? k) + hoekje(k - (this.gk ?? k)) * naar(dt, 1.3);
    // op een smal scherm moeten helikopter en doel dichter bij elkaar in beeld
    const smal = this.M.cam.aspect < 1.15,
      w = this.gk + (smal ? 0.2 : 0.42) + this.dk,
      ver = (smal ? 24 : 16.5) * this.zoom,
      op = klem(5 - this.dh * 14, -4, 15),
      f = 0.55;
    this.richt(
      p.x + Math.sin(w) * ver,
      p.y + op,
      p.z + Math.cos(w) * ver,
      p.x + (g.x - p.x) * f,
      p.y + ((g.top || 8) - p.y) * f,
      p.z + (g.z - p.z) * f,
      this.M.fov,
    );
    // plaats voor het bord: op een breed scherm links, op een smal scherm bovenin
    if (smal) this.uit.hoogte += 0.2;
    else this.uit.kijk += 0.22;
    this.volg = this.uit.kijk;
    return this.uit;
  }
  langs(dt, v, heli, p) {
    const M = this.M,
      snel = v.snelheid,
      o = this.post,
      // een auto rijdt onder de bomen door: alleen muren en daken staan dan in de weg
      top = (x, z) => (heli ? M.hoogte(x, z) : M.dakhoogte(x, z)),
      zicht = (x, y, z) => {
        const n = 14;
        for (let i = 1; i < n; i++) {
          const t = i / n;
          if (top(x + (p.x - x) * t, z + (p.z - z) * t) > y + (p.y - y) * t + 0.2) return false;
        }
        return true;
      },
      // geen takken pal voor de lens
      open = (x, z) => {
        for (let i = 0; i < 16; i++) {
          const w = i * 0.785,
            r = i < 8 ? 3 : 6.5;
          if (M.hoogte(x + Math.cos(w) * r, z + Math.sin(w) * r) > 3) return false;
        }
        return true;
      },
      kies = () => {
        const f = [-Math.sin(v.kijk), -Math.cos(v.kijk)],
          vooruit = heli ? 26 + snel * 2.2 : 14 + snel * 1.7;
        let beste = null;
        for (let i = 0; i < 26; i++) {
          const w = (Math.random() - 0.5) * (heli ? 2.4 : 0.5),
            c = Math.cos(w),
            s = Math.sin(w),
            r = vooruit * (0.7 + Math.random() * 0.6),
            opzij = heli ? 0 : (Math.random() < 0.5 ? -1 : 1) * (3.4 + Math.random() * 3),
            x = p.x + (f[0] * c - f[1] * s) * r - f[1] * opzij,
            z = p.z + (f[1] * c + f[0] * s) * r + f[0] * opzij;
          if (M.vast(x, z) || M.dakhoogte(x, z) > 0.3 || (heli && !open(x, z))) continue;
          const y = heli ? 1.75 : 0.55 + Math.random() * 1.1,
            goed = zicht(x, y, z);
          if (!beste || goed) beste = { x, y, z, t: 0, weg: 0 };
          if (goed) break;
        }
        if (beste) return beste;
        // nergens plek: waar je net vandaan komt is het in elk geval vrij
        const x = p.x - f[0] * (heli ? 24 : 7),
          z = p.z - f[1] * (heli ? 24 : 7);
        return { x, y: 1.7 + (heli ? M.hoogte(x, z) : 0), z, t: 0, weg: 0 };
      };
    if (!o) this.post = kies();
    else {
      o.t += dt;
      const d = Math.hypot(o.x - p.x, o.z - p.z);
      o.weg = zicht(o.x, o.y, o.z) ? 0 : o.weg + dt;
      if (o.t > 1.5 && (d > (heli ? 190 + snel * 2.6 : 62) || o.weg > (heli ? 2.2 : 1.4))) this.post = kies();
    }
    const q = this.post,
      d = Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z),
      f = (2 * Math.atan(((heli ? (v.beeld || HELI).langs : 3.6) * this.zoom) / d) * 180) / Math.PI;
    return this.richt(q.x, q.y, q.z, p.x, p.y, p.z, klem(f, heli ? 9 : 12, 62));
  }
}
