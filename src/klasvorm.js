// Het klaslokaal als vormen: muren met ramen, tafels, stoelen, kasten, het aquarium en de spullen eromheen. Alles is bedacht.
// Maten van het lokaal: x = naar binnen vanaf de deur, y = omhoog, z = naar rechts.
import { Vorm } from './vorm.js';
import { bol, draai } from './koffiekamer.js';
import { staaf } from './schuurvorm.js';
import { BEL, BOL, BORD, MAAT, SPUL, TAFEL, TAFELS, VIS } from './klas.js';

export const K = {
  MUUR: 0,
  VLOER: 1,
  PLAFOND: 2,
  LAMP: 3,
  GLAS: 4,
  KOZIJN: 5,
  WIT: 6,
  HOUT: 7,
  STAAL: 8,
  BORD: 9,
  LETTERS: 10,
  TEKENING: 11,
  BOEK: 12,
  KLOK: 13,
  ZWART: 14,
  GOUD: 15,
  WATER: 16,
  ZAND: 17,
  PLANT: 18,
  BOL: 19,
  KLEED: 20,
  POT: 21,
  VISJE: 22,
  VOER: 23,
  PRIK: 24,
  KLEUR: 30, // 30 tot en met 35: effen kleuren
};
/** ramen in de westgevel: van, tot, onder, boven. Ze liggen achter de echte ramen aan het plein */
export const RAMEN = [
  [2.1, 4.81, 0.98, 2.68],
  [5.56, 8.27, 0.98, 2.68],
];
/** lampen in het plafond: midden */
export const LAMPEN = [2.15, 5.75].flatMap((l) => [-0.6, 2.4, 5.4, 7.8].map((r) => [l, r]));
/** tekeningen aan de achterwand: begin, stap, breedte, hoogte, en de onderkant van de twee rijen */
export const TEKEN = { r0: 0.55, stap: 0.8, breed: 0.6, hoog: 0.45, y: [1.52, 2.1], n: 10 };
export const LETTER = [1.55, 6.7, 2.56, 2.76];
export const KLOK = [7.35, 2.35];
/** het water in het aquarium */
export const WATER = [VIS[0] - 0.5, VIS[0] + 0.5, 0.86, 1.24, VIS[1] - 0.18, VIS[1] + 0.18];

const { diep: D, links: A, rechts: B, hoog: H, deur: DB, deurhoog: DH } = MAAT;

function schil(v) {
  const vloer = (y, n, k) =>
    v.vlak(
      [
        [0, y, A],
        [D, y, A],
        [D, y, B],
        [0, y, B],
      ],
      [0, n, 0],
      k,
    );
  vloer(0, 1, K.VLOER);
  vloer(H, -1, K.PLAFOND);
  const voor = (r0, r1, y0, y1) =>
    v.vlak(
      [
        [0, y0, r0],
        [0, y0, r1],
        [0, y1, r1],
        [0, y1, r0],
      ],
      [1, 0, 0],
      K.MUUR,
    );
  // westgevel met de gaten van de deur en de ramen
  let r = A;
  for (const [a, b, y0, y1] of [[-DB, DB, 0, DH], ...RAMEN]) {
    voor(r, a, 0, H);
    if (y0) voor(a, b, 0, y0);
    voor(a, b, y1, H);
    r = b;
  }
  voor(r, B, 0, H);
  v.vlak(
    [
      [D, 0, A],
      [D, 0, B],
      [D, H, B],
      [D, H, A],
    ],
    [-1, 0, 0],
    K.MUUR,
  );
  for (const [z, n] of [
    [A, 1],
    [B, -1],
  ]) {
    v.vlak(
      [
        [0, 0, z],
        [D, 0, z],
        [D, H, z],
        [0, H, z],
      ],
      [0, 0, n],
      K.MUUR,
    );
    v.doos(0, D, 0, 0.08, z - 0.012, z + 0.012, K.KOZIJN);
  }
  v.doos(D - 0.012, D, 0, 0.08, A, B, K.KOZIJN);
  // ramen: glas buiten, een diepe neg, kozijn met een klein raam bovenin en een vensterbank
  for (const [a, b, y0, y1] of RAMEN) {
    raam(v, a, b, y0, y1);
    v.doos(-0.16, 0.2, y0 - 0.04, y0, a - 0.06, b + 0.06, K.WIT);
    v.doos(-0.14, -0.08, y1 - 0.5, y1 - 0.43, a, b, K.KOZIJN);
    v.doos(-0.14, -0.08, y0, y1, (a + b) / 2 - 0.035, (a + b) / 2 + 0.035, K.KOZIJN);
    // radiator eronder
    v.doos(0.05, 0.13, 0.2, 0.78, a + 0.25, b - 0.25, K.WIT);
    for (let z = a + 0.3; z < b - 0.28; z += 0.066) v.doos(0.13, 0.142, 0.22, 0.76, z, z + 0.036, K.WIT);
  }
  // de deur: twee glazen vleugels met een stang
  raam(v, -DB, DB, 0, DH);
  for (const s of [-1, 1]) {
    const [a, b] = s > 0 ? [0.01, DB - 0.05] : [-DB + 0.05, -0.01];
    for (const [y0, y1] of [
      [0.01, 0.24],
      [DH - 0.17, DH - 0.05],
    ])
      v.doos(-0.13, -0.08, y0, y1, a, b, K.KOZIJN);
    for (const z of [a, b - 0.08]) v.doos(-0.13, -0.08, 0.01, DH - 0.05, z, z + 0.08, K.KOZIJN);
    v.rol([-0.045, 1.1, s * 0.09], 1, 0.014, 0.42, K.STAAL, 10);
    for (const y of [0.75, 1.45]) v.rol([-0.06, y, s * 0.09], 0, 0.009, 0.022, K.STAAL, 8);
  }
  v.doos(0.06, 1.15, 0, 0.012, -0.85, 0.85, K.ZWART); // de mat
  // lampen: vlakke panelen in het systeemplafond
  for (const [l, z] of LAMPEN) {
    v.doos(l - 0.62, l + 0.62, H - 0.02, H, z - 0.32, z + 0.32, K.WIT);
    v.vlak(
      [
        [l - 0.58, H - 0.022, z - 0.28],
        [l + 0.58, H - 0.022, z - 0.28],
        [l + 0.58, H - 0.022, z + 0.28],
        [l - 0.58, H - 0.022, z + 0.28],
      ],
      [0, -1, 0],
      K.LAMP,
    );
  }
}
/** gat in de westgevel met glas en een kozijn eromheen */
function raam(v, a, b, y0, y1) {
  v.vlak(
    [
      [-0.11, y0, a],
      [-0.11, y0, b],
      [-0.11, y1, b],
      [-0.11, y1, a],
    ],
    [1, 0, 0],
    K.GLAS,
  );
  for (const z of [a, b]) v.doos(-0.14, 0.012, y0, y1 + 0.05, z - 0.05, z + 0.05, K.KOZIJN);
  v.doos(-0.14, 0.012, y1 - 0.05, y1 + 0.05, a, b, K.KOZIJN);
  if (y0) v.doos(-0.14, -0.05, y0, y0 + 0.06, a, b, K.KOZIJN);
}

/** een kinderstoel met de rug naar +z */
function stoel(v, l, r, k) {
  const z = 0.4,
    b = 0.17;
  v.doos(l - b, l + b, z - 0.012, z + 0.012, r - 0.16, r + 0.17, k);
  v.blok([l, 0.66, r + 0.205], [b, 0, 0], [0, 0.1, 0.014], [0, 0.0015, 0.009], k);
  for (const s of [-1, 1]) {
    staaf(v, [l + s * 0.15, 0, r - 0.17], [l + s * 0.15, z - 0.01, r - 0.1], 0.0095, K.STAAL);
    staaf(v, [l + s * 0.15, 0, r + 0.24], [l + s * 0.15, z - 0.01, r + 0.1], 0.0095, K.STAAL);
    staaf(v, [l + s * 0.15, z - 0.03, r + 0.12], [l + s * 0.15, 0.74, r + 0.225], 0.0095, K.STAAL);
    v.doos(l + s * 0.15 - 0.009, l + s * 0.15 + 0.009, z - 0.035, z - 0.012, r - 0.12, r + 0.13, K.STAAL);
  }
}
function tafels(v) {
  const { breed, diep, hoog } = TAFEL;
  TAFELS.forEach(([l, r], i) => {
    v.doos(l, l + breed, hoog - 0.028, hoog, r, r + diep, K.HOUT);
    v.doos(l + 0.04, l + breed - 0.04, hoog - 0.07, hoog - 0.028, r + 0.04, r + 0.07, K.STAAL);
    for (const a of [l + 0.06, l + breed - 0.06]) {
      v.rol([a, hoog / 2, r + 0.09], 1, 0.018, hoog / 2 - 0.02, K.STAAL, 10);
      v.rol([a, hoog / 2, r + diep - 0.08], 1, 0.018, hoog / 2 - 0.02, K.STAAL, 10);
      v.doos(a - 0.015, a + 0.015, hoog - 0.065, hoog - 0.03, r + 0.08, r + diep - 0.08, K.STAAL);
    }
    for (const s of [0, 1]) {
      const m = l + breed * (0.26 + 0.48 * s),
        k = K.KLEUR + ((i * 2 + s * 3) % 4);
      stoel(v, m, r + diep + 0.1, k);
      // een schrift, soms open, met een potlood
      if ((i * 5 + s * 3) % 4) {
        const y = hoog + 0.004,
          q = 0.12 - 0.09 * ((i + s) % 3);
        v.blok([m, y, r + 0.27], [0.082, 0, q * 0.08], [0, 0.004, 0], [-q * 0.1, 0, 0.105], s ? K.WIT : k);
        staaf(v, [m + 0.12, y + 0.003, r + 0.2], [m + 0.15, y + 0.003, r + 0.36], 0.0035, K.KLEUR + ((i + 1) % 4));
      }
    }
    // bakje met pennen
    if (i % 2) {
      const m = l + breed / 2;
      v.rol([m, hoog + 0.05, r + 0.09], 1, 0.035, 0.05, K.KLEUR + 4, 16);
      for (let q = 0; q < 6; q++)
        staaf(
          v,
          [m + 0.01 * Math.cos(q), hoog + 0.03, r + 0.09 + 0.01 * Math.sin(q)],
          [m + 0.035 * Math.cos(q * 1.1), hoog + 0.17, r + 0.09 + 0.035 * Math.sin(q * 1.1)],
          0.0035,
          K.KLEUR + (q % 4),
        );
    }
  });
}

function bordwand(v) {
  // het digibord met een rand, de letters erboven en een kastje met een projectorarm
  const [a, b, y0, y1] = BORD,
    z = A + 0.06;
  v.doos(a - 0.05, b + 0.05, y0 - 0.05, y1 + 0.05, A, z, K.WIT);
  v.vlak(
    [
      [a, y0, z + 0.002],
      [b, y0, z + 0.002],
      [b, y1, z + 0.002],
      [a, y1, z + 0.002],
    ],
    [0, 0, 1],
    K.BORD,
  );
  v.doos(a - 0.05, b + 0.05, y0 - 0.075, y0 - 0.05, A, z + 0.05, K.STAAL);
  // aan beide kanten een whiteboard
  for (const [p, q] of [
    [a - 1.12, a - 0.09],
    [b + 0.09, b + 1.12],
  ]) {
    v.doos(p, q, y0 - 0.02, y1 + 0.02, A, A + 0.025, K.STAAL);
    v.doos(p + 0.025, q - 0.025, y0 + 0.005, y1 - 0.005, A + 0.02, A + 0.03, K.WIT);
  }
  // magneten op het rechter bord
  for (let i = 0; i < 5; i++) v.rol([b + 0.3 + i * 0.15, 2.2, A + 0.035], 2, 0.02, 0.006, K.KLEUR + (i % 4), 14);
  const [la, lb, l0, l1] = LETTER;
  v.vlak(
    [
      [la, l0, A + 0.006],
      [lb, l0, A + 0.006],
      [lb, l1, A + 0.006],
      [la, l1, A + 0.006],
    ],
    [0, 0, 1],
    K.LETTERS,
  );
  v.rol([KLOK[0], KLOK[1], A + 0.02], 2, 0.17, 0.02, K.ZWART, 36);
  v.rol([KLOK[0], KLOK[1], A + 0.036], 2, 0.155, 0.006, K.KLOK, 36);
  // het bureau van de juf of meester
  const [p, q, r, s] = SPUL.bureau;
  v.doos(p, q, 0.71, 0.74, r, s, K.HOUT);
  v.doos(p + 0.02, p + 0.05, 0, 0.71, r + 0.04, s - 0.04, K.WIT);
  v.doos(q - 0.42, q - 0.03, 0.06, 0.71, r + 0.05, s - 0.05, K.WIT);
  v.doos(p + 0.05, q - 0.42, 0.3, 0.71, s - 0.07, s - 0.05, K.WIT);
  for (let i = 0; i < 3; i++) v.doos(q - 0.3, q - 0.15, 0.6 - i * 0.2, 0.615 - i * 0.2, r + 0.03, r + 0.05, K.STAAL);
  // laptop, kopje en een stapel schriften
  v.doos(6.98, 7.3, 0.74, 0.755, -1.22, -1, K.STAAL);
  v.blok([7.14, 0.855, -0.965], [0.16, 0, 0], [0, 0.1, 0.03], [0, -0.0015, 0.005], K.STAAL);
  for (let i = 0; i < 6; i++)
    v.blok(
      [7.52, 0.75 + i * 0.012, -0.98],
      [0.085, 0, 0.004 * (i % 3)],
      [0, 0.0055, 0],
      [-0.004 * (i % 3), 0, 0.11],
      K.KLEUR + ((i * 3) % 4),
    );
  draai(
    v,
    [6.87, 0.74, -1.17],
    [
      [0.028, 0],
      [0.036, 0.01],
      [0.038, 0.085],
      [0.034, 0.085],
      [0.03, 0.012],
      [0, 0.01],
    ],
    K.KLEUR + 1,
    20,
  );
  // bureaustoel
  const [cl, cr] = [7.0, -1.72];
  draai(
    v,
    [cl, 0, cr],
    [
      [0.03, 0.08],
      [0.03, 0.44],
      [0, 0.44],
    ],
    K.STAAL,
    12,
  );
  for (let i = 0; i < 5; i++) {
    const h = i * 1.257;
    staaf(v, [cl, 0.09, cr], [cl + 0.27 * Math.cos(h), 0.06, cr + 0.27 * Math.sin(h)], 0.014, K.ZWART);
    v.rol([cl + 0.27 * Math.cos(h), 0.03, cr + 0.27 * Math.sin(h)], 0, 0.03, 0.02, K.ZWART, 12);
  }
  bol(v, [cl, 0.47, cr], [0.23, 0.045, 0.22], K.KLEUR + 5, 18);
  bol(v, [cl, 0.82, cr - 0.24], [0.2, 0.22, 0.04], K.KLEUR + 5, 18);
  staaf(v, [cl, 0.46, cr - 0.14], [cl, 0.75, cr - 0.27], 0.016, K.ZWART);
}

function kasten(v) {
  // lage kasten langs de achterwand: om en om boeken en gekleurde bakken
  const [a, b, r0, r1] = SPUL.kasten,
    hoog = 1.3,
    n = 7,
    w = (r1 - r0) / n;
  v.doos(a, b, hoog - 0.025, hoog, r0, r1, K.HOUT);
  v.doos(a + 0.02, b, 0, 0.07, r0, r1, K.WIT);
  v.doos(b - 0.02, b, 0, hoog, r0, r1, K.WIT);
  for (let i = 0; i <= n; i++) {
    const r = Math.min(r1 - 0.022, r0 + i * w);
    v.doos(a, b, 0, hoog - 0.025, r, r + 0.022, K.WIT);
  }
  for (const y of [0.07, 0.48, 0.88]) v.doos(a + 0.01, b, y, y + 0.02, r0, r1, K.WIT);
  let g = 5;
  const kans = () => (g = (g * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < n; i++)
    [0.09, 0.5, 0.9].forEach((y, j) => {
      const z0 = r0 + i * w + 0.03,
        z1 = z0 + w - 0.04;
      if ((i + j) % 3 === 1) {
        // twee bakken met een lip
        for (const s of [0, 1]) {
          const c = z0 + (s + 0.5) * ((z1 - z0) / 2),
            k = K.KLEUR + ((i + j + s) % 4);
          v.doos(a + 0.04, b - 0.05, y, y + 0.25, c - 0.23, c + 0.23, k);
          v.doos(a + 0.015, a + 0.04, y + 0.2, y + 0.26, c - 0.24, c + 0.24, k);
          v.doos(a + 0.03, a + 0.041, y + 0.06, y + 0.14, c - 0.07, c + 0.07, K.WIT);
        }
      } else
        for (let z = z0; z < z1 - 0.06;) {
          const d = 0.014 + kans() * 0.03,
            h = 0.2 + kans() * 0.13;
          if (kans() < 0.06) z += 0.08;
          v.doos(a + 0.05 + kans() * 0.04, b - 0.06, y, y + h, z, z + d, K.BOEK);
          z += d + 0.001;
        }
    });
  // bovenop: planten, een stapel boeken en een doos blokken
  for (const [z, s] of [
    [0.75, 1],
    [6.1, 0.85],
  ])
    plant(v, 8.36, hoog, z, s);
  for (let i = 0; i < 5; i++)
    v.blok(
      [8.36, hoog + 0.02 + i * 0.035, 3.2],
      [0.12, 0, 0.015 * (i % 3)],
      [0, 0.016, 0],
      [-0.02 * (i % 2), 0, 0.16],
      K.KLEUR + ((i * 2 + 1) % 4),
    );
  for (let i = 0; i < 9; i++) {
    const x = 8.3 + (i % 2) * 0.09,
      z = 4.5 + Math.floor((i % 6) / 2) * 0.1,
      y = hoog + (i > 5 ? 0.12 : 0.04);
    v.doos(x - 0.038, x + 0.038, y - 0.038, y + 0.038, z - 0.038, z + 0.038, K.KLEUR + ((i * 3) % 4));
  }
  // tekeningen op een prikbord
  const T = TEKEN;
  v.doos(D - 0.02, D, T.y[0] - 0.09, T.y[1] + T.hoog + 0.09, T.r0 - 0.12, T.r0 + T.n * T.stap - 0.08, K.PRIK);
  for (let i = 0; i < T.n; i++)
    for (const y of T.y) {
      const z = T.r0 + i * T.stap;
      v.vlak(
        [
          [D - 0.024, y, z],
          [D - 0.024, y, z + T.breed],
          [D - 0.024, y + T.hoog, z + T.breed],
          [D - 0.024, y + T.hoog, z],
        ],
        [-1, 0, 0],
        K.TEKENING,
      );
      v.rol([D - 0.028, y + T.hoog - 0.02, z + T.breed / 2], 0, 0.011, 0.007, K.KLEUR + (i % 4), 10);
    }
}
function plant(v, x, y, z, s) {
  draai(
    v,
    [x, y, z],
    [
      [0.07 * s, 0],
      [0.1 * s, 0.16 * s],
      [0.11 * s, 0.16 * s],
      [0.11 * s, 0.19 * s],
      [0.09 * s, 0.19 * s],
      [0, 0.17 * s],
    ],
    K.POT,
    20,
  );
  // lange bladeren die omhoog komen en omvallen
  for (let i = 0; i < 22; i++) {
    const h = i * 2.4,
      uit = (0.1 + 0.2 * ((i * 0.618) % 1)) * s,
      top = (0.62 - 0.3 * ((i * 0.618) % 1)) * s,
      [c, q] = [Math.cos(h), Math.sin(h)],
      w = 0.022 * s;
    let vorig = null;
    for (let j = 0; j <= 5; j++) {
      const t = j / 5,
        r = uit * t * t,
        d = w * Math.sin(Math.PI * Math.min(0.97, 0.2 + t * 0.78)),
        m = [x + c * r, y + 0.17 * s + (top - 0.17 * s) * (t * 1.5 - t * t * 0.62), z + q * r],
        n = [-c * 0.6 * t, 0.8, -q * 0.6 * t],
        p = [
          v.punt([m[0] - q * d, m[1], m[2] + c * d], n, K.PLANT),
          v.punt([m[0] + q * d, m[1], m[2] - c * d], n, K.PLANT),
        ];
      if (vorig) v.I.push(vorig[0], vorig[1], p[1], vorig[0], p[1], p[0]);
      vorig = p;
    }
  }
}

function achterin(v) {
  // twee kastjes tegen de rechterwand
  for (const [a, b, r0, r1] of [SPUL.bak, SPUL.kastje]) {
    v.doos(a, b, 0.05, 0.77, r0 + 0.02, r1, K.WIT);
    v.doos(a - 0.02, b + 0.02, 0.77, 0.8, r0, r1, K.HOUT);
    const m = (a + b) / 2;
    for (const [p, q] of [
      [a + 0.02, m - 0.006],
      [m + 0.006, b - 0.02],
    ])
      v.doos(p, q, 0.08, 0.75, r0 + 0.004, r0 + 0.02, a < 4 ? K.KLEUR + 1 : K.KLEUR);
    for (const s of [-1, 1]) v.rol([m + s * 0.05, 0.55, r0 - 0.008], 1, 0.007, 0.06, K.STAAL, 8);
  }
  // het aquarium: bodem, kap, plantjes; het glas en het water maakt klasbeeld.js
  const [x0, x1, y0, y1, z0, z1] = WATER;
  v.doos(x0 - 0.01, x1 + 0.01, 0.8, y0, z0 - 0.01, z1 + 0.01, K.ZWART);
  v.doos(x0, x1, y0, y0 + 0.035, z0, z1, K.ZAND);
  v.doos(x0 - 0.01, x1 + 0.01, y1 + 0.05, y1 + 0.12, z0 - 0.01, z1 + 0.01, K.ZWART);
  v.doos(x0, x1, y0, y1 + 0.05, z1 - 0.004, z1, K.KLEUR);
  for (const x of [x0 - 0.004, x1 + 0.004])
    for (const z of [z0 - 0.004, z1 + 0.004])
      v.doos(x - 0.006, x + 0.006, y0, y1 + 0.05, z - 0.006, z + 0.006, K.ZWART);
  for (let i = 0; i < 26; i++) {
    const x = x0 + 0.08 + ((i * 0.618) % 1) * 0.22 + (i % 3 ? 0 : 0.6),
      z = z0 + 0.12 + ((i * 0.381) % 1) * 0.2,
      h = 0.14 + ((i * 0.77) % 1) * 0.15;
    v.blok([x, y0 + 0.03 + h / 2, z], [0.007, 0, 0.003], [0.012 * Math.sin(i), h / 2, 0], [0, 0, 0.001], K.PLANT);
  }
  bol(v, [x0 + 0.55, y0 + 0.06, z0 + 0.22], [0.08, 0.06, 0.06], K.POT, 14);
  // voet van de wereldbol, scheef zoals de aarde
  const [bx, bz] = BOL;
  draai(
    v,
    [bx, 0.8, bz],
    [
      [0.12, 0],
      [0.12, 0.012],
      [0.04, 0.03],
      [0.014, 0.05],
      [0.014, 0.1],
      [0, 0.1],
    ],
    K.HOUT,
    24,
  );
  for (let i = 0; i < 16; i++) {
    const p = (q) => {
      const h = -Math.PI / 2 - 0.41 + (q / 16) * Math.PI;
      return [bx + 0.2 * Math.cos(h), 1.1 + 0.2 * Math.sin(h), bz];
    };
    staaf(v, p(i), p(i + 1), 0.006, K.GOUD);
  }
  // boeken naast de wereldbol
  for (let i = 0; i < 6; i++)
    v.doos(6.18 + i * 0.035, 6.21 + i * 0.035, 0.8, 1.04 + ((i * 3) % 4) * 0.02, 8.25, 8.45, K.BOEK);
  // leeshoek: rond kleed met kussens
  v.rol([1.5, 0.006, 7.45], 1, 0.95, 0.006, K.KLEED, 48);
  for (const [x, z, k] of [
    [1.05, 7.9, 0],
    [1.95, 7.8, 2],
    [1.5, 7.0, 3],
  ])
    bol(v, [x, 0.09, z], [0.23, 0.08, 0.22], K.KLEUR + k, 16);
  // prullenbak bij de deur
  draai(
    v,
    [0.32, 0, -1.55],
    [
      [0.12, 0],
      [0.15, 0.34],
      [0.14, 0.34],
      [0.11, 0.02],
      [0, 0.02],
    ],
    K.KLEUR + 5,
    22,
  );
  // plant op de vensterbank
  plant(v, 0.09, RAMEN[1][2], 5.95, 0.55);
  plant(v, 0.09, RAMEN[0][2], 4.5, 0.5);
}

export function lokaal() {
  const v = new Vorm();
  schil(v);
  tafels(v);
  bordwand(v);
  kasten(v);
  achterin(v);
  return v;
}
/** handbel, met de oorsprong onderaan de rand */
export function handbel() {
  const v = new Vorm();
  draai(
    v,
    [0, 0, 0],
    [
      [0.062, 0],
      [0.058, 0.008],
      [0.042, 0.035],
      [0.034, 0.07],
      [0.02, 0.09],
      [0, 0.093],
    ],
    K.GOUD,
    26,
  );
  draai(
    v,
    [0, 0.09, 0],
    [
      [0.008, 0],
      [0.014, 0.04],
      [0.016, 0.08],
      [0.01, 0.105],
      [0, 0.108],
    ],
    K.HOUT,
    16,
  );
  return v;
}
export function wereldbol() {
  const v = new Vorm();
  bol(v, [0, 0, 0], [0.185, 0.185, 0.185], K.BOL, 36);
  return v;
}
/** visje dat naar +x zwemt */
export function vis() {
  const v = new Vorm();
  bol(v, [0, 0, 0], [0.036, 0.019, 0.01], K.VISJE, 14);
  const p = (x, y) => v.punt([x, y, 0], [0, 0, 1], K.VISJE);
  v.I.push(p(-0.03, 0), p(-0.056, 0.02), p(-0.05, 0), p(-0.03, 0), p(-0.05, 0), p(-0.056, -0.02));
  v.I.push(p(-0.012, 0.016), p(0.012, 0.016), p(-0.016, 0.032));
  for (const s of [-1, 1]) bol(v, [0.024, 0.005, s * 0.0075], [0.0035, 0.0035, 0.0025], K.ZWART, 8);
  return v;
}
/** korrels voer, in een vlak van een bij een */
export function voer() {
  const v = new Vorm();
  for (let i = 0; i < 40; i++)
    bol(
      v,
      [((i * 0.618) % 1) - 0.5, ((i * 0.271) % 1) * 0.1, ((i * 0.381) % 1) - 0.5],
      [0.004, 0.003, 0.004],
      K.VOER,
      5,
    );
  return v;
}
/** het glas en het water van het aquarium: een doos, doorzichtig getekend */
export function glasbak() {
  const v = new Vorm(),
    [x0, x1, y0, y1, z0, z1] = WATER;
  v.doos(x0, x1, y0 + 0.03, y1, z0, z1 - 0.006, K.WATER);
  return v;
}
export { BEL };
