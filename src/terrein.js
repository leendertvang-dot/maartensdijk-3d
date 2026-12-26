// Terreinvragen zonder beeld, browser of geluid. Kaarten komen van de lader; extra land en hoogtes via bronnen.
export class Terrein {
  constructor(I, bronnen = {}) {
    this.I = I;
    this.bronnen = bronnen;
    this.KW = Math.round((I.rand[2] - I.rand[0]) * 2);
    this.KH = Math.round((I.rand[3] - I.rand[1]) * 2);
  }
  // Het land en het rijdek kunnen na de start binnenkomen. Vraag daarom steeds de huidige bron.
  get buiten() {
    return this.bronnen.buiten?.();
  }
  get dek() {
    return this.bronnen.dek?.();
  }
  naam(x, z) {
    if (this.buitenRand(x, z)) return this.bronnen.naam?.(x, z) || '';
    const [x0, y0, x1, y1] = this.I.rand,
      w = Math.floor((x1 - x0) / 4),
      h = Math.floor((y1 - y0) / 4),
      i = Math.floor((x - x0) / 4),
      j = Math.floor((-z - y0) / 4);
    if (i < 0 || j < 0 || i >= w || j >= h) return '';
    const n = this.straat[j * w + i];
    return n ? this.I.namen[n - 1] : '';
  }
  /** ligt deze plek buiten het dorp, of minder dan ruim meter van de grens */
  buitenRand(x, z, ruim = 0) {
    const [x0, y0, x1, y1] = this.I.rand;
    return !(x >= x0 + ruim && x < x1 - ruim && -z >= y0 + ruim && -z < y1 - ruim);
  }
  /** het vierkant om alles waar je kunt komen: west, zuid, oost, noord; in de hoeken is niet altijd land, zie opLand */
  get land() {
    const L = this.buiten?.vlakten.map((v) => v.rand);
    if (!L) return this.I.rand;
    return [0, 1, 2, 3].map((i) => Math[i < 2 ? 'min' : 'max'](...L.map((r) => r[i])));
  }
  /** kun je hier lopen, rijden en landen, met zoveel meter ruimte tot de rand */
  opLand(x, z, ruim = 0) {
    return this.buiten ? this.buiten.heeft(x, z, ruim) : !this.buitenRand(x, z, ruim);
  }
  /** de dichtstbijzijnde plek op het land, ruim binnen de rand */
  naarLand(x, z, ruim) {
    if (this.buiten) return this.buiten.klem(x, z, ruim);
    const [x0, y0, x1, y1] = this.I.rand;
    return [Math.max(x0 + ruim, Math.min(x1 - ruim, x)), Math.max(ruim - y1, Math.min(-ruim - y0, z))];
  }
  /** hoogste muur, dak of heg op een plek (dak.webp, per vierkante meter) */
  dakhoogte(x, z) {
    const d = this.dak;
    if (!d) return 0;
    if (this.buitenRand(x, z)) return Math.max(this.buiten?.hoogte(x, z) || 0, this.dek?.dijk(x, z) || 0);
    const i = Math.floor(x - this.I.rand[0]),
      j = Math.floor(this.I.rand[3] + z);
    return i < 0 || j < 0 || i >= d.b || j >= d.h ? 0 : d.d[j * d.b + i] * 0.25;
  }
  /** staat er iets vast op deze plek: muur, stam, auto, water (bots.bin, per kwart meter) */
  vast(x, z, hoog = 0) {
    const dek = this.dek?.vast(x, z, hoog);
    if (dek !== undefined) return dek;
    const [x0, y0, w, h, r] = this.I.h,
      i = Math.floor((x - x0) / r),
      j = Math.floor((-z - y0) / r),
      buiten = this.buitenRand(x, z);
    if (buiten && (!this.buiten || this.buiten.vast(x, z))) return true;
    if (this.bronnen.muurBij?.(x, z, hoog)) return true; // een gebouw dat er later bij is gezet
    if (i < 0 || j < 0 || i >= w || j >= h) return !buiten;
    return !!((this.bots[j * Math.ceil(w / 8) + (i >> 3)] >> (i & 7)) & 1);
  }
  /** hoeveel de grond hier onder de straat ligt: het verdiepte schoolplein, langs de rand loopt het af */
  diepte(x, z) {
    const { rand, diep, trap } = this.I.kuil,
      y = -z;
    this.kuilDoos ||= [0, 1].flatMap((i) => [Math.min(...rand.map((p) => p[i])), Math.max(...rand.map((p) => p[i]))]);
    const [x0, x1, y0, y1] = this.kuilDoos;
    if (x < x0 || x > x1 || y < y0 || y > y1) return 0;
    let binnen = false,
      d = 1e9;
    for (let i = 0, j = rand.length - 1; i < rand.length; j = i++) {
      const [ax, ay] = rand[i],
        [bx, by] = rand[j],
        ux = bx - ax,
        uy = by - ay,
        t = Math.max(0, Math.min(1, ((x - ax) * ux + (y - ay) * uy) / (ux * ux + uy * uy)));
      if (ay > y !== by > y && x < ax + (ux * (y - ay)) / uy) binnen = !binnen;
      d = Math.min(d, Math.hypot(x - ax - ux * t, y - ay - uy * t));
    }
    return binnen ? -diep * Math.min(1, (d + 0.1) / trap) : 0;
  }
  /** hoogte van de grond waar je op loopt of rijdt, voor wie nu op hoogte h is; de overweg in trein.js doet daar iets bij */
  ophoging(x, z, h) {
    return this.dek?.hoogte(x, z, h) ?? this.diepte(x, z);
  }
  /** daken, boomkronen en masten samen */
  hoogte(x, z) {
    return Math.max(this.dakhoogte(x, z), this.bronnen.kroonhoogte?.(x, z) || 0, this.bronnen.bakenhoogte?.(x, z) || 0);
  }
  /** wat er op de grond ligt, zie grond.bin: 1 straat, 2 berm, 4 weiland, 9 water, 0 onbekend */
  bodem(x, z, h) {
    if (this.dek?.op(x, z, h)) return 1;
    if (this.buitenRand(x, z)) {
      return this.bronnen.bodemBuiten?.(x, z) ?? 0;
    }
    const [x0, y0] = this.I.rand,
      i = Math.floor((x - x0) * 2),
      j = Math.floor((-z - y0) * 2);
    return i < 0 || j < 0 || i >= this.KW || j >= this.KH ? 0 : this.grond[j * this.KW + i];
  }
  /** voor gras en struiken: buiten de kaart eerst de rand gebruiken, net als de shader */
  soortGrond(x, z) {
    if (this.buiten && this.buitenRand(x, z)) return this.bodem(x, z);
    const [x0, y0] = this.I.rand,
      i = Math.max(0, Math.min(this.KW - 1, Math.floor((x - x0) * 2))),
      j = Math.max(0, Math.min(this.KH - 1, Math.floor((-z - y0) * 2)));
    return this.grond[j * this.KW + i];
  }
}
