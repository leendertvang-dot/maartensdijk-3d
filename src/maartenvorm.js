// De Sint-Maartenskerk als vormen: de vijfhoek met zijn houten kap, banken, altaar, kaarsenbak, klok en lampionnen. Alles is
// bedacht, alleen de vijfhoek niet. Maten: x = naar binnen vanaf de deur, y = omhoog, z = naar rechts.
import { Vorm } from './vorm.js';
import { bol } from './koffiekamer.js';
import { staaf } from './schuurvorm.js';
import { APO, BUITEN, DOORGANG, HOEK, KAARSEN, MAAT, SPUL, TOUW } from './maartenskerk.js';

export const K = {
  VLOER: 0,
  WAND: 1,
  KAP: 2,
  STUC: 3,
  RAAM: 4,
  HOUT: 5,
  STEEN: 6,
  LAMP: 7,
  IJZER: 8,
  WAS: 9,
  BRONS: 10,
  TOUW: 11,
  WOL: 12,
  DOEK: 13,
  KUNST: 14,
  WATER: 15,
  BLOEM: 16,
  BLAD: 17,
  MOZAIEK: 18,
  BOEK: 19,
  MAT: 20,
  PAPIER: 21, // en verder: een kleur per lampion
};
const { diep: D, half: H, laag: LA, deur: DB, midden: M, muur: MU, goot: GO, nok: NO } = MAAT,
  ZIJ = APO * Math.tan(Math.PI / 5); // halve lengte van een muur
export const RAAM = [MU + 0.1, GO - 0.1];
export const DEURHOOG = 2.35;
export const LAMPEN = [
  ...BUITEN.map(([a, b]) => [M + 5.2 * a, 4.15, 5.2 * b]),
  [1.6, LA - 0.12, 0],
  [3.8, LA - 0.12, 0],
];
export const ALTAARLICHT = [-1.08, 1.08].map((r) => [20.2, 1.4, r]);
/** het mozaïek achter de kaarsen: op muur 3, [van, tot] langs de muur en [van, tot] omhoog */
export const MOZAIEK = [1, 2.5, 0.95, 2.45];
export const KLOK = [M, 7.85, 0];
export const KUNST = { l: 22.5, half: 1.15, y0: 0.35, y1: 3.35 };

/** hoogte van de kap boven een plek */
export const kap = (l, r) => NO - ((NO - GO) * Math.max(...BUITEN.map(([a, b]) => (l - M) * a + r * b))) / APO;

/** plek bij muur i: s langs de muur, d ervandaan naar binnen */
const bij = (i, s, y, d) => {
  const [a, b] = BUITEN[i];
  return [M + a * (APO - d) - b * s, y, b * (APO - d) + a * s];
};
/** blok tegen muur i */
function muurblok(v, i, s0, s1, y0, y1, d0, d1, k) {
  const [a, b] = BUITEN[i],
    h = (s1 - s0) / 2,
    q = (d1 - d0) / 2;
  v.blok(
    bij(i, (s0 + s1) / 2, (y0 + y1) / 2, (d0 + d1) / 2),
    [-b * h, 0, a * h],
    [0, (y1 - y0) / 2, 0],
    [a * q, 0, b * q],
    k,
  );
}

function schil(v) {
  const binnen = (i) => [-BUITEN[i][0], 0, -BUITEN[i][1]],
    muur = (i, s0, s1, y0, y1, k) =>
      v.vlak([bij(i, s0, y0, 0), bij(i, s1, y0, 0), bij(i, s1, y1, 0), bij(i, s0, y1, 0)], binnen(i), k);
  for (let i = 0; i < 5; i++) {
    const [a, b] = HOEK[i],
      [c, d] = HOEK[(i + 1) % 5];
    v.vlak(
      [
        [M, 0, 0],
        [a, 0, b],
        [c, 0, d],
        [c, 0, d],
      ],
      [0, 1, 0],
      K.VLOER,
    );
    if (i === DOORGANG) {
      muur(i, -ZIJ, -H, 0, MU, K.WAND);
      muur(i, H, ZIJ, 0, MU, K.WAND);
      muur(i, -H, H, LA, MU, K.WAND);
      muurblok(v, i, -H, H, LA - 0.02, LA + 0.2, -0.04, 0.06, K.HOUT);
    } else muur(i, -ZIJ, ZIJ, 0, MU, K.WAND);
    // de rand van gekleurd glas onder het dak
    muur(i, -ZIJ, ZIJ, ...RAAM, K.RAAM);
    muurblok(v, i, -ZIJ, ZIJ, MU, RAAM[0], -0.02, 0.2, K.STUC);
    muurblok(v, i, -ZIJ, ZIJ, RAAM[1], GO + 0.03, -0.02, 0.14, K.HOUT);
    for (let j = 0; j <= 10; j++) {
      const s = -ZIJ + (j / 10) * 2 * ZIJ;
      muurblok(v, i, s - 0.035, s + 0.035, ...RAAM, 0, 0.09, K.IJZER);
    }
    // het dakvlak van planken
    const h = Math.hypot(NO - GO, APO),
      n = [(-BUITEN[i][0] * (NO - GO)) / h, -APO / h, (-BUITEN[i][1] * (NO - GO)) / h];
    v.vlak(
      [
        [a, GO, b],
        [c, GO, d],
        [M, NO, 0],
        [M, NO, 0],
      ],
      n,
      K.KAP,
    );
    // een spant op elke hoek en een gording halverwege
    staaf(v, [a, GO - 0.06, b], [M, NO - 0.12, 0], 0.13, K.HOUT);
    v.doos(a - 0.16, a + 0.16, 0, GO, b - 0.16, b + 0.16, K.STUC);
    for (const t of [0.36, 0.7]) {
      const op = (q, w) => [q + (M - q) * t, GO + (NO - GO) * t - 0.08, w * (1 - t)];
      staaf(v, op(a, b), op(c, d), 0.06, K.HOUT);
    }
  }
  bol(v, [M, NO - 0.22, 0], [0.34, 0.2, 0.34], K.IJZER, 20);
  // het portaal, met een drempel onder de deur
  v.doos(-0.1, 0.03, 0, 0.022, -1.05, 1.05, K.IJZER);
  const vl = (q, n, k) => v.vlak(q, n, k);
  for (const [y, n, k] of [
    [0, 1, K.VLOER],
    [LA, -1, K.STUC],
  ])
    vl(
      [
        [0, y, -H],
        [D, y, -H],
        [D, y, H],
        [0, y, H],
      ],
      [0, n, 0],
      k,
    );
  for (const s of [-1, 1])
    vl(
      [
        [0, 0, s * H],
        [D, 0, s * H],
        [D, LA, s * H],
        [0, LA, s * H],
      ],
      [0, 0, -s],
      K.WAND,
    );
  const voor = (r0, r1, y0, y1) =>
    vl(
      [
        [0, y0, r0],
        [0, y0, r1],
        [0, y1, r1],
        [0, y1, r0],
      ],
      [1, 0, 0],
      K.WAND,
    );
  voor(-H, -DB, 0, LA);
  voor(DB, H, 0, LA);
  voor(-DB, DB, DEURHOOG, LA);
  v.doos(-0.12, -0.08, 0, DEURHOOG + 0.05, -1.05, 1.05, K.IJZER);
  deuren(v, 0.02);
  v.doos(0.35, 1.75, 0, 0.012, -0.95, 0.95, K.MAT);
}

/** twee eiken deuren van planken met een smal gekleurd ruitje; ook te zien van buiten (kant = -1) */
export function deuren(v, x, kant = 1) {
  const d = (a, b, ...q) => v.doos(Math.min(x + kant * a, x + kant * b), Math.max(x + kant * a, x + kant * b), ...q);
  for (const s of [-1, 1]) {
    const om = (a, b) => (s > 0 ? [a, b] : [-b, -a]);
    for (let j = 0; j < 6; j++) d(-0.04, 0, 0.02, DEURHOOG - 0.05, ...om(0.012 + j * 0.155, 0.158 + j * 0.155), K.HOUT);
    d(-0.03, 0.012, 1.05, 2.05, ...om(0.4, 0.56), K.IJZER);
    v.vlak(
      [
        [x + kant * 0.016, 1.09, s * 0.43],
        [x + kant * 0.016, 1.09, s * 0.53],
        [x + kant * 0.016, 2.01, s * 0.53],
        [x + kant * 0.016, 2.01, s * 0.43],
      ],
      [kant, 0, 0],
      K.RAAM,
    );
    v.rol([x + kant * 0.07, 1.1, s * 0.09], 1, 0.014, 0.24, K.IJZER, 12);
    for (const y of [0.9, 1.3]) v.rol([x + kant * 0.035, y, s * 0.09], 0, 0.009, 0.04, K.IJZER, 8);
    d(-0.05, 0.05, 0, DEURHOOG + 0.03, ...om(0.94, 1.05), K.HOUT);
  }
  d(-0.05, 0.05, DEURHOOG - 0.05, DEURHOOG + 0.06, -1.05, 1.05, K.HOUT);
}

function banken(v) {
  for (const s of [-1, 1])
    for (let i = 0; i < 8; i++) {
      const l = 8.4 + i * 1.1,
        om = (a, b) => (s > 0 ? [a, b] : [-b, -a]);
      v.doos(l + 0.05, l + 0.45, 0.42, 0.46, ...om(1.12, 5.42), K.HOUT);
      v.doos(l, l + 0.04, 0.5, 0.88, ...om(1.12, 5.42), K.HOUT);
      v.doos(l - 0.03, l + 0.07, 0.88, 0.92, ...om(1.12, 5.42), K.HOUT);
      // plankje voor de boeken en een knielbank voor wie erachter zit
      v.doos(l - 0.17, l, 0.66, 0.68, ...om(1.12, 5.42), K.HOUT);
      v.doos(l - 0.4, l - 0.24, 0.13, 0.17, ...om(1.2, 5.34), K.HOUT);
      for (const r of [1.08, 5.46]) {
        v.doos(l - 0.03, l + 0.5, 0, 0.6, ...om(r - 0.035, r + 0.035), K.HOUT);
        v.doos(l - 0.03, l + 0.09, 0.6, 0.98, ...om(r - 0.035, r + 0.035), K.HOUT);
      }
      for (let j = 0; j < 5; j++) {
        const r = 1.5 + j * 0.86 + ((i * 7 + j * 5) % 4) * 0.05;
        if ((i * 3 + j * 2 + s) % 5 > 1) v.doos(l - 0.15, l - 0.02, 0.68, 0.705, ...om(r, r + 0.19), K.BOEK);
      }
    }
}

function altaar(v) {
  const [a, b, c, d] = SPUL.altaar;
  v.doos(a + 0.24, b - 0.24, 0, 0.84, -0.95, 0.95, K.STEEN);
  v.doos(a, b, 0.84, 0.97, c, d, K.STEEN);
  v.doos(a - 0.006, b + 0.006, 0.972, 0.98, -0.42, 0.42, K.DOEK);
  for (const x of [a - 0.006, b + 0.006]) v.doos(x - 0.004, x + 0.004, 0.45, 0.98, -0.42, 0.42, K.DOEK);
  // een open boek op een standaard
  for (const s of [-1, 1])
    v.blok([20.25, 1.08, s * 0.11], [0.13, 0.05, 0], [-0.008, 0.02, 0], [0, -0.012 * s, 0.105 * s], K.DOEK);
  v.doos(20.2, 20.32, 0.98, 1.05, -0.1, 0.1, K.HOUT);
  for (const [l, y, r] of ALTAARLICHT) {
    v.rol([l, 0.985, r], 1, 0.075, 0.012, K.BRONS, 20);
    v.rol([l, 1.04, r], 1, 0.018, 0.05, K.BRONS, 12);
    v.rol([l, 1.095, r], 1, 0.05, 0.008, K.BRONS, 18);
    v.rol([l, (1.1 + y) / 2, r], 1, 0.026, (y - 1.1) / 2, K.WAS, 16);
  }
  // het glazen paneel in de punt, in een ijzeren lijst
  const { l, half, y0, y1 } = KUNST;
  v.vlak(
    [
      [l, y0, -half],
      [l, y0, half],
      [l, y1, half],
      [l, y1, -half],
    ],
    [-1, 0, 0],
    K.KUNST,
  );
  for (const s of [-1, 1]) v.doos(l - 0.05, l + 0.06, 0, y1 + 0.06, s * half - 0.04, s * half + 0.04, K.IJZER);
  for (const y of [y0, y1]) v.doos(l - 0.05, l + 0.06, y - 0.04, y + 0.04, -half, half, K.IJZER);
  // het kruis hangt aan twee draden
  v.doos(21.55, 21.65, 3.75, 5.35, -0.07, 0.07, K.STUC);
  v.doos(21.545, 21.655, 4.7, 4.84, -0.55, 0.55, K.STUC);
  for (const s of [-1, 1]) staaf(v, [21.6, 4.84, s * 0.5], [21.3, kap(21.3, s * 0.5), s * 0.5], 0.005, K.IJZER);
  // bloemen in een pot aan weerszijden
  for (const s of [-1, 1]) {
    const c = [22.2, 0, s * 1.75];
    v.rol([c[0], 0.24, c[2]], 1, 0.17, 0.24, K.STEEN, 22);
    for (let i = 0; i < 26; i++) {
      const w = i * 2.4,
        q = 0.05 + 0.23 * Math.sqrt(i / 26),
        p = [c[0] + q * Math.cos(w), 0.84 - q * 0.9 + (i % 3) * 0.05, c[2] + q * Math.sin(w)];
      staaf(v, [c[0] + q * 0.3 * Math.cos(w), 0.46, c[2] + q * 0.3 * Math.sin(w)], p, 0.005, K.BLAD);
      if (i % 4 === 3) bol(v, p, [0.075, 0.035, 0.05], K.BLAD, 8);
      else {
        for (let j = 0; j < 5; j++) {
          const e = (j / 5) * 6.283 + i;
          bol(
            v,
            [p[0] + 0.032 * Math.cos(e), p[1] + 0.012, p[2] + 0.032 * Math.sin(e)],
            [0.027, 0.014, 0.027],
            K.BLOEM,
            8,
          );
        }
        bol(v, [p[0], p[1] + 0.018, p[2]], [0.014, 0.012, 0.014], K.WOL, 6);
      }
    }
  }
}

function spullen(v) {
  // de kaarsenbak: drie treden met zand
  const [a, b] = SPUL.kaarsen;
  for (let t = 0; t < 3; t++) {
    const y = KAARSEN[t * 4][1] - 0.15,
      r = KAARSEN[t * 4][2];
    v.doos(a + 0.06, b - 0.06, y - 0.035, y, r - 0.075, r + 0.075, K.IJZER);
    for (const s of [-1, 1])
      v.doos(a + 0.05, b - 0.05, y - 0.035, y + 0.03, r + s * 0.08 - 0.006, r + s * 0.08 + 0.006, K.IJZER);
  }
  for (const l of [a + 0.06, b - 0.06]) {
    staaf(v, [l, 0, -7.93], [l, 0.72, -7.93], 0.016, K.IJZER);
    staaf(v, [l, 0, -8.36], [l, 1.05, -8.36], 0.016, K.IJZER);
    staaf(v, [l, 0.68, -7.93], [l, 1.02, -8.36], 0.014, K.IJZER);
    staaf(v, [l, 0.16, -7.93], [l, 0.16, -8.36], 0.012, K.IJZER);
  }
  KAARSEN.forEach(([l, y, r], i) => {
    const kort = ((i * 5) % 4) * 0.012;
    v.rol([l, y - 0.075 - kort / 2, r], 1, 0.021, 0.075 - kort / 2, K.WAS, 14);
    v.rol([l, y - 0.135, r], 1, 0.034, 0.014, K.BRONS, 14);
  });
  muurblok(v, 3, MOZAIEK[0] - 0.05, MOZAIEK[1] + 0.05, MOZAIEK[2] - 0.05, MOZAIEK[3] + 0.05, 0, 0.03, K.HOUT);
  muurblok(v, 3, MOZAIEK[0], MOZAIEK[1], MOZAIEK[2], MOZAIEK[3], 0.03, 0.045, K.MOZAIEK);
  // de doopvont
  const [q, w, e, f] = SPUL.vont,
    vl = (q + w) / 2,
    vr = (e + f) / 2;
  v.rol([vl, 0.05, vr], 1, 0.42, 0.05, K.STEEN, 28);
  v.rol([vl, 0.42, vr], 1, 0.17, 0.33, K.STEEN, 24);
  for (let i = 0; i < 5; i++)
    v.rol([vl, 0.74 + i * 0.045, vr], 1, 0.26 + 0.18 * Math.sqrt((i + 0.4) / 4.4), 0.024, K.STEEN, 32);
  v.rol([vl, 0.946, vr], 1, 0.385, 0.002, K.WATER, 32);
  // lampen aan een koord
  LAMPEN.forEach(([l, y, r], i) => {
    if (i > 4) return v.rol([l, y + 0.06, r], 1, 0.2, 0.055, K.LAMP, 28);
    bol(v, [l, y, r], [0.24, 0.24, 0.24], K.LAMP, 24);
    v.rol([l, y + 0.25, r], 1, 0.05, 0.05, K.IJZER, 14);
    staaf(v, [l, y + 0.28, r], [l, kap(l, r), r], 0.007, K.IJZER);
  });
  // het rek met lampionnen
  const [g, h, j, k] = SPUL.rek,
    m = (j + k) / 2;
  for (const l of [g + 0.05, h - 0.05]) {
    v.doos(l - 0.025, l + 0.025, 0, 1.82, m - 0.025, m + 0.025, K.HOUT);
    v.doos(l - 0.03, l + 0.03, 0, 0.05, j, k, K.HOUT);
  }
  v.doos(g, h, 1.78, 1.83, m - 0.03, m + 0.03, K.HOUT);
  for (let i = 0; i < 4; i++) {
    const l = g + 0.24 + i * 0.31,
      y = i % 2 ? 1.2 : 1.42;
    staaf(v, [l, y + 0.13, m], [l, 1.78, m], 0.003, K.IJZER);
    papier(v, [l, y, m], 0.135, K.PAPIER + 1 + i);
  }
  // het touw loopt langs de kap van de klok naar een schijf
  const [tl, tr] = TOUW,
    ty = kap(tl, tr) - 0.12;
  staaf(v, [M - 0.45, KLOK[1] + 0.42, 0], [tl + 0.05, ty, tr], 0.012, K.TOUW);
  v.rol([tl + 0.06, ty - 0.02, tr], 2, 0.09, 0.02, K.IJZER, 20);
  staaf(v, [tl + 0.06, ty, tr], [tl + 0.06, ty + 0.14, tr], 0.012, K.IJZER);
  // de balk waar de klok aan hangt
  for (const s of [-1, 1])
    v.doos(M - 0.08, M + 0.08, KLOK[1] + 0.02, KLOK[1] + 0.12, s * 0.62 - 0.12, s * 0.62 + 0.12, K.IJZER);
  for (const s of [-1, 1]) staaf(v, [M, KLOK[1] + 0.1, s * 0.62], [M, kap(M, 0.62), s * 0.62], 0.03, K.IJZER);
  // stenen bank en een prikbord in het portaal
  v.doos(1.4, 4.2, 0.4, 0.46, H - 0.42, H - 0.02, K.HOUT);
  for (const l of [1.7, 3.9]) v.doos(l - 0.08, l + 0.08, 0, 0.4, H - 0.38, H - 0.04, K.STEEN);
  v.doos(1.7, 3.7, 1.15, 2, -H, -H + 0.04, K.HOUT);
  for (let i = 0; i < 6; i++) {
    const l = 1.9 + (i % 3) * 0.58 + (i % 2) * 0.05,
      y = 1.24 + Math.floor(i / 3) * 0.38;
    v.doos(l, l + 0.34 - (i % 2) * 0.09, y, y + 0.27, -H + 0.04, -H + 0.046, i % 3 === 1 ? K.BOEK : K.DOEK);
  }
}

/** een bol van papier met ribbels */
function papier(v, c, m, k) {
  const N = 28,
    R = 20;
  const p = (i, j) => {
    const a = (i / N) * 2 * Math.PI,
      b = -1.35 + (j / R) * 2.7,
      q = m * (1 + (j % 2 ? 0.035 : 0));
    return [Math.cos(a) * Math.cos(b) * q, Math.sin(b) * q, Math.sin(a) * Math.cos(b) * q];
  };
  for (let j = 0; j < R; j++)
    for (let i = 0; i < N; i++) {
      const q = [p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1)],
        n = q[0].map((_, e) => (q[0][e] + q[2][e]) / 2 / m);
      n[1] += j % 2 ? 0.35 : -0.35;
      v.vlak(
        q.map((w) => w.map((e, g) => e + c[g])),
        n,
        k,
      );
    }
  for (const s of [-1, 1]) v.rol([c[0], c[1] + s * m * 0.985, c[2]], 1, m * 0.27, 0.008, K.IJZER, 16);
}

export function kerk() {
  const v = new Vorm();
  schil(v);
  banken(v);
  altaar(v);
  spullen(v);
  return v;
}
/** de klok, hangend aan zijn as: die ligt op 0 */
export function klok() {
  const v = new Vorm(),
    lijn = [
      [0.02, -0.1],
      [0.16, -0.12],
      [0.23, -0.17],
      [0.26, -0.3],
      [0.3, -0.48],
      [0.36, -0.62],
      [0.45, -0.72],
      [0.46, -0.76],
      [0.4, -0.755],
      [0.3, -0.6],
      [0.24, -0.42],
      [0.2, -0.22],
      [0.02, -0.18],
    ],
    N = 40;
  for (let j = 0; j + 1 < lijn.length; j++) {
    const [r0, y0] = lijn[j],
      [r1, y1] = lijn[j + 1],
      h = Math.hypot(r1 - r0, y1 - y0),
      nr = -(y1 - y0) / h,
      ny = (r1 - r0) / h;
    for (let i = 0; i < N; i++) {
      const p = (r, y, q) => [r * Math.cos((q / N) * 2 * Math.PI), y, r * Math.sin((q / N) * 2 * Math.PI)],
        a = ((i + 0.5) / N) * 2 * Math.PI;
      v.vlak(
        [p(r0, y0, i), p(r0, y0, i + 1), p(r1, y1, i + 1), p(r1, y1, i)],
        [nr * Math.cos(a), ny, nr * Math.sin(a)],
        K.BRONS,
      );
    }
  }
  v.doos(-0.06, 0.06, -0.1, 0.06, -0.5, 0.5, K.HOUT);
  v.rol([0, 0, 0], 2, 0.025, 0.6, K.IJZER, 12);
  v.rol([0, 0, 0.42], 2, 0.42, 0.015, K.HOUT, 30);
  return v;
}
/** de klepel: die blijft bij het zwaaien achter */
export function klepel() {
  const v = new Vorm();
  staaf(v, [0, -0.15, 0], [0, -0.66, 0], 0.014, K.IJZER);
  bol(v, [0, -0.68, 0], [0.055, 0.07, 0.055], K.IJZER, 14);
  return v;
}
/** het touw onder de schijf, met een stuk wol waar je het vastpakt */
export function touw() {
  const v = new Vorm(),
    [l, r] = TOUW,
    y1 = kap(l, r) + 0.3;
  v.rol([l, (0.75 + y1) / 2, r], 1, 0.013, (y1 - 0.75) / 2, K.TOUW, 10);
  v.rol([l, 1.55, r], 1, 0.03, 0.42, K.WOL, 14);
  bol(v, [l, 0.74, r], [0.03, 0.04, 0.03], K.TOUW, 10);
  return v;
}
/** de lampion in je hand: de hand op 0, de stok naar voren */
export function lampion() {
  const v = new Vorm();
  staaf(v, [0, -0.1, 0.16], [0, 0.17, -0.62], 0.008, K.HOUT);
  staaf(v, [0, 0.17, -0.62], [0, 0.07, -0.62], 0.0025, K.IJZER);
  papier(v, [0, -0.06, -0.62], 0.13, K.PAPIER);
  return v;
}
