// Het geluid van wie er met je meerijdt: tegenstanders in een race en andere spelers. Alleen de dichtstbijzijnde klinken,
// en wie langskomt gaat van hoog naar laag. Je eigen auto zit in motorklank.js, het gewone verkeer in geluid.js.
import { motorlus } from './motorklank.js';

const klem = (v, a, b) => Math.max(a, Math.min(b, v)),
  GELUID = 343, // meter per seconde
  STEMMEN = 4, // zoveel hoor je er tegelijk
  // hoe ver je iets hoort, en de afstand waarop het half zo hard is
  VER = {
    auto: [260, 11],
    trekker: [200, 10],
    fiets: [40, 6],
    heli: [900, 45],
    chinook: [1200, 60],
    f35: [2200, 80],
  },
  BAK = { auto: [13, 21, 31, 43, 57, 80], trekker: [5, 10, 15, 21] },
  STIL = { auto: 950, trekker: 750 },
  TOP = { auto: 6600, trekker: 2100 },
  LAAG = 2100,
  HOOG = 4400,
  WIEK = { heli: 13, chinook: 9 }; // klappen per seconde

/** toerental bij deze snelheid; elke versnelling begint weer lager */
export function toerenBij(soort, v) {
  const bak = BAK[soort],
    i = bak.findIndex((q) => v < q * 0.93),
    n = i < 0 ? bak.length - 1 : i;
  return klem((v / bak[n]) * TOP[soort], STIL[soort] + v * 20, TOP[soort] * 1.05);
}
/** hoeveel hoger of lager het klinkt als de afstand met zoveel meter per seconde verandert */
export const doppler = (weg) => klem(GELUID / (GELUID + klem(weg, -200, 400)), 0.5, 1.8);
/** wie je hoort: de dichtste eerst; elk = { id, soort, x, y, z, v, toeter }, met een id als g2 of r0 */
export function kies(wie, oor) {
  return wie
    .filter((a) => VER[a.soort] && Number.isFinite(a.x))
    .map((a) => ({ a, d: Math.hypot(a.x - oor.x, (a.y || 0) + 1 - oor.y, a.z - oor.z) }))
    .filter(({ a, d }) => d < VER[a.soort][0])
    .sort((p, q) => p.d / VER[p.a.soort][0] - q.d / VER[q.a.soort][0])
    .slice(0, STEMMEN);
}

class Stem {
  constructor(G, soort, id, lus) {
    const { c } = G,
      gain = (g, naar) => {
        const q = c.createGain();
        q.gain.value = g;
        q.connect(naar);
        return q;
      };
    Object.assign(this, {
      G,
      soort,
      c,
      bron: [],
      gas: 0,
      eigen: 0.93 + ((parseInt(id.slice(1), 10) * 37) % 11) * 0.014,
    });
    this.P = c.createStereoPanner ? c.createStereoPanner() : c.createGain();
    this.P.connect(G.buiten);
    this.uit = gain(0, this.P);
    this.F = c.createBiquadFilter();
    this.F.type = 'lowpass';
    this.F.frequency.value = 1200;
    this.F.connect(this.uit);
    const speel = (buffer, naar) => {
      const s = c.createBufferSource();
      s.buffer = buffer;
      s.loop = true;
      s.connect(naar);
      s.start(0, Math.random() * buffer.duration);
      this.bron.push(s);
      return s;
    };
    if (BAK[soort])
      this.lus = [LAAG, HOOG].map((n) => {
        const g = gain(0, this.F);
        return { n, g, s: speel(lus(n), g) };
      });
    else if (soort !== 'fiets') {
      this.ruis = speel(G.ruis, (this.slag = gain(WIEK[soort] ? 0.5 : 1, this.F)));
      if (WIEK[soort]) {
        const o = (this.wiek = c.createOscillator());
        o.type = 'sawtooth';
        o.frequency.value = WIEK[soort];
        o.connect(gain(-0.8, this.slag.gain));
        o.start();
        this.bron.push(o);
      }
    }
    // de toeter
    if (BAK[soort]) {
      const F = c.createBiquadFilter();
      F.type = 'lowpass';
      F.frequency.value = 2400;
      this.toet = gain(0, this.uit);
      F.connect(this.toet);
      this.tonen = (soort === 'auto' ? [392, 494] : [262, 311]).map((f) => {
        const o = c.createOscillator();
        o.type = 'sawtooth';
        o.frequency.value = f;
        o.connect(F);
        o.start();
        this.bron.push(o);
        return { o, f };
      });
    }
  }
  tik(a, d, dt) {
    const { G, soort, eigen } = this,
      t = this.c.currentTime,
      zet = (p, w, k = 0.06) => p.setTargetAtTime(w, t, k),
      { pan } = G.hoor(a.x, a.z),
      // wie ineens ergens anders staat, geeft geen gil
      weg = this.d === undefined || dt <= 0 || Math.abs(d - this.d) > 40 ? 0 : (d - this.d) / dt,
      trekt = this.v === undefined || dt <= 0 ? 0 : (a.v - this.v) / dt,
      ver = 1 / (1 + (d / VER[soort][1]) ** 1.5),
      rand = klem((VER[soort][0] - d) / (VER[soort][0] * 0.2), 0, 1);
    this.weg = (this.weg || 0) + (weg - (this.weg || 0)) * Math.min(1, dt * 10);
    this.gas += (klem(0.45 + trekt * 0.12, 0, 1) - this.gas) * Math.min(1, dt * 5);
    this.d = d;
    this.v = a.v;
    const hoog = doppler(this.weg);
    if (this.P.pan) zet(this.P.pan, pan);
    if (this.lus) {
      const toeren = toerenBij(soort, a.v) * eigen,
        f = klem(Math.log(toeren / LAAG) / Math.log(HOOG / LAAG), 0, 1);
      this.lus.forEach(({ n, g, s }, i) => {
        zet(s.playbackRate, (toeren / n) * hoog, 0.04);
        zet(g.gain, (i ? Math.sin((f * Math.PI) / 2) : Math.cos((f * Math.PI) / 2)) * (0.35 + this.gas * 0.65));
      });
      zet(this.F.frequency, klem((600 + this.gas * 2600 + toeren * 0.5) / (1 + d / 70), 250, 6000));
      const aan = a.toeter ? 0.3 : 0;
      zet(this.toet.gain, aan, 0.015);
      for (const { o, f: toon } of this.tonen) zet(o.frequency, toon * hoog, 0.04);
      zet(this.uit.gain, 0.85 * ver * rand);
    } else if (this.ruis) {
      const straal = soort === 'f35';
      zet(this.ruis.playbackRate, (straal ? 1.5 : 0.7) * hoog);
      if (this.wiek) zet(this.wiek.frequency, WIEK[soort] * eigen * hoog);
      zet(this.F.frequency, klem((straal ? 3800 : 900) / (1 + d / 500), 250, 6000));
      zet(this.uit.gain, (straal ? 0.75 : 0.9) * ver * rand);
    } else if (a.toeter && !this.belt) G.belVer(a.x, a.z);
    this.belt = a.toeter;
  }
  stop() {
    const t = this.c.currentTime;
    this.uit.gain.cancelScheduledValues(t);
    this.uit.gain.setTargetAtTime(0, t, 0.05);
    for (const s of this.bron) s.stop(t + 0.4);
    if (this.bron[0]) this.bron[0].onended = () => this.P.disconnect();
    else this.P.disconnect();
  }
}

export class Andermotoren {
  constructor(G) {
    this.G = G;
    this.S = new Map();
    this.B = {};
    this.t = G.c.currentTime;
  }
  /** de lussen zijn voor iedereen dezelfde, en worden pas gemaakt als er iemand rijdt */
  lus(n) {
    if (!this.B[n]) {
      const { c } = this.G,
        d = motorlus(c.sampleRate, n, 1);
      this.B[n] = c.createBuffer(1, d.length, c.sampleRate);
      this.B[n].getChannelData(0).set(d);
    }
    return this.B[n];
  }
  tik(wie = []) {
    const { G, S } = this,
      t = G.c.currentTime,
      dt = Math.min(0.2, t - this.t),
      L = kies(wie, G.oor);
    // het geluid kan trager lopen dan het beeld; dan is er niets nieuws te meten
    if (dt <= 0 && S.size) return;
    this.t = t;
    for (const [id, s] of S)
      if (!L.some(({ a }) => a.id === id && a.soort === s.soort)) {
        s.stop();
        S.delete(id);
      }
    for (const { a, d } of L) {
      if (!S.has(a.id)) S.set(a.id, new Stem(G, a.soort, a.id, (n) => this.lus(n)));
      S.get(a.id).tik(a, d, dt);
    }
  }
}
