// De groene schuur van binnen als vormen: stalen spanten, golfplaten, voerhek, werkbank en de spullen eromheen.
import { Vorm } from './vorm.js';
import { bol, draai } from './koffiekamer.js';
import { HEK, MAAT, POES, RADIO, SPUL } from './schuur.js';

export const K = {
  VLOER: 0,
  STRO: 1,
  WAND: 2,
  BETON: 3,
  DAK: 4,
  LICHT: 5,
  STAAL: 6,
  HOUT: 7,
  BUITEN: 8,
  ROOD: 9,
  ZWART: 10,
  ZAK: 11,
  GALVA: 12,
  POES: 13,
  LAMP: 14,
  DEUR: 15,
  WATER: 16,
  HOOI: 17,
  OOG: 18,
  BLIK: 19,
};
const { diep: D, half: H, goot: G, nok: N, deur: B, deurhoog: DH } = MAAT;
/** lichtplaten in het dak: midden van de eerste rij, afstand, halve maat, en de banen vanaf de nok */
export const PLAAT = { l0: 2.6, stap: 4.85, half: 0.62, banen: [2.1, 4.9], breed: 0.52 };
const S = (N - G) / H,
  dak = (r) => N - S * Math.abs(r);

/** staaf van a naar b, vierkant */
export function staaf(v, a, b, d, k) {
  const u = b.map((q, i) => (q - a[i]) / 2),
    l = Math.hypot(...u),
    e = u.map((q) => q / l),
    w = Math.abs(e[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0],
    x = [e[1] * w[2] - e[2] * w[1], e[2] * w[0] - e[0] * w[2], e[0] * w[1] - e[1] * w[0]],
    lx = Math.hypot(...x),
    p = x.map((q) => (q / lx) * d),
    y = [e[1] * p[2] - e[2] * p[1], e[2] * p[0] - e[0] * p[2], e[0] * p[1] - e[1] * p[0]];
  v.blok(
    a.map((q, i) => (q + b[i]) / 2),
    u,
    p,
    y,
    k,
  );
}

function schil(v) {
  const vl = (q, n, k) => v.vlak(q, n, k);
  // vloer: beton in het midden en rechts, stro achter het voerhek
  vl(
    [
      [0, 0, -H],
      [D, 0, -H],
      [D, 0, H],
      [0, 0, H],
    ],
    [0, 1, 0],
    K.VLOER,
  );
  // het strobed: een licht golvend vlak
  const nl = 40,
    nr = 12,
    hoogte = (l, r) =>
      0.16 + 0.05 * Math.sin(l * 2.1 + r) + 0.045 * Math.sin(r * 3.3 - l * 1.3) + 0.03 * Math.sin(l * 5.7),
    basis = v.K.length;
  for (let i = 0; i <= nl; i++)
    for (let j = 0; j <= nr; j++) {
      const l = 0.05 + ((HEK.tot - 0.05) * i) / nl,
        r = -H + ((HEK.r - 0.12 + H) * j) / nr,
        e = 0.05,
        a = (hoogte(l + e, r) - hoogte(l - e, r)) / (2 * e),
        b = (hoogte(l, r + e) - hoogte(l, r - e)) / (2 * e),
        q = Math.hypot(a, 1, b);
      v.punt([l, hoogte(l, r), r], [-a / q, 1 / q, -b / q], K.STRO);
      if (i < nl && j < nr) {
        const p = basis + i * (nr + 1) + j;
        v.I.push(p, p + 1, p + nr + 1, p + 1, p + nr + 2, p + nr + 1);
      }
    }
  // zijwanden: betonnen voet en damwand
  for (const s of [-1, 1]) {
    v.doos(0, D, 0, 1.05, s > 0 ? H - 0.12 : -H - 0.1, s > 0 ? H + 0.1 : -H + 0.12, K.BETON);
    vl(
      [
        [0, 1.05, s * H],
        [D, 1.05, s * H],
        [D, G, s * H],
        [0, G, s * H],
      ],
      [0, 0, -s],
      K.WAND,
    );
    vl(
      [
        [0, G, s * H],
        [D, G, s * H],
        [D, N, 0],
        [0, N, 0],
      ],
      [0, -1 / Math.hypot(1, S), (-s * S) / Math.hypot(1, S)],
      K.DAK,
    );
  }
  // kopgevels; voor zit het gat van de deuren
  const top = (l, n, delen) => {
    for (const [a, b, y] of delen)
      vl(
        [
          [l, y, a],
          [l, y, b],
          [l, dak(b), b],
          [l, dak(a), a],
        ],
        [n, 0, 0],
        K.WAND,
      );
  };
  top(0, 1, [
    [-H, -B, 1.05],
    [-B, 0, DH],
    [0, B, DH],
    [B, H, 1.05],
  ]);
  top(D, -1, [
    [-H, 0, 1.05],
    [0, H, 1.05],
  ]);
  v.doos(-0.1, 0.12, 0, 1.05, -H, -B, K.BETON);
  v.doos(-0.1, 0.12, 0, 1.05, B, H, K.BETON);
  v.doos(D - 0.12, D + 0.1, 0, 1.05, -H, H, K.BETON);
  // het erf achter de open deur
  vl(
    [
      [-0.35, 0, -B - 0.2],
      [-0.35, 0, B + 0.2],
      [-0.35, DH + 0.2, B + 0.2],
      [-0.35, DH + 0.2, -B - 0.2],
    ],
    [1, 0, 0],
    K.BUITEN,
  );
  vl(
    [
      [-0.35, 0.004, -B],
      [0.2, 0.004, -B],
      [0.2, 0.004, B],
      [-0.35, 0.004, B],
    ],
    [0, 1, 0],
    K.VLOER,
  );
  // de twee deuren staan open, plat tegen de gevel
  for (const s of [-1, 1]) {
    const a = s > 0 ? B + 0.03 : -2 * B - 0.03,
      b = a + B;
    v.doos(0.14, 0.2, 0.06, DH, a, b, K.DEUR);
    for (const y of [0.1, DH / 2, DH - 0.14]) v.doos(0.2, 0.225, y, y + 0.13, a, b, K.BLIK);
    for (const z of [a, b - 0.13]) v.doos(0.2, 0.225, 0.1, DH, z, z + 0.13, K.BLIK);
    staaf(v, [0.212, 0.2, s > 0 ? a : b], [0.212, DH / 2, s > 0 ? b : a], 0.055, K.BLIK);
    staaf(v, [0.212, DH / 2 + 0.1, s > 0 ? a : b], [0.212, DH - 0.1, s > 0 ? b : a], 0.055, K.BLIK);
  }
  v.doos(0.02, 0.26, DH, DH + 0.14, -2 * B - 0.1, 2 * B + 0.1, K.STAAL);
}

function spanten(v) {
  // ligger met twee flenzen, zoals een echt profiel
  const profiel = (l, a, b) => {
    const dy = b[0] - a[0],
      dz = b[1] - a[1],
      q = Math.hypot(dy, dz),
      n = [-dz / q, dy / q],
      m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2],
      as = [0, dy / 2, dz / 2],
      blok = (uit, dik, breed) =>
        v.blok([l, m[0] + n[0] * uit, m[1] + n[1] * uit], as, [0, n[0] * dik, n[1] * dik], [breed, 0, 0], K.STAAL);
    blok(0, 0.13, 0.006);
    blok(0.13, 0.008, 0.075);
    blok(-0.13, 0.008, 0.075);
  };
  for (let i = 0; i < 6; i++) {
    const l = 0.32 + (i * (D - 0.64)) / 5;
    for (const s of [-1, 1]) {
      profiel(l, [0, s * (H - 0.28)], [G - 0.1, s * (H - 0.28)]);
      profiel(l, [G - 0.22, s * (H - 0.16)], [N - 0.24, 0]);
      // versterking in de hoek en een voetplaat
      staaf(v, [l, G - 1.05, s * (H - 0.34)], [l, G + 0.12, s * (H - 1.5)], 0.045, K.STAAL);
      v.doos(l - 0.16, l + 0.16, 0, 0.025, s * (H - 0.28) - 0.18, s * (H - 0.28) + 0.18, K.GALVA);
    }
  }
  // gordingen onder de platen
  for (const s of [-1, 1])
    for (let j = 0; j < 6; j++) {
      const r = 0.35 + j * 1.32;
      v.doos(0, D, dak(r) - 0.17, dak(r) - 0.03, s * r - 0.035, s * r + 0.035, K.HOUT);
    }
  // regels waar de wandplaten aan vastzitten
  for (const s of [-1, 1])
    for (const y of [2.2, 3.4]) v.doos(0, D, y, y + 0.12, s * (H - 0.05) - 0.04, s * (H - 0.05) + 0.04, K.HOUT);
  // lampen aan de nok
  for (const l of [6.4, 12.3, 18.2]) {
    v.rol([l, 5.95, 0], 1, 0.008, 0.95, K.ZWART, 6);
    draai(
      v,
      [l, 4.78, 0],
      [
        [0.23, 0],
        [0.2, 0.1],
        [0.08, 0.2],
        [0.05, 0.27],
        [0, 0.28],
      ],
      K.GALVA,
      20,
    );
    v.rol([l, 4.8, 0], 1, 0.17, 0.01, K.LAMP, 18);
  }
}

function voerhek(v) {
  const { r, van, tot } = HEK;
  v.doos(0.1, tot, 0, 0.36, r - 0.1, r + 0.08, K.BETON);
  v.rol([(0.1 + tot) / 2, 1.47, r], 0, 0.036, (tot - 0.1) / 2, K.GALVA, 12);
  for (let l = van - 0.7; l <= tot + 0.01; l += 2.4) {
    v.rol([l, 0.925, r], 1, 0.04, 0.6, K.GALVA, 12);
    v.doos(l - 0.08, l + 0.08, 0.36, 0.375, r - 0.08, r + 0.07, K.GALVA);
  }
  // het hek dwars achterin, met liggende buizen
  for (const y of [0.45, 0.75, 1.05, 1.35]) v.rol([tot, y, (r - H) / 2], 2, 0.024, (H + r) / 2, K.GALVA, 10);
  for (const z of [-6.9, -4.9, r]) v.rol([tot, 0.7, z], 1, 0.035, 0.72, K.GALVA, 10);
  // drinkbak tegen de zijwand
  v.doos(9, 10.6, 0.35, 0.4, -H + 0.12, -H + 0.62, K.GALVA);
  for (const z of [-H + 0.12, -H + 0.6]) v.doos(9, 10.6, 0.35, 0.72, z, z + 0.02, K.GALVA);
  for (const l of [9, 10.58]) v.doos(l, l + 0.02, 0.35, 0.72, -H + 0.12, -H + 0.62, K.GALVA);
  v.doos(9.02, 10.58, 0.6, 0.66, -H + 0.14, -H + 0.6, K.WATER);
}

function spullen(v) {
  // werkbank met een bord vol gereedschap
  const [a, b, c, d] = SPUL.werkbank;
  v.doos(a, b, 0.84, 0.92, c, d - 0.12, K.HOUT);
  v.doos(a + 0.1, b - 0.1, 0.22, 0.26, c + 0.08, d - 0.14, K.HOUT);
  for (const l of [a + 0.06, b - 0.14])
    for (const r of [c + 0.04, d - 0.24]) v.doos(l, l + 0.08, 0, 0.84, r, r + 0.08, K.HOUT);
  v.doos(a, b, 1.15, 2.05, d - 0.16, d - 0.13, K.HOUT);
  for (let i = 0; i < 7; i++) {
    const l = a + 0.25 + i * 0.4,
      h = 0.22 + ((i * 7) % 4) * 0.07,
      r = d - 0.18;
    // hamers, sleutels en een zaag, om en om
    v.doos(l - 0.014, l + 0.014, 1.95 - h, 1.95, r - 0.02, r, i % 2 ? K.GALVA : K.HOUT);
    if (i % 3 === 0) v.doos(l - 0.07, l + 0.07, 1.9, 1.95, r - 0.035, r, K.ZWART);
    else if (i % 3 === 1) v.rol([l, 1.95 - h, r - 0.01], 2, 0.035, 0.008, K.GALVA, 12);
    else v.doos(l - 0.05, l + 0.05, 1.92 - h, 1.96 - h, r - 0.03, r, K.ROOD);
  }
  // gereedschapskist, verfblikken en een bankschroef
  v.doos(a + 0.25, a + 0.8, 0.92, 1.12, c + 0.3, c + 0.56, K.ROOD);
  v.doos(a + 0.42, a + 0.63, 1.12, 1.16, c + 0.41, c + 0.45, K.ZWART);
  for (const [l, r, h] of [
    [a + 1.02, c + 0.55, 0.17],
    [a + 1.22, c + 0.6, 0.13],
  ]) {
    v.rol([l, 0.92 + h / 2, r], 1, 0.075, h / 2, K.GALVA, 18);
    v.rol([l, 0.92 + h, r], 1, 0.078, 0.006, K.ZWART, 18);
  }
  v.doos(a + 1.5, a + 1.66, 0.92, 1.04, c + 0.02, c + 0.2, K.ZWART);
  v.doos(a + 1.46, a + 1.7, 1.04, 1.1, c - 0.03, c + 0.1, K.ZWART);
  // de radio, met antenne
  const [rl, rr] = RADIO;
  v.doos(rl - 0.2, rl + 0.2, 0.92, 1.14, rr - 0.12, rr, K.ROOD);
  v.doos(rl - 0.18, rl + 0.02, 0.95, 1.1, rr - 0.13, rr - 0.12, K.ZWART);
  v.doos(rl + 0.05, rl + 0.17, 1.05, 1.09, rr - 0.13, rr - 0.12, K.BLIK);
  v.rol([rl + 0.11, 0.99, rr - 0.125], 2, 0.026, 0.012, K.BLIK, 14);
  staaf(v, [rl + 0.17, 1.14, rr - 0.03], [rl + 0.32, 1.52, rr - 0.02], 0.003, K.GALVA);
  // kruiwagen
  const [ka, kb, kc, kd] = SPUL.kruiwagen,
    m = (kc + kd) / 2;
  v.vlak(
    [
      [ka + 0.42, 0.34, m - 0.2],
      [kb - 0.35, 0.34, m - 0.2],
      [kb - 0.35, 0.34, m + 0.2],
      [ka + 0.42, 0.34, m + 0.2],
    ],
    [0, 1, 0],
    K.GALVA,
  );
  for (const s of [-1, 1]) {
    v.vlak(
      [
        [ka + 0.42, 0.34, m + s * 0.2],
        [kb - 0.35, 0.34, m + s * 0.2],
        [kb - 0.15, 0.68, m + s * 0.33],
        [ka + 0.3, 0.66, m + s * 0.33],
      ],
      [0, 0.36, -s * 0.93],
      K.GALVA,
    );
    staaf(v, [ka, 0.6, m + s * 0.27], [kb - 0.12, 0.26, m + s * 0.08], 0.017, K.ROOD);
    v.rol([ka + 0.04, 0.595, m + s * 0.268], 0, 0.024, 0.07, K.ZWART, 10);
    staaf(v, [ka + 0.52, 0.42, m + s * 0.21], [ka + 0.42, 0, m + s * 0.24], 0.015, K.ROOD);
  }
  for (const [l, l2, y] of [
    [kb - 0.35, kb - 0.15, 0.68],
    [ka + 0.42, ka + 0.3, 0.66],
  ])
    v.vlak(
      [
        [l, 0.34, m - 0.2],
        [l, 0.34, m + 0.2],
        [l2, y, m + 0.33],
        [l2, y, m - 0.33],
      ],
      [l2 > l ? -0.86 : 0.86, 0.5, 0],
      K.GALVA,
    );
  v.rol([kb - 0.12, 0.19, m], 2, 0.19, 0.04, K.ZWART, 22);
  v.rol([kb - 0.12, 0.19, m], 2, 0.1, 0.045, K.ROOD, 16);
  // zakken voer op een pallet
  const [za, zb, zc, zd] = SPUL.zakken;
  for (let i = 0; i < 6; i++) v.doos(za, zb, 0.1, 0.125, zc + i * 0.28, zc + 0.12 + i * 0.28, K.HOUT);
  for (const l of [za + 0.05, (za + zb) / 2, zb - 0.13]) v.doos(l, l + 0.08, 0, 0.1, zc, zd, K.HOUT);
  for (let h = 0; h < 4; h++)
    for (let i = 0; i < (h > 2 ? 1 : 2); i++)
      for (let j = 0; j < 2; j++)
        bol(
          v,
          [za + 0.42 + i * 0.76, 0.22 + h * 0.17, zc + 0.38 + j * 0.74 + ((h + i) % 2) * 0.03],
          [0.4, 0.115, 0.37],
          K.ZAK,
          14,
        );
  // bezem en hooivork tegen een spant
  staaf(v, [9.3, 0.05, 6.55], [9.45, 1.6, 7.05], 0.014, K.HOUT);
  v.doos(9.1, 9.5, 0, 0.1, 6.5, 6.58, K.ROOD);
  staaf(v, [10.3, 0.35, 6.75], [10.35, 1.75, 7.1], 0.015, K.HOUT);
  for (const q of [-0.1, -0.035, 0.035, 0.1])
    staaf(v, [10.3 + q, 0.02, 6.62], [10.3 + q * 0.8, 0.36, 6.75], 0.005, K.GALVA);
  // melkbussen
  for (const [l, r, k] of [
    [19.35, -2.95, 1],
    [19.8, -2.6, 0.92],
  ])
    draai(
      v,
      [l, 0, r],
      [
        [0.15 * k, 0],
        [0.16 * k, 0.03],
        [0.16 * k, 0.42 * k],
        [0.1 * k, 0.53 * k],
        [0.1 * k, 0.6 * k],
        [0.12 * k, 0.61 * k],
        [0.12 * k, 0.66 * k],
        [0, 0.68 * k],
      ],
      K.GALVA,
      22,
    );
  // voersilo op poten
  const [sa, sb, sc, sd] = SPUL.silo,
    x = (sa + sb) / 2,
    z = (sc + sd) / 2;
  draai(
    v,
    [x, 0, z],
    [
      [0.16, 0.75],
      [0.17, 0.95],
      [1.28, 2.1],
      [1.28, 4.1],
      [0.35, 4.75],
      [0.3, 4.85],
      [0, 4.86],
    ],
    K.GALVA,
    30,
  );
  for (const y of [2.1, 2.75, 3.4, 4.08]) v.rol([x, y, z], 1, 1.3, 0.02, K.STAAL, 30);
  for (const s of [-1, 1])
    for (const t of [-1, 1])
      staaf(v, [x + s * 1.08, 0, z + t * 1.08], [x + s * 0.88, 2.25, z + t * 0.88], 0.045, K.STAAL);
}

export function schil3d() {
  const v = new Vorm();
  schil(v);
  spanten(v);
  voerhek(v);
  spullen(v);
  return v;
}

/** het hooi voor het hek: een ruwe rug van plukken, met de oorsprong op de vloer */
export function hooirug() {
  const v = new Vorm(),
    { van, tot } = HEK;
  let g = 11;
  const kans = () => (g = (g * 16807) % 2147483647) / 2147483647,
    nl = 90,
    nr = 8,
    o = v.K.length,
    hoog = (l, s) =>
      (0.2 + 0.09 * Math.sin(l * 2.7) + 0.05 * Math.sin(l * 6.1 + s * 3)) * Math.max(0, 1 - (2 * s - 1) ** 2);
  for (let i = 0; i <= nl; i++)
    for (let j = 0; j <= nr; j++) {
      const l = van - 0.4 + ((tot - van + 0.2) * i) / nl,
        s = j / nr;
      v.punt(
        [l, hoog(l, s) + (kans() - 0.5) * 0.03, -2.3 + s * 0.95 + (kans() - 0.5) * 0.05],
        [0, 0.8, (s - 0.5) * 1.2],
        K.HOOI,
      );
      if (i < nl && j < nr) {
        const p = o + i * (nr + 1) + j;
        v.I.push(p, p + 1, p + nr + 1, p + 1, p + nr + 2, p + nr + 1);
      }
    }
  // losse sprieten
  for (let i = 0; i < 1500; i++) {
    const l = van - 0.4 + kans() * (tot - van + 0.2),
      s = kans() ** 0.8 * 1.25 - 0.1,
      y = Math.max(0.005, hoog(l, Math.min(1, Math.max(0, s)))),
      a = kans() * 6.283,
      q = 0.07 + kans() * 0.13,
      h = (kans() - 0.2) * 0.09,
      z = -2.3 + s * 0.95,
      u = [Math.cos(a) * q, h, Math.sin(a) * q],
      w = [-Math.sin(a) * 0.0035, 0, Math.cos(a) * 0.0035],
      n = [0, 1, 0];
    v.I.push(
      v.punt([l - w[0], y, z - w[2]], n, K.HOOI),
      v.punt([l + w[0], y, z + w[2]], n, K.HOOI),
      v.punt([l + u[0], y + Math.max(0, u[1]), z + u[2]], n, K.HOOI),
    );
  }
  return v;
}

/** de schuurpoes, opgerold; de oorsprong ligt onder haar buik en ze kijkt naar -x */
export function poes() {
  const v = new Vorm();
  bol(v, [0.03, 0.085, 0], [0.19, 0.095, 0.125], K.POES, 20);
  bol(v, [0.11, 0.09, 0.02], [0.115, 0.1, 0.12], K.POES, 16);
  bol(v, [-0.17, 0.125, 0.045], [0.066, 0.058, 0.06], K.POES, 16);
  bol(v, [-0.222, 0.108, 0.047], [0.026, 0.021, 0.028], K.POES, 10);
  for (const s of [-1, 1]) {
    // oren
    const z = 0.045 + s * 0.034,
      n = [-0.9, 0.3, s * 0.2];
    v.I.push(
      v.punt([-0.175, 0.168, z - 0.02], n, K.POES),
      v.punt([-0.165, 0.168, z + 0.02], n, K.POES),
      v.punt([-0.158, 0.222, z + s * 0.008], n, K.POES),
    );
    // dichte oogjes
    v.doos(-0.231, -0.226, 0.128, 0.131, z * 1 - 0.011 - 0, z + 0.009, K.OOG);
    bol(v, [-0.14, 0.022, 0.045 + s * 0.045], [0.06, 0.02, 0.022], K.POES, 10);
  }
  v.doos(-0.25, -0.245, 0.111, 0.117, 0.041, 0.053, K.OOG);
  // de staart ligt om haar heen
  for (let i = 0; i < 16; i++) {
    const a = 0.2 + i * 0.13;
    bol(v, [0.03 + Math.cos(a) * 0.2, 0.026, Math.sin(a) * 0.155], [0.03, 0.024, 0.03], K.POES, 8);
  }
  return v;
}
export { POES };
