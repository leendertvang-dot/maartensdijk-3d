import { Motor, STAND } from './motor.js';
import { Speler } from './speler.js';
import { Geluid } from './geluid.js';
import { Rit } from './rit.js';
import { STANDEN } from './camera.js';
import { Leven } from './leven.js';
import { Foto } from './foto.js';
import { Pad } from './pad.js';
import { Rondleiding } from './rondleiding.js';
import { Meting, STAND_NAAM } from './meting.js';
import { Voetbal } from './voetbal.js';
import { Scorebord } from './scorebord.js';
import { t, getal, bijTaal, zetTaal } from './taal.js';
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
let M,
  S,
  P,
  G = new Geluid(),
  staat = 'laden',
  kwal = bewaar.lees('kw', 'auto'),
  plek = null,
  meldT = 0,
  R, // auto, trekker, helikopter en F-35
  V, // verkeer, vogels en eenden
  F, // fotostand
  RL, // rondleiding
  MT, // snelheid meten
  VB, // voetballen op het schoolplein
  SB, // en het scorebord daarvan
  DORP, // klaar als het hele dorp geladen is
  pad = null; // standen van de spelcontroller, als die er is
bijTaal(() => {
  $('#hulp').innerHTML = t(
    tik
      ? 'Links slepen om te lopen, verder slepen om te rennen. Rechts slepen om rond te kijken.'
      : '<kbd>W A S D</kbd> of pijltjes om te lopen, muis om rond te kijken, <kbd>Shift</kbd> rennen. <kbd>F</kbd> fiets, <kbd>R</kbd> auto, <kbd>X</kbd> trekker, <kbd>H</kbd> helikopter, <kbd>J</kbd> F-35, <kbd>M</kbd> kaart, <kbd>P</kbd> foto.',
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
function stand(n) {
  M.kwaliteit(n);
  maat();
  meet.reset();
}
// ---- automatische kwaliteit ----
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
    if (this.t.length < 70) return;
    const s = [...this.t].sort((a, b) => a - b),
      m = s[35],
      z = s[60];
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
    const r = ['laag', 'midden', 'hoog'],
      i = r.indexOf(M.stand),
      B = M.B,
      top = M.s.in;
    if (m > 24) {
      const bodem = m > 34 ? 0.46 : 0.56;
      if (B.schaal > bodem) B.schaal = Math.max(bodem, B.schaal * (m > 34 ? 0.86 : 0.93));
      else if (i > 0 && m > 42) {
        this.hoger = false;
        stand(r[i - 1]);
      }
      this.slot = 0;
      this.wacht = nu + 500;
    } else if (m < 17.6 && z < 21) {
      if (++this.slot >= 2) {
        this.slot = 0;
        if (B.schaal < top - 0.01) B.schaal = Math.min(top, B.schaal * 1.07);
        else if (this.hoger && i < 2 && !(tik && i > 0)) stand(r[i + 1]);
        this.wacht = nu + 500;
      }
    } else this.slot = 0;
  },
};
// ---- lopen, springen ----
function spring(p, vlot) {
  const w = $('#waas');
  w.classList.add('snel');
  w.classList.remove('weg');
  setTimeout(
    () => {
      if (R?.v) R.breng(p.x, -p.y);
      else S.zet(p.x, -p.y, -p.k * graad);
      M.belVers = true;
      w.classList.add('weg');
      setTimeout(() => w.classList.remove('snel'), 300);
      if (p.naam) melding(p.naam, 1800);
    },
    vlot ? 0 : 190,
  );
}
/** hoe: niets is lopen, anders 'auto', 'trekker', 'heli', 'f35' of 'rond' (rondvlucht) */
function begin(p, metMuis, hoe) {
  staat = 'lopen';
  body.classList.remove('start');
  $('#begin').hidden = true;
  $('#spel').hidden = false;
  S.aan = true;
  geluid(bewaar.lees('geluid', true));
  spring(p);
  doek.focus();
  if (!tik && metMuis && hoe !== 'rond') {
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
              ? voetbal()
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
        ['Camera', 'andere stand'],
      ]
    : [
        ['W S', 'gas en rem'],
        ['A D', 'sturen'],
        ['Spatie', 'handrem'],
        ['C', 'andere camera'],
        ['Muis', 'rondkijken, wiel zoomt'],
        ['T', 'toeteren'],
        ['R', 'uitstappen'],
      ],
  autoPad: [
    ['RT LT', 'gas en rem'],
    ['Linker stick', 'sturen'],
    ['B', 'handrem'],
    ['X', 'toeteren'],
    ['Y', 'andere camera'],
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
  bal: [
    ['W A S D', 'lopen'],
    ['Shift', 'sprinten'],
    ['Spatie', 'schieten, langer is harder; zonder bal een sliding'],
    ['E', 'afspelen, of de bal afpakken'],
    ['Q', 'andere speler'],
    ['V', 'stoppen'],
  ],
  balDuim: [
    ['Links slepen', 'lopen, verder slepen is sprinten'],
    ['Schiet', 'langer is harder; zonder bal een sliding'],
    ['Pas', 'afspelen, of de bal afpakken'],
  ],
  balPad: [
    ['Linker stick', 'lopen'],
    ['RT', 'sprinten'],
    ['B', 'schieten, langer is harder; zonder bal een sliding'],
    ['A', 'afspelen, of de bal afpakken'],
    ['LB', 'andere speler'],
  ],
};
HULP.trekker = tik ? HULP.auto : [...HULP.auto.slice(0, -1), ['X', 'uitstappen']];
HULP.trekkerPad = HULP.autoPad;
HULP.f35 = tik
  ? [['Pijlen', 'omhoog en omlaag'], ['Links slepen', 'gas, rem en sturen'], ...HULP.heli.slice(2)]
  : [
      ['Spatie', 'omhoog'],
      ['Shift', 'omlaag'],
      ['W S', 'gas en rem'],
      ['A D', 'draaien'],
      ['C', 'andere camera'],
      ['J', 'landen en uitstappen'],
    ];
HULP.f35Pad = [
  ['RT LT', 'omhoog en omlaag'],
  ['Linker stick', 'gas, rem en sturen'],
  ['Y', 'andere camera'],
  ['Kruisje omhoog', 'landen en uitstappen'],
];
HULP.voetbal = tik ? HULP.balDuim : HULP.bal;
HULP.voetbalPad = HULP.balPad;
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
  $('#k_camera').hidden = $('#meter').hidden = !s;
  $('#m_hoogvak').hidden = !lucht;
  $('#duim').hidden = !s || !tik;
  $('#d_op').hidden = $('#d_neer').hidden = !lucht;
  $('#d_hand').hidden = $('#d_toet').hidden = !s || lucht;
  body.classList.toggle('rijdt', !!s);
  rijhulp(s);
}
async function rijd(soort) {
  if (staat !== 'lopen' || R.wacht) return;
  if (R.v) {
    const zelfde = R.v.soort === soort,
      r = R.stapUit();
    if (r === 'landt') {
      RL.stop();
      return melding(t('Hij landt zelf. Nog een keer drukken: meteen op de grond.'), 4200);
    }
    if (r === 'terug') {
      RL.stop();
      return melding(t('Hij vliegt terug naar het dorp en landt daar. Nog een keer drukken: meteen daarheen.'), 5200);
    }
    if (r === 'buiten') return melding(t('Hier kun je niet uitstappen. Vlieg eerst terug naar het dorp.'), 3600);
    if (r === 'remt' || zelfde) return;
  }
  RL.stop();
  const v = await stapIn(soort);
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
  })[soort];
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
// ---- voetballen ----
async function voetbal() {
  if (staat !== 'lopen' || VB.wacht) return;
  VB.wacht = true;
  RL.stop();
  if (S.fiets) fiets(false);
  const w = setTimeout(() => melding(t('Het veld wordt klaargelegd'), 30000), 250);
  try {
    await Promise.all([VB.haal(), DORP]);
    if (staat !== 'lopen') return;
    if (R.v) R.klaar();
    staat = 'voetbal';
    body.classList.add('voetbal');
    S.stop();
    S.losseMuis = true;
    document.exitPointerLock?.();
    $('#vb_mee').hidden = true;
    opnieuw();
  } catch (e) {
    console.error(e);
    clearTimeout(w);
    melding(t('Het laden is mislukt. Controleer je internetverbinding en probeer het opnieuw.'), 4500);
  } finally {
    clearTimeout(w);
    VB.wacht = false;
  }
}
function opnieuw() {
  SB.toon(true);
  VB.begin();
  $('#melding').classList.remove('aan');
  waas();
  M.belVers = true;
  rijhulp('voetbal');
  doek.focus();
}
function stopVoetbal() {
  if (staat !== 'voetbal') return;
  VB.stop();
  SB.toon(false);
  staat = 'lopen';
  body.classList.remove('voetbal');
  S.losseMuis = false;
  S.stop();
  S.zet(...VB.uitgang);
  waas();
  M.belVers = true;
  toonRit();
  doek.focus();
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
  $('#melding').classList.remove('aan');
  if (staat === 'begin') return begin(P.plekken[0], false, soort === 'vlucht' ? 'rond' : 'gids');
  RL.stop();
  if (soort === 'lopend' && R.v) R.klaar();
  RL.begin(soort);
}
// ---- fotostand ----
function foto(a) {
  if (staat !== 'lopen' || a === F.aan || F.bezig) return;
  body.classList.toggle('foto', a);
  $('#fotobalk').hidden = !a;
  S.stop();
  if (a) {
    // de muis los, anders kun je niet bij de knoppen
    F.slot = !!document.pointerLockElement;
    document.exitPointerLock?.();
    F.begin();
    zoomBalk();
  } else {
    F.aan = false;
    M.belVers = true;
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
function toeter(a) {
  if (R?.v && !R.v.lucht) G.toeter(a);
  else {
    G.toeter(false);
    if (S.fiets && !R?.v) G.toeter(a, true);
  }
}
function camera(n, terug) {
  if (!R?.v || F.aan) return;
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
function fiets(a) {
  if (a && R?.v) return rijd(R.v.soort);
  S.fiets = a;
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
    { heli: h, f35: j, auto: a, trekker: b } = R?.vloot || {},
    binnen = v?.U.uBinnen.value && !F.aan ? 1 : 0,
    leeft = V?.klaar && V.aan,
    q = leeft && V.verkeer.dichtbij(c.x, c.z);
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
    verkeer: q && { d: q.d, x: q.a.x, z: q.a.z, v: q.a.v },
    trein: leeft && V.trein.dichtbij(c.x, c.z),
    bel: leeft && V.trein.overweg.rood && V.trein.overweg.m,
    plekken: V?.plekken,
    ganzen: leeft && V.vogels.ganzen(c),
  });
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
// ---- kaart ----
const kaart = $('#kaart'),
  kies = $('#kies');
const K = {
  s: 1,
  x: 0,
  y: 0,
  min: 0.2,
  zet() {
    const v = $('.kaartvlak').getBoundingClientRect(),
      W = 1890 * this.s,
      H = 1280 * this.s;
    this.x = W < v.width ? (v.width - W) / 2 : Math.min(0, Math.max(v.width - W, this.x));
    this.y = H < v.height ? (v.height - H) / 2 : Math.min(0, Math.max(v.height - H, this.y));
    const b = $('#blad');
    b.style.transform = `translate(${this.x}px,${this.y}px) scale(${this.s})`;
    b.style.setProperty('--p', 1 / this.s);
  },
  pas() {
    const v = $('.kaartvlak').getBoundingClientRect();
    this.min = Math.min(v.width / 1890, v.height / 1280);
    this.s = Math.max(v.width / 1890, v.height / 1280);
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
    const [west, zuid, oost, noord] = M.I.rand;
    this.kx = Math.max(15, Math.min(oost - west - 15, x));
    this.ky = Math.max(15, Math.min(noord - zuid - 15, y));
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
  const [west, zuid, oost, noord] = M.I.rand,
    x = west + a,
    y = noord - b;
  if (x < west + 15 || x > oost - 15 || y < zuid + 15 || y > noord - 15) return;
  ga({ x, y, k: -S.kijk / graad }, metMuis);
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
document.querySelectorAll('.dicht').forEach((b) => (b.onclick = () => b.closest('dialog').close()));
document.querySelectorAll('dialog').forEach((d) =>
  d.addEventListener('click', (e) => {
    if (e.target === d) d.close();
  }),
);
$('#k_kaart').onclick = $('#mini').onclick = $('#plekstart').onclick = openKaart;
$('#k_menu').onclick = openMenu;
$('#k_fiets').onclick = () => fiets(!S.fiets);
$('#k_auto').onclick = () => rijd('auto');
$('#k_trekker').onclick = () => rijd('trekker');
$('#k_heli').onclick = () => rijd('heli');
$('#k_f35').onclick = () => rijd('f35');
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
$('#b_voetbal').onclick = () => begin(plek, false, 'voetbal');
$('#vb_mee').onclick = voetbal;
// knoppen die je vasthoudt
for (const [id, k] of [
  ['#d_op', 'op'],
  ['#d_neer', 'neer'],
  ['#d_hand', 'hand'],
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
for (const knop of document.querySelectorAll('.balk button, #mini')) {
  knop.addEventListener('pointerup', (e) => {
    if (e.pointerType !== 'touch' || e.isPrimary) return;
    if (knop.contains(document.elementFromPoint(e.clientX, e.clientY))) knop.click();
  });
}
addEventListener('keydown', (e) => {
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'KeyM' && kaart.open) return kaart.close();
  if (staat === 'voetbal' && !$('dialog[open]')) {
    if (e.code === 'KeyV' || e.code === 'Escape') stopVoetbal();
    else if (e.code === 'KeyG') geluid($('#k_geluid').getAttribute('aria-pressed') !== 'true');
    else if (['Space', 'KeyE', 'KeyQ'].includes(e.code) && e.target.tagName !== 'BUTTON')
      VB.tikje({ Space: 'schiet', KeyE: 'pas', KeyQ: 'wissel' }[e.code]);
    return;
  }
  if (staat !== 'lopen' || $('dialog[open]')) return;
  if (F.aan) {
    if (e.code === 'KeyP' || e.code === 'Escape') foto(false);
    else if (e.code === 'Enter' && e.target.tagName !== 'BUTTON') maakFoto();
    return;
  }
  if (e.code === 'KeyM') openKaart();
  else if (e.code === 'KeyF') fiets(!S.fiets);
  else if (e.code === 'KeyR') rijd('auto');
  else if (e.code === 'KeyX') rijd('trekker');
  else if (e.code === 'KeyH') rijd('heli');
  else if (e.code === 'KeyJ') rijd('f35');
  else if (e.code === 'KeyP') foto(true);
  else if (e.code === 'KeyV') voetbal();
  else if (e.code === 'KeyT') toeter(true);
  else if (RL.aan && e.code === 'KeyN') RL.ga(RL.i + 1);
  else if (RL.aan && e.code === 'KeyB') RL.ga(RL.i - 1);
  else if (e.code === 'KeyC') camera(undefined, e.shiftKey);
  else if (/^Digit[1-9]$/.test(e.code) && R?.v && +e.code[5] <= STANDEN[R.v.soort].length) camera(+e.code[5] - 1);
  else if (e.code === 'KeyG') geluid($('#k_geluid').getAttribute('aria-pressed') !== 'true');
});
addEventListener('keyup', (e) => e.code === 'KeyT' && toeter(false));
addEventListener('blur', () => toeter(false));
// een tabblad op de achtergrond hoort stil te zijn, anders blijft de rotor doordraaien
document.addEventListener('visibilitychange', () => (document.hidden ? G.c?.suspend() : G.c?.resume()));
// ---- spelcontroller ----
const ALS = {
  // in een venster of op het startscherm loop je met het kruisje langs de knoppen
  loop(stap) {
    const d = $('dialog[open]') || (staat === 'begin' ? $('#begin') : null);
    if (!d) return false;
    const l = [...d.querySelectorAll('button,input,a,summary')].filter(
        (e) => !e.disabled && e.offsetParent && e.tabIndex >= 0,
      ),
      i = l.indexOf(document.activeElement);
    l[(i + stap + l.length) % l.length]?.focus({ focusVisible: true });
    return true;
  },
};
const PAD = new Pad({
  gekoppeld: () => staat === 'lopen' && melding(t('Spelcontroller gevonden'), 2200),
  a(in_) {
    if (!in_) return;
    const e = document.activeElement;
    if ($('dialog[open]')) e?.click?.();
    else if (staat === 'begin') (e?.tagName === 'BUTTON' ? e : $('#loop')).click();
    else if (F?.aan) maakFoto();
    else if (RL?.aan) RL.ga(RL.i + 1);
  },
  b(in_) {
    if (!in_) return;
    const d = $('dialog[open]');
    if (d) d.close();
    else if (F?.aan) foto(false);
  },
  x: (in_) => staat === 'lopen' && toeter(in_),
  y: (in_) => in_ && staat === 'lopen' && !$('dialog[open]') && camera(),
  start: (in_) => in_ && staat === 'lopen' && ($('#menu').open ? $('#menu').close() : openMenu()),
  terug: (in_) => in_ && staat === 'lopen' && (kaart.open ? kaart.close() : openKaart()),
  op: (in_) => in_ && !ALS.loop(-1) && staat === 'lopen' && rijd('heli'),
  neer: (in_) => in_ && !ALS.loop(1) && staat === 'lopen' && foto(!F.aan),
  links: (in_) => in_ && !ALS.loop(-1) && staat === 'lopen' && rijd('auto'),
  rechts: (in_) => in_ && !ALS.loop(1) && staat === 'lopen' && fiets(!S.fiets),
});
document.querySelectorAll('[name=kw]').forEach((r) => {
  r.checked = r.value === kwal;
  r.onchange = () => {
    kwal = r.value;
    bewaar.zet('kw', kwal);
    meet.hoger = true;
    stand(kwal === 'auto' ? (tik ? 'laag' : 'midden') : kwal);
  };
});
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
  rijhulp(R?.v?.soort);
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
  ],
  [
    'Auto',
    ['R', 'instappen en uitstappen'],
    ['W S, A D', 'gas en rem, sturen'],
    ['Spatie', 'handrem'],
    ['T', 'toeteren, op de fiets bellen'],
  ],
  [
    'Helikopter',
    ['H', 'instappen, landen en uitstappen'],
    ['Spatie, Shift', 'omhoog en omlaag'],
    ['W S, A D', 'vooruit en achteruit, draaien'],
    ['Q E', 'opzij'],
  ],
  [
    'Voetballen',
    ['V', 'beginnen en stoppen'],
    ['Spatie', 'schieten, of een sliding'],
    ['E', 'afspelen, of de bal afpakken'],
    ['Q', 'andere speler'],
  ],
  [
    'Camera en scherm',
    ['C, 1 tot 7', 'andere camera'],
    ['Wiel', 'dichterbij en verder weg'],
    ['P', 'foto maken'],
    ['M', 'kaart'],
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
  if (R.v) R.klaar();
  RL.stop();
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
    s = R?.v ? (R.v.lucht ? 0.8 : 1.2) : 1.75;
  mk.fillStyle = '#d9e8c7';
  mk.fillRect(0, 0, 336, 336);
  mk.imageSmoothingQuality = 'high';
  mk.drawImage(kb, 168 - x * s, 168 - y * s, 1890 * s, 1280 * s);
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
  const n = M.naam(S.x, S.z);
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
    vorig = nu;
    return;
  }
  const ruw = nu - vorig,
    dt = Math.min(0.05, ruw / 1000);
  vorig = nu;
  if (ruw < 200) meet.voeg(ruw, nu);
  if (staat === 'begin') {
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
  if (staat === 'voetbal') {
    R.stil(dt);
    leef(dt);
    const c = VB.tik(dt, S, S.pad, !!$('dialog[open]'));
    M.teken(c.x, c.y, c.z, c.kijk, c.hoogte, dt, c.o);
    if (nu > gt) {
      gt = nu + 90;
      werkGeluidBij();
    }
    return;
  }
  if (F.aan) {
    // de wereld staat stil, alleen de camera beweegt
    F.tik(dt, R.duim, S.pad);
    for (const v of M.vloot) v.vorig.copy(v.nu);
    V.zet();
    if (!F.bezig) F.teken();
    if (nu > mt) {
      mt = nu + 90;
      werkGeluidBij();
    }
    return;
  }
  R.stil(dt);
  leef(dt);
  const p = R.v && R.tik(dt);
  RL.tik(dt, R.v?.soort === 'heli' ? R.v : null);
  if (p) M.teken(p.x, p.y, p.z, p.kijk, p.hoogte, dt, p.o);
  else {
    S.tik(dt);
    const c = Math.cos(S.kijk),
      s = Math.sin(S.kijk);
    M.teken(S.x + c * S.dx, S.oog + S.dy + (M.ophoging?.(S.x, S.z) || 0), S.z - s * S.dx, S.kijk, S.hoogte, dt);
  }
  if (nu > gt) {
    // toerentallen lopen vloeiender mee als het geluid vaker wordt bijgesteld dan de meters
    gt = nu + (R.v ? 30 : 90);
    werkGeluidBij();
  }
  if (nu > mt) {
    mt = nu + 90;
    if (R.v) {
      $('#m_snel').textContent = Math.round(R.v.snelheid * 3.6);
      if (R.v.lucht) $('#m_hoog').textContent = Math.round(R.v.pos.y);
    }
    mini();
    straat(nu);
    $('#vb_mee').hidden = !!R.v || !VB.veld || VB.wacht || VB.afstand(S.x, S.z) > 9;
  }
}
/** verkeer en dieren weten waar jij bent, en wat er geparkeerd staat */
function leef(dt) {
  if (!V.klaar) return;
  const v = R.v,
    vliegt = v?.lucht && !v.staat,
    k = v ? v.kijk : S.kijk,
    vaart = v && !v.lucht ? v.v : 0,
    maat = (q) => ({ auto: [4.5, 2, 1.3], trekker: [4.3, 2.2, 2.7], f35: [15.6, 10.7, 4.4] })[q.soort] || [9, 3, 3],
    stil = M.vloot
      .filter((q) => q !== v && q.g.visible && q.staat !== false)
      .map((q) => ({ x: q.x, z: q.z, maat: maat(q) }));
  V.tik(
    dt,
    vliegt
      ? null
      : v
        ? { x: v.x, z: v.z, vx: -Math.sin(k) * vaart, vz: -Math.cos(k) * vaart, maat: maat(v) }
        : { x: S.x, z: S.z, vx: S.vx, vz: S.vz, maat: S.fiets ? [1.8, 0.7, 1.7] : [0.6, 0.6, 1.8] },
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
    S = new Speler(M.bots, M.I.h, doek);
    S.gevoel = +$('#gevoel').value;
    S.bob = $('#bob').checked;
    S.opStap = () => G.stap(V.grond(S.x, S.z));
    S.opHinder = (x, z) => M.hinder(x, z);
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
    R = new Rit({ M, S, kaart: kb, naam: (x, z) => M.naam(x, z) });
    V = new Leven(M);
    V.toon($('#leven').checked);
    F = new Foto({ M, S });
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
    VB = new Voetbal(M);
    SB = new Scorebord({
      knop(naam, a) {
        VB.knop[naam] = a;
        if (a) VB.tikje(naam);
      },
      opnieuw,
      stop: stopVoetbal,
    });
    VB.opSein = (soort, k, pan) => {
      G.voetbal(soort, k, pan);
      if (soort === 'fluit' && VB.w.fase === 'einde') setTimeout(() => VB.aan && SB.uitslag(VB.w), 1600);
      if (soort === 'doelpunt' || soort === 'paal') PAD.tril(soort === 'paal' ? 0.4 : 0.8);
    };
    VB.opStand = (w) => SB.zet(w);
    VB.opSnede = () => (M.belVers = true);
    S.opKijk = (dk, dh) => {
      if (staat === 'voetbal') return true;
      if (F.aan) {
        F.draai(dk, dh);
        return true;
      }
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
    R.opUit = (v) => {
      if (RL.soort === 'vlucht' && v.soort === 'heli') RL.stop();
      toeter(false);
      toonRit();
      waas();
      M.belVers = true;
    };
    R.opGeland = () => {
      if (R.uit) R.klaar();
      else melding(t('Geland'), 1500);
    };
    M.G.plaatjes(M.R, tik ? 128 : 224, tik ? 72 : 112);
    stand(kwal === 'auto' ? (tik ? 'laag' : 'midden') : kwal);
    addEventListener('resize', maat);
    S.zet(plek.x, -plek.y, -plek.k * graad);
    staat = 'begin';
    vorig = performance.now();
    requestAnimationFrame(lus);
    $('#begin').classList.add('klaar');
    bijTaal(() => ($('#looptekst').textContent = t(eigen ? 'Ga naar deze plek' : 'Begin met lopen')));
    const b = $('#loop');
    b.disabled = false;
    b.onclick = (e) => begin(plek, e.detail > 0);
    $('#anders').hidden = false;
    setTimeout(() => $('#waas').classList.add('weg'), 120);
    DORP = M.laadRest();
    DORP.then(
      async () => {
        // de rest vast ophalen zodra het dorp er staat, dan is instappen direct
        try {
          await V.laad(tik);
          V.verkeer.opToeter = (a) => G.toeterVer(a.x, a.z);
          V.trein.opFluit = (x, z) => G.fluit(x, z);
          V.eenden.opKwaak = (x, z) => G.kwaak(x, z);
          await R.haal('auto');
          await R.haal('heli');
          await R.haal('trekker');
          await R.haal('f35');
          await VB.haal();
        } catch (e) {
          console.error(e);
        }
      },
      () => melding(t('Een deel van het dorp kon niet laden. Ververs de pagina om het opnieuw te proberen.'), 6000),
    );
    window.__md = { M, S, meet, R, V, F, RL, MT, G, VB };
  } catch (e) {
    console.error(e);
    fout(t('Het laden is mislukt. Controleer je internetverbinding en probeer het opnieuw.'));
  }
})();
