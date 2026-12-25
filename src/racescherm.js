// De vensters van de race: parcours kiezen, de stand tijdens het rijden en de uitslag. Onthoudt je beste tijden.
import { t, bijTaal } from './taal.js';

const $ = (s) => document.querySelector(s),
  maak = (soort, klas, tekst) => Object.assign(document.createElement(soort), { className: klas, textContent: tekst }),
  zet = (el, tekst) => el.textContent !== tekst && (el.textContent = tekst);
/** 83.4 wordt 1:23,4 */
export const tijd = (s) => {
  const d = Math.max(0, Math.floor(s * 10 + 1e-6));
  return `${Math.floor(d / 600)}:${String(Math.floor(d / 10) % 60).padStart(2, '0')},${d % 10}`;
};
export const plaatsNaam = (n) => t(['Eerste', 'Tweede', 'Derde', 'Vierde', 'Vijfde', 'Zesde'][n - 1]);

export class RaceScherm {
  /** banen = de lijst uit racebaan.js, bewaar = lees en zet, open = venster openen, kies(n) en stop() = wat je wilt */
  constructor({ banen, bewaar, open, kies, stop }) {
    Object.assign(this, { banen, bewaar, open });
    const b = bewaar.lees('race', []);
    this.beste = Array.isArray(b) ? b : [];
    this.kiesDoe = (n) => {
      this.sluit();
      kies(n);
    };
    $('#ck_stop').onclick = stop;
    $('#cu_weer').onclick = () => this.kiesDoe(this.n);
    $('#cu_verder').onclick = () => this.kiesDoe(this.n + 1);
    $('#cu_lijst').onclick = () => this.kiezen();
    bijTaal(() => this.lijst());
  }
  /** een parcours gaat open als je bij het vorige bij de eerste drie was */
  mag(n) {
    return n < this.banen.length && (n === 0 || this.beste[n - 1]?.plaats <= 3);
  }
  sluit() {
    for (const d of ['#racekies', '#raceuit']) if ($(d).open) $(d).close();
  }
  lijst() {
    $('#ck_lijst').replaceChildren(
      ...this.banen.map(({ naam, ronden }, n) => {
        const b = maak('button', '', ''),
          q = this.beste[n],
          s = q ? Math.max(0, 4 - q.plaats) : 0,
          mag = this.mag(n),
          ster = maak('span', 'ster', '★'.repeat(s) + '☆'.repeat(3 - s));
        ster.setAttribute('aria-label', t('{0} van 3 sterren', s));
        ster.setAttribute('role', 'img');
        b.append(maak('b', '', n + 1), maak('span', 'naam', t(naam)));
        b.append(mag ? ster : maak('span', 'slot', t('Word eerst derde op parcours {0}', n)));
        b.append(
          maak(
            'small',
            '',
            q ? t('Beste tijd: {0}', tijd(q.tijd)) : ronden > 1 ? t('{0} ronden', ronden) : t('Van begin tot eind'),
          ),
        );
        b.disabled = !mag;
        b.onclick = () => this.kiesDoe(n);
        const li = document.createElement('li');
        li.append(b);
        return li;
      }),
    );
  }
  kiezen() {
    this.sluit();
    this.lijst();
    this.open($('#racekies'));
    let n = 0;
    while (this.mag(n + 1)) n++;
    $('#ck_lijst').querySelectorAll('button')[n].focus();
  }
  begin() {
    document.body.classList.add('racet');
    $('#racestand').hidden = false;
  }
  /** elk beeld: race = het spel uit race.js */
  toon(race) {
    zet($('#ck_plaats'), `${race.plaats}/${race.L.length + 1}`);
    zet($('#ck_ronde'), race.ronden > 1 ? t('Ronde {0} van {1}', Math.min(race.ronde, race.ronden), race.ronden) : '');
    $('#ck_ronde').hidden = race.ronden < 2;
    zet($('#ck_tijd'), tijd(race.tijd));
  }
  eind() {
    document.body.classList.remove('racet');
    $('#racestand').hidden = true;
  }
  uitslag(u) {
    const oud = this.beste[u.n],
      record = !!oud && u.tijd < oud.tijd;
    this.n = u.n;
    this.beste[u.n] = {
      plaats: Math.min(u.plaats, oud?.plaats ?? 9),
      tijd: Math.min(u.tijd, oud?.tijd ?? Infinity),
    };
    this.bewaar.zet('race', this.beste);
    $('#cu_kop').textContent = u.plaats === 1 ? t('Gewonnen!') : t('{0} geworden', plaatsNaam(u.plaats));
    $('#cu_ster').textContent = '★'.repeat(u.sterren) + '☆'.repeat(3 - u.sterren);
    $('#cu_ster').setAttribute('aria-label', t('{0} van 3 sterren', u.sterren));
    $('#cu_tijd').textContent = tijd(u.tijd);
    const verder = this.mag(u.n + 1);
    $('#cu_uitleg').textContent = [
      u.ronde && t('Snelste ronde: {0}.', tijd(u.ronde)),
      record && t('Een nieuw record!'),
      !verder && u.n + 1 < this.banen.length && t('Word minstens derde om verder te gaan.'),
    ]
      .filter(Boolean)
      .join(' ');
    $('#cu_verder').hidden = !verder;
    this.open($('#raceuit'));
    (verder && u.plaats <= 3 ? $('#cu_verder') : $('#cu_weer')).focus();
  }
}
