import { Motor, STAND } from './motor.js';
import { Speler } from './speler.js';
import { Geluid } from './geluid.js';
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
  meldT = 0;
const hulp = $('#hulp');
hulp.innerHTML = tik
  ? 'Links slepen om te lopen, rechts slepen om rond te kijken.'
  : '<kbd>W A S D</kbd> of pijltjes om te lopen, muis om rond te kijken, <kbd>Shift</kbd> rennen, <kbd>F</kbd> fiets, <kbd>M</kbd> kaart.';
function fout(t) {
  $('#looptekst').textContent = 'Opnieuw proberen';
  const b = $('#loop');
  b.disabled = false;
  b.onclick = () => location.reload();
  $('.uitleg').textContent = t;
  $('.laadlijn').hidden = true;
}
function melding(t, ms = 3200) {
  const m = $('#melding');
  m.textContent = t;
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
      el.textContent = `Nu: ${Math.round(1000 / m)} beelden per seconde op ${M.b} × ${M.h}, stand ${{ laag: 'licht', midden: 'normaal', hoog: 'hoog', ultra: 'zeer hoog' }[M.stand]}, rekent ${Math.round(M.B.schaal * 100)}%.`;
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
      S.zet(p.x, -p.y, -p.k * graad);
      M.belVers = true;
      w.classList.add('weg');
      setTimeout(() => w.classList.remove('snel'), 300);
      if (p.naam) melding(p.naam, 1800);
    },
    vlot ? 0 : 190,
  );
}
function begin(p, metMuis) {
  staat = 'lopen';
  body.classList.remove('start');
  $('#begin').hidden = true;
  $('#spel').hidden = false;
  S.aan = true;
  geluid(bewaar.lees('geluid', true));
  spring(p);
  doek.focus();
  if (!tik && metMuis) {
    try {
      doek.requestPointerLock()?.catch?.(() => {});
    } catch {}
    setTimeout(() => melding('Beweeg de muis om rond te kijken. Met Esc krijg je de muis terug.', 5200), 1500);
  }
}
function fiets(a) {
  S.fiets = a;
  $('#k_fiets').setAttribute('aria-pressed', a);
  melding(a ? 'Je zit op de fiets' : 'Je loopt weer', 1500);
}
function geluid(a) {
  if (a) G.start();
  G.zet(a);
  bewaar.zet('geluid', a);
  $('#k_geluid').setAttribute('aria-pressed', a);
}
function werkGeluidBij() {
  G.tik({ boom: M.groenheid(S.x, S.z), weg: Math.max(0, S.x + 1120), fiets: S.fiets ? S.snelheid : 0 });
}
function openVenster(d) {
  document.exitPointerLock?.();
  S.stop();
  if (S.fiets) werkGeluidBij();
  d.showModal();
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
      naam || 'Geen straatnaam',
      dx && Math.abs(dx) + (dx > 0 ? ' m oost' : ' m west'),
      dy && Math.abs(dy) + (dy > 0 ? ' m noord' : ' m zuid'),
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
  return d < 995 ? Math.max(0, Math.round(d / 10) * 10) + ' m' : (d / 1000).toFixed(1).replace('.', ',') + ' km';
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
  kaart.addEventListener('close', () => pt.clear());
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
$('#k_menu').onclick = () => openVenster($('#menu'));
$('#k_fiets').onclick = () => fiets(!S.fiets);
$('#k_geluid').onclick = () => geluid($('#k_geluid').getAttribute('aria-pressed') !== 'true');
// Met een duim op de joystick levert een tik van de andere hand geen gewone klik op.
for (const knop of document.querySelectorAll('#knoppen button, #mini')) {
  knop.addEventListener('pointerup', (e) => {
    if (e.pointerType !== 'touch' || e.isPrimary) return;
    if (knop.contains(document.elementFromPoint(e.clientX, e.clientY))) knop.click();
  });
}
addEventListener('keydown', (e) => {
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'KeyM' && kaart.open) return kaart.close();
  if (staat !== 'lopen' || $('dialog[open]')) return;
  if (e.code === 'KeyM') openKaart();
  else if (e.code === 'KeyF') fiets(!S.fiets);
  else if (e.code === 'KeyG') geluid($('#k_geluid').getAttribute('aria-pressed') !== 'true');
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
    $('#deel').textContent = 'Link gekopieerd';
  } catch {
    prompt('Link naar deze plek', u);
  }
  setTimeout(() => ($('#deel').textContent = 'Kopieer link naar deze plek'), 2200);
};
// ---- minikaart ----
const mk = $('#mini canvas').getContext('2d'),
  kb = $('#kaartbeeld');
function mini() {
  if (!kb.complete) return;
  const [x, y] = K.punt(S.x, -S.z),
    s = 1.75;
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
  S.tik(dt);
  const c = Math.cos(S.kijk),
    s = Math.sin(S.kijk);
  M.teken(S.x + c * S.dx, S.oog + S.dy, S.z - s * S.dx, S.kijk, S.hoogte, dt);
  if (nu > mt) {
    mt = nu + 90;
    mini();
    straat(nu);
    werkGeluidBij();
  }
}
(async () => {
  if (!document.createElement('canvas').getContext('webgl2'))
    return fout('Je browser kan geen WebGL 2 tonen. Probeer een recente versie van Chrome, Edge, Firefox of Safari.');
  try {
    const h = location.hash.slice(1).split(',').map(Number),
      eigen = h.length === 3 && h.every(isFinite) ? { x: h[0], y: h[1], k: h[2] } : null;
    M = new Motor(doek, 'data/', { werkers: tik ? 2 : 3, klein: tik });
    M.opVoortgang = (f) => {
      const q = Math.round(f * 100);
      $('#laad').style.width = q + '%';
      $('.laadlijn').setAttribute('aria-valuenow', q);
      if (staat === 'laden') $('#looptekst').textContent = `Het dorp laden, ${q}%`;
    };
    doek.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      document.exitPointerLock?.();
      staat = 'fout';
      $('#begin').hidden = false;
      $('#spel').hidden = true;
      fout(
        'De grafische kaart is gestopt met tekenen. Laad de pagina opnieuw, of kies daarna een lichtere beeldkwaliteit.',
      );
    });
    P = await M.L.json('plekken.json');
    plek = eigen || P.plekken[0];
    await M.laadBasis([plek.x, -plek.y]);
    kb.src = M.L.url('kaart.webp');
    S = new Speler(M.bots, M.I.h, doek);
    S.gevoel = +$('#gevoel').value;
    S.bob = $('#bob').checked;
    S.opStap = () => G.stap(M.bodem(S.x, S.z));
    const jo = $('#joy');
    S.opJoy = (x, y, dx, dy) => {
      if (x === undefined) {
        jo.classList.remove('aan');
        return;
      }
      jo.classList.add('aan');
      jo.style.left = x + 'px';
      jo.style.top = y + 'px';
      jo.firstElementChild.style.translate = `${dx * 33}px ${dy * 33}px`;
    };
    M.G.plaatjes(M.R, tik ? 128 : 224);
    stand(kwal === 'auto' ? (tik ? 'laag' : 'midden') : kwal);
    addEventListener('resize', maat);
    S.zet(plek.x, -plek.y, -plek.k * graad);
    staat = 'begin';
    vorig = performance.now();
    requestAnimationFrame(lus);
    $('#begin').classList.add('klaar');
    $('#looptekst').textContent = eigen ? 'Ga naar deze plek' : 'Begin met lopen';
    const b = $('#loop');
    b.disabled = false;
    b.onclick = (e) => begin(plek, e.detail > 0);
    $('#plekstart').hidden = false;
    setTimeout(() => $('#waas').classList.add('weg'), 120);
    M.laadRest().catch(() =>
      melding('Een deel van het dorp kon niet laden. Ververs de pagina om het opnieuw te proberen.', 6000),
    );
    window.__md = { M, S, meet };
  } catch (e) {
    console.error(e);
    fout('Het laden is mislukt. Controleer je internetverbinding en probeer het opnieuw.');
  }
})();
