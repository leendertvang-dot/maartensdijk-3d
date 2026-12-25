// Het klavier in beeld: toetsen, registers en wijsjes. Geeft door wat je indrukt, maakt zelf geen geluid.
import { HOOGST, LAAGST, LETTER, REGISTERS, WIJSJES, Orgelspel, TOETS, witVoor, zwart } from './orgel.js';
import { bijTaal, t } from './taal.js';

const maak = (soort, o = {}, ...in_) => {
  const e = Object.assign(document.createElement(soort), o);
  e.append(...in_);
  return e;
};

export class OrgelScherm {
  /** op = { aan(id, toon, registers), uit(id), stil(), klaar() }: klinken, stoppen, en van de bank af */
  constructor(vak, op, bewaar) {
    Object.assign(this, { vak, op });
    this.open = false;
    this.vast = new Map(); // wat er is ingedrukt: vinger, muis of toets naar toon
    this.toets = {};
    const $ = (s) => vak.querySelector(s),
      eerst = bewaar.lees('orgel', null);
    this.reg = new Set(
      (Array.isArray(eerst) ? eerst : ['prestant', 'fluit']).filter((r) => REGISTERS.some((q) => q.id === r)),
    );
    this.wijsje = WIJSJES[0].id;
    this.meld = $('.uitslag');
    this.balk = $('.deel i');
    this.spel = new Orgelspel({
      aan: (n, laag) => {
        op.aan(laag + n, n, this.registers);
        if (laag === 'wijs') this.toets[n]?.classList.add('in');
      },
      uit: (n, laag) => {
        op.uit(laag + n);
        if (laag === 'wijs') this.toets[n]?.classList.remove('in');
      },
      wijs: (n) => {
        for (const k in this.toets) this.toets[k].classList.toggle('wijs', +k === n);
      },
      klaar: (fout, soort) => {
        this.knoppen();
        if (soort === 'mee')
          this.meld.textContent =
            fout === 0 ? t('Helemaal goed!') : fout === 1 ? t('Klaar, met 1 fout.') : t('Klaar, met {0} fouten.', fout);
      },
    });
    // klavier
    const K = $('.klavier'),
      wit = witVoor(HOOGST + 1);
    K.style.setProperty('--wit', wit);
    for (let n = LAAGST; n <= HOOGST; n++) {
      const b = maak(
        'button',
        { className: zwart(n) ? 'zwart' : 'wit' },
        maak('kbd', { textContent: LETTER[n] || '' }),
      );
      b.style.setProperty('--w', witVoor(n));
      b.dataset.toon = n;
      b.setAttribute('aria-label', NAAM[n % 12] + (n < 72 ? '' : ' 2'));
      // met Enter, spatie of een spelcontroller klinkt de toets even
      b.onclick = (e) => {
        if (e.detail) return;
        this.druk('knop' + n, n);
        setTimeout(() => this.los('knop' + n), 420);
      };
      this.toets[n] = b;
      K.append(b);
    }
    // met een vinger of de muis over de toetsen glijden mag
    const onder = (e) => {
      const b = document.elementFromPoint(e.clientX, e.clientY)?.closest('.klavier button');
      return b ? +b.dataset.toon : null;
    };
    K.addEventListener('pointerdown', (e) => {
      if (e.button) return;
      e.preventDefault();
      K.setPointerCapture(e.pointerId);
      this.druk(e.pointerId, onder(e));
    });
    K.addEventListener('pointermove', (e) => {
      if (!this.vast.has(e.pointerId)) return;
      const n = onder(e);
      if (n !== this.vast.get(e.pointerId)) this.druk(e.pointerId, n);
    });
    for (const s of ['pointerup', 'pointercancel', 'lostpointercapture'])
      K.addEventListener(s, (e) => this.los(e.pointerId));
    K.addEventListener('contextmenu', (e) => e.preventDefault());
    // registers
    $('.registers').append(
      ...REGISTERS.map((r) => {
        const b = maak('button', { textContent: r.naam });
        b.setAttribute('aria-pressed', this.reg.has(r.id));
        b.onclick = () => {
          this.reg.has(r.id) ? this.reg.delete(r.id) : this.reg.add(r.id);
          b.setAttribute('aria-pressed', this.reg.has(r.id));
          bewaar.zet('orgel', [...this.reg]);
        };
        return b;
      }),
    );
    // wijsjes
    const kies = (this.kies = $('select'));
    bijTaal(() => {
      kies.replaceChildren(...WIJSJES.map((w) => maak('option', { value: w.id, textContent: t(w.naam) })));
      kies.value = this.wijsje;
      if (this.open) this.knoppen();
    });
    kies.onchange = () => {
      this.wijsje = kies.value;
      this.stop();
      kies.blur();
    };
    this.b = { voor: $('.voor'), mee: $('.mee') };
    for (const s of ['voor', 'mee'])
      this.b[s].onclick = () => {
        const zelfde = this.spel.soort === s;
        this.stop();
        if (!zelfde) this.spel.begin(this.wijsje, s);
        this.knoppen();
      };
    $('.af').onclick = () => op.klaar();
  }
  get registers() {
    return REGISTERS.filter((r) => this.reg.has(r.id));
  }
  knoppen() {
    const { soort } = this.spel;
    this.b.voor.textContent = t(soort === 'voor' ? 'Stop' : 'Voorspelen');
    this.b.mee.textContent = t(soort === 'mee' ? 'Stop' : 'Meespelen');
    this.meld.textContent = soort === 'mee' ? t('Speel de toets die oplicht.') : '';
  }
  stop() {
    this.spel.stop();
    this.knoppen();
  }
  begin() {
    this.open = true;
    this.vak.hidden = false;
    this.knoppen();
  }
  eind() {
    this.open = false;
    this.vak.hidden = true;
    this.losAlles();
    this.stop();
    this.op.stil();
  }
  /** id = vinger of toets; n = toon, of null als je naast het klavier zit */
  druk(id, n) {
    this.los(id);
    this.vast.set(id, n);
    if (n === null) return;
    this.op.aan('hand' + id, n, this.registers);
    this.toets[n].classList.add('in');
    if (this.spel.druk(n) === false) {
      const { classList: c } = this.toets[n];
      c.add('mis');
      setTimeout(() => c.remove('mis'), 260);
    }
  }
  los(id) {
    if (!this.vast.has(id)) return;
    const n = this.vast.get(id);
    this.vast.delete(id);
    this.op.uit('hand' + id);
    if (n !== null && ![...this.vast.values()].includes(n)) this.toets[n].classList.remove('in');
  }
  losAlles() {
    for (const id of [...this.vast.keys()]) this.los(id);
  }
  /** toets op het toetsenbord; geeft of het een pijp was */
  toetsIn(code) {
    if (!(code in TOETS)) return false;
    this.druk(code, TOETS[code]);
    return true;
  }
  toetsUit(code) {
    this.los(code);
  }
  tik(dt) {
    this.spel.tik(dt);
    this.balk.style.scale = `${this.spel.bezig ? this.spel.deel : 0} 1`;
  }
}
const NAAM = ['c', 'cis', 'd', 'es', 'e', 'f', 'fis', 'g', 'gis', 'a', 'bes', 'b'];
