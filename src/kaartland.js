// Het land rond het dorp op de grote kaart: het plaatje achter de dorpskaart en de straatnamen erop.
import { WEST, NOORD, MAAT } from './buiten.js';
import { NOORD as BOVEN } from './omgeving.js';

const LETTER = 6.6, // zo breed is een letter ongeveer, in beeldpunten
  HOOG = 20,
  RUIM = 34; // zoveel ruimte is er om een naam heen, zodat hij niet tegen een andere aan staat

export class KaartLand {
  /** blad = het element waar de kaart in ligt; daarin is een beeldpunt een meter en ligt 0,0 in de hoek van het dorp */
  constructor(blad, M) {
    this.M = M;
    this.blad = blad;
    this.plaat('buiten_kaart.webp', WEST, NOORD);
    this.vak = document.createElement('div');
    this.vak.id = 'kaartnamen';
    this.vak.setAttribute('aria-hidden', 'true');
    this.namen = [];
    blad.querySelector('#spelden').before(this.vak);
  }
  /** een plaatje van MAAT meter breed met zijn hoek op west, noord */
  plaat(bestand, west, noord) {
    const [x, , , y] = this.M.I.rand,
      b = new Image();
    b.className = 'kaartland';
    b.alt = '';
    b.draggable = false;
    Object.assign(b.style, { left: west - x + 'px', top: y - noord + 'px', width: MAAT + 'px' });
    b.onerror = () => b.remove(); // zonder plaatje blijft het daar effen groen
    b.src = this.M.L.url(bestand);
    this.blad.prepend(b);
    return b;
  }
  /** de straatnamen erbij, zodra het wegennet er is, en opnieuw als er land bij komt */
  zetNamen() {
    const n = this.M.wegennet?.wegen.length || 0;
    if (this.M.noord?.klaar) this.boven ||= this.plaat('noord_kaart.webp', BOVEN[0], BOVEN[1]);
    if (this.aantal === n) return;
    this.aantal = n;
    this.vak.replaceChildren();
    const [west, , , noord] = this.M.I.rand;
    this.namen = this.straten().map((q) => {
      const el = document.createElement('span');
      el.textContent = q.naam;
      el.style.left = q.x - west + 'px';
      el.style.top = noord + q.z + 'px';
      this.vak.append(el);
      return { ...q, el };
    });
    this.s = 0;
  }
  /** elke straat buiten het dorp een keer, bij het midden van zijn langste stuk; de langste straat eerst */
  straten() {
    const N = this.M.wegennet,
      per = new Map();
    for (const w of N?.wegen || []) {
      const naam = N.namen[w.naam - 1],
        i = w.L.findIndex((l) => l >= w.lang / 2),
        t = (w.lang / 2 - w.L[i - 1]) / (w.L[i] - w.L[i - 1]),
        [x, z] = [0, 1].map((k) => w.P[i - 1][k] + (w.P[i][k] - w.P[i - 1][k]) * t);
      if (!naam) continue;
      const q = per.get(naam) || per.set(naam, { naam, lang: 0, stuk: 0 }).get(naam);
      q.lang += w.lang;
      if (w.lang > q.stuk && this.M.buitenRand(x, z)) Object.assign(q, { stuk: w.lang, x, z });
    }
    return [...per.values()].filter((q) => q.stuk).sort((a, b) => b.lang - a.lang);
  }
  /** s = beeldpunten per meter: hoe verder je inzoomt, hoe meer namen er passen */
  schaal(s) {
    if (s === this.s) return;
    this.s = s;
    const staan = [];
    for (const q of this.namen) {
      const b = (q.naam.length * LETTER + RUIM) / 2,
        past =
          q.lang * s > b &&
          !staan.some((p) => Math.abs(p.x - q.x) * s < p.b + b && Math.abs(p.z - q.z) * s < HOOG + RUIM / 2);
      q.el.hidden = !past;
      if (past) staan.push({ x: q.x, z: q.z, b });
    }
  }
}
