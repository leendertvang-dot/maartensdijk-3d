// De sporthal als vormen: wanden, spanten, baskets, wandrekken en gymspullen. Alles is bedacht; de baskets hebben echte maten.
// Maten van de hal: x = naar binnen vanaf de deur, y = omhoog, z = naar rechts.
import { Vorm } from './vorm.js';
import { bol } from './koffiekamer.js';
import { staaf } from './schuurvorm.js';
import { BAL, MAAT, RING, SPUL } from './sporthal.js';

export const K = {
  VLOER: 0,
  WAND: 1,
  DAK: 2,
  LAMP: 3,
  GLAS: 4,
  KOZIJN: 5,
  STAAL: 6,
  HOUT: 7,
  BORD: 8,
  RING: 9,
  NET: 10,
  BAL: 11,
  SCORE: 12,
  MAT: 13,
  LEER: 14,
  DOEL: 15,
  ZWART: 16,
};
/** de drie rijen lampen: plek naar binnen, hoogte en halve lengte */
export const LICHTEN = { l: [3.6, 9.2, 14.8], y: 6.75, half: 13.2 };
export const SCORE = { r: 2.1, y0: 3.7, y1: 5.8 };
const { diep: D, half: H, hoog: N, deurhoog: DH } = MAAT,
  PUI = 4.35;

function schil(v) {
  const plat = (y, n, k) =>
    v.vlak(
      [
        [0, y, -H],
        [D, y, -H],
        [D, y, H],
        [0, y, H],
      ],
      [0, n, 0],
      k,
    );
  plat(0, 1, K.VLOER);
  plat(N, -1, K.DAK);
  for (const s of [-1, 1])
    v.vlak(
      [
        [0, 0, s * H],
        [D, 0, s * H],
        [D, N, s * H],
        [0, N, s * H],
      ],
      [0, 0, -s],
      K.WAND,
    );
  const dwars = (x, n, a, b, y0, y1) =>
    v.vlak(
      [
        [x, y0, a],
        [x, y0, b],
        [x, y1, b],
        [x, y1, a],
      ],
      [n, 0, 0],
      K.WAND,
    );
  dwars(D, -1, -H, H, 0, N);
  dwars(0, 1, -H, -PUI, 0, N);
  dwars(0, 1, PUI, H, 0, N);
  dwars(0, 1, -PUI, PUI, DH, N);
  // de glazen pui met de deuren in het midden
  v.vlak(
    [
      [-0.1, 0, -PUI],
      [-0.1, 0, PUI],
      [-0.1, DH, PUI],
      [-0.1, DH, -PUI],
    ],
    [1, 0, 0],
    K.GLAS,
  );
  for (const z of [-PUI, -1.45, 0, 1.45, PUI]) v.doos(-0.14, 0.01, 0, DH, z - 0.045, z + 0.045, K.KOZIJN);
  for (const y of [0.03, 2.1, DH]) v.doos(-0.14, 0.01, y - 0.045, y + 0.045, -PUI, PUI, K.KOZIJN);
  for (const s of [-1, 1]) v.rol([0.04, 1.1, s * 0.1], 1, 0.015, 0.4, K.STAAL, 10);
  v.doos(0.05, 1.3, 0, 0.012, -1.4, 1.4, K.ZWART);
  // spanten: vakwerk van buis, met de lampen eronder
  for (let i = 0; i < 7; i++) {
    const z = -12.6 + i * 4.2;
    for (const [y, d] of [
      [6.95, 0.05],
      [7.5, 0.06],
    ])
      v.doos(0, D, y - d, y + d, z - d, z + d, K.STAAL);
    for (let j = 0; j < 12; j++) {
      const a = (j * D) / 12,
        b = ((j + 1) * D) / 12;
      staaf(v, [a, j % 2 ? 7.48 : 6.96, z], [b, j % 2 ? 6.96 : 7.48, z], 0.026, K.STAAL);
    }
  }
  for (const l of LICHTEN.l)
    for (let i = 0; i < 9; i++) {
      const z = -LICHTEN.half + 1.4 + i * 2.95,
        y = LICHTEN.y;
      v.doos(l - 0.16, l + 0.16, y, y + 0.07, z - 1.25, z + 1.25, K.KOZIJN);
      v.vlak(
        [
          [l - 0.13, y - 0.002, z - 1.2],
          [l + 0.13, y - 0.002, z - 1.2],
          [l + 0.13, y - 0.002, z + 1.2],
          [l - 0.13, y - 0.002, z + 1.2],
        ],
        [0, -1, 0],
        K.LAMP,
      );
      for (const q of [-1, 1]) v.doos(l - 0.004, l + 0.004, y + 0.07, 7.45, z + q - 0.004, z + q + 0.004, K.ZWART);
    }
}

function baskets(v) {
  const { l, y, r, straal, bord, breed, onder, boven } = RING;
  for (const s of [-1, 1]) {
    const z = s * bord;
    v.doos(l - breed, l + breed, onder, boven, Math.min(z, z + s * 0.04), Math.max(z, z + s * 0.04), K.BORD);
    // frame erachter en twee armen naar de wand
    for (const [a, b] of [
      [onder + 0.1, 3.0],
      [boven - 0.12, 4.6],
    ])
      for (const q of [-0.55, 0.55]) {
        staaf(v, [l + q, a, z + s * 0.06], [l + q * 1.9, b, s * H], 0.035, K.STAAL);
      }
    v.doos(l - 0.6, l + 0.6, onder + 0.06, onder + 0.12, z + s * 0.08 - 0.03, z + s * 0.08 + 0.03, K.STAAL);
    v.doos(l - 0.6, l + 0.6, boven - 0.15, boven - 0.09, z + s * 0.08 - 0.03, z + s * 0.08 + 0.03, K.STAAL);
    // de ring, met een plaat aan het bord
    const n = 40;
    for (let i = 0; i < n; i++) {
      const p = (q) => [
        l + Math.cos((q / n) * 2 * Math.PI) * straal,
        y,
        s * r + Math.sin((q / n) * 2 * Math.PI) * straal,
      ];
      staaf(v, p(i), p(i + 1), 0.009, K.RING);
    }
    v.doos(
      l - 0.07,
      l + 0.07,
      y - 0.05,
      y + 0.012,
      Math.min(s * (r + straal), z),
      Math.max(s * (r + straal), z),
      K.RING,
    );
  }
}
/** het net onder een ring, met de oorsprong in het midden van de ring */
export function net() {
  const v = new Vorm(),
    n = 12,
    laag = [
      [RING.straal, 0],
      [0.19, -0.13],
      [0.155, -0.27],
      [0.145, -0.42],
    ];
  for (let j = 0; j < laag.length - 1; j++)
    for (let i = 0; i < n; i++)
      for (const s of [-0.5, 0.5]) {
        const p = ([r, y], q) => [Math.cos((q / n) * 2 * Math.PI) * r, y, Math.sin((q / n) * 2 * Math.PI) * r],
          o = (j % 2) * 0.5;
        staaf(v, p(laag[j], i + o), p(laag[j + 1], i + o + s), 0.0035, K.NET);
      }
  return v;
}

function spullen(v) {
  // banken voor het publiek
  for (const [a, b, c, d] of [SPUL.bank1, SPUL.bank2]) {
    for (let i = 0; i < 3; i++) v.doos(a + i * 0.14, a + i * 0.14 + 0.12, 0.42, 0.45, c, d, K.HOUT);
    for (const z of [c + 0.3, (c + d) / 2, d - 0.3]) {
      v.doos(a + 0.02, b - 0.02, 0.38, 0.42, z - 0.02, z + 0.02, K.STAAL);
      for (const x of [a + 0.04, b - 0.06]) v.doos(x, x + 0.03, 0, 0.4, z - 0.02, z + 0.02, K.STAAL);
    }
  }
  // rek met ballen
  {
    const [a, b, c, d] = SPUL.rek;
    for (const z of [c + 0.03, d - 0.03])
      for (const x of [a + 0.03, b - 0.03]) v.rol([x, 0.62, z], 1, 0.018, 0.58, K.STAAL, 10);
    for (const y of [0.3, 0.75, 1.2])
      for (const x of [a + 0.16, b - 0.16]) v.doos(x - 0.012, x + 0.012, y - 0.012, y + 0.012, c, d, K.STAAL);
    for (const [y, m] of [
      [0.3, 7],
      [0.75, 6],
      [1.2, 5],
    ])
      for (let i = 0; i < m; i++) bol(v, [(a + b) / 2, y + 0.09, c + 0.16 + i * 0.25], [BAL, BAL, BAL], K.BAL, 18);
  }
  // springkast
  {
    const [a, b, c, d] = SPUL.kast;
    for (let i = 0; i < 5; i++) {
      const q = 0.028 * i;
      v.doos(a + q, b - q, i * 0.2 + 0.005, i * 0.2 + 0.19, c + q, d - q, K.HOUT);
    }
    v.doos(a + 0.13, b - 0.13, 1, 1.12, c + 0.12, d - 0.12, K.LEER);
  }
  // stapel matten
  {
    const [a, b, c, d] = SPUL.mat;
    for (let i = 0; i < 7; i++) {
      const q = ((i * 5) % 3) * 0.03;
      v.doos(a + q, b - 0.06 + q, i * 0.085, i * 0.085 + 0.078, c + q, d - 0.06 + q, K.MAT);
    }
  }
  // wandrekken tegen de lange wand
  for (const s of [-1, 1])
    for (let i = 0; i < 6; i++) {
      const c = s * (3.1 + i * 0.98) - 0.47;
      for (const z of [c, c + 0.94]) v.doos(D - 0.2, D, 0, 2.75, z - 0.02, z + 0.02, K.HOUT);
      for (let j = 0; j < 14; j++) v.doos(D - 0.19, D - 0.155, 0.14 + j * 0.19, 0.17 + j * 0.19, c, c + 0.94, K.HOUT);
    }
  // zaalvoetbaldoelen onder de baskets
  for (const s of [-1, 1]) {
    const [a, b] = SPUL.doel1,
      z = s * 14.1,
      w = s * (H - 0.03);
    for (const x of [a + 0.04, b - 0.04]) {
      v.doos(x - 0.04, x + 0.04, 0, 2.08, z - 0.04, z + 0.04, K.DOEL);
      staaf(v, [x, 0.03, z], [x, 0.03, w], 0.02, K.STAAL);
      staaf(v, [x, 2.05, z], [x, 0.03, w], 0.014, K.STAAL);
    }
    v.doos(a, b, 2, 2.08, z - 0.04, z + 0.04, K.DOEL);
    for (let i = 0; i <= 24; i++) {
      const x = a + 0.06 + (i * (b - a - 0.12)) / 24;
      staaf(v, [x, 2.03, z], [x, 0.03, w], 0.003, K.NET);
    }
    for (let j = 1; j < 18; j++) {
      const t = j / 18;
      v.doos(a, b, 2.03 - 2 * t - 0.003, 2.03 - 2 * t + 0.003, z + (w - z) * t - 0.003, z + (w - z) * t + 0.003, K.NET);
    }
  }
  // scorebord
  const { r, y0, y1 } = SCORE;
  v.doos(D - 0.14, D, y0 - 0.08, y1 + 0.08, -r - 0.08, r + 0.08, K.ZWART);
  v.vlak(
    [
      [D - 0.142, y0, -r],
      [D - 0.142, y0, r],
      [D - 0.142, y1, r],
      [D - 0.142, y1, -r],
    ],
    [-1, 0, 0],
    K.SCORE,
  );
  // klimtouwen, opzij gebonden
  for (let i = 0; i < 4; i++) {
    const z = -13.4 + i * 0.12;
    staaf(v, [15.2 + i * 0.5, 7, -13.2], [16.6, 2.2, z], 0.018, K.HOUT);
    v.rol([16.6, 1.35, z], 1, 0.02, 0.85, K.HOUT, 10);
  }
}

export function hal() {
  const v = new Vorm();
  schil(v);
  baskets(v);
  spullen(v);
  return v;
}
export function basketbal() {
  const v = new Vorm();
  bol(v, [0, 0, 0], [BAL, BAL, BAL], K.BAL, 28);
  return v;
}
