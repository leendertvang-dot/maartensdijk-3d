// Alles is gemaakt met WebAudio: wind, vogels, voetstappen, fiets, auto, helikopter, kerkklok, treinen en het verkeer op de A27.
const klem = (v, a, b) => Math.max(a, Math.min(b, v));

export class Geluid {
  constructor() {
    this.aan = true;
    this.oor = { x: 0, z: 0, kijk: 0, y: 1.6 };
    this.binnen = 0;
  }
  start() {
    if (this.c) {
      this.c.resume();
      return;
    }
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return;
    this.maak(new C());
  }
  maak(c) {
    this.c = c;
    this.uit = c.createGain();
    this.uit.gain.value = 0;
    // zachte begrenzer, zodat motor en rotor samen niet vervormen
    const k = c.createDynamicsCompressor();
    k.threshold.value = -14;
    k.ratio.value = 6;
    k.attack.value = 0.004;
    k.release.value = 0.18;
    this.uit.connect(k).connect(c.destination);
    // alles van buiten gaat door een filter: in de auto of cockpit klinkt het gedempt
    this.buiten = c.createGain();
    this.demp = c.createBiquadFilter();
    this.demp.type = 'lowpass';
    this.demp.frequency.value = 18000;
    this.buiten.connect(this.demp).connect(this.uit);
    const n = c.sampleRate * 4,
      b = c.createBuffer(1, n, c.sampleRate),
      d = b.getChannelData(0);
    let a = 0,
      e = 0;
    for (let i = 0; i < n; i++) {
      const w = Math.random() * 2 - 1;
      a = 0.985 * a + 0.015 * w;
      e = 0.75 * e + 0.25 * w;
      d[i] = a * 3 + e * 0.25;
    }
    for (let i = 0; i < 2000; i++) {
      const t = i / 2000;
      d[i] = d[i] * t + d[n - 2000 + i] * (1 - t);
    }
    this.ruis = b;
    // helder geruis voor korte geluiden: stappen, tikken en klappen
    const w = (this.wit = c.createBuffer(1, n >> 1, c.sampleRate)).getChannelData(0);
    for (let i = 0; i < w.length; i++) w[i] = Math.random() * 2 - 1;
    this.wind = this.lus(420, 0.5, 'bandpass', 0.1);
    this.blad = this.lus(3200, 0.6, 'bandpass', 0.02);
    this.weg = this.lus(170, 0.7, 'lowpass', 0);
    this.band = this.lus(900, 1.2, 'bandpass', 0);
    this.langs = this.lus(620, 0.6, 'bandpass', 0, true); // auto die voorbijkomt
    this.dreun = this.lus(150, 0.7, 'lowpass', 0, true); // trein: gerommel en het zingen van de rails
    this.rail = this.lus(1700, 0.8, 'bandpass', 0, true);
    this.zet(this.aan);
    const t = c.currentTime;
    this.vt = t + 1.5;
    this.kt = t + 4;
    this.kd = t + 1;
    this.gt = t;
    this.kwaakT = t;
    this.belT = this.lasT = t;
  }
  /** eindeloze ruis door een filter */
  lus(f, q, type, g, breed, doel = this.buiten) {
    const c = this.c,
      s = c.createBufferSource();
    s.buffer = this.ruis;
    s.loop = true;
    s.playbackRate.value = 0.8 + Math.random() * 0.4;
    const F = c.createBiquadFilter();
    F.type = type;
    F.frequency.value = f;
    F.Q.value = q;
    const G = c.createGain();
    G.gain.value = g;
    const P = breed && c.createStereoPanner ? c.createStereoPanner() : null;
    s.connect(F).connect(G);
    (P ? G.connect(P) : G).connect(doel);
    s.start(0, Math.random() * 3);
    return { F, G, P };
  }
  zet(aan) {
    this.aan = aan;
    if (this.c) this.uit.gain.setTargetAtTime(aan ? (this.pauze ? 0.12 : 0.8) : 0, this.c.currentTime, 0.25);
  }
  /** alles wat je hoort, als geluidsspoor voor een opname */
  stroom() {
    if (!this.c?.createMediaStreamDestination) return null;
    if (!this.spoor) this.uit.connect((this.spoor = this.c.createMediaStreamDestination()));
    return this.spoor.stream;
  }
  /** op de kaart staat de wereld stil: dan blijft er alleen iets op de achtergrond over */
  zacht(a) {
    this.pauze = a;
    this.zet(this.aan);
  }
  /** afstand en links of rechts, gezien vanaf waar je staat */
  hoor(x, z, y = 1) {
    const o = this.oor,
      dx = x - o.x,
      dz = z - o.z,
      d = Math.hypot(dx, dz, y - o.y),
      rechts = dx * Math.cos(o.kijk) - dz * Math.sin(o.kijk);
    return { d, pan: klem(rechts / (Math.hypot(dx, dz) + 4), -0.9, 0.9) };
  }
  plek(x, z, y, vol, doel = this.buiten) {
    const c = this.c,
      { d, pan } = this.hoor(x, z, y),
      G = c.createGain(),
      P = c.createStereoPanner ? c.createStereoPanner() : c.createGain(),
      F = c.createBiquadFilter();
    if (P.pan) P.pan.value = pan;
    F.type = 'lowpass';
    F.frequency.value = klem(16000 / (1 + d / 45), 500, 16000);
    G.gain.value = vol;
    G.connect(F).connect(P).connect(doel);
    return G;
  }
  // o: bomen dichtbij 0..1, afstand tot A27, fietssnelheid, plek en kijkrichting, binnen, wat er rijdt en vliegt
  tik(o) {
    const c = this.c;
    if (!c || !this.aan) return;
    const t = c.currentTime,
      v = 0.5 + 0.5 * Math.sin(t * 0.23) * Math.sin(t * 0.11 + 1),
      zet = (p, w, k) => p.setTargetAtTime(w, t, k);
    if (o.oor) Object.assign(this.oor, o.oor);
    this.binnen = o.binnen || 0;
    const hoog = klem((this.oor.y - 8) / 60, 0, 1),
      vaart = o.vaart || 0;
    zet(this.demp.frequency, this.binnen ? 1100 : 18000, 0.12);
    zet(this.buiten.gain, this.binnen ? 0.42 : 1, 0.12);
    zet(this.wind.G.gain, 0.05 + 0.07 * v + 0.05 * hoog + Math.min(0.2, vaart * 0.004), 0.5);
    zet(this.wind.F.frequency, 420 + vaart * 9, 0.4);
    zet(this.blad.G.gain, (0.008 + 0.035 * v) * o.boom * (1 - hoog), 0.6);
    zet(this.weg.G.gain, 0.55 * Math.exp(-o.weg / (170 + hoog * 160)), 0.5);
    zet(this.band.G.gain, Math.min(0.09, o.fiets * 0.012), 0.15);
    zet(this.band.F.frequency, 500 + o.fiets * 90, 0.2);
    if (t > this.vt) {
      if (hoog < 0.5) this.vogel(o.boom);
      this.vt = t + (0.6 + Math.random() * 4.5) / (0.35 + o.boom);
    }
    if (o.heli) this.tikHeli(o.heli);
    // twee grote rotoren: trager en lager
    if (o.chinook) this.tikHeli(o.chinook, 'N', 0.61);
    if (o.f35) this.tikJet(o.f35);
    if (o.auto) this.tikAuto(o.auto);
    this.tikTrekker(o.trekker);
    this.tikKraan(o.kraan);
    this.tikVerkeer(o.verkeer);
    this.tikTrein(o.trein, o.bel, t);
    this.tikPlekken(o, t);
  }
  // ---- helikopter: bladslag, turbine en staartrotor ----
  tikHeli({ toeren, kracht, x, z, y, zit, binnen, slag }, naam = 'H', diep = 1) {
    const c = this.c;
    if (!this[naam]) {
      if (toeren < 0.02) return;
      const uit = c.createGain(),
        F = c.createBiquadFilter(),
        P = c.createStereoPanner ? c.createStereoPanner() : c.createGain();
      uit.gain.value = 0;
      F.type = 'lowpass';
      uit.connect(F).connect(P).connect(this.uit);
      // elke doorgang van een blad is een korte duw
      const puls = c.createOscillator(),
        vorm = c.createWaveShaper(),
        K = new Float32Array(1024);
      for (let i = 0; i < 1024; i++) {
        const q = i / 1023;
        K[i] = Math.min(1, q * 14) * Math.exp(-q * 5.2);
      }
      vorm.curve = K;
      puls.type = 'sawtooth';
      puls.connect(vorm);
      const laag = (f, q, slag, vast, doel = uit) => {
        const l = this.lus(f, q, 'bandpass', vast, false, doel),
          m = c.createGain();
        m.gain.value = slag;
        vorm.connect(m).connect(l.G.gain);
        return { ...l, m };
      };
      const H = {
        uit,
        F,
        P,
        puls,
        dreun: laag(95, 0.9, 2.6, 0.12),
        klap: laag(330, 0.8, 1.5, 0.05),
        zoef: laag(1500, 0.6, 0.42, 0.05),
      };
      // de lage toon die je in je borst voelt
      const bas = c.createOscillator(),
        bg = c.createGain(),
        bm = c.createGain();
      bas.type = 'sine';
      bg.gain.value = 0;
      bm.gain.value = 0.5;
      vorm.connect(bm).connect(bg.gain);
      bas.connect(bg).connect(uit);
      const toon = (type, g, f, q) => {
        const o = c.createOscillator(),
          G = c.createGain(),
          B = c.createBiquadFilter();
        o.type = type;
        G.gain.value = g;
        B.type = 'bandpass';
        B.frequency.value = f;
        B.Q.value = q;
        o.connect(B).connect(G).connect(uit);
        o.start();
        return { o, G, B };
      };
      H.bas = bas;
      H.fluit = toon('sawtooth', 0.02, 2600, 5);
      H.fluit2 = toon('triangle', 0.02, 5200, 4);
      H.staart = toon('sawtooth', 0.05, 420, 0.8);
      H.lucht = this.lus(5200, 0.5, 'highpass', 0.02, false, uit);
      puls.start();
      bas.start();
      this[naam] = H;
    }
    const H = this[naam],
      t = c.currentTime,
      { d, pan } = this.hoor(x, z, y),
      zet = (p, w, k = 0.08) => p.setTargetAtTime(w, t, k),
      ver = zit ? (binnen ? 0.62 : 0.8) : 1.5 / (1 + d / 16),
      T = toeren;
    zet(H.puls.frequency, Math.max(0.3, T * 18.5 * diep));
    zet(H.bas.frequency, 24 + T * 31 * diep);
    zet(H.fluit.o.frequency, 300 + T * 2320 * diep);
    zet(H.fluit.B.frequency, 400 + T * 2300 * diep);
    zet(H.fluit2.o.frequency, 620 + T * 4700 * diep);
    zet(H.staart.o.frequency, 4 + T * 104 * diep);
    zet(H.fluit.G.gain, 0.034 * Math.min(1, T * 3) * (binnen ? 0.7 : 1));
    zet(H.lucht.G.gain, 0.03 * T);
    // hard trekken en scherpe bochten laten de bladen klappen
    zet(H.klap.m.gain, 1.1 + kracht * 1.3 + slag * 1.6);
    zet(H.uit.gain, 1.5 * ver * (T < 0.02 ? 0 : 0.25 + 0.75 * T * T), 0.12);
    zet(H.F.frequency, binnen ? 1300 : klem(15000 / (1 + d / 60), 700, 15000), 0.12);
    if (H.P.pan) zet(H.P.pan, zit ? 0 : pan, 0.1);
  }
  // ---- F-35: bulderende straal die knettert, ruisende lucht en de fluit van de motor ----
  /** knetteren van een heel harde straal: losse schokken die plotseling opkomen en snel wegzakken */
  knetter() {
    const { c } = this,
      n = c.sampleRate * 3,
      b = c.createBuffer(1, n, c.sampleRate),
      d = b.getChannelData(0);
    let y = 0,
      dal = 0;
    for (let i = 0; i < n; i++) {
      if (Math.random() < 170 / c.sampleRate) {
        const k = 0.12 - Math.log(1 - Math.random()) * 0.2;
        y += k;
        dal -= k * 0.35;
      }
      y *= 0.982;
      dal *= 0.9965;
      d[i] = klem(y + dal, -1, 1);
    }
    return b;
  }
  tikJet({ toeren, gas, na, hang, kijk, g, v, x, y, z, zit, binnen }) {
    const c = this.c,
      t = c.currentTime;
    if (!this.J) {
      if (toeren < 0.02) return;
      const mix = c.createGain(),
        vorm = c.createWaveShaper(),
        uit = c.createGain(),
        F = c.createBiquadFilter(),
        P = c.createStereoPanner ? c.createStereoPanner() : c.createGain(),
        fluit = c.createOscillator(),
        fg = c.createGain(),
        K = c.createBufferSource(),
        kg = c.createGain();
      uit.gain.value = kg.gain.value = 0;
      F.type = 'lowpass';
      // zacht oversturen: zo klinkt hij hard zonder dat hij alles overstemt
      vorm.curve = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh((i / 512 - 1) * 2.2));
      mix.connect(vorm).connect(uit).connect(F).connect(P).connect(this.uit);
      fluit.type = 'triangle';
      fg.gain.value = 0;
      fluit.connect(fg).connect(mix);
      fluit.start();
      K.buffer = this.knetter();
      K.loop = true;
      K.connect(kg).connect(mix);
      K.start();
      this.J = {
        uit,
        F,
        P,
        fluit,
        fg,
        kg,
        dreun: this.lus(48, 0.9, 'lowpass', 0, false, mix),
        bulder: this.lus(120, 0.7, 'lowpass', 0, false, mix),
        scheur: this.lus(520, 0.6, 'bandpass', 0, false, mix),
        sis: this.lus(2600, 0.5, 'bandpass', 0, false, mix),
      };
    }
    const J = this.J,
      { d, pan } = this.hoor(x, z, y),
      zet = (p, w, k = 0.1) => p.setTargetAtTime(w, t, k),
      T = toeren,
      // een straal is achter het toestel veel harder dan ervoor
      { oor } = this,
      achter = klem(0.62 + (0.55 * ((oor.x - x) * Math.sin(kijk) + (oor.z - z) * Math.cos(kijk))) / (d + 4), 0.2, 1),
      ver = zit ? (binnen ? 0.55 : 0.85) : (2.6 * achter) / (1 + d / 55),
      druk = klem((g - 2) / 5, 0, 1);
    zet(J.fluit.frequency, 350 + T * 1900 + gas * 700);
    zet(J.fg.gain, 0.02 * T * (0.4 + hang * 0.6) * (1 - na * 0.7) * (1.5 - achter));
    zet(J.dreun.G.gain, T * T * (0.35 + gas * 0.5 + na * 1.5));
    zet(J.bulder.G.gain, T * T * (0.4 + gas * 0.6 + hang * 0.35 + na * 0.7));
    zet(J.scheur.G.gain, T * T * (0.1 + gas * 0.3 + na * 0.4));
    zet(J.scheur.F.frequency, 380 + gas * 320 + na * 260);
    zet(J.kg.gain, T * T * (gas * 0.07 + na * 0.5) * achter, 0.06);
    zet(J.sis.G.gain, T * (0.04 + hang * 0.06) + Math.min(0.2, v * 0.0006) + druk * 0.12);
    zet(J.uit.gain, T < 0.02 ? 0 : (0.42 + 0.3 * na) * ver, na ? 0.05 : 0.14);
    zet(J.F.frequency, binnen ? 900 + na * 500 : klem(15000 / (1 + d / 140), 450, 15000), 0.12);
    if (J.P.pan) zet(J.P.pan, zit ? 0 : pan);
  }
  /** naverbrander slaat aan: een klap in je borst */
  naverbrander(d = 0) {
    if (!this.c || !this.aan) return;
    const k = 1 / (1 + d / 90);
    this.toon(66, 0.9 * k, 0.7, 'sine', this.uit, 0, 27);
    this.tikje(150, 1.6 * k, 0.6, 0.7, this.uit, 0, 'lowpass');
    this.tikje(850, 0.5 * k, 0.3, 0.6);
  }
  /** door de geluidsmuur: twee klappen vlak na elkaar, van de neus en van de staart */
  knal(d = 0) {
    if (!this.c || !this.aan) return;
    const k = 1 / (1 + d / 90);
    for (const w of [0, 0.12]) {
      this.toon(54, 0.8 * k, 0.55, 'sine', this.uit, w, 22);
      this.tikje(110, 2.2 * k, 0.5, 0.7, this.uit, w, 'lowpass');
      this.tikje(1300, 0.6 * k, 0.07, 0.6, this.uit, w);
    }
  }
  /** een paar flares: twee plofjes en gesis */
  flare(d = 0) {
    if (!this.c || !this.aan) return;
    const k = 1 / (1 + d / 90);
    for (const w of [0, 0.025]) {
      this.tikje(300, k, 0.11, 0.8, this.uit, w, 'lowpass');
      this.tikje(1500, 0.3 * k, 0.06, 0.8, this.uit, w);
    }
    this.tikje(4200, 0.07 * k, 1.1, 0.5, this.uit, 0.05);
  }
  /** optrekken! */
  alarm() {
    if (!this.c || !this.aan) return;
    for (const w of [0, 0.13]) this.toon(1150, 0.09, 0.1, 'square', this.uit, w, 1450);
  }
  // ---- trekker: zware diesel, vier trage klappen per twee omwentelingen ----
  tikTrekker(o) {
    const c = this.c,
      t = c.currentTime,
      { d, pan } = o ? this.hoor(o.x, o.z, 0.8) : { d: 1e3, pan: 0 };
    if (!this.B) {
      if (d > 140) return;
      const uit = c.createGain(),
        F = c.createBiquadFilter(),
        P = c.createStereoPanner ? c.createStereoPanner() : c.createGain(),
        re = new Float32Array([
          0, 0.12, 0.3, 0.14, 1, 0.16, 0.24, 0.12, 0.62, 0.1, 0.14, 0.08, 0.36, 0.05, 0.07, 0.04, 0.2,
        ]),
        w = c.createPeriodicWave(
          re,
          re.map((a, i) => a * Math.sin(i * i * 1.1)),
        );
      uit.gain.value = 0;
      F.type = 'lowpass';
      uit.connect(F).connect(P).connect(this.uit);
      const q = [0, 9].map((cent) => {
        const k = c.createOscillator();
        k.setPeriodicWave(w);
        k.detune.value = cent;
        k.connect(uit);
        k.start();
        return k;
      });
      // tikkende verstuivers en banden op de weg
      this.B = {
        uit,
        F,
        P,
        q,
        tik: this.lus(1900, 1.8, 'bandpass', 0, false, F),
        rol: this.lus(210, 0.8, 'bandpass', 0, false, P),
      };
    }
    const B = this.B,
      zet = (p, w, k = 0.07) => p.setTargetAtTime(w, t, k),
      ver = d > 140 ? 0 : o.zit ? 1 : 1.3 / (1 + (d / 10) ** 1.3),
      { toeren = 0, gas = 0, v = 0, binnen = 0 } = o || {};
    if (ver) for (const k of B.q) zet(k.frequency, Math.max(4, toeren / 120));
    zet(B.uit.gain, ver * (0.1 + gas * 0.08) * (toeren > 200 ? 1 : 0));
    zet(B.F.frequency, (520 + gas * 900 + toeren * 0.3) * (binnen ? 0.5 : 1));
    zet(B.tik.G.gain, ver * (0.02 + gas * 0.02));
    zet(B.rol.G.gain, ver * Math.min(0.12, v * 0.011));
    if (B.P.pan) zet(B.P.pan, o?.zit ? 0 : pan);
  }
  // ---- balenwagen: zoemende pomp en ruisende olie zolang de kraan of de vloer beweegt ----
  tikKraan(o) {
    if (!o && !this.kraanG) return;
    const c = this.c,
      t = c.currentTime;
    if (!this.kraanG) {
      const uit = c.createGain(),
        F = c.createBiquadFilter(),
        P = c.createStereoPanner ? c.createStereoPanner() : c.createGain();
      uit.gain.value = 0;
      F.type = 'bandpass';
      F.frequency.value = 620;
      F.Q.value = 0.9;
      uit.connect(F).connect(P).connect(this.buiten);
      const q = [1, 2.01, 7.02].map((r, i) => {
        const k = c.createOscillator(),
          g = c.createGain();
        k.type = i ? 'triangle' : 'sawtooth';
        g.gain.value = [0.5, 0.35, 0.12][i];
        k.connect(g).connect(uit);
        k.start();
        return [k, r];
      });
      this.kraanG = { uit, P, q, sis: this.lus(2600, 0.9, 'bandpass', 0, false, P) };
    }
    const K = this.kraanG,
      { d, pan } = o ? this.hoor(o.x, o.z, 2) : { d: 1e3, pan: 0 },
      k = o ? o.k / (1 + (d / 16) ** 1.4) : 0;
    K.uit.gain.setTargetAtTime(k * 0.11, t, 0.08);
    K.sis.G.gain.setTargetAtTime(k * 0.03, t, 0.06);
    if (o) for (const [q, r] of K.q) q.frequency.setTargetAtTime((96 + 46 * o.k) * r, t, 0.12);
    if (K.P.pan && o) K.P.pan.setTargetAtTime(pan, t, 0.1);
  }
  /** klauw die dichtslaat om een baal */
  greep(k, x, z) {
    if (!this.c || !this.aan) return;
    const G = this.plek(x, z, 1.5, k / (1 + this.hoor(x, z).d / 14));
    this.tikje(1900, 0.5, 0.05, 2.2, G);
    this.toon(330, 0.16, 0.16, 'triangle', G, 0.01, 300);
    for (let i = 0; i < 4; i++) this.tikje(2600 + i * 700, 0.16, 0.16, 0.8, G, 0.03 + i * 0.05);
    setTimeout(() => G.disconnect(), 900);
  }
  /** een baal die neerkomt: doffe dreun en ritselend hooi */
  plof(k, x, z) {
    if (!this.c || !this.aan) return;
    const G = this.plek(x, z, 0.6, (0.4 + k) / (1 + this.hoor(x, z).d / 14));
    this.toon(82, 0.7, 0.2, 'sine', G, 0, 44);
    this.tikje(210, 0.9, 0.16, 0.7, G, 0, 'lowpass');
    this.tikje(3100, 0.2, 0.34, 0.6, G, 0.02);
    this.tikje(4600, 0.1, 0.5, 0.7, G, 0.08);
    setTimeout(() => G.disconnect(), 1200);
  }
  // ---- auto: motor met acht cilinders, banden en gierende bocht ----
  tikAuto({ toeren, gas, v, slip, x, z, zit, binnen, los }) {
    const c = this.c;
    if (!this.A) {
      if (!zit) return;
      const uit = c.createGain(),
        F = c.createBiquadFilter(),
        P = c.createStereoPanner ? c.createStereoPanner() : c.createGain(),
        s = c.createWaveShaper(),
        K = new Float32Array(512);
      uit.gain.value = 0;
      F.type = 'lowpass';
      F.frequency.value = 900;
      F.Q.value = 0.8;
      for (let i = 0; i < 512; i++) K[i] = Math.tanh((i / 255.5 - 1) * 2.4);
      s.curve = K;
      // een werkslag van twee omwentelingen als grondtoon; de achtste boventoon is het vuren van de cilinders
      const H = [
          0, 0.1, 0.24, 0.16, 0.5, 0.14, 0.24, 0.2, 1, 0.14, 0.2, 0.12, 0.42, 0.1, 0.12, 0.08, 0.5, 0.06, 0.08, 0.05,
          0.22, 0.04, 0.05, 0.03, 0.26,
        ],
        re = new Float32Array(H.length),
        im = new Float32Array(H.length);
      H.forEach((a, i) => {
        re[i] = a * Math.cos(i * i * 0.7);
        im[i] = a * Math.sin(i * i * 0.7);
      });
      // een motor loopt nooit helemaal gelijk
      const loop = c.createGain(),
        bron = c.createBufferSource();
      bron.buffer = this.ruis;
      bron.loop = true;
      bron.playbackRate.value = 0.12;
      loop.gain.value = 130;
      bron.connect(loop);
      bron.start();
      const w = c.createPeriodicWave(re, im),
        g = c.createGain();
      g.gain.value = 0.75;
      const o = [0, 5].map((cent) => {
        const q = c.createOscillator();
        q.setPeriodicWave(w);
        q.frequency.value = Math.max(1, toeren / 120);
        q.detune.value = cent;
        loop.connect(q.detune);
        q.connect(g);
        q.start();
        return q;
      });
      g.connect(s).connect(F).connect(uit);
      const rasp = this.lus(700, 1.4, 'bandpass', 0, false, uit);
      uit.connect(P).connect(this.uit);
      const gier = c.createOscillator(),
        gg = c.createGain(),
        gf = c.createBiquadFilter();
      gier.type = 'sawtooth';
      gier.frequency.value = 860;
      gg.gain.value = 0;
      gf.type = 'bandpass';
      gf.frequency.value = 1300;
      gf.Q.value = 2.5;
      gier.connect(gf).connect(gg).connect(P);
      gier.start();
      this.A = {
        uit,
        F,
        P,
        o,
        rasp,
        gier,
        gg,
        rol: this.lus(560, 0.7, 'bandpass', 0, false, P),
        sis: this.lus(1500, 6, 'bandpass', 0, false, P),
        grind: this.lus(3600, 0.8, 'bandpass', 0, false, P),
      };
    }
    const A = this.A,
      t = c.currentTime,
      zet = (p, w, k = 0.045) => p.setTargetAtTime(w, t, k),
      { d, pan } = this.hoor(x, z, 0.6),
      ver = zit ? 1 : 1.2 / (1 + d / 9),
      f = Math.max(1, toeren / 120),
      r = toeren / 7000,
      loopt = toeren > 300 ? 1 : 0;
    for (const o of A.o) zet(o.frequency, f);
    zet(A.F.frequency, (260 + gas * 2300 + toeren * 0.28) * (binnen ? 0.42 : 1));
    zet(A.rasp.F.frequency, 240 + toeren * 0.16);
    zet(A.rasp.G.gain, gas * r * 0.5 * loopt);
    zet(A.uit.gain, loopt * ver * (0.07 + gas * 0.12 + r * 0.08) * (binnen ? 1.15 : 1), 0.06);
    zet(A.rol.G.gain, Math.min(0.13, v * 0.0045) * ver * (binnen ? 0.8 : 1), 0.1);
    zet(A.rol.F.frequency, 340 + v * 16, 0.1);
    zet(A.grind.G.gain, los ? Math.min(0.1, v * 0.012) * ver : 0, 0.08);
    const g = slip > 0.15 && v > 3 && !los ? Math.min(1, slip) : 0;
    zet(A.sis.G.gain, g * 0.5 * ver);
    zet(A.gg.gain, g * 0.045 * ver);
    zet(A.gier.frequency, 780 + g * 160 + Math.sin(t * 31) * 24, 0.02);
    if (A.P.pan) zet(A.P.pan, zit ? 0 : pan, 0.1);
  }
  /** korte klik en dip bij het schakelen */
  schakel() {
    const A = this.A;
    if (!A || !this.aan) return;
    const t = this.c.currentTime,
      g = A.uit.gain;
    g.cancelScheduledValues(t);
    g.setTargetAtTime(0.03, t, 0.012);
    g.setTargetAtTime(0.16, t + 0.09, 0.03);
    this.tikje(900, 0.03, 0.05, 1.5);
  }
  /** kort stukje ruis */
  tikje(f, g, d, q = 1, doel = this.uit, wacht = 0, type = 'bandpass') {
    const c = this.c,
      s = c.createBufferSource(),
      F = c.createBiquadFilter(),
      G = c.createGain(),
      t = c.currentTime + wacht;
    s.buffer = this.wit;
    F.type = type;
    F.frequency.value = f;
    F.Q.value = q;
    G.gain.setValueAtTime(0, t);
    G.gain.linearRampToValueAtTime(g, t + Math.min(0.008, d * 0.2));
    G.gain.exponentialRampToValueAtTime(0.0006, t + d);
    s.connect(F).connect(G).connect(doel);
    s.start(t, Math.random() * 1.4, d + 0.05);
  }
  /** voet tegen de bal */
  schop(k) {
    if (!this.c || !this.aan) return;
    this.toon(150, 0.5 * k, 0.09, 'sine', this.uit, 0, 70);
    this.tikje(620, 0.5 * k, 0.05, 0.9);
  }
  /** bal op de grond, of tegen paal of lat */
  balstuit(k, paal) {
    if (!this.c || !this.aan) return;
    this.tikje(paal ? 480 : 260, 0.35 * k, 0.08, 0.9);
    if (paal)
      for (const [f, w] of [
        [1240, 0],
        [1870, 0.03],
        [2650, 0.07],
        [1510, 0.11],
      ])
        this.tikje(f * (0.95 + Math.random() * 0.1), 0.4 * k, 0.16, 9, this.uit, w);
  }
  /** scheidsrechter: 0 is een tel van het aftellen, anders zoveel keer fluiten */
  fluitje(n) {
    if (!this.c || !this.aan) return;
    if (!n) return this.toon(880, 0.1, 0.09, 'sine');
    for (let i = 0; i < n; i++) {
      const lang = i === n - 1 ? 0.6 : 0.22;
      this.toon(2350, 0.05, lang, 'square', this.uit, i * 0.34);
      this.toon(2440, 0.05, lang, 'square', this.uit, i * 0.34);
    }
  }
  /** sliding: schoenen en broek over de vloer */
  glij() {
    if (!this.c || !this.aan) return;
    this.tikje(1500, 0.32, 0.5, 0.7);
    this.tikje(420, 0.3, 0.34, 0.8);
  }
  /** fluitje en een klein gejuich */
  doelpunt() {
    if (!this.c || !this.aan) return;
    this.toon(2350, 0.07, 0.4, 'square', this.uit, 0.15);
    for (let i = 0; i < 9; i++)
      this.tikje(620 + Math.random() * 900, 0.09, 0.9 + Math.random() * 0.7, 3, this.uit, 0.2 + Math.random() * 0.35);
  }
  /** door een ring gevlogen: elke ring op rij klinkt een stapje hoger */
  ring(reeks) {
    if (!this.c || !this.aan) return;
    const f = 620 * 2 ** (Math.min(12, reeks) / 12);
    this.toon(f, 0.12, 0.16, 'triangle');
    this.toon(f * 1.5, 0.12, 0.34, 'triangle', this.uit, 0.09);
  }
  /** aftellen van de race: drie keer kort, en dan een lange hoge toon */
  raceTel(n) {
    if (!this.c || !this.aan) return;
    this.toon(n ? 440 : 880, 0.13, n ? 0.18 : 0.6, 'square');
  }
  /** sissend gas als de turbo opengaat */
  turbo() {
    if (!this.c || !this.aan) return;
    this.tikje(900, 0.32, 1.1, 0.7);
    this.tikje(3200, 0.14, 0.7, 1.2);
    this.toon(120, 0.16, 0.8, 'sawtooth', this.uit, 0, 420);
  }
  ringMis() {
    if (!this.c || !this.aan) return;
    this.toon(230, 0.12, 0.35, 'triangle', this.uit, 0, 150);
  }
  /** geroezemoes langs het veld, 0 is stil; elk beeld opnieuw */
  menigte(k) {
    if (!this.c || !this.aan) return;
    const t = this.c.currentTime;
    if (!this.volk) {
      this.volk = this.lus(520, 0.8, 'bandpass', 0, false, this.uit);
      this.kelen = this.lus(1150, 1.6, 'bandpass', 0, false, this.uit);
    }
    if (t < (this.volkT || 0)) return; // het juicht nog
    this.volk.G.gain.setTargetAtTime(0.16 * k, t, 0.5);
    this.kelen.G.gain.setTargetAtTime(0.05 * k * k, t, 0.5);
  }
  /** het publiek leeft op: k = hoe hard, lang = seconden; k = 0 zet het publiek uit */
  publiek(k, lang = 0) {
    if (!this.c || !this.aan || (!k && !this.volk)) return;
    if (!this.volk) this.menigte(0);
    const t = this.c.currentTime;
    this.volkT = k ? t + lang : 0;
    this.volk.G.gain.cancelScheduledValues(t);
    this.volk.G.gain.setTargetAtTime(0.55 * k, t, 0.12);
    this.kelen.G.gain.cancelScheduledValues(t);
    this.kelen.G.gain.setTargetAtTime(0.4 * k, t, 0.12);
  }
  /** sluiter van de fotostand */
  klik() {
    if (!this.c || !this.aan) return;
    this.tikje(2600, 0.5, 0.03, 1.2);
    this.tikje(1700, 0.45, 0.05, 1.2, this.uit, 0.07);
  }
  /** het doek van een parachute slaat open: een klap, en daarna fladderende stof */
  parachute(d = 0) {
    if (!this.c || !this.aan) return;
    const g = 1 / (1 + d / 40);
    this.tikje(2400, 0.35 * g, 0.3, 0.6);
    this.tikje(130, 1.7 * g, 0.42, 0.7, this.uit, 0.55);
    this.toon(82, 0.4 * g, 0.35, 'sine', this.uit, 0.55, 46);
    for (let i = 0; i < 12; i++)
      this.tikje(700 + Math.random() * 500, (0.4 - i * 0.027) * g, 0.09, 0.8, this.uit, 0.62 + i * 0.085);
  }
  /** botsing, k = 0..1 */
  stoot(k, zwaar) {
    if (!this.c || !this.aan) return;
    this.tikje(zwaar ? 90 : 170, 1.6 * k + 0.2, 0.28 + k * 0.2, 0.7);
    this.tikje(1900, 0.5 * k, 0.12, 0.8);
    if (k > 0.25)
      for (const [f, g] of [
        [263, 0.09],
        [611, 0.06],
        [1390, 0.03],
      ])
        this.toon(f * (0.94 + Math.random() * 0.12), g * k, 0.34, 'triangle');
  }
  toon(f, g, d, type = 'sine', doel = this.uit, wacht = 0, naar = f) {
    const c = this.c,
      o = c.createOscillator(),
      G = c.createGain(),
      t = c.currentTime + wacht;
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (naar !== f) o.frequency.exponentialRampToValueAtTime(naar, t + d);
    G.gain.setValueAtTime(0, t);
    G.gain.linearRampToValueAtTime(g, t + Math.min(0.012, d * 0.2));
    G.gain.exponentialRampToValueAtTime(0.0005, t + d);
    o.connect(G).connect(doel);
    o.start(t);
    o.stop(t + d + 0.05);
  }
  /** toeter zolang de toets in is, of de bel van de fiets */
  toeter(a, bel) {
    if (!this.c || !this.aan) return;
    const c = this.c,
      t = c.currentTime;
    if (bel) {
      if (a)
        for (const w of [0, 0.13, 0.42, 0.55])
          for (const [f, g] of [
            [2350, 0.05],
            [3920, 0.03],
            [6100, 0.012],
          ])
            this.toon(f, g, 0.5, 'sine', this.uit, w);
      return;
    }
    if (a && !this.T) {
      const G = c.createGain(),
        F = c.createBiquadFilter();
      F.type = 'lowpass';
      F.frequency.value = 2600;
      G.gain.setValueAtTime(0, t);
      G.gain.linearRampToValueAtTime(0.13, t + 0.03);
      const o = [349, 440].map((f) => {
        const q = c.createOscillator();
        q.type = 'sawtooth';
        q.frequency.value = f;
        q.connect(F);
        q.start();
        return q;
      });
      F.connect(G).connect(this.uit);
      this.T = { G, o };
    } else if (!a && this.T) {
      this.T.G.gain.setTargetAtTime(0, t, 0.03);
      for (const o of this.T.o) o.stop(t + 0.25);
      this.T = null;
    }
  }
  /** iemand die op je wacht */
  toeterVer(x, z) {
    if (!this.c || !this.aan) return;
    const { d } = this.hoor(x, z);
    if (d > 120) return;
    const G = this.plek(x, z, 1, 0.5 / (1 + d / 14));
    for (const w of [0, 0.32]) for (const f of [392, 494]) this.toon(f, 0.3, w ? 0.42 : 0.2, 'sawtooth', G, w);
    setTimeout(() => G.disconnect(), 1500);
  }
  // ---- wat voorbijrijdt ----
  tikVerkeer(o) {
    const t = this.c.currentTime,
      L = this.langs;
    if (!o || o.d > 90) {
      L.G.gain.setTargetAtTime(0, t, 0.2);
      return;
    }
    const { d, pan } = this.hoor(o.x, o.z);
    L.G.gain.setTargetAtTime((0.05 + Math.min(1.2, o.v * 0.09)) / (1 + (d / 7) ** 1.35), t, 0.07);
    L.F.frequency.setTargetAtTime(380 + o.v * 34, t, 0.1);
    if (L.P) L.P.pan.setTargetAtTime(pan, t, 0.06);
  }
  // ---- trein, en de bel van de overweg ----
  tikTrein(o, bel, t) {
    const { dreun: D, rail: R } = this,
      stil = !o || o.d > 700,
      { d, pan } = stil ? { d: 1e4, pan: 0 } : this.hoor(o.x, o.z, 2),
      // een bak is lang: vlakbij hoor je hem overal even hard
      r = Math.max(0, d - 9),
      k = stil ? 0 : Math.min(1, o.v / 36);
    D.G.gain.setTargetAtTime((2.2 * k) / (1 + (r / 34) ** 1.4), t, 0.12);
    R.G.gain.setTargetAtTime((1.1 * k * k) / (1 + (r / 20) ** 1.6), t, 0.1);
    R.F.frequency.setTargetAtTime(700 + 1500 * k, t, 0.2);
    for (const q of [D, R]) q.P?.pan.setTargetAtTime(pan, t, 0.08);
    // wielen over de lassen
    if (k > 0.08 && d < 90 && t > this.lasT) {
      this.lasT = t + 0.36 / k;
      const g = 0.45 / (1 + r / 14);
      this.tikje(210, g, 0.07, 1.2, this.buiten);
      this.tikje(230, g * 0.8, 0.07, 1.2, this.buiten, 0.075 / k);
    }
    if (bel && t > this.belT) {
      this.belT = t + 0.48;
      const e = this.hoor(bel.x, bel.z, 2).d;
      if (e < 220) {
        const G = this.plek(bel.x, bel.z, 2, 0.7 / (1 + (e / 16) ** 1.3));
        for (const [f, g, s] of [
          [1180, 0.5, 0.42],
          [2790, 0.22, 0.2],
          [4350, 0.1, 0.1],
        ])
          this.toon(f, g, s, 'sine', G);
        setTimeout(() => G.disconnect(), 900);
      }
    }
  }
  /** de machinist waarschuwt: hoge en lage toon */
  fluit(x, z) {
    if (!this.c || !this.aan) return;
    const { d } = this.hoor(x, z, 2);
    if (d > 900) return;
    const G = this.plek(x, z, 2, 1.8 / (1 + d / 60));
    for (const [w, a] of [
      [0, [660, 825]],
      [0.6, [495, 622]],
    ])
      for (const f of a) this.toon(f, 0.24, 0.75, 'sawtooth', G, w);
    setTimeout(() => G.disconnect(), 2500);
  }
  // ---- geluid dat bij een plek hoort ----
  tikPlekken({ plekken: p, nu = new Date(), ganzen }, t) {
    if (!p) return;
    const o = this.oor;
    // Dorpskerk: hele uren met het aantal slagen, halve uren een slag
    const m = nu.getHours() * 60 + nu.getMinutes();
    if (m !== this.klokM) {
      const eerst = this.klokM === undefined;
      this.klokM = m;
      if (!eerst && m % 30 === 0) this.klok(m % 60 ? 1 : Math.floor(m / 60) % 12 || 12, ...p.toren);
    }
    if (t > this.kt) {
      this.kt = t + 5 + Math.random() * 16;
      const L = p.koeien.filter(([x, z]) => Math.hypot(x - o.x, z - o.z) < 130);
      if (L.length && o.y < 45) this.koe(...L[Math.floor(Math.random() * L.length)]);
    }
    if (t > this.kd) {
      let d = 1e9,
        q = null;
      for (const s of p.scholen) {
        const e = Math.hypot(s[0] - o.x, s[1] - o.z);
        if (e < d) [d, q] = [e, s];
      }
      this.kd = t + (d < 170 ? 0.18 + Math.random() * 0.7 : 1.5);
      if (d < 170 && o.y < 60) this.kind(q[0] + (Math.random() - 0.5) * 36, q[1] + (Math.random() - 0.5) * 36, d);
    }
    if (ganzen && ganzen[0] < 480 && t > this.gt) {
      this.gt = t + 0.12 + Math.random() * 0.5;
      const G = this.plek(ganzen[1], ganzen[2], 90, 0.35 / (1 + ganzen[0] / 90)),
        f = 430 + Math.random() * 190;
      this.stem(
        f,
        f * 1.28,
        0.16,
        [
          [900, 3],
          [1900, 4],
        ],
        G,
        0.5,
      );
      setTimeout(() => G.disconnect(), 700);
    }
  }
  /** klank met klinkers: een zaagtand door een paar smalle filters */
  stem(f0, f1, d, F, doel, g, wacht = 0) {
    const c = this.c,
      t = c.currentTime + 0.01 + wacht,
      o = c.createOscillator(),
      G = c.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(f0, t);
    o.frequency.linearRampToValueAtTime(f1, t + d * 0.4);
    o.frequency.linearRampToValueAtTime(f0 * 0.94, t + d);
    G.gain.setValueAtTime(0, t);
    G.gain.linearRampToValueAtTime(g, t + d * 0.18);
    G.gain.setValueAtTime(g * 0.85, t + d * 0.65);
    G.gain.linearRampToValueAtTime(0, t + d);
    for (const [f, q] of F) {
      const B = c.createBiquadFilter();
      B.type = 'bandpass';
      B.frequency.value = f;
      B.Q.value = q;
      o.connect(B).connect(G);
    }
    G.connect(doel);
    o.start(t);
    o.stop(t + d + 0.03);
  }
  klok(n, x, z) {
    if (!this.c || !this.aan) return;
    const { d } = this.hoor(x, z, 24),
      vol = 0.62 / (1 + (d / 110) ** 1.25);
    if (vol < 0.012) return;
    const G = this.plek(x, z, 24, vol);
    // boventonen van een gegoten klok: bromtoon, slagtoon, kleine terts, kwint, octaaf en hoger
    for (let i = 0; i < n; i++)
      for (const [r, g, s] of [
        [0.5, 0.42, 7],
        [1, 0.5, 4.6],
        [1.189, 0.5, 3.6],
        [1.5, 0.2, 2.4],
        [2, 0.72, 2],
        [2.52, 0.2, 1.2],
        [3.01, 0.26, 1],
        [4.16, 0.14, 0.6],
      ])
        this.toon(415 * r, g * 0.4, s, 'sine', G, 0.05 + i * 2.7);
    setTimeout(() => G.disconnect(), n * 2700 + 8000);
  }
  koe(x, z) {
    const { d } = this.hoor(x, z),
      G = this.plek(x, z, 1.2, 0.55 / (1 + d / 22)),
      f = 98 + Math.random() * 34,
      l = 1.2 + Math.random() * 0.9;
    this.stem(
      f,
      f * 1.36,
      l,
      [
        [230, 2.4],
        [640, 4],
        [1150, 6],
      ],
      G,
      0.9,
    );
    this.stem(f * 2.01, f * 2.7, l, [[520, 3]], G, 0.18);
    setTimeout(() => G.disconnect(), l * 1000 + 500);
  }
  kind(x, z, d) {
    const G = this.plek(x, z, 1.2, 0.2 / (1 + d / 34)),
      A = [
        [
          [900, 5],
          [1450, 6],
          [3000, 6],
        ],
        [
          [620, 5],
          [2300, 7],
          [3100, 6],
        ],
        [
          [380, 5],
          [2750, 7],
          [3400, 6],
        ],
        [
          [560, 5],
          [980, 6],
          [2900, 6],
        ],
      ];
    let w = 0;
    for (let i = 0, n = 1 + Math.floor(Math.random() * 3.4); i < n; i++) {
      const f = 290 + Math.random() * 260,
        l = 0.08 + Math.random() ** 2 * 0.5;
      this.stem(f, f * (0.9 + Math.random() * 0.5), l, A[Math.floor(Math.random() * 4)], G, 0.8, w);
      w += l + 0.03 + Math.random() * 0.08;
    }
    setTimeout(() => G.disconnect(), w * 1000 + 600);
  }
  kwaak(x, z) {
    const c = this.c;
    if (!c || !this.aan || c.currentTime < this.kwaakT) return;
    this.kwaakT = c.currentTime + 2.5 + Math.random() * 3;
    const G = this.plek(x, z, 0, 0.5 / (1 + this.hoor(x, z).d / 7));
    for (let i = 0, w = 0; i < 3 + Math.floor(Math.random() * 4); i++, w += 0.21)
      this.stem(
        255 - i * 9,
        230 - i * 9,
        0.15,
        [
          [1180, 4],
          [2350, 5],
        ],
        G,
        0.75 - i * 0.09,
        w,
      );
    setTimeout(() => G.disconnect(), 2500);
  }
  vogel(b) {
    const c = this.c,
      t0 = c.currentTime + 0.02,
      P = c.createStereoPanner ? c.createStereoPanner() : c.createGain();
    if (P.pan) P.pan.value = Math.random() * 1.6 - 0.8;
    const G = c.createGain();
    G.gain.value = (0.012 + Math.random() * 0.035) * (0.35 + b * 0.65);
    P.connect(G).connect(this.buiten);
    const s = Math.floor(Math.random() * 4),
      f = [3600, 2500, 4700, 1500][s] * (0.9 + Math.random() * 0.25),
      n = [5, 3, 9, 2][s];
    let t = t0;
    for (let i = 0; i < n; i++) {
      const o = c.createOscillator(),
        g = c.createGain(),
        d = [0.09, 0.22, 0.045, 0.34][s] * (0.8 + Math.random() * 0.4);
      o.type = 'sine';
      const a = f * (1 + (Math.random() - 0.5) * [0.35, 0.22, 0.12, 0.06][s]);
      o.frequency.setValueAtTime(a, t);
      o.frequency.exponentialRampToValueAtTime(a * [1.32, 0.78, 1.1, 0.92][s], t + d);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(1, t + d * 0.25);
      g.gain.linearRampToValueAtTime(0, t + d);
      o.connect(g).connect(P);
      o.start(t);
      o.stop(t + d + 0.02);
      t += d + [0.05, 0.1, 0.03, 0.22][s] * (1 + Math.random());
    }
    setTimeout(() => G.disconnect(), (t - t0 + 1) * 1000);
  }
  /** voetstap: 0 gras, 1 asfalt, 2 klinkers en tegels, 3 grind, 4 zand en aarde (stap.bin) */
  stap(s) {
    if (!this.c || !this.aan) return;
    const r = 0.85 + Math.random() * 0.3;
    if (s === 3) {
      // grind: een handvol korrels
      this.tikje(420 * r, 0.16, 0.12, 0.7);
      for (let i = 0; i < 8; i++)
        this.tikje(
          2300 + Math.random() * 3200,
          0.05 + Math.random() * 0.1,
          0.03 + Math.random() * 0.03,
          2.2,
          this.uit,
          Math.random() * 0.13,
        );
    } else if (s === 1 || s === 2) {
      this.tikje((s === 1 ? 1250 : 1650) * r, 0.28, 0.1, 1.1);
      this.tikje(170 * r, 0.3, 0.07, 0.8);
      if (s === 2) this.tikje(3100 * r, 0.07, 0.03, 1.6, this.uit, 0.012);
    } else if (s === 4) this.tikje(380 * r, 0.26, 0.15, 0.7);
    else {
      this.tikje(560 * r, 0.17, 0.16, 0.7);
      this.tikje(4200 * r, 0.05, 0.19, 0.6, this.uit, 0.015);
    }
  }
  // ---- orgel ----
  /** galm van een stenen kerk, een keer gemaakt */
  galm() {
    if (this.zaal) return this.zaal;
    const c = this.c,
      n = Math.floor(c.sampleRate * 2.8),
      b = c.createBuffer(2, n, c.sampleRate);
    for (let k = 0; k < 2; k++) {
      const d = b.getChannelData(k);
      let a = 0;
      for (let i = 0; i < n; i++) {
        const u = i / n;
        // hoge tonen sterven eerder uit dan lage
        a += (Math.random() * 2 - 1 - a) * (0.75 - 0.62 * u);
        d[i] = a * (1 - u) ** 3.2;
      }
    }
    const V = c.createConvolver(),
      nat = c.createGain(),
      droog = c.createGain();
    V.buffer = b;
    nat.gain.value = 0.55;
    droog.gain.value = 0.6;
    this.zaal = c.createGain();
    this.zaal.gain.value = 0.34;
    this.zaal.connect(droog).connect(this.uit);
    this.zaal.connect(V).connect(nat).connect(this.uit);
    return this.zaal;
  }
  /** een pijp per register laten klinken; id is om hem weer te stoppen, f in hertz */
  orgelAan(id, f, registers) {
    if (!this.c || !this.aan) return;
    this.orgelUit(id);
    const c = this.c,
      t = c.currentTime,
      uit = c.createGain(),
      o = [];
    this.golven ||= {};
    uit.gain.setValueAtTime(0, t);
    uit.gain.linearRampToValueAtTime(1, t + 0.035);
    uit.connect(this.galm());
    for (const r of registers) {
      const golf = (this.golven[r.id] ||= c.createPeriodicWave(
        new Float32Array(r.tonen.length + 1),
        new Float32Array([0, ...r.tonen]),
      ));
      for (const m of r.maal) {
        // de hoogste pijpen vallen buiten wat je hoort
        if (f * m > 7000) continue;
        const p = c.createOscillator(),
          g = c.createGain();
        p.setPeriodicWave(golf);
        // geen twee pijpen staan precies zuiver
        p.frequency.value = f * m * (1 + (Math.random() - 0.5) * 0.0016);
        g.gain.value = r.g / Math.sqrt(r.maal.length);
        p.connect(g).connect(uit);
        p.start(t);
        o.push(p);
      }
    }
    // het tikje lucht als een pijp aanspreekt
    this.tikje(Math.min(5200, f * 4), 0.035, 0.05, 1.4, this.zaal);
    (this.pijpen ||= new Map()).set(id, { uit, o });
  }
  orgelUit(id) {
    const p = this.pijpen?.get(id);
    if (!p) return;
    this.pijpen.delete(id);
    const t = this.c.currentTime;
    p.uit.gain.cancelScheduledValues(t);
    p.uit.gain.setTargetAtTime(0, t, 0.035);
    for (const o of p.o) o.stop(t + 0.3);
    setTimeout(() => p.uit.disconnect(), 600);
  }
  orgelStil() {
    for (const id of [...(this.pijpen?.keys() || [])]) this.orgelUit(id);
  }
}
