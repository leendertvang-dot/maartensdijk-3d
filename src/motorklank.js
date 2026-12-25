// Het geluid van je eigen auto. De motor is opgebouwd uit losse ontploffingen: acht cilinders over twee uitlaten, die net
// niet gelijk zijn. Voor vier toerentallen, met en zonder gas, staat er een lus klaar; die lopen vloeiend in elkaar over.
const klem = (v, a, b) => Math.max(a, Math.min(b, v)),
  SLAGEN = 10, // zoveel keer alle cilinders rond in een lus
  NIVEAU = [950, 2100, 4000, 6600],
  // beide uitlaten vuren om de beurt, maar niet precies: dat geeft de roffel bij lage toeren
  UITLAAT = [0, 1, 1, 0, 1, 0, 0, 1],
  // waar de uitlaat van zingt: toon in Hz, hoe smal, hoe hard
  PIJP = [
    [88, 1.6, 1.1],
    [178, 2.2, 0.9],
    [410, 2.6, 0.55],
    [930, 2.4, 0.34],
    [2100, 1.6, 0.2],
  ];

/** steeds dezelfde reeks getallen tussen 0 en 1 */
const dobbel = (n) => () => {
  n = (n * 16807) % 2147483647;
  return n / 2147483647;
};

/** een lus van de motor bij dit toerental; last 1 = vol gas, 0 = gas los */
export function motorlus(sr, toeren, last) {
  const R = dobbel(toeren + last * 7 + 3),
    slag = (120 / toeren) * sr,
    n = Math.round(SLAGEN * slag),
    bron = new Float32Array(n),
    uit = new Float32Array(n),
    eigen = Array.from({ length: 8 }, () => 0.86 + R() * 0.28),
    op = (last ? 0.0007 : 0.0013) * sr,
    lang = Math.min(slag / 5, 0.016 * sr);
  for (let k = 0; k < SLAGEN; k++)
    for (let i = 0; i < 8; i++) {
      const los = UITLAAT[i] ? 0.011 : -0.011,
        t0 = Math.floor((k + i / 8 + los + (R() - 0.5) * 0.005) * slag + n) % n,
        // zonder gas slaat er af en toe een slag over
        kracht = eigen[i] * (1 + (R() - 0.5) * (last ? 0.14 : 0.5)) * (UITLAAT[i] ? 1 : 0.84),
        sis = last ? 0.5 : 0.16;
      for (let j = 0; j < lang * 3; j++) {
        const t = j / op,
          staart = Math.exp(-j / lang);
        bron[(t0 + j) % n] += kracht * (t * Math.exp(1 - t) - 0.16 * staart + (R() - 0.5) * sis * staart);
      }
    }
  // twee keer rond, zodat het eind van de lus naadloos op het begin aansluit
  for (const [f, q, g] of PIJP) {
    const w = (2 * Math.PI * f) / sr,
      a = Math.sin(w) / (2 * q),
      b0 = a / (1 + a),
      a1 = (-2 * Math.cos(w)) / (1 + a),
      a2 = (1 - a) / (1 + a),
      hard = g * (last || f < 500 ? 1 : 0.45);
    let x1 = 0,
      x2 = 0,
      y1 = 0,
      y2 = 0;
    for (let i = 0; i < 2 * n; i++) {
      const x = bron[i % n],
        y = b0 * (x - x2) - a1 * y1 - a2 * y2;
      x2 = x1;
      x1 = x;
      y2 = y1;
      y1 = y;
      if (i >= n) uit[i - n] += y * hard;
    }
  }
  let kwadraat = 0;
  for (const v of uit) kwadraat += v * v;
  const k = 0.3 / Math.sqrt(kwadraat / n);
  for (let i = 0; i < n; i++) uit[i] = Math.tanh(uit[i] * k * 1.5) / 1.5;
  return uit;
}

/** hoe hard elk toerental meeklinkt, samen altijd even hard */
export function meng(toeren) {
  const g = NIVEAU.map(() => 0),
    i = NIVEAU.findIndex((v) => v > toeren);
  if (i <= 0) g[i < 0 ? NIVEAU.length - 1 : 0] = 1;
  else {
    const f = Math.log(toeren / NIVEAU[i - 1]) / Math.log(NIVEAU[i] / NIVEAU[i - 1]);
    g[i - 1] = Math.cos((f * Math.PI) / 2);
    g[i] = Math.sin((f * Math.PI) / 2);
  }
  return g;
}

export class Motorklank {
  /** G = Geluid, voor de ruis en de losse tikken */
  constructor(G) {
    const { c } = G;
    this.G = G;
    this.uit = c.createGain();
    this.F = c.createBiquadFilter();
    this.P = c.createStereoPanner ? c.createStereoPanner() : c.createGain();
    this.uit.gain.value = 0;
    this.F.type = 'lowpass';
    this.F.frequency.value = 900;
    this.F.Q.value = 0.6;
    this.F.connect(this.uit).connect(this.P).connect(G.uit);
    // allemaal tegelijk begonnen en even snel rond, dus de ontploffingen blijven gelijk lopen
    const t = c.currentTime + 0.02;
    this.lussen = NIVEAU.map((v) =>
      [0, 1].map((last) => {
        const d = motorlus(c.sampleRate, v, last),
          b = c.createBuffer(1, d.length, c.sampleRate),
          s = c.createBufferSource(),
          g = c.createGain();
        b.getChannelData(0).set(d);
        s.buffer = b;
        s.loop = true;
        s.playbackRate.value = 900 / v;
        g.gain.value = 0;
        s.connect(g).connect(this.F);
        s.start(t);
        return { v, last, s, g };
      }),
    ).flat();
    const { P } = this;
    this.zuig = G.lus(520, 1.1, 'bandpass', 0, false, this.uit); // lucht die de motor in gaat
    this.rol = G.lus(560, 0.7, 'bandpass', 0, false, P);
    this.sis = G.lus(1500, 6, 'bandpass', 0, false, P);
    this.grind = G.lus(3600, 0.8, 'bandpass', 0, false, P);
    this.wind = G.lus(700, 0.5, 'bandpass', 0, false, P);
    const toon = (type, f, q) => {
      const o = c.createOscillator(),
        g = c.createGain(),
        F = c.createBiquadFilter();
      o.type = type;
      o.frequency.value = f;
      g.gain.value = 0;
      F.type = 'bandpass';
      F.frequency.value = f * 1.5;
      F.Q.value = q;
      o.connect(F).connect(g).connect(P);
      o.start();
      return { o, g, F };
    };
    this.gier = toon('sawtooth', 860, 2.5);
    this.fluit = toon('triangle', 3000, 1);
    Object.assign(this, { liep: false, druk: 0, gasNu: 0, plofT: 0 });
  }
  /** startmotor, en dan slaat hij aan */
  start() {
    const { G, P } = this,
      { c } = G,
      t = c.currentTime,
      o = c.createOscillator(),
      g = c.createGain(),
      F = c.createBiquadFilter();
    o.type = 'sawtooth';
    F.type = 'bandpass';
    F.frequency.value = 720;
    F.Q.value = 1.2;
    g.gain.setValueAtTime(0, t);
    // de startmotor zwoegt per slag
    for (let i = 0; i < 6; i++) {
      o.frequency.setValueAtTime(205 + i * 5, t + i * 0.085);
      o.frequency.linearRampToValueAtTime(168 + i * 6, t + i * 0.085 + 0.06);
      g.gain.linearRampToValueAtTime(0.11, t + i * 0.085 + 0.02);
      g.gain.linearRampToValueAtTime(0.05, t + i * 0.085 + 0.08);
    }
    g.gain.linearRampToValueAtTime(0, t + 0.56);
    o.connect(F).connect(g).connect(P);
    o.start(t);
    o.stop(t + 0.6);
    this.wacht = t + 0.5;
    this.brul = t + 0.95;
    G.tikje(170, 0.5, 0.16, 0.8, P, 0.5);
  }
  /** knallen in de uitlaat */
  plof(aantal, hard) {
    for (let i = 0; i < aantal; i++) {
      const w = 0.04 + i * 0.07 + Math.random() * 0.06,
        k = hard * (0.5 + Math.random() * 0.7);
      this.G.tikje(150 + Math.random() * 90, 0.9 * k, 0.09, 1.1, this.P, w);
      this.G.tikje(900 + Math.random() * 700, 0.3 * k, 0.045, 0.8, this.P, w);
    }
  }
  schakel() {
    const { c } = this.G,
      t = c.currentTime,
      g = this.uit.gain;
    g.cancelScheduledValues(t);
    g.setTargetAtTime(0.03, t, 0.012);
    g.setTargetAtTime(this.hard || 0.16, t + 0.09, 0.03);
    this.stil = t + 0.12;
    this.G.tikje(900, 0.03, 0.05, 1.5);
    this.G.tikje(130, 0.16, 0.07, 1);
    if (this.toeren > 4800 && this.gasNu > 0.5) this.plof(1, 0.42);
  }
  tik({ toeren, gas, v, slip, x, z, zit, binnen, los }) {
    const { G } = this,
      { c } = G,
      t = c.currentTime,
      zet = (p, w, k = 0.045) => p.setTargetAtTime(w, t, k),
      { d, pan } = G.hoor(x, z, 0.6),
      ver = zit ? 1 : 1.2 / (1 + d / 9),
      loopt = toeren > 300;
    if (loopt && !this.liep && zit) this.start();
    this.liep = loopt;
    // vlak na het starten schiet hij even omhoog
    if (t < this.brul && t > this.wacht)
      toeren += 1500 * Math.sin(((t - this.wacht) / (this.brul - this.wacht)) * Math.PI);
    const r = toeren / 7000,
      aan = loopt && !(t < this.wacht) ? 1 : 0,
      M = meng(toeren);
    this.toeren = toeren;
    // gas los bij hoge toeren: de turbo blaast af en het ploft in de uitlaat
    if (this.gasNu > 0.55 && gas < 0.2 && aan && t > this.plofT) {
      if (this.druk > 0.35) {
        G.tikje(2600, 0.11 * this.druk * ver, 0.32, 0.9, this.P);
        G.tikje(5200, 0.05 * this.druk * ver, 0.2, 1.2, this.P);
      }
      if (r > 0.5) this.plof(2 + Math.floor(Math.random() * 3), (r - 0.2) * 0.8 * ver);
      this.plofT = t + 0.7;
    }
    this.gasNu += klem(gas - this.gasNu, -0.34, 0.34);
    this.druk += (gas * klem(r * 1.6 - 0.2, 0, 1) - this.druk) * 0.06;
    this.lussen.forEach((q, i) => {
      const m = M[i >> 1];
      zet(q.s.playbackRate, Math.max(0.05, toeren / q.v), 0.03);
      zet(q.g.gain, m * (q.last ? Math.sqrt(gas) : Math.sqrt(1 - gas) * 0.8), 0.04);
    });
    zet(this.F.frequency, (700 + gas * 4200 + toeren * 0.55) * (binnen ? 0.3 : 1));
    this.hard = aan * ver * (0.2 + gas * 0.24 + r * 0.16) * (binnen ? 1.1 : 1);
    if (!(t < this.stil)) zet(this.uit.gain, this.hard, 0.05);
    zet(this.zuig.F.frequency, 260 + toeren * 0.13);
    zet(this.zuig.G.gain, gas * r * (binnen ? 0.55 : 0.32));
    zet(this.fluit.o.frequency, 1900 + this.druk * 5200);
    zet(this.fluit.F.frequency, 1900 + this.druk * 5200);
    zet(this.fluit.g.gain, aan * this.druk ** 2 * 0.011 * ver);
    zet(this.rol.G.gain, Math.min(0.13, v * 0.0045) * ver * (binnen ? 0.8 : 1), 0.1);
    zet(this.rol.F.frequency, 340 + v * 16, 0.1);
    zet(this.wind.G.gain, zit ? Math.min(0.16, (v / 60) ** 2 * 0.14) * (binnen ? 0.6 : 1) : 0, 0.15);
    zet(this.wind.F.frequency, 420 + v * 9, 0.15);
    zet(this.grind.G.gain, los ? Math.min(0.1, v * 0.012) * ver : 0, 0.08);
    const g = slip > 0.15 && v > 3 && !los ? Math.min(1, slip) : 0;
    zet(this.sis.G.gain, g * 0.5 * ver);
    zet(this.gier.g.gain, g * 0.045 * ver);
    zet(this.gier.o.frequency, 780 + g * 160 + Math.sin(t * 31) * 24, 0.02);
    if (this.P.pan) zet(this.P.pan, zit ? 0 : pan, 0.1);
  }
}
