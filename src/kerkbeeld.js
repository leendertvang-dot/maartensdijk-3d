// De Dorpskerk van binnen in beeld: muren, gewelf, ramen, banken, preekstoel, koorhek en orgel.
// Alles staat in maten van de kerk: x = naar binnen vanaf de deur, y = omhoog, z = naar rechts.
import * as T from 'three';
import { KOP, LICHT } from './glsl.js';
import { Vorm } from './vorm.js';
import { BANKEN, DEUR, MAAT, ORGEL, PREEK } from './kerk.js';
import { zwart } from './orgel.js';

// soorten materiaal, zie de shader
const PLEISTER = 0,
  GEWELF = 1,
  VLOER = 2,
  EIKEN = 3,
  GLAS = 4,
  STEEN = 5,
  KAST = 6,
  PIJP = 7,
  KOPER = 8,
  LICHTJE = 9,
  WIT = 10,
  ZWART = 11,
  DEURHOUT = 12;

/** licht dat binnenvalt: midden van elk raam en waar het heen kijkt */
const ramen = [],
  lampen = [
    [7.4, 3.5, 0],
    [12.9, 3.5, 0],
    [21.2, 3.4, 0],
  ];

/** spitsboog als lijst punten (s, y), van linksonder via de top naar rechtsonder */
function boog(b, y0, hoog, n = 7) {
  const h = b / 2,
    ys = y0 + hoog - b * 0.866,
    l = [[-h, y0]];
  for (let i = 0; i <= n; i++) {
    const a = ((i / n) * Math.PI) / 3;
    l.push([h - b * Math.cos(a), ys + b * Math.sin(a)]);
  }
  return [...l, ...l.map(([s, y]) => [-s, y]).reverse()];
}
/** raam op een wand: c = [x, z] van het midden, n = [nx, nz] naar binnen */
function raam(v, c, n, b, y0, hoog) {
  const t = [-n[1], n[0]],
    p = (s, y, o) => [c[0] + t[0] * s + n[0] * o, y, c[1] + t[1] * s + n[1] * o],
    N = [n[0], 0, n[1]],
    l = boog(b, y0, hoog),
    m = v.punt(p(0, y0 + hoog * 0.4, 0.02), N, GLAS),
    k = l.map(([s, y]) => v.punt(p(s, y, 0.02), N, GLAS));
  k.forEach((a, i) => v.I.push(m, a, k[(i + 1) % k.length]));
  // stenen omlijsting, en een harnas van stijlen in het glas
  const f = 1 + 0.36 / b,
    rand = l.map(([s, y]) => [s * f, y0 + (y - y0) * (1 + 0.16 / hoog)]);
  for (let i = 0; i < l.length - 1; i++) {
    const [a, d, e, g] = [l[i], l[i + 1], rand[i + 1], rand[i]];
    v.vlak([p(...a, 0.07), p(...d, 0.07), p(...e, 0.07), p(...g, 0.07)], N, STEEN);
    const s = [d[1] - a[1], a[0] - d[0]],
      q = Math.hypot(...s) || 1;
    v.vlak(
      [p(...a, 0.02), p(...d, 0.02), p(...d, 0.07), p(...a, 0.07)],
      [(t[0] * s[0]) / q, s[1] / q, (t[1] * s[0]) / q],
      STEEN,
    );
  }
  const staaf = (s, w, ya, yb, o = 0.05) =>
    v.blok(
      p(s, (ya + yb) / 2, o),
      [t[0] * w, 0, t[1] * w],
      [0, (yb - ya) / 2, 0],
      [n[0] * 0.03, 0, n[1] * 0.03],
      STEEN,
    );
  staaf(0, 0.045, y0, y0 + hoog - 0.05);
  staaf(0, b / 2 + 0.24, y0 - 0.14, y0, 0.09);
  ramen.push([...p(0, y0 + hoog * 0.45, 0.1), n[0], n[1], b * hoog]);
}
/** gewelf als spitsboog tussen twee wanden; geeft de hoogte bij elke z */
const gewelf = (h, y0, top) => (z) => {
  // twee cirkelbogen die elkaar in de nok raken
  const d = top - y0,
    r = (h * h + d * d) / (2 * h),
    q = Math.abs(z) + r - h;
  return y0 + Math.sqrt(Math.max(0, r * r - q * q));
};
function kap(v, x0, x1, h, y0, top) {
  const f = gewelf(h, y0, top),
    n = 9,
    lijn = (s) => Array.from({ length: n + 1 }, (_, i) => h * (1 - Math.sin((i / n) * Math.PI * 0.5) ** 1.15) * s);
  for (const s of [-1, 1]) {
    const z = lijn(s),
      no = (q) => {
        const e = 0.01,
          a = Math.min(Math.abs(q), h - 2 * e),
          k = (f(a + e) - f(Math.max(0, a - e))) / (a > e ? 2 * e : e + a),
          l = Math.hypot(k, 1);
        return [0, -1 / l, (k / l) * s];
      };
    for (let i = 0; i < n; i++) {
      const [a, b] = [z[i], z[i + 1]],
        [na, nb] = [no(a), no(b)],
        k = [
          v.punt([x0, f(a), a], na, GEWELF),
          v.punt([x1, f(a), a], na, GEWELF),
          v.punt([x1, f(b), b], nb, GEWELF),
          v.punt([x0, f(b), b], nb, GEWELF),
        ];
      v.I.push(k[0], k[1], k[2], k[0], k[2], k[3]);
    }
    // houten ribben onder het gewelf
    for (let x = x0 + 0.12; x < x1; x += (x1 - x0 - 0.24) / Math.round((x1 - x0) / 2.4))
      for (let i = 0; i < n; i++) {
        const a = [f(z[i]), z[i]],
          b = [f(z[i + 1]), z[i + 1]],
          m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2],
          d = [(b[0] - a[0]) / 2, (b[1] - a[1]) / 2],
          l = Math.hypot(...d);
        v.blok(
          [x, m[0], m[1]],
          [0.08, 0, 0],
          [0, d[0] * 1.04, d[1] * 1.04],
          [0, (-d[1] / l) * 0.1, (d[0] / l) * 0.1],
          EIKEN,
        );
      }
  }
  return f;
}
/** dwarsmuur op x, met opening; s = kant waar hij heen kijkt */
function dwars(v, x, s, h, top, open = 0, boven = () => 0, soort = PLEISTER) {
  const n = 48,
    d = [-h, -open, open, h],
    zs = [...new Set([...d, ...Array.from({ length: n + 1 }, (_, i) => -h + (2 * h * i) / n)])].sort((a, b) => a - b);
  for (let i = 0; i < zs.length - 1; i++) {
    const [a, b] = [zs[i], zs[i + 1]],
      in_ = open && Math.abs((a + b) / 2) < open,
      y = (z) => (in_ ? boven(Math.min(open, Math.abs(z))) : 0);
    v.vlak(
      [
        [x, y(a), a],
        [x, y(b), b],
        [x, Math.max(top(b), y(b)), b],
        [x, Math.max(top(a), y(a)), a],
      ],
      [s, 0, 0],
      soort,
    );
  }
}
/** de dikte van een opening in een dwarsmuur */
function dag(v, x0, x1, open, boven, k = STEEN) {
  const zs = Array.from({ length: 17 }, (_, i) => -open + (open * i) / 8);
  for (const s of [-1, 1])
    v.vlak(
      [
        [x0, 0, s * open],
        [x1, 0, s * open],
        [x1, boven(open), s * open],
        [x0, boven(open), s * open],
      ],
      [0, 0, -s],
      k,
    );
  for (let i = 0; i < 16; i++) {
    const [a, b] = [zs[i], zs[i + 1]],
      [p, q] = [boven(Math.abs(a)), boven(Math.abs(b))],
      l = Math.hypot(b - a, q - p);
    v.vlak(
      [
        [x0, p, a],
        [x1, p, a],
        [x1, q, b],
        [x0, q, b],
      ],
      [0, -(b - a) / l, (q - p) / l],
      k,
    );
  }
}
const wand = (v, x0, x1, z, y0, y1, s, k = PLEISTER) =>
  v.vlak(
    [
      [x0, y0, z],
      [x1, y0, z],
      [x1, y1, z],
      [x0, y1, z],
    ],
    [0, 0, s],
    k,
  );
const plat = (v, x0, x1, z0, z1, y, s, k) =>
  v.vlak(
    [
      [x0, y, z0],
      [x1, y, z0],
      [x1, y, z1],
      [x0, y, z1],
    ],
    [0, s, 0],
    k,
  );

function gebouw(v) {
  const { hal, schip, arm, koor, doorgang } = MAAT,
    H = 5.2,
    A = 4.7;
  // torenhal
  plat(v, -0.4, hal[1], -hal[2], hal[2], 0, 1, VLOER);
  plat(v, -0.4, hal[1], -hal[2], hal[2], 4.3, -1, GEWELF);
  for (let x = 0.5; x < 4.4; x += 0.95) v.doos(x - 0.08, x + 0.08, 4.1, 4.3, -hal[2], hal[2], EIKEN);
  for (const s of [-1, 1]) wand(v, 0, hal[1], s * hal[2], 0, 4.3, -s);
  dwars(v, 0, 1, hal[2], () => 4.3);
  v.doos(-0.05, 0.07, 0, 2.75, -0.85, 0.85, DEURHOUT);
  for (const s of [-1, 1]) v.doos(0, 0.12, 0, 2.9, s * 0.95 - 0.1, s * 0.95 + 0.1, STEEN);
  v.doos(0, 0.12, 2.75, 2.95, -1.05, 1.05, STEEN);
  v.rol([0.12, 1.15, -0.12], 0, 0.045, 0.05, KOPER, 10);
  // het deurtje naar de trap van de toren
  v.doos(1.98, 2.82, 0, 1.95, hal[2] - 0.05, hal[2], EIKEN);
  for (const y of [0.25, 1.6]) v.doos(2.2, 2.82, y, y + 0.07, hal[2] - 0.06, hal[2], KOPER);
  for (const x of [1.92, 2.88]) v.doos(x - 0.07, x + 0.07, 0, 2.02, hal[2] - 0.09, hal[2], STEEN);
  v.doos(1.85, 2.95, 1.95, 2.1, hal[2] - 0.09, hal[2], STEEN);
  v.rol([2.12, 1.02, hal[2] - 0.08], 2, 0.035, 0.03, KOPER, 10);
  // van de hal naar het schip
  const poort = gewelf(doorgang, 2.1, 3.5);
  dwars(v, hal[1] - 0.3, -1, hal[2], () => 4.3, doorgang, poort);
  dag(v, hal[1] - 0.3, schip[0], doorgang, poort);
  // schip met een houten tongewelf en trekbalken
  plat(v, hal[1] - 0.4, schip[1], -schip[2], schip[2], 0, 1, VLOER);
  const f = kap(v, schip[0], schip[1], schip[2], H, 9.4);
  dwars(v, schip[0], 1, schip[2], f, doorgang, poort);
  for (const s of [-1, 1]) {
    const z = s * schip[2];
    wand(v, schip[0], arm[0], z, 0, H, -s);
    wand(v, arm[1], schip[1], z, 0, H, -s);
    wand(v, arm[0], arm[1], z, A, H, -s);
    v.doos(schip[0], schip[1], H - 0.16, H + 0.04, z - 0.09, z + 0.09, EIKEN);
    for (const x of [6.3, 9, 11.7]) raam(v, [x, z], [0, -s], 1.25, 1.75, 2.95);
    // dwarsarm
    plat(v, arm[0], arm[1], z, s * arm[2], 0, 1, VLOER);
    plat(v, arm[0], arm[1], z, s * arm[2], A, -1, GEWELF);
    for (let x = arm[0] + 0.7; x < arm[1]; x += 0.94)
      v.doos(x - 0.06, x + 0.06, A - 0.15, A, Math.min(z, s * arm[2]), Math.max(z, s * arm[2]), EIKEN);
    wand(v, arm[0], arm[1], s * arm[2], 0, A, -s);
    for (const [x, n] of [
      [arm[0], 1],
      [arm[1], -1],
    ])
      v.vlak(
        [
          [x, 0, z],
          [x, 0, s * arm[2]],
          [x, A, s * arm[2]],
          [x, A, z],
        ],
        [n, 0, 0],
        PLEISTER,
      );
    raam(v, [(arm[0] + arm[1]) / 2, s * arm[2]], [0, -s], 2, 1.3, 3.1);
    // koor
    wand(v, koor[0], koor[1], s * koor[2], 0, 4.7, -s);
    for (const x of [20.4, 22.3]) raam(v, [x, s * koor[2]], [0, -s], 1, 1.6, 2.8);
    v.doos(koor[0] + 0.4, koor[1], 4.56, 4.72, s * koor[2] - 0.08, s * koor[2] + 0.08, EIKEN);
  }
  for (const x of [8.9, 13.2, 17.4]) v.doos(x - 0.13, x + 0.13, H, H + 0.3, -schip[2], schip[2], EIKEN);
  const spits = gewelf(2.75, 3.7, 7.1);
  dwars(v, schip[1], -1, schip[2], f, 2.75, spits);
  dag(v, schip[1], koor[0] + 0.45, 2.75, spits);
  plat(v, schip[1], koor[1], -koor[2], koor[2], 0, 1, VLOER);
  const g = kap(v, koor[0] + 0.45, koor[1], koor[2], 4.7, 7.6);
  dwars(v, koor[0] + 0.45, 1, koor[2], g, 2.75, spits);
  dwars(v, koor[1], -1, koor[2], g);
}

function inrichting(v) {
  const B = BANKEN;
  for (let x = B.van; x <= B.tot; x += B.stap)
    for (const s of [-1, 1]) {
      const [a, b] = s > 0 ? [B.r0, B.r1] : [-B.r1, -B.r0];
      v.doos(x, x + 0.4, 0.43, 0.47, a, b, EIKEN);
      v.blok([x - 0.03, 0.55, (a + b) / 2], [0.02, 0, 0], [-0.05, 0.43, 0], [0, 0, (b - a) / 2], EIKEN);
      v.doos(x - 0.16, x + 0.02, 0.92, 0.95, a, b, EIKEN);
      for (const z of [a, b]) {
        v.doos(x - 0.1, x + 0.42, 0, 0.62, z - 0.03, z + 0.03, EIKEN);
        v.doos(x - 0.12, x + 0.06, 0.62, 1.04, z - 0.03, z + 0.03, EIKEN);
      }
    }
  // preekstoel: zes hoeken op een voet, met een klankbord erboven
  const { l, r, straal } = PREEK,
    zes = (y0, y1, a, b, k) => {
      for (let i = 0; i < 6; i++) {
        const p = (j, q) => [l + Math.cos((j * Math.PI) / 3) * q, r + Math.sin((j * Math.PI) / 3) * q],
          [c, d, e, g] = [p(i, a), p(i + 1, a), p(i + 1, b), p(i, b)],
          h = ((i + 0.5) * Math.PI) / 3;
        v.vlak(
          [
            [c[0], y0, c[1]],
            [d[0], y0, d[1]],
            [e[0], y1, e[1]],
            [g[0], y1, g[1]],
          ],
          [Math.cos(h), 0, Math.sin(h)],
          k,
        );
        v.I.push(
          v.punt([l, y1, r], [0, 1, 0], k),
          v.punt([g[0], y1, g[1]], [0, 1, 0], k),
          v.punt([e[0], y1, e[1]], [0, 1, 0], k),
          v.punt([l, y0, r], [0, -1, 0], k),
          v.punt([c[0], y0, c[1]], [0, -1, 0], k),
          v.punt([d[0], y0, d[1]], [0, -1, 0], k),
        );
      }
    };
  zes(0, 0.12, 0.5, 0.5, EIKEN);
  zes(0.12, 0.8, 0.16, 0.2, EIKEN);
  zes(0.8, 1.15, 0.2, straal, EIKEN);
  zes(1.15, 1.25, straal + 0.05, straal + 0.05, EIKEN);
  zes(1.25, 2.15, straal, straal, KAST);
  zes(2.15, 2.27, straal + 0.08, straal + 0.08, EIKEN);
  zes(3.75, 3.9, straal + 0.22, straal + 0.22, EIKEN);
  zes(3.9, 4.3, straal + 0.1, 0.08, KAST);
  v.rol([l, 4.38, r], 1, 0.09, 0.09, KOPER, 10);
  v.doos(l + 0.3, l + 0.42, 2.27, 3.75, r - 0.5, r + 0.5, KAST); // rugschot
  for (let i = 0; i < 7; i++)
    v.doos(l + 0.62 - i * 0.02, l + 0.9, 0, 0.2 * (i + 1), r - 1.05 + i * 0.1, r - 0.95 + i * 0.1, EIKEN);
  // koorhek met gedraaide spijlen, open in het midden
  const [hx, ho] = MAAT.hek;
  for (const s of [-1, 1]) {
    const [a, b] = s > 0 ? [ho, 2.75] : [-2.75, -ho];
    v.doos(hx - 0.07, hx + 0.07, 0, 0.2, a, b, EIKEN);
    v.doos(hx - 0.09, hx + 0.09, 1.14, 1.24, a, b, EIKEN);
    v.doos(hx - 0.08, hx + 0.08, 0, 1.36, s * ho - 0.08, s * ho + 0.08, EIKEN);
    v.rol([hx, 1.42, s * ho], 1, 0.07, 0.06, KOPER, 10);
    for (let z = a + 0.18; z < b - 0.05; z += 0.17) {
      v.rol([hx, 0.67, z], 1, 0.022, 0.48, EIKEN, 6);
      v.rol([hx, 0.62, z], 1, 0.036, 0.13, EIKEN, 6);
    }
  }
  // koperen kronen met kaarsen
  for (const [x, y, z] of lampen) {
    v.rol([x, (y + 8.6) / 2, z], 1, 0.012, (8.6 - y) / 2, KOPER, 5);
    v.rol([x, y - 0.1, z], 1, 0.13, 0.09, KOPER, 12);
    v.rol([x, y - 0.28, z], 1, 0.07, 0.09, KOPER, 10);
    v.rol([x, y + 0.2, z], 1, 0.05, 0.25, KOPER, 8);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * 2 * Math.PI + 0.2,
        [c, s] = [Math.cos(a), Math.sin(a)],
        w = [-s * 0.016, 0, c * 0.016];
      v.blok([x + c * 0.3, y - 0.16, z + s * 0.3], [c * 0.24, -0.03, s * 0.24], w, [0, 0.016, 0], KOPER);
      v.blok([x + c * 0.55, y - 0.12, z + s * 0.55], [c * 0.05, 0.07, s * 0.05], w, [0, 0.016, 0], KOPER);
      v.rol([x + c * 0.58, y - 0.04, z + s * 0.58], 1, 0.05, 0.012, KOPER, 8);
      v.rol([x + c * 0.58, y + 0.05, z + s * 0.58], 1, 0.014, 0.085, WIT, 6);
      v.rol([x + c * 0.58, y + 0.16, z + s * 0.58], 1, 0.012, 0.028, LICHTJE, 6);
    }
  }
}

/** pijp met een voet, een mond en een schuine labiumrand; de voet staat op y */
function pijp(v, x, z, y, r, lang) {
  const voet = Math.min(0.34, 0.16 + r * 2.4),
    n = 12;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 2 * Math.PI,
      b = ((i + 1) / n) * 2 * Math.PI,
      p = (q, s, h) => [x + Math.cos(q) * s, h, z + Math.sin(q) * s],
      no = (q) => [Math.cos(q) * 0.97, -0.24, Math.sin(q) * 0.97],
      k = [
        v.punt(p(a, r * 0.28, y), no(a), PIJP),
        v.punt(p(b, r * 0.28, y), no(b), PIJP),
        v.punt(p(b, r, y + voet), no(b), PIJP),
        v.punt(p(a, r, y + voet), no(a), PIJP),
      ];
    v.I.push(k[0], k[1], k[2], k[0], k[2], k[3]);
  }
  v.rol([x, y + voet + lang / 2, z], 1, r, lang / 2, PIJP, n);
  // de mond kijkt de kerk in
  v.doos(x - r - 0.004, x - r * 0.55, y + voet + r * 0.1, y + voet + r * 0.55, z - r * 0.62, z + r * 0.62, ZWART);
}
function orgel(v) {
  const { voor, half, bank } = ORGEL,
    x0 = voor + 0.45, // voorkant van de kast, het klavier steekt ervoor uit
    x1 = 24.8,
    kast = (a, b, y0, y1, x = x0) => {
      v.doos(x, x1, y0, y1, a, b, KAST);
      // lijst eromheen
      v.doos(x - 0.05, x1, y1 - 0.06, y1 + 0.05, a - 0.04, b + 0.04, EIKEN);
    };
  kast(-1.75, 1.75, 0, 2.15);
  v.doos(x0 - 0.04, x1, 0, 0.16, -1.8, 1.8, EIKEN);
  for (const s of [-1, 1]) {
    for (const a of [0.95, 1.38]) v.doos(x0 - 0.025, x0, 0.3, 1.95, s * a - 0.17, s * a + 0.17, EIKEN);
    // uitkraging naar de zijtorens
    v.blok([x0 + 0.5, 2.2, s * 1.95], [0.5, 0, 0], [0, 0.12, 0], [0, 0, 0.42], KAST);
  }
  v.doos(x0 - 0.1, x1, 2.2, 2.34, -half, half, EIKEN);
  // torens en tussenvelden: midden, opzij en top van de lijst boven de pijpen
  const D = [
    { z: 0, b: 0.52, top: 5.75, n: 5, bol: 0.3, l: [2.55, 0.105] },
    { z: 1.98, b: 0.36, top: 4.75, n: 5, bol: 0.22, l: [1.75, 0.07] },
    { z: -1.98, b: 0.36, top: 4.75, n: 5, bol: 0.22, l: [1.75, 0.07] },
    { z: 1.07, b: 0.53, top: 4.15, n: 11, bol: 0, l: [1.28, 0.042], helt: -1 },
    { z: -1.07, b: 0.53, top: 4.15, n: 11, bol: 0, l: [1.28, 0.042], helt: 1 },
  ];
  for (const { z, b, top, n, bol, l, helt } of D) {
    v.doos(x0 + 0.3, x1, 2.34, top, z - b, z + b, ZWART); // achter de pijpen is het donker
    for (const s of [-1, 1]) v.doos(x0 + 0.02, x1, 2.34, top, z + s * b - 0.045, z + s * b + 0.045, KAST);
    v.doos(x0 - bol - 0.02, x1, top - 0.12, top, z - b - 0.05, z + b + 0.05, KAST);
    v.doos(x0 - bol - 0.09, x1, top, top + 0.1, z - b - 0.1, z + b + 0.1, EIKEN);
    if (bol) {
      v.doos(x0 - bol - 0.02, x0 + 0.1, 2.34, 2.44, z - b, z + b, KAST);
      v.rol([x0 + 0.2, top + 0.24, z], 1, 0.1, 0.14, KOPER, 12);
      v.rol([x0 + 0.2, top + 0.44, z], 1, 0.035, 0.1, KOPER, 8);
    }
    for (let i = 0; i < n; i++) {
      const u = n > 1 ? (i / (n - 1)) * 2 - 1 : 0,
        q = helt ? 1 - 0.36 * ((u * helt + 1) / 2) : 1 - 0.24 * Math.abs(u),
        r = l[1] * (0.62 + 0.38 * q);
      pijp(v, x0 + 0.12 - bol * Math.sqrt(Math.max(0, 1 - u * u * 0.8)), z + u * (b - 0.05 - l[1]), 2.44, r, l[0] * q);
    }
    // vergulde blinderingen boven en onder de pijpen
    for (let i = 0; i < 6; i++) {
      const u = z - b + ((i + 0.5) / 6) * 2 * b;
      v.rol([x0 - bol * 0.9 + 0.03, top - 0.17 - (i % 2) * 0.05, u], 0, 0.05, 0.02, KOPER, 8);
    }
  }
  // klaviatuur: twee klavieren, registerknoppen en een lessenaar
  const kl = (x, y, a = 48, b = 84) => {
    const wit = [];
    for (let i = a; i <= b; i++) if (!zwart(i)) wit.push(i);
    const w = 0.0235,
      z0 = (-wit.length * w) / 2;
    wit.forEach((q, i) => {
      const z = z0 + (i + 0.5) * w;
      v.doos(x, x + 0.15, y, y + 0.018, z - w * 0.46, z + w * 0.46, WIT);
      if (i < wit.length - 1 && zwart(q + 1))
        v.doos(x + 0.055, x + 0.15, y, y + 0.032, z + w * 0.24, z + w * 0.76, ZWART);
    });
    for (const s of [-1, 1]) v.doos(x - 0.01, x + 0.16, y - 0.05, y + 0.05, s * 0.34 - 0.05, s * 0.34 + 0.05, EIKEN);
    v.doos(x - 0.02, x + 0.16, y - 0.06, y, -0.38, 0.38, EIKEN);
  };
  kl(voor + 0.02, 0.8);
  kl(voor + 0.16, 0.9);
  v.doos(voor + 0.02, x0, 0.66, 0.75, -0.55, 0.55, KAST);
  v.doos(voor + 0.32, x0, 0.75, 1.02, -0.55, 0.55, KAST);
  for (const s of [-1, 1]) {
    v.doos(voor + 0.02, x0, 0, 0.75, s * 0.58 - 0.04, s * 0.58 + 0.04, KAST);
    for (let i = 0; i < 6; i++) {
      const y = 1 + (i % 3) * 0.13,
        z = s * (0.54 + Math.floor(i / 3) * 0.13);
      v.rol([x0 - 0.05, y, z], 0, 0.012, 0.05, EIKEN, 6);
      v.rol([x0 - 0.11, y, z], 0, 0.03, 0.014, WIT, 10);
    }
    // kaarsen naast de lessenaar
    v.rol([x0 - 0.12, 1.45, s * 0.46], 1, 0.014, 0.08, WIT, 6);
    v.rol([x0 - 0.12, 1.36, s * 0.46], 1, 0.045, 0.012, KOPER, 8);
    v.rol([x0 - 0.12, 1.56, s * 0.46], 1, 0.011, 0.026, LICHTJE, 6);
  }
  v.blok([x0 - 0.07, 1.3, 0], [0.012, 0, 0], [0.05, 0.16, 0], [0, 0, 0.33], KAST);
  v.blok([x0 - 0.095, 1.31, -0.11], [0.003, 0, 0], [0.042, 0.135, 0], [0, 0, 0.1], WIT);
  v.blok([x0 - 0.095, 1.31, 0.11], [0.003, 0, 0], [0.042, 0.135, 0], [0, 0, 0.1], WIT);
  v.doos(x0 - 0.16, x0 - 0.05, 1.13, 1.16, -0.35, 0.35, KAST);
  // pedaal en bank
  for (let i = -6; i <= 6; i++) v.doos(22.55, voor + 0.3, 0.05, 0.09, i * 0.085 - 0.018, i * 0.085 + 0.018, EIKEN);
  v.doos(...bank.slice(0, 2), 0.52, 0.57, -bank[2], bank[2], EIKEN);
  for (const s of [-1, 1])
    v.doos(bank[0] + 0.03, bank[1] - 0.03, 0, 0.52, s * (bank[2] - 0.08) - 0.03, s * (bank[2] - 0.08) + 0.03, EIKEN);
}

/** de binnenkant als eigen wereld; tekenen gaat via Motor.zaal */
export class KerkBeeld {
  constructor(M) {
    const v = new Vorm();
    ramen.length = 0;
    gebouw(v);
    inrichting(v);
    orgel(v);
    const g = v.klaar(),
      n = ramen.length,
      nl = lampen.length,
      plek = new Float32Array(n * 4),
      kant = new Float32Array(n * 2);
    ramen.forEach((r, i) => {
      plek.set([r[0], r[1], r[2], r[5]], i * 4);
      kant.set([r[3], r[4]], i * 2);
    });
    this.driehoeken = v.I.length / 3;
    this.oog = new T.Vector3();
    const m = new T.RawShaderMaterial({
      glslVersion: T.GLSL3,
      side: T.DoubleSide,
      uniforms: {
        ...M.U,
        uRaam: { value: plek },
        uKant: { value: kant },
        uLamp: { value: lampen.map((q) => new T.Vector3(...q)) },
        uOogK: { value: this.oog },
      },
      vertexShader:
        KOP +
        `
          in vec3 position,a_n;
          in float a_k;
          uniform mat4 modelMatrix,viewMatrix,projectionMatrix;
          out vec3 vL,vN;
          flat out int vK;
          void main(){
            vL=position;
            vN=a_n;
            vK=int(a_k+.5);
            gl_Position=projectionMatrix*(viewMatrix*(modelMatrix*vec4(position,1.)));
          }
        `,
      fragmentShader:
        KOP +
        LICHT +
        `
          in vec3 vL,vN;
          flat in int vK;
          uniform vec4 uRaam[${n}];
          uniform vec2 uKant[${n}];
          uniform vec3 uLamp[${nl}];
          uniform vec3 uOogK;
          out vec4 o;
          float h1(float a){return fract(sin(a*91.7)*43758.5);}
          // strepen die van ver tot hun gemiddelde vervagen, zodat ze niet flikkeren
          float naad(float a,float w){
            float f=fwidth(a),d=abs(fract(a)-.5)-.5+w;
            return smoothstep(-f,f,d)*clamp(1.6-f*3.,0.,1.);
          }
          vec3 hout(vec3 k,vec2 u,float s){
            float a=texture(tRuis,vec2(u.x*.09,u.y*1.9)+s).r,b=texture(tRuis,vec2(u.x*.31,u.y*5.3)+s*1.7).r;
            return k*(.62+.5*a+.34*b);
          }
          void main(){
            vec3 n=normalize(vN),V=normalize(uOogK-vL);
            if(dot(n,V)<0.)n=-n;
            vec3 p=vL,k=vec3(.7),gl=vec3(0.);
            float glans=0.,ruw=40.,ao=1.;
            vec3 an=abs(n);
            // hout loopt langs de langste kant: goed genoeg op planken van een paar centimeter
            vec2 u=an.y>.6?p.zx:an.x>an.z?vec2(p.y,p.z):p.xy;
            if(vK==0){
              float r=texture(tRuis,vec2(p.x+p.z,p.y)*.11).r,q=texture(tRuis,vec2(p.x+p.z,p.y)*.9).r;
              k=vec3(.80,.775,.72)*(.9+.13*r+.06*q);
              // onderaan een grijze plint
              k=mix(vec3(.30,.31,.31),k,smoothstep(.40,.41,p.y));
            }else if(vK==1){
              float b=(an.y>.99?p.z:p.y*1.1+abs(p.z)*.55)*6.;
              k=hout(vec3(.36,.235,.14),vec2(p.x,b*.3),h1(floor(b)))*(.86+.28*h1(floor(b)+7.));
              k*=1.-.6*naad(b,.045);
            }else if(vK==2){
              vec2 g=vec2(p.x*2.2,p.z*2.2);
              g.x+=.5*mod(floor(g.y),2.);
              vec2 c=floor(g);
              float r=texture(tRuis,p.xz*.37+h1(c.x+c.y*17.)).r;
              k=mix(vec3(.235,.25,.262),vec3(.33,.325,.30),h1(c.x*3.1+c.y*7.7))*(.78+.4*r);
              k*=1.-.45*max(naad(g.x,.02),naad(g.y,.02));
              glans=.16;ruw=60.;
              float bank=step(${BANKEN.van.toFixed(1)}-.2,p.x)*step(p.x,${(BANKEN.tot + 0.5).toFixed(1)})*smoothstep(${BANKEN.r0.toFixed(2)}-.25,${BANKEN.r0.toFixed(2)}+.2,abs(p.z))*smoothstep(${BANKEN.r1.toFixed(2)}+.25,${BANKEN.r1.toFixed(2)}-.2,abs(p.z));
              ao=1.-.62*bank;
            }else if(vK==3){
              k=hout(vec3(.20,.115,.062),u,.3);glans=.22;ruw=34.;
            }else if(vK==4){
              // glas in lood, licht van buiten: kleine ruiten in zachte tinten
              float s=abs(n.z)>.5?p.x:p.z;
              vec2 g=vec2(s*5.5,p.y*4.2);
              vec2 r=vec2(g.x+g.y,g.x-g.y)*.72;
              vec2 c=floor(r);
              float q=h1(c.x*5.3+c.y*11.9);
              vec3 t=q<.72?vec3(.93,.96,.88):q<.82?vec3(.95,.80,.42):q<.91?vec3(.45,.66,.80):vec3(.62,.80,.55);
              float lood=max(naad(r.x,.035),naad(r.y,.035));
              float hoog=.7+.5*smoothstep(1.2,4.6,p.y);
              o=vec4(afwerking(t*mix(1.,.08,lood)*2.0*hoog*(.86+.22*texture(tRuis,g*.13).r)),1.);
              return;
            }else if(vK==5){
              k=vec3(.60,.545,.44)*(.84+.3*texture(tRuis,vec2(p.x+p.z,p.y)*.8).r);
            }else if(vK==6){
              k=hout(vec3(.335,.185,.092),u,.7);glans=.3;ruw=40.;
            }else if(vK==7){
              k=vec3(.50,.51,.52);glans=1.4;ruw=26.;
              gl=vec3(.10);
            }else if(vK==8){
              k=vec3(.52,.35,.105);glans=1.5;ruw=30.;
              gl=vec3(.05,.035,.012);
            }else if(vK==9){
              o=vec4(afwerking(vec3(9.,5.4,2.2)*(.92+.08*sin(uTijd*11.+p.x*40.+p.z*70.))),1.);
              return;
            }else if(vK==10){
              k=vec3(.78,.76,.68);glans=.3;ruw=70.;
            }else if(vK==11){
              k=vec3(.022,.02,.019);glans=.1;
            }else{
              k=vec3(.035,.115,.065)*(.8+.4*texture(tRuis,vec2(p.z*3.,p.y*.3)).r);
              k*=1.-.6*naad(p.z*7.,.05);
              k=mix(k,vec3(.62,.61,.57),step(abs(abs(p.y-1.35)-.95),.07));
              glans=.15;
            }
            // strooilicht van muren, vloer en gewelf
            vec3 L=mix(vec3(.62,.55,.45),vec3(.80,.78,.76),n.y*.5+.5)*.62;
            L*=mix(.55,1.,smoothstep(3.6,6.,p.x));
            vec3 S=vec3(0.),R=reflect(-V,n);
            for(int i=0;i<${n};i++){
              vec3 d=uRaam[i].xyz-p;
              float q=dot(d,d)+.5;
              d/=sqrt(q);
              float w=uRaam[i].w/q,a=max(-dot(d.xz,uKant[i]),0.),b=max(dot(n,d)*.75+.25,0.);
              vec3 c=vec3(1.28,1.30,1.26)*w*a;
              L+=c*b;
              S+=c*pow(max(dot(R,d),0.),ruw*.5);
            }
            for(int i=0;i<${nl};i++){
              vec3 d=uLamp[i]-p;
              float q=dot(d,d)+.35;
              d/=sqrt(q);
              vec3 c=vec3(3.6,2.35,1.2)/q;
              L+=c*max(dot(n,d)*.8+.2,0.);
              S+=c*pow(max(dot(R,d),0.),ruw);
            }
            float fr=pow(1.-max(dot(n,V),0.),4.);
            // laag bij de grond komt minder licht, en onder banken nog minder
            if(vK==3)ao*=mix(.45,1.,smoothstep(.1,.9,p.y));
            vec3 c=k*L*ao+S*glans*(vK==7||vK==8?k:vec3(1.))*(1.+fr)*ao+gl*L;
            c+=L*glans*fr*.12;
            o=vec4(afwerking(c*.36),1.);
          }
        `,
    });
    this.g = new T.Mesh(g, m);
    this.g.frustumCulled = false;
    const [a, b] = DEUR.u;
    this.g.matrixAutoUpdate = false;
    this.g.matrix.set(a, 0, -b, DEUR.x, 0, 1, 0, 0, b, 0, a, DEUR.z, 0, 0, 0, 1);
    this.terug = this.g.matrix.clone().invert();
    this.sc = new T.Scene();
    this.sc.add(this.g);
    // de matrix staat al goed; de motor werkt matrices niet zelf bij
    this.g.matrixWorld.copy(this.g.matrix);
    this.sc.matrixWorldAutoUpdate = false;
  }
  /** vlak voor het tekenen: waar is het oog, in maten van de kerk */
  bij(p) {
    this.oog.copy(p).applyMatrix4(this.terug);
  }
}
