// Het land van de boerderij: een weiland dat per halve meter onthoudt hoe hoog het gras staat en hoeveel gemaaid gras er ligt.
// Alleen rekenen: maaien, op rijen harken, oprapen en teruggroeien. Het beeld staat in landbeeld.js.

/** het weiland ten noorden van de Dorpsweg, [x, noord] van het midden, richting van de sloten in graden, en meters */
export const WEILAND = { x: 1, noord: 263.7, graden: 17, breed: 50, lang: 150 };
export const CEL = 0.5, // meter
  HOOG = 255, // zoveel gras staat er als het klaar is om te maaien
  STOPPEL = 34, // en zoveel blijft er na het maaien staan
  RIJ = 70, // ligt er meer dan dit, dan is het een rij; losgemaaid gras blijft eronder
  DROOG = 0.2; // zoveel van het gemaaide gras blijft als hooi over

export class Land {
  constructor({ x, noord, graden, breed, lang } = WEILAND) {
    const h = (graden * Math.PI) / 180;
    Object.assign(this, { x, z: -noord, breed, lang });
    // langs = de richting van de sloten, dwars = rechts daarvan
    this.langs = [Math.sin(h), -Math.cos(h)];
    this.dwars = [Math.cos(h), Math.sin(h)];
    this.n = Math.round(breed / CEL);
    this.m = Math.round(lang / CEL);
    /** per vak twee getallen: gras dat staat, en gras dat ligt */
    this.vak = new Uint8Array(this.n * this.m * 2);
    this.opWerk = null; // seintje als er iemand gewerkt heeft, voor samen spelen
    this.gast = false; // in de kamer van een ander groeit het gras alleen bij hem
    this.hulp = false; // hielp er iemand mee met maaien?
    this.rust = 0; // wat er bij het groeien nog niet in hele stapjes past
    this.nieuw();
  }
  /** overal hoog gras */
  nieuw() {
    for (let i = 0; i < this.vak.length; i += 2) {
      this.vak[i] = HOOG;
      this.vak[i + 1] = 0;
    }
    this.vuil = [0, 0, this.n - 1, this.m - 1];
  }
  /** wat er veranderd is sinds de vorige keer, [i0, j0, i1, j1], of niets */
  haalVuil() {
    const v = this.vuil;
    this.vuil = null;
    return v;
  }
  raakAan(i, j) {
    const v = (this.vuil ||= [i, j, i, j]);
    if (i < v[0]) v[0] = i;
    if (j < v[1]) v[1] = j;
    if (i > v[2]) v[2] = i;
    if (j > v[3]) v[3] = j;
  }
  /** plek in de wereld naar meters vanaf de hoek van het land: [dwars, langs] */
  naar(x, z) {
    const a = x - this.x,
      b = z - this.z;
    return [
      a * this.dwars[0] + b * this.dwars[1] + this.breed / 2,
      a * this.langs[0] + b * this.langs[1] + this.lang / 2,
    ];
  }
  /** en terug */
  uit(p, q) {
    p -= this.breed / 2;
    q -= this.lang / 2;
    return [this.x + p * this.dwars[0] + q * this.langs[0], this.z + p * this.dwars[1] + q * this.langs[1]];
  }
  /** wat er op een plek staat en ligt, of niets buiten het land */
  bij(x, z) {
    const [p, q] = this.naar(x, z),
      i = Math.floor(p / CEL),
      j = Math.floor(q / CEL);
    if (i < 0 || j < 0 || i >= this.n || j >= this.m) return null;
    const k = (j * this.n + i) * 2;
    return { gras: this.vak[k], hooi: this.vak[k + 1] };
  }
  /**
   * Alle vakken onder een werktuig dat van de ene stand naar de volgende schoof. Een stand is [[x, z], [x, z]]: het linker en
   * het rechter eind. doe(plaats in vak, i, j) voor elk vak waarvan het midden eronder door ging.
   */
  onder([a, b], [d, c], doe) {
    const V = [a, b, c, d].map(([x, z]) => this.naar(x, z)),
      P = V.map((v) => v[0]),
      Q = V.map((v) => v[1]),
      i0 = Math.max(0, Math.floor(Math.min(...P) / CEL)),
      i1 = Math.min(this.n - 1, Math.floor(Math.max(...P) / CEL)),
      j0 = Math.max(0, Math.floor(Math.min(...Q) / CEL)),
      j1 = Math.min(this.m - 1, Math.floor(Math.max(...Q) / CEL));
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const p = (i + 0.5) * CEL,
          q = (j + 0.5) * CEL;
        let plus = false,
          min = false;
        for (let k = 0; k < 4; k++) {
          const l = (k + 1) % 4,
            s = (P[l] - P[k]) * (q - Q[k]) - (Q[l] - Q[k]) * (p - P[k]);
          if (s > 1e-9) plus = true;
          else if (s < -1e-9) min = true;
        }
        if (!(plus && min)) doe((j * this.n + i) * 2, i, j);
      }
  }
  /** maaien; geeft hoeveel vierkante meter er gemaaid is */
  maai(van, naar) {
    let n = 0;
    this.onder(van, naar, (k, i, j) => {
      const g = this.vak[k];
      if (g <= STOPPEL) return;
      this.vak[k] = STOPPEL;
      this.vak[k + 1] = Math.min(255, this.vak[k + 1] + Math.round((g - STOPPEL) * DROOG));
      this.raakAan(i, j);
      n++;
    });
    return n * CEL * CEL;
  }
  /** al het losse gras onder het werktuig oprapen; geeft hoeveel dat was */
  raap(van, naar) {
    let som = 0;
    this.onder(van, naar, (k, i, j) => {
      if (!this.vak[k + 1]) return;
      som += this.vak[k + 1];
      this.vak[k + 1] = 0;
      this.raakAan(i, j);
    });
    return som;
  }
  /** harken: alles onder het werktuig gaat op een rij bij (x, z). Er raakt niets kwijt; wat niet past, komt terug. */
  hark(van, naar, [x, z]) {
    return this.leg(this.raap(van, naar), x, z);
  }
  /**
   * Vegen met de hark, van de ene stand naar de volgende: alles op een rij, zoveel werkbreedtes achter de rotors. In stukjes van
   * een kwart meter, anders komen er bij trage beelden gaten in de rij. over = wat er de vorige keer niet meer bij kon.
   */
  veeg(was, nu, achter, over = 0) {
    const mix = ([a, b], [c, d], t) => [a + (c - a) * t, b + (d - b) * t],
      lijn = (t) => [mix(was[0], nu[0], t), mix(was[1], nu[1], t)],
      n = Math.ceil(Math.max(...[0, 1].map((k) => Math.hypot(nu[k][0] - was[k][0], nu[k][1] - was[k][1]))) / (CEL / 2));
    let som = 0;
    for (let i = 0; i < n; i++) {
      const tot = lijn((i + 1) / n),
        [[ax, az], [bx, bz]] = tot,
        op = this.raap(lijn(i / n), tot);
      som += op;
      if (op || over)
        over = this.leg(op + over, (ax + bx) / 2 - (bz - az) * achter, (az + bz) / 2 + (bx - ax) * achter);
    }
    return { som, over };
  }
  /** zoveel gras neerleggen op een rij van een meter breed; geeft wat er niet meer bij kon */
  leg(som, x, z) {
    const [p, q] = this.naar(x, z),
      i = Math.round(p / CEL) - 1,
      j = Math.floor(q / CEL);
    // eerst de twee vakken van de rij, dan wat ernaast ligt
    for (const [a, b] of [
      [0, 1],
      [-1, 2],
    ])
      for (let ronde = 0; ronde < 2; ronde++)
        for (const [u, deel] of [
          [a, ronde ? 1 : 0.5],
          [b, 1],
        ]) {
          const c = i + u;
          if (som <= 0 || c < 0 || j < 0 || c >= this.n || j >= this.m) continue;
          const k = (j * this.n + c) * 2 + 1,
            er = Math.min(255 - this.vak[k], Math.ceil(som * deel));
          if (!er) continue;
          this.vak[k] += er;
          som -= er;
          this.raakAan(c, j);
        }
    return som;
  }
  /** het gras groeit terug; dagen mag ook een klein stukje zijn. Tien dagen is van stoppel naar hoog. */
  groei(dagen) {
    this.rust += (dagen * (HOOG - STOPPEL)) / 10;
    const stap = Math.floor(this.rust);
    if (stap < 1) return;
    this.rust -= stap;
    this.groeiStap(stap);
    this.opWerk?.('groei', stap);
  }
  /** overal zoveel stapjes hoger */
  groeiStap(stap) {
    for (let k = 0; k < this.vak.length; k += 2)
      if (this.vak[k] < HOOG) {
        this.vak[k] = Math.min(HOOG, this.vak[k] + stap);
        this.raakAan((k / 2) % this.n, Math.floor(k / 2 / this.n));
      }
  }
  /** alles bij elkaar: vierkante meters hoog, gemaaid en op een rij, en al het losse gras */
  tel() {
    const t = { hoog: 0, gemaaid: 0, rij: 0, hooi: 0 },
      m2 = CEL * CEL;
    for (let k = 0; k < this.vak.length; k += 2) {
      t.hooi += this.vak[k + 1];
      if (this.vak[k + 1] > RIJ) t.rij += m2;
      else if (this.vak[k] > (HOOG + STOPPEL) / 2) t.hoog += m2;
      else t.gemaaid += m2;
    }
    return t;
  }
  /** een dwarse lijn over het land, van p0 tot p1, op q meter langs de sloot */
  lijn(p0, p1, q) {
    return [this.uit(p0, q), this.uit(p1, q)];
  }
  /** zo ligt het erbij als je komt kijken: de boer is halverwege. Een deel op rijen, een deel gemaaid, de rest staat nog. */
  halverwege() {
    this.nieuw();
    const { lang } = this,
      werk = 5; // meter per baan
    for (let p = 0; p < 35; p += werk) this.maai(this.lijn(p, p + werk, 0), this.lijn(p, p + werk, lang));
    for (let p = 0; p < 15; p += werk)
      for (let j = 0; j < this.m; j++) {
        const q = j * CEL;
        this.hark(this.lijn(p, p + werk, q), this.lijn(p, p + werk, q + CEL), this.uit(p + werk / 2, q + CEL / 2));
      }
  }
}
