// Wegen als lijnen: hoe ver ben je, waar is dat en welke kant op.

/** een lijn met lengtes; P = [[x, z], ...] */
export class Lijn {
  constructor(P, stap = 2, glad = 4) {
    const L = [0];
    for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
    const n = Math.max(2, Math.round(L[L.length - 1] / stap)) + 1,
      Q = [];
    for (let i = 0, k = 0; i < n; i++) {
      const s = (L[L.length - 1] * i) / (n - 1);
      while (k < P.length - 2 && L[k + 1] < s) k++;
      const t = (s - L[k]) / (L[k + 1] - L[k] || 1);
      Q.push(P[k].map((v, j) => v + (P[k + 1][j] - v) * t));
    }
    for (let g = 0; g < glad; g++)
      for (let i = 1, v = Q[0]; i < n - 1; i++) {
        const w = Q[i];
        Q[i] = w.map((q, j) => (v[j] + 2 * q + Q[i + 1][j]) / 4);
        v = w;
      }
    this.Q = Q;
    this.d = L[L.length - 1] / (n - 1);
    this.lang = L[L.length - 1];
  }
  /** plek op afstand s, o meter naar rechts (gezien in de richting van de lijn) */
  op(s, o = 0, uit = {}) {
    const { Q, d } = this,
      f = Math.max(0, Math.min(Q.length - 1.001, s / d)),
      i = Math.floor(f),
      t = f - i,
      a = Q[i],
      b = Q[i + 1],
      // richting vloeiend laten meelopen met de punten ervoor en erna
      p = Q[Math.max(0, i - 1)],
      q = Q[Math.min(Q.length - 1, i + 2)];
    let dx = (b[0] - p[0]) * (1 - t) + (q[0] - a[0]) * t,
      dz = (b[1] - p[1]) * (1 - t) + (q[1] - a[1]) * t;
    const l = Math.hypot(dx, dz) || 1;
    dx /= l;
    dz /= l;
    uit.x = a[0] + (b[0] - a[0]) * t - dz * o;
    uit.z = a[1] + (b[1] - a[1]) * t + dx * o;
    uit.dx = dx;
    uit.dz = dz;
    if (a.length > 2) uit.y = a[2] + (b[2] - a[2]) * t;
    if (a.length > 3) uit.b = a[3] + (b[3] - a[3]) * t;
    return uit;
  }
  /** waar hoort dit punt langs de lijn: [afstand, meters naar rechts, meters ernaast] */
  bij(x, z) {
    const { Q, d } = this;
    let beste = [0, 0, 1e9];
    const kijk = (stap, van, tot) => {
      for (let i = van; i < tot; i += stap) {
        const [ax, az] = Q[i],
          [bx, bz] = Q[Math.min(Q.length - 1, i + stap)],
          ux = bx - ax,
          uz = bz - az,
          l = Math.hypot(ux, uz) || 1,
          t = Math.max(0, Math.min(1, ((x - ax) * ux + (z - az) * uz) / (l * l))),
          ex = x - ax - ux * t,
          ez = z - az - uz * t,
          e = Math.hypot(ex, ez);
        if (e < beste[2]) beste = [(i + t * stap) * d, (ez * ux - ex * uz) / l, e, i];
      }
    };
    kijk(8, 0, Q.length - 1);
    const i = beste[3] || 0;
    kijk(1, Math.max(0, i - 10), Math.min(Q.length - 1, i + 18));
    return beste;
  }
}

/** afstand houden (het IDM-model): soepel optrekken, op tijd remmen; kop = {gat, v} van wat er voor je is */
export function volg(a, kop, dt, wens, trek, rem) {
  let g = 1 - (a.v / wens) ** 4;
  if (kop) {
    const nodig = 2.4 + Math.max(0, a.v * 1.15 + (a.v * (a.v - kop.v)) / (2 * Math.sqrt(1.7 * 2.6)));
    g -= (nodig / Math.max(0.4, kop.gat)) ** 2;
  }
  const ax = Math.max(-rem, Math.min(2, g * trek));
  a.v = Math.max(0, a.v + ax * dt);
  if (kop && kop.gat < 0.6) a.v = 0;
  a.rem = ax < -0.7 || a.v < 0.05 ? 1 : 0;
  a.wacht = a.v < 0.2 ? a.wacht + dt : 0;
}

/** wegen.json ophalen (een keer) en uitpakken naar meters in de wereld */
export const laadWegen = (M) =>
  (M.wegen ||= M.L.json('wegen.json').then((w) => ({ wegen: leesWegen(w), snelweg: w.snelweg })));
export const leesWegen = (w) =>
  w.wegen.map(([naam, s, h, a, e, d]) => {
    const P = [[d[0] / 10, -d[1] / 10]];
    for (let i = 2; i < d.length; i += 2) P.push([P[P.length - 1][0] + d[i] / 10, P[P.length - 1][1] - d[i + 1] / 10]);
    return { naam, s, h: h / 10, a, e, P };
  });

/** alle stukken van een straat aan elkaar, van west naar oost */
export function doorgaand(wegen, naam) {
  const W = wegen.filter((w) => w.naam === naam && !w.s),
    K = new Map(),
    zet = (k, w, om) => (K.has(k) || K.set(k, []), K.get(k).push([w, om]));
  for (const w of W) {
    zet(w.a, w, false);
    zet(w.e, w, true);
  }
  const plek = new Map(
      W.flatMap((w) => [
        [w.a, w.P[0]],
        [w.e, w.P[w.P.length - 1]],
      ]),
    ),
    ends = [...plek].sort((p, q) => p[1][0] - q[1][0]),
    [van] = ends[0],
    [tot] = ends[ends.length - 1],
    lengte = (w) => w.P.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - w.P[i - 1][0], p[1] - w.P[i - 1][1]) : 0), 0);
  // kortste weg van het ene eind naar het andere
  const D = new Map([[van, [0, null]]]),
    open = [van];
  while (open.length) {
    open.sort((p, q) => D.get(p)[0] - D.get(q)[0]);
    const k = open.shift();
    if (k === tot) break;
    for (const [w, om] of K.get(k)) {
      const n = om ? w.a : w.e,
        l = D.get(k)[0] + lengte(w);
      if (!D.has(n) || l < D.get(n)[0]) {
        D.set(n, [l, k, w, om]);
        open.push(n);
      }
    }
  }
  const R = [];
  for (let k = tot; k !== van && D.has(k); k = D.get(k)[1]) {
    const [, , w, om] = D.get(k);
    R.unshift(om ? [...w.P].reverse() : w.P);
  }
  return R.flatMap((p, i) => (i ? p.slice(1) : p));
}

/** twee rijbanen in tegengestelde richting: waar ze dichter bij elkaar liggen dan ruimte, schuift elk naar rechts */
export function uitElkaar(P, Q, ruimte) {
  const [p, q] = [P, Q].map((l) => new Lijn(l, 2, 0)),
    schuif = (l, ander) =>
      Array.from({ length: Math.floor(l.lang / 2) + 1 }, (_, i) => {
        const u = l.op(i * 2, 0, {}),
          o = Math.max(0, ruimte - ander.bij(u.x, u.z)[2]) / 2;
        return [u.x - u.dz * o, u.z + u.dx * o];
      });
  return [schuif(p, q), schuif(q, p)];
}
