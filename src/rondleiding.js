// Rondleiding langs acht plekken, te voet of als rondvlucht. Alleen openbare feiten, elk met een bron.
import { t } from './taal.js';

const M_ = 'https://www.onlinemuseumdebilt.nl/',
  P_ = 'https://onlinemuseumdebilt.nl/wp-content/uploads/';
// plek: naam uit plekken.json; lucht: x, y (noord), straal van de cirkel, vlieghoogte, hoogte waar de camera naar kijkt
export const HALTES = [
  {
    naam: 'Een dijk door het veen',
    plek: 'De laan',
    lucht: [58, 3, 62, 34, 6],
    tekst:
      'De Dorpsweg begon als dijk, bij het ontginnen van het veen. Het kapittel van de Dom in Utrecht noemde hem naar zijn beschermheilige: de Sint Maartensdijk. Zo kwam het dorp aan zijn naam.',
    bron: [['Online Museum De Bilt', P_ + 'Fietsroute-kernen-De-Bilt-en-Noorderpark.pdf']],
  },
  {
    naam: 'Boerderijen aan de weg',
    plek: 'Boerderij',
    lucht: [-50, 24, 50, 27, 5],
    tekst:
      'Langs de Dorpsweg staan boerderijen en huizen uit de achttiende, negentiende en twintigste eeuw. De meeste boerderijen zijn langhuizen: het woonhuis en de stal liggen in elkaars verlengde.',
    bron: [['Online Museum De Bilt', P_ + 'Fietsroute-kernen-De-Bilt-en-Noorderpark.pdf']],
  },
  {
    naam: 'Het laatste veen',
    plek: 'Weilanden',
    lucht: [-624, 262, 84, 42, 2],
    tekst:
      'In 1463 werd besloten ook het veen tussen Maartensdijk en Hollandsche Rading te ontginnen. In de zestiende eeuw stopte dat bij de grens tussen Utrecht en Holland. De lange sloten zijn er nog.',
    bron: [['Online Museum De Bilt', P_ + 'Een-kwart-eeuw-nieuwe-gemeente-De-Bilt.pdf']],
  },
  {
    naam: 'De Dorpskerk',
    plek: 'Dorpskerk',
    lucht: [-952, -3, 58, 33, 14],
    tekst:
      'Het koor is het oudste deel, uit de vijftiende eeuw. De toren kwam er rond 1500 bij, het schip in de zestiende eeuw. De kerk is een rijksmonument.',
    bron: [['Rijksmonumentenregister', 'https://monumentenregister.cultureelerfgoed.nl/monumenten/26494']],
  },
  {
    naam: 'Snelweg en spoor',
    plek: 'Viaduct A27',
    lucht: [-1096, 4, 78, 38, 6],
    tekst:
      'Aan deze kant liggen de A27 en het spoor tussen Utrecht en Hilversum naast elkaar. De trein rijdt hier sinds 1874. Tot 1934 had Maartensdijk een eigen station.',
    bron: [['Online Museum De Bilt', M_ + 'station-maartensdijk/']],
  },
  {
    naam: 'De Vierstee',
    plek: 'De Vierstee',
    lucht: [-780, -132, 62, 30, 5],
    tekst: 'Het dorpshuis, met ruimte voor sport en cultuur. Prinses Beatrix opende De Vierstee op 28 oktober 1978.',
    bron: [['Online Museum De Bilt', P_ + 'Fotodossier-Maartensdijk-verandert-1945-1984.pdf']],
  },
  {
    naam: 'De Sint-Maartenskerk',
    plek: 'Sint-Maartenskerk',
    lucht: [-772, -288, 50, 28, 6],
    tekst:
      'Deze katholieke kerk werd ingewijd op 11 november 1966, de dag van Sint Maarten. Van boven zie je de vorm goed: het grondvlak is een vijfhoek.',
    bron: [['Online Museum De Bilt', M_ + 'een-sint-maartenskerk-in-maartensdijk/']],
  },
  {
    naam: 'Het Maertensplein',
    plek: 'Maertensplein',
    lucht: [-567, -264, 66, 34, 8],
    tekst:
      'Hier lag een kwekerij, midden in het dorp. In de jaren negentig maakte die plaats voor winkels en woningen. Maartensdijk was tot 2001 een eigen gemeente en hoort sindsdien bij De Bilt.',
    bron: [
      ['Online Museum De Bilt', M_ + 'het-dorp-maartensdijk-1945-1994-ii-groei-en-verandering-de-voorzieningen/'],
      ['overzicht van het dorp', M_ + 'overzicht-maartensdijk/'],
    ],
  },
];

export class Rondleiding {
  /** app: spring(plek), vlieg(doel) en opEind(); vak: het bord op het scherm */
  constructor(vak, app) {
    this.vak = vak;
    this.app = app;
    this.soort = null; // 'lopend' of 'vlucht'
    this.i = 0;
    this.t = 0;
    const $ = (s) => vak.querySelector(s);
    this.e = {
      nr: $('.nr'),
      naam: $('h2'),
      tekst: $('.tekst'),
      bron: $('.bron'),
      terug: $('.terug'),
      verder: $('.verder'),
      stop: $('.stop'),
      balk: $('.tijd i'),
    };
    this.e.terug.onclick = () => this.ga(this.i - 1);
    this.e.verder.onclick = () => this.ga(this.i + 1);
    this.e.stop.onclick = () => this.stop();
  }
  get aan() {
    return !!this.soort;
  }
  begin(soort, i = 0) {
    this.soort = soort;
    this.vak.hidden = false;
    document.body.classList.add('rondleiding');
    this.ga(i, true);
  }
  ga(i, eerste) {
    if (i >= HALTES.length) return this.stop(true);
    this.i = Math.max(0, i);
    this.t = 0;
    this.toon();
    const h = HALTES[this.i];
    if (this.soort === 'vlucht') this.app.vlieg(h, eerste);
    else this.app.spring(h);
  }
  toon() {
    if (!this.aan) return;
    const h = HALTES[this.i],
      { e } = this;
    e.nr.textContent = t('{0} van {1}', this.i + 1, HALTES.length);
    e.naam.textContent = t(h.naam);
    e.tekst.textContent = t(h.tekst);
    e.bron.replaceChildren(
      t('Bron:') + ' ',
      ...h.bron.flatMap(([naam, href], i) => {
        const a = document.createElement('a');
        Object.assign(a, { href, target: '_blank', rel: 'noopener', textContent: t(naam) });
        return i ? [', ', a] : [a];
      }),
    );
    e.terug.disabled = !this.i;
    e.verder.firstElementChild.textContent = t(this.i === HALTES.length - 1 ? 'Klaar' : 'Volgende');
    this.vak.classList.toggle('vlucht', this.soort === 'vlucht');
  }
  stop(eind) {
    if (!this.aan) return;
    const was = this.soort;
    this.soort = null;
    this.vak.hidden = true;
    document.body.classList.remove('rondleiding');
    this.app.opEind(was, eind);
  }
  /** rondvlucht: na genoeg leestijd en minstens een stuk cirkelen vanzelf door naar de volgende plek */
  tik(dt, heli) {
    if (this.soort !== 'vlucht') return;
    if (!heli?.doel) {
      this.e.balk.style.scale = '0 1';
      return;
    }
    if (heli.cirkelt) this.t += dt;
    const nodig = Math.max(11, HALTES[this.i].tekst.length / 15);
    this.e.balk.style.scale = `${Math.min(1, this.t / nodig)} 1`;
    if (this.t > nodig) this.ga(this.i + 1);
  }
}
