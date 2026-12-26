// De brandweerkazerne als vormen: de hal met spanten, de brandweerwagen, het oefenhuis en de spullen langs de wand. Alles is
// bedacht. Maten van de hal: x = naar binnen vanaf de deur, y = omhoog, z = naar rechts.
import { Vorm } from './vorm.js';
import { bol } from './koffiekamer.js';
import { staaf } from './schuurvorm.js';
import { HUIS, MAAT, POMP, RAMEN, SPUL } from './brandweer.js';

export const K = {
  VLOER: 0,
  WAND: 1,
  DAK: 2,
  LAMP: 3,
  LICHTSTRAAT: 4,
  DEUR: 5,
  STAAL: 6,
  HOUT: 7,
  ROOD: 8,
  RUIT: 9,
  LUIK: 10,
  RUBBER: 11,
  CHROOM: 12,
  BLAUW: 13,
  HUIS: 14,
  ROET: 15,
  SLANG: 16,
  PAK: 17,
  HELM: 18,
  ZWART: 19,
  KOPLAMP: 20,
  ACHTER: 21,
  GEEL: 22,
  METER: 23,
  KNOP: 24,
};
const { diep: D, half: H, goot: GO, nok: NO, deur: DB, deurhoog: DH } = MAAT;
export const LAMPEN = { l: [2.2, 5.9, 8.9], y: 4.75, r: [-2.7, 2.7] };

/** een vierkant vlak met de goede kant naar binnen */
function schil(v) {
  v.vlak(
    [
      [0, 0, -H],
      [D, 0, -H],
      [D, 0, H],
      [0, 0, H],
    ],
    [0, 1, 0],
    K.VLOER,
  );
  const hel = Math.hypot(H, NO - GO);
  for (const s of [-1, 1]) {
    v.vlak(
      [
        [0, 0, s * H],
        [D, 0, s * H],
        [D, GO, s * H],
        [0, GO, s * H],
      ],
      [0, 0, -s],
      K.WAND,
    );
    // dakvlak in drie banen: de middelste laat licht door
    const n = [0, -H / hel, (-s * (NO - GO)) / hel],
      op = (t) => [GO + (NO - GO) * t, s * H * (1 - t)];
    for (const [a, b, k] of [
      [0, 0.42, K.DAK],
      [0.42, 0.72, K.LICHTSTRAAT],
      [0.72, 1, K.DAK],
    ]) {
      const [y0, z0] = op(a),
        [y1, z1] = op(b);
      v.vlak(
        [
          [0, y0, z0],
          [D, y0, z0],
          [D, y1, z1],
          [0, y1, z1],
        ],
        n,
        k,
      );
    }
  }
  const dwars = (x, n, r0, r1, y0, y1) =>
    v.vlak(
      [
        [x, y0, r0],
        [x, y0, r1],
        [x, y1, r1],
        [x, y1, r0],
      ],
      [n, 0, 0],
      K.WAND,
    );
  dwars(D, -1, -H, H, 0, GO);
  dwars(0, 1, -H, -DB, 0, GO);
  dwars(0, 1, DB, H, 0, GO);
  dwars(0, 1, -DB, DB, DH, GO);
  // de topgevels, als twee driehoeken (een vlak met twee gelijke punten)
  for (const [x, m] of [
    [0, 1],
    [D, -1],
  ])
    v.vlak(
      [
        [x, GO, -H],
        [x, GO, H],
        [x, NO, 0],
        [x, NO, 0],
      ],
      [m, 0, 0],
      K.WAND,
    );
  // de deur van panelen, met een rij ruitjes, rails en een motor
  for (let i = 0; i < 6; i++) {
    const y = i * 0.585;
    v.doos(-0.06, 0, y + 0.006, y + 0.579, -DB, DB, K.DEUR);
    if (i === 2)
      for (let j = -2; j <= 2; j++)
        v.doos(-0.05, 0.012, y + 0.14, y + 0.44, j * 0.66 - 0.24, j * 0.66 + 0.24, K.LICHTSTRAAT);
  }
  for (const s of [-1, 1]) {
    v.doos(0, 0.09, 0, DH + 0.1, s * DB - 0.05, s * DB + 0.05, K.STAAL);
    v.doos(0, 3.2, DH + 0.12, DH + 0.18, s * DB - 0.03, s * DB + 0.03, K.STAAL);
    staaf(v, [3.1, DH + 0.15, s * DB], [3.1, 5.1, s * DB], 0.014, K.STAAL);
  }
  v.doos(0.02, 0.3, DH + 0.2, DH + 0.42, -DB - 0.1, DB + 0.1, K.STAAL);
  // houten spanten met een trekker eronder
  for (const l of [0.25, 4.1, 7.9, 11.75]) {
    for (const s of [-1, 1]) {
      const a = [l, GO - 0.12, s * H],
        b = [l, NO - 0.14, 0];
      for (const q of [-0.05, 0, 0.05]) staaf(v, [l + q, a[1], a[2]], [l + q, b[1], b[2]], 0.085, K.HOUT);
      v.doos(l - 0.09, l + 0.09, 0, GO, s * H - 0.09, s * H + 0.09, K.HOUT);
      staaf(v, [l, GO + 0.1, s * (H - 0.3)], [l, 5.6, 0], 0.013, K.STAAL);
    }
    staaf(v, [l, 5.6, 0], [l, NO - 0.2, 0], 0.013, K.STAAL);
  }
  for (const s of [-1, 1])
    for (const t of [0.4, 0.74])
      v.doos(
        0,
        D,
        GO + (NO - GO) * t - 0.1,
        GO + (NO - GO) * t + 0.02,
        s * H * (1 - t) - 0.05,
        s * H * (1 - t) + 0.05,
        K.HOUT,
      );
  for (const l of LAMPEN.l)
    for (const r of LAMPEN.r) {
      const y = LAMPEN.y;
      v.doos(l - 0.7, l + 0.7, y, y + 0.07, r - 0.09, r + 0.09, K.DEUR);
      v.vlak(
        [
          [l - 0.66, y - 0.002, r - 0.07],
          [l + 0.66, y - 0.002, r - 0.07],
          [l + 0.66, y - 0.002, r + 0.07],
          [l - 0.66, y - 0.002, r + 0.07],
        ],
        [0, -1, 0],
        K.LAMP,
      );
      for (const q of [-0.5, 0.5]) staaf(v, [l + q, y + 0.07, r], [l + q, 6.3, r], 0.006, K.ZWART);
    }
  // de goot in de vloer
  v.doos(1.2, 9.9, 0.001, 0.006, 0.86, 1.06, K.STAAL);
}

/** een wiel met de as naar rechts; s = welke kant buiten is */
function wiel(v, l, r, s) {
  const y = 0.5;
  v.rol([l, y, r], 2, 0.5, 0.14, K.RUBBER, 36);
  v.rol([l, y, r + s * 0.012], 2, 0.31, 0.14, K.CHROOM, 28);
  v.rol([l, y, r + s * 0.03], 2, 0.22, 0.13, K.ZWART, 24);
  v.rol([l, y, r + s * 0.05], 2, 0.11, 0.14, K.CHROOM, 18);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * 2 * Math.PI;
    v.rol([l + Math.cos(a) * 0.265, y + Math.sin(a) * 0.265, r + s * 0.03], 2, 0.018, 0.135, K.STAAL, 8);
  }
}

function wagen(v) {
  const [a, b, c, d] = SPUL.wagen,
    m = (c + d) / 2,
    cab = a + 2.35;
  // cabine: zijkant als doorsnede, met een schuine voorruit
  const lijn = [
    [a + 0.06, 0.52],
    [a, 0.75],
    [a + 0.02, 1.45],
    [a + 0.3, 2.62],
    [a + 0.46, 2.8],
    [cab, 2.84],
    [cab, 0.52],
  ];
  for (let i = 0; i < lijn.length; i++) {
    const p = lijn[i],
      q = lijn[(i + 1) % lijn.length],
      e = Math.hypot(q[0] - p[0], q[1] - p[1]),
      vn = [-(q[1] - p[1]) / e, (q[0] - p[0]) / e, 0];
    v.vlak(
      [
        [p[0], p[1], c],
        [q[0], q[1], c],
        [q[0], q[1], d],
        [p[0], p[1], d],
      ],
      vn,
      K.ROOD,
    );
  }
  const op = (y) => {
    // x van de voorkant op hoogte y
    for (let i = 0; i < 4; i++)
      if (y >= lijn[i][1] && y <= lijn[i + 1][1])
        return lijn[i][0] + ((lijn[i + 1][0] - lijn[i][0]) * (y - lijn[i][1])) / (lijn[i + 1][1] - lijn[i][1]);
    return a;
  };
  for (const [z, s] of [
    [c, -1],
    [d, 1],
  ]) {
    // zijkant in horizontale stroken, zodat hij de schuine voorkant volgt
    const ys = [0.52, 0.75, 1.1, 1.45, 1.85, 2.25, 2.62, 2.8];
    for (let i = 0; i < ys.length - 1; i++)
      v.vlak(
        [
          [op(ys[i]), ys[i], z],
          [cab, ys[i], z],
          [cab, ys[i + 1], z],
          [op(ys[i + 1]), ys[i + 1], z],
        ],
        [0, 0, s],
        K.ROOD,
      );
    const buiten = (x0, x1, y0, y1, dik, k) =>
      v.doos(x0, x1, y0, y1, Math.min(z, z + s * dik), Math.max(z, z + s * dik), k);
    // twee ruiten per kant, naden van de deuren en grepen
    buiten(a + 0.42, a + 1.12, 1.5, 2.42, 0.012, K.RUIT);
    buiten(a + 1.36, a + 2.16, 1.5, 2.42, 0.012, K.RUIT);
    for (const x of [a + 0.3, a + 1.24, a + 2.24]) buiten(x - 0.008, x + 0.008, 0.62, 2.55, 0.004, K.ZWART);
    for (const x of [a + 1.02, a + 2.04]) buiten(x - 0.09, x + 0.09, 1.28, 1.32, 0.03, K.ZWART);
    for (const x of [a + 1.18, a + 1.3]) buiten(x - 0.012, x + 0.012, 1.0, 1.9, 0.05, K.GEEL);
    buiten(a + 0.35, a + 1.0, 0.36, 0.41, 0.1, K.STAAL);
    // de spiegel
    staaf(v, [a + 0.26, 2.3, z], [a + 0.02, 2.24, z + s * 0.26], 0.015, K.ZWART);
    v.doos(a - 0.03, a + 0.05, 1.72, 2.24, z + s * 0.26 - 0.1, z + s * 0.26 + 0.1, K.ZWART);
    // opbouw met drie rolluiken
    const luik = [
      [cab + 0.18, cab + 1.28],
      [cab + 1.45, cab + 2.75],
      [cab + 2.92, b - 0.2],
    ];
    luik.forEach(([x0, x1], i) => {
      const laag = i === 1 ? 1.12 : 0.62;
      if (s < 0 && i === 0) return;
      buiten(x0, x1, laag, 2.5, 0.014, K.LUIK);
      buiten(x0, x1, laag, laag + 0.05, 0.03, K.CHROOM);
      for (const x of [x0, x1]) buiten(x - 0.025, x + 0.025, laag, 2.54, 0.022, K.CHROOM);
    });
    if (s < 0) {
      // het pompvak: open, met meters, kranen en opgerolde slangen
      const [x0, x1] = luik[0];
      buiten(x0, x1, 0.62, 2.5, 0.004, K.ZWART);
      buiten(x0, x1, 2.28, 2.5, 0.05, K.LUIK);
      buiten(x0 + 0.06, x1 - 0.06, 1.25, 2.2, 0.012, K.STAAL);
      for (let i = 0; i < 3; i++) {
        v.rol([x0 + 0.24 + i * 0.31, 1.98, z - 0.02], 2, 0.12, 0.02, K.CHROOM, 24);
        v.rol([x0 + 0.24 + i * 0.31, 1.98, z - 0.026], 2, 0.105, 0.02, K.METER, 24);
      }
      for (let i = 0; i < 4; i++) {
        v.rol([x0 + 0.2 + i * 0.235, 1.6, z - 0.04], 2, 0.03, 0.04, K.CHROOM, 12);
        v.doos(x0 + 0.185 + i * 0.235, x0 + 0.215 + i * 0.235, 1.56, 1.74, z - 0.1, z - 0.07, K.ROOD);
      }
      for (const x of [POMP[0], x0 + 0.24]) {
        v.rol([x, POMP[1], z - 0.06], 2, 0.055, 0.07, K.CHROOM, 18);
        v.rol([x, POMP[1], z - 0.12], 2, 0.07, 0.02, K.CHROOM, 18);
      }
    }
    // spatbord, wielen en markeringslichten
    for (const x of [a + 1.72, b - 1.42]) {
      buiten(x - 0.62, x + 0.62, 0.3, 1.02, 0.006, K.ZWART);
      wiel(v, x, z - s * 0.1, s);
      for (let i = 0; i < 9; i++) {
        const p = (q) => [
          x + Math.cos((q / 9) * Math.PI) * 0.6,
          0.5 + Math.sin((q / 9) * Math.PI) * 0.58,
          z + s * 0.012,
        ];
        staaf(v, p(i), p(i + 1), 0.022, K.ZWART);
      }
    }
    for (const x of [cab + 0.08, b - 0.1]) buiten(x - 0.05, x + 0.05, 2.62, 2.68, 0.02, K.BLAUW);
  }
  // opbouw
  v.doos(cab + 0.05, b, 0.52, 2.86, c, d, K.ROOD);
  v.doos(a + 0.3, b - 0.1, 0.34, 0.56, c + 0.25, d - 0.25, K.ZWART);
  // voorkant: ruit, wissers, grille, koplampen en bumper
  const ruit = (y0, y1, z0, z1, dik, k) => {
    const hx = lijn[3][0] - lijn[2][0],
      hy = lijn[3][1] - lijn[2][1],
      e = Math.hypot(hx, hy),
      nn = [-hy / e, hx / e, 0],
      x = (y) => op(y) - dik;
    v.vlak(
      [
        [x(y0), y0, z0],
        [x(y1), y1, z0],
        [x(y1), y1, z1],
        [x(y0), y0, z1],
      ],
      nn,
      k,
    );
  };
  ruit(1.5, 2.55, c + 0.1, d - 0.1, 0.012, K.RUIT);
  for (const z of [m - 0.55, m + 0.45])
    staaf(v, [op(1.5) - 0.03, 1.5, z], [op(1.95) - 0.03, 1.95, z + 0.5], 0.01, K.ZWART);
  v.doos(a - 0.012, a + 0.05, 0.98, 1.36, m - 0.72, m + 0.72, K.ZWART);
  for (let i = 0; i < 5; i++) v.doos(a - 0.022, a, 1.02 + i * 0.075, 1.045 + i * 0.075, m - 0.7, m + 0.7, K.CHROOM);
  v.doos(a - 0.14, a + 0.2, 0.4, 0.74, c - 0.01, d + 0.01, K.DEUR);
  for (const s of [-1, 1]) {
    v.rol([a - 0.13, 0.58, m + s * 0.98], 0, 0.105, 0.02, K.KOPLAMP, 24);
    v.rol([a - 0.13, 0.58, m + s * 0.72], 0, 0.075, 0.02, K.KOPLAMP, 20);
    v.doos(a - 0.02, a + 0.02, 1.08, 1.2, m + s * 0.88 - 0.09, m + s * 0.88 + 0.09, K.BLAUW);
  }
  // zwaailichten op het dak, ladder en een kist
  for (const s of [-1, 1]) {
    v.doos(a + 0.62, a + 0.92, 2.84, 2.88, m + s * 0.8 - 0.3, m + s * 0.8 + 0.3, K.ZWART);
    v.doos(a + 0.65, a + 0.89, 2.88, 3.04, m + s * 0.8 - 0.28, m + s * 0.8 + 0.28, K.BLAUW);
  }
  for (const s of [-0.21, 0.21])
    v.doos(cab + 0.1, b + 0.1, 3.08, 3.14, m + 0.5 + s - 0.02, m + 0.5 + s + 0.02, K.CHROOM);
  for (let i = 0; i < 15; i++) v.rol([cab + 0.25 + i * 0.3, 3.11, m + 0.5], 2, 0.016, 0.2, K.CHROOM, 8);
  for (const x of [cab + 0.6, b - 0.6]) v.doos(x - 0.03, x + 0.03, 2.86, 3.08, m + 0.2, m + 0.8, K.STAAL);
  v.doos(cab + 0.5, b - 1, 2.86, 3.12, c + 0.2, c + 0.85, K.LUIK);
  // achterkant
  v.doos(b, b + 0.015, 0.75, 2.5, m - 0.62, m + 0.62, K.LUIK);
  for (const s of [-1, 1]) {
    v.doos(b, b + 0.03, 0.72, 1.12, m + s * 1.05 - 0.09, m + s * 1.05 + 0.09, K.ACHTER);
    v.doos(b, b + 0.03, 2.55, 2.68, m + s * 1.05 - 0.1, m + s * 1.05 + 0.1, K.BLAUW);
  }
  v.doos(b - 0.05, b + 0.14, 0.42, 0.56, c + 0.1, d - 0.1, K.STAAL);
}

/** het stalen oefenhuis: zes ramen met vuur erachter */
function huis(v) {
  const { l, r0, r1, hoog, breed, raam } = HUIS,
    rs = [...new Set(RAMEN.map(([r]) => r))],
    ys = [...new Set(RAMEN.map(([, y]) => y))],
    dicht = (z0, z1, y0, y1) => v.doos(l, l + 0.1, y0, y1, z0, z1, K.HUIS);
  let y = 0;
  for (const h of ys) {
    dicht(r0, r1, y, h - raam);
    let z = r0;
    for (const r of rs) {
      dicht(z, r - breed, h - raam, h + raam);
      z = r + breed;
    }
    dicht(z, r1, h - raam, h + raam);
    y = h + raam;
  }
  dicht(r0, r1, y, hoog);
  for (const z of [r0, r1 - 0.08]) v.doos(l, D - 0.02, 0, hoog, z, z + 0.08, K.HUIS);
  v.doos(l, D, hoog, hoog + 0.08, r0, r1, K.HUIS);
  v.doos(l + 0.75, l + 0.8, 0, hoog, r0, r1, K.ROET);
  v.doos(l + 0.1, l + 0.78, 2.08, 2.14, r0, r1, K.ROET);
  for (const [r, h] of RAMEN) {
    // kozijn en vensterbank
    for (const s of [-1, 1])
      v.doos(
        l - 0.05,
        l + 0.02,
        h - raam - 0.05,
        h + raam + 0.05,
        r + s * (breed + 0.03) - 0.035,
        r + s * (breed + 0.03) + 0.035,
        K.STAAL,
      );
    v.doos(l - 0.05, l + 0.02, h + raam, h + raam + 0.07, r - breed - 0.06, r + breed + 0.06, K.STAAL);
    v.doos(l - 0.12, l + 0.04, h - raam - 0.07, h - raam, r - breed - 0.1, r + breed + 0.1, K.STAAL);
    // de brander erachter
    v.rol([l + 0.42, h - raam + 0.05, r], 2, 0.03, breed - 0.05, K.ZWART, 10);
  }
  // hoekprofielen en een regenpijp met een knik
  for (const z of [r0, r1]) v.doos(l - 0.03, l + 0.05, 0, hoog + 0.1, z - 0.05, z + 0.05, K.STAAL);
  v.doos(l - 0.14, l + 0.1, hoog - 0.02, hoog + 0.1, r0 - 0.06, r1 + 0.06, K.STAAL);
}

/** iets van stof: ringen van [hoogte, halve breedte, halve dikte] om een punt, met een plooi erin */
function stof(v, [x, z], ringen, k, plooi = 0.06, n = 28) {
  const eerste = v.K.length,
    op = ([y, a, b], i) => {
      const w = (i / n) * 2 * Math.PI,
        c = Math.cos(w),
        s = Math.sin(w),
        // tussen een ovaal en een rechthoek in
        m = 1 / (Math.abs(c) ** 3 + Math.abs(s) ** 3) ** (1 / 3),
        g = 1 + plooi * Math.sin(w * 7 + y * 3) * Math.max(0, 1.5 - y);
      return [x + c * m * a * g, y, z + s * m * b * g];
    };
  ringen.forEach((q, j) => {
    const o = ringen[Math.min(j + 1, ringen.length - 1)],
      u = ringen[Math.max(j - 1, 0)];
    for (let i = 0; i <= n; i++) {
      const a = op(q, i - 0.5),
        b = op(q, i + 0.5),
        c = op(o, i),
        d = op(u, i),
        e = b.map((w, t) => w - a[t]),
        h = c.map((w, t) => w - d[t]),
        m = [h[1] * e[2] - h[2] * e[1], h[2] * e[0] - h[0] * e[2], h[0] * e[1] - h[1] * e[0]],
        l = Math.hypot(...m) || 1;
      v.punt(
        op(q, i),
        m.map((w) => w / l),
        k,
      );
      if (!j || !i) continue;
      const t = eerste + j * (n + 1) + i;
      v.I.push(t, t - 1, t - n - 2, t, t - n - 2, t - n - 1);
    }
  });
}
function spullen(v) {
  // kapstok met pakken, helmen erboven en laarzen eronder
  {
    const [a, b, c] = SPUL.kapstok;
    v.doos(a, b, 1.9, 1.94, c, c + 0.42, K.HOUT);
    v.doos(a, b, 1.72, 1.78, c, c + 0.04, K.HOUT);
    v.doos(a, b, 0.36, 0.4, c + 0.05, c + 0.45, K.HOUT);
    for (let i = 0; i <= 5; i++)
      v.doos(a + (i * (b - a)) / 5 - 0.015, a + (i * (b - a)) / 5 + 0.015, 0, 2.3, c, c + 0.44, K.HOUT);
    for (let i = 0; i < 5; i++) {
      const x = a + ((i + 0.5) * (b - a)) / 5,
        z = c + 0.22;
      v.rol([x, 1.74, c + 0.09], 2, 0.012, 0.07, K.CHROOM, 8);
      // jas: romp, kraag en mouwen, met een beetje bolling
      stof(
        v,
        [x, z],
        [
          [0.84, 0.235, 0.085],
          [0.86, 0.245, 0.1],
          [1.1, 0.235, 0.1],
          [1.35, 0.225, 0.1],
          [1.5, 0.215, 0.095],
          [1.58, 0.18, 0.085],
          [1.63, 0.1, 0.07],
          [1.7, 0.085, 0.065],
          [1.705, 0.07, 0.05],
        ],
        K.PAK,
      );
      v.doos(x - 0.006, x + 0.006, 0.87, 1.6, z + 0.09, z + 0.112, K.ZWART);
      for (const s of [-1, 1]) {
        const p = [
          [x + s * 0.185, 1.52, z],
          [x + s * 0.25, 1.25, z + 0.012],
          [x + s * 0.262, 0.98, z + 0.035],
        ];
        bol(v, p[0], [0.072, 0.075, 0.075], K.PAK, 14);
        for (const [a, b, d] of [
          [p[0], p[1], 0.064],
          [p[1], p[2], 0.056],
        ])
          staaf(v, a, b, d, K.PAK);
        bol(v, p[1], [0.06, 0.06, 0.06], K.PAK, 12);
        v.doos(x + s * 0.1 - 0.06, x + s * 0.1 + 0.06, 0.93, 1.05, z + 0.1, z + 0.116, K.PAK);
        // laarzen
        v.rol([x + s * 0.09, 0.2, z - 0.03], 1, 0.062, 0.17, K.ZWART, 14);
        bol(v, [x + s * 0.09, 0.055, z + 0.05], [0.055, 0.055, 0.13], K.ZWART, 12);
      }
      // helm met klep en vizier
      bol(v, [x, 2.05, z], [0.13, 0.13, 0.155], K.HELM, 22);
      v.rol([x, 1.985, z + 0.01], 1, 0.155, 0.012, K.HELM, 24);
      bol(v, [x, 2.05, z + 0.05], [0.115, 0.065, 0.12], K.RUIT, 16);
      v.doos(x - 0.012, x + 0.012, 2.12, 2.2, z - 0.12, z + 0.1, K.HELM);
    }
  }
  // werkbank met gereedschap, bankschroef en brandblussers
  {
    const [a, b, c, d] = SPUL.bank;
    v.doos(a, b, 0.86, 0.93, c, d, K.HOUT);
    for (const z of [c + 0.08, d - 0.08])
      for (const x of [a + 0.08, b - 0.08]) v.doos(x - 0.04, x + 0.04, 0, 0.86, z - 0.04, z + 0.04, K.STAAL);
    v.doos(a + 0.1, b, 0.22, 0.26, c + 0.1, d - 0.1, K.HOUT);
    v.doos(D - 0.03, D, 1.25, 2.15, c + 0.1, d - 0.1, K.HOUT);
    for (let i = 0; i < 7; i++) {
      const z = c + 0.4 + i * 0.36,
        h = 0.3 + 0.12 * ((i * 3) % 4);
      staaf(v, [D - 0.06, 2.02, z], [D - 0.06, 2.02 - h, z], 0.014, i % 2 ? K.CHROOM : K.HOUT);
      v.doos(D - 0.09, D - 0.03, 2.0 - h - 0.05, 2.0 - h + 0.02, z - 0.06, z + 0.06, i % 3 ? K.STAAL : K.ROOD);
    }
    v.doos(a + 0.05, a + 0.3, 0.93, 1.08, c + 0.4, c + 0.55, K.STAAL);
    for (let i = 0; i < 3; i++) {
      const z = d - 0.35 - i * 0.24;
      v.rol([a + 0.45, 1.12, z], 1, 0.075, 0.19, K.ROOD, 20);
      bol(v, [a + 0.45, 1.31, z], [0.075, 0.05, 0.075], K.ROOD, 16);
      v.rol([a + 0.45, 1.39, z], 1, 0.02, 0.05, K.ZWART, 10);
      v.doos(a + 0.34, a + 0.46, 1.42, 1.44, z - 0.015, z + 0.015, K.ZWART);
    }
  }
  // rek met opgerolde slangen naast de deur
  {
    const [a, b, c, d] = SPUL.rek;
    for (const y of [0.12, 0.85, 1.58]) v.doos(a, b, y, y + 0.04, c, d, K.STAAL);
    for (const z of [c + 0.02, d - 0.02]) v.doos(a, b, 0, 2.2, z - 0.02, z + 0.02, K.STAAL);
    for (const y of [0.41, 1.14, 1.87])
      for (let i = 0; i < 6; i++) {
        const z = c + 0.22 + i * 0.33;
        for (let j = 0; j < 5; j++)
          v.rol(
            [a + 0.3, y, z],
            2,
            0.24 - j * 0.044,
            0.045 + (j % 2) * 0.006,
            j % 2 ? K.ZWART : i % 3 ? K.SLANG : K.ROOD,
            26,
          );
        v.rol([a + 0.3, y, z], 2, 0.03, 0.062, K.CHROOM, 12);
      }
  }
  // slangen die te drogen hangen tegen de rechterwand
  for (let i = 0; i < 5; i++) {
    const x = 9.75 + i * 0.13;
    v.doos(x - 0.045, x + 0.045, 0.7 + 0.25 * (i % 2), GO - 0.15, H - 0.1, H - 0.07, i === 2 ? K.ROOD : K.SLANG);
  }
  v.doos(9.6, 10.45, GO - 0.2, GO - 0.13, H - 0.18, H, K.HOUT);
  // de alarmknop bij de deur, met een rode kast en een toeter erboven
  v.doos(0, 0.09, 1.15, 1.55, -2.9, -2.6, K.ROOD);
  v.rol([0.1, 1.35, -2.75], 0, 0.085, 0.02, K.GEEL, 24);
  v.rol([0.115, 1.35, -2.75], 0, 0.055, 0.03, K.KNOP, 24);
  v.rol([0.12, 2.75, -2.75], 0, 0.14, 0.05, K.ROOD, 28);
  bol(v, [0.17, 2.75, -2.75], [0.06, 0.12, 0.12], K.ROOD, 18);
  // twee pylonen en een emmer
  for (const [x, z] of [
    [9.6, -4.9],
    [9.7, 1.15],
  ]) {
    v.doos(x - 0.16, x + 0.16, 0, 0.03, z - 0.16, z + 0.16, K.ZWART);
    for (let i = 0; i < 6; i++)
      v.rol([x, 0.07 + i * 0.075, z], 1, 0.115 - i * 0.017, 0.0375, i === 2 || i === 4 ? K.DEUR : K.KNOP, 20);
  }
}

export function kazerne() {
  const v = new Vorm();
  schil(v);
  wagen(v);
  huis(v);
  spullen(v);
  return v;
}
/** de straalpijp in je hand, met handschoen en mouw. Vooruit is min z, zoals de camera kijkt */
export function pijp() {
  const v = new Vorm();
  v.rol([0, 0, -0.12], 2, 0.021, 0.13, K.CHROOM, 18);
  v.rol([0, 0, -0.27], 2, 0.034, 0.045, K.ZWART, 20);
  v.rol([0, 0, -0.32], 2, 0.027, 0.012, K.CHROOM, 20);
  v.rol([0, 0, 0.04], 2, 0.033, 0.03, K.CHROOM, 18);
  v.rol([0, 0, 0.42], 2, 0.026, 0.36, K.SLANG, 18);
  v.doos(-0.007, 0.007, 0.02, 0.055, -0.022, -0.008, K.ROOD);
  staaf(v, [0, -0.02, -0.03], [0, -0.12, -0.005], 0.019, K.ZWART);
  // rechterhand om de greep, linkerhand om de pijp
  bol(v, [0.012, -0.075, 0.005], [0.045, 0.05, 0.055], K.ZWART, 16);
  for (let i = 0; i < 4; i++) bol(v, [-0.004, -0.05 - i * 0.021, -0.036], [0.034, 0.012, 0.022], K.ZWART, 10);
  staaf(v, [0.03, -0.1, 0.03], [0.24, -0.34, 0.42], 0.06, K.PAK);
  bol(v, [-0.012, -0.014, -0.15], [0.046, 0.042, 0.05], K.ZWART, 16);
  for (let i = 0; i < 4; i++) bol(v, [0.006, 0.026, -0.185 + i * 0.023], [0.036, 0.016, 0.012], K.ZWART, 10);
  staaf(v, [-0.05, -0.04, -0.12], [-0.42, -0.3, 0.3], 0.06, K.PAK);
  return v;
}
/** een stukje slang van een meter langs x, om te rekken en te draaien */
export function slangdeel() {
  const v = new Vorm();
  v.rol([0.5, 0, 0], 0, 0.032, 0.5, K.SLANG, 12);
  return v;
}
