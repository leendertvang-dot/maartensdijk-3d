// De grove den voor de bossen buiten het dorp: een kale stam met een platte kroon. In code gemaakt, dus zonder download;
// de naalden zijn die van de conifeer uit planten.bin. Weet niets van beeld, groen.js tekent hem als elke andere boom.
export const DEN = 15, // het nummer van de boomsoort
  MAAT = { naam: 'den', H: 17, z0: 9.5, R: 3.4, cz: 13.2, rz: 3.8 };
const KANTEN = 7;

const reeks = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const norm = (v) => {
  const l = Math.hypot(...v) || 1;
  return v.map((q) => q / l);
};
const kruis = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** vier hoekpunten per kaartje; uv = [links, rechts, onder, boven] van de naalden op het bladvel */
function kaartjes(K, uv) {
  const p = [],
    n = [],
    u = [],
    I = [];
  for (const { c, a, b, uit, ao, om } of K) {
    const o = p.length / 3;
    for (const [s, t] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      for (let i = 0; i < 3; i++) p.push((c[i] + a[i] * s + b[i] * t) * 1000);
      n.push(...uit.map((q) => q * 127), ao * 127);
      u.push(uv[s < 0 !== om ? 0 : 1], uv[t < 0 ? 2 : 3]);
    }
    I.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  return { p: new Int16Array(p), n: new Int8Array(n), u: new Uint16Array(u), I: new Uint16Array(I) };
}

/** een tak of stam als koker langs punten [x, y, z, straal] */
function koker(uit, P) {
  const { p, n, u, I } = uit,
    o = p.length / 3;
  let lang = 0;
  P.forEach(([x, y, z, r], k) => {
    const [a, b] = [P[Math.max(k - 1, 0)], P[Math.min(k + 1, P.length - 1)]],
      as = norm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]),
      e = norm(kruis(as, Math.abs(as[1]) > 0.8 ? [1, 0, 0] : [0, 1, 0])),
      f = kruis(as, e);
    if (k) lang += Math.hypot(x - P[k - 1][0], y - P[k - 1][1], z - P[k - 1][2]);
    for (let j = 0; j <= KANTEN; j++) {
      const h = (j / KANTEN) * 2 * Math.PI,
        d = e.map((q, i) => q * Math.cos(h) + f[i] * Math.sin(h));
      p.push((x + d[0] * r) * 1000, (y + d[1] * r) * 1000, (z + d[2] * r) * 1000);
      n.push(...d.map((q) => q * 127), 127);
      u.push(h * r, lang);
    }
  });
  const m = KANTEN + 1;
  for (let k = 0; k < P.length - 1; k++)
    for (let j = 0; j < KANTEN; j++) {
      const a = o + k * m + j;
      I.push(a, a + m + 1, a + 1, a, a + m, a + m + 1);
    }
}

/** { b15_0_blad, b15_0_hout, b15_1_blad, b15_1_hout }: van dichtbij en verderop */
export function den(uv) {
  const r = reeks(41),
    tussen = (a, b) => a + (b - a) * r(),
    stam = [0, 0.4, 3, 6, 9, 12, 14.5, 16.2].map((y) => [
      0.16 * Math.sin(y * 0.33),
      y - (y ? 0 : 0.1),
      0.13 * Math.sin(y * 0.27 + 1) - 0.11,
      (y < 0.3 ? 0.27 : 0.21) * (1 - y / 19),
    ]),
    hout = [
      { p: [], n: [], u: [], I: [] },
      { p: [], n: [], u: [], I: [] },
    ],
    K = [];
  hout.forEach((h, l) => koker(h, l ? stam.filter((_, i) => i % 2 === 0 || i === 7) : stam));
  // dode takjes op de kale stam
  for (let i = 0; i < 7; i++) {
    const y = tussen(4, 9),
      h = r() * 6.28,
      l = tussen(0.4, 1.1);
    koker(hout[0], [
      [0, y, 0, 0.03],
      [Math.cos(h) * l, y + 0.1, Math.sin(h) * l, 0.01],
    ]);
  }
  // elke tak eindigt in een plat kussen van naalden
  for (let i = 0; i < 13; i++) {
    const t = i / 12,
      y = 10.3 + 6 * t,
      h = i * 2.4 + tussen(-0.3, 0.3),
      ver = i === 12 ? 0.1 : (2.5 - 1.7 * t ** 2) * tussen(0.75, 1.05),
      top = [Math.cos(h) * ver, y + 0.35, Math.sin(h) * ver],
      groot = 1.25 - 0.35 * t;
    if (i < 12)
      hout.forEach((q) =>
        koker(q, [
          [0, y - 0.7, 0, 0.07],
          [top[0] * 0.55, y - 0.25, top[2] * 0.55, 0.05],
          [...top, 0.02],
        ]),
      );
    for (let j = 0; j < 30; j++) {
      const a = r() * 6.28,
        d = Math.sqrt(r()) * groot,
        hoog = tussen(-0.32, 0.5) * (1 - (0.6 * d) / groot),
        c = [top[0] + Math.cos(a) * d, top[1] + hoog, top[2] + Math.sin(a) * d],
        op = norm([Math.cos(a) * 0.9 + tussen(-0.4, 0.4), tussen(0.25, 1.1), Math.sin(a) * 0.9 + tussen(-0.4, 0.4)]),
        zij = norm(kruis(op, [tussen(-1, 1), tussen(-0.6, 0.6), tussen(-1, 1)])),
        s = tussen(0.36, 0.52);
      K.push({
        c,
        a: zij.map((q) => q * s),
        b: op.map((q) => q * s),
        uit: norm([c[0] * 0.25 + Math.cos(a) * d, 0.5 + hoog, c[2] * 0.25 + Math.sin(a) * d]),
        ao: Math.min(1, 0.45 + 0.35 * (d / groot) + 0.35 * Math.max(0, hoog)),
        om: r() < 0.5,
      });
    }
  }
  const licht = K.filter((_, i) => i % 4 === 0).map((k) => ({
    ...k,
    a: k.a.map((q) => q * 1.85),
    b: k.b.map((q) => q * 1.85),
  }));
  const vast = ({ p, n, u, I }) => ({
    p: new Int16Array(p),
    n: new Int8Array(n),
    u: new Float32Array(u),
    I: new Uint16Array(I),
  });
  return {
    [`b${DEN}_0_blad`]: kaartjes(K, uv),
    [`b${DEN}_1_blad`]: kaartjes(licht, uv),
    [`b${DEN}_0_hout`]: vast(hout[0]),
    [`b${DEN}_1_hout`]: vast(hout[1]),
  };
}
