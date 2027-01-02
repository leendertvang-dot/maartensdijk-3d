// Loonwerk in het spel: het venster met klussen van boeren in de buurt, de tellers van de machines, en de uitbetaling. Het
// rekenwerk staat in loonwerk.js; je naar het werk brengen en de volgende stap doet missiewerk.js.
import { Dorpsvenster, tekst } from './dorpsvenster.js';
import { Loonwerk } from './loonwerk.js';
import { NODIG } from './akkerklus.js';
import { bedrag } from './saldobalk.js';
import { getal, t } from './taal.js';
import { TREKKERNAMEN } from './trekkerkeuze.js';
import { veldnaam } from './velden.js';

const OVER = 180, // zo veel vierkante meter moet er meer liggen dan de boer vraagt: het laatste stukje gaat vanzelf
  PER_BAAL = 90, // vierkante meter rij voor een baal, ruim genomen
  TREDE = ['Beginner', 'Loonwerker', 'Vakman', 'Eigen loonbedrijf'],
  KLANT = ['Melkveehouder', 'Paardenhouder', 'Schapenhouder', 'Boer met vleeskoeien', 'Akkerbouwer', 'Geitenhouder'],
  // eerst de vraag, dan de naam van de klus
  TEKST = {
    maaier: [() => t('Gras maaien'), (n) => t('Het gras staat hoog genoeg. Maai je {0} m² voor me?', n)],
    hark: [() => t('Gras harken'), (n) => t('Het gras is droog. Leg {0} m² op rijen.', n)],
    pers: [() => t('Balen persen'), (n) => t('De rijen liggen klaar. Pers er {0} balen van.', n)],
    balen: [() => t('Balen binnenhalen'), (n) => t('Er komt regen aan. Breng {0} balen naar de groene schuur.', n)],
    kipper: [() => t('Gras kiepen'), () => t('Kiep een volle bak gras op het weiland.')],
    gelekipper: [
      () => t('Maïs rijden'),
      () => t('Mijn vaste chauffeur is ziek. Breng een vracht maïs naar de kuilplaat.'),
    ],
    hakselaar: [() => t('Maïs hakselen'), (n) => t('Mijn maïs is rijp. Haal er {0} m² af met de hakselaar.', n)],
    opraapwagen: [() => t('Gras inkuilen'), () => t('Breng een volle opraapwagen gras naar de kuilplaat.')],
    giertank: [() => t('Land bemesten'), (n) => t('Mijn mestkelder zit vol. Bemest {0} m² grasland.', n)],
    voeren: [() => t('Koeien voeren'), () => t('Ik moet een dag weg. Geef jij mijn koeien voer?')],
    ploeg: [() => t('Akker ploegen'), (n) => t('De stoppel moet eronder. Ploeg {0} m² van de akker.', n)],
    kopeg: [() => t('Zaaibed maken'), (n) => t('De grond is te grof. Eg {0} m² fijn.', n)],
    zaaier: [() => t('Maïs zaaien'), (n) => t('Het zaaibed ligt klaar. Zaai {0} m² maïs.', n)],
  };

export class Loonklus extends Dorpsvenster {
  /**
   * app = { M, BK, VK, AK, PR, open, bewaar, melding, beeld(soort) = het tekentje, volg() = kaartje in beeld,
   * mag() = heb je een trekker, anders de shop, begin(soort) = breng me erheen, stap(soort) = { zin, naar } }
   */
  constructor(app) {
    super(app.open);
    this.app = app;
    this.d.id = 'loonwerk';
    this.L = new Loonwerk(app.bewaar.lees('loonwerk', null));
  }
  /** de teller van een machine, sinds je binnenkwam */
  teller(soort) {
    const { BK, VK, AK } = this.app,
      akker = NODIG.indexOf(soort);
    if (soort === 'voeren') return VK.rondes;
    if (akker >= 0) return AK.tuigen?.[akker].gemaaid ?? 0;
    if (soort === 'hakselaar') return BK.GK?.mais?.gehakseld ?? 0;
    return BK.EK.klaar ? BK.EK.stand()[soort] || 0 : 0;
  }
  /** past dit werk ruim op een land waar nog zo veel (0 tot 1) te doen is? */
  past = (land, rest, hoeveel) => rest * land.breed * land.lang - OVER > hoeveel;
  /** ligt er nu genoeg werk, en is de machine er? */
  kan = (soort, hoeveel) => {
    const { M, BK, VK, AK } = this.app,
      { EK, TK, B } = BK,
      stap = NODIG.indexOf(soort);
    if (soort === 'voeren') return !!VK.klaar;
    if (stap >= 0) {
      const goed = ({ akker }) => akker.stap === stap && this.past(akker, akker.genoeg - akker.deel(stap + 1), hoeveel);
      return AK.klaar ? AK.velden.filter((v) => v !== AK.maisland && goed(v)).map((v) => v.id || '') : false;
    }
    if (soort === 'hakselaar') {
      const { mais } = BK.GK || {};
      if (!mais || !AK.klaar) return false;
      const L = AK.velden.filter((v) => v.id && v.akker.stap === 4 && this.past(v.akker, v.akker.deel(3), hoeveel));
      return [...L.map((v) => v.id), ...(mais.veld.deel < 0.3 ? [''] : [])];
    }
    if (!EK.klaar || !EK.machine(soort)) return false;
    if (soort === 'balen') return B.L.filter((b) => b.waar === 'ligt' && !b.laag && !B.thuis(b)).length > hoeveel;
    if (soort === 'giertank') return !TK.land.nietNu(M.jaar, M.nat) && this.past(TK.land, 1 - TK.land.deel, hoeveel);
    const werk = {
      maaier: (l) => l.hoog > hoeveel * 1.3,
      hark: (l) => l.gemaaid > hoeveel * 1.3 && l.hooi > 5000,
      pers: (l) => l.rij > hoeveel * PER_BAAL,
      opraapwagen: (l) => l.rij > 250,
    }[soort];
    if (!werk) return true;
    // met een wagen gras rijd je naar de kuilplaat, dus dat is op het land van de boerderij
    const L = soort === 'opraapwagen' ? M.weilanden.lijst.slice(0, 1) : M.weilanden.lijst;
    return L.filter((l) => werk(l.tel())).map((l) => l.id || '');
  };
  /** ben je op het veld van deze klus? */
  hier({ soort, veld }) {
    const { M, AK } = this.app;
    if (!veld) return true;
    if (soort === 'hakselaar') return AK.oogstveld?.id === veld;
    return (NODIG.includes(soort) ? AK.veld : M.weiland).id === veld;
  }
  /** deze klus aannemen en erheen */
  neem(k) {
    const { L, app } = this;
    if (!app.mag()) return;
    if (k !== L.klus) L.begin(k, this.teller(k.soort));
    app.volg();
    app.begin(k.soort, k.veld);
  }
  /** meteen een klus van een van deze soorten, het liefst op het veld van een ander. Is er geen, dan de lijst */
  kies(soorten) {
    const { L } = this,
      past = (elders) => (soort, hoeveel) => {
        const waar = soorten.includes(soort) && this.kan(soort, hoeveel);
        return elders && Array.isArray(waar) ? waar.filter(Boolean) : waar;
      };
    if (L.klus && !soorten.includes(L.klus.soort)) L.stop();
    const k = L.klus || L.aanbod(past(true))[0] || L.aanbod(past(false))[0];
    if (k) this.neem(k);
    else this.menu();
  }
  /** het venster: de klus waar je mee bezig bent, of drie om uit te kiezen */
  menu() {
    const { L } = this,
      d = this.toon(t('Loonwerk')),
      trede = tekst(d, 'p', null, 'trede');
    tekst(trede, 'b', t(TREDE[L.trede]));
    trede.append(
      ': ' +
        (L.gedaan === 1 ? t('1 klus gedaan') : t('{0} klussen gedaan', L.gedaan)) +
        `, ${L.sterren} ★` +
        (L.nog ? ', ' + t('nog {0} ★ voor een hoger tarief', L.nog) : ''),
    );
    const ul = (lijst) => {
      const u = tekst(d, 'ul', null, 'missielijst');
      lijst.forEach((k) => this.regel(u, k));
    };
    if (L.klus) {
      tekst(d, 'p', t('Hier ben je mee bezig. Maak hem af, of geef hem terug.'));
      return ul([L.klus]);
    }
    const lijst = L.aanbod(this.kan);
    tekst(
      d,
      'p',
      lijst.length
        ? t('Boeren in de buurt zoeken hulp. Hoe sneller je klaar bent, hoe meer sterren en geld.')
        : t('De machines worden nog klaargezet. Probeer het zo nog een keer.'),
    );
    ul(lijst);
  }
  regel(ul, k) {
    const { L, app } = this,
      bezig = k === L.klus,
      [naam, vraag] = TEKST[k.soort],
      li = tekst(ul, 'li'),
      n = getal(k.hoeveel);
    li.dataset.klus = k.soort;
    li.classList.toggle('volgt', bezig);
    li.insertAdjacentHTML('beforeend', '<i class="beeld">' + app.beeld(k.soort) + '</i>');
    const v = tekst(li, 'div');
    tekst(v, 'b', naam());
    tekst(v, 'small', t(KLANT[k.klant]) + ': “' + vraag(n) + '”');
    if (k.veld) tekst(v, 'small', t('Waar: {0}', veldnaam(k.veld)), 'waar');
    if (bezig) {
      const b = tekst(v, 'u');
      tekst(b, 'u').style.width = (k.klaar / k.hoeveel) * 100 + '%';
    }
    const r = tekst(li, 'div', null, 'rechts');
    if (!app.PR.sandbox) tekst(r, 'strong', bedrag(k.loon) + ' – ' + bedrag(Math.round((k.loon * 1.5) / 5) * 5));
    tekst(r, 'button', t(bezig ? 'Ga verder' : 'Aannemen')).onclick = () => {
      this.d.close();
      this.neem(k);
    };
    if (!bezig) return;
    const terug = tekst(r, 'button', t('Teruggeven'), 'licht');
    terug.onclick = () => {
      L.stop();
      this.bewaar();
      this.menu();
    };
  }
  bewaar() {
    this.app.bewaar.zet('loonwerk', this.L.schrijf());
  }
  /** voor het kaartje in beeld */
  stap() {
    const { klus } = this.L;
    if (!klus) return { zin: t('Kies een klus van een boer.') };
    const s = Math.ceil(this.L.over),
      tijd = s ? `★★★ ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : '★'.repeat(this.L.uitslag);
    return {
      ...this.app.stap(klus.soort, klus.veld),
      naam: TEKST[klus.soort][0](),
      stap: [klus.klaar, klus.hoeveel],
      tijd,
    };
  }
  tik(dt) {
    const { L, app } = this;
    if (!L.klus) return;
    const af = L.tik(dt, this.teller(L.klus.soort), this.hier(L.klus));
    if (!af) return;
    this.bewaar();
    const geld = app.PR.sandbox ? 0 : app.PR.loonwerk(af.geld, L.trede);
    app.melding(
      `${'★'.repeat(af.sterren)}${'☆'.repeat(3 - af.sterren)} ` +
        t('{0} is klaar. De boer is blij met je.', TEKST[af.klus.soort][0]()) +
        (geld ? ` +${bedrag(geld)}` : '') +
        (af.omhoog ? ' ' + t('Je bent nu: {0}. Je tarief gaat omhoog.', t(TREDE[L.trede])) : '') +
        (af.omhoog && L.trede === 2 ? ' ' + t('Vrijgespeeld: {0}.', t(TREKKERNAMEN.vierwieler)) : ''),
      7000,
    );
  }
}
