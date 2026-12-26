// De vensters van het ringenspel: level kiezen, de stand tijdens het vliegen en de uitslag. Onthoudt je beste scores.
import { samenLijst } from './samenlijst.js';
import { t, bijTaal } from './taal.js';

const $ = (s) => document.querySelector(s),
  maak = (soort, klas, tekst) => Object.assign(document.createElement(soort), { className: klas, textContent: tekst }),
  zet = (el, tekst) => el.textContent !== tekst && (el.textContent = tekst);

export class RingScherm {
  /**
   * levels = de lijst uit ringen.js, bewaar = lees en zet, open = venster openen, kies(n, samen) en stop() = wat de speler wil,
   * kamer() = er zijn anderen in de kamer */
  constructor({ levels, bewaar, open, kies, stop, kamer = () => false }) {
    Object.assign(this, { levels, bewaar, open, kamer });
    const b = bewaar.lees('ringen', []);
    this.beste = Array.isArray(b) ? b : [];
    this.kiesDoe = (n) => {
      this.sluit();
      kies(n, this.samen);
    };
    $('#rk_samen input').onchange = () => this.lijst();
    $('#rg_stop').onclick = stop;
    $('#ru_weer').onclick = () => this.kiesDoe(this.n);
    $('#ru_verder').onclick = () => this.kiesDoe(this.n + 1);
    $('#ru_lijst').onclick = () => this.kiezen();
    bijTaal(() => this.lijst());
  }
  get samen() {
    return this.kamer() && $('#rk_samen input').checked;
  }
  /** level n mag als het vorige gehaald is; met een ander erbij mag alles */
  mag(n) {
    return n < this.levels.length && (this.samen || n === 0 || this.beste[n - 1]?.sterren > 0);
  }
  sluit() {
    for (const d of ['#ringkies', '#ringuit']) if ($(d).open) $(d).close();
  }
  lijst() {
    $('#rk_samen').hidden = !this.kamer();
    $('#rk_lijst').replaceChildren(
      ...this.levels.map(({ naam }, n) => {
        const b = maak('button', '', ''),
          q = this.beste[n],
          s = q?.sterren || 0,
          mag = this.mag(n),
          ster = maak('span', 'ster', '★'.repeat(s) + '☆'.repeat(3 - s));
        ster.setAttribute('aria-label', t('{0} van 3 sterren', s));
        ster.setAttribute('role', 'img');
        b.append(maak('b', '', n + 1), maak('span', 'naam', t(naam)));
        b.append(mag ? ster : maak('span', 'slot', t('Haal eerst level {0}', n)));
        if (q) b.append(maak('small', '', t('Beste: {0} punten', q.punten)));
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
    this.open($('#ringkies'));
    // verder waar je was: het eerste level dat je nog niet hebt gehaald
    let n = 0;
    while (this.mag(n + 1) && this.beste[n + 1]?.sterren) n++;
    if (this.mag(n + 1)) n++;
    $('#rk_lijst').querySelectorAll('button')[n].focus();
  }
  begin() {
    document.body.classList.add('ringspel');
    $('#ringstand').hidden = false;
  }
  /** elk beeld: spel = het spel uit ringen.js */
  toon(spel) {
    const s = Math.ceil(spel.tijd);
    zet($('#rg_ring'), t('Ring {0} van {1}', Math.min(spel.i + 1, spel.ringen.length), spel.ringen.length));
    const { samen } = spel;
    if (samen && spel.tel === null) zet($('#rg_ring'), t('Wacht op de anderen, {0} van {1} klaar', ...samen.opkomst()));
    zet($('#rg_punten'), t('{0} punten', spel.punten));
    $('#rg_plaats').hidden = !samen || spel.fase === 'aftellen';
    if (samen) zet($('#rg_plaats'), samen.plaats());
    zet($('#rg_tijd'), `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`);
    $('#rg_tijd').classList.toggle('haast', s <= 10);
  }
  eind() {
    document.body.classList.remove('ringspel');
    $('#ringstand').hidden = true;
  }
  uitslag(u) {
    this.u = u;
    $('#ru_samen').hidden = !u.samen;
    $('#ru_ster').hidden = !!u.samen;
    if (u.samen) return this.samenUitslag(u);
    const oud = this.beste[u.n],
      record = u.sterren > 0 && u.punten > (oud?.punten || 0);
    this.n = u.n;
    if (u.sterren) {
      this.beste[u.n] = {
        sterren: Math.max(u.sterren, oud?.sterren || 0),
        punten: Math.max(u.punten, oud?.punten || 0),
      };
      this.bewaar.zet('ringen', this.beste);
    }
    const laatste = u.n === this.levels.length - 1;
    $('#ru_kop').textContent = u.sterren
      ? laatste
        ? t('Alle levels gehaald!')
        : t('Level {0} gehaald!', u.n + 1)
      : t('Nog niet gehaald');
    $('#ru_ster').textContent = '★'.repeat(u.sterren) + '☆'.repeat(3 - u.sterren);
    $('#ru_ster').setAttribute('aria-label', t('{0} van 3 sterren', u.sterren));
    $('#ru_punten').textContent = t('{0} punten', u.punten);
    $('#ru_uitleg').textContent = [
      t('{0} van {1} ringen geraakt.', u.goed, u.aantal),
      u.bonus && t('{0} seconden over: {1} punten erbij.', u.over, u.bonus),
      record && oud && t('Een nieuw record!'),
      u.geld && t('Je verdient €{0}.', u.geld),
      !u.sterren && t('Raak er minstens {0} om verder te gaan.', Math.ceil(u.aantal * 0.6)),
    ]
      .filter(Boolean)
      .join(' ');
    $('#ru_verder').hidden = !this.mag(u.n + 1);
    this.open($('#ringuit'));
    (this.mag(u.n + 1) && u.sterren ? $('#ru_verder') : $('#ru_weer')).focus();
  }
  /** na het ringenspel via internet; je beste scores blijven die van je eigen spel */
  samenUitslag(u) {
    this.n = u.n;
    $('#ru_verder').hidden = true;
    $('#ru_punten').textContent = t('{0} punten', u.punten);
    $('#ru_uitleg').textContent = [
      t('{0} van {1} ringen geraakt.', u.goed, u.aantal),
      u.bonus && t('{0} seconden over: {1} punten erbij.', u.over, u.bonus),
      u.geld && t('Je verdient €{0}.', u.geld),
    ]
      .filter(Boolean)
      .join(' ');
    this.bij(true);
    this.open($('#ringuit'));
    $('#ru_weer').focus();
  }
  /** elk beeld: de anderen halen nog punten, of komen binnen */
  bij(nu) {
    if (!this.u?.samen || !(nu || $('#ringuit').open)) return;
    const rijen = this.u.wie();
    zet(
      $('#ru_kop'),
      rijen.some((r) => !r.klaar)
        ? t('Nog niet iedereen is klaar')
        : rijen[0]?.ik
          ? t('Gewonnen!')
          : t('{0} wint!', t(rijen[0]?.naam || '')),
    );
    samenLijst($('#ru_samen'), rijen, (r) =>
      r.klaar ? t('{0} punten', r.punten) : t('{0} punten, vliegt nog', r.punten),
    );
  }
}
