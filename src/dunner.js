// Een model lichter maken bij het laden: punten samentrekken op een buurpunt, zonder nieuwe punten te maken

/**
 * p = hoekpunten (x, y, z), I = driehoeken, deel = welk deel van de driehoeken blijft, fout = hoe ver het oppervlak hooguit
 * verschuift, in de maat van p. Geeft de nieuwe driehoeken; die gebruiken dezelfde punten, dus schors en richting blijven kloppen.
 * Waar de schors een naad heeft, staan er meer punten op een plek: die schuiven samen op, langs de naad.
 */
export function dunner(p, I, deel, fout) {
  const plek = new Map(),
    w = new Int32Array(p.length / 3);
  for (let i = 0; i < w.length; i++) {
    const k = `${Math.round(p[i * 3])},${Math.round(p[i * 3 + 1])},${Math.round(p[i * 3 + 2])}`;
    if (!plek.has(k)) plek.set(k, i);
    w[i] = plek.get(k);
  }
  let T = [];
  for (let i = 0; i < I.length; i += 3) {
    const t = [I[i], I[i + 1], I[i + 2]];
    if (w[t[0]] !== w[t[1]] && w[t[1]] !== w[t[2]] && w[t[0]] !== w[t[2]]) T.push(t);
  }
  const doel = T.length * deel,
    vlak = (a, b, c) => {
      const [x, y, z] = [p[a * 3], p[a * 3 + 1], p[a * 3 + 2]],
        [e, f, g] = [p[b * 3] - x, p[b * 3 + 1] - y, p[b * 3 + 2] - z],
        [h, i, j] = [p[c * 3] - x, p[c * 3 + 1] - y, p[c * 3 + 2] - z],
        n = [f * j - g * i, g * h - e * j, e * i - f * h],
        l = Math.hypot(...n) || 1;
      return [n[0] / l, n[1] / l, n[2] / l, -(n[0] * x + n[1] * y + n[2] * z) / l];
    },
    af = (v, u) => Math.abs(v[0] * p[u * 3] + v[1] * p[u * 3 + 1] + v[2] * p[u * 3 + 2] + v[3]);
  // de vlakken waar een punt oorspronkelijk aan lag; wie samentrekt, neemt die van de ander over
  const V = new Map();
  for (const t of T) {
    const v = vlak(...t);
    for (const i of t) V.has(w[i]) ? V.get(w[i]).push(v) : V.set(w[i], [v]);
  }
  while (T.length > doel) {
    const bij = new Map(),
      zijde = new Map();
    T.forEach((t, n) => {
      for (let k = 0; k < 3; k++) {
        const a = w[t[k]],
          b = w[t[(k + 1) % 3]],
          s = a < b ? a * 65536 + b : b * 65536 + a;
        bij.has(a) ? bij.get(a).push(n) : bij.set(a, [n]);
        zijde.set(s, (zijde.get(s) || 0) + 1);
      }
    });
    // punten op een open rand blijven staan
    const vast = new Set();
    for (const [s, n] of zijde) if (n !== 2) vast.add(Math.floor(s / 65536)).add(s % 65536);
    const keus = [];
    for (const s of zijde.keys())
      for (const [van, naar] of [
        [Math.floor(s / 65536), s % 65536],
        [s % 65536, Math.floor(s / 65536)],
      ]) {
        if (vast.has(van)) continue;
        let f = 0;
        for (const v of V.get(van)) f = Math.max(f, af(v, naar));
        if (f < fout) keus.push([f, van, naar]);
      }
    keus.sort((a, b) => a[0] - b[0]);
    const klaar = new Set();
    let over = T.length;
    for (const [, van, naar] of keus) {
      if (over <= doel) break;
      const om = bij.get(van);
      if (om.some((n) => klaar.has(n)) || bij.get(naar).some((n) => klaar.has(n))) continue;
      // elk punt op deze plek moet een maat hebben aan dezelfde kant van de naad
      const maat = new Map(),
        weg = om.filter((n) => T[n].some((i) => w[i] === naar));
      for (const n of weg)
        maat.set(
          T[n].find((i) => w[i] === van),
          T[n].find((i) => w[i] === naar),
        );
      const blijft = om
        .filter((n) => !weg.includes(n))
        .map((n) => [n, T[n].map((i) => (w[i] === van ? maat.get(i) : i))]);
      if (weg.length !== 2 || blijft.some(([, t]) => t.includes(undefined))) continue;
      // niets mag omklappen
      if (
        blijft.some(([n, t]) => {
          const a = vlak(...T[n]),
            b = vlak(...t);
          return a[0] * b[0] + a[1] * b[1] + a[2] * b[2] < 0.5;
        })
      )
        continue;
      for (const n of [...om, ...bij.get(naar)]) klaar.add(n);
      for (const [n, t] of blijft) T[n] = t;
      for (const n of weg) T[n] = null;
      V.get(naar).push(...V.get(van));
      over -= 2;
    }
    if (over === T.length) break;
    T = T.filter(Boolean);
  }
  return T.flat();
}
