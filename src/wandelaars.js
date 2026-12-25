// Mensen op straat, het rekenwerk: wie loopt waar over de stoepen, wanneer kan iemand oversteken en hoe gaan ze voor je
// opzij. Het net van stoepen komt uit bouw/lopen.py. Tekenen doet wandelbeeld.js; dit bestand weet niets van beeld.
const DICHTBIJ = 28, // nieuwe wandelaars komen tussen deze afstanden, waar je niet kijkt
  VERAF = 90,
  WEG = 135, // en hier zijn ze weer weg
  UITZICHT = 62, // zo ver weg mogen ze ook in beeld verschijnen
  VAK = 40,
  STOEP = 0.07, // hoogte van de stoep
  OPZIJ = 1.9, // zo ver stapt iemand hooguit opzij
  LET_OP = 16; // m: zo dichtbij wacht je voor een auto

const klem = (v, a, b) => Math.max(a, Math.min(b, v)),
  hoekje = (a) => Math.atan2(Math.sin(a), Math.cos(a)),
  demp = (dt, k) => 1 - Math.exp(-dt * k);

/** het net: knopen, en lijnen ertussen met hun lengte en breedte */
export class Wandelnet {
  constructor({ knopen, lijnen }) {
    const knoop = (i) => [knopen[i * 2] / 10, -knopen[i * 2 + 1] / 10];
    this.bij = Array.from({ length: knopen.length / 2 }, () => []); // knoop -> lijnen
    this.vakken = new Map();
    this.L = lijnen.map(([a, b, breed, over, tussen], i) => {
      const p = [knoop(a)];
      for (let k = 0; k < tussen.length; k += 2) p.push([tussen[k] / 10, -tussen[k + 1] / 10]);
      p.push(knoop(b));
      const tot = [0];
      for (let k = 1; k < p.length; k++)
        tot.push(tot[k - 1] + Math.hypot(p[k][0] - p[k - 1][0], p[k][1] - p[k - 1][1]));
      const l = { i, a, b, breed: breed / 10, over: !!over, p, tot, lang: tot.at(-1) };
      this.bij[a].push(l);
      this.bij[b].push(l);
      if (!over && l.lang > 6) {
        const [x, z] = this.op(l, l.lang / 2),
          k = this.vak(x, z);
        this.vakken.has(k) || this.vakken.set(k, []);
        this.vakken.get(k).push({ l, x, z });
      }
      return l;
    });
  }
  vak(x, z) {
    return Math.floor(x / VAK) * 10000 + Math.floor(z / VAK);
  }
  /** plek op een lijn, met de richting van a naar b: [x, z, dx, dz] */
  op(l, s) {
    const { p, tot } = l;
    let k = 1;
    while (k < p.length - 1 && tot[k] < s) k++;
    const m = tot[k] - tot[k - 1] || 1,
      f = klem((s - tot[k - 1]) / m, 0, 1),
      dx = p[k][0] - p[k - 1][0],
      dz = p[k][1] - p[k - 1][1];
    return [p[k - 1][0] + dx * f, p[k - 1][1] + dz * f, dx / m, dz / m];
  }
  /** lijnen met hun midden tussen twee afstanden */
  rond(x, z, van, tot) {
    const uit = [],
      n = Math.ceil(tot / VAK);
    for (let i = -n; i <= n; i++)
      for (let j = -n; j <= n; j++)
        for (const q of this.vakken.get(this.vak(x + i * VAK, z + j * VAK)) || []) {
          const d = Math.hypot(q.x - x, q.z - z);
          if (d >= van && d <= tot) uit.push(q);
        }
    return uit;
  }
}

export class Wandelaars {
  /** n = zoveel groepjes tegelijk, vast(x, z) = staat daar iets, toeval() = 0 tot 1 */
  constructor(net, n, vast, toeval = Math.random) {
    Object.assign(this, { net, vast, toeval });
    // een groepje is een of twee mensen; met een hond ben je alleen
    let nr = 0;
    this.G = Array.from({ length: n }, (_, i) => {
      const hond = i % 5 === 2,
        twee = !hond && i % 3 === 0;
      return {
        i,
        weg: true,
        hond: hond ? { x: 0, z: 0, kijk: 0, loop: 0, v: 0, zij: 1 } : null,
        L: Array.from({ length: twee ? 2 : 1 }, (_, k) => ({
          nr: nr++,
          k: twee ? k * 2 - 1 : 0,
          x: 0,
          z: 0,
          y: 0,
          kijk: 0,
          v: 0,
          loop: 0,
          om: 0,
          wijk: [0, 0],
          tas: !hond && (i + k) % 4 === 1,
        })),
      };
    });
    this.zoek = 0;
  }
  get mensen() {
    return this.G.flatMap((g) => (g.weg ? [] : g.L));
  }
  /** zet een groepje neer waar je het niet ziet verschijnen; eerste = mag ook in beeld */
  nieuw(g, oog, kijk, eerste) {
    const K = this.net.rond(oog.x, oog.z, eerste ? 12 : DICHTBIJ, VERAF),
      er = this.G.filter((q) => !q.weg);
    // bij een enkel paadje hoort geen drukte
    if (er.length > K.length / 2.2) return false;
    for (let i = 0; i < 10 && K.length; i++) {
      const [q] = K.splice(Math.floor(this.toeval() * K.length), 1),
        d = Math.hypot(q.x - oog.x, q.z - oog.z);
      if (!eerste && d < UITZICHT && ((q.x - oog.x) * kijk.x + (q.z - oog.z) * kijk.z) / d > 0.4) continue;
      if (er.some((o) => Math.hypot(o.L[0].x - q.x, o.L[0].z - q.z) < 14)) continue;
      Object.assign(g, {
        weg: false,
        l: q.l,
        s: q.l.lang / 2,
        heen: this.toeval() < 0.5 ? 1 : -1,
        tempo: 1.05 + this.toeval() * 0.4,
        v: 0,
        stil: 0,
        straks: 15 + this.toeval() * 50,
        volgende: null,
      });
      this.plaats(g, 0);
      return true;
    }
    return false;
  }
  weghalen(g) {
    g.weg = true;
    for (const p of g.L) {
      p.x = p.z = 1e6;
      p.wijk = [0, 0];
    }
  }
  /** welke lijn hierna: het liefst rechtdoor, liever niet over en niet terug */
  kies(g) {
    const { net } = this,
      eind = g.heen > 0 ? g.l.b : g.l.a,
      [, , dx, dz] = net.op(g.l, g.heen > 0 ? g.l.lang : 0),
      rij = net.bij[eind]
        .filter((l) => l !== g.l)
        .map((l) => {
          const heen = l.a === eind ? 1 : -1,
            [, , ex, ez] = net.op(l, heen > 0 ? 0 : l.lang),
            recht = (dx * ex + dz * ez) * heen * g.heen,
            verder = net.bij[heen > 0 ? l.b : l.a].length > 1;
          return { l, heen, w: (1.3 + recht) * (l.over ? 0.45 : 1) * (verder ? 1 : l.lang > 25 ? 0.25 : 0.02) };
        });
    let t = this.toeval() * rij.reduce((a, q) => a + q.w, 0);
    return rij.find((q) => (t -= q.w) <= 0) || rij.at(-1) || { l: g.l, heen: -g.heen };
  }
  /** kun je hier over? wagens = [{ x, z, vx, vz }] */
  vrij(l, wagens) {
    const [x, z] = this.net.op(l, l.lang / 2);
    return !wagens.some((w) => {
      const dx = x - w.x,
        dz = z - w.z,
        d = Math.hypot(dx, dz),
        v = Math.hypot(w.vx, w.vz);
      if (d < 4.5) return true;
      // komt hij deze kant op, en is hij er binnen vijf tellen?
      return v > 0.5 && d < Math.max(LET_OP, v * 5) && (dx * w.vx + dz * w.vz) / (d * v) > 0.6;
    });
  }
  /** oog = camera, kijk = waar die heen kijkt, jij = { x, z, vx, vz, maat } of niets, wagens = verkeer in de buurt */
  tik(dt, oog, kijk, jij, wagens) {
    const { G } = this;
    this.zoek -= dt;
    const leeg = G.every((g) => g.weg);
    for (const g of G) {
      if (!g.weg && Math.hypot(g.L[0].x - oog.x, g.L[0].z - oog.z) > WEG) this.weghalen(g);
      else if (g.weg && (leeg || this.zoek <= 0)) {
        const gelukt = this.nieuw(g, oog, kijk, leeg);
        if (!leeg) this.zoek = gelukt ? 0.4 : 0.15;
      }
      if (!g.weg) this.loop(g, dt, jij, wagens);
    }
  }
  loop(g, dt, jij, wagens) {
    // af en toe even stilstaan
    g.straks -= dt;
    if (g.straks < 0 && !g.l.over) {
      g.stil = 3 + this.toeval() * 6;
      g.straks = 30 + this.toeval() * 60;
    }
    g.stil = Math.max(0, g.stil - dt);
    const rest = g.heen > 0 ? g.l.lang - g.s : g.s;
    if (rest < 1.2) g.volgende ||= this.kies(g);
    let wil = g.stil ? 0 : g.tempo * (g.l.over ? 1.2 : 1);
    if (rest < 0.7 && g.volgende?.l.over && !g.l.over && !this.vrij(g.volgende.l, wagens)) wil = 0;
    // sta je recht voor iemand op een smalle stoep, dan wacht die even
    if (jij) {
      const p = g.L[0],
        dx = jij.x - p.x,
        dz = jij.z - p.z,
        d = Math.hypot(dx, dz);
      if (d < 1.1 && -(dx * Math.sin(p.kijk) + dz * Math.cos(p.kijk)) > 0.5) wil = Math.min(wil, 0.35);
    }
    g.v += klem(wil - g.v, -3 * dt, 1.8 * dt);
    g.s += g.heen * g.v * dt;
    if (g.s < 0 || g.s > g.l.lang) {
      const over = g.s < 0 ? -g.s : g.s - g.l.lang,
        q = g.volgende || this.kies(g);
      g.l = q.l;
      g.heen = q.heen;
      g.s = klem(q.heen > 0 ? over : q.l.lang - over, 0, q.l.lang);
      g.volgende = null;
    }
    this.plaats(g, dt, jij);
  }
  /** iedereen van een groepje op zijn plek; dt = 0 zet ze er meteen neer */
  plaats(g, dt, jij) {
    const { l, heen } = g,
      [x, z, dx, dz] = this.net.op(l, g.s),
      // rechts houden, zover als het pad breed is
      rx = -dz * heen,
      rz = dx * heen,
      ruim = Math.max(0, l.breed - 0.3),
      smal = l.breed < 0.8;
    for (const p of g.L) {
      let zij = Math.min(0.35, ruim * 0.6),
        langs = 0;
      if (p.k) {
        if (smal) langs = p.k > 0 ? -0.95 : 0;
        else zij = Math.min(ruim, 0.45) * 0.4 + p.k * 0.33;
      }
      this.opzij(p, dt, jij, rx, rz);
      const X = x + rx * zij + dx * heen * langs + p.wijk[0],
        Z = z + rz * zij + dz * heen * langs + p.wijk[1],
        k = dt ? demp(dt, 5) : 1,
        ox = p.x,
        oz = p.z;
      // bij een bocht of een smaller stuk niet in een keer naar de nieuwe plek; voor een auto mag het vlotter
      const wx = (X - p.x) * k,
        wz = (Z - p.z) * k,
        mag = dt ? Math.min(1, (dt * (jij?.maat[0] > 1 ? 4 : 2)) / (Math.hypot(wx, wz) || 1)) : 1;
      p.x += wx * mag;
      p.z += wz * mag;
      p.y += ((l.over ? 0 : STOEP) - p.y) * (dt ? demp(dt, 8) : 1);
      const mx = p.x - ox,
        mz = p.z - oz,
        v = dt ? Math.hypot(mx, mz) / dt : 0;
      p.v += (Math.min(v, 4) - p.v) * (dt ? demp(dt, 10) : 1);
      const naar = v > 0.25 ? Math.atan2(-mx, -mz) : dt ? p.kijk : Math.atan2(-dx * heen, -dz * heen),
        draai = hoekje(naar - p.kijk);
      p.kijk = dt ? p.kijk + klem(draai * demp(dt, 6), -4 * dt, 4 * dt) : naar;
      p.loop += p.v * dt;
      this.hoofd(p, dt, jij);
    }
    if (g.hond) this.hond(g, dt);
  }
  /** voor jou uit de weg, en voor een auto op de stoep een stuk sneller */
  opzij(p, dt, jij, rx, rz) {
    const w = p.wijk;
    if (jij && dt) {
      const auto = jij.maat[0] > 1,
        hx = p.x - jij.x,
        hz = p.z - jij.z,
        d = Math.hypot(hx, hz),
        v = Math.hypot(jij.vx, jij.vz),
        // te voet stapt hij naar de kant van de stoep, voor een auto dwars uit de baan
        [zx, zz] = auto && v > 0.5 ? [-jij.vz / v, jij.vx / v] : [rx, rz],
        naast = hx * zx + hz * zz,
        nadert = !auto || v < 0.5 || hx * jij.vx + hz * jij.vz > -jij.maat[0] * v,
        ruim = auto ? jij.maat[1] / 2 + 0.8 : 0.8;
      if (d < (auto ? jij.maat[0] / 2 + 1 + v * 1.7 : 2.8) && nadert && Math.abs(naast) < ruim) {
        const s = (auto ? 4 : 0.9) * dt,
          ver = OPZIJ * (auto ? 1.6 : 0.5);
        // een keer kiezen en daarbij blijven: het liefst de kant waar hij al loopt, als daar ruimte is
        if (!p.kant) {
          const kant = naast >= 0 ? 1 : -1,
            ruimte = (om) => {
              let r = 0;
              while (r < 1.9 && !this.vast(p.x + zx * om * (r + 0.35), p.z + zz * om * (r + 0.35))) r += 0.3;
              return r + om * naast;
            };
          p.kant = ruimte(kant) >= Math.min(ruim, ruimte(-kant)) ? kant : -kant;
        }
        const nx = w[0] + zx * p.kant * s,
          nz = w[1] + zz * p.kant * s;
        if (Math.hypot(nx, nz) < ver && !this.vast(p.x + zx * p.kant * 0.4, p.z + zz * p.kant * 0.4))
          [w[0], w[1]] = [nx, nz];
        return;
      }
    }
    p.kant = 0;
    const k = demp(dt, 0.9);
    w[0] -= w[0] * k;
    w[1] -= w[1] * k;
  }
  /** wie jou tegenkomt kijkt even op */
  hoofd(p, dt, jij) {
    let om = 0;
    if (jij) {
      const dx = jij.x - p.x,
        dz = jij.z - p.z,
        d = Math.hypot(dx, dz),
        a = hoekje(Math.atan2(-dx, -dz) - p.kijk);
      if (d < 7 && d > 0.3 && Math.abs(a) < 1.5) om = klem(a, -0.95, 0.95);
    }
    p.om += (om - p.om) * demp(dt, 4);
  }
  /** de hond loopt schuin voor de baas en snuffelt links en rechts */
  hond(g, dt) {
    const h = g.hond,
      [p] = g.L,
      t = (h.t = (h.t || 0) + dt),
      s = Math.sin(p.kijk),
      c = Math.cos(p.kijk),
      voor = 0.75 + 0.35 * Math.sin(t * 0.31 + g.i),
      // aan de rechterkant, waar de hand met de riem is
      zij = 0.42 + 0.16 * Math.sin(t * 0.53),
      X = p.x - s * voor + c * zij,
      Z = p.z - c * voor - s * zij,
      k = dt ? demp(dt, 3.2) : 1,
      mx = (X - h.x) * k,
      mz = (Z - h.z) * k,
      v = dt ? Math.hypot(mx, mz) / dt : 0;
    h.x += mx;
    h.z += mz;
    h.y = p.y;
    h.v += (Math.min(v, 4) - h.v) * (dt ? demp(dt, 10) : 1);
    h.loop += h.v * dt;
    const naar = v > 0.3 ? Math.atan2(-mx, -mz) : h.kijk;
    h.kijk = dt ? h.kijk + hoekje(naar - h.kijk) * demp(dt, 5) : p.kijk;
    h.snuffel = klem((h.snuffel || 0) + (h.v < 0.25 ? dt : -dt) * 1.6, 0, 1);
    h.tijd = t;
  }
}
