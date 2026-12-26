// De vensters van de race: voertuig en parcours kiezen, de stand tijdens het rijden en de uitslag. Onthoudt je beste tijden.
import { samenLijst } from './samenlijst.js';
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

/** in deze volgorde staan ze bovenaan het venster */
const SOORTEN = [
  ['auto', 'Auto'],
  ['trekker', 'Trekker'],
  ['fiets', 'Fiets'],
  ['heli', 'Helikopter'],
  ['chinook', 'Chinook'],
  ['f35', 'F-35'],
];
const UITLEG = {
  auto: 'Jij begint achteraan. Stuur mee in de bocht, dan ga je harder. Driften en springen over een schans vullen je turbo: tik op de rem of de handrem terwijl je stuurt, en blijf sturen. Alle straten zijn afgezet, maar op de A27 rijdt gewoon verkeer.',
  trekker: 'Jij begint achteraan. Deze trekkers zijn opgevoerd. Rem op tijd, want ze zijn zwaar.',
  fiets: 'Jij begint achteraan. Trap hard door met Shift. Vlak achter een ander heb je minder wind en ga je sneller.',
  kind: 'Houd de spatiebalk ingedrukt om gas te geven. Laat je los, dan rol je uit. Sturen en remmen gaan vanzelf, en alle parcoursen zijn open.',
  kindTik:
    'Houd je vinger op het scherm om gas te geven. Laat je los, dan rol je uit. Sturen en remmen gaan vanzelf, en alle parcoursen zijn open.',
  lucht: 'Vlieg door elke ring. Mis je er een, dan komt er 3 seconden bij je tijd. Na het aftellen vlieg je zelf.',
};

export class RaceScherm {
  /** banen = alle parcoursen, met hun soort voertuig, bewaar = lees en zet, open = venster openen, kies(n) en stop() = wat je wilt,
   * kamer() = er zijn anderen in de kamer. kies(n, samen) krijgt erbij of je met hen wilt racen.
   * tik = je speelt met je vingers op het scherm */
  constructor({ banen, bewaar, open, kies, stop, kamer = () => false, tik = false }) {
    Object.assign(this, { banen, bewaar, open, kamer, tik });
    const k = $('#ck_kind input');
    k.checked = bewaar.lees('kinderstand', false) === true;
    k.onchange = () => {
      bewaar.zet('kinderstand', k.checked);
      this.lijst();
    };
    // wie bij de finish nog op de spatiebalk drukt, klikt met loslaten niet meteen de uitslag weg
    $('#raceuit').addEventListener('keydown', (e) => e.repeat && e.code === 'Space' && e.preventDefault());
    this.soort = 'auto';
    const b = bewaar.lees('race', []);
    this.beste = Array.isArray(b) ? b : [];
    this.kiesDoe = (n) => {
      this.sluit();
      kies(n, this.samen);
    };
    $('#ck_samen input').onchange = () => this.lijst();
    $('#ck_stop').onclick = stop;
    $('#cu_weer').onclick = () => this.kiesDoe(this.n);
    $('#cu_verder').onclick = () => this.kiesDoe(this.na(this.n));
    $('#cu_lijst').onclick = () => this.kiezen();
    bijTaal(() => this.lijst());
  }
  get samen() {
    return this.kamer() && $('#ck_samen input').checked;
  }
  /** de kinderstand staat aan: alleen gas geven, zie kinderstand.js */
  get kind() {
    return $('#ck_kind input').checked;
  }
  /** de nummers van de parcoursen voor een voertuig */
  van(soort) {
    return this.banen.flatMap((b, n) => ((b.soort || 'auto') === soort ? [n] : []));
  }
  /** het parcours na dit, met hetzelfde voertuig */
  na(n) {
    const L = this.van(this.banen[n].soort || 'auto');
    return L[L.indexOf(n) + 1];
  }
  /** een parcours gaat open als je bij het vorige bij de eerste drie was */
  mag(n) {
    if (n === undefined) return false;
    // met een ander erbij mag alles, en in de kinderstand ook
    if (this.samen || this.kind) return true;
    const L = this.van(this.banen[n].soort || 'auto'),
      i = L.indexOf(n);
    return i === 0 || this.beste[L[i - 1]]?.plaats <= 3;
  }
  sluit() {
    for (const d of ['#racekies', '#raceuit']) if ($(d).open) $(d).close();
  }
  lijst() {
    $('#ck_samen').hidden = !this.kamer();
    const sleutel = !this.kind ? this.soort : this.tik ? 'kindTik' : 'kind';
    $('#ck_hulp').hidden = this.kind || !['auto', 'trekker'].includes(this.soort);
    $('#ck_soort').replaceChildren(
      ...SOORTEN.map(([soort, naam]) => {
        const b = maak('button', '', t(naam));
        b.setAttribute('aria-pressed', soort === this.soort);
        b.onclick = () => {
          this.soort = soort;
          this.lijst();
          $('#ck_soort [aria-pressed=true]').focus();
        };
        return b;
      }),
    );
    $('#ck_uitleg').textContent = this.samen
      ? t('Iedereen in de kamer krijgt een uitnodiging. De race begint als wie meedoet klaarstaat.')
      : t(UITLEG[sleutel] || UITLEG.lucht);
    $('#ck_lijst').replaceChildren(
      ...this.van(this.soort).map((n, i) => {
        const { naam, ronden } = this.banen[n],
          b = maak('button', '', ''),
          q = this.beste[n],
          s = q ? Math.max(0, 4 - q.plaats) : 0,
          mag = this.mag(n),
          ster = maak('span', 'ster', '★'.repeat(s) + '☆'.repeat(3 - s));
        ster.setAttribute('aria-label', t('{0} van 3 sterren', s));
        ster.setAttribute('role', 'img');
        b.append(maak('b', '', i + 1), maak('span', 'naam', t(naam)));
        b.append(mag ? ster : maak('span', 'slot', t('Word eerst derde op parcours {0}', i)));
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
  kiezen(soort = this.soort) {
    this.soort = soort;
    this.sluit();
    this.lijst();
    this.open($('#racekies'));
    const L = [...$('#ck_lijst').querySelectorAll('button:enabled')];
    L.at(-1).focus();
  }
  begin() {
    document.body.classList.add('racet');
    document.body.classList.toggle('kindrace', this.kind);
    zet($('#ck_gas'), t(this.tik ? 'Houd je vinger op het scherm' : 'Houd de spatiebalk ingedrukt'));
    this.los = 9;
    $('#racestand').hidden = false;
  }
  /** elk beeld: race = het spel uit race.js, gas = er wordt in de kinderstand gas gegeven */
  toon(race, dt = 0, gas = false) {
    // laat een kind los, dan staat er groot wat het moet doen
    this.los = gas ? 0 : this.los + dt;
    $('#ck_gas').hidden = !this.kind || this.los < 0.8;
    zet($('#ck_plaats'), `${race.plaats}/${race.L.length + 1}`);
    zet($('#ck_ronde'), race.ronden > 1 ? t('Ronde {0} van {1}', Math.min(race.ronde, race.ronden), race.ronden) : '');
    if (race.lucht)
      zet($('#ck_ronde'), t('Ring {0} van {1}', Math.min(race.R.i + 1, race.R.ringen.length), race.R.ringen.length));
    $('#ck_ronde').hidden = race.ronden < 2 && !race.lucht;
    // voor de start zegt je plaats nog niets
    $('#ck_plaats').hidden = !!race.samen && race.fase === 'aftellen';
    if (race.samen && race.tel === null) {
      zet($('#ck_ronde'), t('Wacht op de anderen, {0} van {1} klaar', ...race.samen.opkomst()));
      $('#ck_ronde').hidden = false;
    }
    zet($('#ck_tijd'), tijd(race.tijd + (race.straf || 0)));
  }
  eind() {
    document.body.classList.remove('racet', 'kindrace');
    $('#ck_gas').hidden = true;
    $('#racestand').hidden = true;
  }
  uitslag(u) {
    this.u = u;
    if (u.samen) return this.samenUitslag(u);
    $('#cu_samen').hidden = true;
    $('#cu_ster').hidden = false;
    // tijden uit de kinderstand tellen niet mee voor je eigen beste tijden
    const { kind } = this,
      oud = !kind && this.beste[u.n],
      record = !!oud && u.tijd < oud.tijd;
    this.n = u.n;
    if (!kind) {
      this.beste[u.n] = {
        plaats: Math.min(u.plaats, oud?.plaats ?? 9),
        tijd: Math.min(u.tijd, oud?.tijd ?? Infinity),
      };
      this.bewaar.zet('race', this.beste);
    }
    $('#cu_kop').textContent = u.plaats === 1 ? t('Gewonnen!') : t('{0} geworden', plaatsNaam(u.plaats));
    $('#cu_ster').textContent = '★'.repeat(u.sterren) + '☆'.repeat(3 - u.sterren);
    $('#cu_ster').setAttribute('aria-label', t('{0} van 3 sterren', u.sterren));
    $('#cu_tijd').textContent = tijd(u.tijd);
    const na = this.na(u.n),
      verder = this.mag(na);
    $('#cu_uitleg').textContent = [
      u.gemist > 0 && t('Ringen gemist: {0}.', u.gemist),
      u.ronde && t('Snelste ronde: {0}.', tijd(u.ronde)),
      record && t('Een nieuw record!'),
      u.geld && t('Je verdient €{0}.', u.geld),
      !verder && na !== undefined && t('Word minstens derde om verder te gaan.'),
    ]
      .filter(Boolean)
      .join(' ');
    $('#cu_verder').hidden = !verder;
    this.open($('#raceuit'));
    (verder && u.plaats <= 3 ? $('#cu_verder') : $('#cu_weer')).focus();
  }
  /** na een race via internet: wie er binnen is, en wie nog onderweg. Je beste tijden blijven die van je eigen races */
  samenUitslag(u) {
    this.n = u.n;
    $('#cu_ster').hidden = $('#cu_verder').hidden = true;
    $('#cu_samen').hidden = false;
    $('#cu_tijd').textContent = tijd(u.tijd);
    $('#cu_uitleg').textContent = [
      u.gemist > 0 && t('Ringen gemist: {0}.', u.gemist),
      u.geld && t('Je verdient €{0}.', u.geld),
    ]
      .filter(Boolean)
      .join(' ');
    this.stand(u.wie());
    this.open($('#raceuit'));
    $('#cu_weer').focus();
  }
  /** rijen = [{ naam, kleur, tijd, klaar, ik }], de snelste eerst */
  stand(rijen) {
    const plaats = rijen.findIndex((r) => r.ik) + 1;
    zet($('#cu_kop'), plaats === 1 ? t('Gewonnen!') : t('{0} geworden', plaatsNaam(plaats || 1)));
    samenLijst($('#cu_samen'), rijen, (r) => (r.klaar ? tijd(r.tijd) : t('Nog onderweg')));
  }
  /** elk beeld: wie na jou binnenkomt, schuift erbij */
  bij() {
    if (this.u?.samen && $('#raceuit').open) this.stand(this.u.wie());
  }
}
