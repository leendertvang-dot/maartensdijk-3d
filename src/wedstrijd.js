// Een wedstrijdje op het voetbalveld: regels, tegenstanders, medespeler en keepers. Weet niets van beeld of knoppen.
// Plekken in meters vanaf de middenstip: x opzij, z in de lengte. Blauw (ploeg 0, jij) valt aan naar +z.

const DUUR = 150, // seconden
  RUN = { jij: 4.1, sprint: 5.7, bal: 3.9, sprintBal: 5.0, maat: 4.4, ander: 4.75, anderBal: 4.0, keeper: 4.3 },
  // hoe goed Rood speelt: vaart, bal afpakken, kans op een sliding, hoe graag hij schiet en wat zijn keeper pakt
  NIVEAU = {
    makkelijk: { snel: 0.86, pak: 0.5, glij: 0.05, schiet: 0.6, red: -0.14, pass: 0.45 },
    normaal: { snel: 1, pak: 1, glij: 0.35, schiet: 1, red: 0, pass: 1 },
    moeilijk: { snel: 1.1, pak: 1.5, glij: 0.8, schiet: 1.5, red: 0.1, pass: 1.6 },
  },
  GLIJ = 0.62, // zo lang duurt een sliding
  VAL = 1.1, // en zo lang lig je na een sliding op de grond
  FEEST = 4.2,
  TRUC = 0.42, // een schijnbeweging
  HERHAAL = { voor: 2.5, na: 0.8, traag: 0.55 }, // seconden rond het doelpunt, en hoe langzaam je ze terugziet
  KOPHOOGTE = 1.55,
  klem = (v, a, b) => Math.max(a, Math.min(b, v)),
  // per ploeg vier veldspelers (spits, achter, links, rechts) en als laatste de keeper
  N = 5,
  OPSTELLING = [
    [0, -1],
    [0, -10.5],
    [-6, -5.5],
    [6, -5.5],
    [0, -17],
  ],
  START = [OPSTELLING, OPSTELLING.map(([x, z]) => [-x, -z])],
  ACHTER = 15, // verder naar een doel lopen veldspelers niet vanzelf
  // wie dekt wie: spits en achter dekken elkaar, links dekt rechts
  DEKT = [1, 0, 3, 2];

export { HERHAAL, TRUC };
export class Wedstrijd {
  /** veld = Voetbal; op = { fluit(soort), schop(kracht), glij(), fout(ploeg), redding(ploeg), doel(ploeg), klaar() }; niveau 'samen': Rood is de tweede speler; rnd is te vervangen in een test */
  constructor(veld, op = {}, niveau = 'normaal', rnd = Math.random) {
    this.veld = veld;
    this.op = op;
    this.rnd = rnd;
    this.niveau = NIVEAU[niveau] || NIVEAU.normaal;
    this.samen = niveau === 'samen';
    this.mens = [true, this.samen]; // welke ploegen door iemand bestuurd worden
    this.mijn = 0; // de ploeg van deze computer
    this.was = [{}, {}];
    this.cijfers = { schoten: [0, 0], reddingen: [0, 0], bezit: [0, 0] };
    this.mik = { x: 0, y: 0.4 }; // waar je schot heen gaat, op de doellijn
    [this.b, this.l] = veld.m.half;
    this.spelers = START.flatMap((ploeg, p) =>
      ploeg.map((_, i) => ({
        ploeg: p,
        keeper: i === N - 1,
        i,
        x: 0,
        z: 0,
        vx: 0,
        vz: 0,
        kijk: 0,
        loop: 0,
        schop: 0,
        duik: 0,
        glij: 0,
        val: 0,
        juich: 0,
        kop: 0,
        truc: 0,
        adem: 1,
      })),
    );
    this.stand = [0, 0];
    this.tijd = this.duur = DUUR;
    this.opstellen(0);
  }
  /** iedereen op zijn plek; ploeg heeft de bal */
  opstellen(ploeg) {
    for (const s of this.spelers) {
      const [x, z] = START[s.ploeg][s.i],
        weg = s.i === 0 && s.ploeg !== ploeg ? 2.4 : 0;
      Object.assign(s, {
        x,
        z: z + Math.sign(z) * weg,
        vx: 0,
        vz: 0,
        v: 0,
        rust: 0,
        duik: 0,
        schop: 0,
        glij: 0,
        val: 0,
        juich: 0,
        kop: 0,
        truc: 0,
        mis: 0,
        adem: Math.min(1, s.adem + 0.4),
      });
      s.kijk = s.ploeg ? 0 : Math.PI;
    }
    this.baas = this.mens.map((m, p) => (m ? this.spelers[p * N] : null)); // wie er bestuurd wordt, per ploeg
    this.naar = this.landing = null;
    this.fase = 'aftrap';
    this.wacht = 3;
    this.heeft = this.spelers[ploeg * N];
    this.laatste = this.dood = null;
    this.kracht = 0;
    this.gered = this.vrij = 0;
    this.held = null;
    this.veld.opnieuw();
  }
  get jij() {
    return this.baas[this.mijn] || this.spelers[this.mijn * N];
  }
  /** de vier veldspelers van een ploeg */
  veld4(ploeg) {
    return this.spelers.slice(ploeg * N, ploeg * N + N - 1);
  }
  isBaas(s) {
    return this.baas[s.ploeg] === s;
  }
  /** hoe spannend het is, 0 tot 1, voor het publiek */
  get spanning() {
    if (this.fase === 'doel') return 1;
    if (this.fase !== 'spel') return 0;
    const { p, v } = this.veld;
    return klem((Math.abs(p.z) - 6) / 9, 0, 0.6) + (Math.abs(v.z) > 9 && p.z * v.z > 0 ? 0.25 : 0);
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
    this.wacht = FEEST;
    this.volgende = 1 - ploeg;
    this.heeft = null;
    this.kracht = 0;
    // de maker rent juichend naar de hoek bij de camera, zijn maat erachteraan
    const maker = this.laatste?.ploeg === ploeg && !this.laatste.keeper ? this.laatste : this.spelers[ploeg * N];
    this.held = maker;
    for (const s of this.spelers) if (s.ploeg === ploeg) s.juich = s === maker ? 1 + Math.floor(this.rnd() * 3) : 4;
    this.op.doel?.(ploeg);
  }
  /** de bal is over de lijn: inworp of corner voor de ander, of een doeltrap */
  uit() {
    const { p } = this.veld,
      { b, l } = this,
      raakte = this.laatste?.ploeg ?? 0,
      opzij = Math.abs(p.x) - b > Math.abs(p.z) - l,
      kx = Math.sign(p.x) || 1,
      kz = Math.sign(p.z) || 1,
      verdedigt = kz > 0 ? 1 : 0, // van wie dat doel is
      doeltrap = !opzij && raakte !== verdedigt,
      ploeg = 1 - raakte,
      x = opzij ? kx * (b - 0.45) : doeltrap ? 0 : kx * (b - 0.45),
      z = opzij ? klem(p.z, -l + 1, l - 1) : kz * (l - (doeltrap ? 0.8 : 0.45)),
      wie = doeltrap
        ? this.spelers[ploeg * N + N - 1]
        : this.veld4(ploeg).reduce((a, q) => (Math.hypot(q.x - x, q.z - z) < Math.hypot(a.x - x, a.z - z) ? q : a));
    this.fase = 'uit';
    this.wacht = 2.6;
    this.heeft = this.naar = this.landing = null;
    this.kracht = 0;
    this.dood = { x, z, wie, ploeg, soort: opzij ? 'inworp' : doeltrap ? 'doeltrap' : 'corner' };
    this.op.uit?.(this.dood.soort, ploeg);
  }
  /** de bal ligt klaar: tegenstanders op afstand en verder spelen */
  hervat() {
    const { x, z, wie, ploeg } = this.dood,
      { veld } = this;
    Object.assign(wie, { x, z, vx: 0, vz: 0, v: 0, rust: 0, val: 0 });
    wie.kijk = Math.atan2(x, z || 0.01); // naar het midden
    for (const q of this.spelers) {
      const d = Math.hypot(q.x - x, q.z - z);
      if (q.ploeg === ploeg || q.keeper || d > 2.5) continue;
      const nx = d > 0.1 ? (q.x - x) / d : -Math.sign(x),
        nz = d > 0.1 ? (q.z - z) / d : 0;
      q.x = klem(x + nx * 2.5, -this.b + 0.4, this.b - 0.4);
      q.z = klem(z + nz * 2.5, -this.l + 0.4, this.l - 0.4);
    }
    veld.p.set(x, veld.m.vloer + veld.m.bal, z);
    veld.v.set(0, 0, 0);
    veld.waar = 'veld';
    veld.terug = 0;
    if (veld.bal) veld.bal.sprong = true;
    this.dood = null;
    this.fase = 'spel';
    this.gered = 0;
    this.laatste = wie;
    this.pak(wie);
    this.vrij = 1.6;
  }
  /** wil = { x, z, sprint, schiet, pass, pak, hoog, truc }: pak is passen met de bal en afpakken zonder; richting op het veld en ingedrukte knoppen; wil2 is van Rood */
  tik(dt, wil, wil2 = {}) {
    const druk = [wil, wil2],
      over = druk.some((w, i) => w.schiet && !this.was[i].schiet);
    this.stap(dt, this.fase === 'klaar' || this.fase === 'aftrap' ? [{}, {}] : druk, over);
    this.was = druk;
  }
  stap(dt, wil, over) {
    if (this.fase === 'aftrap') {
      const was = this.aftellen;
      this.wacht -= dt;
      if (this.wacht <= 0) {
        this.fase = 'spel';
        this.op.fluit?.('begin');
      } else if (this.aftellen !== was) this.op.fluit?.('tel');
    } else if (this.fase === 'herhaling') {
      if ((this.wacht -= dt) <= 0 || over) this.opstellen(this.volgende);
      return;
    } else if (this.fase === 'doel') {
      // met de schietknop sla je het juichen over
      if ((this.wacht -= dt) <= 0 || (this.wacht < FEEST - 1 && over)) {
        // daarna de herhaling; het beeld ervan maakt spelers.js
        this.fase = 'herhaling';
        this.wacht = this.duurHerhaling;
        return;
      }
    } else if (this.fase === 'uit') {
      const { x, z, wie } = this.dood;
      if ((this.wacht -= dt) <= 0 || (this.wacht < 1.7 && Math.hypot(wie.x - x, wie.z - z) < 0.5)) this.hervat();
    } else if (this.fase === 'spel' && this.veld.waar === 'uit') this.uit();
    else if (this.fase === 'spel' && (this.tijd -= dt) <= 0) {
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
      s.kop = Math.max(0, s.kop - dt * 2.2);
      s.truc = Math.max(0, s.truc - dt);
      s.mis = Math.max(0, (s.mis || 0) - dt);
      s.adem = Math.min(1, s.adem + dt * (s.v > 4.6 ? 0.02 : 0.1));
      s.duik *= Math.exp(-dt * 3.2);
      s.val = Math.max(0, s.val - dt);
      let doel = [0, 0];
      if (s.glij) {
        this.glijdt(s, dt);
        continue;
      }
      if (s.val) doel = [0, 0];
      else if (this.fase === 'doel') doel = this.feest(s);
      else if (this.fase === 'uit') doel = this.opstelling(s);
      else if (this.isBaas(s) && this.fase !== 'aftrap') doel = this.stuur(s, wil[s.ploeg], this.was[s.ploeg], dt);
      else if (speelt) doel = s.keeper ? this.keeper(s, dt) : this.denk(s, dt);
      this.ren(s, doel, dt);
    }
    this.uitElkaar();
    if (speelt) this.balbezit(dt);
    if (this.heeft) this.voet(this.heeft, dt);
    if (speelt && this.heeft) this.cijfers.bezit[this.heeft.ploeg] += dt;
  }
  // ---- bewegen ----
  ren(s, [vx, vz], dt) {
    const k = 1 - Math.exp(-dt * (s.truc ? 16 : 8));
    if (s.mis) [vx, vz] = [vx * 0.25, vz * 0.25]; // op het verkeerde been
    s.vx += (vx - s.vx) * k;
    s.vz += (vz - s.vz) * k;
    s.x = klem(s.x + s.vx * dt, -this.b + 0.4, this.b - 0.4);
    s.z = klem(s.z + s.vz * dt, -this.l + 0.4, this.l - 0.4);
    const v = Math.hypot(s.vx, s.vz);
    s.v = v;
    s.loop += v * dt;
    if (s.val || (s.truc && s === this.heeft)) return;
    // keepers en wie stilstaat kijken naar de bal
    const p = this.veld.p,
      juicht = this.fase === 'doel' && s.juich && !s.keeper, // die kijken naar de camera aan de westkant
      naar =
        v > (juicht ? 2 : 0.6) && !s.keeper
          ? Math.atan2(-s.vx, -s.vz)
          : juicht
            ? Math.PI / 2
            : Math.atan2(s.x - p.x, s.z - p.z);
    if (s === this.heeft && v < 0.6) return;
    const d = ((((naar - s.kijk + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI;
    s.kijk += d * (1 - Math.exp(-dt * 11));
  }
  /** terwijl de bal uit is: de nemer haalt hem, de rest zoekt zijn plek */
  opstelling(s) {
    const { x, z, wie } = this.dood,
      [sx, sz] = START[s.ploeg][s.i],
      naar = s === wie ? [x, z] : s.keeper ? [sx, sz] : [sx * 0.9 + x * 0.1, klem(sz * 0.5 + z * 0.6, -ACHTER, ACHTER)],
      dx = naar[0] - s.x,
      dz = naar[1] - s.z,
      d = Math.hypot(dx, dz),
      v = Math.min(s === wie ? RUN.sprint : 3.2, d * 4);
    return d < 0.15 ? [0, 0] : [(dx / d) * v, (dz / d) * v];
  }
  /** na een doelpunt: de maker viert het bij de camera, de rest van zijn ploeg komt erbij */
  feest(s) {
    const { held } = this,
      kant = held.ploeg ? -1 : 1,
      t = this.sinds,
      naar = (x, z, v) => {
        const dx = x - s.x,
          dz = z - s.z,
          d = Math.hypot(dx, dz);
        return d < 0.3 ? [0, 0] : [(dx / d) * v, (dz / d) * v];
      };
    if (!s.juich) return [0, 0];
    if (s === held) return t < 0.25 || t > 2.1 ? [0, 0] : naar(-6.4, kant * (this.l - 6.5), t > 1.6 ? 3 : 5.2);
    return s.keeper || t < 0.4
      ? [0, 0]
      : naar(held.x + [0.9, 1.5, -0.7, 0.3][s.i], held.z - kant * [1.1, 0.1, 1.2, 1.9][s.i], 4.6);
  }
  // ---- sliding ----
  glijd(s) {
    if (s.glij || s.val || s.rust || this.heeft === s) return;
    s.glij = GLIJ;
    s.raak = false;
    this.op.glij?.();
  }
  glijdt(s, dt) {
    const { p, v } = this.veld,
      fx = -Math.sin(s.kijk),
      fz = -Math.cos(s.kijk),
      hard = 2.2 + 5.6 * (s.glij / GLIJ);
    s.glij = Math.max(0, s.glij - dt);
    s.vx = fx * hard;
    s.vz = fz * hard;
    s.v = hard;
    s.x = klem(s.x + s.vx * dt, -this.b + 0.4, this.b - 0.4);
    s.z = klem(s.z + s.vz * dt, -this.l + 0.4, this.l - 0.4);
    if (!s.glij) {
      s.val = s.raak ? 0.3 : 0.55;
      s.vx = s.vz = s.v = 0;
    }
    if (s.raak || this.fase !== 'spel') return;
    // de voeten zijn vooruit, daar moet de bal zijn
    const h = this.heeft,
      dBal = Math.hypot(s.x + fx * 0.55 - p.x, s.z + fz * 0.55 - p.z);
    if (h?.keeper || h?.ploeg === s.ploeg) return;
    // van achteren door de man heen is een overtreding
    const achter =
      h && -Math.sin(h.kijk) * fx - Math.cos(h.kijk) * fz > 0.5 && (h.x - s.x) * fx + (h.z - s.z) * fz > 0.25;
    if (!achter && dBal < 0.62 && p.y < 0.6) {
      s.raak = true;
      this.heeft = null;
      this.kracht = 0;
      if (h) {
        h.val = VAL * 0.8;
        h.rust = VAL;
      }
      v.set(fx * 5 + (this.rnd() - 0.5) * 2, 0.6, fz * 5 + (this.rnd() - 0.5) * 2);
      this.laatste = s;
      this.op.schop?.(0.5);
    } else if (h && af(s, h) < (achter ? 0.8 : 0.55)) {
      // alleen de man geraakt: vrije trap voor de ander
      s.raak = true;
      h.rust = 0;
      s.rust = 1.8;
      s.val = 1.2;
      s.glij = 0;
      this.vrij = 1.3;
      this.op.fout?.(s.ploeg);
    }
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
  stuur(s, wil, was, dt) {
    const l = Math.hypot(wil.x || 0, wil.z || 0),
      x = l > 1 ? wil.x / l : wil.x || 0,
      z = l > 1 ? wil.z / l : wil.z || 0,
      bal = this.heeft === s,
      { p } = this.veld,
      vooruit = s.ploeg ? -1 : 1,
      // een hoge bal vlakbij: dan is de schietknop koppen of ineens uithalen
      hoog = !this.heeft && p.y > 0.75 && af(s, p) < 4.5;
    s.kopT = Math.max(0, (s.kopT || 0) - dt);
    if (this.fase === 'spel') {
      if (bal && wil.schiet) {
        // tijdens het opladen kies je met sturen de hoek en met de kracht de hoogte
        if (!this.kracht) this.mik.x = 0;
        this.kracht = Math.min(1, this.kracht + dt / 0.7);
        this.mik.x += (klem(x * 1.32, -1.32, 1.32) - this.mik.x) * (1 - Math.exp(-dt * 7));
        this.mik.y = 0.18 + 1.5 * this.kracht;
        this.krul = !!wil.sprint;
      } else if (bal && this.kracht) this.schietMens(s, x, z);
      else if (!bal) {
        // een schot van de andere speler laadt gewoon door
        if (!this.heeft || !this.isBaas(this.heeft)) this.kracht = 0;
        if (wil.schiet && !was.schiet) hoog ? ((s.kopT = 0.5), (s.kopX = x)) : this.glijd(s);
      }
      if (wil.pass && !was.pass) bal ? this.pass(s, x, z, wil.sprint) : this.wissel(s.ploeg);
      if (wil.pak && !was.pak) {
        if (bal) this.pass(s, x, z, wil.sprint);
        else this.jaag(s).jaagt = true;
      }
      if (!wil.pak || bal) s.jaagt = false;
      if (s.jaagt && !this.kracht) return this.pakAf(s, wil.sprint && !s.op, dt);
      if (wil.hoog && !was.hoog && bal) this.voorzet(s, x, z);
      if (wil.truc && !was.truc && bal) this.truc(s, x, z);
      if (this.heeft && this.heeft !== s && bal) return [0, 0];
    }
    if (s.truc && this.heeft === s) return s.trucVaart;
    // sprinten kost adem; helemaal leeg moet je even bijkomen
    if (s.adem < 0.02) s.op = true;
    else if (s.adem > 0.25) s.op = false;
    const sprint = wil.sprint && !s.op && l > 0.1;
    if (sprint) s.adem = Math.max(0, s.adem - dt * 0.17);
    // de bal is naar jou onderweg en je stuurt niet: vanzelf ernaartoe
    if (l < 0.1 && this.naar === s && !this.heeft) {
      const { v } = this.veld,
        q = this.landing || { x: p.x + v.x * 0.3, z: p.z + v.z * 0.3 },
        dx = q.x - s.x,
        dz = q.z - s.z,
        d = Math.hypot(dx, dz);
      return d < 0.1 ? [0, 0] : [(dx / d) * Math.min(RUN.jij, d * 6), (dz / d) * Math.min(RUN.jij, d * 6)];
    }
    const v = sprint ? (bal ? RUN.sprintBal : RUN.sprint) : bal ? RUN.bal : RUN.jij;
    if (this.kracht) return [x * v * 0.35, z * v * 0.75];
    return [x * v, z * v];
  }
  /** seconden sinds het doelpunt */
  get sinds() {
    return FEEST - this.wacht;
  }
  /** ben je aan het mikken op het doel? */
  get mikt() {
    return this.kracht > 0 && !!this.heeft && this.isBaas(this.heeft) && this.heeft.z * this.mikKant > -7;
  }
  /** teken van z van het doel waar op gemikt wordt */
  get mikKant() {
    return this.heeft?.ploeg ? -1 : 1;
  }
  get duurHerhaling() {
    return (HERHAAL.voor + HERHAAL.na) / HERHAAL.traag;
  }
  /** wie gaat de bal afpakken: jij, of je maat als die er veel dichter bij staat */
  jaag(s) {
    const { p } = this.veld,
      maat = this.veld4(s.ploeg)
        .filter((q) => q !== s && !q.val && !q.rust)
        .sort((a, b) => af(a, p) - af(b, p))[0];
    if (this.heeft?.ploeg === s.ploeg || !maat || af(maat, p) > af(s, p) - 1.5) return s;
    this.baas[s.ploeg] = maat;
    return maat;
  }
  /** naar de bal toe lopen en hem afpakken zodra je erbij kunt; geeft de snelheid */
  pakAf(s, sprint, dt) {
    const { p } = this.veld,
      h = this.heeft;
    if (h?.ploeg === s.ploeg) return [0, 0];
    const dx = p.x - s.x,
      dz = p.z - s.z,
      d = Math.hypot(dx, dz) || 1,
      hard = sprint ? RUN.sprint : RUN.jij;
    if (sprint) s.adem = Math.max(0, s.adem - dt * 0.17);
    if (h && !h.keeper && !h.val && !h.truc && !s.rust && !this.vrij && Math.min(d, af(s, h) - 0.1) < 0.95) {
      // van achteren kom je er moeilijker bij
      const achter = (-Math.sin(h.kijk) * (h.x - s.x) - Math.cos(h.kijk) * (h.z - s.z)) / (af(s, h) || 1) > 0.6;
      s.schop = 1;
      this.op.schop?.(0.3);
      if (this.rnd() < (achter ? 0.35 : 0.65)) {
        h.rust = 0.9;
        this.pak(s);
      } else s.rust = 0.55; // mis: even bijkomen
    }
    const v = s.rust ? hard * 0.4 : Math.min(hard, d * 7);
    return [(dx / d) * v, (dz / d) * v];
  }
  wissel(ploeg) {
    // de dichtstbijzijnde bij de bal; ben je dat al, dan de volgende
    const { p } = this.veld;
    this.baas[ploeg] = this.veld4(ploeg)
      .filter((q) => q !== this.baas[ploeg])
      .sort((a, b) => af(a, p) - af(b, p))[0];
  }
  /** schijnbeweging: met de bal opzij draaien, wie dichtbij is staat op het verkeerde been */
  truc(s, x, z) {
    if (s.truc || s.adem < 0.12 || this.kracht) return;
    const anderen = this.spelers.filter((q) => q.ploeg !== s.ploeg && !q.keeper && af(q, s) < 1.9),
      fx = -Math.sin(s.kijk),
      fz = -Math.cos(s.kijk);
    // opzij: de kant van de stick, anders weg van de dichtstbijzijnde
    let kant = Math.sign(x * -fz + z * fx);
    if (Math.abs(x * -fz + z * fx) < 0.25) {
      const q = anderen[0];
      kant = q ? -Math.sign((q.x - s.x) * -fz + (q.z - s.z) * fx) || 1 : 1;
    }
    s.truc = TRUC;
    s.trucKant = kant;
    s.trucVaart = [(-fz * kant * 0.75 + fx * 0.66) * 5, (fx * kant * 0.75 + fz * 0.66) * 5];
    s.adem = Math.max(0, s.adem - 0.14);
    for (const q of anderen) if (!q.glij && this.rnd() < 0.75) q.mis = q.rust = 0.75;
    this.op.schop?.(0.25);
  }
  /** hoge bal op het hoofd van een ploeggenoot */
  voorzet(s, x, z) {
    const { p, m } = this.veld,
      q = this.maatVoor(s, x, z),
      t = klem(af(s, q) / 9.5, 0.62, 1.15),
      vooruit = s.ploeg ? -1 : 1,
      lx = klem(q.x + q.vx * t * 0.7, -this.b + 1, this.b - 1),
      lz = klem(q.z + q.vz * t * 0.7 + (q.keeper ? 0 : vooruit * 0.8), -this.l + 1.6, this.l - 1.6),
      vy = (KOPHOOGTE + m.vloer - p.y) / t + 4.9 * t,
      vx = (lx - p.x) / t / 0.96,
      vz = (lz - p.z) / t / 0.96;
    this.trap(s, vx, vz, Math.hypot(vx, vy, vz), Math.atan2(vy, Math.hypot(vx, vz)));
    this.naar = q;
    this.landing = { x: lx, z: lz };
    if (this.baas[s.ploeg] && !q.keeper) this.baas[s.ploeg] = q;
  }
  /** koppen, of ineens uithalen als de bal lager is */
  kopbal(s, hoog, x) {
    const vooruit = s.ploeg ? -1 : 1,
      ver = this.l - s.z * vooruit,
      kop = hoog > 1.05,
      kant = x ? Math.sign(x) : this.rnd() < 0.5 ? -1 : 1;
    if (ver > 10) {
      // ver weg: gewoon naar voren wegkoppen
      this.trap(s, (x || 0) + (this.rnd() - 0.5) * 0.6, vooruit, 9, 0.35);
    } else
      this.schietOp(
        s,
        kant * (0.55 + this.rnd() * 0.75) + (this.rnd() - 0.5) * ver * 0.1,
        kop ? 0.2 + this.rnd() * 1.4 : 0.3 + this.rnd() * 1.9,
        this.l * vooruit,
        kop ? 12 : 16,
      );
    if (kop) {
      s.kop = 1;
      s.schop = 0;
    }
    s.kopT = 0;
  }
  schietMens(s, x, z) {
    const k = this.kracht;
    this.kracht = 0;
    const vooruit = s.ploeg ? -1 : 1,
      z_ = s.z * vooruit;
    if (z * vooruit < -0.4 && z_ < 6) return this.trap(s, x, z, 9 + 10 * k, 0.05 + 0.15 * k);
    // naar het mikpunt. Hard, van ver of met een tegenstander op je hielen gaat hij er eerder naast
    const druk = Math.min(...this.spelers.filter((q) => q.ploeg !== s.ploeg && !q.keeper).map((q) => af(q, s))),
      mis = 0.1 + 0.55 * k ** 3 + Math.max(0, this.l - z_ - 7) * 0.05 + (druk < 1.2 ? 0.2 : 0),
      nx = this.mik.x + (this.rnd() - 0.5) * 2 * mis,
      ny = Math.max(0.12, this.mik.y + (this.rnd() - 0.4) * 1.3 * mis),
      hard = (12 + 10 * k) * (this.krul ? 0.86 : 1),
      bocht = this.krul ? (Math.sign(this.mik.x - s.x * 0.2) || 1) * 5.5 : 0;
    this.schietOp(s, nx, ny, this.l * vooruit, hard, bocht);
  }
  /** schot dat op (nx, ny) door het vlak z = nz gaat; bocht = zijwaartse versnelling van een krulbal */
  schietOp(s, nx, ny, nz, hard, bocht = 0) {
    const { p } = this.veld,
      d = Math.hypot(nx - p.x, nz - p.z) || 1,
      t = d / (hard * 0.95),
      vy = Math.max(0, (ny + this.veld.m.vloer - p.y) / t + 4.9 * t),
      vx = (nx - p.x) / t - (bocht * t) / 2,
      vz = (nz - p.z) / t;
    this.trap(s, vx, vz, Math.hypot(vx, vy, vz), Math.atan2(vy, Math.hypot(vx, vz)));
    this.veld.bocht = bocht;
    this.cijfers.schoten[s.ploeg]++;
  }
  /** x, z = richting (lengte 1) */
  trap(s, x, z, hard, op = 0.03) {
    const l = Math.hypot(x, z) || 1;
    this.veld.v.set((x / l) * Math.cos(op) * hard, Math.sin(op) * hard, (z / l) * Math.cos(op) * hard);
    this.veld.bocht = this.vrij = 0;
    this.heeft = this.naar = this.landing = null;
    this.gered = 0;
    s.rust = 0.45;
    s.schop = 1;
    s.kijk = Math.atan2(-x, -z);
    this.laatste = s;
    this.op.schop?.(klem(hard / 22, 0.3, 1));
  }
  /** ploeggenoot die het dichtst bij de gekozen richting staat */
  maatVoor(s, x, z) {
    const hoek = (q) => {
      const d = af(q, s) || 1;
      return ((q.x - s.x) * x + (q.z - s.z) * z) / d - d * 0.015;
    };
    return this.spelers
      .filter((q) => q.ploeg === s.ploeg && q !== s && (!q.keeper || s.keeper))
      .sort((a, b) => hoek(b) - hoek(a))[0];
  }
  /** diep = steekpass: niet in de voeten maar in de ruimte voor hem */
  pass(s, x = 0, z = 0, diep) {
    const m = this.maatVoor(s, x, z),
      vooruit = s.ploeg ? -1 : 1,
      mx = m.x - (diep ? m.x * 0.25 : 0),
      mz = diep ? klem(m.z + vooruit * 4, -this.l + 2, this.l - 2) : m.z,
      d = Math.hypot(mx - s.x, mz - s.z),
      hard = klem(6 + d * 0.75, 7, 15),
      t = d / hard;
    this.trap(s, mx + m.vx * t * 0.8 - s.x, mz + m.vz * t * 0.8 - s.z, hard, 0.02);
    this.naar = m;
    if (diep) this.landing = { x: mx, z: mz };
    if (this.baas[s.ploeg] && !m.keeper) this.baas[s.ploeg] = m;
  }
  // ---- medespeler en tegenstanders ----
  denk(s, dt) {
    const { p, v } = this.veld,
      heeft = this.heeft,
      vooruit = s.ploeg ? -1 : 1,
      { niveau } = this,
      snel = s.ploeg ? RUN.ander * niveau.snel : RUN.maat,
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
      maten = this.veld4(s.ploeg).filter((q) => q !== s),
      vrijheid = (q) => Math.min(...ander.map((a) => af(a, q)));
    if (heeft === s) {
      const ver = this.l - s.z * vooruit,
        druk = ander.reduce((a, q) => (af(q, s) < af(a, s) ? q : a)),
        dd = af(druk, s);
      if (ver < 10.5 && Math.abs(s.x) < 6 && kans((ver < 5 ? 5 : dd < 1.5 ? 1.8 : 1) * (s.ploeg ? niveau.schiet : 1))) {
        const hoek = (this.rnd() < 0.5 ? -1 : 1) * (0.5 + this.rnd() * 1.1);
        this.schietOp(s, hoek, 0.15 + this.rnd() * 1.7, this.l * vooruit, 12 + this.rnd() * 7);
        return [0, 0];
      }
      // hoe ver de dichtstbijzijnde tegenstander van de lijn tussen jou en je maat af staat
      const lijn = (q) => {
          const dx = q.x - s.x,
            dz = q.z - s.z,
            d2 = dx * dx + dz * dz || 1;
          return Math.min(
            ...ander.map((a) => {
              const t = klem(((a.x - s.x) * dx + (a.z - s.z) * dz) / d2, 0.1, 1);
              return Math.hypot(a.x - s.x - dx * t, a.z - s.z - dz * t);
            }),
          );
        },
        goed = (q) => Math.min(lijn(q), 2.5) * 1.6 + (q.z - s.z) * vooruit * 0.25 - Math.abs(af(q, s) - 6) * 0.12,
        maat = maten.reduce((a, q) => (goed(q) > goed(a) ? q : a)),
        verder = (maat.z - s.z) * vooruit,
        // onder druk snel afspelen, en anders alleen als het iets oplevert
        zin = dd < 1.8 ? 3 : verder > 2 ? 0.8 : 0.15;
      if (lijn(maat) > (dd < 1.8 ? 1 : 1.5) && kans(zin * (s.ploeg ? niveau.pass : 1))) {
        // van de zijkant voorgeven, anders over de grond
        if (ver < 7 && Math.abs(s.x) > 3.5 && this.rnd() < 0.6) this.voorzet(s, maat.x - s.x, maat.z - s.z);
        else this.pass(s, maat.x - s.x, maat.z - s.z, verder > 2 && vrijheid(maat) > 2.5 && this.rnd() < 0.4);
        return [0, 0];
      }
      if (s.truc) return s.trucVaart;
      if (dd < 1.3 && kans(s.ploeg ? niveau.glij : 0.3)) this.truc(s, 0, 0);
      // richting het doel, met een boog om wie in de weg staat
      let x = -s.x * 0.09,
        z = vooruit;
      if (dd < 2.6 && (druk.z - s.z) * vooruit > -0.4) x += (Math.sign(s.x - druk.x) || 1) * (2.6 - dd) * 0.8;
      if (Math.abs(s.x) > this.b - 1.3) x = -Math.sign(s.x) * 0.7;
      if (ver < 3) z = 0.1 * vooruit;
      const l = Math.hypot(x, z),
        hard = s.ploeg ? RUN.anderBal * niveau.snel : RUN.bal;
      return [(x / l) * hard, (z / l) * hard];
    }
    if (heeft?.ploeg === s.ploeg) {
      // vrijlopen op je eigen plek: spits voor de bal, achter erachter, links en rechts breed
      const [sx] = START[s.ploeg][s.i],
        diep = [6, -4.5, 2.5, 2.5][s.i],
        weg = ander.reduce((a, q) => (af(q, s) < af(a, s) ? q : a)),
        los = af(weg, s) < 1.6 ? Math.sign(s.x - weg.x) * 1.4 : 0,
        x = s.i > 1 ? sx * 1.1 : s.i ? heeft.x * 0.4 : heeft.x * -0.35;
      return naar(klem(x + los, -this.b + 0.9, this.b - 0.9), klem(heeft.z + vooruit * diep, -ACHTER, ACHTER));
    }
    // de bal is los of van de ander: de dichtstbijzijnde gaat erop af, de tweede dekt
    const bal = { x: p.x + v.x * 0.35, z: p.z + v.z * 0.35 },
      opJacht = this.naar === s || maten.every((q) => q.val || af(s, bal) <= af(q, bal) + (this.isBaas(q) ? 1.2 : 0));
    if (!heeft && this.naar === s && this.landing) return naar(this.landing.x, this.landing.z, snel, 0.1);
    if (!heeft && opJacht) return naar(bal.x, bal.z, snel, 0.05);
    if (heeft && opJacht && s.ploeg && !heeft.keeper && !this.vrij) {
      // met een sliding erin als de bal net buiten bereik ligt
      const dx = p.x - s.x,
        dz = p.z - s.z,
        d = Math.hypot(dx, dz),
        recht = (-Math.sin(s.kijk) * dx - Math.cos(s.kijk) * dz) / (d || 1);
      if (d > 1 && d < 2.1 && recht > 0.93 && af(s, p) < af(s, heeft) + 0.15 && kans(niveau.glij)) this.glijd(s);
    }
    if (heeft && opJacht) return naar(p.x, p.z, s.ploeg ? snel * 0.92 : snel, 0.1);
    // je eigen man dekken; heeft die de bal en is een ander er al, dan ertussen blijven
    const dek = ander[DEKT[s.i]];
    return naar((dek.x + p.x * 0.4) / 1.5, klem((dek.z - 11.5 * vooruit) / 1.9, -14, 14));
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
      if (h.keeper || h.val || h.truc) return;
      if ((this.aan = (this.aan || 0) + dt) < 0.45) return; // net aangenomen: even rust aan de bal
      if (this.vrij && (this.vrij = Math.max(0, this.vrij - dt))) return;
      for (const s of this.spelers) {
        if (s.ploeg === h.ploeg || s.rust || s.val || s.glij) continue;
        // ook van achteren kun je de bal afpakken
        const d = Math.min(Math.hypot(s.x - p.x, s.z - p.z), af(s, h) - 0.1);
        if (
          s.keeper
            ? d < 0.8 && this.rnd() < 4 * dt
            : d < 0.72 && this.rnd() < (this.isBaas(s) ? 3.4 : 2.6 * (s.ploeg ? this.niveau.pak : 1)) * dt
        ) {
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
      if (s.rust || s.val || s.glij) continue;
      const d = Math.hypot(s.x - p.x, s.z - p.z);
      if (s.keeper) {
        const eigen = s.ploeg ? 1 : -1;
        // redding: een kans per schot, kleiner bij harde schoten en verre hoeken
        if (d < 1.0 && hoog < 1.9 && !(this.gered & (1 << s.ploeg))) {
          this.gered |= 1 << s.ploeg;
          s.duik = klem((p.x - s.x) * 1.6, -1, 1);
          const kans =
            v.z * eigen < 4
              ? 0.98
              : klem(
                  1.08 - (hard - 8) * 0.024 - Math.max(0, d - 0.35) * 0.5 + (s.ploeg ? this.niveau.red : 0),
                  0.15,
                  0.96,
                );
          if (this.rnd() < kans) {
            if (v.z * eigen > 4) {
              this.cijfers.reddingen[s.ploeg]++;
              this.op.redding?.(s.ploeg);
            }
            if (hard < 17) return this.pak(s);
            // te hard om vast te houden: wegstompen
            this.laatste = s;
            v.set((this.rnd() - 0.5) * 9, 2.5, -eigen * (4 + this.rnd() * 4));
            this.gered = 0;
            s.rust = 0.5;
            this.op.schop?.(0.6);
            return;
          }
        }
        continue;
      }
      // een bal op hoofdhoogte
      if (hoog > 0.7 && hoog < 1.85 && d < 0.8) {
        if (this.isBaas(s)) {
          if (s.kopT) return this.kopbal(s, hoog, s.kopX);
        } else if (this.naar === s || this.rnd() < 2.5 * dt) {
          const ver = this.l - s.z * (s.ploeg ? -1 : 1);
          if (ver < 8 || ver > 20) return this.kopbal(s, hoog);
        }
      }
      if (d < bd && hoog < (this.naar === s ? 1.2 : 0.75)) {
        bd = d;
        beste = s;
      }
    }
    if (!beste || bd > 0.62) return;
    if (hard > 15 && beste !== this.naar) {
      // zo hard dat hij van je been afketst
      this.laatste = beste;
      v.multiplyScalar(-0.25);
      beste.rust = 0.3;
      return;
    }
    this.pak(beste);
  }
  pak(s) {
    this.heeft = this.laatste = s;
    this.aan = 0;
    this.naar = this.landing = null;
    this.kracht = 0;
    this.vast = 0;
    this.veld.bocht = 0;
    if (this.baas[s.ploeg] && !s.keeper) this.baas[s.ploeg] = s;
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
