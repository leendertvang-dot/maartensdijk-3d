// De snelheidsregeling van de auto op het scherm: het bord met de doelsnelheid naast de teller, de toetsen, en de pedalen voor
// wie met zijn duimen rijdt. Het rekenwerk doet tempo.js.
import { Tempo, TIK } from './tempo.js';
import { t, bijTaal } from './taal.js';

const $ = (s) => document.querySelector(s),
  klem = (v, a, b) => Math.max(a, Math.min(b, v)),
  STAND = {
    stap: ['Stapvoets', 'Stapvoets: hooguit {0} km/u, om te parkeren en voor krappe straatjes.'],
    dorp: ['Dorp', 'Dorp: rustig rijden, hooguit {0} km/u.'],
    vrij: ['Vrij', 'Vrij: zo hard als je wilt, en met turbo.'],
  },
  // korte tikken op deze toetsen tellen als een stapje erbij of eraf
  DUW = { KeyW: 1, ArrowUp: 1, KeyS: -1, ArrowDown: -1 };

/** uitleg onderin, zelfde vorm als HULP in app.js */
export const HULP = {
  toetsen: [
    ['W S', 'gas en rem, kort tikken is 5 km/u erbij of eraf'],
    ['A D', 'sturen'],
    ['Q E', 'rustiger of vlotter: stapvoets, dorp, vrij'],
    ['− +', 'doelsnelheid lager of hoger'],
    ['Spatie', 'handrem en driften'],
    ['Shift', 'turbo, in de stand Vrij'],
    ['C', 'andere camera'],
    ['Z', 'race'],
    ['T', 'toeteren'],
    ['R', 'uitstappen'],
  ],
  tik: [
    ['Gas en Rem', 'hoe hoger je duim, hoe harder'],
    ['Links slepen', 'sturen'],
    ['Bord', 'stapvoets, dorp of vrij'],
    ['− +', 'doelsnelheid lager of hoger'],
    ['Rechts slepen', 'rondkijken'],
  ],
  pad: [
    ['RT LT', 'gas en rem'],
    ['Linker stick', 'sturen'],
    ['LB RB', 'rustiger of vlotter: stapvoets, dorp, vrij'],
    ['B', 'handrem en driften'],
    ['A', 'turbo, in de stand Vrij'],
    ['X', 'toeteren'],
    ['Y', 'andere camera'],
    ['Kruisje rechts', 'race'],
    ['Kruisje links', 'uitstappen'],
  ],
};

export class TempoScherm {
  /**
   * app = { M, R, tik, bewaar, melding(tekst, ms), mag(), terug() }: het dorp, de voertuigen, of je een aanraakscherm hebt,
   * lees en zet, iets op het scherm zetten, of je nu rijdt, en de aandacht terug naar het beeld
   */
  constructor(app) {
    Object.assign(this, app);
    this.T = new Tempo(this.bewaar.lees('tempo', null));
    this.T.opTurbo = () => this.melding(t('Turbo werkt in de stand Vrij. Druk op E.'), 2600);
    this.R.tempo = this.T;
    this.in = null; // de auto waar je in zit
    this.gewezen = false; // op de snelweg gezegd dat het vlotter mag
    for (const [id, doe] of [
      ['#t_stand', () => this.kies(1, true)],
      ['#t_min', () => this.pas(-1)],
      ['#t_plus', () => this.pas(1)],
    ])
      $(id).onclick = () => {
        doe();
        this.terug();
      };
    this.pedaal('#p_gas', 'gas');
    this.pedaal('#p_rem', 'rem');
    const sinds = {};
    addEventListener('keydown', (e) => {
      if (DUW[e.code] && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && this.mag()) sinds[e.code] = e.timeStamp;
    });
    addEventListener('keyup', (e) => {
      const s = sinds[e.code];
      delete sinds[e.code];
      if (s === undefined || !this.mag() || e.timeStamp - s > TIK * 1000) return;
      if (this.T.tik(DUW[e.code], this.R.v.v)) this.bij();
    });
    bijTaal(() => this.toon());
  }
  /** een pedaal onder je duim: hoe hoger je duim erop ligt, hoe dieper het gaat */
  pedaal(id, wat) {
    const b = $(id),
      zet = (f) => {
        this.R.duim[wat] = f;
        b.style.setProperty('--in', f.toFixed(3));
        b.classList.toggle('in', f > 0);
      },
      diep = (e) => {
        const r = b.getBoundingClientRect();
        zet(klem(((r.bottom - e.clientY) / r.height) * 1.2 - 0.06, 0.08, 1));
      };
    b.addEventListener('pointerdown', (e) => {
      b.setPointerCapture(e.pointerId);
      diep(e);
    });
    b.addEventListener('pointermove', (e) => b.hasPointerCapture(e.pointerId) && diep(e));
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, () => zet(0));
    b.addEventListener('contextmenu', (e) => e.preventDefault());
    (this.los ||= []).push(() => zet(0));
  }
  /** een toets; geeft of die hier iets doet */
  toets(code) {
    if (!this.mag()) return false;
    if (code === 'KeyQ' || code === 'KeyE') this.kies(code === 'KeyE' ? 1 : -1);
    else if (code === 'Minus' || code === 'NumpadSubtract') this.pas(-1);
    else if (code === 'Equal' || code === 'NumpadAdd') this.pas(1);
    else return false;
    return true;
  }
  kies(richting, rond) {
    const { T } = this;
    T.kies(richting, rond);
    this.bewaar.zet('tempo', T.bewaar());
    this.toon();
    this.melding(t(STAND[T.stand][1], T.max), 2600);
  }
  pas(richting) {
    const { T } = this;
    if (!T.wat.grens) return;
    T.pas(richting);
    this.bewaar.zet('tempo', T.bewaar());
    this.toon();
    this.melding(t('Doelsnelheid {0} km/u', T.max), 1400);
  }
  /** aan of uit; tijdens een race rijdt iedereen vrij */
  zet(aan) {
    this.R.tempo = aan ? this.T : null;
    this.toon();
  }
  /** wat er op het scherm staat; hoort bij instappen, uitstappen en een andere stand */
  toon() {
    const { R, T } = this,
      auto = R.v?.soort === 'auto' ? R.v : null,
      aan = !!auto && R.tempo === T,
      vrij = !T.wat.grens;
    if (auto !== this.in) {
      this.in = auto;
      T.begin();
      this.los.forEach((f) => f());
    }
    $('#m_tempo').hidden = !aan;
    $('#pedalen').hidden = !auto || !this.tik;
    document.body.classList.toggle('pedaal', !!auto && this.tik);
    if (!auto) return;
    $('#d_turbo').hidden = $('#m_turbovak').hidden = aan && !vrij;
    const [naam] = STAND[T.stand],
      bord = $('#t_stand .bord');
    bord.className = 'bord ' + T.stand;
    bord.textContent = T.max || '';
    $('#t_stand .naam').textContent = t(naam);
    $('#t_stand').setAttribute(
      'aria-label',
      vrij
        ? t('Vrij rijden. Kies een andere stand')
        : t('{0}, hooguit {1} km/u. Kies een andere stand', t(naam), T.max),
    );
    $('#t_min').hidden = $('#t_plus').hidden = vrij;
    $('#t_min').disabled = T.max <= T.wat.laagst;
    $('#t_plus').disabled = T.max >= T.wat.hoogst;
    this.bij();
  }
  /** een paar keer per tel: houdt hij een snelheid vast, en mag het hier vlotter */
  bij() {
    if (!this.in || this.R.tempo !== this.T) return;
    const { T, M, in: v } = this,
      s = $('#t_stand small'),
      tekst = T.vast
        ? t(T.vast < 0 ? 'achteruit {0}' : 'houdt {0} vast', Math.abs(T.vast))
        : this.tik
          ? t('tik wisselt')
          : 'Q  E';
    if (s.textContent !== tekst) s.textContent = tekst;
    s.classList.toggle('vast', !!T.vast);
    if (!this.gewezen && T.wat.grens && M.dek?.naam(v.x, v.z, v.h) === 'A27') {
      this.gewezen = true;
      this.melding(
        t(
          this.tik
            ? 'Op de snelweg mag het vlotter. Tik op het bord voor Vrij.'
            : 'Op de snelweg mag het vlotter. Druk op E voor Vrij.',
        ),
        5200,
      );
    }
  }
}
