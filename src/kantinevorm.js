// De kantine als vormen: bar, tafeltjes, prijzenkast en de tafelvoetbaltafel. Alles is bedacht, zonder clubnaam en zonder reclame.
// Maten: x = naar binnen vanaf de deur, y = omhoog, z = naar rechts.
import { Vorm } from './vorm.js';
import { bol, draai } from './koffiekamer.js';
import { staaf } from './schuurvorm.js';
import { BAR, BEL, KRUKKEN, MAAT, RAAM, SPUL, TAFEL, TAFELS } from './kantine.js';
import { BAL, POP, VELD } from './tafelvoetbal.js';

/** soorten met een eigen tekening in de shader */
export const K = {
  VLOER: 0,
  WAND: 1,
  DAK: 2,
  LAMP: 3,
  GLAS: 4,
  HOUT: 5,
  BORD: 6,
  GRAS: 7,
  STAND: 8,
  DART: 9,
  SNOER: 10,
};
/** en gewone kleuren: [kleur, glans, hoe scherp de glans is] */
export const KLEUR = {
  kozijn: [[0.1, 0.11, 0.115], 0.08, 30],
  staal: [[0.42, 0.43, 0.44], 0.35, 60],
  zwart: [[0.022, 0.022, 0.024], 0.06, 24],
  wit: [[0.72, 0.71, 0.67], 0.06, 30],
  blad: [[0.05, 0.047, 0.045], 0.14, 40],
  blauw: [[0.02, 0.09, 0.36], 0.1, 30],
  rood: [[0.44, 0.022, 0.016], 0.1, 30],
  geel: [[0.62, 0.38, 0.02], 0.1, 30],
  groen: [[0.025, 0.2, 0.06], 0.1, 30],
  oranje: [[0.66, 0.19, 0.012], 0.1, 30],
  goud: [[0.62, 0.38, 0.09], 0.7, 50],
  zilver: [[0.55, 0.56, 0.58], 0.7, 50],
  glasgroen: [[0.02, 0.1, 0.04], 0.4, 90],
  glasbruin: [[0.12, 0.045, 0.012], 0.4, 90],
  glashelder: [[0.4, 0.45, 0.46], 0.5, 90],
  kurk: [[0.42, 0.25, 0.12], 0.0, 10],
  huid: [[0.6, 0.36, 0.23], 0.05, 20],
  leer: [[0.28, 0.05, 0.03], 0.1, 20],
  stof: [[0.06, 0.1, 0.18], 0.0, 10],
};
Object.keys(KLEUR).forEach((k, i) => (K[k] = 20 + i));

const { diep: D, links: A, rechts: B, hoog: H, deur, deurhoog: DH } = MAAT,
  [Y0, Y1] = RAAM.y;
/** lichtbakken in het plafond: [naar binnen, naar rechts] */
export const LAMPEN = [2.4, 5.4].flatMap((l) => [-9.2, -5, 0, 5].map((r) => [l, r]));
export const BORD = { x: D - 0.32, y0: 1.72, y1: 2.5, z0: -4.6, z1: -2.2 };
export const STAND = { x: 0.03, y0: 1.5, y1: 2.0, z0: -8.68, z1: -7.99 };

function wanden(v) {
  const vloer = (y, s, k) =>
    v.vlak(
      [
        [0, y, A],
        [D, y, A],
        [D, y, B],
        [0, y, B],
      ],
      [0, s, 0],
      k,
    );
  vloer(0, 1, K.VLOER);
  vloer(H, -1, K.DAK);
  const lang = (x, m, a, b, y0, y1, k = K.WAND) =>
      v.vlak(
        [
          [x, y0, a],
          [x, y0, b],
          [x, y1, b],
          [x, y1, a],
        ],
        [m, 0, 0],
        k,
      ),
    kort = (z, m, a, b, y0, y1, k = K.WAND) =>
      v.vlak(
        [
          [a, y0, z],
          [b, y0, z],
          [b, y1, z],
          [a, y1, z],
        ],
        [0, 0, m],
        k,
      );
  lang(D, -1, A, B, 0, H);
  kort(A, 1, 0, D, 0, H);
  // een wand met gaten: g = [van, tot, onder, boven]
  const gaten = (wand, van, tot, g) => {
    let p = van;
    for (const [a, b, y0, y1] of [...g].sort((q, w) => q[0] - w[0])) {
      wand(p, a, 0, H);
      if (y0) wand(a, b, 0, y0);
      wand(a, b, y1, H);
      p = b;
    }
    wand(p, tot, 0, H);
  };
  gaten((a, b, y0, y1) => lang(0, 1, a, b, y0, y1), A, B, [
    ...RAAM.voor.map(([a, b]) => [a, b, Y0, Y1]),
    [-deur, deur, 0, DH],
  ]);
  gaten(
    (a, b, y0, y1) => kort(B, -1, a, b, y0, y1),
    0,
    D,
    RAAM.zij.map(([a, b]) => [a, b, Y0, Y1]),
  );
  // glas, kozijnen en vensterbanken
  for (const [a, b] of RAAM.voor) {
    lang(-0.12, 1, a, b, Y0, Y1, K.GLAS);
    for (const z of [a, b]) v.doos(-0.16, 0.01, Y0, Y1, z - 0.035, z + 0.035, K.kozijn);
    for (const y of [Y0, Y1]) v.doos(-0.16, 0.01, y - 0.035, y + 0.035, a - 0.03, b + 0.03, K.kozijn);
    v.doos(-0.14, 0.15, Y0 - 0.05, Y0 - 0.015, a - 0.06, b + 0.06, K.wit);
  }
  for (const [a, b] of RAAM.zij) {
    kort(B + 0.12, -1, a, b, Y0, Y1, K.GLAS);
    for (const x of [a, b]) v.doos(x - 0.035, x + 0.035, Y0, Y1, B - 0.01, B + 0.16, K.kozijn);
    for (const y of [Y0, Y1]) v.doos(a - 0.03, b + 0.03, y - 0.035, y + 0.035, B - 0.01, B + 0.16, K.kozijn);
    v.doos(a - 0.06, b + 0.06, Y0 - 0.05, Y0 - 0.015, B - 0.15, B + 0.14, K.wit);
  }
  lang(-0.1, 1, -deur, deur, 0, DH, K.GLAS);
  for (const z of [-deur, 0, deur]) v.doos(-0.14, 0.02, 0, DH, z - 0.045, z + 0.045, K.kozijn);
  for (const y of [0.05, DH]) v.doos(-0.14, 0.02, y - 0.05, y + 0.05, -deur, deur, K.kozijn);
  for (const s of [-1, 1]) v.rol([0.05, 1.1, s * 0.11], 1, 0.015, 0.35, K.staal, 10);
  v.doos(0.1, 1.5, 0, 0.012, -1.3, 1.3, K.zwart);
  // plint
  v.doos(D - 0.015, D, 0, 0.09, A, B, K.zwart);
  v.doos(0, D, 0, 0.09, A, A + 0.015, K.zwart);
  // verlichting
  for (const [l, r] of LAMPEN) {
    v.doos(l - 0.32, l + 0.32, H - 0.02, H, r - 0.62, r + 0.62, K.wit);
    v.vlak(
      [
        [l - 0.29, H - 0.021, r - 0.59],
        [l + 0.29, H - 0.021, r - 0.59],
        [l + 0.29, H - 0.021, r + 0.59],
        [l - 0.29, H - 0.021, r + 0.59],
      ],
      [0, -1, 0],
      K.LAMP,
    );
  }
}

/** voorwerp dat gedraaid staat: f krijgt een functie die punten draait, om (x, z) */
function blokken(v, x, z, hoek, lijst) {
  const c = Math.cos(hoek),
    s = Math.sin(hoek);
  for (const [x0, x1, y0, y1, z0, z1, k] of lijst) {
    const mx = (x0 + x1) / 2,
      mz = (z0 + z1) / 2;
    v.blok(
      [x + mx * c - mz * s, (y0 + y1) / 2, z + mx * s + mz * c],
      [((x1 - x0) / 2) * c, 0, ((x1 - x0) / 2) * s],
      [0, (y1 - y0) / 2, 0],
      [(-(z1 - z0) / 2) * s, 0, ((z1 - z0) / 2) * c],
      k,
    );
  }
}
/** stoel: kijkt naar plus x als de hoek nul is */
function stoel(v, x, z, hoek) {
  const p = 0.017;
  blokken(v, x, z, hoek, [
    [-0.2, 0.2, 0.44, 0.465, -0.2, 0.2, K.HOUT],
    [-0.23, -0.21, 0.6, 0.84, -0.19, 0.19, K.HOUT],
    ...[-0.19, 0.19].flatMap((q) => [
      [0.16, 0.16 + 2 * p, 0, 0.44, q - p, q + p, K.staal],
      [-0.21, -0.21 + 2 * p, 0, 0.86, q - p, q + p, K.staal],
      [-0.2, 0.17, 0.41, 0.44, q - p, q + p, K.staal],
    ]),
  ]);
}
const glas = (v, x, y, z, k = K.glashelder, h = 0.13, r = 0.033) =>
  draai(
    v,
    [x, y, z],
    [
      [0, 0],
      [r * 0.8, 0],
      [r, h],
      [r * 0.92, h],
      [r * 0.72, 0.012],
      [0, 0.012],
    ],
    k,
    12,
  );
const fles = (v, x, y, z, k, h = 0.26) =>
  draai(
    v,
    [x, y, z],
    [
      [0, 0],
      [0.034, 0],
      [0.035, h * 0.58],
      [0.013, h * 0.78],
      [0.013, h],
      [0, h],
    ],
    k,
    12,
  );
/** beker met twee oren op een voetje */
function beker(v, x, y, z, m, k) {
  v.doos(x - 0.05 * m, x + 0.05 * m, y, y + 0.05 * m, z - 0.05 * m, z + 0.05 * m, K.zwart);
  draai(
    v,
    [x, y + 0.05 * m, z],
    [
      [0, 0],
      [0.04 * m, 0],
      [0.014 * m, 0.04 * m],
      [0.012 * m, 0.09 * m],
      [0.05 * m, 0.14 * m],
      [0.075 * m, 0.26 * m],
      [0.068 * m, 0.26 * m],
      [0.04 * m, 0.15 * m],
      [0, 0.13 * m],
    ],
    k,
    16,
  );
  for (const s of [-1, 1]) {
    const P = Array.from({ length: 6 }, (_, i) => {
      const a = -1.2 + (i * 2.5) / 5;
      return [x, y + (0.23 + 0.05 * Math.sin(a)) * m, z + s * (0.066 + 0.045 * Math.cos(a)) * m];
    });
    for (let i = 0; i < 5; i++) staaf(v, P[i], P[i + 1], 0.005 * m, k);
  }
}

function bar(v) {
  const { l0, l1, r0, r1, hoog } = BAR;
  v.doos(l0 + 0.08, l1 - 0.1, 0.12, hoog - 0.06, r0 + 0.05, r1 - 0.05, K.HOUT);
  v.doos(l0 + 0.14, l1 - 0.14, 0, 0.12, r0 + 0.1, r1 - 0.1, K.zwart);
  v.doos(l0 - 0.06, l1, hoog - 0.06, hoog, r0 - 0.04, r1 + 0.04, K.blad);
  // latten aan de voorkant
  for (let r = r0 + 0.12; r < r1 - 0.1; r += 0.21)
    v.doos(l0 + 0.055, l0 + 0.08, 0.14, hoog - 0.08, r, r + 0.17, K.HOUT);
  v.rol([l0 - 0.02, 0.24, (r0 + r1) / 2], 2, 0.022, (r1 - r0) / 2 - 0.1, K.staal, 12);
  for (let r = r0 + 0.5; r < r1; r += 1.4) staaf(v, [l0 - 0.02, 0.24, r], [l0 + 0.09, 0.24, r], 0.014, K.staal);
  // zijwandjes tot aan de achterwand
  for (const r of [r0, r1]) v.doos(l1 - 0.02, D, 0, hoog - 0.06, r - 0.04, r + 0.04, K.HOUT);
  // tapkraan zonder merk
  v.doos(7.0, 7.12, hoog, hoog + 0.03, 0.05, 0.65, K.staal);
  for (const r of [0.12, 0.58]) v.rol([7.06, hoog + 0.2, r], 1, 0.022, 0.2, K.staal, 12);
  v.rol([7.06, hoog + 0.4, 0.35], 2, 0.034, 0.3, K.staal, 14);
  for (const r of [0.2, 0.35, 0.5]) {
    staaf(v, [7.03, hoog + 0.4, r], [6.93, hoog + 0.36, r], 0.012, K.staal);
    v.rol([7.06, hoog + 0.5, r], 1, 0.013, 0.07, K.zwart, 10);
  }
  // glazen, servetten en een schaal met appels
  for (let i = 0; i < 9; i++) glas(v, 7.24 - (i % 2) * 0.09, hoog, -0.7 - Math.floor(i / 2) * 0.09 + (i % 2) * 0.03);
  draai(
    v,
    [7.05, hoog, 2.5],
    [
      [0, 0],
      [0.07, 0],
      [0.15, 0.08],
      [0.14, 0.08],
      [0.06, 0.015],
      [0, 0.015],
    ],
    K.wit,
    20,
  );
  for (const [a, b, c, k] of [
    [0, 0.06, 0, K.rood],
    [0.06, 0.07, 0.03, K.groen],
    [-0.05, 0.07, 0.05, K.rood],
    [0.01, 0.07, -0.07, K.groen],
    [0.01, 0.12, 0.01, K.rood],
  ])
    bol(v, [7.05 + a, hoog + b, 2.5 + c], [0.038, 0.036, 0.038], k, 12);
  // vitrine met broodjes
  v.doos(6.95, 7.3, hoog, hoog + 0.02, 1.15, 1.95, K.staal);
  v.doos(6.95, 7.3, hoog + 0.27, hoog + 0.29, 1.15, 1.95, K.staal);
  for (const r of [1.16, 1.94])
    for (const l of [6.96, 7.29]) v.doos(l - 0.008, l + 0.008, hoog, hoog + 0.28, r - 0.008, r + 0.008, K.staal);
  for (let i = 0; i < 6; i++) {
    const z = 1.29 + (i % 3) * 0.26,
      x = 7.04 + Math.floor(i / 3) * 0.16;
    bol(v, [x, hoog + 0.055, z], [0.055, 0.035, 0.08], K.kurk, 12);
    bol(v, [x, hoog + 0.052, z], [0.058, 0.012, 0.085], i % 2 ? K.groen : K.geel, 12);
  }
  // achterwand: kastjes, een koelkast met blikjes, en planken met flessen
  v.doos(D - 0.6, D, 0, 0.9, r0 + 0.1, 0.9, K.HOUT);
  v.doos(D - 0.63, D, 0.9, 0.94, r0 + 0.1, 0.9, K.staal);
  for (let r = r0 + 0.1; r < 0.8; r += 0.8) {
    v.doos(D - 0.612, D - 0.6, 0.05, 0.86, r + 0.02, r + 0.76, K.HOUT);
    v.doos(D - 0.63, D - 0.612, 0.72, 0.74, r + 0.3, r + 0.48, K.staal);
  }
  for (const y of [1.36, 1.74, 2.12]) {
    v.doos(D - 0.26, D, y - 0.025, y, -1.9, 0.9, K.HOUT);
    for (let i = 0; i < 17; i++) {
      const z = -1.78 + i * 0.16,
        q = (i * 7 + Math.round(y * 50)) % 6;
      if (q === 0) continue;
      if (y > 2) beker(v, D - 0.13, y, z, i % 3 === 0 ? 0.8 : 0.55, i % 2 ? K.goud : K.zilver);
      else if (y > 1.5)
        fles(
          v,
          D - 0.13,
          y,
          z,
          [K.glasgroen, K.glasbruin, K.glashelder, K.oranje, K.geel][q - 1],
          0.22 + (q % 3) * 0.03,
        );
      else for (const x of [0.08, 0.18]) glas(v, D - x, y, z);
    }
  }
  v.doos(D - 0.62, D, 0, 1.95, 1.2, 1.95, K.zwart);
  for (const y of [0.25, 0.65, 1.05, 1.45]) {
    v.doos(D - 0.64, D - 0.62, y - 0.012, y + 0.004, 1.25, 1.9, K.staal);
    for (let i = 0; i < 9; i++)
      v.rol(
        [D - 0.655, y + 0.064, 1.285 + i * 0.072],
        1,
        0.031,
        0.06,
        [K.rood, K.oranje, K.groen, K.blauw][Math.floor(i / 3 + y * 5) % 4],
        12,
      );
  }
  v.doos(D - 0.7, D - 0.62, 0.06, 0.12, 1.2, 1.95, K.staal);
  v.doos(D - 0.7, D - 0.62, 1.85, 1.95, 1.2, 1.95, K.staal);
  // koffieapparaat en tosti-ijzer
  v.doos(D - 0.55, D - 0.12, 0.94, 1.34, -4.9, -4.35, K.staal);
  v.doos(D - 0.57, D - 0.55, 1.12, 1.3, -4.85, -4.4, K.zwart);
  for (const z of [-4.74, -4.52]) v.rol([D - 0.6, 1.1, z], 1, 0.018, 0.03, K.staal, 10);
  for (let i = 0; i < 6; i++)
    glas(v, D - 0.45 + (i % 3) * 0.1, 1.34, -4.8 + Math.floor(i / 3) * 0.12, K.wit, 0.07, 0.036);
  for (const y of [0.95, 1.02]) v.doos(D - 0.5, D - 0.2, y, y + 0.06, -3.9, -3.55, K.zwart);
  staaf(v, [D - 0.5, 1.07, -3.72], [D - 0.6, 1.1, -3.72], 0.014, K.staal);
  // krijtbord
  v.doos(BORD.x, D, BORD.y0 - 0.05, BORD.y1 + 0.05, BORD.z0 - 0.05, BORD.z1 + 0.05, K.HOUT);
  v.vlak(
    [
      [BORD.x - 0.003, BORD.y0, BORD.z0],
      [BORD.x - 0.003, BORD.y0, BORD.z1],
      [BORD.x - 0.003, BORD.y1, BORD.z1],
      [BORD.x - 0.003, BORD.y1, BORD.z0],
    ],
    [-1, 0, 0],
    K.BORD,
  );
  // de balk waar de bel aan hangt
  v.doos(BEL.l - 0.05, BEL.l + 0.05, BEL.y + 0.17, BEL.y + 0.25, BEL.r - 0.3, BEL.r + 0.3, K.HOUT);
  for (const s of [-1, 1])
    v.rol([BEL.l, (H + BEL.y + 0.25) / 2, BEL.r + s * 0.24], 1, 0.012, (H - BEL.y - 0.25) / 2, K.staal, 8);
}

function meubels(v) {
  for (const q of TAFELS) {
    v.rol([q.l, 0.745, q.r], 1, 0.42, 0.016, K.HOUT, 36);
    v.rol([q.l, 0.725, q.r], 1, 0.405, 0.006, K.zwart, 28);
    v.rol([q.l, 0.37, q.r], 1, 0.035, 0.35, K.zwart, 14);
    v.rol([q.l, 0.012, q.r], 1, 0.24, 0.012, K.zwart, 24);
    q.stoelen.forEach(([l, r, h], i) => stoel(v, q.l + l, q.r + r, h + ((i * 5 + q.r * 3) % 3) * 0.09 - 0.09));
    // iets erop
    draai(
      v,
      [q.l + 0.03, 0.761, q.r - 0.04],
      [
        [0, 0],
        [0.045, 0],
        [0.05, 0.05],
        [0.028, 0.08],
        [0.024, 0.08],
        [0, 0.01],
      ],
      K.oranje,
      14,
    );
    glas(v, q.l - 0.2, 0.761, q.r + 0.14);
    glas(v, q.l + 0.16, 0.761, q.r + 0.2, K.oranje, 0.1, 0.03);
  }
  for (const [l, r] of KRUKKEN) {
    v.rol([l, 0.76, r], 1, 0.17, 0.03, K.leer, 24);
    v.rol([l, 0.4, r], 1, 0.025, 0.34, K.staal, 12);
    v.rol([l, 0.012, r], 1, 0.2, 0.012, K.staal, 24);
    for (let i = 0; i < 14; i++) {
      const p = (q) => [l + Math.cos((q * Math.PI) / 7) * 0.14, 0.3, r + Math.sin((q * Math.PI) / 7) * 0.14];
      staaf(v, p(i), p(i + 1), 0.009, K.staal);
    }
  }
  // prijzenkast
  {
    const [a, b, c, d] = SPUL.prijzen;
    v.doos(a, b, 0, 0.5, c, d, K.HOUT);
    v.doos(b - 0.02, b, 0.5, 2.1, c, d, K.HOUT);
    for (const y of [0.5, 0.95, 1.38, 1.78, 2.1]) v.doos(a, b, y - 0.02, y, c, d, y > 2 ? K.HOUT : K.glashelder);
    for (const z of [c, (c + d) / 2, d]) v.doos(a, b, 0.5, 2.1, z - 0.015, z + 0.015, K.HOUT);
    for (const [y, m] of [
      [0.5, 1.45],
      [0.95, 1.3],
      [1.38, 1.1],
    ])
      for (let i = 0; i < 9; i++) {
        const z = c + 0.2 + i * 0.325;
        if (Math.abs(z - (c + d) / 2) < 0.1) continue;
        beker(
          v,
          (a + b) / 2,
          y,
          z,
          m * (0.72 + 0.28 * (((i * 5) % 4) / 3)),
          (i * 3 + Math.round(y * 9)) % 3 ? K.goud : K.zilver,
        );
      }
    for (let i = 0; i < 4; i++)
      bol(
        v,
        [(a + b) / 2, 1.78 + 0.11, c + 0.4 + i * 0.72],
        [0.11, 0.11, 0.11],
        [K.wit, K.oranje, K.wit, K.geel][i],
        20,
      );
  }
  // kapstok met jassen en sjaals
  {
    const [, , c, d] = SPUL.kapstok;
    v.doos(D - 0.03, D, 1.68, 1.8, c, d, K.HOUT);
    v.doos(D - 0.32, D, 0.42, 0.46, c, d, K.HOUT);
    for (const z of [c + 0.1, d - 0.1]) v.doos(D - 0.3, D - 0.02, 0, 0.42, z - 0.02, z + 0.02, K.staal);
    for (let i = 0; i < 9; i++) {
      const z = c + 0.17 + i * 0.26;
      staaf(v, [D - 0.03, 1.72, z], [D - 0.13, 1.76, z], 0.009, K.staal);
      const k = [K.blauw, 0, K.stof, K.rood, 0, K.zwart, K.groen, 0, K.stof][i];
      if (!k) continue;
      draai(
        v,
        [D - 0.13, 0.86 + (i % 3) * 0.06, z],
        [
          [0.115, 0],
          [0.12, 0.02],
          [0.1, 0.4],
          [0.105, 0.66],
          [0.075, 0.76],
          [0.045, 0.79],
          [0.05, 0.85],
          [0.03, 0.87],
          [0, 0.86],
        ],
        k,
        18,
      );
      // mouwen
      const y = 0.86 + (i % 3) * 0.06;
      for (const q of [-1, 1]) {
        staaf(v, [D - 0.13, y + 0.72, z + q * 0.07], [D - 0.14, y + 0.42, z + q * 0.118], 0.04, k);
        staaf(v, [D - 0.14, y + 0.43, z + q * 0.118], [D - 0.17, y + 0.12, z + q * 0.122], 0.034, k);
      }
    }
    for (let i = 0; i < 4; i++)
      v.doos(
        D - 0.28,
        D - 0.05,
        0.46,
        0.55,
        c + 0.3 + i * 0.5,
        c + 0.4 + i * 0.5,
        [K.zwart, K.blauw, K.wit, K.rood][i],
      );
  }
  // vaantjes boven de ramen en langs de linkerwand, in gewone kleuren
  const vaan = (x, z, dx, dz, k, y = 2.42) => {
    const m = [x, y - 0.3, z],
      a = [x - dx, y, z - dz],
      b = [x + dx, y, z + dz];
    v.I.push(
      v.punt(a, [dz ? 1 : 0, 0, dx ? 1 : 0], k),
      v.punt(b, [dz ? 1 : 0, 0, dx ? 1 : 0], k),
      v.punt(m, [dz ? 1 : 0, 0, dx ? 1 : 0], k),
    );
  };
  const R = [K.rood, K.wit, K.blauw, K.geel, K.groen, K.oranje];
  for (let i = 0; i < 16; i++) vaan(4.4 + i * 0.3, A + 0.03, 0.12, 0, R[i % 6]);
  staaf(v, [4.2, 2.425, A + 0.025], [9.1, 2.425, A + 0.025], 0.004, K.wit);
  // sjaal en een ingelijst shirt zonder naam aan de linkerwand
  for (let i = 0; i < 9; i++)
    v.doos(5 + i * 0.16, 5.16 + i * 0.16, 1.72, 1.9, A + 0.005, A + 0.02, i % 2 ? K.wit : K.blauw);
  v.doos(7.2, 8.1, 1.0, 2.0, A, A + 0.05, K.HOUT);
  v.doos(7.25, 8.05, 1.05, 1.95, A + 0.05, A + 0.052, K.wit);
  v.doos(7.45, 7.85, 1.15, 1.8, A + 0.052, A + 0.062, K.blauw);
  for (const [a, b] of [
    [7.32, 7.46],
    [7.84, 7.98],
  ])
    v.doos(a, b, 1.55, 1.8, A + 0.052, A + 0.062, K.blauw);
  v.doos(7.58, 7.72, 1.77, 1.81, A + 0.06, A + 0.066, K.wit);
  v.doos(7.56, 7.74, 1.63, 1.67, A + 0.062, A + 0.066, K.wit);
  v.doos(7.7, 7.74, 1.27, 1.67, A + 0.062, A + 0.066, K.wit);
  // dartbord
  v.rol([1.9, 1.73, A + 0.02], 2, 0.42, 0.018, K.zwart, 36);
  v.vlak(
    [
      [1.62, 1.45, A + 0.045],
      [2.18, 1.45, A + 0.045],
      [2.18, 2.01, A + 0.045],
      [1.62, 2.01, A + 0.045],
    ],
    [0, 0, 1],
    K.DART,
  );
  v.rol([1.9, 1.73, A + 0.03], 2, 0.226, 0.014, K.zwart, 36);
  // prikbord naast de kapstok, met lege briefjes
  v.doos(7.42, 8.62, 1.15, 2.0, B - 0.03, B, K.HOUT);
  v.doos(7.47, 8.57, 1.2, 1.95, B - 0.034, B - 0.03, K.kurk);
  for (let i = 0; i < 9; i++) {
    const x = 7.53 + (i % 5) * 0.205,
      y = 1.29 + Math.floor(i / 5) * 0.32 + ((i * 7) % 3) * 0.02;
    v.doos(x, x + 0.15, y, y + 0.21, B - 0.038, B - 0.034, [K.wit, K.geel, K.wit, K.wit, K.oranje][i % 5]);
  }
  // planten op de vensterbank
  for (const [x, z] of [
    [0.06, -10.7],
    [0.06, -5.9],
    [0.06, 2.6],
    [0.06, 7.5],
  ]) {
    draai(
      v,
      [x, Y0 - 0.015, z],
      [
        [0, 0],
        [0.05, 0],
        [0.065, 0.11],
        [0.055, 0.11],
        [0, 0.09],
      ],
      K.oranje,
      14,
    );
    for (let i = 0; i < 11; i++) {
      const a = i * 2.4,
        q = 0.06 + (i % 3) * 0.03;
      staaf(
        v,
        [x, Y0 + 0.08, z],
        [x + Math.cos(a) * q, Y0 + 0.22 + (i % 4) * 0.04, z + Math.sin(a) * q],
        0.008,
        K.groen,
      );
    }
  }
  // het telbord tussen de ramen bij de tafel
  v.doos(0, STAND.x, STAND.y0 - 0.03, STAND.y1 + 0.03, STAND.z0 - 0.03, STAND.z1 + 0.03, K.HOUT);
  v.vlak(
    [
      [STAND.x + 0.002, STAND.y0, STAND.z0],
      [STAND.x + 0.002, STAND.y0, STAND.z1],
      [STAND.x + 0.002, STAND.y1, STAND.z1],
      [STAND.x + 0.002, STAND.y1, STAND.z0],
    ],
    [1, 0, 0],
    K.STAND,
  );
}

/** de tafel zonder de stangen */
function voetbaltafel(v) {
  const { l, r, y, lang, breed } = TAFEL,
    w = 0.035, // dikte van de rand
    X = VELD.x,
    Z = VELD.y,
    top = y + 0.125;
  v.vlak(
    [
      [l - Z, y, r - X],
      [l + Z, y, r - X],
      [l + Z, y, r + X],
      [l - Z, y, r + X],
    ],
    [0, 1, 0],
    K.GRAS,
  );
  v.doos(l - breed + 0.03, l + breed - 0.03, y - 0.24, y - 0.004, r - lang + 0.03, r + lang - 0.03, K.HOUT);
  for (const s of [-1, 1]) {
    const a = l + s * Z,
      b = l + s * (Z + w);
    v.doos(Math.min(a, b), Math.max(a, b), y - 0.05, top, r - lang, r + lang, K.HOUT);
    // de korte kant heeft een gat voor het doel
    const e = r + s * X,
      f = r + s * lang;
    for (const [p, q, y0, y1] of [
      [-Z, -VELD.doel, y - 0.05, top],
      [VELD.doel, Z, y - 0.05, top],
      [-VELD.doel, VELD.doel, y + 0.075, top],
    ])
      v.doos(l + p, l + q, y0, y1, Math.min(e, f), Math.max(e, f), K.HOUT);
    v.doos(l - VELD.doel, l + VELD.doel, y - 0.03, y - 0.004, Math.min(e, f), Math.max(e, f), K.zwart);
    v.doos(l - VELD.doel, l + VELD.doel, y, y + 0.075, f - s * 0.012 - 0.002, f - s * 0.012 + 0.002, K.zwart);
    // telraam: vijf blokjes aan elke kant staan op het bord; hier alleen de staaf
    v.doos(l - 0.13, l + 0.13, top + 0.03, top + 0.036, f - s * 0.03 - 0.003, f - s * 0.03 + 0.003, K.staal);
    for (const q of [-0.13, 0.13])
      v.doos(l + q - 0.004, l + q + 0.004, top, top + 0.036, f - s * 0.03 - 0.004, f - s * 0.03 + 0.004, K.staal);
  }
  for (const a of [-1, 1])
    for (const b of [-1, 1]) {
      const x = l + a * (breed - 0.08),
        z = r + b * (lang - 0.1);
      v.doos(x - 0.04, x + 0.04, 0.03, y - 0.2, z - 0.04, z + 0.04, K.HOUT);
      v.rol([x, 0.015, z], 1, 0.035, 0.015, K.zwart, 14);
    }
  for (const b of [-1, 1])
    v.doos(
      l - breed + 0.08,
      l + breed - 0.08,
      0.2,
      0.26,
      r + b * (lang - 0.1) - 0.02,
      r + b * (lang - 0.1) + 0.02,
      K.HOUT,
    );
}

export function kantine() {
  const v = new Vorm();
  wanden(v);
  bar(v);
  meubels(v);
  voetbaltafel(v);
  return v;
}

/**
 * Een stang met zijn poppen, met de oorsprong op het hart van de stang midden boven het veld. De stang loopt langs x, want zo ligt
 * hij in de kantine; plus y van het spel is min x hier. De voetjes hangen op het veld.
 */
export function stang(s) {
  const v = new Vorm(),
    k = s.van ? K.rood : K.blauw,
    b = TAFEL.breed,
    // jouw handvat zit aan jouw kant, dat van de ander aan de overkant
    h = s.van ? -1 : 1,
    lang = b + s.uit + 0.05;
  v.rol([0, 0, 0], 0, 0.0075, lang, K.staal, 12);
  v.rol([h * (lang + 0.055), 0, 0], 0, 0.0165, 0.06, K.zwart, 14);
  v.rol([h * (lang + 0.117), 0, 0], 0, 0.019, 0.006, k, 14);
  for (const q of s.poppen) {
    const x = -q,
      o = POP.hoog;
    v.rol([x, 0, 0], 0, 0.0135, 0.016, k, 12);
    v.doos(x - 0.0135, x + 0.0135, -0.03, 0.024, -0.009, 0.009, k);
    v.doos(x - 0.012, x + 0.012, -0.056, -0.03, -0.0075, 0.0075, K.wit);
    v.doos(x - 0.0095, x + 0.0095, -o + 0.016, -0.056, -0.006, 0.006, K.huid);
    v.doos(x - POP.breed, x + POP.breed, -o + 0.004, -o + 0.018, -POP.dik, POP.dik, K.zwart);
    bol(v, [x, 0.037, 0], [0.0125, 0.0145, 0.0125], K.huid, 12);
    bol(v, [x, 0.042, 0], [0.0132, 0.0125, 0.0132], s.van ? K.zwart : K.glasbruin, 12);
  }
  return v;
}
export function balletje() {
  const v = new Vorm();
  bol(v, [0, 0, 0], [BAL, BAL, BAL], K.wit, 20);
  return v;
}
/** de bel aan de bar; de oorsprong is waar hij hangt */
export function bel() {
  const v = new Vorm();
  draai(
    v,
    [0, -0.19, 0],
    [
      [0.095, 0],
      [0.09, 0.02],
      [0.062, 0.07],
      [0.05, 0.12],
      [0.03, 0.15],
      [0, 0.155],
    ],
    K.goud,
    24,
  );
  v.rol([0, -0.02, 0], 1, 0.01, 0.025, K.goud, 10);
  staaf(v, [0, -0.05, 0], [0, -0.17, 0], 0.005, K.staal);
  bol(v, [0, -0.18, 0], [0.018, 0.018, 0.018], K.staal, 12);
  staaf(v, [0, -0.19, 0], [0, -0.42, 0], 0.004, K.wit);
  bol(v, [0, -0.43, 0], [0.014, 0.022, 0.014], K.rood, 10);
  return v;
}
