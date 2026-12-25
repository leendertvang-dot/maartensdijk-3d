// Paneel onderin beeld als je op de trekker zit: wat er op de kar ligt, waar je heen moet en de knoppen voor de kar.
// Toetsen en controller komen hier ook binnen. Wat er kan bepaalt oogst.js.
import { t, bijTaal } from './taal.js';

const HOOFD = {
  aankoppelen: 'Kar aankoppelen',
  brengen: 'Kar laten brengen',
  laden: 'Baal laden',
  kippen: 'Kippen',
  omlaag: 'Bak omlaag',
  bezig: 'De kraan laadt',
  opnieuw: 'Nieuwe balen',
};
const maak = (n, o = {}, ...in_) => {
  const e = Object.assign(document.createElement(n), o);
  e.append(...in_);
  return e;
};

export class Karpaneel {
  /** voor = het paneel komt vlak voor dit element, mag() = tellen toetsen nu, meld(tekst, ms) = melding in beeld */
  constructor(voor, oogst, { mag, meld }) {
    Object.assign(this, { oogst, mag, meld });
    const toets = (k) => maak('kbd', { textContent: k });
    this.pijl = maak('i', { className: 'pijl' });
    this.pijl.setAttribute('aria-hidden', 'true');
    this.pijl.innerHTML = '<svg viewBox="0 0 24 24"><path d="M12 3l7 16-7-4-7 4z" /></svg>';
    this.tekst = maak('span');
    this.vakken = maak('span', { className: 'vakken' });
    this.vakken.setAttribute('role', 'img');
    this.hoofd = maak('button', { className: 'hoofd' }, toets('E'), maak('span'));
    this.kip = maak('button', {}, toets('Q'), maak('span'));
    this.koppel = maak('button', {}, toets('Z'), maak('span'));
    this.p = maak(
      'section',
      { id: 'karpaneel', hidden: true },
      maak('p', {}, this.pijl, this.tekst, this.vakken),
      maak('div', {}, this.hoofd, this.kip, this.koppel),
    );
    voor.before(this.p);
    for (const [k, n] of [
      [this.hoofd, 'hoofd'],
      [this.kip, 'kip'],
      [this.koppel, 'koppel'],
    ]) {
      // pointerdown: met een duim op de joystick levert een tik van de andere hand geen klik op
      k.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.druk(n);
      });
      k.addEventListener('contextmenu', (e) => e.preventDefault());
      // met Enter of spatie op een knop die de focus heeft
      k.addEventListener('click', (e) => e.detail === 0 && this.druk(n));
    }
    addEventListener('keydown', (e) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || this.p.hidden || !this.mag()) return;
      const n = { KeyE: 'hoofd', KeyQ: 'kip', KeyZ: 'koppel' }[e.code];
      if (n) this.druk(n);
    });
    bijTaal(() => {
      this.p.setAttribute('aria-label', t('Balenkar'));
      this.was = null;
    });
  }
  druk(n) {
    const s = this.s;
    if (!s || this.p.hidden) return;
    if (n === 'hoofd') {
      if (!s.hoofd)
        return this.meld(
          t(s.op ? 'Rijd met de kar naast een baal, of breng ze naar het erf.' : 'Rijd met de kar naast een baal.'),
          3200,
        );
      if (s.hoofd === 'bezig') return;
      if (!s.kan) return this.meld(t('Sta eerst stil'), 1600);
      if (this.oogst.doe(s.hoofd))
        this.meld(t('Hier past de kar niet achter de trekker. Rijd een stukje verder.'), 3600);
    } else if (n === 'kip' && s.kip) this.oogst.doe(s.om ? 'omlaag' : 'kippen');
    else if (n === 'koppel' && s.koppel) this.oogst.doe('afkoppelen');
    this.toon(true);
  }
  /** elk beeld; aan = je zit op de trekker, pad = standen van de controller */
  tik(aan, pad) {
    aan &&= this.oogst.klaar;
    if (this.p.hidden === aan) {
      this.p.hidden = !aan;
      document.body.classList.toggle('metkar', aan);
    }
    if (!aan) return;
    // controller: A, LB en RB
    const nu = { hoofd: pad?.a > 0.5, kip: pad?.lb > 0.5, koppel: pad?.rb > 0.5 };
    if (this.mag()) for (const n in nu) if (nu[n] && !this.pad?.[n]) this.druk(n);
    this.pad = nu;
    this.toon();
  }
  toon(nu) {
    const s = (this.s = this.oogst.stand()),
      d = s.naar;
    if (d) this.pijl.style.rotate = -d.om + 'rad';
    this.pijl.hidden = !d;
    const tekst = !d
        ? s.binnen === s.totaal
          ? t('Alle balen zijn binnen')
          : s.hoofd === 'aankoppelen'
            ? t('De kar staat klaar')
            : s.hoofd === 'brengen'
              ? t('Er hangt niets achter de trekker')
              : ''
        : d.dichtbij
          ? t(s.hoofd === 'kippen' ? 'De kar staat goed' : 'Zet de hele kar op het beton')
          : t(
              d.wat === 'baal' ? 'Volgende baal: {0} m' : 'Naar het erf: {0} m',
              d.ver < 100 ? Math.round(d.ver) : Math.round(d.ver / 10) * 10,
            ),
      sleutel = [tekst, s.hoofd, s.kan, s.kip, s.om, s.koppel, s.op, s.binnen].join();
    if (!nu && sleutel === this.was) return;
    this.was = sleutel;
    this.tekst.textContent = tekst;
    this.vakken.hidden = !s.koppel && !s.op && !d;
    this.vakken.replaceChildren(
      ...Array.from({ length: s.plaats }, (_, i) => maak('i', { className: i < s.op ? 'vol' : '' })),
      maak('b', { textContent: `${s.binnen}/${s.totaal}` }),
    );
    this.vakken.setAttribute('aria-label', t('{0} balen op de kar, {1} van de {2} binnen', s.op, s.binnen, s.totaal));
    this.hoofd.lastChild.textContent = t(HOOFD[s.hoofd] || 'Baal laden');
    this.hoofd.classList.toggle('kan', !!s.kan);
    this.kip.hidden = !s.kip || s.hoofd === 'omlaag';
    this.kip.lastChild.textContent = t('Kippen');
    this.koppel.hidden = !s.koppel;
    this.koppel.lastChild.textContent = t('Afkoppelen');
  }
}
