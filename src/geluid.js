// Alles is gemaakt met WebAudio: wind, vogels, voetstappen, fiets en het verkeer op de A27.
export class Geluid {
  constructor() {
    this.aan = true;
  }
  start() {
    if (this.c) {
      this.c.resume();
      return;
    }
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return;
    const c = (this.c = new C());
    this.uit = c.createGain();
    this.uit.gain.value = 0;
    this.uit.connect(c.destination);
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
    const lus = (f, q, type, g) => {
      const s = c.createBufferSource();
      s.buffer = b;
      s.loop = true;
      s.playbackRate.value = 0.8 + Math.random() * 0.4;
      const F = c.createBiquadFilter();
      F.type = type;
      F.frequency.value = f;
      F.Q.value = q;
      const G = c.createGain();
      G.gain.value = g;
      s.connect(F).connect(G).connect(this.uit);
      s.start(0, Math.random() * 3);
      return { F, G };
    };
    this.wind = lus(420, 0.5, 'bandpass', 0.1);
    this.blad = lus(3200, 0.6, 'bandpass', 0.02);
    this.weg = lus(170, 0.7, 'lowpass', 0);
    this.band = lus(900, 1.2, 'bandpass', 0);
    this.zet(this.aan);
    this.vt = c.currentTime + 1.5;
  }
  zet(aan) {
    this.aan = aan;
    if (this.c) this.uit.gain.setTargetAtTime(aan ? 0.8 : 0, this.c.currentTime, 0.25);
  }
  tik(o) {
    // o: bomen dichtbij 0..1, afstand tot A27, fietssnelheid
    const c = this.c;
    if (!c || !this.aan) return;
    const t = c.currentTime,
      v = 0.5 + 0.5 * Math.sin(t * 0.23) * Math.sin(t * 0.11 + 1);
    this.wind.G.gain.setTargetAtTime(0.05 + 0.07 * v, t, 0.8);
    this.blad.G.gain.setTargetAtTime((0.008 + 0.035 * v) * o.boom, t, 0.6);
    this.weg.G.gain.setTargetAtTime(0.55 * Math.exp(-o.weg / 170), t, 0.5);
    this.band.G.gain.setTargetAtTime(Math.min(0.09, o.fiets * 0.012), t, 0.15);
    this.band.F.frequency.setTargetAtTime(500 + o.fiets * 90, t, 0.2);
    if (t > this.vt) {
      this.vogel(o.boom);
      this.vt = t + (0.6 + Math.random() * 4.5) / (0.35 + o.boom);
    }
  }
  vogel(b) {
    const c = this.c,
      t0 = c.currentTime + 0.02,
      P = c.createStereoPanner ? c.createStereoPanner() : c.createGain();
    if (P.pan) P.pan.value = Math.random() * 1.6 - 0.8;
    const G = c.createGain();
    G.gain.value = (0.012 + Math.random() * 0.035) * (0.35 + b * 0.65);
    P.connect(G).connect(this.uit);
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
  stap(bodem) {
    const c = this.c;
    if (!c || !this.aan) return;
    const zacht = bodem > 1 && bodem < 9,
      s = c.createBufferSource();
    s.buffer = this.ruis;
    const F = c.createBiquadFilter();
    F.type = 'bandpass';
    F.frequency.value = (zacht ? 620 : 1500) * (0.85 + Math.random() * 0.3);
    F.Q.value = zacht ? 0.7 : 1.1;
    const G = c.createGain(),
      t = c.currentTime;
    G.gain.setValueAtTime(0, t);
    G.gain.linearRampToValueAtTime(zacht ? 0.22 : 0.3, t + 0.008);
    G.gain.exponentialRampToValueAtTime(0.001, t + (zacht ? 0.16 : 0.1));
    s.connect(F).connect(G).connect(this.uit);
    s.start(t, Math.random() * 3.5, 0.2);
  }
}
