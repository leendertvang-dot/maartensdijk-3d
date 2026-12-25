// De kamer van het koffiehuisje als vormen: muren met ramen, keuken, tafel, bank en alles wat erop en eraan staat.
// Maten van het huisje: x = naar binnen vanaf de deur, y = omhoog, z = naar rechts. Alles is bedacht.
import { Vorm } from './vorm.js';
import { KAMER, MEUBELS, STOEL, TAFEL } from './koffie.js';

// soorten materiaal, zie de shader in koffiebeeld.js
export const K = {
  MUUR: 0,
  VLOER: 1,
  PLAFOND: 2,
  EIKEN: 3,
  WIT: 4,
  GLAS: 5,
  GROEN: 6,
  STEEN: 7,
  STAAL: 8,
  PORSELEIN: 9,
  KOFFIE: 10,
  ROOM: 11,
  CAKE: 12,
  ROOD: 13,
  BANK: 14,
  KLEED: 15,
  LAMP: 16,
  ZWART: 17,
  SCHILDERIJ: 18,
  KLOK: 19,
  BLAD: 20,
  KOPER: 21,
  GORDIJN: 22,
  TEGEL: 23,
  DEUR: 24,
  JAS: 25,
  GEEL: 26,
  BOEK: 27,
};
/** ramen: [vast vlak (0 = x, 2 = z), plek, kant naar binnen, van, tot, onder, boven] */
export const RAMEN = [
  [2, -KAMER.half, 1, 2.75, 4.75, 0.95, 2.12],
  [0, 0, 1, -2.7, -1.45, 0.95, 2.12],
  [0, 0, 1, 1.45, 2.7, 0.95, 2.12],
  [0, KAMER.diep, -1, -0.05, 1.05, 1.16, 2.12],
];
export const HANGLAMP = [3.85, 1.72, -1.17];

/** ronde vorm om een staande as: profiel = [straal, hoogte] van onder naar boven, met zachte rondingen */
export function draai(v, [x, y, z], profiel, k, n = 24) {
  const m = profiel.length,
    ring = (i) => profiel[Math.max(0, Math.min(m - 1, i))],
    eerste = v.K.length;
  for (let i = 0; i < m; i++) {
    const [a, b] = [ring(i - 1), ring(i + 1)],
      [dr, dy] = [b[0] - a[0], b[1] - a[1]],
      l = Math.hypot(dr, dy) || 1;
    for (let q = 0; q <= n; q++) {
      const h = (q / n) * 2 * Math.PI,
        [c, s] = [Math.cos(h), Math.sin(h)];
      v.punt(
        [x + c * profiel[i][0], y + profiel[i][1], z + s * profiel[i][0]],
        [(c * dy) / l, -dr / l, (s * dy) / l],
        k,
      );
    }
  }
  for (let i = 0; i < m - 1; i++)
    for (let q = 0; q < n; q++) {
      const a = eerste + i * (n + 1) + q,
        b = a + n + 1;
      v.I.push(a, b, b + 1, a, b + 1, a + 1);
    }
}
/** bolletje of ei: halve maten in drie richtingen */
export const bol = (v, [x, y, z], [a, b, c], k, n = 12) => {
  const eerste = v.K.length;
  for (let i = 0; i <= n; i++)
    for (let q = 0; q <= n * 2; q++) {
      const t = (i / n) * Math.PI,
        h = (q / n) * Math.PI,
        d = [Math.sin(t) * Math.cos(h), -Math.cos(t), Math.sin(t) * Math.sin(h)],
        e = [d[0] / a, d[1] / b, d[2] / c],
        l = Math.hypot(...e);
      v.punt(
        [x + d[0] * a, y + d[1] * b, z + d[2] * c],
        e.map((w) => w / l),
        k,
      );
    }
  const w = n * 2 + 1;
  for (let i = 0; i < n; i++)
    for (let q = 0; q < n * 2; q++) {
      const p = eerste + i * w + q;
      v.I.push(p, p + w, p + w + 1, p, p + w + 1, p + 1);
    }
};
/** kussen: een blok met bolle kanten */
function kussen(v, x0, x1, y0, y1, z0, z1, k, bolling = 0.35) {
  const c = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2],
    h = [(x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2],
    n = 12,
    eerste = v.K.length,
    m = (q) => Math.sign(q) * Math.abs(q) ** bolling;
  for (let i = 0; i <= n; i++)
    for (let q = 0; q <= n * 2; q++) {
      const t = (i / n - 0.5) * Math.PI,
        a = (q / n) * Math.PI,
        d = [m(Math.cos(t)) * m(Math.cos(a)), m(Math.sin(t)), m(Math.cos(t)) * m(Math.sin(a))],
        e = d.map((w, j) => (Math.sign(w) * Math.abs(w) ** (2 / bolling - 1)) / h[j]),
        l = Math.hypot(...e) || 1;
      v.punt(
        d.map((w, j) => c[j] + w * h[j]),
        e.map((w) => w / l),
        k,
      );
    }
  const w = n * 2 + 1;
  for (let i = 0; i < n; i++)
    for (let q = 0; q < n * 2; q++) {
      const p = eerste + i * w + q;
      v.I.push(p, p + w, p + w + 1, p, p + w + 1, p + 1);
    }
}

/** punt op een wand: s langs de muur, y omhoog, d de muur in (naar buiten) */
const opWand = ([as, plek, kant]) => {
  const p = (s, y, d) => (as ? [s, y, plek - kant * d] : [plek - kant * d, y, s]);
  return { p, n: as ? [0, 0, kant] : [kant, 0, 0] };
};
/** een wand met gaten: gaten = [van, tot, onder, boven] */
function wand(v, w, van, tot, gaten) {
  const { p, n } = opWand(w),
    ss = [...new Set([van, tot, ...gaten.flatMap((g) => g.slice(0, 2))])].sort((a, b) => a - b);
  for (let i = 0; i < ss.length - 1; i++) {
    const [a, b] = [ss[i], ss[i + 1]],
      g = gaten.find((q) => q[0] <= a && q[1] >= b);
    for (const [y0, y1] of g
      ? [
          [0, g[2]],
          [g[3], KAMER.hoog],
        ]
      : [[0, KAMER.hoog]])
      if (y1 > y0) v.vlak([p(a, y0, 0), p(b, y0, 0), p(b, y1, 0), p(a, y1, 0)], n, K.MUUR);
    // plint
    if (!g || g[2] > 0.2) blok(v, w, a, b, 0, 0.11, -0.018, 0, K.WIT);
  }
}
/** blok tegen een wand, van d0 tot d1 de muur in */
function blok(v, w, s0, s1, y0, y1, d0, d1, k) {
  const { p } = opWand(w),
    [a, b] = [p(s0, y0, d0), p(s1, y1, d1)];
  v.doos(Math.min(a[0], b[0]), Math.max(a[0], b[0]), y0, y1, Math.min(a[2], b[2]), Math.max(a[2], b[2]), k);
}
function raam(v, r) {
  const [, , , a, b, y0, y1] = r,
    { p, n } = opWand(r),
    D = 0.2;
  v.vlak([p(a, y0, D), p(b, y0, D), p(b, y1, D), p(a, y1, D)], n, K.GLAS);
  const lat = (s0, s1, h0, h1, d = 0.05) => blok(v, r, s0, s1, h0, h1, D - d, D + 0.02, K.WIT);
  // de dagkanten van het gat, een vensterbank en het kozijn
  blok(v, r, a - 0.02, a + 0.012, y0, y1, 0, D, K.WIT);
  blok(v, r, b - 0.012, b + 0.02, y0, y1, 0, D, K.WIT);
  blok(v, r, a, b, y1 - 0.012, y1 + 0.02, 0, D, K.WIT);
  blok(v, r, a - 0.07, b + 0.07, y0 - 0.04, y0, -0.07, D, K.EIKEN);
  lat(a, a + 0.055, y0, y1);
  lat(b - 0.055, b, y0, y1);
  lat(a, b, y0, y0 + 0.055);
  lat(a, b, y1 - 0.055, y1);
  lat(a, b, y0 + (y1 - y0) * 0.64 - 0.022, y0 + (y1 - y0) * 0.64 + 0.022);
  const m = Math.round((b - a) / 0.62);
  for (let i = 1; i < m; i++) lat(a + ((b - a) * i) / m - 0.02, a + ((b - a) * i) / m + 0.02, y0, y1, 0.035);
}
/** gordijn: golvende stof van boven tot onder */
function gordijn(v, r, s0, s1, y0, y1) {
  const { p, n } = opWand(r),
    m = 28;
  for (let i = 0; i < m; i++) {
    const s = (q) => s0 + ((s1 - s0) * q) / m,
      g = (q) => -0.075 - 0.028 * Math.sin(q * 1.35) - 0.008 * Math.sin(q * 3.1),
      dn = g(i + 1) - g(i),
      ds = s(i + 1) - s(i),
      l = Math.hypot(dn, ds),
      q = p(0, 0, 0),
      t = p(1, 0, 0).map((w, j) => w - q[j]),
      N = n.map((w, j) => (w * ds + t[j] * dn) / l);
    v.vlak([p(s(i), y0, g(i)), p(s(i + 1), y0, g(i + 1)), p(s(i + 1), y1, g(i + 1)), p(s(i), y1, g(i))], N, K.GORDIJN);
  }
}
function stoel(v, [x, z], kant) {
  // kant = 1: de rugleuning zit aan de lage z
  const rug = z - kant * 0.2;
  v.doos(x - 0.21, x + 0.21, 0.44, 0.475, z - 0.21, z + 0.21, K.EIKEN);
  kussen(v, x - 0.19, x + 0.19, 0.468, 0.505, z - 0.19, z + 0.19, K.BANK);
  for (const s of [-1, 1]) {
    v.doos(
      x + s * 0.19 - 0.018,
      x + s * 0.19 + 0.018,
      0,
      0.44,
      z + kant * 0.19 - 0.018,
      z + kant * 0.19 + 0.018,
      K.EIKEN,
    );
    v.doos(x + s * 0.19 - 0.018, x + s * 0.19 + 0.018, 0, 0.93, rug - 0.018, rug + 0.018, K.EIKEN);
    v.doos(x + s * 0.19 - 0.01, x + s * 0.19 + 0.01, 0.2, 0.23, z - 0.19, z + 0.19, K.EIKEN);
  }
  for (const y of [0.62, 0.74, 0.86]) v.doos(x - 0.19, x + 0.19, y, y + 0.06, rug - 0.009, rug + 0.009, K.EIKEN);
}
function keuken(v) {
  const [x0, x1, z0, z1] = MEUBELS.aanrecht;
  v.doos(x0 + 0.05, x1, 0, 0.09, z0, z1, K.ZWART);
  v.doos(x0 + 0.02, x1, 0.09, 0.86, z0, z1, K.GROEN);
  v.doos(x0 - 0.02, x1, 0.86, 0.9, z0 - 0.01, z1, K.STEEN);
  const n = 6,
    w = (z1 - z0) / n;
  for (let i = 0; i < n; i++) {
    const a = z0 + i * w,
      la = i === 1 || i === 2;
    // deurtjes met een verdiept paneel; de middelste twee zijn laden
    for (const [y0, y1] of la
      ? [
          [0.11, 0.35],
          [0.37, 0.6],
          [0.62, 0.84],
        ]
      : [[0.11, 0.84]]) {
      v.doos(x0, x0 + 0.02, y0, y1, a + 0.008, a + 0.055, K.GROEN);
      v.doos(x0, x0 + 0.02, y0, y1, a + w - 0.055, a + w - 0.008, K.GROEN);
      v.doos(x0, x0 + 0.02, y0, y0 + 0.05, a + 0.055, a + w - 0.055, K.GROEN);
      v.doos(x0, x0 + 0.02, y1 - 0.05, y1, a + 0.055, a + w - 0.055, K.GROEN);
      if (la) v.rol([x0 - 0.018, (y0 + y1) / 2, a + w / 2], 2, 0.006, 0.06, K.KOPER, 8);
      else v.rol([x0 - 0.012, 0.7, a + (i % 2 ? 0.032 : w - 0.032)], 0, 0.014, 0.012, K.KOPER, 12);
    }
  }
  // tegeltjes, bovenkastjes en een plank
  v.vlak(
    [
      [x1 - 0.004, 0.9, z0],
      [x1 - 0.004, 0.9, z1],
      [x1 - 0.004, 1.12, z1],
      [x1 - 0.004, 1.12, z0],
    ],
    [-1, 0, 0],
    K.TEGEL,
  );
  v.vlak(
    [
      [x1 - 0.004, 1.12, 1.16],
      [x1 - 0.004, 1.12, z1],
      [x1 - 0.004, 1.5, z1],
      [x1 - 0.004, 1.5, 1.16],
    ],
    [-1, 0, 0],
    K.TEGEL,
  );
  v.doos(x1 - 0.33, x1, 1.5, 2.2, 1.35, z1, K.GROEN);
  for (let i = 0; i < 4; i++) {
    const a = 1.35 + i * 0.4625;
    for (const [y0, y1, p, q] of [
      [1.51, 2.19, a + 0.006, a + 0.05],
      [1.51, 2.19, a + 0.412, a + 0.456],
      [1.51, 1.56, a + 0.05, a + 0.412],
      [2.14, 2.19, a + 0.05, a + 0.412],
    ])
      v.doos(x1 - 0.35, x1 - 0.33, y0, y1, p, q, K.GROEN);
    v.rol([x1 - 0.362, 1.62, a + (i % 2 ? 0.028 : 0.434)], 0, 0.013, 0.012, K.KOPER, 12);
  }
  // gootsteen met kraan, onder het raam
  v.doos(x0 + 0.1, x1 - 0.12, 0.895, 0.906, -0.02, 0.36, K.STAAL);
  v.doos(x0 + 0.13, x1 - 0.15, 0.9, 0.9075, 0.01, 0.33, K.ZWART);
  v.rol([x1 - 0.08, 1.02, 0.17], 1, 0.012, 0.12, K.STAAL, 10);
  v.rol([x1 - 0.17, 1.14, 0.17], 0, 0.011, 0.1, K.STAAL, 10);
  // koffiezetapparaat, bus en potten
  v.doos(6.02, 6.3, 0.9, 0.93, 0.62, 0.86, K.ZWART);
  v.doos(6.2, 6.3, 0.93, 1.26, 0.62, 0.86, K.ZWART);
  v.doos(6.02, 6.3, 1.18, 1.28, 0.62, 0.86, K.STAAL);
  for (const [z, r, h, k] of [
    [1.5, 0.055, 0.17, K.PORSELEIN],
    [1.65, 0.05, 0.13, K.PORSELEIN],
    [1.79, 0.045, 0.1, K.KOPER],
  ]) {
    draai(
      v,
      [6.24, 0.9, z],
      [
        [0, 0],
        [r * 0.9, 0],
        [r, 0.01],
        [r, h],
        [r * 0.8, h + 0.015],
        [0.01, h + 0.025],
        [0.012, h + 0.045],
        [0, h + 0.05],
      ],
      k,
    );
  }
  v.doos(6.05, 6.35, 0.9, 0.925, 2.2, 2.6, K.EIKEN);
  kussen(v, 6.1, 6.3, 0.925, 1.03, 2.24, 2.56, K.CAKE, 0.6);
  // koelkast
  const [a, b, c, d] = MEUBELS.koelkast;
  v.doos(a + 0.04, b, 0.03, 1.78, c, d, K.WIT);
  v.doos(a, a + 0.035, 0.05, 0.62, c + 0.005, d - 0.005, K.WIT);
  v.doos(a, a + 0.035, 0.635, 1.775, c + 0.005, d - 0.005, K.WIT);
  v.rol([a - 0.03, 0.95, d - 0.07], 1, 0.009, 0.16, K.STAAL, 8);
  v.rol([a - 0.03, 0.5, d - 0.07], 1, 0.009, 0.08, K.STAAL, 8);
}
function zithoek(v) {
  const [x0, x1, z0, z1] = MEUBELS.bank;
  v.doos(x0 + 0.05, x1 - 0.05, 0.12, 0.3, z0 + 0.06, z1 - 0.05, K.BANK);
  for (const x of [x0 + 0.1, x1 - 0.1])
    for (const z of [z0 + 0.12, z1 - 0.12]) v.rol([x, 0.06, z], 1, 0.022, 0.06, K.EIKEN, 10);
  const m = (x0 + x1) / 2;
  for (const [a, b] of [
    [x0 + 0.17, m],
    [m, x1 - 0.17],
  ]) {
    kussen(v, a + 0.005, b - 0.005, 0.28, 0.46, z0, z1 - 0.2, K.BANK, 0.28);
    kussen(v, a + 0.005, b - 0.005, 0.42, 0.88, z1 - 0.32, z1 - 0.08, K.BANK, 0.34);
  }
  for (const s of [x0, x1 - 0.19]) kussen(v, s, s + 0.19, 0.12, 0.62, z0 + 0.02, z1 - 0.04, K.BANK, 0.3);
  kussen(v, x0 + 0.24, x0 + 0.62, 0.45, 0.8, z1 - 0.46, z1 - 0.3, K.GEEL, 0.5);
  kussen(v, x1 - 0.6, x1 - 0.24, 0.45, 0.79, z1 - 0.46, z1 - 0.31, K.ROOD, 0.5);
  v.doos(1.75, 4.35, 0.004, 0.014, 0.75, 2.35, K.KLEED);
  // schilderij en klok boven de bank
  const w = [2, KAMER.half, -1];
  blok(v, w, 2.35, 3.75, 1.28, 2.08, -0.03, 0, K.EIKEN);
  blok(v, w, 2.42, 3.68, 1.35, 2.01, -0.033, -0.028, K.SCHILDERIJ);
  v.rol([4.72, 1.78, KAMER.half - 0.02], 2, 0.165, 0.02, K.EIKEN, 36);
  v.rol([4.72, 1.78, KAMER.half - 0.034], 2, 0.145, 0.008, K.KLOK, 36);
  // staande lamp in de hoek
  v.rol([4.5, 0.01, 2.85], 1, 0.13, 0.012, K.ZWART, 24);
  v.rol([4.5, 0.75, 2.85], 1, 0.011, 0.75, K.ZWART, 8);
  draai(
    v,
    [4.5, 1.4, 2.85],
    [
      [0.19, 0],
      [0.13, 0.24],
    ],
    K.LAMP,
    28,
  );
}
function bijDeur(v) {
  // kast met boeken en een vaas, een kapstok en een deurmat
  const [x0, x1, z0, z1] = MEUBELS.kast;
  v.doos(x0, x1, 0, 0.03, z0, z1, K.EIKEN);
  for (const x of [x0, x1 - 0.025]) v.doos(x, x + 0.025, 0, 1.9, z0, z1, K.EIKEN);
  v.doos(x0, x1, 0, 1.9, z1 - 0.012, z1, K.EIKEN);
  let q = 3;
  const toeval = () => (q = (q * 16807) % 2147483647) / 2147483647;
  for (const y of [0.03, 0.42, 0.8, 1.17, 1.53, 1.88]) {
    v.doos(x0, x1, y - 0.022, y, z0, z1, K.EIKEN);
    if (y > 1.6) continue;
    for (let x = x0 + 0.04; x < x1 - 0.12 - toeval() * 0.3;) {
      const d = 0.018 + toeval() * 0.028,
        h = 0.2 + toeval() * 0.09;
      v.doos(x, x + d - 0.002, y, y + h, z0 + 0.03 + toeval() * 0.03, z1 - 0.08, K.BOEK);
      x += d;
    }
  }
  bol(v, [x0 + 0.3, 2.0, (z0 + z1) / 2], [0.1, 0.12, 0.1], K.PORSELEIN);
  const w = [0, 0, 1];
  blok(v, w, -1.35, -0.72, 1.7, 1.78, -0.02, 0, K.EIKEN);
  for (let i = 0; i < 4; i++) v.rol([0.05, 1.72, -1.27 + i * 0.16], 0, 0.009, 0.04, K.KOPER, 8);
  kussen(v, 0.03, 0.17, 0.85, 1.7, -1.36, -1.1, K.JAS, 0.5);
  kussen(v, 0.03, 0.16, 0.95, 1.7, -1.02, -0.8, K.GEEL, 0.5);
  v.doos(0.12, 0.72, 0.003, 0.02, -0.45, 0.45, K.JAS);
  // de voordeur van binnen, met kozijn en klink
  blok(v, w, -0.5, 0.5, 0, 2.1, 0.02, 0.07, K.DEUR);
  for (const s of [-1, 1]) blok(v, w, s * 0.54 - 0.045, s * 0.54 + 0.045, 0, 2.18, -0.025, 0.08, K.WIT);
  blok(v, w, -0.585, 0.585, 2.1, 2.19, -0.025, 0.08, K.WIT);
  v.rol([0.02, 1.02, 0.4], 0, 0.01, 0.035, K.KOPER, 8);
  v.rol([0.05, 1.02, 0.35], 2, 0.009, 0.06, K.KOPER, 8);
}
function eettafel(v) {
  const [x0, x1, z0, z1] = MEUBELS.tafel,
    y = TAFEL.hoog;
  v.doos(x0, x1, y - 0.035, y, z0, z1, K.EIKEN);
  v.doos(x0 + 0.08, x1 - 0.08, y - 0.12, y - 0.035, z0 + 0.08, z1 - 0.08, K.EIKEN);
  for (const x of [x0 + 0.08, x1 - 0.08])
    for (const z of [z0 + 0.08, z1 - 0.08]) v.doos(x - 0.035, x + 0.035, 0, y - 0.04, z - 0.035, z + 0.035, K.EIKEN);
  stoel(v, STOEL.jij, 1);
  stoel(v, STOEL.gast, -1);
  stoel(v, [3.32, STOEL.gast[1] + 0.02], -1);
  // melk, suiker en een vaas met tulpen
  draai(
    v,
    [3.32, y, -1.02],
    [
      [0, 0],
      [0.03, 0],
      [0.036, 0.02],
      [0.026, 0.06],
      [0.03, 0.08],
    ],
    K.PORSELEIN,
  );
  draai(
    v,
    [3.24, y, -1.14],
    [
      [0, 0],
      [0.035, 0],
      [0.042, 0.025],
      [0.036, 0.05],
      [0.012, 0.06],
      [0.01, 0.075],
      [0, 0.077],
    ],
    K.PORSELEIN,
  );
  const vx = 3.22,
    vz = -0.86;
  draai(
    v,
    [vx, y, vz],
    [
      [0, 0],
      [0.045, 0],
      [0.056, 0.06],
      [0.03, 0.14],
      [0.04, 0.17],
    ],
    K.PORSELEIN,
  );
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9,
      r = 0.035 + (i % 3) * 0.028,
      t = [vx + Math.cos(a) * r * 1.8, y + 0.31 + (i % 2) * 0.04, vz + Math.sin(a) * r * 1.8],
      b = [vx + Math.cos(a) * 0.012, y + 0.13, vz + Math.sin(a) * 0.012],
      m = t.map((q, j) => (q + b[j]) / 2),
      h = t.map((q, j) => (q - b[j]) / 2);
    v.blok(m, [0.003, 0, 0], h, [0, 0, 0.003], K.BLAD);
    v.blok(
      [m[0], m[1] - 0.03, m[2]],
      [Math.cos(a) * 0.02, 0.05, Math.sin(a) * 0.02],
      [-Math.sin(a) * 0.011, 0, Math.cos(a) * 0.011],
      [0.001, 0.001, 0],
      K.BLAD,
    );
    bol(v, t, [0.021, 0.03, 0.021], i % 3 ? K.ROOD : K.GEEL, 8);
  }
  // hanglamp
  const [lx, ly, lz] = HANGLAMP;
  v.rol([lx, (ly + KAMER.hoog) / 2 + 0.08, lz], 1, 0.004, (KAMER.hoog - ly) / 2 - 0.08, K.ZWART, 6);
  draai(
    v,
    [lx, ly, lz],
    [
      [0.2, 0],
      [0.17, 0.06],
      [0.09, 0.13],
      [0.03, 0.16],
      [0, 0.165],
    ],
    K.GROEN,
    32,
  );
  bol(v, [lx, ly + 0.05, lz], [0.045, 0.05, 0.045], K.LAMP, 10);
}
/** alles wat niet beweegt */
export function kamer() {
  const v = new Vorm(),
    { diep, half, hoog } = KAMER,
    gat = (i) => RAMEN[i].slice(3);
  v.vlak(
    [
      [-0.4, 0, -half],
      [diep, 0, -half],
      [diep, 0, half],
      [-0.4, 0, half],
    ],
    [0, 1, 0],
    K.VLOER,
  );
  v.vlak(
    [
      [0, hoog, -half],
      [diep, hoog, -half],
      [diep, hoog, half],
      [0, hoog, half],
    ],
    [0, -1, 0],
    K.PLAFOND,
  );
  for (let x = 0.75; x < diep; x += 1.2) v.doos(x - 0.06, x + 0.06, hoog - 0.14, hoog, -half, half, K.EIKEN);
  wand(v, RAMEN[0], 0, diep, [gat(0)]);
  wand(v, [2, half, -1], 0, diep, []);
  wand(v, RAMEN[1], -half, half, [gat(1), [-0.5, 0.5, 0, 2.1], gat(2)]);
  wand(v, RAMEN[3], -half, half, [gat(3)]);
  for (const r of RAMEN) raam(v, r);
  for (const [i, a, b] of [
    [0, 2.45, 2.85],
    [0, 4.65, 5.05],
    [1, -2.95, -2.6],
    [1, -1.55, -1.42],
    [2, 1.42, 1.55],
    [2, 2.6, 2.95],
  ])
    gordijn(v, RAMEN[i], a, b, i ? 0.86 : 0.03, 2.28);
  v.rol([3.75, 2.29, -half + 0.075], 0, 0.012, 1.4, K.KOPER, 10);
  for (const s of [-2.18, 2.18]) v.rol([0.075, 2.29, s], 2, 0.012, 0.85, K.KOPER, 10);
  // plantje in de vensterbank
  draai(
    v,
    [0.02, 0.95, 2.05],
    [
      [0, 0],
      [0.05, 0],
      [0.07, 0.11],
      [0.075, 0.115],
      [0.06, 0.11],
      [0, 0.1],
    ],
    K.KOPER,
  );
  for (let i = 0; i < 16; i++) {
    const a = i * 2.4,
      h = 0.09 + (i % 5) * 0.035,
      r = 0.05 + (i % 4) * 0.02;
    v.blok(
      [0.02 + (Math.cos(a) * r) / 2, 1.05 + h / 2, 2.05 + (Math.sin(a) * r) / 2],
      [(Math.cos(a) * r) / 2, h / 2, (Math.sin(a) * r) / 2],
      [-Math.sin(a) * 0.017, 0, Math.cos(a) * 0.017],
      [0.001, 0.001, 0],
      K.BLAD,
    );
  }
  keuken(v);
  zithoek(v);
  bijDeur(v);
  eettafel(v);
  return v;
}

/** losse dingen, elk rond zijn eigen nulpunt: kopje, koffie, bord, drie stukken gebak, kan en vork */
export function dingen() {
  const maak = (f) => {
    const v = new Vorm();
    f(v);
    return v;
  };
  const oor = (v, x, y, r, k, d = 0.0045) => {
    for (let i = 0; i < 9; i++) {
      const a = -1.35 + i * 0.3375,
        b = a + 0.3375,
        p = [x + Math.cos(a) * r, y + Math.sin(a) * r],
        q = [x + Math.cos(b) * r, y + Math.sin(b) * r];
      v.blok(
        [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, 0],
        [(q[0] - p[0]) / 1.9, (q[1] - p[1]) / 1.9, 0],
        [-Math.sin(a - 1.57) * d, Math.cos(a - 1.57) * d, 0],
        [0, 0, d],
        k,
      );
    }
  };
  const schotel = (r) => [
    [0, 0.004],
    [r * 0.55, 0.003],
    [r * 0.62, 0.006],
    [r, 0.016],
    [r, 0.018],
    [r * 0.6, 0.01],
    [0, 0.008],
  ];
  return {
    schotel: maak((v) => draai(v, [0, 0, 0], schotel(0.075), K.PORSELEIN, 32)),
    kop: maak((v) => {
      draai(
        v,
        [0, 0, 0],
        [
          [0, 0.003],
          [0.024, 0],
          [0.026, 0.006],
          [0.036, 0.024],
          [0.041, 0.05],
          [0.042, 0.066],
          [0.04, 0.067],
          [0.038, 0.05],
          [0.033, 0.026],
          [0.022, 0.01],
          [0, 0.008],
        ],
        K.PORSELEIN,
        32,
      );
      // het oor wijst naar rechts voor wie eraan zit
      const o = new Vorm();
      oor(o, 0.043, 0.036, 0.018, K.PORSELEIN);
      const n = v.K.length;
      for (let i = 0; i < o.K.length; i++)
        v.punt(
          [-o.P[i * 3], o.P[i * 3 + 1], -o.P[i * 3 + 2]],
          [-o.N[i * 3], o.N[i * 3 + 1], -o.N[i * 3 + 2]],
          K.PORSELEIN,
        );
      v.I.push(...o.I.map((i) => i + n));
    }),
    koffie: maak((v) => v.rol([0, 0, 0], 1, 1, 0.0005, K.KOFFIE, 28)),
    bord: maak((v) => draai(v, [0, 0, 0], schotel(0.098), K.PORSELEIN, 36)),
    ...Object.fromEntries(
      [0, 1, 2].map((i) => [
        'gebak' + i,
        maak((v) => {
          const x = -0.052 + i * 0.035,
            b = x + 0.034;
          v.doos(x, b, 0.012, 0.026, -0.028, 0.028, K.CAKE);
          v.doos(x, b, 0.026, 0.033, -0.0275, 0.0275, K.ROOM);
          v.doos(x, b, 0.033, 0.035, -0.028, 0.028, K.ROOD);
          v.doos(x, b, 0.035, 0.049, -0.028, 0.028, K.CAKE);
          v.doos(x, b, 0.049, 0.055, -0.0285, 0.0285, K.ROOM);
          // toefjes slagroom, met op het achterste een aardbei
          for (const z of [-0.014, 0.014])
            draai(
              v,
              [x + 0.017, 0.054, z],
              [
                [0, 0],
                [0.014, 0.001],
                [0.0145, 0.006],
                [0.011, 0.008],
                [0.0115, 0.012],
                [0.007, 0.015],
                [0.0065, 0.018],
                [0, 0.025],
              ],
              K.ROOM,
              16,
            );
          if (i === 1) bol(v, [x + 0.017, 0.083, 0], [0.013, 0.016, 0.013], K.ROOD, 10);
        }),
      ]),
    ),
    kan: maak((v) => {
      draai(
        v,
        [0, 0, 0],
        [
          [0, 0],
          [0.06, 0],
          [0.068, 0.012],
          [0.07, 0.06],
          [0.055, 0.13],
          [0.043, 0.165],
          [0.048, 0.18],
          [0.044, 0.186],
          [0.02, 0.2],
          [0.008, 0.204],
          [0.011, 0.215],
          [0, 0.222],
        ],
        K.ROOD,
        32,
      );
      // tuit naar voren, oor naar achteren
      for (let i = 0; i < 6; i++) {
        const a = i / 6,
          b = (i + 1) / 6,
          p = (k) => [0.06 + k * 0.075, 0.075 + 0.1 * k ** 1.5],
          [m, n] = [p(a), p(b)],
          d = 0.016 - a * 0.007;
        v.blok(
          [(m[0] + n[0]) / 2, (m[1] + n[1]) / 2, 0],
          [(n[0] - m[0]) / 1.8, (n[1] - m[1]) / 1.8, 0],
          [-d * 0.6, d * 0.7, 0],
          [0, 0, d],
          K.ROOD,
        );
      }
      const o = new Vorm();
      oor(o, 0.055, 0.1, 0.05, K.ROOD, 0.007);
      const n = v.K.length;
      for (let i = 0; i < o.K.length; i++)
        v.punt([-o.P[i * 3], o.P[i * 3 + 1], -o.P[i * 3 + 2]], [-o.N[i * 3], o.N[i * 3 + 1], -o.N[i * 3 + 2]], K.ROOD);
      v.I.push(...o.I.map((i) => i + n));
    }),
    straal: maak((v) => v.rol([0, -0.5, 0], 1, 1, 0.5, K.KOFFIE, 8)),
    vork: maak((v) => {
      v.blok([0, 0, 0.075], [0.0035, 0, 0], [0, 0.0012, 0], [0, 0, 0.055], K.STAAL);
      v.blok([0, 0, 0.014], [0.009, 0, 0], [0, 0.001, 0], [0, 0, 0.008], K.STAAL);
      for (const s of [-1, 0, 1]) v.blok([s * 0.007, 0, -0.008], [0.0015, 0, 0], [0, 0.001, 0], [0, 0, 0.016], K.STAAL);
    }),
    hap: maak((v) => {
      v.doos(-0.012, 0.012, 0.001, 0.013, -0.022, 0.002, K.CAKE);
      draai(
        v,
        [0, 0.013, -0.01],
        [
          [0.011, 0],
          [0.0115, 0.004],
          [0.008, 0.007],
          [0.0075, 0.01],
          [0, 0.017],
        ],
        K.ROOM,
        14,
      );
    }),
  };
}
