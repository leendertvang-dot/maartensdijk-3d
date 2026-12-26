// Wat er in het lokaal op papier en op het digibord staat, getekend op een doek: de les, de letters, tekeningen en de aarde.
import { t } from './taal.js';

const LETTER = '"Overpass", "Trebuchet MS", sans-serif';
export function doek(b, h) {
  const c = document.createElement('canvas');
  c.width = b;
  c.height = h;
  return c;
}
/** tekst die altijd in de breedte past */
function pas(x, tekst, mx, my, breed, maat, dik = 700) {
  do x.font = `${dik} ${maat}px ${LETTER}`;
  while (x.measureText(tekst).width > breed && (maat -= 2) > 14);
  x.fillText(tekst, mx, my);
}

/** het digibord, 1024 bij 548; L = de les uit klas.js */
export function bord(c, L, aantal, best) {
  const x = c.getContext('2d'),
    { width: B, height: H } = c;
  x.fillStyle = '#f3f6f8';
  x.fillRect(0, 0, B, H);
  x.fillStyle = '#17507f';
  x.fillRect(0, 0, B, 84);
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillStyle = '#fff';
  if (L.staat === 'dicht') {
    pas(x, t('Goedemorgen allemaal!'), B / 2, 46, 940, 46);
    x.fillStyle = '#0b1c2c';
    pas(x, t('Vandaag: hoofdrekenen'), B / 2, 215, 940, 76);
    pas(x, t('Kom naar het bord en begin met de les.'), B / 2, 330, 940, 40, 500);
    if (best) pas(x, t('Je beste cijfer: {0}', best), B / 2, 430, 940, 40, 500);
    return;
  }
  if (L.staat === 'klaar') {
    pas(x, t('Rapport'), B / 2, 46, 940, 46);
    x.fillStyle = L.cijfer < 6 ? '#c23b22' : '#1c7a3e';
    pas(x, String(L.cijfer), B / 2, 240, 400, 230);
    x.fillStyle = '#0b1c2c';
    pas(x, t('{0} van de {1} goed', L.goed, aantal), B / 2, 405, 940, 50, 600);
    pas(
      x,
      L.cijfer === 10 ? t('Een tien met een griffel!') : L.cijfer < 6 ? t('Oefenen maar!') : t('Goed gedaan!'),
      B / 2,
      480,
      940,
      44,
      500,
    );
    return;
  }
  pas(x, t('Som {0} van {1}', L.n + 1, aantal), B / 2, 46, 600, 44);
  // bolletjes voor wat je goed had
  for (let i = 0; i < L.goed; i++) {
    x.beginPath();
    x.arc(40 + i * 32, 44, 11, 0, 7);
    x.fillStyle = '#ffd34d';
    x.fill();
  }
  x.fillStyle = '#0b1c2c';
  pas(x, `${L.som.tekst} = ${L.staat === 'antwoord' ? L.som.goed : '?'}`, B / 2, 215, 960, 140);
  L.som.keus.forEach((k, i) => {
    const w = B / 3,
      l = i * w + 26,
      toon = L.staat === 'antwoord' && (k === L.som.goed ? '#1c8a46' : i === L.gekozen ? '#c23b22' : '');
    x.fillStyle = toon || '#a9c8e0';
    x.beginPath();
    x.roundRect(l, 350, w - 52, 160, 22);
    x.fill();
    x.fillStyle = toon ? '#fff' : '#0b1c2c';
    pas(x, String(k), l + (w - 52) / 2, 436, w - 90, 104);
  });
}

/** strook met het alfabet */
export function letters() {
  const c = doek(2048, 80),
    x = c.getContext('2d'),
    w = c.width / 26;
  x.fillStyle = '#fbf8ef';
  x.fillRect(0, 0, c.width, c.height);
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  for (let i = 0; i < 26; i++) {
    const a = String.fromCharCode(97 + i);
    x.fillStyle = 'aeiou'.includes(a) ? '#c23b22' : '#1f4e79';
    x.font = `600 50px ${LETTER}`;
    x.fillText(a.toUpperCase() + a, (i + 0.5) * w, 43);
    x.fillStyle = '#c9c4b4';
    x.fillRect(i * w, 0, 2, c.height);
  }
  return c;
}

/** acht kindertekeningen naast en onder elkaar, vier breed */
export function tekeningen() {
  const c = doek(1024, 384),
    x = c.getContext('2d');
  let g = 77;
  const kans = () => (g = (g * 16807) % 2147483647) / 2147483647,
    // krijtstreep: een paar dunne lijnen die net niet gelijk lopen
    lijn = (p, k, d = 5) => {
      x.strokeStyle = k;
      x.lineCap = x.lineJoin = 'round';
      for (let i = 0; i < 3; i++) {
        x.globalAlpha = 0.55;
        x.lineWidth = d * (0.5 + kans() * 0.6);
        x.beginPath();
        for (const [a, b] of p) x.lineTo(a + (kans() - 0.5) * 3, b + (kans() - 0.5) * 3);
        x.stroke();
      }
      x.globalAlpha = 1;
    },
    // inkleuren met krassen heen en weer
    kras = (a, b, w, h, k) => {
      const p = [];
      for (let i = 0; i <= h / 5; i++) p.push([a + (i % 2 ? w : 0) + (kans() - 0.5) * 7, b + i * 5]);
      lijn(p, k, 4);
    },
    rond = (a, b, r, k, vol) => {
      const p = [];
      for (let i = 0; i <= 18; i++) p.push([a + r * Math.cos(i * 0.35), b + r * Math.sin(i * 0.35)]);
      lijn(p, k);
      if (vol)
        for (let q = r - 5; q > 2; q -= 6)
          lijn(
            p.map(([m, n]) => [a + ((m - a) * q) / r, b + ((n - b) * q) / r]),
            k,
            6,
          );
    },
    gras = () => kras(8, 160, 240, 24, '#3f9b3a'),
    zon = () => {
      rond(214, 36, 17, '#f2b61c', 1);
      for (let i = 0; i < 8; i++)
        lijn(
          [
            [214 + 24 * Math.cos(i * 0.785), 36 + 24 * Math.sin(i * 0.785)],
            [214 + 35 * Math.cos(i * 0.785), 36 + 35 * Math.sin(i * 0.785)],
          ],
          '#f2b61c',
          4,
        );
    },
    huis = (a, b, k) => {
      kras(a, b, 84, 62, k);
      lijn(
        [
          [a - 8, b],
          [a + 42, b - 44],
          [a + 92, b],
          [a - 8, b],
        ],
        '#a8432a',
        7,
      );
      kras(a + 34, b + 30, 18, 32, '#5b3a1e');
      kras(a + 8, b + 12, 16, 16, '#6db4e0');
      kras(a + 60, b + 12, 16, 16, '#6db4e0');
    },
    boom = (a) => {
      kras(a - 5, 110, 11, 56, '#7a4b22');
      rond(a, 84, 32, '#2f8a35', 1);
    },
    pop = (a, k) => {
      rond(a, 92, 12, '#d98b5f', 0);
      lijn(
        [
          [a, 104],
          [a, 138],
          [a - 12, 164],
        ],
        k,
      );
      lijn(
        [
          [a, 138],
          [a + 12, 164],
        ],
        k,
      );
      lijn(
        [
          [a - 18, 112],
          [a, 116],
          [a + 18, 110],
        ],
        k,
      );
      lijn(
        [
          [a - 4, 95],
          [a, 98],
          [a + 5, 95],
        ],
        '#b03030',
        2.5,
      );
    };
  const P = [
    () => (gras(), zon(), huis(50, 98, '#d9793e'), boom(206)),
    () => {
      // koe
      gras();
      kras(70, 82, 100, 46, '#33302e');
      kras(108, 90, 30, 28, '#e8e2d6');
      rond(190, 82, 19, '#33302e', 1);
      for (const a of [78, 94, 146, 162])
        lijn(
          [
            [a, 128],
            [a, 164],
          ],
          '#33302e',
          7,
        );
      lijn(
        [
          [70, 90],
          [52, 122],
        ],
        '#33302e',
        4,
      );
      zon();
    },
    () => (gras(), pop(70, '#c23b7a'), pop(128, '#2b62b8'), pop(186, '#2f8a35'), zon()),
    () => {
      // regenboog
      ['#d23b2c', '#ef8a22', '#f0cc2a', '#3c9c44', '#2f6fc4', '#7a42a8'].forEach((k, i) => {
        const p = [];
        for (let q = 0; q <= 14; q++)
          p.push([
            128 - (104 - i * 10) * Math.cos((q * Math.PI) / 14),
            158 - (124 - i * 10) * Math.sin((q * Math.PI) / 14),
          ]);
        lijn(p, k, 9);
      });
      gras();
    },
    () => {
      // trekker
      gras();
      kras(96, 92, 86, 34, '#2f8a35');
      lijn(
        [
          [100, 92],
          [100, 48],
          [146, 48],
          [150, 92],
        ],
        '#2f8a35',
        7,
      );
      rond(108, 136, 29, '#2a2a2a', 0);
      rond(108, 136, 11, '#f0cc2a', 1);
      rond(180, 146, 18, '#2a2a2a', 0);
      lijn(
        [
          [170, 92],
          [170, 66],
        ],
        '#555',
        6,
      );
      zon();
    },
    () => {
      // boot op het water
      kras(8, 142, 240, 42, '#3b86cf');
      lijn(
        [
          [66, 116],
          [192, 116],
          [170, 144],
          [86, 144],
          [66, 116],
        ],
        '#a8432a',
        8,
      );
      lijn(
        [
          [128, 116],
          [128, 34],
        ],
        '#7a4b22',
        6,
      );
      kras(136, 50, 38, 54, '#ef8a22');
      zon();
    },
    () => {
      // kerk met een toren
      gras();
      kras(60, 60, 38, 104, '#a8432a');
      lijn(
        [
          [54, 60],
          [79, 10],
          [104, 60],
          [54, 60],
        ],
        '#4b5866',
        8,
      );
      kras(104, 104, 100, 60, '#c06a3c');
      lijn(
        [
          [100, 104],
          [128, 70],
          [186, 70],
          [210, 104],
        ],
        '#4b5866',
        8,
      );
      rond(79, 76, 10, '#f0cc2a', 1);
    },
    () => {
      // bloemen
      gras();
      [
        [46, 70, '#d23b2c'],
        [100, 48, '#7a42a8'],
        [156, 74, '#ef8a22'],
        [210, 54, '#d8428a'],
      ].forEach(([a, b, k]) => {
        lijn(
          [
            [a, b + 14],
            [a + 3, 164],
          ],
          '#2f8a35',
          6,
        );
        for (let i = 0; i < 6; i++) rond(a + 16 * Math.cos(i * 1.05), b + 16 * Math.sin(i * 1.05), 8, k, 1);
        rond(a, b, 7, '#f0cc2a', 1);
      });
    },
  ];
  P.forEach((teken, i) => {
    x.save();
    x.translate((i % 4) * 256, Math.floor(i / 4) * 192);
    x.beginPath();
    x.rect(0, 0, 256, 192);
    x.clip();
    x.fillStyle = ['#fdfcf7', '#fbf7ea', '#f7fafc'][i % 3];
    x.fillRect(0, 0, 256, 192);
    teken();
    x.restore();
  });
  return c;
}

// ruwe omtrek van de werelddelen in graden: lengte en breedte om en om
// prettier-ignore
const LAND = [
  [-168,66,-156,71,-125,70,-95,69,-82,73,-64,60,-56,52,-66,45,-75,38,-81,31,-81,25,-90,30,-97,26,-97,19,-88,21,-84,11,-78,8,-86,12,-97,16,-106,22,-113,31,-123,38,-125,48,-138,59,-153,58,-165,61],
  [-78,8,-62,10,-50,1,-35,-6,-39,-18,-48,-27,-57,-37,-65,-45,-69,-54,-75,-48,-71,-30,-70,-18,-81,-5],
  [-45,60,-22,70,-20,81,-45,83,-68,78,-54,69],
  [-17,15,-16,28,-6,35,10,37,20,32,32,31,43,12,51,11,40,-3,40,-16,33,-27,26,-34,18,-34,12,-18,9,-1,8,4,-8,4],
  [-9,37,-9,43,-1,44,2,50,8,54,10,59,5,60,14,68,26,71,42,67,68,69,80,73,105,77,140,73,170,69,180,66,163,60,156,52,142,56,135,45,127,38,122,31,120,24,108,20,106,10,100,13,103,2,98,9,94,17,88,22,80,14,77,8,72,20,66,25,57,26,56,18,44,13,35,29,36,36,27,37,23,37,19,41,13,45,17,39,12,41,5,43],
  [114,-22,122,-18,130,-12,136,-12,137,-17,142,-11,146,-19,153,-27,150,-37,140,-38,131,-31,116,-35],
  [-5,50,1,51,0,54,-3,58,-6,57,-3,53], [130,31,136,34,141,36,142,43,140,40,133,35], [44,-25,50,-15,47,-25],
  [96,5,104,-3,106,-6,98,2], [109,1,117,7,118,1,115,-4,110,-3], [131,-1,141,-3,150,-10,140,-8], [173,-35,178,-38,168,-46,172,-41],
  [-180,-72,-120,-74,-60,-65,-50,-76,0,-70,60,-67,120,-67,170,-72,180,-78,180,-90,-180,-90],
];
export function aarde() {
  const c = doek(1024, 512),
    x = c.getContext('2d'),
    kleur = ['#e0a24a', '#7fb55a', '#eef2f3', '#e6c35a', '#d98f6a', '#c98bb0', '#d98f6a', '#d98f6a', '#e6c35a'];
  x.fillStyle = '#2f77b4';
  x.fillRect(0, 0, 1024, 512);
  LAND.forEach((l, i) => {
    x.beginPath();
    for (let q = 0; q < l.length; q += 2) x.lineTo(((l[q] + 180) / 360) * 1024, ((90 - l[q + 1]) / 180) * 512);
    x.closePath();
    x.fillStyle = i === LAND.length - 1 ? '#eef2f3' : kleur[i] || '#d98f6a';
    x.fill();
    x.strokeStyle = '#5d5140';
    x.lineWidth = 1.5;
    x.stroke();
  });
  x.strokeStyle = 'rgba(255,255,255,.35)';
  x.lineWidth = 1;
  for (let i = 0; i <= 24; i++) x.strokeRect((i * 1024) / 24, -1, 0, 514);
  for (let i = 1; i < 12; i++) x.strokeRect(-1, (i * 512) / 12, 1026, 0);
  return c;
}
