// De bovenleiding op het spoor: betonnen spitsbogen over beide sporen, uit twee halve bogen met een scharnier in de top.
// De meeste zijn open als een ladder, een enkele is dicht en houdt met tuien de spanning in de draden.
// Maten vanaf de bovenkant van de rails: rijdraad 5,5 m, draagkabel 8,5 m, 9,8 m tussen de voeten.
import * as T from 'three';
import { KOP } from './glsl.js';
import { Vorm, VAST_F, draadMat } from './vorm.js';

const RAIL = 0.33, // bovenkant van de rails, gelijk aan bouw/bodem.py
  DRAAD = 5.5 + RAIL,
  KABEL = 8.5 + RAIL,
  ZAK = 1.05, // zoveel hangt de draagkabel door
  VOET = 4.9,
  DIK = 0.15, // halve dikte in de rijrichting
  DICHTBIJ = 170,
  BETON = 9,
  // hart van een halve boog: [opzij, hoogte, halve breedte van het beton], dun bij de voet en bij het scharnier
  BOOG = [
    [4.9, 0, 0.17],
    [4.9, 1.5, 0.19],
    [4.88, 3.2, 0.23],
    [4.82, 4.6, 0.27],
    [4.68, 5.8, 0.3],
    [4.38, 6.95, 0.32],
    [3.86, 8, 0.32],
    [3.1, 8.85, 0.3],
    [2.1, 9.5, 0.26],
    [1.05, 9.95, 0.2],
    [0, 10.25, 0.13],
  ],
  OPEN = [2, 8]; // tussen deze punten zitten de gaten

/** punt op de boog: t telt de punten uit BOOG */
function op(t) {
  const i = Math.min(BOOG.length - 2, Math.floor(t)),
    f = t - i,
    a = BOOG[i],
    b = BOOG[i + 1],
    m = a.map((q, k) => q + (b[k] - q) * f),
    l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  return { x: m[0], y: m[1], h: m[2], nx: -(b[1] - a[1]) / l, ny: (b[0] - a[0]) / l };
}
/** een stuk beton langs de boog, tussen twee afstanden van het hart (-1 buiten, 1 binnen) */
function stuk(V, kant, p, q, a, b) {
  const plek = (r, u, z) => [kant * (r.x + r.nx * r.h * u), r.y + r.ny * r.h * u, z],
    vlak = (h, n) => V.vlak(h, n, BETON);
  for (const z of [-DIK, DIK]) vlak([plek(p, a, z), plek(q, a, z), plek(q, b, z), plek(p, b, z)], [0, 0, Math.sign(z)]);
  for (const [u, s] of [
    [a, -1],
    [b, 1],
  ])
    vlak([plek(p, u, -DIK), plek(q, u, -DIK), plek(q, u, DIK), plek(p, u, DIK)], [s * kant * p.nx, s * p.ny, 0]);
}
function staaf(V, a, b, r, k) {
  const d = b.map((q, i) => (q - a[i]) / 2),
    l = Math.hypot(...d),
    u = Math.abs(d[2]) > l * 0.9 ? [1, 0, 0] : [-d[1] / Math.hypot(d[0], d[1]), d[0] / Math.hypot(d[0], d[1]), 0],
    w = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]].map((q) => (q / l) * r);
  V.blok(
    a.map((q, i) => q + d[i]),
    d,
    u.map((q) => q * r),
    w,
    k,
  );
}
/** soort: 0 open, 1 gesloten, 2 gesloten met tuien; van ver blijft alleen de boog over */
function portaal(soort, ver) {
  const V = new Vorm(),
    n = BOOG.length - 1,
    spoor = 1.97; // hart van het spoor vanaf het midden
  for (const kant of [-1, 1]) {
    for (let i = 0; i < n; i += ver ? 2 : 1) {
      const p = op(i),
        q = op(Math.min(n, i + (ver ? 2 : 1)) - 1e-6);
      if (!soort && !ver && i >= OPEN[0] && i < OPEN[1]) {
        stuk(V, kant, p, q, -1, -0.52);
        stuk(V, kant, p, q, 0.52, 1);
      } else stuk(V, kant, p, q, -1, 1);
    }
    if (!soort && !ver)
      for (let t = OPEN[0] + 0.02; t < OPEN[1]; t += 0.74) stuk(V, kant, op(t), op(t + 0.13), -0.55, 0.55);
    // tuien aan beide kanten, naar een blok in de berm
    if (soort === 2) {
      staaf(V, [kant * VOET, 6.2, 0], [kant * VOET, 0.3, 10.4], ver ? 0.03 : 0.018, 0);
      V.doos(kant * VOET - 0.35, kant * VOET + 0.35, 0, 0.4, 9.9, 11, BETON);
    }
    if (ver) continue;
    V.doos(kant * VOET - 0.42, kant * VOET + 0.42, 0, 0.32, -0.42, 0.42, BETON);
    // stalen V in het midden, met de armen die de rijdraad op zijn plek houden
    staaf(V, [kant * 1.75, 9.4, 0], [kant * 0.06, 6.55, 0], 0.035, 0);
    staaf(V, [kant * 1.66, 9.25, 0], [kant * 1.44, 8.88, 0], 0.075, 1);
    staaf(V, [kant * 0.05, 6.6, 0], [kant * 1.5, 6.28, 0], 0.022, 0);
    staaf(V, [kant * 0.35, 6.53, 0], [kant * 0.75, 6.45, 0], 0.06, 1);
    staaf(V, [kant * 1.5, 6.28, 0], [kant * spoor, DRAAD + 0.03, 0], 0.014, 0);
    // de draagkabel hangt aan een isolator onder de boog
    staaf(V, [kant * spoor, 9.42, 0], [kant * spoor, 9.28, 0], 0.03, 0);
    staaf(V, [kant * spoor, 9.28, 0], [kant * spoor, 8.93, 0], 0.075, 1);
    staaf(V, [kant * spoor, 8.93, 0], [kant * spoor, KABEL, 0], 0.03, 0);
  }
  if (!ver) V.doos(-0.05, 0.05, 6.4, 6.72, -0.05, 0.05, 0);
  return V.klaar(new T.InstancedBufferGeometry());
}

export class Bovenleiding {
  /** lijnen = de twee sporen, portalen = [x, y, soort] uit spoor.json */
  constructor(M, lijnen, portalen, overweg) {
    this.g = new T.Group();
    // onder een viaduct staat geen boog, en daar hangt de draagkabel laag
    this.onder = (x, z) => (M.dek?.bij(x, z) || []).filter((p) => p.y > 5);
    this.P = this.plekken(lijnen, portalen).filter((p) => !this.onder(p.x, p.z).some((q) => q.d < q.b + 7));
    const mat = new T.RawShaderMaterial({
      glslVersion: T.GLSL3,
      uniforms: { ...M.U, uLamp: { value: new T.Vector4() }, uNr: { value: 0 } },
      side: T.DoubleSide,
      vertexShader:
        KOP +
        `
          in vec3 position,a_n,i_m;
          in float a_k;
          uniform mat4 viewMatrix,projectionMatrix;
          out vec3 vP,vN,vL;
          flat out float vK;
          void main(){
            float c=cos(i_m.z),s=sin(i_m.z);
            mat2 R=mat2(c,-s,s,c);
            vL=position;
            vP=vec3(R*position.xz,position.y).xzy+vec3(i_m.x,0.,i_m.y);
            vN=vec3(R*a_n.xz,a_n.y).xzy;
            vK=a_k;
            gl_Position=projectionMatrix*(viewMatrix*vec4(vP,1.));
          }
        `,
      fragmentShader: VAST_F,
    });
    // per soort een net voor dichtbij en een voor ver
    this.sets = [0, 1, 2].map((soort) =>
      [false, true].map((ver) => {
        const g = portaal(soort, ver),
          A = new T.InstancedBufferAttribute(new Float32Array(this.P.length * 3), 3).setUsage(T.DynamicDrawUsage),
          o = new T.Mesh(g, mat);
        g.setAttribute('i_m', A);
        g.instanceCount = 0;
        o.frustumCulled = false;
        this.g.add(o);
        return { g, A, o, n: 0 };
      }),
    );
    this.maakDraden(M, lijnen, overweg);
  }
  /** de echte portalen in het dorp; daarbuiten gaat de rij door met dezelfde afstand */
  plekken([a, b], portalen) {
    const u = {},
      zet = (s, soort) => {
        a.op(s, 0, u);
        const [t] = b.bij(u.x, u.z),
          p = { ...u },
          q = b.op(t, 0, {}),
          l = Math.hypot(q.x - p.x, q.z - p.z);
        // +x dwars over het spoor, +z naar het zuiden: spoor 0 loopt die kant op
        let kx = (q.x - p.x) / l,
          kz = (q.z - p.z) / l;
        if (-kz * p.dx + kx * p.dz < 0) [kx, kz] = [-kx, -kz];
        return { s, t, soort, x: (p.x + q.x) / 2, z: (p.z + q.z) / 2, kx, kz, r: Math.atan2(-kz, kx) };
      },
      P = portalen.map(([x, y, soort]) => zet(a.bij(x, -y)[0], soort)).sort((p, q) => p.s - q.s),
      n = P.length;
    for (let s = P[0].s - 62; s > 5; s -= 62) P.push(zet(s, 0));
    for (let s = P[n - 1].s + 70; s < a.lang - 5; s += 70) P.push(zet(s, 0));
    return P.sort((p, q) => p.s - q.s);
  }
  /** draagkabel, rijdraad en de hangers ertussen */
  maakDraden(M, lijnen, overweg) {
    const P = [],
      R = [],
      S = [],
      I = [],
      u = {},
      punt = (y, dx, dy, dz, dik) => {
        for (const z of [-1, 1]) {
          P.push(u.x, y, u.z);
          R.push(dx, dy, dz);
          S.push(z * dik);
        }
        return S.length;
      },
      lap = (n) => I.push(n - 4, n - 3, n - 2, n - 2, n - 3, n - 1);
    lijnen.forEach((l, b) => {
      const H = this.P.map((p) => (b ? p.t : p.s)).sort((p, q) => p - q);
      for (let i = 1; i < H.length; i++) {
        const van = H[i - 1],
          vak = H[i] - van,
          y = (t) => KABEL - ZAK * 4 * t * (1 - t);
        for (const kabel of [true, false])
          for (let k = 0; k <= 10; k++) {
            const t = k / 10;
            l.op(van + t * vak, 0, u);
            const n = kabel
              ? punt(
                  Math.min(y(t), ...this.onder(u.x, u.z).map((q) => 6.2 + Math.max(0, q.d - q.b) * 0.15)),
                  u.dx,
                  (-ZAK * 4 * (1 - 2 * t)) / vak,
                  u.dz,
                  0.012,
                )
              : punt(DRAAD, u.dx, 0, u.dz, 0.012);
            if (k) lap(n);
          }
        // hangers alleen waar je er onderdoor kunt kijken
        if (Math.abs(van - overweg.kruis[b]) > 1000) continue;
        for (let k = 1; k < 9; k++) {
          l.op(van + (k / 9) * vak, 0, u);
          if (this.onder(u.x, u.z).length) continue;
          punt(DRAAD, 0, 1, 0, 0.005);
          lap(punt(y(k / 9), 0, 1, 0, 0.005));
        }
      }
    });
    const d = new T.BufferGeometry();
    d.setAttribute('position', new T.BufferAttribute(new Float32Array(P), 3));
    d.setAttribute('a_r', new T.BufferAttribute(new Float32Array(R), 3));
    d.setAttribute('a_s', new T.BufferAttribute(new Float32Array(S), 1));
    d.setIndex(I);
    const draad = new T.Mesh(d, draadMat(M.U));
    draad.frustumCulled = false;
    draad.renderOrder = 8;
    this.g.add(draad);
  }
  /** kiest per portaal het net, en alleen opnieuw als je een eind verder bent */
  bij(oog, f) {
    const v = this.van;
    if (v && Math.hypot(v[0] - oog.x, v[1] - oog.z) < 15 && v[2] === f) return;
    this.van = [oog.x, oog.z, f];
    for (const [a, b] of this.sets) a.n = b.n = 0;
    for (const p of this.P) {
      const d = Math.hypot(p.x - oog.x, p.z - oog.z);
      if (d > 1500 * f) continue;
      const q = this.sets[p.soort][d < DICHTBIJ * f ? 0 : 1];
      q.A.setXYZ(q.n++, p.x, p.z, p.r);
    }
    for (const q of this.sets.flat()) {
      q.g.instanceCount = q.n;
      q.o.visible = q.n > 0;
      q.A.needsUpdate = true;
    }
  }
  /** sta je tegen een van de betonnen voeten aan? */
  raak(x, z) {
    for (const p of this.P) {
      const dx = x - p.x,
        dz = z - p.z;
      if (dx * dx + dz * dz > 36) continue;
      if (Math.abs(Math.abs(dx * p.kx + dz * p.kz) - VOET) < 0.42 && Math.abs(dz * p.kx - dx * p.kz) < 0.42)
        return this;
    }
    return null;
  }
}
