// Het ringenspel met de F-35: tien routes van ringen boven het dorp, de punten en de tijd. Tekenen doet ringbeeld.js.
const graad = Math.PI / 180,
  AFTEL = 3, // seconden vliegen voordat de tijd gaat lopen
  AANLOOP = 700, // zoveel meter voor de eerste ring begin je
  VAART = 110, // m/s bij het begin
  NAAST = 15, // meters tussen twee spelers bij de start
  LANGS = 200, // zo dicht langs de ring telt als gemist, van verder weg mag je terugkomen
  VRIJ = 7, // meters tussen de onderkant van een ring en wat eronder staat
  GENOEG = 0.6; // dit deel van de ringen opent het volgende level

const keer = (n, ...stap) => Array.from({ length: n }, () => stap);
/**
 * Per level: waar de eerste ring hangt (x oost, noord, hoogte), welke kant je op vliegt, hoe groot de ringen zijn en hoe
 * hard je gemiddeld moet vliegen. Een stap is: meters verder, graden naar rechts, meters omhoog.
 */
export const LEVELS = [
  { naam: 'Boven de Dorpsweg', van: [120, 0, 85], kijk: 268, r: 24, vaart: 75, stappen: keer(5, 260, 0, 0) },
  {
    naam: 'Flauwe bochten',
    van: [640, -520, 90],
    kijk: 290,
    r: 22,
    vaart: 80,
    stappen: [...keer(3, 280, -16, 0), ...keer(4, 280, 16, 0)],
  },
  {
    naam: 'Op en neer',
    van: [-1150, -250, 70],
    kijk: 85,
    r: 22,
    vaart: 85,
    stappen: [25, 25, -22, -22, 28, 28, -30].map((h, i) => [290, i % 2 ? 5 : -5, h]),
  },
  { naam: 'Rondje dorp', van: [-300, 260, 95], kijk: 270, r: 20, vaart: 85, stappen: keer(9, 330, -36, 0) },
  {
    naam: 'Slalom',
    van: [700, -330, 75],
    kijk: 275,
    r: 19,
    vaart: 84,
    stappen: [36, -36, -36, 36, 36, -36, -36, 36, 36].map((d) => [225, d, 0]),
  },
  {
    naam: 'Laag over de weilanden',
    van: [-1150, 180, 30],
    kijk: 60,
    r: 17,
    vaart: 92,
    stappen: [30, 0, -25, 25, 30, 35, 40, 40, 20, -20, -20].map((d, i) => [250, d, i % 3 === 1 ? 14 : i % 3 ? -7 : 0]),
  },
  { naam: 'Kurkentrekker', van: [-200, -250, 60], kijk: 0, r: 17, vaart: 84, stappen: keer(12, 250, -40, 26) },
  {
    naam: 'De acht',
    van: [-420, -250, 95],
    kijk: 20,
    r: 15,
    vaart: 86,
    stappen: [...keer(7, 255, 45, 0), [255, 25, 14], ...keer(7, 255, -45, 0)],
  },
  {
    naam: 'Smalle poorten',
    van: [450, -300, 80],
    kijk: 275,
    r: 11,
    vaart: 84,
    stappen: [25, -25, -30, 30, 40, 45, 45, 40, -30, -30, 30, 30, 0].map((d, i) => [235, d, i % 2 ? 18 : -14]),
  },
  {
    naam: 'Meesterproef',
    van: [-1150, 0, 60],
    kijk: 88,
    r: 10,
    vaart: 84,
    stappen: [
      ...[32, -32, -32, 32].map((d, i) => [235, d, i % 2 ? 25 : -15]),
      ...keer(5, 235, 42, 16),
      ...[-30, 30, 30].map((d) => [240, d, -28]),
      ...keer(5, 235, -44, 12),
    ],
  },
];

/** de ringen van een level: midden, straal en de richting waarin je erdoor vliegt; hoogte(x, z) zegt wat er staat */
export function route(level, hoogte = () => 0) {
  const { van, kijk, r, stappen } = level;
  let [x, n, y] = van,
    k = kijk;
  const ringen = [[x, y, -n, k]];
  for (const [d, draai, op] of stappen) {
    // halverwege de bocht kijk je recht naar de volgende ring
    const h = (k + draai / 2) * graad;
    x += Math.sin(h) * d;
    n += Math.cos(h) * d;
    y += op;
    k += draai;
    ringen.push([x, y, -n, k]);
  }
  return ringen.map(([x, y, z, k]) => {
    const nx = Math.sin(k * graad),
      nz = -Math.cos(k * graad);
    // nergens tegenaan: niet waar hij hangt, en ook niet vlak ervoor en erachter
    let vloer = 0;
    for (let a = -60; a <= 60; a += 6)
      for (let b = -r; b <= r; b += r / 4) vloer = Math.max(vloer, hoogte(x + nx * a - nz * b, z + nz * a + nx * b));
    return { x, y: Math.max(y, vloer + r + VRIJ), z, r, nx, nz, af: '' };
  });
}
export const sterren = (goed, aantal) => {
  const deel = goed / aantal;
  return deel >= 1 ? 3 : deel >= 0.8 ? 2 : deel >= GENOEG ? 1 : 0;
};

export class Ringen {
  /** op = seintjes: tel(n), raak(punten, reeks), mis(), klaar(uitslag). beeld = ringbeeld.js, mag ontbreken */
  constructor(op = {}, beeld = null) {
    this.op = op;
    this.beeld = beeld;
    this.fase = 'uit'; // uit, aftellen, spel
    this.ringen = [];
  }
  get aan() {
    return this.fase !== 'uit';
  }
  /** de ring waar je nu heen moet */
  get doel() {
    return this.aan ? this.ringen[this.i] : null;
  }
  /** begint level n; geeft waar het toestel moet beginnen. samen = via internet: { plek, tel() }, zie race.js */
  begin(n, hoogte, samen = null) {
    const l = LEVELS[n],
      R = (this.ringen = route(l, hoogte)),
      [a] = R;
    let lang = AANLOOP;
    for (let i = 1; i < R.length; i++)
      lang += Math.hypot(R[i].x - R[i - 1].x, R[i].y - R[i - 1].y, R[i].z - R[i - 1].z);
    this.n = n;
    this.samen = samen;
    this.i = 0;
    this.punten = this.goed = this.reeks = 0;
    this.duur = this.tijd = Math.round(lang / l.vaart);
    this.tel = samen ? null : AFTEL;
    this.geteld = 0;
    this.vorig = null;
    this.fase = 'aftellen';
    this.beeld?.begin(R);
    const terug = AANLOOP + VAART * AFTEL,
      // samen begin je naast elkaar
      opzij = samen ? (samen.plek - 2.5) * NAAST : 0,
      x = a.x - a.nx * terug - a.nz * opzij,
      z = a.z - a.nz * terug + a.nx * opzij;
    // onderweg naar de eerste ring staat er ook niets in de weg
    let y = a.y;
    for (let d = 0; hoogte && d < terug; d += 10) y = Math.max(y, hoogte(x + a.nx * d, z + a.nz * d) + 15);
    this.start = { x, y, z, kijk: Math.atan2(-a.nx, -a.nz), vaart: VAART };
    return this.start;
  }
  /** waar je toestel hoort te zijn zolang het aftellen bezig is, voor samen spelen */
  get startplek() {
    const { start: s, tel } = this,
      ver = VAART * (AFTEL - Math.min(AFTEL, tel ?? AFTEL));
    return { ...s, x: s.x - Math.sin(s.kijk) * ver, z: s.z - Math.cos(s.kijk) * ver };
  }
  /** alleen ringen om doorheen te vliegen, zonder punten en tijd: voor luchtrace.js */
  zet(ringen) {
    Object.assign(this, { ringen, i: 0, punten: 0, goed: 0, reeks: 0, vorig: null, samen: null, fase: 'spel' });
    this.beeld?.begin(ringen);
  }
  stop() {
    this.fase = 'uit';
    this.ringen = [];
    this.beeld?.stop();
  }
  /** een beeld verder; p = het midden van het toestel */
  tik(dt, p) {
    if (!this.aan) return;
    const was = this.vorig || { x: p.x, y: p.y, z: p.z };
    this.vorig = { x: p.x, y: p.y, z: p.z };
    if (this.fase === 'aftellen') {
      if (this.samen) {
        this.tel = this.samen.tel();
        // nog aan het wachten, of het duurt nog even
        if (this.tel === null || this.tel > AFTEL) return this.beeld?.tik(dt, this.i);
      } else this.tel -= dt;
      const n = Math.ceil(this.tel);
      if (n !== this.geteld) this.op.tel?.((this.geteld = Math.max(0, n)));
      if (this.tel <= 0) this.fase = 'spel';
    } else {
      // samen loopt de tijd op de klok, ook als het beeld even stilstaat
      this.tijd = Math.max(0, this.samen ? Math.min(this.duur, this.duur + this.samen.tel()) : this.tijd - dt);
      this.kijkNa(was, p);
      if (this.i >= this.ringen.length || !this.tijd) return this.klaar();
    }
    this.beeld?.tik(dt, this.i);
  }
  /** ging de lijn van a naar b door een ring? Zo telt het ook op een traag apparaat, met tientallen meters per beeld */
  kijkNa(a, b) {
    const R = this.ringen;
    // wie een ring overslaat en door de volgende vliegt, gaat daar gewoon verder
    for (let j = this.i; j < Math.min(R.length, this.i + 3); j++) {
      const q = R[j],
        da = (a.x - q.x) * q.nx + (a.z - q.z) * q.nz,
        db = (b.x - q.x) * q.nx + (b.z - q.z) * q.nz;
      if (da === db || da > 0 === db > 0) continue;
      const f = da / (da - db),
        af = Math.hypot(a.x + (b.x - a.x) * f - q.x, a.y + (b.y - a.y) * f - q.y, a.z + (b.z - a.z) * f - q.z);
      if (af <= q.r) {
        for (; this.i < j; this.i++) this.mis();
        this.raak(q, af);
        this.i++;
        j = this.i - 1;
      } else if (j === this.i && da <= 0 && af < LANGS) {
        this.mis();
        this.i++;
        j = this.i - 1;
      }
    }
  }
  raak(q, af) {
    this.goed++;
    this.reeks++;
    // recht door het midden is 50 extra, en elke ring op rij telt een tiende zwaarder, tot het dubbele
    const punten = Math.round((100 + 50 * (1 - af / q.r)) * Math.min(2, 1 + (this.reeks - 1) / 10));
    this.punten += punten;
    q.af = 'raak';
    this.op.raak?.(punten, this.reeks);
  }
  mis() {
    this.reeks = 0;
    this.ringen[this.i].af = 'mis';
    this.op.mis?.();
  }
  klaar() {
    const aantal = this.ringen.length,
      s = sterren(this.goed, aantal),
      over = Math.floor(this.tijd),
      bonus = s ? over * 10 : 0,
      uitslag = {
        n: this.n,
        goed: this.goed,
        aantal,
        sterren: s,
        over,
        bonus,
        punten: this.punten + bonus,
        duur: this.duur - this.tijd,
        samen: !!this.samen,
      };
    this.stop();
    this.op.klaar?.(uitslag);
  }
}
