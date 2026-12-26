// In de cabine stappen en weer uit: knoopt machinist.js, cabine.js, het geluid, de knoppen en de vensters aan elkaar.
// Doet zich voor als een gebouw waar je in zit, zie HZ in app.js.
import { Cabine, klok, OOG } from './cabine.js';
import { Machinist, RITTEN } from './machinist.js';
import { t } from './taal.js';

const $ = (s) => document.querySelector(s),
  BUITEN = [-34, 13.5, 0], // camera buiten: achter de neus, boven de portalen
  BLIK = [-0.11, -0.26], // zo ver kijk je omlaag, binnen en buiten
  ster = (n) => '★'.repeat(n) + '☆'.repeat(3 - n);

export class Machinistbezoek {
  /** op = zie huizenAan in app.js; hier ook gebruikt: trein(), open(venster), uitVoertuig(), bewaar, verdien(uitslag) */
  constructor(M, S, G, op) {
    Object.assign(this, { M, S, G, op, naam: '', trein: true });
    this.beste = op.bewaar.lees('trein', {});
    this.K = { opStoel: () => this.oog };
    this.oog = { x: 0, y: 0, z: 0 };
    this.buiten = false;
    $('#tr_fluit').onclick = () => this.fluit();
    $('#tr_camera').onclick = () => this.camera();
    $('#tr_stop').onclick = () => this.naarBuiten();
    $('#tn_verder').onclick = () => this.verder();
    $('#tn_uit').onclick = () => this.naarBuiten();
    $('#tn_weer').onclick = () => this.begin(this.rit.n);
    $('#tn_ander').onclick = () => this.begin(1 - this.rit.n);
    // sluiten met Escape: dan rijd je gewoon verder
    $('#treinuit').addEventListener('close', () => this.verder());
  }
  get binnen() {
    return !!this.rit?.aan;
  }
  get zit() {
    return this.binnen;
  }
  /** op een perron kun je ook instappen */
  kan() {
    const { S, op } = this,
      T = op.trein();
    return !this.binnen && T?.aan && op.vrij() && op.rustig() && Math.abs(S.z + 2200) < 300 && !!T.perron.op(S.x, S.z);
  }
  doe() {
    if (!this.kan()) return false;
    this.kiezen();
    return true;
  }
  /** het venster met de twee ritten */
  kiezen() {
    const T = this.op.trein();
    if (!T?.aan) return this.op.melding(t('Zet eerst Verkeer, vogels en eenden aan.'), 3600);
    $('#tk_lijst').replaceChildren(
      ...RITTEN.map((r, n) => {
        const li = document.createElement('li'),
          b = document.createElement('button'),
          naam = document.createElement('span'),
          s = document.createElement('span');
        naam.className = 'naam';
        naam.textContent = t(r.naam);
        s.className = 'ster';
        s.textContent = ster(this.beste[n] || 0);
        s.setAttribute('role', 'img');
        s.setAttribute('aria-label', t('{0} van 3 sterren', this.beste[n] || 0));
        b.append(naam, s);
        b.onclick = () => this.begin(n);
        li.append(b);
        return li;
      }),
    );
    this.op.open($('#treinkies'));
    $('#tk_lijst button').focus();
  }
  begin(n) {
    const { M, S, op } = this,
      T = op.trein();
    this.herbegin = true;
    for (const d of ['#treinkies', '#treinuit']) if ($(d).open) $(d).close();
    this.herbegin = false;
    if (!this.binnen) {
      if (!op.uitVoertuig()) return;
      this.terug = { x: S.x, z: S.z, kijk: S.kijk };
    }
    this.rit ||= new Machinist(T);
    try {
      this.cabine ||= new Cabine(M, 20);
    } catch (e) {
      // zonder cabine kijk je van buiten mee
      console.error(e);
      this.buiten = true;
    }
    this.rit.begin(n);
    T.tik(0);
    const k = this.rit.t.bak[0];
    op.deur({ x: k.x, z: k.z, kijk: k.kijk }, false);
    this.kijk = k.kijk;
    document.body.classList.add('treint');
    $('#treinstand').hidden = false;
    op.knop.hidden = true;
    this.beeld();
    this.plaats(0);
    this.G.zet && this.fluit(true);
    op.melding(
      this.duim
        ? t('Schuif links omhoog voor gas en omlaag om te remmen. Stop bij het blauwe bord met de 4.')
        : t('W is gas, S is remmen. Begin op tijd met remmen, en stop bij het blauwe bord met de 4.'),
      7500,
    );
  }
  get duim() {
    return matchMedia('(pointer: coarse)').matches;
  }
  beeld() {
    const { t: trein } = this.rit;
    trein.binnen = !this.buiten;
    if (this.cabine) this.cabine.g.visible = !this.buiten;
    this.S.hoogte = BLIK[+this.buiten];
    this.M.belVers = true;
  }
  camera() {
    if (!this.binnen || !this.cabine) return;
    this.buiten = !this.buiten;
    this.beeld();
    this.op.melding(this.buiten ? t('Van buiten') : t('In de cabine'), 1500);
  }
  fluit(kort) {
    if (!this.binnen || kort) return;
    const { x, z } = this.rit.t;
    this.G.fluit(x, z);
  }
  /** toetsen die nu alleen voor de trein zijn; geeft of het er een was */
  toets(code) {
    if (!this.binnen) return false;
    if (code === 'KeyC') this.camera();
    else if (code === 'KeyT') this.fluit();
    else if (code === 'KeyQ') this.naarBuiten();
    else return ['KeyR', 'KeyX', 'KeyH', 'KeyJ', 'KeyK', 'KeyF', 'KeyE', 'KeyZ', 'KeyI', 'KeyV', 'KeyB'].includes(code);
    return true;
  }
  verder() {
    if (this.herbegin || !this.binnen) return;
    if ($('#treinuit').open) return $('#treinuit').close();
    this.rit.verder();
  }
  /** meteen weg, zonder verplaatsen: ook als je via de kaart weggaat */
  uit() {
    if (!this.binnen) return;
    this.rit.stop();
    if (this.cabine) this.cabine.g.visible = false;
    if ($('#treinuit').open) $('#treinuit').close();
    document.body.classList.remove('treint');
    $('#treinstand').hidden = true;
    this.naam = '';
    this.M.belVers = true;
  }
  /** staat de trein bij het perron, dan stap je daar uit; anders sta je weer waar je instapte */
  naarBuiten() {
    if (!this.binnen) return;
    const { t: trein, p } = this.rit,
      s = trein.s - 4,
      bij = trein.v < 0.5 && s > p.s0 && s < p.s1 - 1,
      u = bij && p.l.op(s, 3.2, {});
    this.uit();
    this.op.deur(bij ? { x: u.x, z: u.z, kijk: Math.atan2(u.dx, u.dz) } : this.terug, false);
  }
  /** wat je met de hendel doet: toetsen, duim of controller */
  invoer() {
    const { S, rit } = this,
      T = S.t,
      p = S.pad,
      y = (T.v || 0) - (T.a || 0) - S.joy[1] - (p?.ly || 0) + (p?.rt || 0) - (p?.lt || 0),
      dicht = !!$('dialog[open]');
    rit.in.gas = dicht ? 0 : Math.min(1, Math.max(0, y));
    rit.in.rem = dicht ? 0 : Math.min(1, Math.max(0, -y));
    rit.in.nood = T.op && !dicht ? 1 : 0;
  }
  tik(dt) {
    const { op, S } = this;
    if (!this.binnen) {
      const mag = this.kan();
      if (op.knop.hidden === !!mag) op.knop.hidden = !mag;
      return;
    }
    // het verkeer is uitgezet: dan is er ook geen trein meer
    if (!op.trein().aan) return this.naarBuiten();
    this.invoer();
    const wat = this.rit.tik(dt);
    this.plaats(dt);
    if (S.pad?.rx || S.pad?.ry) {
      S.kijk -= S.pad.rx * dt * 2;
      S.hoogte = Math.max(-1.2, Math.min(1.2, S.hoogte - S.pad.ry * dt * 1.5));
    }
    if (wat === 'kort')
      op.melding(t('Nog niet bij het perron. Rijd nog {0} meter door.', Math.round(this.rit.over)), 3600);
    else if (wat === 'eind') op.melding(t('Hier houdt het spoor op. Druk op Uitstappen.'), 6000);
    else if (wat) this.uitslag(wat);
    this.stand();
  }
  /** jij en de cabine schuiven mee met de voorste bak */
  plaats(dt) {
    const { rit, S, oog, cabine } = this,
      { t: trein } = rit,
      k = trein.bak[0],
      [a, y, o] = this.buiten ? BUITEN : OOG,
      vx = -Math.sin(k.kijk),
      vz = -Math.cos(k.kijk);
    oog.x = k.x + vx * a - vz * o;
    oog.z = k.z + vz * a + vx * o;
    oog.y = y;
    // de trein neemt je hoofd mee door de bocht
    S.kijk += Math.atan2(Math.sin(k.kijk - this.kijk), Math.cos(k.kijk - this.kijk));
    this.kijk = k.kijk;
    S.x = oog.x;
    S.z = oog.z;
    S.h = 0;
    const doel = rit.fase === 'rijdt';
    cabine?.zet(
      k,
      trein.nr,
      { v: trein.v, hendel: rit.hendel, over: doel ? Math.max(0, rit.over) : null, rest: rit.rijtijd - rit.tijd },
      dt,
    );
  }
  stand() {
    const { rit } = this,
      doel = rit.fase === 'rijdt',
      zet = (q, w) => q.textContent !== w && (q.textContent = w),
      ver = $('#tr_ver'),
      over = Math.max(0, rit.over),
      haast = doel && rit.nodig > 0.8 && rit.over < 1400 && rit.t.v > 1;
    zet($('#tr_snel'), t('{0} km/u', Math.round(rit.t.v * 3.6)));
    ver.hidden = $('#tr_tijd').hidden = !doel;
    if (!doel) return;
    zet(
      ver,
      haast
        ? t('Rem! {0} m', Math.round(over))
        : over > 995
          ? t('{0} km', (over / 1000).toFixed(1).replace('.', ','))
          : t('{0} m', Math.round(over)),
    );
    ver.classList.toggle('haast', haast);
    const rest = rit.rijtijd - rit.tijd;
    zet($('#tr_tijd'), rest < 0 ? '+' + klok(-rest) : klok(rest));
    $('#tr_tijd').classList.toggle('haast', rest < 0);
  }
  uitslag(wat) {
    const { rit, op } = this,
      u = rit.uitslag;
    if (wat === 'voorbij')
      return op.melding(t('Voorbij het perron! Rijd verder, of stap uit en probeer het nog eens.'), 6000);
    this.G.deur?.();
    const oud = this.beste[u.n] || 0;
    if (u.sterren > oud) {
      this.beste[u.n] = u.sterren;
      op.bewaar.zet('trein', this.beste);
    }
    const geld = op.verdien(u);
    $('#tn_kop').textContent = [t('Aangekomen'), t('Goed gereden!'), t('Perfect gestopt!')][u.sterren - 1];
    $('#tn_ster').textContent = ster(u.sterren);
    $('#tn_ster').setAttribute('aria-label', t('{0} van 3 sterren', u.sterren));
    const m = Math.abs(u.over).toFixed(1).replace('.', ',');
    $('#tn_uitleg').textContent = [
      u.over >= 0 ? t('Je stond {0} meter voor het bord.', m) : t('Je stond {0} meter voorbij het bord.', m),
      !u.precies && t('Binnen 4 meter is een ster waard.'),
      u.optijd ? t('Je was op tijd.') : t('Je was {0} seconden te laat.', Math.ceil(u.tijd - rit.rijtijd)),
      geld && t('Je verdient €{0}.', geld),
    ]
      .filter(Boolean)
      .join(' ');
    $('#tn_ander').textContent = t(RITTEN[1 - u.n].naam);
    op.open($('#treinuit'));
    $('#tn_ander').focus();
  }
}
