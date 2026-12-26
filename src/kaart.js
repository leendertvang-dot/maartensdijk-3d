// De grote kaart: schuiven, zoomen, een plek kiezen en erheen gaan.
// Een beeldpunt van de kaart is een meter; 0,0 is de linkerbovenhoek van het dorp.
import { KaartLand } from './kaartland.js';
import { getal, t } from './taal.js';

const $ = (s) => document.querySelector(s),
  graad = Math.PI / 180;

export class GroteKaart {
  /**
   * wereld, speler, plekken en stippen zijn functies, want die zijn er pas na het laden.
   * begonnen() = of je al rondloopt
   * open(venster) toont het venster, zacht(aan) dempt het geluid
   * ga(plek, metMuis) brengt je ergens heen
   */
  constructor({ wereld, plekken, stippen, speler, begonnen, open, zacht, ga }) {
    Object.assign(this, { wereld, plekken, stippen, speler, begonnen, toonVenster: open, zacht, ga });
    this.s = 1;
    this.x = this.y = 0;
    this.min = 0.2;
    this.venster = $('#kaart');
    this.vlak = $('.kaartvlak');
    this.stip = $('#kies');
    this.toetsen();
    this.vingers();
  }
  get isOpen() {
    return this.venster.open;
  }
  /** breedte en hoogte van het dorp in meters */
  get maat() {
    const [west, zuid, oost, noord] = this.wereld().I.rand;
    return [oost - west, noord - zuid];
  }
  /** waar je heen kunt: links, boven, rechts en onder op de kaart */
  get grens() {
    const [west, zuid, oost, noord] = this.wereld().land;
    return [...this.punt(west, noord), ...this.punt(oost, zuid)];
  }
  /** van de wereld (x oost, y noord) naar de kaart */
  punt(x, y) {
    const r = this.wereld().I.rand;
    return [x - r[0], r[3] - y];
  }
  /** waar de speler staat op de kaart */
  get hier() {
    return this.punt(this.speler().x, -this.speler().z);
  }
  zet() {
    const v = this.vlak.getBoundingClientRect(),
      [x0, y0, x1, y1] = this.grens.map((q) => q * this.s),
      binnen = (p, a, b, maat) => (b - a < maat ? (maat - a - b) / 2 : Math.min(-a, Math.max(maat - b, p)));
    this.x = binnen(this.x, x0, x1, v.width);
    this.y = binnen(this.y, y0, y1, v.height);
    const b = $('#blad');
    b.style.transform = `translate(${this.x}px,${this.y}px) scale(${this.s})`;
    b.style.setProperty('--p', 1 / this.s);
    this.land?.schaal(this.s);
  }
  /** zover kun je uitzoomen: het land vult altijd het hele vak */
  ruimte() {
    const v = this.vlak.getBoundingClientRect(),
      [x0, y0, x1, y1] = this.grens;
    this.min = Math.max(v.width / (x1 - x0), v.height / (y1 - y0));
  }
  pas() {
    const v = this.vlak.getBoundingClientRect(),
      [b, h] = this.maat;
    this.ruimte();
    this.s = Math.max(v.width / b, v.height / h);
    this.x = v.width / 2 - this.kx * this.s;
    this.y = v.height / 2 - this.ky * this.s;
    this.zet();
  }
  toon(x, y) {
    // Schuif de kaart pas mee als de stip of speld de rand bereikt.
    const v = this.vlak.getBoundingClientRect(),
      verschuiving = (p, min, max) => Math.max(min, Math.min(max, p)) - p;
    this.x += verschuiving(this.x + x * this.s, 32, v.width - 32);
    this.y += verschuiving(this.y + y * this.s, 40, v.height - 32);
    this.zet();
  }
  wijs(x, y) {
    const M = this.wereld(),
      { x: hierX, z: hierZ } = this.speler(),
      [west, , , noord] = M.I.rand,
      [x0, y0, x1, y1] = this.grens;
    this.kx = Math.max(x0 + 15, Math.min(x1 - 15, x));
    this.ky = Math.max(y0 + 15, Math.min(y1 - 15, y));
    this.stip.style.left = this.kx + 'px';
    this.stip.style.top = this.ky + 'px';
    const naam = M.naam(west + this.kx, this.ky - noord),
      dx = Math.round(west + this.kx - hierX),
      dy = Math.round(noord - this.ky + hierZ);
    $('#kaartplek').textContent = [
      naam || t('Geen straatnaam'),
      dx && Math.abs(dx) + ' m ' + t(dx > 0 ? 'oost' : 'west'),
      dy && Math.abs(dy) + ' m ' + t(dy > 0 ? 'noord' : 'zuid'),
    ]
      .filter(Boolean)
      .join(' · ');
  }
  zoom(f, cx, cy) {
    const o = this.s;
    this.s = Math.max(this.min, Math.min(4, this.s * f));
    const k = this.s / o;
    this.x = cx - (cx - this.x) * k;
    this.y = cy - (cy - this.y) * k;
    this.zet();
  }
  /** hoe ver een plek hiervandaan is, als tekst */
  afstand(p) {
    const d = Math.hypot(p.x - this.speler().x, -p.y - this.speler().z);
    return d < 995 ? Math.max(0, Math.round(d / 10) * 10) + ' m' : getal(d / 1000, 1) + ' km';
  }
  /** ga naar een punt op de kaart */
  kiesPunt(a, b, metMuis) {
    const M = this.wereld(),
      [west, , , noord] = M.I.rand;
    if (!M.opLand(west + a, b - noord, 15)) return;
    this.ga({ x: west + a, y: noord - b, k: -this.speler().kijk / graad }, metMuis);
  }
  sluit() {
    this.venster.close();
  }
  open() {
    if (this.isOpen) return;
    const M = this.wereld();
    // het land rond het dorp laadt pas na de start
    if (M.buiten) (this.land ||= new KaartLand($('#blad'), M)).zetNamen();
    // op de kaart kun je ook naar het noorden
    if (M.noord && !M.noord.klaar)
      M.noord.laad().then(() => {
        if (!M.noord.klaar || !this.isOpen) return;
        this.land?.zetNamen();
        this.ruimte();
        this.zet();
        this.land?.schaal(this.s);
      });
    this.wijs(...this.hier);
    $('#plekken').innerHTML = '';
    $('#spelden').innerHTML = '';
    for (const p of this.plekken()) this.speld(p);
    $('#spelden').append(
      ...this.stippen().map((p) => {
        const i = document.createElement('i'),
          [x, y] = this.punt(...p);
        i.style.left = x + 'px';
        i.style.top = y + 'px';
        return i;
      }),
    );
    this.toonVenster(this.venster);
    this.zacht(true);
    $('#kaart aside').scrollTop = 0;
    this.pas();
    const [a, b] = this.hier,
      i = $('#ik');
    i.style.left = a + 'px';
    i.style.top = b + 'px';
    i.style.setProperty('--r', -this.speler().kijk / graad + 'deg');
    i.hidden = !this.begonnen();
  }
  /** een plek: een bord in de lijst en een speld op de kaart, die samen oplichten */
  speld(p) {
    const li = document.createElement('li'),
      b = document.createElement('button');
    b.className = 'wijzer';
    b.innerHTML = `<span></span><span>${this.afstand(p)}</span>`;
    b.firstChild.textContent = p.naam;
    b.onclick = (e) => this.ga(p, e.detail > 0);
    li.append(b);
    $('#plekken').append(li);
    const s = document.createElement('button'),
      [x, y] = this.punt(p.x, p.y);
    s.style.left = x + 'px';
    s.style.top = y + 'px';
    s.title = p.naam;
    // Elke speld is ook via het bijbehorende bord bereikbaar.
    s.tabIndex = -1;
    s.setAttribute('aria-label', p.naam);
    // wat buiten de kaart ligt, staat alleen in de lijst
    s.hidden = this.wereld().buitenRand(p.x, -p.y);
    s.onclick = (e) => {
      e.stopPropagation();
      this.ga(p, e.detail > 0);
    };
    $('#spelden').append(s);
    const op = (a) => {
      b.classList.toggle('op', a);
      s.classList.toggle('op', a);
    };
    for (const q of [b, s]) {
      q.onpointerenter = () => op(true);
      q.onpointerleave = () => op(false);
    }
    b.onfocus = () => {
      if (b.matches(':focus-visible')) this.toon(x, y);
      op(true);
    };
    b.onblur = () => op(false);
  }
  /** de stip verplaatsen met het toetsenbord */
  toetsen() {
    const { stip } = this;
    stip.onclick = () => this.kiesPunt(this.kx, this.ky, false);
    stip.onfocus = () => this.toon(this.kx, this.ky);
    stip.onkeydown = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const stap = e.shiftKey ? 1 : 16 / this.s;
      if (e.key === 'ArrowLeft') this.wijs(this.kx - stap, this.ky);
      else if (e.key === 'ArrowRight') this.wijs(this.kx + stap, this.ky);
      else if (e.key === 'ArrowUp') this.wijs(this.kx, this.ky - stap);
      else if (e.key === 'ArrowDown') this.wijs(this.kx, this.ky + stap);
      else if (e.key === 'Home') this.wijs(...this.hier);
      else if (['+', '=', '-'].includes(e.key))
        this.zoom(e.key === '-' ? 0.8 : 1.25, this.x + this.kx * this.s, this.y + this.ky * this.s);
      else return;
      e.preventDefault();
      this.toon(this.kx, this.ky);
    };
  }
  /** schuiven, knijpen, het muiswiel en een tik op de kaart */
  vingers() {
    const v = this.vlak,
      pt = new Map();
    let g = 0;
    this.venster.addEventListener('close', () => {
      pt.clear();
      this.zacht(false);
    });
    addEventListener('resize', () => {
      if (this.isOpen) this.pas();
    });
    v.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        const r = v.getBoundingClientRect();
        this.zoom(Math.exp(-e.deltaY * 0.0014), e.clientX - r.left, e.clientY - r.top);
      },
      { passive: false },
    );
    v.addEventListener('pointerdown', (e) => {
      if (e.target.closest('#spelden button')) return;
      v.setPointerCapture(e.pointerId);
      pt.set(e.pointerId, [e.clientX, e.clientY]);
      g = pt.size > 1 ? 20 : 0;
    });
    v.addEventListener('pointermove', (e) => {
      const o = pt.get(e.pointerId);
      if (!o) return;
      const n = [e.clientX, e.clientY];
      if (pt.size === 1) {
        this.x += n[0] - o[0];
        this.y += n[1] - o[1];
        g += Math.abs(n[0] - o[0]) + Math.abs(n[1] - o[1]);
        this.zet();
      } else {
        const [a] = [...pt.entries()].filter((q) => q[0] !== e.pointerId).map((q) => q[1]),
          r = v.getBoundingClientRect(),
          d0 = Math.hypot(o[0] - a[0], o[1] - a[1]),
          d1 = Math.hypot(n[0] - a[0], n[1] - a[1]);
        g += 20;
        this.zoom(d1 / Math.max(d0, 1), (n[0] + a[0]) / 2 - r.left, (n[1] + a[1]) / 2 - r.top);
      }
      pt.set(e.pointerId, n);
    });
    v.addEventListener('pointerup', (e) => {
      if (!pt.delete(e.pointerId) || pt.size || g > 7) return;
      const r = v.getBoundingClientRect();
      this.kiesPunt(
        (e.clientX - r.left - this.x) / this.s,
        (e.clientY - r.top - this.y) / this.s,
        e.pointerType === 'mouse',
      );
    });
    v.addEventListener('pointercancel', (e) => pt.delete(e.pointerId));
  }
}
