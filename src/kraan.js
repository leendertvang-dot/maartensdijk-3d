// De laadkraan op de balenkar: waar zijn kop heen moet, in welke volgorde, en welke hoeken de armen daarvoor maken. Rekent
// alleen, in meters op de kar: naar voren, naar links en omhoog. De kop hangt recht onder de pols.
// Stand: w = hoek vanaf recht achteruit (plus is naar links), r = afstand tot de zuil, z = hoogte van de pols,
// kop = draaiing van de kop ten opzichte van de kar, bek = 0 dicht tot 1 wijd open.

const klem = (v, a, b) => Math.max(a, Math.min(b, v)),
  // hoe vlot hij beweegt: snelheid en versnelling
  VAART = { w: [2.5, 7], r: [3.3, 10], z: [3.6, 13], kop: [4, 18], bek: [5.5, 36] },
  TAND = 1.15, // zoveel hangt een dichte bek onder de pols
  RUIM = 0.1;

export class Kraan {
  constructor({ zuil: [voor, voet], schouder, giek, stok, bek }, straal, vloer) {
    Object.assign(this, { voor, giek, stok, straal, vloer });
    this.top = voet + schouder;
    this.hang = straal - bek[1]; // midden van de baal onder de pols
    this.reik = 4.7; // zo ver kan hij bij een baal op de grond
    this.s = { w: 0.12, r: 4.9, z: vloer + TAND + 0.03, kop: 0, bek: 0 };
    this.v = { w: 0, r: 0, z: 0, kop: 0, bek: 0 };
    this.fase = 'rust';
    this.taak = null; // de baal waar hij mee bezig is en waar die heen moet
  }
  /** draaiing en afstand vanaf de zuil naar een plek op de kar */
  pool(f, l) {
    const a = this.voor - f;
    return { w: Math.atan2(l, a), r: Math.hypot(a, l) };
  }
  /** plek van de pols op de kar: naar voren, links, omhoog */
  get pols() {
    const { w, r, z } = this.s;
    return [this.voor - r * Math.cos(w), r * Math.sin(w), z];
  }
  /** kan hij bij een baal die hier naast de kar ligt? */
  kan(f, l) {
    const { w, r } = this.pool(f, l);
    return r < this.reik && r > 1.2 && Math.abs(w) < 2.5 && Math.abs(l) > 1.5;
  }
  get bezig() {
    return this.fase !== 'rust' && this.fase !== 'opzij' && this.fase !== 'terug';
  }
  /** heeft hij een baal vast? */
  get vast() {
    return this.fase === 'breng' ? this.taak.b : null;
  }
  /** pak baal b en leg hem op plek (naar voren, links) van de bak */
  pak(b, plek) {
    this.taak = { b, plek };
    this.fase = 'erheen';
  }
  /** laat los wat hij wilde pakken; een baal die hij al vast heeft brengt hij gewoon weg */
  stop() {
    if (this.fase === 'erheen' || this.fase === 'zak') this.fase = 'terug';
  }
  /** een coordinaat naar zijn doel, met rustig optrekken en remmen; geeft hoe ver het nog is */
  naar(n, doel, dt) {
    const [snel, op] = VAART[n],
      d = doel - this.s[n],
      a = Math.abs(d),
      wens = Math.sign(d) * Math.min(snel, Math.sqrt(1.5 * op * a), a * 9);
    this.v[n] += klem(wens - this.v[n], -op * dt * 1.6, op * dt * 1.6);
    this.s[n] += this.v[n] * dt;
    return Math.abs(doel - this.s[n]);
  }
  /** kop naar een plek; pas opzij als hij hoog genoeg hangt om nergens langs te komen, en dan pas zakken */
  beweeg(dt, { w, r, z, kop, bek }, hoog) {
    const { s } = this,
      ver = Math.hypot(r - s.r, (w - s.w) * s.r),
      weg = ver > 0.22,
      // al een beetje opzij terwijl hij nog omhoog komt
      vrij = weg ? klem((s.z - hoog + 0.55) / 0.55, 0, 1) : 1,
      dz = this.naar('z', weg ? Math.max(z, hoog) : z, dt);
    this.naar('w', s.w + (w - s.w) * vrij, dt);
    this.naar('r', s.r + (r - s.r) * vrij, dt);
    this.naar('kop', kop, dt);
    this.naar('bek', bek, dt);
    // verder dan zijn armen lang zijn kan niet
    const h = s.z - this.top,
      reik = this.giek + this.stok - 0.004;
    s.r = Math.min(s.r, Math.sqrt(reik * reik - h * h));
    return { ver, dz: weg ? 9 : dz };
  }
  /**
   * een stap verder. baal = waar de baal van de taak nu ligt op de kar (naar voren, links, hoogte van zijn midden, draaiing),
   * vol = ligt er al iets op de bak, rust = de plek waar hij rust als hij klaar is, op = hoort hij opzij voor het kippen
   */
  tik(dt, { baal, vol, rust, opzij }) {
    const { s, taak } = this,
      top = this.vloer + (vol ? 2 * this.straal : 0.38) + RUIM;
    if (this.fase === 'erheen' || this.fase === 'zak') {
      const [f, l, z, kop] = baal,
        p = this.pool(f, l),
        grijp = z + this.hang;
      if (!this.kan(f, l)) return this.stop();
      if (this.fase === 'erheen') {
        const { ver } = this.beweeg(dt, { ...p, z: grijp + 0.6, kop, bek: 1 }, Math.max(top + 0.8, grijp + 0.6));
        if (ver < 0.12 && s.z < grijp + 1.1 && Math.abs(s.kop - kop) < 0.12) this.fase = 'zak';
      } else {
        const { dz } = this.beweeg(dt, { ...p, z: grijp, kop, bek: dichtbij(s.z - grijp) }, grijp);
        if (dz < 0.03 && s.bek < 0.03) {
          this.fase = 'breng';
          this.opPak?.(taak.b);
        }
      }
    } else if (this.fase === 'breng') {
      const [f, l] = taak.plek,
        { ver, dz } = this.beweeg(
          dt,
          { ...this.pool(f, l), z: this.vloer + this.straal + this.hang, kop: 0, bek: 0 },
          top + this.hang + this.straal,
        );
      if (ver < 0.03 && dz < 0.02) {
        this.fase = 'los';
        this.opLeg?.(taak.b, taak.plek);
        this.taak = null;
      }
    } else if (this.fase === 'los') {
      // eerst een klein beetje open, want er liggen balen naast; pas boven de baal helemaal
      const boven = this.vloer + 2 * this.straal + 0.35;
      this.naar('bek', s.z < boven + 0.3 ? 0.18 : 0.5, dt);
      if (s.bek > 0.14) this.naar('z', boven + 0.5, dt);
      if (s.z > boven + 0.35) this.fase = 'terug';
    } else {
      const doel = opzij
          ? { w: 1.95, r: 2.7, z: 3, kop: 0, bek: 0.1 }
          : {
              ...this.pool(...rust.plek),
              z: this.vloer + (rust.vol ? this.straal + this.hang : TAND + 0.03),
              kop: 0,
              bek: 0,
            },
        { ver, dz } = this.beweeg(dt, doel, top + TAND);
      this.fase = ver < 0.08 && dz < 0.08 ? (opzij ? 'opzij' : 'rust') : 'terug';
    }
  }
  /** hoeken van giek (vanaf plat) en stok (vanaf in het verlengde van de giek) */
  get hoeken() {
    const { r, z } = this.s,
      { giek: a, stok: b } = this,
      h = z - this.top,
      d = Math.min(Math.hypot(r, h), a + b - 0.002),
      hoek = (p, q, o) => Math.acos(klem((p * p + q * q - o * o) / (2 * p * q), -1, 1));
    return [Math.atan2(h, r) + hoek(a, d, b), hoek(a, b, d) - Math.PI];
  }
}
/** open tot vlak boven de baal, daarna dicht */
const dichtbij = (h) => (h > 0.04 ? 1 : 0);
