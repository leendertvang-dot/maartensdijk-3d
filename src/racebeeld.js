// Wat er bij een race in beeld komt: tegenstanders, startboog, bochtschilden, schansen en de vlammen van de turbo.
import * as T from 'three';
import { KOP, LICHT, VLAKTE } from './glsl.js';
import { Schaduwen } from './verkeer.js';
import { SCHANS } from './race.js';

// een race leent de nummers van het verkeer op de Dorpsweg, dat rijdt dan niet
const NRS = [3, 4, 5, 6, 7],
  AUTOS = [
    [1, 4],
    [0, 9],
    [2, 6],
    [1, 0],
    [0, 7],
  ],
  WIT = [0.62, 0.62, 0.6],
  ROOD = [0.5, 0.02, 0.015],
  ZWART = [0.012, 0.012, 0.013],
  GEEL = [0.62, 0.36, 0.01],
  BLAUW = [0.008, 0.07, 0.24],
  GRIJS = [0.2, 0.21, 0.22];

const vert =
    KOP +
    `
      in vec3 position,a_n,a_k;
      uniform mat4 viewMatrix,projectionMatrix;
      out vec3 vP,vN,vK;
      void main(){
        vP=position;
        vN=a_n;
        vK=a_k;
        gl_Position=projectionMatrix*(viewMatrix*vec4(position,1.));
        gl_Position.z-=.00002*gl_Position.w;
      }
    `,
  frag =
    KOP +
    LICHT +
    VLAKTE +
    `
      in vec3 vP,vN,vK;
      out vec4 o;
      void main(){
        vec3 N=normalize(vN),V=normalize(uOog-vP);
        if(dot(N,V)<0.)N=-N;
        float nl=max(dot(N,uZon),0.),z=nl>0.?zonvrij(vP,N):0.;
        vec3 c=vK*(EZ*nl*z+omgeving(N))*PI1;
        o=vec4(klaar(c,vP),1.);
      }
    `;

/** verzamelt vlakken met een kleur; elk vlak heeft vier hoeken */
class Bouwsel {
  constructor() {
    this.P = [];
    this.N = [];
    this.K = [];
    this.I = [];
  }
  vlak(a, b, c, d, kleur) {
    const u = b.map((v, i) => v - a[i]),
      w = d.map((v, i) => v - a[i]),
      n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]],
      l = Math.hypot(...n) || 1,
      k = this.P.length / 3;
    for (const p of [a, b, c, d]) {
      this.P.push(...p);
      this.N.push(...n.map((v) => v / l));
      this.K.push(...kleur);
    }
    this.I.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  /** blok: q = plek en richting van de weg, van en tot in [langs, rechts, hoog] */
  blok(q, [s0, o0, y0], [s1, o1, y1], kleur) {
    const p = (s, o, y) => [q.x + q.dx * s - q.dz * o, y, q.z + q.dz * s + q.dx * o],
      A = [p(s0, o0, y0), p(s1, o0, y0), p(s1, o1, y0), p(s0, o1, y0)],
      B = [p(s0, o0, y1), p(s1, o0, y1), p(s1, o1, y1), p(s0, o1, y1)];
    this.vlak(B[0], B[3], B[2], B[1], kleur);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      this.vlak(A[i], B[i], B[j], A[j], kleur);
    }
  }
  mesh(U) {
    const g = new T.BufferGeometry();
    for (const [n, l] of [
      ['position', this.P],
      ['a_n', this.N],
      ['a_k', this.K],
    ])
      g.setAttribute(n, new T.BufferAttribute(new Float32Array(l), 3));
    g.setIndex(this.I);
    const o = new T.Mesh(
      g,
      new T.RawShaderMaterial({
        glslVersion: T.GLSL3,
        uniforms: U,
        side: T.DoubleSide,
        vertexShader: vert,
        fragmentShader: frag,
      }),
    );
    o.frustumCulled = false;
    o.matrixAutoUpdate = false;
    return o;
  }
}

export class RaceBeeld {
  constructor(M) {
    this.M = M;
    this.g = new T.Group();
    this.g.visible = false;
    M.voertuigen.add(this.g);
    this.L = [];
    this.race = null;
    M.leven.push(this);
  }
  begin(race) {
    this.stop();
    const { M } = this;
    this.race = race;
    this.schaduw ||= new Schaduwen(M, NRS.length);
    this.g.add(this.schaduw.o);
    this.autos ||= AUTOS.map(([soort, lak], i) => M.D.los(soort, lak, NRS[i]));
    this.L = race.L.map((a, i) => {
      const auto = this.autos[i];
      this.g.add(auto.g);
      Object.assign(a, {
        nu: new T.Matrix4(),
        vorig: new T.Matrix4(),
        maat: [4.4, 1.9, 1.35],
        rol: 0,
        sprong: true,
      });
      return { a, auto, nr: NRS[i] };
    });
    this.vast = this.bouw(race);
    this.g.add(this.vast);
    this.g.visible = true;
    this.tik(0);
  }
  stop() {
    this.g.visible = false;
    this.g.clear();
    this.vast?.geometry.dispose();
    this.vast?.material.dispose();
    this.vast = this.race = null;
    this.L = [];
  }
  tik(dt) {
    for (const { a, auto } of this.L) {
      const y = this.M.ophoging?.(a.x, a.z) || 0;
      a.rol += (a.v / 0.33) * dt;
      auto.zet(a.x, 0.02 + y, a.z, a.kijk, a.rol, a.rem);
      a.vorig.copy(a.nu);
      a.nu.makeRotationY(a.kijk).setPosition(a.x, y, a.z);
      if (a.sprong) a.vorig.copy(a.nu);
      a.sprong = false;
    }
  }
  /** voor het tekenen: detail naar afstand */
  bij(oog, f) {
    if (!this.race) return;
    for (const { a, auto } of this.L) auto.bij(Math.hypot(a.x - oog.x, a.z - oog.z, oog.y), f);
    this.schaduw.zet(this.race.L, oog);
  }
  dingen() {
    return this.L.map(({ a, nr }) => [nr, a.nu, a.vorig]);
  }
  bouw(race) {
    const { B, schansen, streep, eind } = race,
      b = new Bouwsel();
    this.boog(b, B.op(streep));
    if (!B.rond) this.boog(b, B.op(eind));
    for (const q of schansen) this.schans(b, q);
    this.schilden(b, B);
    return b.mesh(this.M.U);
  }
  /** boog met een geblokte rand over de weg, en een geblokte streep eronder */
  boog(b, q) {
    const vast = (o) => this.M.vast(q.x - q.dz * o, q.z + q.dx * o),
      // de poten staan naast de rijbaan, niet in een heg of een boom
      naast = (kant, o) => {
        for (let e = Math.abs(o) + 1.5; e < Math.abs(o) + 4; e += 0.25) if (!vast(kant * e)) return kant * e;
        return kant * (Math.abs(o) + 1.5);
      },
      l = naast(-1, q.links - 0.2),
      r = naast(1, q.rechts + 0.2),
      H = 5.2,
      n = Math.max(8, Math.round((r - l) / 0.55)),
      w = (r - l) / n;
    for (const o of [l, r]) {
      b.blok(q, [-0.16, o - 0.16, 0], [0.16, o + 0.16, H + 1.2], GRIJS);
      b.blok(q, [-0.5, o - 0.5, 0], [0.5, o + 0.5, 0.18], ZWART);
    }
    b.blok(q, [-0.1, l, H], [0.1, r, H + 1.1], BLAUW);
    for (let i = 0; i < n; i++)
      for (const [j, y] of [
        [0, H],
        [1, H + 0.88],
      ])
        b.blok(q, [-0.13, l + i * w, y], [0.13, l + (i + 1) * w, y + 0.24], (i + j) % 2 ? WIT : ZWART);
    for (let i = 0, m = Math.round((q.rechts - q.links + 2) / 0.5); i < m; i++)
      for (let j = 0; j < 3; j++)
        b.blok(
          q,
          [j * 0.5, q.links - 1 + i * 0.5, 0.012],
          [(j + 1) * 0.5, q.links - 0.5 + i * 0.5, 0.03],
          (i + j) % 2 ? WIT : ZWART,
        );
  }
  schans(b, q) {
    const { lang, breed, hoog } = SCHANS,
      n = 10,
      h = (f) => hoog * f * Math.min(1, 0.35 + f * 1.6),
      p = (s, o, y) => [q.x + q.dx * s - q.dz * o, y, q.z + q.dz * s + q.dx * o],
      half = breed / 2;
    for (let i = 0; i < n; i++) {
      const f0 = i / n,
        f1 = (i + 1) / n,
        s0 = f0 * lang,
        s1 = f1 * lang,
        y0 = h(f0) + 0.012,
        y1 = h(f1) + 0.012;
      // punten die de kant op wijzen waar je heen moet
      for (const k of [-1, 1])
        b.vlak(
          p(s0, 0, y0),
          p(s1, 0, y1),
          p(s1, k * half, y1),
          p(s0, k * half, y0),
          (i >> 1) % 2 ? GEEL : [0.05, 0.052, 0.055],
        );
      for (const k of [-half, half]) b.vlak(p(s0, k, 0), p(s1, k, 0), p(s1, k, y1), p(s0, k, y0), i % 2 ? ROOD : WIT);
    }
    b.vlak(p(lang, -half, 0), p(lang, half, 0), p(lang, half, hoog), p(lang, -half, hoog), GRIJS);
  }
  /** rood met witte pijlen aan de buitenkant van scherpe bochten */
  schilden(b, B) {
    const { M } = this;
    for (let s = 12, vrij = 0; s < B.lang - 12; s += 2) {
      const q = B.op(s);
      if (Math.abs(q.krom) < 0.022 || s < vrij) continue;
      const kant = -Math.sign(q.krom), // buitenkant
        rand = kant > 0 ? q.rechts + 1.1 : q.links - 1.1;
      // gezien vanaf waar je aankomt
      const van = B.op(s - 24);
      for (let e = 0.9; e < 4.5; e += 0.3) {
        const o = rand + kant * e,
          x = q.x - q.dz * o,
          z = q.z + q.dx * o;
        if ([-0.7, 0, 0.7].some((d) => M.vast(x + d * q.dz, z - d * q.dx) || M.vast(x + d * q.dx, z + d * q.dz)))
          continue;
        const l = Math.hypot(x - van.x, z - van.z),
          r = { x, z, dx: (x - van.x) / l, dz: (z - van.z) / l };
        for (const o of [-0.55, 0.55]) b.blok(r, [0.03, o - 0.03, 0], [0.09, o + 0.03, 1.5], GRIJS);
        b.blok(r, [0, -0.75, 0.75], [0.03, 0.75, 1.5], ROOD);
        const naar = Math.sign(q.krom),
          p = (o, y) => [r.x - r.dx * 0.012 - r.dz * o, y, r.z - r.dz * 0.012 + r.dx * o];
        for (const m of [-0.42, 0.08])
          for (const k of [-1, 1]) {
            const y = (v) => 1.125 + k * v;
            b.vlak(
              p(naar * m, y(0.3)),
              p(naar * (m + 0.18), y(0.3)),
              p(naar * (m + 0.44), y(0)),
              p(naar * (m + 0.26), y(0)),
              WIT,
            );
          }
        vrij = s + 7;
        break;
      }
    }
  }
}

/** twee vlammen uit de uitlaten zolang de turbo aan staat; hangt aan de carrosserie */
export class Vlam {
  constructor(auto) {
    this.auto = auto;
    this.U = { ...auto.M.U, uKracht: { value: 0 }, uKlok: { value: 0 } };
    const P = [],
      I = [],
      n = 10;
    for (const kant of [-0.56, 0.56])
      for (const [dik, lang] of [
        [0.075, 1.15],
        [0.045, 0.6],
      ]) {
        const k = P.length / 3;
        for (let i = 0; i < n; i++) {
          const w = (i / n) * 2 * Math.PI;
          P.push(kant + Math.cos(w) * dik, 0.29 + Math.sin(w) * dik, 0);
        }
        P.push(kant, 0.3, lang);
        for (let i = 0; i < n; i++) I.push(k + i, k + ((i + 1) % n), k + n);
      }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(P), 3));
    g.setIndex(I);
    this.o = new T.Mesh(
      g,
      new T.RawShaderMaterial({
        glslVersion: T.GLSL3,
        uniforms: this.U,
        side: T.DoubleSide,
        vertexShader:
          KOP +
          `
            in vec3 position;
            uniform mat4 modelMatrix,viewMatrix,projectionMatrix;
            uniform float uKracht,uKlok;
            out float vL;
            void main(){
              vL=position.z;
              vec3 p=position;
              p.z=2.24+p.z*uKracht*(.8+.2*sin(uKlok*83.+p.x*9.)+.12*sin(uKlok*131.));
              gl_Position=projectionMatrix*(viewMatrix*(modelMatrix*vec4(p,1.)));
            }
          `,
        fragmentShader:
          KOP +
          `
            in float vL;
            out vec4 o;
            void main(){
              // van wit bij de uitlaat naar blauw en oranje aan de punt
              vec3 c=mix(vec3(.75,.88,1.),vec3(.15,.38,1.),smoothstep(0.,.35,vL));
              c=mix(c,vec3(1.,.42,.08),smoothstep(.35,.95,vL));
              o=vec4(c,1.-19./255.);
            }
          `,
      }),
    );
    this.o.frustumCulled = false;
    this.o.visible = false;
    auto.kast.add(this.o);
  }
  tik(dt) {
    const k = this.auto.druk;
    this.o.visible = k > 0.06;
    this.U.uKracht.value = k;
    this.U.uKlok.value = (this.U.uKlok.value + dt) % 100;
  }
}
