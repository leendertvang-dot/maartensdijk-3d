import { Motor, STAND } from './motor.js';
import { Speler } from './speler.js';
import { Geluid } from './geluid.js';
import { Rit } from './rit.js';
import { LAAGSTE } from './parachute.js';
import { STANDEN } from './camera.js';
import { EigenFiets } from './eigenfiets.js';
import { Balenklus, HULP as BALENHULP } from './balenklus.js';
import { TempoScherm, HULP as TEMPOHULP } from './temposcherm.js';
import { KaartLand } from './kaartland.js';
import { Leven } from './leven.js';
import { Voetbal } from './voetbal.js';
import { Wedstrijd } from './wedstrijd.js';
import { Spelers } from './spelers.js';
import { Ringen, LEVELS } from './ringen.js';
import { RingBeeld } from './ringbeeld.js';
import { RingScherm } from './ringscherm.js';
import { Race, RACEAUTO, RACETREKKER } from './race.js';
import { VORMEN } from './boer.js';
import { LUCHTBANEN, Luchtrace } from './luchtrace.js';
import { BANEN } from './racebaan.js';
import { RaceBeeld, Vlam } from './racebeeld.js';
import { Bandenrook } from './bandenrook.js';
import { Voorladen } from './voorladen.js';
import { RaceScherm, plaatsNaam, tijd as raceTijd } from './racescherm.js';
import { SPORT } from './auto.js';
import { laadWegen } from './weg.js';
import { Foto } from './foto.js';
import { Pad } from './pad.js';
import { inStappen, LANGSTE } from './stappen.js';
import { Helm } from './helm.js';
import { Rondleiding } from './rondleiding.js';
import { Land } from './land.js';
import { Landbeeld } from './landbeeld.js';
import { Trailer } from './trailer.js';
import { Kerk } from './kerk.js';
import { KerkBeeld } from './kerkbeeld.js';
import { Dorpswegje } from './dorpswegje.js';
import { Erfvloer } from './erfvloer.js';
import { Koffiehuis } from './koffiehuis.js';
import { Schuurbezoek } from './schuurbezoek.js';
import { Klasbezoek } from './klasbezoek.js';
import { Sporthalbezoek } from './sporthalbezoek.js';
import { Brandweerbezoek } from './brandweerbezoek.js';
import { Maartenbezoek } from './maartenbezoek.js';
import { Grapbezoek } from './grapbezoek.js';
import { OrgelScherm } from './orgelscherm.js';
import { frequentie } from './orgel.js';
import { Samenspel } from './samenspel.js';
import { FASE, RINGEN } from './samenrace.js';
import { Neerslag } from './neerslag.js';
import { Meekijker, Spil, VOETBAL, ploegen } from './samenbal.js';
import { SamenScherm } from './samenscherm.js';
import { geheugen, klaar, kleiner, terug } from './soepel.js';
import { KLEUREN, leesCode } from './samen.js';
import { Meting, STAND_NAAM } from './meting.js';
import { t, getal, bijTaal, zetTaal } from './taal.js';
import { zetLiggend } from './liggend.js';
import { Progressie, VOERTUIGEN } from './progressie.js';
const $ = (s) => document.querySelector(s),
  doek = $('#doek'),
  body = document.body,
  tik = matchMedia('(pointer:coarse)').matches,
  rustig = matchMedia('(prefers-reduced-motion:reduce)').matches;
const graad = Math.PI / 180,
  bewaar = {
    lees(k, d) {
      try {
        const v = localStorage.getItem('md_' + k);
        return v === null ? d : JSON.parse(v);
      } catch {
        return d;
      }
    },
    zet(k, v) {
      try {
        localStorage.setItem('md_' + k, JSON.stringify(v));
      } catch {}
    },
  };
const gekozen = bewaar.lees('kw', null); // wat de speler zelf koos, anders niets
let M,
  S,
  P,
  G = new Geluid(),
  staat = 'laden',
  kwal = gekozen ?? 'auto',
  // op de computer begint wie nog niets koos op de hoogste stand
  hoogste = gekozen === null && !tik,
  plek = null,
  meldT = 0,
  R, // auto, trekker, helikopter, F-35, Chinook en parachute
  V, // verkeer, vogels en eenden
  VB, // voetbalveld
  BK, // balen halen met de trekker
  PR, // geld, missies en eigen voertuigen
  TS, // snelheidsregeling van de auto
  SP, // de spelers in beeld, pas geladen bij de eerste wedstrijd
  W = null, // de wedstrijd die bezig is
  BAL = null, // een wedstrijd via internet: { tel(), baas, spil }, met spil bij wie uitnodigde
  RG, // ringenspel met de F-35
  RS, // en zijn vensters
  RC, // de race die je kiest: een van RACE
  RACE = {}, // weg en lucht
  RZ, // en zijn vensters
  VL, // vlammen van de turbo
  BR, // rook en sporen van de banden
  VO, // zet het parcours alvast klaar op de videokaart
  F, // fotostand
  RL, // rondleiding
  LB, // het land van de boerderij
  TR, // de film
  rest = null, // belofte dat de rest van het dorp er staat
  OS, // het klavier van het orgel
  MT, // snelheid meten
  SM, // samen spelen via internet
  SV, // en het venster daarvan
  pad = null; // standen van de spelcontroller, als die er is
bijTaal(() => {
  $('#hulp').innerHTML = t(
    tik
      ? 'Links slepen om te lopen, verder slepen om te rennen. Rechts slepen om rond te kijken.'
      : '<kbd>W A S D</kbd> of pijltjes om te lopen, muis om rond te kijken, <kbd>Shift</kbd> rennen. <kbd>F</kbd> fiets, <kbd>R</kbd> auto, <kbd>X</kbd> trekker, <kbd>H</kbd> helikopter, <kbd>J</kbd> F-35, <kbd>I</kbd> ringenspel, <kbd>K</kbd> Chinook, <kbd>V</kbd> voetbal, <kbd>M</kbd> kaart, <kbd>P</kbd> foto.',
  );
});
function fout(tekst) {
  $('#looptekst').textContent = t('Opnieuw proberen');
  const b = $('#loop');
  b.disabled = false;
  b.onclick = () => location.reload();
  $('.uitleg').textContent = tekst;
  $('.laadlijn').hidden = true;
}
function melding(tekst, ms = 3200) {
  const m = $('#melding');
  m.textContent = tekst;
  m.classList.add('aan');
  clearTimeout(meldT);
  meldT = setTimeout(() => m.classList.remove('aan'), ms);
}
function maat() {
  if (M?.s) M.maat(innerWidth, innerHeight, Math.min(devicePixelRatio || 1, 3));
}
function magVoertuig(soort) {
  if (!PR || PR.eigen(soort) || PR.leenbaar(soort)) return true;
  melding(t('Dit voertuig staat nog in de shop. Verdien geld met missies en koop het daar.'), 4200);
  toonShop();
  if (!$('dialog[open]')) openVenster($('#shop'));
  return false;
}
function toonShop() {
  const vak = $('#shoplijst');
  if (!vak || !PR) return;
  vak.replaceChildren();
  for (const [soort, v] of Object.entries(VOERTUIGEN)) {
    const b = document.createElement('button');
    b.className = 'shopitem';
    b.disabled = PR.eigen(soort) || PR.geld < v.prijs;
    b.innerHTML = `<b>${t(v.naam)}</b><span>${PR.eigen(soort) ? t('In bezit') : t('€{0}', v.prijs)}</span>`;
    b.onclick = () => {
      if (PR.koop(soort)) {
        melding(t('{0} gekocht.', v.naam), 2600);
        toonShop();
        voertuigKnoppen();
      }
    };
    vak.append(b);
  }
  $('#shopgeld').textContent = t('Saldo: €{0}', PR.geld);
}
function voertuigKnoppen() {
  const fiets = $('#k_fiets');
  if (fiets && PR) fiets.title = PR.eigen('fiets') ? t('Fiets (F)') : t('Fiets kopen in de shop');
}
function stand(n) {
  M.kwaliteit(n);
  maat();
  meet.reset();
}
/** de stand waarmee je begint bij deze keuze */
const beginStand = () => (kwal !== 'auto' ? kwal : (lukte.lees() ?? (hoogste ? 'ultra' : tik ? 'laag' : 'midden')));
// ---- automatische kwaliteit ----
const lukte = geheugen(bewaar), // wat deze computer de vorige keer aankon
  wissel = (n) => {
    stand(n);
    lukte.zet(n);
  };
const meet = {
  t: [],
  slot: 0,
  wacht: 0,
  hoger: true,
  reset() {
    this.t.length = 0;
    this.wacht = performance.now() + 1200;
  },
  voeg(dt, nu) {
    if (nu < this.wacht || document.hidden) return;
    this.t.push(dt);
    if (!klaar(this.t, M.stand)) return;
    const s = [...this.t].sort((a, b) => a - b),
      m = s[s.length >> 1],
      z = s[Math.floor(s.length * 0.86)];
    this.t.length = 0;
    this.ms = m;
    const el = $('#meting');
    if (el)
      el.textContent = t(
        'Nu: {0} beelden per seconde op {1}, stand {2}, rekent {3}%.',
        Math.round(1000 / m),
        `${M.b} × ${M.h}`,
        t(STAND_NAAM[M.stand]),
        Math.round(M.B.schaal * 100),
      );
    if (kwal !== 'auto') return;
    // eerst de berekende resolutie laten meebewegen (onzichtbaar door het optellen), pas daarna de stand
    const r = ['laag', 'midden', 'hoog', 'ultra'],
      i = r.indexOf(M.stand),
      B = M.B,
      top = M.s.in;
    if (M.stand === 'ultra' && m > 24) {
      // zeer hoog is vooral zwaar in driehoeken, daar helpt een lagere resolutie niet: meteen terug
      this.hoger = false;
      this.slot = 0;
      wissel(terug(m));
    } else if (m > 24) {
      const bodem = m > 34 ? 0.46 : 0.56;
      if (B.schaal > bodem) B.schaal = kleiner(B.schaal, m, bodem);
      else if (i > 0 && m > 42) {
        this.hoger = false;
        wissel(r[i - 1]);
      }
      this.slot = 0;
      this.wacht = nu + 500;
    } else if (m < 17.6 && z < 21) {
      if (++this.slot >= 2) {
        this.slot = 0;
        if (B.schaal < top - 0.01) B.schaal = Math.min(top, B.schaal * 1.07);
        else if (this.hoger && i < 2 && !(tik && i > 0)) wissel(r[i + 1]);
        this.wacht = nu + 500;
      }
    } else this.slot = 0;
  },
};
// ---- lopen, springen ----
const WACHT = 9000; // zo lang wacht een sprong hooguit op zijn stuk van het dorp, in ms
let sprong = 0; // nummer van de laatste sprong
function spring(p, vlot) {
  const nr = ++sprong;
  const w = $('#waas');
  w.classList.add('snel');
  w.classList.remove('weg');
  ringStop();
  raceStop();
  setTimeout(
    () => {
      kerkUit();
      if (R?.v) R.breng(p.x, -p.y);
      else {
        const w = M.dek?.wegplek(p.x, -p.y, undefined, -p.k * graad);
        if (w && M.buitenRand(p.x, -p.y)) S.zet(...w);
        else S.zet(p.x, -p.y, -p.k * graad);
      }
      M.belVers = true;
      const toon = () => {
        // intussen alweer ergens anders heen gesprongen
        if (nr !== sprong) return;
        sprong++;
        M.belVers = true;
        w.classList.add('weg');
        setTimeout(() => w.classList.remove('snel'), 300);
        if (p.naam) melding(p.naam, 1800);
      };
      const { x, z } = R?.v || S;
      if (M.compleet || M.staatEr(x, z)) return toon();
      // vlak na de start is dit stuk er soms nog niet; duurt het te lang, dan toch maar kijken
      M.eerst(x, z).then(toon);
      setTimeout(toon, WACHT);
    },
    vlot ? 0 : 190,
  );
}
/** aan het eind van de A27 rijd je aan de andere kant weer terug, met dezelfde vaart */
let keert = false;
function keerOm() {
  const v = R.v,
    q = v || S;
  if (keert || v?.lucht || !M.dek?.keer(q.x, q.z, q.h)) return;
  keert = true;
  const w = $('#waas');
  w.classList.add('snel');
  w.classList.remove('weg');
  setTimeout(() => {
    const p = R.v === v && M.dek.keer(q.x, q.z, q.h);
    if (p) {
      const vaart = v?.v;
      v ? v.neerzetten(...p) : S.zet(...p);
      if (v) {
        v.v = vaart;
        R.R.begin(v);
      }
      M.belVers = true;
      melding(t('Hier houdt de A27 op. Je rijdt nu terug.'), 3000);
    }
    w.classList.add('weg');
    setTimeout(() => w.classList.remove('snel'), 300);
    keert = false;
  }, 190);
}
/** hoe: niets is lopen, anders 'auto', 'trekker', 'heli', 'f35', 'chinook', 'voetbal', 'ringen' of 'rond' (rondvlucht) */
function begin(p, metMuis, hoe) {
  if (hoe && ['auto', 'trekker', 'heli', 'f35', 'chinook'].includes(hoe) && !magVoertuig(hoe)) return;
  zetLiggend();
  staat = 'lopen';
  body.classList.remove('start');
  $('#begin').hidden = true;
  $('#spel').hidden = false;
  S.aan = true;
  geluid(bewaar.lees('geluid', true));
  spring(p);
  doek.focus();
  if (!tik && metMuis && !['rond', 'voetbal', 'ringen', 'race'].includes(hoe)) {
    try {
      doek.requestPointerLock()?.catch?.(() => {});
    } catch {}
    if (!hoe)
      setTimeout(() => melding(t('Beweeg de muis om rond te kijken. Met Esc krijg je de muis terug.'), 5200), 1500);
  }
  if (hoe)
    setTimeout(
      () =>
        hoe === 'rond'
          ? RL.begin('vlucht')
          : hoe === 'gids'
            ? RL.begin('lopend')
            : hoe === 'voetbal'
              ? wedstrijd()
              : hoe === 'ringen'
                ? ringspel()
                : hoe === 'race'
                  ? racen()
                  : rijd(hoe),
      220,
    );
}
// ---- auto en helikopter ----
const HULP = {
  auto: tik
    ? [
        ['Links slepen', 'gas, rem en sturen'],
        ['Rechts slepen', 'rondkijken'],
        ['Bliksem', 'turbo'],
        ['Camera', 'andere stand'],
      ]
    : [
        ['W S', 'gas en rem'],
        ['A D', 'sturen'],
        ['Spatie', 'handrem en driften'],
        ['Shift', 'turbo'],
        ['C', 'andere camera'],
        ['Muis', 'rondkijken, wiel zoomt'],
        ['Z', 'race'],
        ['T', 'toeteren'],
        ['R', 'uitstappen'],
      ],
  autoPad: [
    ['RT LT', 'gas en rem'],
    ['Linker stick', 'sturen'],
    ['B', 'handrem en driften'],
    ['A', 'turbo'],
    ['X', 'toeteren'],
    ['Y', 'andere camera'],
    ['Kruisje rechts', 'race'],
    ['Kruisje links', 'uitstappen'],
  ],
  heliPad: [
    ['RT LT', 'omhoog en omlaag'],
    ['Linker stick', 'vooruit en draaien'],
    ['LB RB', 'opzij'],
    ['Y', 'andere camera'],
    ['Kruisje omhoog', 'landen en uitstappen'],
  ],
  heli: tik
    ? [
        ['Pijlen', 'omhoog en omlaag'],
        ['Links slepen', 'vooruit en draaien'],
        ['Rechts slepen', 'rondkijken'],
        ['Camera', 'andere stand'],
      ]
    : [
        ['Spatie', 'omhoog'],
        ['Shift', 'omlaag'],
        ['W S', 'vooruit en achteruit'],
        ['A D', 'draaien'],
        ['Q E', 'opzij'],
        ['C', 'andere camera'],
        ['H', 'landen en uitstappen'],
      ],
};
const alleenAuto = ['turbo', 'race'],
  zonderRace = (L) => L.filter(([, w]) => !alleenAuto.includes(w));
HULP.trekker = tik
  ? [...zonderRace(HULP.auto), ['Wagen', 'balenwagen aankoppelen'], ['Pijltjes', 'andere trekker']]
  : [
      ...zonderRace(HULP.auto).slice(0, -1),
      ['B', 'balenwagen aankoppelen'],
      ['Y', 'andere trekker'],
      ['X', 'uitstappen'],
    ];
HULP.trekkerPad = [...zonderRace(HULP.autoPad), ['Kruisje rechts', 'balenwagen aankoppelen'], ['LB', 'andere trekker']];
HULP.balen = BALENHULP[tik ? 'tik' : 'toetsen'];
HULP.balenPad = BALENHULP.pad;
HULP.auto = TEMPOHULP[tik ? 'tik' : 'toetsen'];
HULP.autoPad = TEMPOHULP.pad;
HULP.chinook = tik
  ? [...HULP.heli.slice(0, -1), ['Parachute', 'eruit springen']]
  : [...HULP.heli.slice(0, -1), ['O', 'eruit springen'], ['K', 'landen en uitstappen']];
HULP.chinookPad = [...HULP.heliPad, ['B', 'eruit springen']];
HULP.parachute = tik
  ? [
      ['Parachute', 'parachute openen'],
      ['Links slepen', 'sturen en vaart maken'],
      ['Naar achteren slepen', 'remmen, vlak voor de grond'],
      ['Rechts slepen', 'rondkijken'],
    ]
  : [
      ['Spatie', 'parachute openen'],
      ['A D', 'sturen'],
      ['W', 'sneller'],
      ['S', 'remmen, vlak voor de grond'],
      ['C', 'andere camera'],
    ];
HULP.parachutePad = [
  ['B', 'parachute openen'],
  ['Linker stick', 'sturen en vaart maken'],
  ['Naar achteren', 'remmen, vlak voor de grond'],
  ['Y', 'andere camera'],
];
HULP.f35 = tik
  ? [
      ['Pijlen', 'omhoog en omlaag'],
      ['Links slepen', 'gas, rem en sturen'],
      ['Helemaal naar voren', 'naverbrander'],
      ['Ster', 'flares'],
      ['Berg', 'laag over de daken scheren'],
      ...HULP.heli.slice(2),
    ]
  : [
      ['Spatie', 'omhoog'],
      ['Shift', 'omlaag'],
      ['W S', 'gas en rem'],
      ['W vasthouden', 'naverbrander'],
      ['A D', 'draaien'],
      ['L', 'laag over de daken scheren'],
      ['T', 'flares'],
      ['C', 'andere camera'],
      ['I', 'ringenspel'],
      ['J', 'landen en uitstappen'],
    ];
HULP.f35Pad = [
  ['RT LT', 'omhoog en omlaag'],
  ['Linker stick', 'gas, rem en sturen'],
  ['Helemaal naar voren', 'naverbrander'],
  ['X', 'flares'],
  ['B', 'laag over de daken scheren'],
  ['Y', 'andere camera'],
  ['Kruisje rechts', 'ringenspel'],
  ['Kruisje omhoog', 'landen en uitstappen'],
];
HULP.voetbal = tik
  ? [
      ['Links slepen', 'rennen, en mikken tijdens het schieten'],
      ['Bal', 'schieten, langer is hoger en harder'],
      ['Bal zonder balbezit', 'sliding'],
      ['Pijl', 'overspelen of van speler wisselen'],
      ['Boog', 'hoge voorzet, dan met de bal koppen'],
      ['Draai', 'schijnbeweging'],
    ]
  : [
      ['W A S D', 'rennen, en mikken tijdens het schieten'],
      ['X', 'passen, en afpakken zonder bal'],
      ['C', 'schieten, langer is hoger en harder'],
      ['C bij een hoge bal', 'koppen'],
      ['C zonder bal', 'sliding'],
      ['Z', 'sprinten, steekpass en krul'],
      ['E', 'van speler wisselen'],
      ['Q', 'hoge voorzet'],
      ['F', 'schijnbeweging'],
      ['V', 'wedstrijd stoppen'],
    ];
HULP.voetbalPad = [
  ['Linker stick', 'rennen over het veld'],
  ['RT', 'sprinten, steekpass en krul'],
  ['A', 'schieten, langer is hoger en harder'],
  ['A bij een hoge bal', 'koppen'],
  ['A zonder bal', 'sliding'],
  ['B', 'overspelen of van speler wisselen'],
  ['X', 'hoge voorzet'],
  ['Y', 'schijnbeweging'],
  ['Start', 'wedstrijd stoppen'],
];
HULP.samen = [
  ['Blauw', 'W A S D, Z, C, X, Q, F'],
  ['Rood', 'pijlen, rechter Shift, Enter, punt, komma, streep'],
  ['Of Rood', 'met een spelcontroller'],
  ['Volgorde', 'rennen, sprinten, schieten, overspelen, voorzet, schijnbeweging'],
];
HULP.samenPad = HULP.samen;
let hulpT = 0;
function rijhulp(soort) {
  const h = $('#rijhulp');
  clearTimeout(hulpT);
  h.hidden = !soort;
  if (!soort) return;
  h.replaceChildren(
    ...HULP[soort + (pad ? 'Pad' : '')].map(([k, w]) => {
      const p = document.createElement('p'),
        b = document.createElement('kbd');
      b.textContent = t(k);
      p.append(b, ' ' + t(w));
      return p;
    }),
  );
  hulpT = setTimeout(() => (h.hidden = true), 14000);
}
function toonRit() {
  const s = R?.v?.soort,
    lucht = !!R?.v?.lucht;
  $('#k_auto').setAttribute('aria-pressed', s === 'auto');
  $('#k_trekker').setAttribute('aria-pressed', s === 'trekker');
  $('#k_heli').setAttribute('aria-pressed', s === 'heli');
  $('#k_f35').setAttribute('aria-pressed', s === 'f35');
  $('#k_chinook').setAttribute('aria-pressed', s === 'chinook');
  $('#k_camera').hidden = !s && !S?.fiets;
  $('#k_ringen').hidden = s !== 'f35';
  $('#k_race').hidden = $('#d_turbo').hidden = $('#m_turbovak').hidden = s !== 'auto';
  // de F-35 heeft zijn eigen meters, in de helm
  $('#meter').hidden = !s || s === 'f35';
  $('#d_vorm').hidden = s !== 'trekker' || !!RC?.aan;
  $('#d_flare').hidden = $('#d_laag').hidden = s !== 'f35';
  body.classList.toggle('straalt', s === 'f35');
  $('#m_hoogvak').hidden = !lucht;
  if (s) $('#schop').hidden = true;
  $('#duim').hidden = !s || !tik;
  $('#d_op').hidden = $('#d_neer').hidden = !lucht || s === 'parachute';
  springKnop();
  $('#d_hand').hidden = $('#d_toet').hidden = !s || lucht;
  body.classList.toggle('rijdt', !!s);
  BK?.toon();
  TS?.toon();
  if (!W) rijhulp(BK?.hangt ? 'balen' : s);
}
/** de knop om te springen en het doek te openen */
function springKnop() {
  const v = R?.v,
    val = v?.fase === 'val',
    k = $('#d_spring');
  k.hidden = v?.soort !== 'chinook' && !val;
  k.setAttribute('aria-label', t(val ? 'Parachute openen' : 'Springen met parachute'));
}
/** uit de Chinook springen, en daarna het doek open; geeft of dat hier iets betekent */
function parachute() {
  const v = R?.v;
  if (F?.aan) return false;
  if (R?.wacht) return true; // de laadklep gaat al open
  if (!['chinook', 'parachute'].includes(v?.soort)) return false;
  if (v.soort === 'parachute') v.trek();
  else springUit();
  return true;
}
async function springUit() {
  R.wacht = true;
  try {
    const nee = await R.spring();
    if (nee === 'niet') return;
    if (nee) {
      const tekst =
        nee === 'laag'
          ? t('Stijg eerst op tot {0} meter boven de grond, dan kun je springen.', LAAGSTE)
          : t('Hier houdt het land op. Vlieg eerst terug, dan kun je springen.');
      return melding(tekst, 3600);
    }
    RL.stop();
    waas();
    M.belVers = true;
    toonRit();
    melding(
      t(
        pad
          ? 'Je springt! Met B gaat je parachute open.'
          : tik
            ? 'Je springt! Tik op de parachute om hem te openen.'
            : 'Je springt! Met de spatiebalk gaat je parachute open.',
      ),
      4200,
    );
  } catch (e) {
    console.error(e);
    melding(t('Het laden is mislukt. Controleer je internetverbinding en probeer het opnieuw.'), 4500);
  } finally {
    R.wacht = false;
  }
}
async function rijd(soort) {
  if (staat !== 'lopen' || R.wacht || kerkEerst()) return;
  if (!magVoertuig(soort)) return;
  ringStop();
  raceStop();
  if (R.v) {
    const zelfde = R.v.soort === soort,
      r = R.stapUit();
    if (r === 'landt') {
      RL.stop();
      return melding(t('Hij landt zelf. Nog een keer drukken: meteen op de grond.'), 4200);
    }
    if (r === 'terug') {
      RL.stop();
      return melding(
        t('Hier houdt het land op. Hij vliegt terug en landt. Nog een keer drukken: meteen daarheen.'),
        5200,
      );
    }
    if (r === 'hangt') return melding(t('Land eerst met je parachute.'), 2600);
    if (r === 'buiten') return melding(t('Hier kun je niet uitstappen. Vlieg eerst terug.'), 3600);
    if (r === 'remt' || zelfde) return;
  }
  RL.stop();
  const v = await stapIn(soort);
  if (v && !v.lucht) BK.ingestapt();
  if (!v?.lucht) return;
  if (soort === 'f35')
    return melding(
      t(
        pad
          ? 'De motor start. Houd daarna RT vast om op te stijgen, en geef dan gas met de linker stick.'
          : tik
            ? 'De motor start. Houd daarna de pijl omhoog vast, en geef dan gas door links omhoog te slepen.'
            : 'De motor start. Houd daarna de spatiebalk vast om op te stijgen, en geef dan gas met W.',
      ),
      7500,
    );
  melding(
    t(
      pad
        ? 'De rotor komt op toeren. Houd daarna RT vast om op te stijgen.'
        : tik
          ? 'De rotor komt op toeren. Houd daarna de pijl omhoog vast.'
          : 'De rotor komt op toeren. Houd daarna de spatiebalk vast om op te stijgen.',
    ),
    6500,
  );
}
const komt = (soort) =>
  ({
    auto: t('De auto komt eraan'),
    trekker: t('De trekker komt eraan'),
    heli: t('De helikopter komt eraan'),
    f35: t('De F-35 komt eraan'),
    chinook: t('De Chinook komt eraan'),
  })[soort];
/** overstappen op de andere trekker, op dezelfde plek; je keuze blijft bewaard */
async function wisselTrekker() {
  const { v } = R;
  if (v?.soort !== 'trekker' || R.wacht || RC?.aan) return;
  if (BK.hangt) return melding(t('Koppel eerst de wagen af.'), 2600);
  if (Math.abs(v.v) > 0.8) return melding(t('Zet de trekker eerst stil.'), 2000);
  const vorm = v.vorm === 'groot' ? 'klein' : 'groot';
  R.wacht = true;
  try {
    if (!(await R.wissel(vorm))) return melding(t('Hier is te weinig ruimte. Rijd een stukje verder.'), 2600);
    bewaar.zet('trekker', vorm);
    R.R.begin(v);
    waas();
    M.belVers = true;
    melding(t(vorm === 'groot' ? 'De grote trekker' : 'De oude trekker'), 1800);
  } catch (e) {
    console.error(e);
    melding(t('Het laden is mislukt. Controleer je internetverbinding en probeer het opnieuw.'), 4500);
  } finally {
    R.wacht = false;
  }
}
$('#d_vorm').onclick = wisselTrekker;
async function stapIn(soort) {
  if (S.fiets) fiets(false);
  R.wacht = true;
  const w = setTimeout(() => melding(komt(soort), 20000), 250);
  try {
    const v = await R.neem(soort);
    clearTimeout(w);
    if (!v) {
      melding(t('Hier is geen plek. Loop een stukje verder en probeer het opnieuw.'), 3600);
      return null;
    }
    $('#melding').classList.remove('aan');
    waas();
    S.stop();
    doek.focus();
    M.belVers = true;
    toonRit();
    return v;
  } catch (e) {
    clearTimeout(w);
    console.error(e);
    melding(t('Het laden is mislukt. Controleer je internetverbinding en probeer het opnieuw.'), 4500);
    return null;
  } finally {
    R.wacht = false;
  }
}
// ---- rondleiding ----
async function vlieg(h, eerste) {
  const [x, y, r, hoog, top] = h.lucht;
  let v = R.v;
  if (v?.soort !== 'heli') {
    if (v) R.klaar();
    v = await stapIn('heli');
    if (!v || !RL.aan) return;
  }
  v.landt = null;
  R.uit = false;
  if (eerste && v.staat) {
    // de rondvlucht begint in de lucht, op een aanloopje van de eerste plek
    const d = Math.hypot(S.x - x, S.z + y),
      a = d > 60 ? Math.min(170, d) / d : 0;
    a ? R.breng(x + (S.x - x) * a, -y + (S.z + y) * a) : R.breng(x + 150, -y - 40);
    R.v.kijk = Math.atan2(v.x - x, v.z + y);
    R.R.begin(v);
    M.belVers = true;
  }
  v.doel = { x, z: -y, r, h: hoog, top };
}
function rondleiding(soort) {
  if (kaart.open) kaart.close();
  ringStop();
  raceStop();
  $('#melding').classList.remove('aan');
  if (staat === 'begin') return begin(P.plekken[0], false, soort === 'vlucht' ? 'rond' : 'gids');
  RL.stop();
  kerkUit();
  if (soort === 'lopend' && R.v) R.klaar();
  RL.begin(soort);
}
// ---- film ----
async function film() {
  if (staat !== 'begin') return;
  const b = $('#b_film'),
    s = b.querySelector('span');
  b.disabled = true;
  s.textContent = t('Even laden');
  await rest;
  // een voertuig dat niet laadt, komt gewoon niet in de film
  for (const v of ['heli', 'auto', 'f35', 'chinook']) await R.haal(v).catch(() => {});
  b.disabled = false;
  s.textContent = t('Film');
  // intussen kun je al zijn gaan lopen
  if (staat !== 'begin' || $('dialog[open]')) return;
  geluid(bewaar.lees('geluid', true));
  staat = 'film';
  $('#begin').hidden = true;
  TR.begin();
}
$('#b_film').onclick = film;
// ---- fotostand ----
function foto(a) {
  if (staat !== 'lopen' || a === F.aan || F.bezig || (a && kerkEerst())) return;
  body.classList.toggle('foto', a);
  $('#fotobalk').hidden = !a;
  S.stop();
  if (a) {
    // de muis los, anders kun je niet bij de knoppen
    F.slot = !!document.pointerLockElement;
    EF?.heel(true);
    document.exitPointerLock?.();
    F.begin();
    zoomBalk();
  } else {
    F.aan = false;
    M.belVers = true;
    EF?.heel(false);
    if (F.slot) doek.requestPointerLock()?.catch?.(() => {});
  }
  S.losseMuis = a;
  toonRit();
  doek.focus();
}
const zoomBalk = () => ($('#f_zoom').value = 100 * (1 - Math.log(F.fov / 12) / Math.log(88 / 12)));
async function maakFoto() {
  if (F.bezig) return;
  const k = $('#f_maak');
  k.disabled = true;
  k.textContent = t('Bezig');
  try {
    const b = await F.maak(tik);
    G.klik();
    maat();
    const n = await F.bewaar(b, M.naam(F.x, F.z));
    if (n) melding(t('Bewaard als {0}', n), 3600);
  } catch (e) {
    console.error(e);
    maat();
    melding(t('De foto is niet gelukt. Probeer het nog een keer.'), 4000);
  } finally {
    k.disabled = false;
    k.textContent = t('Bewaar foto');
    doek.focus();
  }
}
// ---- toeter en fietsbel ----
let toetTot = 0; // een korte druk duurt lang genoeg om de anderen te bereiken
function toeter(a) {
  if (a) toetTot = Infinity;
  else if (toetTot === Infinity) toetTot = performance.now() + 150;
  if (R?.v && !R.v.lucht) G.toeter(a);
  else {
    G.toeter(false);
    if (S.fiets && !R?.v) G.toeter(a, true);
  }
}
/** flares afschieten; geeft of je in de F-35 zit */
function flares() {
  if (R?.v?.soort !== 'f35' || F.aan) return false;
  if (!R.v.flares() && !R.v.salvo)
    melding(t(R.v.staat ? 'Eerst opstijgen' : 'De flares zijn op. Land om bij te vullen.'), 2200);
  return true;
}
/** laagvliegen aan of uit; geeft of je in de F-35 zit */
function scheer() {
  if (R?.v?.soort !== 'f35' || F.aan) return false;
  if (R.v.staat) melding(t('Eerst opstijgen'), 1600);
  else melding(t(R.v.scheer() ? 'Laagvliegen: hij volgt zelf de daken' : 'Laagvliegen uit'), 1800);
  return true;
}
let helm = null,
  alarmT = 0;
/** de meters in de helm van de F-35 */
function helmBij(dt) {
  const v = R?.v,
    aan = v?.soort === 'f35' && !F.aan && staat === 'lopen';
  $('#helm').hidden = !aan;
  if (!aan) return;
  helm ||= new Helm($('#helm'), M);
  helm.teken(v, ['cockpit', 'neus'].includes(R.R.stand.f35), RG.doel);
  $('#d_laag').setAttribute('aria-pressed', v.laag);
  alarmT = v.gevaar ? alarmT - dt : 0;
  if (v.gevaar && alarmT <= 0) {
    alarmT = 0.55;
    G.alarm();
  }
}
function camera(n, terug) {
  if (F.aan) return;
  if (S.fiets && EF && !R.v) {
    EF.achter = !EF.achter;
    melding(t(EF.achter ? 'Achter de fiets' : 'Door je eigen ogen'), 1600);
    M.belVers = true;
    return;
  }
  if (!R?.v) return;
  melding(t(R.camera(n, terug)), 1600);
  M.belVers = true;
}
function waas() {
  const w = $('#waas');
  w.classList.add('snel');
  w.classList.remove('weg');
  setTimeout(() => w.classList.add('weg'), 60);
  setTimeout(() => w.classList.remove('snel'), 360);
}
let EF = null, // je eigen fiets, geladen als je voor het eerst opstapt
  efLaadt = null;
function fiets(a) {
  if (a && kerkEerst()) return;
  if (a && R?.v) return rijd(R.v.soort);
  S.fiets = a;
  S.koers = S.kijk;
  S.vaart = 0;
  toonRit();
  if (!a) EF?.af();
  else if (EF) EF.op(S);
  else
    // lukt het laden niet, dan fiets je gewoon zonder hem te zien, en een volgende keer probeert hij het weer
    efLaadt ||= EigenFiets.laad(M)
      .then((f) => {
        EF = f;
        if (S.fiets) EF.op(S);
      })
      .catch((e) => console.warn('fiets niet geladen', e))
      .finally(() => (efLaadt = null));
  $('#k_fiets').setAttribute('aria-pressed', a);
  melding(t(a ? 'Je zit op de fiets' : 'Je loopt weer'), 1500);
}
function geluid(a) {
  if (a) G.start();
  G.zet(a);
  bewaar.zet('geluid', a);
  $('#k_geluid').setAttribute('aria-pressed', a);
}
function werkGeluidBij() {
  const c = M.cam.position,
    v = R?.v,
    { heli: h, f35: j, chinook: n, auto: a, trekker: b } = R?.vloot || {},
    binnen = KB.binnen || huis() || (v?.U.uBinnen.value && !F.aan) ? 1 : 0,
    leeft = V?.klaar && V.aan,
    q = leeft && V.dichtbij(c.x, c.z);
  G.tik({
    boom: M.groenheid(c.x, c.z),
    weg: Math.max(0, c.x + 1120),
    fiets: S.fiets && !v ? S.snelheid : 0,
    oor: { x: c.x, y: c.y, z: c.z, kijk: M.kijk },
    binnen,
    vaart: v && !F.aan ? v.snelheid : 0,
    heli: h?.g.visible && {
      toeren: h.toeren,
      kracht: 0.45 + 0.4 * h.in.h,
      slag: Math.min(1, Math.abs(h.rol) * 1.1 + Math.max(0, h.snelheid - 38) / 20),
      x: h.x,
      y: h.pos.y,
      z: h.z,
      zit: v === h && !F.aan,
      binnen,
    },
    f35: j?.g.visible && { ...j.klank, zit: v === j && !F.aan, binnen },
    chinook: n?.g.visible && { ...n.klank, zit: v === n && !F.aan, binnen },
    auto: a?.g.visible && {
      toeren: a.toeren,
      gas: a.in.gas,
      v: a.snelheid,
      slip: a.slip,
      los: a.ruig,
      x: a.x,
      z: a.z,
      zit: v === a && !F.aan,
      binnen,
    },
    trekker: b?.g.visible && b.motor ? { ...b.klank, zit: v === b && !F.aan, binnen } : leeft && V.verkeer.boer,
    anderen: anderen(),
    verkeer: q && { d: q.d, x: q.a.x, z: q.a.z, v: q.a.v },
    kraan: BK?.klank,
    trein: leeft && V.trein.dichtbij(c.x, c.z),
    bel: leeft && V.trein.overweg.rood && V.trein.overweg.m,
    plekken: V?.plekken,
    ganzen: leeft && V.vogels.ganzen(c),
  });
}
/** wie er met je meerijdt en geluid maakt: de andere spelers, en de tegenstanders in een race */
function anderen() {
  const L = SM?.aan ? SM.gasten.klank : [];
  if (RC?.aan && !RC.samen)
    RC.L.forEach((a, i) =>
      L.push({ id: 'r' + i, soort: RC.beeld?.soort, x: a.x, y: a.y, z: a.z, v: a.v, toeter: a.toetert > RC.tijd }),
    );
  return L;
}
function openVenster(d) {
  document.exitPointerLock?.();
  S.stop();
  toeter(false);
  if (S.fiets) werkGeluidBij();
  d.showModal();
}
function openMenu() {
  if (!$('dialog[open]')) openVenster($('#menu'));
}
// ---- samen spelen ----
function samen() {
  if (SV && !$('dialog[open]') && !W && !F.aan) SV.toon();
}
/** erheen, een paar meter ervoor zodat je niet in elkaar staat */
const naarSpeler = ({ id, x, z }) => {
  // de laatste plek die binnenkwam, niet die waar hij in beeld nog heen beweegt
  const s = SM.gasten.G.get(id)?.volger.rij.at(-1);
  if (s) [x, z] = [s[2], s[4]];
  if (!W && !kerkEerst()) spring({ x: x + 2.5, y: -z, k: 90 });
};
/** wie vanaf het startscherm meedoet, begint bij degene die de kamer maakte */
function volgMaker() {
  const s = SM.gasten.G.get(0)?.volger.rij.at(-1);
  if (!s || !SM.volg) return;
  SM.volg = false;
  // eerst is het gewone begin aan de beurt, dat duurt even
  if (s[0]) setTimeout(() => naarSpeler({ x: s[2], z: s[4] }), 260);
}
/** in een kamer heeft je eigen auto jouw kleur, want zo zien de anderen hem */
function autoKleur() {
  R.vloot.auto?.U.uLak.value.set(...KLEUREN[SM.aan ? SM.id : 0][2]);
}
// ---- de Dorpskerk en het orgel ----
const KB = new Kerk();
let kerkBeeld = null, // de binnenkant, gemaakt als je voor het eerst naar binnen gaat
  kerkGezien = false,
  HZ = [], // gebouwen waar je in kunt: elk met binnen, zit, doe, tik, uit en naarBuiten
  huis = () => HZ.find((h) => h.binnen);
/** binnen in de kerk kan dit niet; geeft of dat zo is */
function kerkEerst() {
  if (KB.binnen) melding(t('Loop eerst de kerk uit.'), 1800);
  if (huis()) melding(t('Loop eerst weer naar buiten.'), 1800);
  return KB.binnen || !!huis();
}
function kerkIn() {
  try {
    kerkBeeld ||= new KerkBeeld(M);
  } catch (e) {
    // lukt de binnenkant niet, dan blijft de deur gewoon dicht
    console.error(e);
    return;
  }
  if (S.fiets) fiets(false);
  KB.binnen = true;
  M.zaal = kerkBeeld;
  S.zaal = KB.vast;
  kerkDeur(true);
  body.classList.add('kerk');
  melding(t('De Dorpskerk van binnen. Voorin staat het orgel.'), 3600);
}
function kerkUit() {
  huisUit();
  if (!KB.binnen) return;
  orgelStop();
  KB.binnen = false;
  M.zaal = S.zaal = null;
  M.belVers = true;
  body.classList.remove('kerk');
  $('#k_orgel').hidden = true;
}
/** zet je vlak achter of voor de deur */
function kerkDeur(binnen) {
  const p = KB.bijDeur(binnen);
  waas();
  M.B.leeg = true;
  S.zet(p.x, p.z, p.kijk);
  S.hoogte = 0;
}
function kerkBij(dt) {
  if (OS.open) return OS.tik(dt);
  const w = KB.tik(S);
  if (w === 'in' && !R.wacht) kerkIn();
  else if (w === 'uit') {
    kerkUit();
    kerkDeur(false);
  }
  $('#k_orgel').hidden = !KB.bijOrgel(S.x, S.z);
  if (!kerkGezien && KB.dichtbij(S.x, S.z)) {
    kerkGezien = true;
    melding(t('Loop door de groene deur de kerk in.'), 4200);
  }
}
function orgelBegin() {
  if (staat !== 'lopen' || OS.open || !KB.bijOrgel(S.x, S.z)) return false;
  RL.stop();
  S.stop();
  document.exitPointerLock?.();
  $('#melding').classList.remove('aan');
  $('#k_orgel').hidden = true;
  body.classList.add('orgelt');
  if (G.c?.state === 'suspended') G.start();
  OS.begin();
  if (!G.aan) melding(t('Het geluid staat uit. Zet het bovenin aan om het orgel te horen.'), 5000);
  return true;
}
function orgelStop() {
  if (!OS?.open) return;
  OS.eind();
  body.classList.remove('orgelt');
  S.stop();
  doek.focus();
}
$('#k_orgel').onclick = orgelBegin;
// ---- op de koffie en de schuur in ----
function huizenAan() {
  const op = (knop) => ({
      knop,
      melding,
      vrij: () => staat === 'lopen' && !R.v && !R.wacht && !F.aan && !RL.aan && !W && !KB.binnen,
      fietsWeg: () => fiets(false),
      balen: () => (BK?.B?.beeld ? BK.B : null),
      deur(p, binnen) {
        waas();
        M.B.leeg = true;
        S.zet(p.x, p.z, p.kijk);
        body.classList.toggle('kerk', binnen);
      },
    }),
    erbij = (Huis, knop) => {
      HZ.push(new Huis(M, S, G, op(knop)));
      knop.onclick = () => {
        HZ.some((h) => h.doe());
        doek.focus();
      };
    };
  erbij(Koffiehuis, $('#k_koffie'));
  erbij(Schuurbezoek, $('#k_schuur'));
  erbij(Klasbezoek, $('#k_klas'));
  erbij(Sporthalbezoek, $('#k_sporthal'));
  erbij(Brandweerbezoek, $('#k_brandweer'));
  erbij(Maartenbezoek, $('#k_maarten'));
  erbij(Grapbezoek, $('#k_grap'));
}
function huisUit() {
  if (!huis()) return;
  huis().uit();
  body.classList.remove('kerk');
}
// ---- ringenspel ----
/** kies een level; dat kan overal, de F-35 komt vanzelf */
function ringspel() {
  raceStop();
  if (staat !== 'lopen' || F.aan || R.wacht || W || R.v?.soort === 'parachute' || $('dialog[open]') || kerkEerst())
    return;
  ringStop();
  RS.kiezen();
}
/** samen: ook de anderen in de kamer uitnodigen */
async function ringBegin(n, samen = false) {
  if (!samen) return ringNaar(n);
  SM.race.roep(SM.id, RINGEN + n, performance.now());
  await samenNaar(RINGEN + n);
}
async function ringNaar(n, samen = null) {
  RL.stop();
  if (R.v?.soort !== 'f35') {
    if (R.v) R.klaar();
    // in het open veld is er altijd plek om in te stappen
    const p = P.plekken.find((q) => q.naam === 'Weilanden');
    S.zet(p.x, -p.y, 0);
    if (!(await stapIn('f35'))) return;
  }
  // de anderen kunnen het intussen hebben afgezegd
  if (samen && !SM.race.bezig) return;
  R.uit = false;
  R.v.inLucht(RG.begin(n, (x, z) => M.hoogte(x, z), samen));
  R.R.begin(R.v);
  S.stop();
  waas();
  M.belVers = true;
  RS.begin();
  doek.focus();
}
function ringStop() {
  if (!RG?.aan) return;
  if (RG.samen) SM.race.stop();
  RG.stop();
  RS.eind();
}
/** een beeld van het ringenspel, nadat het toestel bewogen is */
function ringBij(dt) {
  RS.bij();
  if (!RG.aan) return;
  const { v } = R;
  if (v?.soort !== 'f35' || v.landt) return ringStop();
  RG.tik(dt, v.midden);
  if (RG.aan && RG.samen) {
    // tot de start vliegt iedereen even hard, naast elkaar
    if (RG.fase === 'aftellen') v.volg(RG.startplek);
    SM.race.ver(RG.punten);
  }
  if (RG.aan) RS.toon(RG);
}
// ---- race ----
const RACES = [...BANEN, ...LUCHTBANEN];
/** kies een parcours; dat kan overal, het voertuig komt vanzelf */
function racen() {
  if (staat !== 'lopen' || F.aan || R.wacht || W || R.v?.soort === 'parachute' || $('dialog[open]') || kerkEerst())
    return;
  ringStop();
  raceStop();
  RZ.kiezen(R.v?.soort || (S.fiets ? 'fiets' : undefined));
}
/** samen: ook de anderen in de kamer uitnodigen */
async function raceBegin(n, samen = false) {
  if (!samen) return raceNaar(n);
  SM.race.roep(SM.id, n, performance.now());
  await samenNaar(n);
}
/** naar de start van een race of ringenspel via internet; lukt dat niet, dan hoeven de anderen niet te wachten */
async function samenNaar(n) {
  const { race } = SM,
    ring = n >= RINGEN;
  if (n === VOETBAL) {
    const baas = race.ik[0];
    await wedstrijd('samen', { tel: () => race.tel(performance.now()), opkomst: () => race.opkomst, baas });
    return BAL?.baas === baas ? race.staat() : race.stop();
  }
  await (ring ? ringNaar : raceNaar)(ring ? n - RINGEN : n, {
    plek: (SM.id + n) % 6,
    tel: () => race.tel(performance.now()),
    opkomst: () => race.opkomst,
    plaats: () => `${race.uitslag.findIndex((a) => a.ik) + 1}/${race.uitslag.length}`,
    anderen: () =>
      race.anderen
        .filter((a) => a.fase >= FASE.klaar)
        .map((a) => {
          const g = SM.gasten.G.get(a.id);
          return { s: a.ver, klaar: a.tijd, x: g?.x ?? 1e6, z: g?.z ?? 1e6 };
        }),
  });
  if (ring ? RG.aan && RG.samen : RC.aan && RC.samen) race.staat();
  else race.stop();
}
/** wie er meedeed, op volgorde, voor de uitslag */
const raceRijen = () => {
  const L = SM.race.uitslag.map(({ id, fase, tijd, ver, ik }) => ({
    naam: KLEUREN[id][0],
    kleur: KLEUREN[id][1],
    klaar: fase === FASE.binnen,
    tijd,
    punten: ver,
    ik,
  }));
  // is de kamer dicht, dan blijft staan wat je het laatst wist
  return (raceRijen.laatst = L.length ? L : raceRijen.laatst || []);
};
/** in een open venster kun je alleen aan wat erin staat, dus dan gaat de uitnodiging daar naartoe */
function uitnodigingPlek() {
  const el = $('#uitnodiging'),
    waar = (!el.hidden && $('dialog[open]')) || $('#spel');
  if (el.parentNode !== waar) waar.append(el);
}
function nodigUit(id, n) {
  const wat = n === VOETBAL ? { naam: '' } : n >= RINGEN ? LEVELS[n - RINGEN] : RACES[n],
    mag = id !== null && !!wat;
  $('#uitnodiging').hidden = !mag;
  uitnodigingPlek();
  if (!mag) return;
  $('#un_tekst').textContent = t(
    n === VOETBAL ? '{0} wil tegen je voetballen' : n >= RINGEN ? '{0} wil ringen vliegen: {1}' : '{0} wil racen: {1}',
    t(KLEUREN[id][0]),
    t(wat.naam),
  );
  G.raceTel(2);
}
function uitnodiging(ja) {
  $('#uitnodiging').hidden = true;
  if (!ja) return SM.race.nee(SM.id, performance.now());
  // na afloop van een wedstrijd kan het wel
  const speelt = W && $('#einde').hidden;
  if (staat !== 'lopen' || F.aan || R.wacht || speelt || R.v?.soort === 'parachute' || kerkEerst()) {
    melding(t('Dat kan nu niet. Maak eerst af waar je mee bezig bent.'), 3000);
    $('#uitnodiging').hidden = !SM.race.vraag;
    return;
  }
  for (const d of document.querySelectorAll('dialog[open]')) d.close();
  ringStop();
  raceStop();
  const n = SM.race.ja(SM.id, performance.now());
  if (W && n !== null && n !== VOETBAL) wedstrijdStop();
  if (n !== null) samenNaar(n);
}
async function raceNaar(n, samen = null) {
  const wat = RACES[n],
    soort = wat.soort || 'auto',
    lucht = n >= BANEN.length;
  if (wat.a27 && !M.dek) return melding(t('De snelweg is nog aan het laden. Probeer het zo nog een keer.'), 3000);
  RL.stop();
  if (soort === 'fiets') {
    if (R.v) R.klaar();
    R.wegen ||= (await laadWegen(M)).wegen;
    if (!S.fiets) fiets(true);
  } else if (R.v?.soort !== soort) {
    if (R.v) R.klaar();
    // in het open veld is er altijd plek voor een helikopter
    const p = lucht ? P.plekken.find((q) => q.naam === 'Weilanden') : P.plekken[0];
    S.zet(p.x, -p.y, 0);
    if (!(await stapIn(soort))) return;
  }
  // de race kan intussen zijn afgezegd
  if (samen && !SM.race.bezig) return;
  if (soort === 'trekker') {
    // de balenwagen blijft achter, en de uitleg daarover hoeft nu niet
    BK.los();
    $('#melding').classList.remove('aan');
  }
  RC = lucht ? RACE.lucht : RACE.weg;
  const { v } = R,
    p = lucht ? RC.begin(n, wat, 3, samen) : RC.begin(n, R.wegen, soort === 'trekker' ? 4 : 5, samen);
  R.uit = false;
  TS.zet(false);
  if (lucht) v.inLucht(p);
  else {
    if (soort === 'auto') v.wat = { ...SPORT, ...RACEAUTO };
    if (soort === 'trekker') v.wat = { ...v.eigen, ...RACETREKKER };
    if (v) {
      v.turbo = 0.5;
      v.hulp = $('#ck_hulp input').checked ? (a) => RC.hulp(a) : null;
      v.leid = () => RC.leid();
      v.neerzetten(p.x, p.z, p.kijk, p.y);
    } else S.zet(p.x, p.z, p.kijk, p.y);
    R.wachten = S.wachten = true;
    M.schans = (x, z) => RC.schans(x, z);
    (VO ||= new Voorladen(M)).begin(RC.B.Q);
  }
  if (v) R.R.begin(v);
  if (V.klaar) V.verkeer.toon(false);
  S.stop();
  waas();
  M.belVers = true;
  $('#rijhulp').hidden = true;
  RZ.begin();
  RZ.toon(RC);
  doek.focus();
}
/** ruimt het parcours op en geeft de straten terug aan het verkeer */
function raceOp() {
  R.wachten = S.wachten = false;
  S.zuig = 1;
  RZ.eind();
  M.schans = null;
  M.B.vaart(0);
  TS.zet(true);
  if (R.vloot.auto) Object.assign(R.vloot.auto, { wat: SPORT, hulp: null, leid: null });
  if (R.vloot.trekker) Object.assign(R.vloot.trekker, { wat: R.vloot.trekker.eigen, hulp: null });
  if (V.klaar) V.verkeer.toon(V.aan);
}
function raceStop() {
  if (!RC?.aan) return;
  if (RC.samen) SM.race.stop();
  RC.stop();
  raceOp();
}
$('#ck_hulp input').checked = bewaar.lees('rijhulp', true);
$('#ck_hulp input').onchange = (e) => bewaar.zet('rijhulp', e.target.checked);
/** een beeld van de race, nadat je voertuig bewogen is */
function raceBij(dt) {
  VL?.tik(dt);
  BR?.tik(dt);
  RZ.bij();
  uitnodigingPlek();
  if (!RC.aan) return;
  const { v } = R,
    soort = RACES[RC.n].soort || 'auto';
  if (v ? v.soort !== soort : soort !== 'fiets' || !S.fiets) return raceStop();
  const telt = RC.fase === 'aftellen';
  if (telt) VO?.tik();
  else VO?.stop();
  if (RC.lucht) RC.tik(dt, v);
  else if (v) RC.tik(dt, { x: v.x, z: v.z, kijk: v.kijk, v: v.v, gas: v.in.gas, hoog: v.hop });
  else {
    RC.tik(dt, { x: S.x, z: S.z, kijk: S.koers, v: S.vaart, gas: S.trapt, hoog: 0 });
    S.zuig = RC.aan && RC.jij.zuig ? 1.14 : 1;
  }
  // in de lucht hang je tot de start aan een draadje, op de weg sta je stil
  if (telt && RC.aan && RC.lucht) v.volg(RC.startplek());
  R.wachten = S.wachten = RC.fase === 'aftellen' && !RC.lucht;
  // je voelt de vaart aan de randen van het beeld, en met turbo nog meer
  if (v?.wat?.soepel && RC.aan && !rustig)
    M.B.vaart(Math.min(0.55, Math.max(0, (v.snelheid - 22) / 60)) + v.druk * 0.45);
  if (RC.aan && RC.samen) SM.race.ver(RC.ver);
  if (RC.aan) RZ.toon(RC);
}
// ---- kaart ----
const kaart = $('#kaart'),
  kies = $('#kies');
const K = {
  s: 1,
  x: 0,
  y: 0,
  min: 0.2,
  /** breedte en hoogte van het dorp in meters, een beeldpunt van de kaart is een meter */
  get maat() {
    const [west, zuid, oost, noord] = M.I.rand;
    return [oost - west, noord - zuid];
  },
  /** waar je heen kunt: links, boven, rechts en onder op de kaart; 0,0 is de hoek van het dorp */
  get grens() {
    const [west, zuid, oost, noord] = M.land;
    return [...this.punt(west, noord), ...this.punt(oost, zuid)];
  },
  zet() {
    const v = $('.kaartvlak').getBoundingClientRect(),
      [x0, y0, x1, y1] = this.grens.map((q) => q * this.s),
      binnen = (p, a, b, maat) => (b - a < maat ? (maat - a - b) / 2 : Math.min(-a, Math.max(maat - b, p)));
    this.x = binnen(this.x, x0, x1, v.width);
    this.y = binnen(this.y, y0, y1, v.height);
    const b = $('#blad');
    b.style.transform = `translate(${this.x}px,${this.y}px) scale(${this.s})`;
    b.style.setProperty('--p', 1 / this.s);
    this.land?.schaal(this.s);
  },
  /** zover kun je uitzoomen: het land vult altijd het hele vak */
  ruimte(v) {
    const [x0, y0, x1, y1] = this.grens;
    this.min = Math.max(v.width / (x1 - x0), v.height / (y1 - y0));
  },
  pas() {
    const v = $('.kaartvlak').getBoundingClientRect(),
      [b, h] = this.maat;
    this.ruimte(v);
    this.s = Math.max(v.width / b, v.height / h);
    this.x = v.width / 2 - this.kx * this.s;
    this.y = v.height / 2 - this.ky * this.s;
    this.zet();
  },
  toon(x, y) {
    // Schuif de kaart pas mee als de stip of speld de rand bereikt.
    const v = $('.kaartvlak').getBoundingClientRect(),
      verschuiving = (p, min, max) => Math.max(min, Math.min(max, p)) - p;
    this.x += verschuiving(this.x + x * this.s, 32, v.width - 32);
    this.y += verschuiving(this.y + y * this.s, 40, v.height - 32);
    this.zet();
  },
  wijs(x, y) {
    const [west, , , noord] = M.I.rand,
      [x0, y0, x1, y1] = this.grens;
    this.kx = Math.max(x0 + 15, Math.min(x1 - 15, x));
    this.ky = Math.max(y0 + 15, Math.min(y1 - 15, y));
    kies.style.left = this.kx + 'px';
    kies.style.top = this.ky + 'px';
    const naam = M.naam(west + this.kx, this.ky - noord),
      dx = Math.round(west + this.kx - S.x),
      dy = Math.round(noord - this.ky + S.z);
    $('#kaartplek').textContent = [
      naam || t('Geen straatnaam'),
      dx && Math.abs(dx) + ' m ' + t(dx > 0 ? 'oost' : 'west'),
      dy && Math.abs(dy) + ' m ' + t(dy > 0 ? 'noord' : 'zuid'),
    ]
      .filter(Boolean)
      .join(' · ');
  },
  punt(x, y) {
    const r = M.I.rand;
    return [x - r[0], r[3] - y];
  },
  zoom(f, cx, cy) {
    const o = this.s;
    this.s = Math.max(this.min, Math.min(4, this.s * f));
    const k = this.s / o;
    this.x = cx - (cx - this.x) * k;
    this.y = cy - (cy - this.y) * k;
    this.zet();
  },
};
function ga(p, metMuis) {
  RL.stop();
  kaart.close();
  staat === 'begin' ? begin(p, metMuis) : spring(p);
}
function kiesPunt(a, b, metMuis) {
  const [west, , , noord] = M.I.rand,
    [x, z] = [west + a, b - noord];
  if (!M.opLand(x, z, 15)) return;
  ga({ x: west + a, y: noord - b, k: -S.kijk / graad }, metMuis);
}
kies.onclick = () => kiesPunt(K.kx, K.ky, false);
kies.onfocus = () => K.toon(K.kx, K.ky);
kies.onkeydown = (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const stap = e.shiftKey ? 1 : 16 / K.s;
  if (e.key === 'ArrowLeft') K.wijs(K.kx - stap, K.ky);
  else if (e.key === 'ArrowRight') K.wijs(K.kx + stap, K.ky);
  else if (e.key === 'ArrowUp') K.wijs(K.kx, K.ky - stap);
  else if (e.key === 'ArrowDown') K.wijs(K.kx, K.ky + stap);
  else if (e.key === 'Home') K.wijs(...K.punt(S.x, -S.z));
  else if (['+', '=', '-'].includes(e.key)) K.zoom(e.key === '-' ? 0.8 : 1.25, K.x + K.kx * K.s, K.y + K.ky * K.s);
  else return;
  e.preventDefault();
  K.toon(K.kx, K.ky);
};
const afst = (p) => {
  const d = Math.hypot(p.x - S.x, -p.y - S.z);
  return d < 995 ? Math.max(0, Math.round(d / 10) * 10) + ' m' : getal(d / 1000, 1) + ' km';
};
function openKaart() {
  if (kaart.open) return;
  // het land rond het dorp laadt pas na de start
  if (M.buiten) (K.land ||= new KaartLand($('#blad'), M)).zetNamen();
  // op de kaart kun je ook naar het noorden
  if (M.noord && !M.noord.klaar)
    M.noord.laad().then(() => {
      if (!M.noord.klaar || !kaart.open) return;
      K.land?.zetNamen();
      K.ruimte($('.kaartvlak').getBoundingClientRect());
      K.zet();
      K.land?.schaal(K.s);
    });
  K.wijs(...K.punt(S.x, -S.z));
  $('#plekken').innerHTML = '';
  $('#spelden').innerHTML = '';
  P.plekken.forEach((p) => {
    const li = document.createElement('li'),
      b = document.createElement('button');
    b.className = 'wijzer';
    b.innerHTML = `<span></span><span>${afst(p)}</span>`;
    b.firstChild.textContent = p.naam;
    b.onclick = (e) => ga(p, e.detail > 0);
    li.append(b);
    $('#plekken').append(li);
    const s = document.createElement('button'),
      [x, y] = K.punt(p.x, p.y);
    s.style.left = x + 'px';
    s.style.top = y + 'px';
    s.title = p.naam;
    // Elke speld is ook via het bijbehorende bord bereikbaar.
    s.tabIndex = -1;
    s.setAttribute('aria-label', p.naam);
    // wat buiten de kaart ligt, staat alleen in de lijst
    s.hidden = M.buitenRand(p.x, -p.y);
    s.onclick = (e) => {
      e.stopPropagation();
      ga(p, e.detail > 0);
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
      if (b.matches(':focus-visible')) K.toon(x, y);
      op(true);
    };
    b.onblur = () => op(false);
  });
  // alle balen die ergens liggen, als stip
  $('#spelden').append(
    ...(BK?.stippen() || []).map((p) => {
      const i = document.createElement('i'),
        [x, y] = K.punt(...p);
      i.style.left = x + 'px';
      i.style.top = y + 'px';
      return i;
    }),
  );
  openVenster(kaart);
  G.zacht(true);
  $('#kaart aside').scrollTop = 0;
  K.pas();
  const [a, b] = K.punt(S.x, -S.z),
    i = $('#ik');
  i.style.left = a + 'px';
  i.style.top = b + 'px';
  i.style.setProperty('--r', -S.kijk / graad + 'deg');
  i.hidden = staat === 'begin';
}
{
  const v = $('.kaartvlak'),
    pt = new Map();
  let g = 0;
  kaart.addEventListener('close', () => {
    pt.clear();
    G.zacht(false);
  });
  addEventListener('resize', () => {
    if (kaart.open) K.pas();
  });
  v.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      const r = v.getBoundingClientRect();
      K.zoom(Math.exp(-e.deltaY * 0.0014), e.clientX - r.left, e.clientY - r.top);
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
      K.x += n[0] - o[0];
      K.y += n[1] - o[1];
      g += Math.abs(n[0] - o[0]) + Math.abs(n[1] - o[1]);
      K.zet();
    } else {
      const [a] = [...pt.entries()].filter((q) => q[0] !== e.pointerId).map((q) => q[1]),
        r = v.getBoundingClientRect(),
        d0 = Math.hypot(o[0] - a[0], o[1] - a[1]),
        d1 = Math.hypot(n[0] - a[0], n[1] - a[1]);
      g += 20;
      K.zoom(d1 / Math.max(d0, 1), (n[0] + a[0]) / 2 - r.left, (n[1] + a[1]) / 2 - r.top);
    }
    pt.set(e.pointerId, n);
  });
  const op = (e) => {
    if (!pt.delete(e.pointerId) || pt.size || g > 7) return;
    const r = v.getBoundingClientRect();
    kiesPunt((e.clientX - r.left - K.x) / K.s, (e.clientY - r.top - K.y) / K.s, e.pointerType === 'mouse');
  };
  v.addEventListener('pointerup', op);
  v.addEventListener('pointercancel', (e) => pt.delete(e.pointerId));
}
document.querySelectorAll('.dicht, .dichtknop').forEach((b) => (b.onclick = () => b.closest('dialog').close()));
document.querySelectorAll('dialog').forEach((d) =>
  d.addEventListener('click', (e) => {
    if (e.target === d) d.close();
  }),
);
// De uitleg over de toetsen verdwijnt zodra de stip geen focus meer heeft. Bij een muisklik schoof de lijst dan onder je klik vandaan.
$('#plekken').onmousedown = (e) => e.preventDefault();
$('#k_kaart').onclick = $('#mini').onclick = $('#plekstart').onclick = openKaart;
$('#k_menu').onclick = openMenu;
$('#shopknop').onclick = () => {
  $('#menu').close();
  toonShop();
  openVenster($('#shop'));
};
$('#k_fiets').onclick = () => fiets(!S.fiets);
$('#k_auto').onclick = () => rijd('auto');
$('#k_trekker').onclick = () => rijd('trekker');
$('#k_heli').onclick = () => rijd('heli');
$('#k_f35').onclick = () => rijd('f35');
$('#k_chinook').onclick = () => rijd('chinook');
$('#k_ringen').onclick = ringspel;
$('#k_samen').onclick = samen;
$('#b_samen').onclick = () => SV?.toon();
$('#k_race').onclick = racen;
$('#d_spring').onclick = () => {
  parachute();
  doek.focus();
};
$('#k_camera').onclick = () => {
  camera();
  doek.focus();
};
$('#k_foto').onclick = () => foto(true);
$('#f_klaar').onclick = () => foto(false);
$('#f_maak').onclick = maakFoto;
$('#f_zoom').oninput = (e) => (F.fov = 12 * (88 / 12) ** (1 - e.target.value / 100));
$('#r_loop').onclick = () => rondleiding('lopend');
$('#r_vlieg').onclick = $('#b_rond').onclick = () => rondleiding('vlucht');
$('#b_auto').onclick = (e) => begin(plek, e.detail > 0, 'auto');
$('#b_trekker').onclick = (e) => begin(plek, e.detail > 0, 'trekker');
$('#b_heli').onclick = (e) => begin(plek, e.detail > 0, 'heli');
$('#b_f35').onclick = (e) => begin(plek, e.detail > 0, 'f35');
$('#b_ringen').onclick = (e) => begin(plek, e.detail > 0, 'ringen');
$('#b_race').onclick = (e) => begin(plek, e.detail > 0, 'race');
$('#b_chinook').onclick = (e) => begin(plek, e.detail > 0, 'chinook');
$('#b_voetbal').onclick = () =>
  begin(
    P.plekken.find((p) => p.naam === 'Voetbalveld'),
    false,
    'voetbal',
  );
// knoppen die je vasthoudt
for (const [id, k] of [
  ['#d_op', 'op'],
  ['#d_neer', 'neer'],
  ['#d_hand', 'hand'],
  ['#d_turbo', 'turbo'],
  ['#d_toet', 'toet'],
]) {
  const b = $(id),
    zet = (a) => () => {
      if (R) R.duim[k] = a;
      if (k === 'toet') toeter(!!a);
      b.classList.toggle('in', !!a);
    };
  b.addEventListener('pointerdown', (e) => {
    b.setPointerCapture(e.pointerId);
    zet(1)();
  });
  for (const e of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(e, zet(0));
  b.addEventListener('contextmenu', (e) => e.preventDefault());
}
for (const [id, doe] of [
  ['#d_flare', flares],
  ['#d_laag', scheer],
]) {
  $(id).addEventListener('pointerdown', doe);
  $(id).addEventListener('contextmenu', (e) => e.preventDefault());
}
doek.addEventListener(
  'wheel',
  (e) => {
    const f = Math.exp(e.deltaY * 0.0011);
    if (F?.aan) {
      F.zoom(f);
      zoomBalk();
    } else if (R?.v) R.R.schuif(f);
  },
  { passive: true },
);
$('#k_geluid').onclick = () => geluid($('#k_geluid').getAttribute('aria-pressed') !== 'true');
// Met een duim op de joystick levert een tik van de andere hand geen gewone klik op.
for (const knop of document.querySelectorAll('.balk button, #mini, #d_spring, #m_tempo button')) {
  knop.addEventListener('pointerup', (e) => {
    if (e.pointerType !== 'touch' || e.isPrimary) return;
    if (knop.contains(document.elementFromPoint(e.clientX, e.clientY))) knop.click();
  });
}
addEventListener('keydown', (e) => {
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'KeyM' && kaart.open) return kaart.close();
  if (staat === 'film' && e.code === 'Escape') return TR.stop();
  if (staat !== 'lopen' || $('dialog[open]')) return;
  if (F.aan) {
    if (e.code === 'KeyP' || e.code === 'Escape') foto(false);
    else if (e.code === 'Enter' && e.target.tagName !== 'BUTTON') maakFoto();
    return;
  }
  if (OS?.open) {
    if (e.code === 'Escape') orgelStop();
    else if (e.target.tagName !== 'SELECT' && OS.toetsIn(e.code)) e.preventDefault();
    return;
  }
  if (W) {
    // tijdens een wedstrijd doen alleen deze toetsen iets
    if (e.code === 'KeyV' || e.code === 'Escape') wedstrijdStop();
    else if (e.code === 'KeyG') geluid($('#k_geluid').getAttribute('aria-pressed') !== 'true');
    return;
  }
  if (!$('#uitnodiging').hidden && (e.code === 'KeyN' || (e.code === 'Enter' && e.target.tagName !== 'BUTTON')))
    return uitnodiging(e.code === 'Enter');
  if (!RC.aan && BK?.toets(e.code)) return;
  if (e.code === 'KeyE' && (orgelBegin() || HZ.some((h) => h.doe()))) return;
  if (TS?.toets(e.code)) return;
  if (RG.aan) {
    if (e.code === 'KeyI' || e.code === 'Escape') return ringStop();
    // een toets ernaast mag je niet uit het spel halen
    if (/^Key[MFRXHKVNBO]$/.test(e.code)) return;
  }
  if (RC.aan) {
    if (e.code === 'KeyZ' || e.code === 'Escape') return raceStop();
    if (/^Key[MFRXHKVNBOIJPUE]$/.test(e.code)) return;
  }
  if (e.code === 'KeyZ') return racen();
  if (e.code === 'KeyI') return ringspel();
  if (e.code === 'KeyV') return wedstrijd();
  if (e.code === 'KeyU') samen();
  else if (e.code === 'KeyM') openKaart();
  else if (e.code === 'KeyF') fiets(!S.fiets);
  else if (e.code === 'KeyR') rijd('auto');
  else if (e.code === 'KeyX') rijd('trekker');
  else if (e.code === 'KeyY') wisselTrekker();
  else if (e.code === 'KeyH') rijd('heli');
  else if (e.code === 'KeyJ') rijd('f35');
  else if (e.code === 'KeyK') rijd('chinook');
  else if (e.code === 'KeyP') foto(true);
  else if (e.code === 'KeyT') flares() || toeter(true);
  else if (e.code === 'KeyL') scheer();
  else if (e.code === 'KeyO') parachute() || melding(t('Springen kan uit een vliegende Chinook. Stap in met K.'), 3600);
  else if (RL.aan && e.code === 'KeyN') RL.ga(RL.i + 1);
  else if (RL.aan && e.code === 'KeyB') RL.ga(RL.i - 1);
  else if (e.code === 'KeyC') camera(undefined, e.shiftKey);
  else if (/^Digit[1-9]$/.test(e.code) && R?.v && +e.code[5] <= STANDEN[R.v.soort].length) camera(+e.code[5] - 1);
  else if (e.code === 'KeyG') geluid($('#k_geluid').getAttribute('aria-pressed') !== 'true');
});
addEventListener('keyup', (e) => {
  if (e.code === 'KeyT') toeter(false);
  OS?.toetsUit(e.code);
});
addEventListener('blur', () => {
  toeter(false);
  OS?.losAlles();
});
// een tabblad op de achtergrond hoort stil te zijn, anders blijft de rotor doordraaien
document.addEventListener('visibilitychange', () => (document.hidden ? G.c?.suspend() : G.c?.resume()));
// ---- voetballen ----
let schopPad = false,
  schopDuim = false,
  passPad = false,
  passDuim = false;
const ook = { hoog: false, truc: false, hoogPad: false, trucPad: false };
for (const [id, doe] of [
  ['#hoog', (a) => (ook.hoog = a)],
  ['#truc', (a) => (ook.truc = a)],
  ['#schop', (a) => (schopDuim = a)],
  ['#pass', (a) => (passDuim = a)],
]) {
  const b = $(id),
    zet = (a) => () => {
      doe(a);
      b.classList.toggle('in', a);
    };
  b.addEventListener('pointerdown', (e) => {
    b.setPointerCapture(e.pointerId);
    zet(true)();
  });
  for (const e of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(e, zet(false));
  b.addEventListener('contextmenu', (e) => e.preventDefault());
}
function voetbal(dt) {
  const S_ = R.v ? null : S;
  VB.tik(dt, S_, S.t.op || schopPad || schopDuim);
  if (tik) $('#schop').hidden = !S_ || !VB.erop;
  $('#schop').style.setProperty('--kracht', VB.kracht);
  $('#kracht').hidden = tik || !VB.kracht;
  $('#kracht').style.setProperty('--kracht', VB.kracht);
}
$('#k_voetbal').onclick = $('#e_ander').onclick = () => wedstrijd();
$('#e_weer').onclick = () => wedstrijdWeer();
$('#v_net').onclick = () => balNodig();
for (const b of document.querySelectorAll('#vooraf [data-niveau]'))
  b.onclick = () => {
    bewaar.zet('niveau', b.dataset.niveau);
    wedstrijd(b.dataset.niveau);
  };
$('#st_stop').onclick = $('#v_stop').onclick = $('#e_stop').onclick = () => wedstrijdStop();
// alle ingedrukte toetsen, want tijdens een wedstrijd doen er meer mee dan bij het lopen
const toets = new Set(),
  SPEELT = ['Enter', 'NumpadEnter', 'Period', 'Comma', 'Slash', 'KeyF'];
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.altKey || e.metaKey) return;
  toets.add(e.code);
  if (W && $('#vooraf').hidden && $('#einde').hidden && SPEELT.includes(e.code) && e.target.tagName !== 'BUTTON')
    e.preventDefault();
});
addEventListener('keyup', (e) => toets.delete(e.code));
addEventListener('blur', () => toets.clear());
const in_ = (...c) => (c.some((k) => toets.has(k)) ? 1 : 0);
let roepT = 0;
function roep(tekst, ms = 900) {
  const r = $('#roep');
  r.textContent = tekst;
  r.hidden = false;
  clearTimeout(roepT);
  roepT = setTimeout(() => (r.hidden = true), ms);
}
/** nog een keer, tegen dezelfde soort tegenstander */
const wedstrijdWeer = () => (BAL && inKamer() ? balNodig() : wedstrijd(bewaar.lees('niveau', 'normaal')));
/** nieuwe wedstrijd, vanaf elke plek in het dorp; zonder niveau vraagt hij er eerst om */
/** samen = via internet, zie BAL */
async function wedstrijd(niveau, samen = null) {
  if (staat !== 'lopen' || F.aan || R.wacht || kerkEerst()) return;
  if (S.fiets) fiets(false);
  RL.stop();
  R.wacht = true;
  try {
    if (!VB.bal) {
      melding(t('Het voetbalveld komt eraan'), 20000);
      await VB.laad();
    }
    SP ||= await Spelers.laad(M, VB);
  } catch (e) {
    console.error(e);
    return melding(t('Het laden is mislukt. Controleer je internetverbinding en probeer het opnieuw.'), 4500);
  } finally {
    R.wacht = false;
  }
  // de ander kan het intussen hebben afgezegd
  if (samen && !SM.race.bezig) return;
  if (!samen) balStop();
  if (R.v) R.klaar();
  if (!W) waas();
  S.stop();
  S.zet(VB.x - VB.m.half[0] - 1.5, VB.z, -Math.PI / 2);
  document.exitPointerLock?.();
  S.losseMuis = true;
  $('#melding').classList.remove('aan');
  $('#einde').hidden = true;
  $('#vooraf').hidden = !!niveau;
  $('#v_net').hidden = !inKamer();
  schopPad = schopDuim = passPad = passDuim = false;
  for (const k in ook) ook[k] = false;
  toets.clear();
  const op = {
    fluit(soort) {
      G.fluitje(soort === 'eind' ? 3 : soort === 'begin' ? 1 : 0);
      if (soort === 'begin') roep(t('Begin!'));
    },
    schop: (k) => G.schop(k),
    glij: () => G.glij(),
    fout(ploeg) {
      G.fluitje(1);
      roep(t('Overtreding!'), 1100);
    },
    uit(soort) {
      G.fluitje(1);
      roep(t({ inworp: 'Uit!', corner: 'Corner!', doeltrap: 'Doeltrap' }[soort]), 1000);
    },
    redding: () => G.publiek(0.8, 0.9),
    doel(ploeg) {
      G.doelpunt();
      G.publiek(1, 4);
      PAD.tril(0.6, 300);
      roep(t(ploeg !== W.mijn && !zelfde() ? 'Tegendoelpunt' : 'Doelpunt!'), 2000);
    },
    klaar() {
      const [a, b] = W.stand;
      $('#einde h2').textContent = t(
        a === b
          ? 'Gelijkspel'
          : zelfde()
            ? a > b
              ? 'Blauw wint!'
              : 'Rood wint!'
            : a > b === !W.mijn
              ? 'Gewonnen!'
              : 'Verloren',
      );
      const { schoten, reddingen, bezit } = W.cijfers,
        deel = Math.round((100 * bezit[0]) / (bezit[0] + bezit[1] || 1));
      $('#e_cijfers').innerHTML = [
        [schoten[0], t('Schoten'), schoten[1]],
        [reddingen[0], t('Reddingen'), reddingen[1]],
        [deel + '%', t('Balbezit'), 100 - deel + '%'],
      ]
        .map(([x, n, y]) => `<tr><td>${x}</td><th scope="row">${n}</th><td>${y}</td></tr>`)
        .join('');
      $('#einde p').textContent = `${t('Blauw')} ${a} - ${b} ${t('Rood')}`;
      $('#einde').hidden = false;
      for (const id of ['#schop', '#pass', '#hoog', '#truc', '#veldje']) $(id).hidden = true;
      rijhulp();
      if (BAL) SM.race.binnen(0, W.stand[W.mijn]);
      $('#e_weer').focus();
    },
  };
  BAL = samen;
  W = samen && samen.baas !== SM.id ? new Meekijker(VB, op, SM.id, samen.baas) : new Wedstrijd(VB, op, niveau);
  VB.opDoel = (kant) => W?.doelpunt(kant);
  if (BAL && W.volg) VB.opnieuw();
  SP.begin(W);
  body.classList.add('wedstrijd');
  for (const id of ['#schop', '#pass', '#hoog', '#truc']) $(id).hidden = !tik || !niveau;
  $('#veldje').hidden = !niveau;
  $('#stand').hidden = !niveau;
  M.belVers = true;
  toonRit();
  if (niveau) {
    rijhulp(W.samen && !BAL ? 'samen' : 'voetbal');
    G.publiek(0.35, 2);
    doek.focus();
  } else {
    rijhulp();
    $(`#vooraf [data-niveau=${bewaar.lees('niveau', 'normaal')}]`).focus({ focusVisible: true });
  }
}
/** kijken er twee mensen naar dit scherm, of kijk je alleen toe: dan is er geen 'jij' */
const zelfde = () => (BAL ? !!W.volg && !W.speelt : W.samen);
const inKamer = () => SM?.aan && SM.spelers.length > 1;
/** iedereen in de kamer uitnodigen voor een wedstrijd; de eerste die ja zegt is je tegenstander, de rest kijkt toe */
function balNodig() {
  SM.race.roep(SM.id, VOETBAL, performance.now());
  return samenNaar(VOETBAL);
}
function balStop() {
  if (!BAL) return;
  BAL = null;
  SM.race.stop();
}
/** een bericht over de wedstrijd van een andere speler */
const balHoor = (id, b) => BAL && (BAL.spil || (W.volg && W)) && (BAL.spil || W).hoor(id, b, performance.now());
/** een beeld van een wedstrijd via internet; geeft of er gespeeld wordt */
function balTik(dt, wil) {
  const nu = performance.now(),
    over = BAL.tel(),
    { race } = SM,
    er = race.anderen;
  // tegelijk uitgenodigd: dan geldt die van de ander, zie samenrace.js. De start kan dan al vaststaan
  if (race.bezig && race.ik[0] !== BAL.baas) return R.wacht ? undefined : samenNaar(VOETBAL);
  if (over === null) {
    const [klaar, samen] = BAL.opkomst();
    roep(t('Wacht op de anderen, {0} van {1} klaar', klaar, samen), 400);
    return;
  }
  const wie = (n) => t(KLEUREN[n]?.[0] || 'Rood');
  if (W.volg) {
    const baas = er.find((a) => a.id === BAL.baas);
    // weg, of al klaar zonder dat het laatste beeld is aangekomen
    if (!baas || (baas.fase === FASE.binnen && W.fase !== 'klaar' && W.stil(nu) > 5000)) {
      if (!$('#einde').hidden) return;
      melding(t('{0} is gestopt met de wedstrijd', wie(BAL.baas)), 4500);
      return wedstrijdStop();
    }
    const speelde = W.speelt;
    W.volg(nu);
    if (W.speelt && !speelde) roep(t(W.mijn ? 'Jij bent Rood' : 'Jij bent Blauw'), 2200);
    if (W.stil(nu) > 1500 && $('#einde').hidden) roep(t('Even wachten op {0}', wie(BAL.baas)), 400);
    const b = W.bericht(wil, nu);
    if (b) SM.lijn.stuurBal(b);
    return;
  }
  if (over > 3) return;
  if (!BAL.spil) {
    const tegen = er.filter((a) => a.fase >= FASE.klaar).sort((a, b) => a.id - b.id)[0];
    BAL.spil = new Spil(W, ploegen(SM.id, tegen?.id ?? 5), SM.id);
    roep(t(W.mijn ? 'Jij bent Rood' : 'Jij bent Blauw'), 2200);
  }
  const { spil } = BAL;
  if (spil.ander >= 0 && W.fase !== 'klaar' && !er.some((a) => a.id === spil.ander)) {
    melding(t('{0} is gestopt. De computer speelt verder.', wie(spil.ander)), 4500);
    spil.alleen();
  }
  const wens = spil.wil(wil, nu);
  inStappen(dt, (h) => {
    W.tik(h, ...wens);
    if (W.fase !== 'herhaling') VB.stap(h, null);
  });
  const b = spil.bericht(nu);
  if (b) SM.lijn.stuurBal(b);
}
function wedstrijdStop() {
  if (!W) return;
  balStop();
  W = null;
  G.publiek(0);
  VB.opDoel = null;
  VB.opnieuw();
  VB.erop = true;
  SP.stop();
  body.classList.remove('wedstrijd');
  for (const id of [
    '#stand',
    '#schop',
    '#pass',
    '#hoog',
    '#truc',
    '#veldje',
    '#herhaling',
    '#vooraf',
    '#einde',
    '#roep',
    '#kracht',
  ])
    $(id).hidden = true;
  S.stop();
  S.losseMuis = false;
  S.zet(VB.x, VB.z + 5, 0);
  waas();
  M.belVers = true;
  rijhulp();
  toonRit();
  doek.focus();
}
/** het kleine veld van boven, met een balk voor je adem */
function veldje() {
  const c = $('#veldje canvas');
  if ($('#veldje').hidden) return;
  const x = c.getContext('2d'),
    { width: b, height: h } = c,
    [hb, hl] = VB.m.half,
    // het beeld kijkt naar het oosten: de lengte van het veld ligt opzij
    X = (z) => b / 2 + (z / hl) * (b / 2 - 8),
    Y = (v) => h / 2 - (v / hb) * (h / 2 - 8),
    stip = (p, r, kleur, rand) => {
      x.beginPath();
      x.arc(X(p.z), Y(p.x), r, 0, 7);
      x.fillStyle = kleur;
      x.fill();
      if (rand) {
        x.lineWidth = 3;
        x.strokeStyle = rand;
        x.stroke();
      }
    };
  x.clearRect(0, 0, b, h);
  x.strokeStyle = '#ffffff90';
  x.lineWidth = 2;
  x.strokeRect(8, 8, b - 16, h - 16);
  x.beginPath();
  x.moveTo(b / 2, 8);
  x.lineTo(b / 2, h - 8);
  x.arc(b / 2, h / 2, 22, -Math.PI / 2, Math.PI * 1.5);
  x.stroke();
  for (const s of W.spelers) stip(s, 8, s.keeper ? '#9fb0a6' : s.ploeg ? '#e2383f' : '#3f8cf0', W.isBaas(s) && '#fff');
  stip(VB.p, 5, '#fff');
  $('#veldje i').style.scale = `${W.jij.adem} 1`;
}
/** een beeld van de wedstrijd; geeft de camera */
function speelWedstrijd(dt) {
  const T_ = S.t,
    q = S.pad,
    // met z'n tweeen zijn de pijltjes en de controller van Rood
    samen = W.samen && !BAL,
    q1 = samen ? null : q,
    op = (samen ? in_('KeyW') - in_('KeyS') : (T_.v || 0) - (T_.a || 0)) - S.joy[1] - (q1?.ly || 0),
    opzij =
      (samen ? in_('KeyD') - in_('KeyA') : (T_.r || T_.dr || 0) - (T_.l || T_.dl || 0)) + S.joy[0] + (q1?.lx || 0),
    was = W.fase,
    wil2 = samen && {
      x: in_('ArrowUp') - in_('ArrowDown') - (q?.ly || 0),
      z: in_('ArrowRight') - in_('ArrowLeft') + (q?.lx || 0),
      sprint: in_('ShiftRight') || q?.snel,
      schiet: in_('Enter', 'NumpadEnter') || schopPad,
      pass: in_('Period') || passPad,
      hoog: in_('Comma') || ook.hoogPad,
      truc: in_('Slash') || ook.trucPad,
    };
  // een open venster zet de wedstrijd stil
  const open = !!$('dialog[open]');
  if ((!open || BAL) && $('#vooraf').hidden) {
    // de camera kijkt naar het oosten: vooruit is x, rechts is z
    const wil = {
      x: op,
      z: opzij,
      sprint: in_('KeyZ') || (samen ? in_('ShiftLeft') : T_.snel || S.ren || q?.snel),
      schiet: in_('KeyC') || T_.op || (!samen && schopPad) || schopDuim,
      pak: in_('KeyX'),
      pass: T_.e || (!samen && passPad) || passDuim,
      hoog: T_.q || (!samen && ook.hoogPad) || ook.hoog,
      truc: in_('KeyF') || (!samen && ook.trucPad) || ook.truc,
    };
    // in deelstappen, net als de voertuigen: keeper en duels kunnen niet met een kwart seconde tegelijk rekenen
    if (BAL) {
      // via internet loopt de wedstrijd door, ook met een venster open
      balTik(dt, open ? {} : wil);
      if (!W) return;
    } else
      inStappen(dt, (h) => {
        W.tik(h, wil, wil2 || undefined);
        if (W.fase !== 'herhaling') VB.stap(h, null);
      });
    if (W.fase !== was && (W.fase === 'herhaling' || was === 'herhaling')) {
      waas();
      M.belVers = true;
    }
    if (W.fase !== 'herhaling') VB.zet();
    G.menigte(0.25 + 0.75 * W.spanning);
    SP.tik(dt);
  } else {
    if (W.fase !== 'herhaling') VB.zet();
    SP.zet();
  }
  $('#herhaling').hidden = W.fase !== 'herhaling';
  veldje();
  const tel = W.aftellen,
    // de klok loopt net als op tv naar de 90 minuten
    s = Math.floor(5400 * (1 - W.tijd / W.duur)),
    stand = `${W.stand[0]} - ${W.stand[1]}`,
    tijd = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  if ($('#vooraf').hidden) {
    if (tel && tel !== W.getoond) roep(tel);
    W.getoond = tel;
  }
  if ($('#st_punten').textContent !== stand) $('#st_punten').textContent = stand;
  if ($('#st_tijd').textContent !== tijd) $('#st_tijd').textContent = tijd;
  $('#schop').style.setProperty('--kracht', W.kracht);
  $('#kracht').hidden = tik || !W.kracht;
  $('#kracht').style.setProperty('--kracht', W.kracht);
  return SP.camera(dt, innerHeight > innerWidth);
}
// ---- spelcontroller ----
const ALS = {
  // in een venster of op het startscherm loop je met het kruisje langs de knoppen
  loop(stap) {
    const d =
      $('dialog[open]') ||
      (staat === 'begin'
        ? $('#begin')
        : staat === 'film'
          ? $('#film')
          : OS?.open
            ? $('#orgel')
            : W && !$('#vooraf').hidden
              ? $('#vooraf')
              : null);
    if (!d) return false;
    // alles wat te zien is; offsetParent is leeg bij een vaste knop zoals de taalknop
    const l = [...d.querySelectorAll('button,input,a,summary,select')].filter(
        (e) => !e.disabled && e.getClientRects().length && e.tabIndex >= 0,
      ),
      i = l.indexOf(document.activeElement);
    l[(Math.max(i, stap < 0 ? 0 : -1) + stap + l.length) % l.length]?.focus({ focusVisible: true });
    return true;
  },
};
const PAD = new Pad({
  gekoppeld: () => staat === 'lopen' && melding(t('Spelcontroller gevonden'), 2200),
  a(in_) {
    if (W) {
      if (in_ && !$('#vooraf').hidden) return document.activeElement?.click();
      if (in_ && !$('#einde').hidden) wedstrijdWeer();
      schopPad = in_;
      return;
    }
    schopPad = in_ && staat === 'lopen' && !F?.aan && !R?.v && !RL?.aan && !$('dialog[open]') && !KB.binnen && !huis();
    if (!in_) return;
    const e = document.activeElement;
    if ($('dialog[open]') || OS?.open || staat === 'film') e?.click?.();
    else if (KB.binnen && orgelBegin()) return;
    else if (staat === 'lopen' && HZ.some((h) => h.doe())) return;
    else if (staat === 'begin') (e?.tagName === 'BUTTON' ? e : $('#loop')).click();
    else if (F?.aan) maakFoto();
    else if (RL?.aan) RL.ga(RL.i + 1);
  },
  b(in_) {
    if (W) {
      passPad = in_;
      return;
    }
    if (!in_) return;
    const d = $('dialog[open]');
    if (d) d.close();
    else if (staat === 'film') TR.stop();
    else if (OS?.open) orgelStop();
    else if (F?.aan) foto(false);
    else if (staat === 'lopen') parachute() || scheer();
  },
  x: (in_) => (W ? (ook.hoogPad = in_) : staat === 'lopen' && ((in_ && !$('dialog[open]') && flares()) || toeter(in_))),
  y: (in_) => (W ? (ook.trucPad = in_) : in_ && staat === 'lopen' && !$('dialog[open]') && camera()),
  start: (in_) =>
    in_ &&
    staat === 'lopen' &&
    (RG.aan
      ? ringStop()
      : RC.aan
        ? raceStop()
        : W
          ? wedstrijdStop()
          : $('#menu').open
            ? $('#menu').close()
            : openMenu()),
  terug: (in_) =>
    in_ &&
    staat === 'lopen' &&
    !W &&
    !RG.aan &&
    !RC.aan &&
    (kaart.open ? kaart.close() : !$('dialog[open]') && openKaart()),
  op: (in_) => in_ && !ALS.loop(-1) && staat === 'lopen' && !W && !RG.aan && !RC.aan && rijd('heli'),
  neer: (in_) => in_ && !ALS.loop(1) && staat === 'lopen' && !W && !RC.aan && foto(!F.aan),
  links: (in_) => in_ && !ALS.loop(-1) && staat === 'lopen' && !W && !RG.aan && !RC.aan && rijd('auto'),
  rechts: (in_) =>
    in_ &&
    !ALS.loop(1) &&
    staat === 'lopen' &&
    !W &&
    !RG.aan &&
    !RC.aan &&
    (R.v?.soort === 'f35' ? ringspel() : R.v?.soort === 'auto' ? racen() : BK?.wagen() || fiets(!S.fiets)),
  rb: (in_) =>
    in_ &&
    staat === 'lopen' &&
    !W &&
    !RG.aan &&
    !RC.aan &&
    !$('dialog[open]') &&
    (BK?.toets('KeyE') || TS?.toets('KeyE')),
  lb: (in_) =>
    in_ &&
    staat === 'lopen' &&
    !W &&
    !RG.aan &&
    !RC.aan &&
    !$('dialog[open]') &&
    (BK?.toets('KeyQ') || TS?.toets('KeyQ') || wisselTrekker()),
});
document.querySelectorAll('[name=kw]').forEach((r) => {
  r.checked = r.value === kwal;
  r.onchange = () => {
    kwal = r.value;
    hoogste = false;
    bewaar.zet('kw', kwal);
    meet.hoger = true;
    stand(beginStand());
  };
});
for (const r of document.querySelectorAll('[name=jaar]')) {
  r.checked = r.value === bewaar.lees('jaar', 'zomer');
  r.onchange = () => {
    bewaar.zet('jaar', r.value);
    M?.seizoen(r.value);
  };
}
$('#gevoel').value = bewaar.lees('gevoel', 1);
$('#gevoel').oninput = (e) => {
  S.gevoel = +e.target.value;
  bewaar.zet('gevoel', S.gevoel);
};
$('#bob').checked = bewaar.lees('bob', !rustig);
$('#bob').onchange = (e) => {
  S.bob = e.target.checked;
  bewaar.zet('bob', S.bob);
};
$('#deel').onclick = async () => {
  const u =
    location.origin +
    location.pathname +
    `#${S.x.toFixed(0)},${(-S.z).toFixed(0)},${((((-S.kijk / graad) % 360) + 360) % 360).toFixed(0)}`;
  try {
    await navigator.clipboard.writeText(u);
    $('#deel').textContent = t('Link gekopieerd');
  } catch {
    prompt(t('Link naar deze plek'), u);
  }
  setTimeout(() => ($('#deel').textContent = t('Kopieer link naar deze plek')), 2200);
};
$('#leven').checked = bewaar.lees('leven', true);
$('#leven').onchange = (e) => {
  bewaar.zet('leven', e.target.checked);
  V?.toon(e.target.checked);
};
// ---- taal ----
function taal(n) {
  zetTaal(n);
  bewaar.zet('taal', n);
  $('#taalknop').textContent = n === 'en' ? 'Nederlands' : 'English';
  $('#taalknop').lang = n === 'en' ? 'nl' : 'en';
  for (const r of document.querySelectorAll('[name=taal]')) r.checked = r.value === n;
  RL?.toon();
  rijhulp(W ? (W.samen && !BAL ? 'samen' : 'voetbal') : BK?.hangt ? 'balen' : R?.v?.soort);
}
$('#taalknop').onclick = () => taal(document.documentElement.lang === 'en' ? 'nl' : 'en');
for (const r of document.querySelectorAll('[name=taal]')) r.onchange = () => taal(r.value);
const TOETSEN = [
  [
    'Lopen en fietsen',
    ['W A S D', 'lopen'],
    ['Muis, ← →', 'rondkijken'],
    ['Shift', 'rennen of doortrappen'],
    ['F', 'op en van de fiets'],
    ['C', 'op de fiets: door je ogen of van achteren'],
    ['Spatie', 'schieten op het voetbalveld'],
  ],
  [
    'Voetbal',
    ['V', 'wedstrijd beginnen en stoppen'],
    ['W A S D', 'rennen over het veld'],
    ['X', 'passen, en afpakken zonder bal'],
    ['C', 'schieten, koppen en sliding'],
    ['Z', 'sprinten, steekpass en krul'],
    ['E', 'van speler wisselen'],
    ['Q', 'hoge voorzet'],
    ['F', 'schijnbeweging'],
  ],
  [
    'Auto',
    ['R', 'instappen en uitstappen'],
    ['W S, A D', 'gas en rem, sturen'],
    ['W of S kort', 'een halve meter vooruit of achteruit'],
    ['Q E', 'rustiger of vlotter: stapvoets, dorp, vrij'],
    ['− +', 'doelsnelheid lager of hoger'],
    ['Spatie', 'handrem en driften'],
    ['Shift', 'turbo, in de stand Vrij'],
    ['Z', 'race beginnen en stoppen'],
    ['T', 'toeteren, op de fiets bellen'],
  ],
  [
    'Trekker',
    ['X', 'instappen en uitstappen'],
    ['B', 'balenwagen aan- en afkoppelen'],
    ['E', 'baal laden met de kraan'],
    ['Q', 'kiepen en lossen'],
  ],
  [
    'Helikopter',
    ['H', 'instappen, landen en uitstappen'],
    ['Spatie, Shift', 'omhoog en omlaag'],
    ['W S, A D', 'vooruit en achteruit, draaien'],
    ['Q E', 'opzij'],
  ],
  [
    'Chinook en parachute',
    ['K', 'instappen, landen en uitstappen'],
    ['O', 'eruit springen'],
    ['Spatie', 'parachute openen'],
    ['A D', 'sturen'],
    ['S', 'remmen, vlak voor de grond'],
  ],
  [
    'F-35',
    ['J', 'instappen, landen en uitstappen'],
    ['Spatie, Shift', 'omhoog en omlaag'],
    ['W vasthouden', 'naverbrander'],
    ['L', 'laag over de daken scheren'],
    ['T', 'flares'],
    ['I', 'ringenspel beginnen en stoppen'],
  ],
  [
    'Dorpskerk',
    ['Groene deur', 'erdoorheen lopen, naar binnen en naar buiten'],
    ['E', 'bij het orgel: spelen'],
    ['Z tot M, Q tot R', 'de toetsen van het orgel'],
    ['Esc', 'stoppen met spelen'],
  ],
  [
    'Camera en scherm',
    ['C, 1 tot 7', 'andere camera'],
    ['Wiel', 'dichterbij en verder weg'],
    ['P', 'foto maken'],
    ['M', 'kaart'],
    ['U', 'samen spelen'],
    ['G', 'geluid aan of uit'],
    ['Esc', 'muis terug'],
  ],
];
bijTaal(() =>
  $('#toetsen dl').replaceChildren(
    ...TOETSEN.flatMap(([kop, ...l]) => {
      const E = (n, s) => Object.assign(document.createElement(n), { textContent: t(s) });
      return [E('h4', kop), ...l.flatMap(([a, b]) => [E('dt', a), E('dd', b)])];
    }),
  ),
);
bijTaal(() => {
  $('#f_hulp').textContent = t(
    tik
      ? 'Links slepen beweegt de camera, rechts slepen kijkt rond.'
      : 'W A S D beweegt de camera, spatie en Shift gaan op en neer, slepen kijkt rond. Enter bewaart, P stopt.',
  );
});
// ---- snelheid meten ----
$('#meetknop').onclick = () => {
  $('#menu').close();
  ringStop();
  raceStop();
  if (R.v) R.klaar();
  RL.stop();
  if (KB.binnen) {
    kerkUit();
    kerkDeur(false);
  }
  huis()?.naarBuiten();
  body.classList.remove('kerk');
  S.stop();
  staat = 'meten';
  body.classList.add('meten');
  MT.begin();
};
$('#meetkopie').onclick = async () => {
  const k = $('#meetkopie');
  try {
    await navigator.clipboard.writeText($('#uitslag').textContent);
    k.textContent = t('Gekopieerd');
  } catch {
    getSelection().selectAllChildren($('#uitslag'));
  }
  setTimeout(() => (k.textContent = t('Kopieer uitslag')), 2200);
};
// ---- minikaart ----
const mk = $('#mini canvas').getContext('2d'),
  kb = $('#kaartbeeld');
function mini() {
  if (!kb.complete) return;
  const [x, y] = K.punt(S.x, -S.z),
    [b, h] = K.maat,
    s = R?.v ? (R.v.lucht ? 0.8 : 1.2) : 1.75;
  mk.fillStyle = '#d9e8c7';
  mk.fillRect(0, 0, 336, 336);
  mk.imageSmoothingQuality = 'high';
  if (M.buitenRand(S.x, S.z, 168 / s)) {
    M.buiten?.kaart(mk, S.x, S.z, s, 168);
    M.dek?.kaart(mk, S.x, S.z, s, 168);
  }
  mk.drawImage(kb, 168 - x * s, 168 - y * s, b * s, h * s);
  BK?.mini(
    mk,
    (X, Z) => {
      const [a, c] = K.punt(X, -Z);
      return [168 + (a - x) * s, 168 + (c - y) * s];
    },
    336,
  );
  if (SM?.aan)
    for (const p of SM.spelers.slice(1)) {
      if (p.x === undefined || p.soort === 'weg') continue;
      // wie buiten het kaartje is, staat op de rand
      let dx = (p.x - S.x) * s,
        dy = (p.z - S.z) * s;
      const r = Math.max(1, Math.hypot(dx, dy) / 150);
      dx /= r;
      dy /= r;
      mk.beginPath();
      mk.arc(168 + dx, 168 + dy, 11, 0, 7);
      mk.fillStyle = p.kleur;
      mk.strokeStyle = '#fff';
      mk.lineWidth = 4;
      mk.fill();
      mk.stroke();
    }
  if (RC?.aan) {
    // het parcours en de tegenstanders
    const p = (q) => {
      const [a, b] = K.punt(q.x, -q.z);
      return [168 + (a - x) * s, 168 + (b - y) * s];
    };
    mk.beginPath();
    for (const q of RC.B.Q) mk.lineTo(...p(q));
    if (RC.B.rond) mk.closePath();
    mk.strokeStyle = '#e58a00';
    mk.lineWidth = 9;
    mk.lineJoin = 'round';
    mk.stroke();
    mk.fillStyle = '#c1121f';
    mk.strokeStyle = '#fff';
    mk.lineWidth = 4;
    for (const a of RC.L) {
      mk.beginPath();
      mk.arc(...p(a), 10, 0, 7);
      mk.stroke();
      mk.fill();
    }
  }
  mk.save();
  mk.translate(168, 168);
  mk.rotate(-S.kijk);
  mk.fillStyle = '#00518f2e';
  mk.beginPath();
  mk.moveTo(0, 0);
  mk.arc(0, 0, 120, -Math.PI / 2 - 0.56, -Math.PI / 2 + 0.56);
  mk.fill();
  mk.beginPath();
  mk.moveTo(0, -20);
  mk.lineTo(14, 15);
  mk.lineTo(0, 7);
  mk.lineTo(-14, 15);
  mk.closePath();
  mk.fillStyle = '#00518f';
  mk.strokeStyle = '#fff';
  mk.lineWidth = 5;
  mk.lineJoin = 'round';
  mk.stroke();
  mk.fill();
  mk.restore();
}
let nm = '',
  nmT = 0;
function straat(nu) {
  // binnen in een gebouw sta je in geen enkele straat
  const n = KB.binnen || huis() ? '' : M.dek?.naam(S.x, S.z, S.h) || M.naam(S.x, S.z);
  if (n === nm || nu < nmT) return;
  nmT = nu + 700;
  nm = n;
  const e = $('#straat');
  e.classList.add('leeg');
  setTimeout(() => {
    if (nm) {
      e.firstElementChild.textContent = nm;
      e.classList.remove('leeg');
    }
  }, 230);
}
// ---- lus ----
let vorig = 0,
  mt = 0,
  gt = 0,
  rs = 0;
const route = (s) => {
  const r = P.route;
  let i = 0;
  while (i < r.length - 2) {
    const l = Math.hypot(r[i + 1][0] - r[i][0], r[i + 1][1] - r[i][1]);
    if (s < l) break;
    s -= l;
    i++;
  }
  const a = r[i],
    b = r[i + 1],
    l = Math.hypot(b[0] - a[0], b[1] - a[1]),
    t = Math.min(1, s / l);
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, Math.atan2(b[0] - a[0], b[1] - a[1])];
};
function lus(nu) {
  requestAnimationFrame(lus);
  if (document.hidden || kaart.open) {
    // ook op de kaart de controller uitlezen, anders kan B hem niet sluiten
    if (!document.hidden) PAD.lees();
    vorig = nu;
    return;
  }
  // Echte tijd, tot LANGSTE per beeld, dus ook op een trage computer geen slow motion. Na een lange
  // onderbreking, zoals een ander tabblad, springt er niets vooruit.
  const ruw = nu - vorig,
    dt = ruw > 1000 ? 0.05 : Math.max(0, Math.min(LANGSTE, ruw / 1000));
  vorig = nu;
  // ook hele trage beelden tellen mee, anders komt een zwakke computer nooit op een lichtere stand
  if (ruw < 1000) meet.voeg(ruw, nu);
  if (staat === 'begin') {
    PAD.lees();
    if (!rustig) rs = (rs + dt * 0.9) % 190;
    const [x, y, h] = route(62 + rs),
      [, , h2] = route(74 + rs);
    // ook hier rijdt het verkeer al, en het houdt rekening met de camera als met een voetganger
    if (V.klaar)
      V.tik(dt, { x, z: -y, vx: Math.sin(h) * 0.9, vz: -Math.cos(h) * 0.9, maat: [0.6, 0.6, 1.8] }, [], null);
    M.teken(
      x + Math.cos(h) * 1.3,
      1.72,
      -(y - Math.sin(h) * 1.3),
      -(h * 0.6 + h2 * 0.4) + Math.sin(nu * 0.00013) * 0.1,
      0.055,
      dt,
    );
    return;
  }
  if (staat === 'film') {
    PAD.lees();
    TR.tik(dt);
    if (nu > gt) {
      gt = nu + 30;
      werkGeluidBij();
    }
    return;
  }
  if (staat === 'meten') {
    V.tik(dt, null, [], null);
    melding(t('Even meten, {0}%', Math.round(MT.deel * 100)), 1500);
    if (MT.tik(dt, ruw)) {
      staat = 'lopen';
      body.classList.remove('meten');
      $('#uitslag').textContent = MT.uitslag(kwal === 'auto');
      openVenster($('#meet'));
    }
    return;
  }
  pad = PAD.lees();
  S.pad = R.pad = $('dialog[open]') ? null : pad;
  if (F.aan) {
    // de wereld staat stil, alleen de camera beweegt
    F.tik(dt, R.duim, S.pad);
    for (const v of M.vloot) v.vorig.copy(v.nu);
    V.zet();
    VB.zet();
    if (!F.bezig) F.teken();
    if (nu > mt) {
      mt = nu + 90;
      werkGeluidBij();
    }
    return;
  }
  R.stil(dt);
  if (!S.fiets) EF?.tik(dt);
  leef(dt);
  if (!W && !KB.binnen && !huis()) voetbal(dt);
  for (const h of HZ) h.tik(dt);
  const p = W ? speelWedstrijd(dt) : R.v && R.tik(dt);
  keerOm();
  ringBij(dt);
  SM?.tik(dt);
  raceBij(dt);
  RL.tik(dt, R.v?.soort === 'heli' ? R.v : null);
  BK.beweeg(dt);
  PR?.balen(BK?.B?.gebracht || 0);
  if (p) M.teken(p.x, p.y, p.z, p.kijk, p.hoogte, dt, p.o);
  else if (OS.open) {
    kerkBij(dt);
    const q = KB.opBank();
    M.teken(q.x, q.y, q.z, q.kijk, q.hoogte, dt);
  } else if (huis()?.zit) {
    const q = huis().K.opStoel();
    M.teken(q.x, q.y, q.z, S.kijk, S.hoogte, dt);
  } else {
    S.tik(dt);
    S.h = M.ophoging?.(S.x, S.z, S.h) || 0;
    kerkBij(dt);
    const c = Math.cos(S.kijk),
      s = Math.sin(S.kijk),
      f = S.fiets && EF?.tik(dt, S, (...a) => R.R.ruimte(...a));
    if (f) M.eigen = EF;
    if (f) M.teken(f.x, f.y, f.z, f.kijk, f.hoogte, dt, f.o);
    else M.teken(S.x + c * S.dx, S.oog + S.dy + S.h, S.z - s * S.dx, S.kijk, S.hoogte, dt);
  }
  helmBij(dt);
  if (nu > gt) {
    // toerentallen lopen vloeiender mee als het geluid vaker wordt bijgesteld dan de meters
    gt = nu + (R.v ? 30 : 90);
    werkGeluidBij();
  }
  if (nu > mt) {
    mt = nu + 90;
    if (R.v) {
      $('#m_snel').textContent = Math.round(R.v.snelheid * 3.6);
      if (R.v.soort === 'auto') {
        $('#m_turbo').style.setProperty('--turbo', R.v.turbo.toFixed(3));
        $('#m_turbo').classList.toggle('aan', R.v.turboAan);
        TS.bij();
      }
      if (R.v.lucht) $('#m_hoog').textContent = Math.max(0, Math.round(R.v.pos.y));
      if (R.v.soort === 'parachute') springKnop();
    }
    mini();
    straat(nu);
  }
}
/** verkeer en dieren weten waar jij bent, en wat er geparkeerd staat */
/** het weiland van de boerderij; lukt het beeld niet, dan blijft het gewoon gras */
function landAan() {
  const land = new Land();
  land.halverwege();
  LB = new Landbeeld(M, land);
  new Dorpswegje(M);
  new Erfvloer(M);
}
function leef(dt) {
  LB?.tik();
  if (!V.klaar) return;
  const v = R.v,
    vliegt = v?.lucht && !v.staat,
    k = v ? v.kijk : S.kijk,
    vaart = v && !v.lucht ? v.v : 0,
    maat = (q) =>
      q.maten || { auto: [4.5, 2, 1.3], f35: [15.6, 10.7, 4.4], chinook: [15.5, 3.8, 5.7] }[q.soort] || [9, 3, 3],
    stil = M.vloot
      .filter((q) => q !== v && q.g.visible && q.staat !== false)
      .map((q) => ({ x: q.x, z: q.z, maat: maat(q) }))
      .concat(SM?.aan ? SM.gasten.hindernissen() : [])
      .concat(BK.klaar ? BK.B.hindernis() : []);
  V.tik(
    dt,
    vliegt
      ? null
      : v
        ? { x: v.x, z: v.z, vx: -Math.sin(k) * vaart, vz: -Math.cos(k) * vaart, maat: maat(v), h: v.h }
        : { x: S.x, z: S.z, vx: S.vx, vz: S.vz, maat: S.fiets ? [1.8, 0.7, 1.7] : [0.6, 0.6, 1.8], h: S.h },
    stil,
    vliegt ? v.pos : v ? null : M.cam.position,
  );
}
(async () => {
  taal(new URLSearchParams(location.search).get('taal') || bewaar.lees('taal', 'nl'));
  if (!document.createElement('canvas').getContext('webgl2'))
    return fout(
      t('Je browser kan geen WebGL 2 tonen. Probeer een recente versie van Chrome, Edge, Firefox of Safari.'),
    );
  try {
    const h = location.hash.slice(1).split(',').map(Number),
      eigen = h.length === 3 && h.every(isFinite) ? { x: h[0], y: h[1], k: h[2] } : null;
    M = new Motor(doek, 'data/', { werkers: tik ? 2 : 3, klein: tik });
    M.opVoortgang = (f) => {
      const q = Math.round(f * 100);
      $('#laad').style.width = q + '%';
      $('.laadlijn').setAttribute('aria-valuenow', q);
      if (staat === 'laden') $('#looptekst').textContent = t('Het dorp laden, {0}%', q);
    };
    doek.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      document.exitPointerLock?.();
      staat = 'fout';
      $('#begin').hidden = false;
      $('#spel').hidden = true;
      fout(
        t(
          'De grafische kaart is gestopt met tekenen. Laad de pagina opnieuw, of kies daarna een lichtere beeldkwaliteit.',
        ),
      );
    });
    P = await M.L.json('plekken.json');
    plek = eigen || P.plekken[0];
    await M.laadBasis([plek.x, -plek.y]);
    kb.src = M.L.url('kaart.webp');
    S = new Speler((x, z, h) => M.vast(x, z, h), doek);
    S.gevoel = +$('#gevoel').value;
    S.bob = $('#bob').checked;
    S.opStap = () => G.stap(KB.binnen || huis() ? 2 : V.grond(S.x, S.z, S.h));
    S.opHinder = (x, z) => M.hinder(x, z, S);
    const jo = $('#joy');
    S.opJoy = (x, y, dx, dy, ren) => {
      // in een voertuig en in de fotostand valt er niets te rennen
      jo.classList.toggle('ren', !!ren && !R.v && !F.aan);
      if (x === undefined) {
        jo.classList.remove('aan');
        return;
      }
      jo.classList.add('aan');
      jo.style.left = x + 'px';
      jo.style.top = y + 'px';
      jo.firstElementChild.style.translate = `${dx * 33}px ${dy * 33}px`;
    };
    R = new Rit({ M, S, kaart: kb, naam: (x, z) => M.dek?.naam(x, z, S.h) || M.naam(x, z) });
    PR = new Progressie({ bewaar, melding });
    if (VORMEN[bewaar.lees('trekker', 'groot')]) R.vorm = bewaar.lees('trekker', 'groot');
    BK = new Balenklus({ M, R, S, G, bewaar, tik, melding, hulp: rijhulp, pad: () => pad });
    TS = new TempoScherm({
      M,
      R,
      tik,
      bewaar,
      melding,
      mag: () => staat === 'lopen' && R.v?.soort === 'auto' && !R.uit && !RC?.aan && !F?.aan && !$('dialog[open]'),
      terug: () => doek.focus(),
    });
    V = new Leven(M);
    V.toon($('#leven').checked);
    VB = new Voetbal(M, {
      schop: (k) => G.schop(k),
      stuit: (k, paal) => G.balstuit(k, paal),
      doelpunt(n) {
        G.doelpunt();
        PAD.tril(0.6, 300);
        melding(n === 1 ? t('Doelpunt!') : t('Doelpunt! Dat is nummer {0}.', n), 2600);
      },
      binnen: () =>
        melding(
          t(
            pad
              ? 'Loop tegen de bal om te dribbelen. Houd A vast en laat los om te schieten. Met Voetbal bovenin begin je een wedstrijd.'
              : tik
                ? 'Loop tegen de bal om te dribbelen. Houd de balknop vast en laat los om te schieten. Met Voetbal bovenin begin je een wedstrijd.'
                : 'Loop tegen de bal om te dribbelen. Houd spatie vast en laat los om te schieten. Met V begin je een wedstrijd.',
          ),
          6500,
        ),
    });
    RG = new Ringen(
      {
        tel: (n) => roep(n || t('Begin!'), 800),
        raak(punten, reeks) {
          G.ring(reeks);
          PAD.tril(0.3, 120);
        },
        mis() {
          G.ringMis();
          roep(t('Gemist'), 700);
        },
        klaar(uitslag) {
          RS.eind();
          if (uitslag.samen) {
            SM.race.binnen(uitslag.duur, uitslag.punten);
            uitslag.wie = raceRijen;
          }
          RS.uitslag(uitslag);
        },
      },
      new RingBeeld(M),
    );
    RS = new RingScherm({ levels: LEVELS, bewaar, open: openVenster, kies: ringBegin, stop: ringStop, kamer: inKamer });
    const seinen = {
      tel(n) {
        roep(n || t('Start!'), 800);
        G.raceTel(n);
      },
      ronde(n, s) {
        roep(n === RC.ronden ? t('Laatste ronde') : t('Ronde {0}', n), 1400);
        melding(t('Rondetijd {0}', raceTijd(s)), 2600);
        G.ring(4);
      },
      plaats(n, oud) {
        if (n < oud) roep(plaatsNaam(n), 900);
      },
      verkeerd: () => roep(t('Verkeerde kant op!'), 1600),
      terug(p) {
        waas();
        if (RC.lucht) R.v.inLucht(p);
        else if (R.v) R.v.neerzetten(p.x, p.z, p.kijk, p.y);
        else S.zet(p.x, p.z, p.kijk, p.y);
        if (R.v) R.R.begin(R.v);
        M.belVers = true;
      },
      duw(v, opzij, klap) {
        if (!R.v) {
          S.vaart += v;
          S.kijk -= opzij * 0.04;
          return;
        }
        // de raceauto veert mee, zie raceauto.js
        if (R.v.wat?.soepel) {
          R.v.duwV += v;
          R.v.opzij += opzij;
        } else {
          R.v.v += v;
          R.v.vz += opzij;
        }
        if (klap) R.opStoot(klap * 0.6, R.v);
      },
      ring(goed, straf) {
        goed ? G.ring(4) : G.ringMis();
        if (!goed) roep(t('Gemist: {0} seconden erbij', straf), 1300);
      },
      klaar(uitslag) {
        raceOp();
        if (uitslag.samen) {
          SM.race.binnen(uitslag.tijd);
          uitslag.wie = raceRijen;
        }
        RZ.uitslag(uitslag);
        if (uitslag.plaats <= 3) G.doelpunt();
      },
    };
    const RB = new RaceBeeld(M);
    RACE.weg = new Race(seinen, (x, z) => M.vast(x, z), RB, {
      dek: () => M.dek,
      verkeer: () => (V.klaar && V.aan ? V.snelweg.A.filter((a) => a.b === 1 && a.x !== undefined) : []),
    });
    RACE.lucht = new Luchtrace(seinen, (x, z) => M.hoogte(x, z), RB, new RingBeeld(M));
    RC = RACE.weg;
    RZ = new RaceScherm({
      banen: RACES,
      bewaar,
      open: openVenster,
      kies: raceBegin,
      stop: raceStop,
      kamer: inKamer,
    });
    $('#un_ja').onclick = () => uitnodiging(true);
    $('#un_nee').onclick = () => uitnodiging(false);
    F = new Foto({ M, S });
    OS = new OrgelScherm(
      $('#orgel'),
      {
        aan: (id, n, registers) => G.orgelAan(id, frequentie(n), registers),
        uit: (id) => G.orgelUit(id),
        stil: () => G.orgelStil(),
        klaar: orgelStop,
      },
      bewaar,
    );
    MT = new Meting(M);
    RL = new Rondleiding($('#gids'), {
      vlieg,
      spring: (h) => spring(P.plekken.find((p) => p.naam === h.plek)),
      opEind(soort, heel) {
        if (soort === 'vlucht' && R.v?.soort === 'heli') {
          R.v.doel = null;
          if (heel) rijhulp('heli');
        }
        if (heel)
          melding(
            t(soort === 'vlucht' ? 'Dat was de rondvlucht. Je vliegt nu zelf.' : 'Dat was de rondleiding.'),
            4200,
          );
      },
    });
    // de test zoekt met window.__samen op een eigen server
    SM = new Samenspel(
      M,
      $('#bordjes'),
      () => ({
        M,
        S,
        R,
        weg: !!W || KB.binnen || !!huis() || staat !== 'lopen',
        toet: performance.now() < toetTot,
      }),
      {
        erbij(id) {
          melding(t('{0} doet mee', t(KLEUREN[id][0])), 2600);
          volgMaker();
        },
        eraf(id) {
          BK.ploeg?.weg(id);
          BK.hooi?.weg(id);
          melding(t('{0} is weg', t(KLEUREN[id][0])), 2600);
        },
        eind(reden) {
          SV.eind(reden);
          if (!SV.d.open) melding($('#sm_fout').textContent, 5000);
        },
        anders() {
          SV.bij();
          autoKleur();
        },
        bal: balHoor,
        balen: (id, b) => BK.ploeg?.hoor(id, b),
        land: (id, b) => BK.hooi?.hoor(id, b),
        hart() {
          BK.ploeg?.stuur();
          BK.hooi?.stuur();
        },
        race: {
          nodig: nodigUit,
          af(reden) {
            raceStop();
            ringStop();
            if (BAL) wedstrijdStop();
            melding(
              reden === 'niemand'
                ? t('Niemand doet mee. Je kunt het wel alleen spelen.')
                : reden === 'telaat'
                  ? t('Het laden duurde te lang. Ze zijn al begonnen.')
                  : t('Het gaat niet door.'),
              4500,
            );
          },
        },
      },
      window.__samen,
    );
    BK.lijn = { SM, melding, verstopt: () => !!W || KB.binnen || !!huis() || RC.aan };
    SV = new SamenScherm({
      spel: SM,
      open: openVenster,
      afst: (p) => afst({ x: p.x, y: -p.z }),
      naar: naarSpeler,
      binnen() {
        autoKleur();
        if (staat !== 'begin') return;
        SM.volg = SM.id > 0;
        if (SM.volg) SV.d.close();
        begin(plek, false);
        volgMaker();
      },
    });
    TR = new Trailer(
      $('#film'),
      { M, R, V, route: P.route },
      {
        opEind() {
          staat = 'begin';
          G.zet(false);
          $('#begin').hidden = false;
          $('#b_film').focus();
        },
        stroom: () => G.stroom(),
      },
    );
    S.opKijk = (dk, dh) => {
      if (F.aan) {
        F.draai(dk, dh);
        return true;
      }
      if (W || OS.open) return true;
      if (!R.v) return false;
      R.R.draai(dk, dh);
      return true;
    };
    R.opZelf = () => melding(t('Je vliegt nu zelf. Kies Volgende om de rondvlucht te hervatten.'), 5200);
    R.opStoot = (k, v) => {
      G.stoot(k, v.lucht);
      PAD.tril(k);
    };
    R.opSchakel = () => G.schakel();
    R.opAuto = (a) => {
      VL = new Vlam(a);
      BR = new Bandenrook(a);
      a.opTurbo = () => G.turbo();
    };
    R.opEffect = (wat, v) => {
      G[wat](Math.hypot(v.x - M.cam.position.x, v.z - M.cam.position.z, v.pos.y - M.cam.position.y));
      if (v === R.v) PAD.tril(wat === 'flare' ? 0.3 : 0.9, wat === 'flare' ? 90 : 420);
    };
    R.opUit = (v) => {
      if (RL.soort === 'vlucht' && v.soort === 'heli') RL.stop();
      toeter(false);
      toonRit();
      waas();
      M.belVers = true;
    };
    R.opGeland = () => {
      if (R.uit) R.klaar();
      else
        melding(
          t({ zacht: 'Zacht geland, netjes!', hard: 'Dat was een harde landing' }[R.v.landing] || 'Geland'),
          R.v.landing ? 2600 : 1500,
        );
    };
    M.seizoen(bewaar.lees('jaar', 'zomer'));
    new Neerslag(M);
    M.G.plaatjes(M.R, tik ? 128 : 224, tik ? 72 : 112);
    stand(beginStand());
    addEventListener('resize', maat);
    S.zet(plek.x, -plek.y, -plek.k * graad);
    staat = 'begin';
    vorig = performance.now();
    requestAnimationFrame(lus);
    $('#begin').classList.add('klaar');
    voertuigKnoppen();
    bijTaal(() => ($('#looptekst').textContent = t(eigen ? 'Ga naar deze plek' : 'Begin met lopen')));
    const b = $('#loop');
    b.disabled = false;
    b.onclick = (e) => begin(plek, e.detail > 0);
    $('#anders').hidden = false;
    setTimeout(() => $('#waas').classList.add('weg'), 120);
    const kamer = /kamer=/.test(location.hash) && leesCode(location.hash);
    if (kamer) SV.toon(kamer);
    rest = M.laadRest().then(
      async () => {
        // de rest vast ophalen zodra het dorp er staat, dan is instappen direct
        try {
          await V.laad(tik);
          V.verkeer.opToeter = (a) => G.toeterVer(a.x, a.z);
          V.trein.opFluit = (x, z) => G.fluit(x, z);
          V.eenden.opKwaak = (x, z) => G.kwaak(x, z);
          // balen horen bij het dorp, maar zonder balen doet de rest het ook
          await BK.laad().catch((e) => console.warn('balen niet geladen', e));
          await VB.laad();
          landAan();
          huizenAan();
          await R.haal('auto');
          await R.haal('heli');
          await R.haal('trekker');
          await R.haal('f35');
          await R.haal('chinook');
          await R.haal('parachute');
        } catch (e) {
          console.error(e);
        }
      },
      () => melding(t('Een deel van het dorp kon niet laden. Ververs de pagina om het opnieuw te proberen.'), 6000),
    );
    window.__md = {
      M,
      S,
      meet,
      spring,
      R,
      get KH() {
        return HZ[0];
      },
      get SB() {
        return HZ[1];
      },
      get MK() {
        return HZ.find((h) => h instanceof Maartenbezoek);
      },
      get BW() {
        return HZ.find((h) => h instanceof Brandweerbezoek);
      },
      get SH() {
        return HZ.find((h) => h instanceof Sporthalbezoek);
      },
      get KL() {
        return HZ.find((h) => h instanceof Klasbezoek);
      },
      get GB() {
        return HZ.find((h) => h instanceof Grapbezoek);
      },
      get RC() {
        return RC;
      },
      RZ,
      get VL() {
        return VL;
      },
      get VO() {
        return VO;
      },
      get BR() {
        return BR;
      },
      V,
      VB,
      BK,
      TS,
      wedstrijd: () => [W, SP],
      F,
      RL,
      TR,
      MT,
      G,
      fiets: () => EF,
      KB,
      OS,
      RG,
      RS,
      SM,
      get LB() {
        return LB;
      },
    };
  } catch (e) {
    console.error(e);
    fout(t('Het laden is mislukt. Controleer je internetverbinding en probeer het opnieuw.'));
  }
})();
