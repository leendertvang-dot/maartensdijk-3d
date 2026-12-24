// Een wedstrijdje op het voetbalveld: regels, tegenstanders, medespeler en keepers. Weet niets van beeld of knoppen.
// Plekken in meters vanaf de middenstip: x opzij, z in de lengte. Blauw (ploeg 0, jij) valt aan naar +z.

const DUUR = 150, // seconden
  RUN = { jij: 4.1, sprint: 5.7, bal: 3.9, sprintBal: 5.0, maat: 4.4, ander: 4.75, anderBal: 4.0, keeper: 4.3 },
  klem = (v, a, b) => Math.max(a, Math.min(b, v)),
  START = [
    [
      [0, -1],
      [3.5, -5],
      [0, -13.2],
    ],
    [
      [0, 1],
      [-3.5, 5],
      [0, 13.2],
    ],
  ];

export class Wedstrijd {
  /** veld = Voetbal; op = { fluit(soort), schop(kracht), doel(ploeg), klaar() }; rnd is te vervangen in een test */
  constructor(veld, op = {}, rnd = Math.random) {
    this.veld = veld;
    this.op = op;
    this.rnd = rnd;
    [this.b, this.l] = veld.m.half;
    this.spelers = START.flatMap((ploeg, p) =>
      ploeg.map((_, i) => ({
        ploeg: p,
        keeper: i === 2,
        i,
        x: 0,
        z: 0,
        vx: 0,
        vz: 0,
        kijk: 0,
        loop: 0,
        schop: 0,
        duik: 0,
      })),
    );
    this.stand = [0, 0];
    this.tijd = DUUR;
    this.jij = this.spelers[0];
    this.fase = 'aftrap';
    this.opstellen(0);
  }
  /** iedereen op zijn plek; ploeg heeft de bal */
  opstellen(ploeg) {
    for (const s of this.spelers) {
      const [x, z] = START[s.ploeg][s.i],
        weg = s.i === 0 && s.ploeg !== ploeg ? 2.4 : 0;
      Object.assign(s, { x, z: z + Math.sign(z) * weg, vx: 0, vz: 0, rust: 0, duik: 0, schop: 0 });
      s.kijk = s.ploeg ? 0 : Math.PI;
    }
    this.jij = this.spelers[0];
    this.fase = 'aftrap';
    this.wacht = 3;
    this.heeft = this.spelers[ploeg * 3];
    this.kracht = 0;
    this.gered = 0;
    this.veld.opnieuw();
  }
  get aftellen() {
    return this.fase === 'aftrap' ? Math.ceil(this.wacht) : 0;
  }
  /** de bal ging in een doel; kant = teken van z */
  doelpunt(kant) {
    if (this.fase !== 'spel') return;
    const ploeg = kant > 0 ? 0 : 1;
    this.stand[ploeg]++;
    this.fase = 'doel';
    this.wacht = 2.3;
    this.volgende = 1 - ploeg;
    this.heeft = null;
    this.op.doel?.(ploeg);
  }
  /** wil = { x, z, sprint, schiet, pass }: richting op het veld en ingedrukte knoppen */
  tik(dt, wil) {
    if (this.fase === 'klaar') wil = {};
    if (this.fase === 'aftrap') {
      const was = this.aftellen;
      this.wacht -= dt;
      if (this.wacht <= 0) {
        this.fase = 'spel';
        this.op.fluit?.('begin');
      } else if (this.aftellen !== was) this.op.fluit?.('tel');
      wil = {};
    } else if (this.fase === 'doel') {
      if ((this.wacht -= dt) <= 0) {
        this.opstellen(this.volgende);
        return;
      }
    } else if (this.fase === 'spel' && (this.tijd -= dt) <= 0) {
      this.tijd = 0;
      this.fase = 'klaar';
      this.heeft = null;
      this.op.fluit?.('eind');
      this.op.klaar?.();
    }
    const speelt = this.fase === 'spel';
    for (const s of this.spelers) {
      s.rust = Math.max(0, s.rust - dt);
      s.schop = Math.max(0, s.schop - dt * 3);
      s.duik *= Math.exp(-dt * 3.2);
      let doel = [0, 0];
      if (s === this.jij && this.fase !== 'aftrap') doel = this.stuur(s, wil, dt);
      else if (speelt) doel = s.keeper ? this.keeper(s, dt) : this.denk(s, dt);
      this.ren(s, doel, dt);
    }
    this.uitElkaar();
    if (speelt) this.balbezit(dt);
    if (this.heeft) this.voet(this.heeft, dt);
    this.was = wil;
  }
  // ---- bewegen ----
  ren(s, [vx, vz], dt) {
    const k = 1 - Math.exp(-dt * 8);
    s.vx += (vx - s.vx) * k;
    s.vz += (vz - s.vz) * k;
    s.x = klem(s.x + s.vx * dt, -this.b + 0.4, this.b - 0.4);
    s.z = klem(s.z + s.vz * dt, -this.l + 0.4, this.l - 0.4);
    const v = Math.hypot(s.vx, s.vz);
    s.v = v;
    s.loop += v * dt;
    // keepers en wie stilstaat kijken naar de bal
    const p = this.veld.p,
      naar = v > 0.6 && !s.keeper ? Math.atan2(-s.vx, -s.vz) : Math.atan2(s.x - p.x, s.z - p.z);
    if (s === this.heeft && v < 0.6) return;
    const d = ((((naar - s.kijk + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI;
    s.kijk += d * (1 - Math.exp(-dt * 11));
  }
  uitElkaar() {
    const S = this.spelers;
    for (let i = 0; i < S.length; i++)
      for (let j = i + 1; j < S.length; j++) {
        const dx = S[j].x - S[i].x,
          dz = S[j].z - S[i].z,
          d = Math.hypot(dx, dz) || 0.01;
        if (d > 0.62) continue;
        const k = (0.62 - d) / 2 / d;
        S[i].x -= dx * k;
        S[i].z -= dz * k;
        S[j].x += dx * k;
        S[j].z += dz * k;
      }
  }
  // ---- jij ----
  stuur(s, wil, dt) {
    const l = Math.hypot(wil.x || 0, wil.z || 0),
      x = l > 1 ? wil.x / l : wil.x || 0,
      z = l > 1 ? wil.z / l : wil.z || 0,
      bal = this.heeft === s;
    if (this.fase === 'spel') {
      if (bal && wil.schiet) this.kracht = Math.min(1, this.kracht + dt / 0.7);
      else if (bal && this.kracht) this.schietMens(s, x, z);
      else if (!bal) this.kracht = 0;
      if (wil.pass && !this.was?.pass) bal ? this.pass(s, x, z) : this.wissel();
    }
    const v = wil.sprint ? (bal ? RUN.sprintBal : RUN.sprint) : bal ? RUN.bal : RUN.jij;
    return [x * v, z * v];
  }
  wissel() {
    this.jij = this.spelers[this.jij === this.spelers[0] ? 1 : 0];
  }
  schietMens(s, x, z) {
    const k = this.kracht;
    this.kracht = 0;
    if (z < -0.4 && s.z < 6) return this.trap(s, x, z, 9 + 10 * k, 0.05 + 0.15 * k);
    // op doel, met de stuurrichting kies je de hoek; te hard is lastiger te richten
    const naar = klem(x * 1.25 + (this.rnd() - 0.5) * (0.35 + 0.9 * k * k), -2.1, 2.1),
      dx = naar - s.x,
      dz = this.l + 0.4 - s.z,
      d = Math.hypot(dx, dz);
    this.trap(s, dx / d, dz / d, 11 + 11 * k, 0.03 + 0.17 * k);
  }
  /** x, z = richting (lengte 1) */
  trap(s, x, z, hard, op = 0.03) {
    const l = Math.hypot(x, z) || 1;
    this.veld.v.set((x / l) * Math.cos(op) * hard, Math.sin(op) * hard, (z / l) * Math.cos(op) * hard);
    this.heeft = null;
    this.gered = 0;
    s.rust = 0.45;
    s.schop = 1;
    s.kijk = Math.atan2(-x, -z);
    this.laatste = s;
    this.op.schop?.(klem(hard / 22, 0.3, 1));
  }
  pass(s, x = 0, z = 0) {
    const maten = this.spelers.filter((q) => q.ploeg === s.ploeg && q !== s && (!q.keeper || s.keeper));
    // wie het dichtst bij de gekozen richting staat
    const m = maten.sort((a, b) => hoek(b) - hoek(a))[0];
    function hoek(q) {
      const d = Math.hypot(q.x - s.x, q.z - s.z) || 1;
      return ((q.x - s.x) * x + (q.z - s.z) * z) / d - d * 0.01;
    }
    const d = Math.hypot(m.x - s.x, m.z - s.z),
      hard = klem(6 + d * 0.75, 7, 15),
      t = d / hard;
    this.trap(s, m.x + m.vx * t * 0.8 - s.x, m.z + m.vz * t * 0.8 - s.z, hard, 0.02);
    this.naar = m;
    if (s.ploeg === 0 && !m.keeper) this.jij = m;
  }
  // ---- medespeler en tegenstanders ----
  denk(s, dt) {
    const { p, v } = this.veld,
      heeft = this.heeft,
      vooruit = s.ploeg ? -1 : 1,
      snel = s.ploeg ? RUN.ander : RUN.maat,
      kans = (perSeconde) => this.rnd() < perSeconde * dt,
      naar = (x, z, v = snel, stop = 0.25) => {
        const dx = x - s.x,
          dz = z - s.z,
          d = Math.hypot(dx, dz);
        if (d < stop) return [0, 0];
        const k = (v * Math.min(1, d / 0.8)) / d;
        return [dx * k, dz * k];
      },
      ander = this.spelers.filter((q) => q.ploeg !== s.ploeg && !q.keeper),
      maat = this.spelers.find((q) => q.ploeg === s.ploeg && !q.keeper && q !== s);
    if (heeft === s) {
      const ver = this.l - s.z * vooruit,
        druk = ander.reduce((a, q) => (af(q, s) < af(a, s) ? q : a)),
        dd = af(druk, s);
      if (ver < 9 && Math.abs(s.x) < 6 && kans(ver < 5 ? 5 : dd < 1.5 ? 1.8 : 1)) {
        const hoek = (this.rnd() < 0.5 ? -1 : 1) * (0.5 + this.rnd() * 1.1);
        this.trap(s, hoek - s.x, (this.l + 0.3) * vooruit - s.z, 12 + this.rnd() * 7, 0.03 + this.rnd() * 0.12);
        return [0, 0];
      }
      // met druk in de buurt afspelen als de ander vrij staat
      if (dd < 1.5 && Math.min(...ander.map((q) => af(q, maat))) > 1.8 && kans(1.7)) {
        this.pass(s, maat.x - s.x, maat.z - s.z);
        return [0, 0];
      }
      // richting het doel, met een boog om wie in de weg staat
      let x = -s.x * 0.09,
        z = vooruit;
      if (dd < 2.6 && (druk.z - s.z) * vooruit > -0.4) x += (Math.sign(s.x - druk.x) || 1) * (2.6 - dd) * 0.8;
      if (Math.abs(s.x) > this.b - 1.3) x = -Math.sign(s.x) * 0.7;
      if (ver < 3) z = 0.1 * vooruit;
      const l = Math.hypot(x, z),
        hard = s.ploeg ? RUN.anderBal : RUN.bal;
      return [(x / l) * hard, (z / l) * hard];
    }
    if (heeft?.ploeg === s.ploeg) {
      // vrijlopen: voor de bal uit, aan de andere kant van het veld
      const kant = heeft.x > 0.5 ? -1 : heeft.x < -0.5 ? 1 : s.x < 0 ? -1 : 1;
      return naar(kant * 3.8, klem(heeft.z + vooruit * 4, -11, 11));
    }
    // de bal is los of van de ander: de dichtstbijzijnde gaat erop af, de tweede dekt
    const bal = { x: p.x + v.x * 0.35, z: p.z + v.z * 0.35 },
      opJacht = this.naar === s || af(s, bal) <= af(maat, bal) + (maat === this.jij ? 1.2 : 0);
    if (!heeft && opJacht) return naar(bal.x, bal.z, snel, 0.05);
    if (heeft && opJacht) return naar(p.x, p.z, s.ploeg ? snel * 0.92 : snel, 0.1);
    const dek = ander.find((q) => q !== heeft) || ander[0];
    return naar((dek.x + p.x * 0.4) / 1.5, klem((dek.z - 9 * vooruit) / 1.9, -11, 11));
  }
  keeper(s, dt) {
    const { p, v } = this.veld,
      eigen = s.ploeg ? 1 : -1, // teken van z van zijn doel
      lijn = eigen * (this.l - 0.75);
    if (this.heeft === s) {
      this.vast = (this.vast || 0) + dt;
      if (this.vast > 0.9) {
        this.vast = 0;
        this.pass(s, this.rnd() - 0.5, -eigen);
      }
      return [0, 0];
    }
    const komt = v.z * eigen > 5,
      t = komt ? (lijn - p.z) / v.z : 0;
    let x = klem(p.x * 0.28, -1.05, 1.05),
      z = lijn;
    if (komt && t > 0 && t < 1.2) x = klem(p.x + v.x * t, -1.5, 1.5);
    else if (!this.heeft && Math.hypot(p.x - s.x, p.z - s.z) < 2.6 && v.length() < 5) {
      // losse bal vlak voor het doel: uitkomen
      x = p.x;
      z = p.z;
    }
    const dx = x - s.x,
      dz = z - s.z,
      d = Math.hypot(dx, dz),
      k = d > 0.05 ? Math.min(RUN.keeper, d * 7) / d : 0;
    return [dx * k, dz * k];
  }
  // ---- wie heeft de bal ----
  balbezit(dt) {
    const { p, v, waar, m } = this.veld,
      hoog = p.y - m.vloer - m.bal,
      hard = v.length();
    if (waar !== 'veld') {
      this.heeft = null;
      return;
    }
    if (this.heeft) {
      const h = this.heeft;
      if (h.keeper) return;
      for (const s of this.spelers) {
        if (s.ploeg === h.ploeg || s.rust) continue;
        // ook van achteren of tegen het hek aan kun je de bal afpakken
        const d = Math.min(Math.hypot(s.x - p.x, s.z - p.z), af(s, h) - 0.1);
        if (s.keeper ? d < 0.8 && this.rnd() < 4 * dt : d < 0.72 && this.rnd() < (s === this.jij ? 4.5 : 2.6) * dt) {
          h.rust = 0.7;
          this.pak(s);
          this.op.schop?.(0.3);
          return;
        }
      }
      return;
    }
    let beste = null,
      bd = 1e9;
    for (const s of this.spelers) {
      if (s.rust) continue;
      const d = Math.hypot(s.x - p.x, s.z - p.z);
      if (s.keeper) {
        const eigen = s.ploeg ? 1 : -1;
        // redding: een kans per schot, kleiner bij harde schoten en verre hoeken
        if (d < 1.0 && hoog < 1.9 && !(this.gered & (1 << s.ploeg))) {
          this.gered |= 1 << s.ploeg;
          s.duik = klem((p.x - s.x) * 1.6, -1, 1);
          const kans =
            v.z * eigen < 4 ? 0.98 : klem(1.08 - (hard - 8) * 0.024 - Math.max(0, d - 0.35) * 0.5, 0.15, 0.96);
          if (this.rnd() < kans) {
            if (hard < 17) return this.pak(s);
            // te hard om vast te houden: wegstompen
            v.set((this.rnd() - 0.5) * 9, 2.5, -eigen * (4 + this.rnd() * 4));
            this.gered = 0;
            s.rust = 0.5;
            this.op.schop?.(0.6);
            return;
          }
        }
        continue;
      }
      if (d < bd && hoog < 0.75) {
        bd = d;
        beste = s;
      }
    }
    if (!beste || bd > 0.62) return;
    if (hard > 15 && beste !== this.naar) {
      // zo hard dat hij van je been afketst
      v.multiplyScalar(-0.25);
      beste.rust = 0.3;
      return;
    }
    this.pak(beste);
  }
  pak(s) {
    this.heeft = s;
    this.naar = null;
    this.kracht = 0;
    this.vast = 0;
    if (s.ploeg === 0 && !s.keeper) this.jij = s;
  }
  /** de bal aan de voet houden, of in de handen van de keeper */
  voet(s, dt) {
    const { p, v, m } = this.veld,
      fx = -Math.sin(s.kijk),
      fz = -Math.cos(s.kijk),
      r = m.bal + 0.02,
      uit = s.keeper ? 0.32 : 0.46 + 0.1 * Math.sin(s.loop * 3.1) * Math.min(1, s.v / 2),
      x = klem(s.x + fx * uit, -this.b + r, this.b - r),
      z = klem(s.z + fz * uit, -this.l + r + 0.06, this.l - r - 0.06),
      y = m.vloer + m.bal + (s.keeper ? 0.95 : 0),
      k = Math.min(1 / dt, 16);
    v.set((x - p.x) * k, s.keeper ? (y - p.y) * k : v.y, (z - p.z) * k);
  }
}
const af = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
