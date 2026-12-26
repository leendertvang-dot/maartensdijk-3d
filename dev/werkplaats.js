import { Speler } from '../src/speler.js';
import { CAMERA } from '../src/rit.js';
import { VORMEN } from '../src/boer.js';

import { SEIZOENEN } from '../src/seizoen.js';

const vind = (s) => document.querySelector(s),
  doek = vind('canvas'),
  info = vind('output');
export async function start(Motor, Rit, EigenFiets) {
  const M = new Motor(doek, '/data/', { werkers: 2 }),
    { plekken } = await M.L.json('plekken.json');
  const plek = vind('#plek'),
    jaar = vind('#jaar'),
    veld = vind('fieldset');
  plekken.forEach((p, i) => plek.add(new Option(p.naam, i)));
  for (const s of Object.keys(SEIZOENEN)) jaar.add(new Option(s, s));
  jaar.value = 'zomer';
  await M.laadBasis([plekken[0].x, -plekken[0].y]);
  M.seizoen(jaar.value);
  M.G.plaatjes(M.R, 192);
  M.kwaliteit('hoog');
  const maat = () => M.maat(doek.clientWidth, doek.clientHeight, Math.min(devicePixelRatio, 1.5));
  maat();
  new ResizeObserver(maat).observe(doek.parentElement);
  const S = new Speler((x, z, h) => M.vast(x, z, h), doek);
  S.losseMuis = true;
  const kaart = new Image();
  kaart.src = '/data/kaart.webp';
  await kaart.decode();
  const R = new Rit({ M, S, kaart, naam: (x, z) => M.naam(x, z) });
  let fiets,
    vrij = false,
    y = 30,
    draaien = false,
    keuze,
    vorig = 0,
    bericht = '',
    waarschuwing = '';
  M.laadRest().catch(() => {
    waarschuwing = 'Een deel van het dorp ontbreekt.';
  });
  jaar.onchange = () => M.seizoen(jaar.value);
  vind('#zon').oninput = (e) => {
    const hoek = (Number(e.target.value) * Math.PI) / 180;
    M.zon.set(-0.844, 0, 0.3758).normalize().multiplyScalar(Math.cos(hoek));
    M.zon.y = Math.sin(hoek);
    M.belVers = true;
  };
  S.opKijk = (a, b) => {
    if (!R.v) return false;
    draai(false);
    R.R.draai(a, b);
    return true;
  };
  function draai(aan) {
    draaien = aan;
    vind('#draai').setAttribute('aria-pressed', String(aan));
  }
  function camera(n) {
    if (!R.v) return;
    draai(false);
    R.camera(n);
    doek.focus();
  }
  vind('#rond').onclick = () => camera('rondom');
  vind('#draai').onclick = () => {
    const aan = !draaien;
    camera('rondom');
    draai(aan);
  };
  vind('#camera').onclick = () => camera();
  vind('#rij').onclick = () => camera('achter');
  vind('#plus').onclick = () => R.R.schuif(0.85);
  vind('#min').onclick = () => R.R.schuif(1 / 0.85);
  doek.onwheel = (e) => {
    if (R.v) {
      e.preventDefault();
      R.R.schuif(Math.exp(0.001 * e.deltaY));
    }
  };
  async function kies(item) {
    if (veld.disabled) return;
    veld.disabled = true;
    S.aan = false;
    S.stop();
    draai(false);
    vind('#knoppen').style.display = 'none';
    bericht = 'Laden…';
    keuze = item;
    for (const knop of veld.querySelectorAll('button')) knop.setAttribute('aria-pressed', 'false');
    try {
      if (R.v) {
        const oud = R.v;
        R.klaar();
        M.eigen = null;
        oud.toon(false);
      }
      if (S.fiets) {
        fiets.af();
        fiets.toon(false);
      }
      S.fiets = false;
      const p = plekken[plek.selectedIndex];
      S.zet(p.x, -p.y, (-(p.k || 0) * Math.PI) / 180);
      vrij = item.soort === 'vrij';
      y = 32;
      if (vrij) S.hoogte = -0.5;
      if (item.soort === 'fiets') {
        fiets ||= await EigenFiets.laad(M);
        S.fiets = true;
        fiets.achter = true;
        fiets.op(S);
      } else if (item.soort in CAMERA) {
        if (item.vorm && !(await R.wissel(item.vorm))) throw Error('Onvoldoende ruimte voor deze trekker.');
        if (!(await R.neem(item.soort))) throw Error('Geen ruimte. Kies een andere startplek.');
        camera('rondom');
        vind('#knoppen').style.display = 'flex';
      }
      M.belVers = true;
      item.knop.setAttribute('aria-pressed', 'true');
      bericht = '';
    } catch (e) {
      bericht = e.message;
      console.error(e);
    } finally {
      veld.disabled = false;
      S.aan = true;
      doek.focus();
    }
  }
  const namen = { auto: 'Sportwagen', heli: 'Helikopter', f35: 'F-35', chinook: 'Chinook' };
  function groep(titel, items) {
    const kop = document.createElement('h2'),
      lijst = document.createElement('section');
    kop.textContent = titel;
    vind('#lijst').append(kop, lijst);
    for (const item of items) {
      const b = (item.knop = document.createElement('button'));
      b.textContent = item.naam;
      b.onclick = () => kies(item);
      lijst.append(b);
    }
  }
  const lopen = { naam: 'Lopen', soort: 'lopen' };
  groep('Dorp', [lopen, { naam: 'Vrij vliegen', soort: 'vrij' }, { naam: 'Fiets', soort: 'fiets' }]);
  groep(
    'Voertuigen',
    Object.keys(CAMERA)
      .filter((s) => !['trekker', 'parachute'].includes(s))
      .map((soort) => ({ soort, naam: namen[soort] || soort })),
  );
  groep(
    'Machines',
    Object.keys(VORMEN).map((vorm) => ({ vorm, soort: 'trekker', naam: 'Trekker ' + vorm })),
  );
  plek.onchange = () => kies(keuze);
  veld.disabled = false;
  await kies(lopen);
  function beeld(nu) {
    const dt = Math.min(0.06, (nu - vorig) / 1000);
    vorig = nu;
    let p;
    if (!veld.disabled) {
      if (R.v) {
        if (draaien) R.R.draai(dt * 0.55, 0);
        p = R.tik(dt);
      } else if (vrij) {
        const t = S.t,
          a = ((t.v || 0) - (t.a || 0)) * dt * 25,
          b = ((t.r || 0) - (t.l || 0)) * dt * 25;
        S.x += Math.cos(S.kijk) * b - Math.sin(S.kijk) * a;
        S.z -= Math.cos(S.kijk) * a + Math.sin(S.kijk) * b;
        y = Math.min(400, Math.max(1.7, y + dt * 18 * ((t.op || 0) - (t.snel || 0))));
      } else {
        S.tik(dt);
        if (S.fiets) p = fiets.tik(dt, S, (...a) => R.R.ruimte(...a));
      }
    }
    if (p) M.teken(p.x, p.y, p.z, p.kijk, p.hoogte, dt, p.o);
    else M.teken(S.x, vrij ? y : S.oog + S.h, S.z, S.kijk, S.hoogte, dt);
    const v = R.v,
      stand = v ? CAMERA[v.soort][R.R.stand[v.soort]] : '';
    const tekst =
      bericht ||
      [
        keuze.naam,
        stand,
        v?.voet ? 'Botsvlak ' + (2 * v.voet[0]).toFixed(2) + ' × ' + (2 * v.voet[1]).toFixed(2) + ' m' : '',
        'X ' + S.x.toFixed(1) + ' · Z ' + S.z.toFixed(1),
        M.R.info.render.triangles + ' driehoeken',
        waarschuwing,
      ]
        .filter(Boolean)
        .join('  ·  ');
    if (info.textContent !== tekst) info.textContent = tekst;
    requestAnimationFrame(beeld);
  }
  requestAnimationFrame(beeld);
}
