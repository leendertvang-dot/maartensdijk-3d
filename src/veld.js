// Het voetbalveld op het schoolplein: kunstgras met lijnen, doelen met een net dat meegeeft, boarding en vangnetten.
import * as T from 'three';
import { KOP, LICHT, VLAKTE } from './glsl.js';
import { VELD } from './wedstrijd.js';

/** midden van het veld in de wereld; langs = oost-west, de school staat aan de overkant van de camera */
export const PLEK = { x: -794, z: 265, y: 0.055 }; // y: het kunstgras ligt net boven de tegels
// nummers van de lagen in dorp.json
const HOUT = 7,
  VERF = 27;
const { L, B, doel, hoog, diep, rand, bord } = VELD,
  X = L + rand,
  Z = B + rand,
  NET = 3.4, // hoogte van het vangnet
  POORT = 1.3; // halve breedte van de doorgang, aan de kant van de camera

/** dozen en buizen in het formaat van wereld.js: centimeters, met de materialen van het dorp */
class Stapel {
  constructor() {
    this.P = [];
    this.N = [];
    this.U = [];
    this.K = [];
    this.I = [];
  }
  vlak(q, n, uv, laag, t, ao = [1, 1, 1, 1]) {
    const o = this.P.length / 4;
    q.forEach((p, i) => {
      this.P.push(...p.map((v) => Math.round(v * 100)), 0);
      this.N.push(...n.map((v) => Math.round(v * 127)), Math.round(ao[i] * 127));
      this.U.push(...uv[i].map((v) => Math.round(v * 100)));
      this.K.push(...t.map((v) => Math.round(Math.min(1, v / 2) * 255)), laag);
    });
    this.I.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  kist(x0, x1, y0, y1, z0, z1, laag, t) {
    const voet = y0 < 0.1 ? 0.55 : 1, // onderaan valt er minder licht op
      ao = [voet, voet, 1, 1],
      s = (a, b, c, d) => [
        [a, y0],
        [b, y0],
        [c, y1],
        [d, y1],
      ];
    this.vlak(
      [
        [x0, y0, z1],
        [x1, y0, z1],
        [x1, y1, z1],
        [x0, y1, z1],
      ],
      [0, 0, 1],
      s(x0, x1, x1, x0),
      laag,
      t,
      ao,
    );
    this.vlak(
      [
        [x1, y0, z0],
        [x0, y0, z0],
        [x0, y1, z0],
        [x1, y1, z0],
      ],
      [0, 0, -1],
      s(x1, x0, x0, x1),
      laag,
      t,
      ao,
    );
    this.vlak(
      [
        [x1, y0, z1],
        [x1, y0, z0],
        [x1, y1, z0],
        [x1, y1, z1],
      ],
      [1, 0, 0],
      s(z1, z0, z0, z1),
      laag,
      t,
      ao,
    );
    this.vlak(
      [
        [x0, y0, z0],
        [x0, y0, z1],
        [x0, y1, z1],
        [x0, y1, z0],
      ],
      [-1, 0, 0],
      s(z0, z1, z1, z0),
      laag,
      t,
      ao,
    );
    const d = (a, b) => [a, b];
    this.vlak(
      [
        [x0, y1, z1],
        [x1, y1, z1],
        [x1, y1, z0],
        [x0, y1, z0],
      ],
      [0, 1, 0],
      [d(x0, z1), d(x1, z1), d(x1, z0), d(x0, z0)],
      laag,
      t,
    );
  }
  buis(a, b, r, laag, t, n = 8) {
    const A = new T.Vector3(...a),
      d = new T.Vector3(...b).sub(A),
      l = d.length(),
      u = new T.Vector3(0, 1, 0).cross(d.normalize());
    if (u.length() < 0.1) u.set(1, 0, 0);
    u.normalize();
    const w = new T.Vector3().crossVectors(d, u);
    const op = (i) => {
      const h = (i / n) * 2 * Math.PI;
      return new T.Vector3().addScaledVector(u, Math.cos(h)).addScaledVector(w, Math.sin(h));
    };
    for (let i = 0; i < n; i++) {
      const p = op(i),
        q = op(i + 1),
        m = op(i + 0.5).toArray(),
        P = (v, s) => new T.Vector3().copy(A).addScaledVector(v, r).addScaledVector(d, s).toArray();
      this.vlak(
        [P(p, 0), P(q, 0), P(q, l), P(p, l)],
        m,
        [
          [0, 0],
          [0.1, 0],
          [0.1, l],
          [0, l],
        ],
        laag,
        t,
      );
    }
  }
  /** naar de wereld: mesh met het materiaal van het dorp, en een die schaduw geeft */
  zet(M) {
    const g = new T.BufferGeometry(),
      c = new T.Vector3(PLEK.x, 0, PLEK.z);
    g.setAttribute('a_p', new T.BufferAttribute(new Int16Array(this.P), 4));
    g.setAttribute('a_n', new T.BufferAttribute(new Int8Array(this.N), 4, true));
    g.setAttribute('a_u', new T.BufferAttribute(new Int16Array(this.U), 2));
    g.setAttribute('a_k', new T.BufferAttribute(new Uint8Array(this.K), 4, true));
    g.setIndex(this.I);
    g.boundingSphere = new T.Sphere(c, 24);
    const d = M.W.diep.clone();
    d.uniforms.uBlok = { value: c };
    const o = new T.Mesh(g, M.W.stof(c)),
      s = new T.Mesh(g, d);
    for (const m of [o, s]) m.matrixAutoUpdate = false;
    o.renderOrder = 1;
    s.userData.bol = new T.Box3(new T.Vector3(c.x - 20, 0, c.z - 13), new T.Vector3(c.x + 20, 4, c.z + 13));
    return [o, s];
  }
}

const glas = (U, vert, frag, uit = {}) =>
  new T.RawShaderMaterial({
    glslVersion: T.GLSL3,
    uniforms: U,
    vertexShader: KOP + vert,
    fragmentShader: KOP + LICHT + VLAKTE + frag,
    side: T.DoubleSide,
    transparent: true,
    depthWrite: false,
    blending: T.CustomBlending,
    blendSrc: T.SrcAlphaFactor,
    blendDst: T.OneMinusSrcAlphaFactor,
    // de alfa van het beeld is van de bewegingsvector
    blendSrcAlpha: T.ZeroFactor,
    blendDstAlpha: T.OneFactor,
    ...uit,
  });

export class Veld {
  constructor(M) {
    this.M = M;
    this.g = new T.Group();
    M.sc.add(this.g);
    this.dicht = false;
    this.bouw();
    this.mat();
    this.netten();
  }
  bouw() {
    const { M } = this,
      vast = new Stapel(),
      voor = new Stapel(),
      wit = [1.7, 1.7, 1.66],
      staal = [0.32, 0.42, 0.36],
      plank = [1.02, 0.98, 0.9],
      schot = (s, x0, x1, z0, z1) => {
        s.kist(x0, x1, 0.06, bord - 0.05, z0, z1, HOUT, plank);
        s.kist(x0 - 0.02, x1 + 0.02, bord - 0.05, bord, z0 - 0.02, z1 + 0.02, VERF, [0.62, 0.66, 0.62]);
      },
      paal = (s, x, z, h) => s.kist(x - 0.035, x + 0.035, 0, h, z - 0.035, z + 0.035, VERF, staal);
    for (const s of [-1, 1]) {
      // achter de doelen: boarding tot aan de palen
      for (const [a, b] of [
        [-Z, -doel - 0.12],
        [doel + 0.12, Z],
      ])
        schot(vast, s > 0 ? X : -X - 0.05, s > 0 ? X + 0.05 : -X, a, b);
      for (let z = -Z; z <= Z + 0.01; z += (2 * Z) / 6) paal(vast, s * (X + 0.09), z, NET);
      // doel: palen, lat, en een lichter frame dat het net draagt
      const x = s * L,
        a = s * (L + diep);
      for (const z of [-doel, doel]) {
        vast.buis([x, 0, z], [x, hoog + 0.05, z], 0.05, VERF, wit, 10);
        vast.buis([x, hoog, z], [a - s * 0.25, hoog, z], 0.022, VERF, wit, 6);
        vast.buis([a - s * 0.25, hoog, z], [a, 0.03, z], 0.022, VERF, wit, 6);
        vast.buis([x, 0.03, z], [a, 0.03, z], 0.025, VERF, wit, 6);
      }
      vast.buis([x, hoog, -doel - 0.05], [x, hoog, doel + 0.05], 0.05, VERF, wit, 10);
      vast.buis([a, 0.03, -doel], [a, 0.03, doel], 0.025, VERF, wit, 6);
      vast.buis([a - s * 0.25, hoog, -doel], [a - s * 0.25, hoog, doel], 0.022, VERF, wit, 6);
    }
    schot(vast, -X, X, -Z - 0.05, -Z);
    for (let i = 0; i <= 8; i++) paal(vast, -X + (i * X) / 4, -Z - 0.09, NET);
    // de kant van de camera gaat weg zodra er gespeeld wordt, anders kijk je tegen de planken aan
    schot(voor, -X, -POORT, Z, Z + 0.05);
    schot(voor, POORT, X, Z, Z + 0.05);
    for (const x of [-X, -0.68 * X, -0.37 * X, -POORT, POORT, 0.37 * X, 0.68 * X, X])
      paal(voor, x, Z + 0.09, bord + 0.1);
    [this.vast, this.vastS] = vast.zet(M);
    [this.voor, this.voorS] = voor.zet(M);
    M.sc.add(this.vast, this.voor);
    M.sch.add(this.vastS, this.voorS);
    M.schp = null; // schaduwkaart opnieuw
  }
  /** kunstgras met de lijnen erin; alles wordt per beeldpunt uitgerekend, dus van dichtbij en van ver scherp */
  mat() {
    const g = new T.BufferGeometry(),
      a = X + 0.03,
      b = Z + 0.03;
    g.setAttribute('position', new T.BufferAttribute(new Float32Array([-a, -b, -a, b, a, b, a, -b]), 2));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.boundingSphere = new T.Sphere(new T.Vector3(PLEK.x, 0, PLEK.z), 24);
    const o = new T.Mesh(
      g,
      new T.RawShaderMaterial({
        glslVersion: T.GLSL3,
        uniforms: this.M.U,
        vertexShader:
          KOP +
          `
            in vec2 position;
            uniform mat4 viewMatrix,projectionMatrix;
            out vec3 vP;
            out vec2 vC;
            void main(){
              vC=position;
              vP=vec3(position.x+${PLEK.x.toFixed(1)},${PLEK.y.toFixed(3)},position.y+${PLEK.z.toFixed(1)});
              gl_Position=projectionMatrix*(viewMatrix*vec4(vP,1.));
              gl_Position.z-=.00004*gl_Position.w;
            }
          `,
        fragmentShader:
          KOP +
          LICHT +
          VLAKTE +
          `
            in vec3 vP;
            in vec2 vC;
            uniform sampler2DArray tLaag;
            out vec4 o;
            void main(){
              const vec3 N=vec3(0.,1.,0.);
              vec2 q=abs(vC);
              float w=length(fwidth(vC))*.6+.004,m=9.;
              // zijlijnen, middellijn, middencirkel, doelgebieden en stippen
              m=min(m,abs(max(q.x-${L.toFixed(1)},q.y-${B.toFixed(1)})));
              if(q.y<${B.toFixed(1)})m=min(m,q.x);
              m=min(m,abs(length(vC)-2.6));
              if(q.x<${L.toFixed(1)}){
                m=min(m,abs(length(vec2(${L.toFixed(1)}-q.x,max(q.y-${doel.toFixed(1)},0.)))-4.4));
                m=min(m,length(vC-vec2(sign(vC.x)*${(L - 6).toFixed(1)},0.))-.05);
              }
              m=min(m,length(vC)-.07);
              float lijn=smoothstep(.045+w,.045-w,m);
              vec4 t=texture(tLaag,vec3(vC*vec2(1.,-1.)/2.4,21.),LB);
              float g1=texture(tRuis,vP.xz*.021).r,g2=texture(tRuis,vP.xz*.09).g;
              // banen van vier meter, om en om licht en donker
              float baan=smoothstep(-w,w,sin(vC.x*.78539816)*.64);
              vec3 a=t.rgb*vec3(.80,.98,.62)*mix(.80,1.16,baan)*(.84+.20*g1+.12*g2);
              a=mix(a,vec3(.66,.66,.62)*(.84+.24*g2),lijn*.93);
              vec4 l1,l2;
              plek(vP,l1,l2);
              l2.x=textureLod(tAO,kuv(vP.xz),0.).r*1.25;
              // tegen de boarding aan is het donkerder
              float voet=.55+.45*smoothstep(0.,.5,min(${X.toFixed(2)}-q.x+step(q.y,${doel.toFixed(1)})*9.,${Z.toFixed(2)}-q.y));
              float hol=mix(t.a,1.,.35+.5*lijn);
              vec3 c=a*(EZ*uZon.y*zonlicht(vP,N)*hol+omgevingp(N,l1,l2)*hol*voet)*PI1;
              o=vec4(klaar(c,vP),1.);
            }
          `,
      }),
    );
    o.matrixAutoUpdate = false;
    o.renderOrder = 6.5;
    this.g.add(o);
  }
  netten() {
    // elk net is een lap: hoek, twee zijden, aantal vakjes; lijnen worden per beeldpunt getekend
    const P = [],
      Q = [],
      I = [],
      lap = (h, u, v, nu, nv, maas, los) => {
        const o = P.length / 3,
          lu = Math.hypot(...u),
          lv = Math.hypot(...v);
        for (let j = 0; j <= nv; j++)
          for (let i = 0; i <= nu; i++) {
            const a = i / nu,
              b = j / nv;
            P.push(...h.map((c, k) => c + u[k] * a + v[k] * b));
            // hoe los het hangt: aan de randen vast
            Q.push((a * lu) / maas, (b * lv) / maas, los * 16 * a * (1 - a) * b * (1 - b));
          }
        for (let j = 0; j < nv; j++)
          for (let i = 0; i < nu; i++) {
            const k = o + j * (nu + 1) + i;
            I.push(k, k + 1, k + nu + 2, k, k + nu + 2, k + nu + 1);
          }
      };
    for (const s of [-1, 1]) {
      const x = s * L,
        d = s * (diep - 0.25);
      lap([x + s * diep, 0.02, -doel], [0, 0, 2 * doel], [-s * 0.25, hoog - 0.02, 0], 16, 10, 0.12, 1);
      lap([x, hoog, -doel], [0, 0, 2 * doel], [d, 0, 0], 12, 4, 0.12, 1);
      for (const z of [-doel, doel]) lap([x, 0.02, z], [d, 0, 0], [0, hoog - 0.02, 0], 6, 8, 0.12, 0.8);
      // vangnet achter het doel
      lap([s * (X + 0.06), bord, -Z], [0, 0, 2 * Z], [0, NET - bord, 0], 24, 5, 0.12, 0.5);
    }
    lap([-X, bord, -Z - 0.06], [2 * X, 0, 0], [0, NET - bord, 0], 36, 5, 0.12, 0.5);
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(P), 3));
    g.setAttribute('a_q', new T.BufferAttribute(new Float32Array(Q), 3));
    g.setIndex(I);
    g.boundingSphere = new T.Sphere(new T.Vector3(PLEK.x, 0, PLEK.z), 24);
    this.stoot = new T.Vector4(0, 0, 0, 0); // waar de bal het net raakte, en hoe hard
    this.duw = new T.Vector3();
    this.N = {
      ...this.M.U,
      uStoot: { value: this.stoot },
      uDuw: { value: this.duw },
    };
    const o = new T.Mesh(
      g,
      glas(
        this.N,
        `
          in vec3 position,a_q;
          uniform mat4 viewMatrix,projectionMatrix;
          uniform vec4 uStoot;
          uniform vec3 uDuw;
          uniform float uTijd;
          out vec3 vP;
          out vec2 vU;
          void main(){
            vec3 p=position,d=p-uStoot.xyz;
            // het net bolt op waar de bal erin vliegt, en wiegt verder in de wind
            p+=uDuw*uStoot.w*a_q.z*exp(-dot(d,d)*1.1);
            p.xz+=a_q.z*.025*sin(uTijd*1.7+p.x*.6+p.z*.9);
            vP=p+vec3(${PLEK.x.toFixed(1)},0.,${PLEK.z.toFixed(1)});
            vU=a_q.xy;
            gl_Position=projectionMatrix*(viewMatrix*vec4(vP,1.));
          }
        `,
        `
          in vec3 vP;
          in vec2 vU;
          out vec4 o;
          float draad(float u,float w){
            const float h=.019;
            float p=abs(fract(u+.5)-.5);
            return mix(clamp((h-p)/w+.5,0.,1.),2.*h,smoothstep(.35,.9,w));
          }
          void main(){
            vec2 w=max(fwidth(vU),vec2(1e-4));
            float a=max(draad(vU.x,w.x),draad(vU.y,w.y));
            if(a<.004)discard;
            vec4 l1,l2;
            plek(vP,l1,l2);
            vec3 c=vec3(.52,.53,.50)*(EZ*.42*zonvrij(vP,vec3(0.,1.,0.))+omgevingp(vec3(0.,1.,0.),l1,l2)*.75)*PI1;
            o=vec4(klaar(c,vP),a*.9);
          }
        `,
      ),
    );
    o.matrixAutoUpdate = false;
    o.renderOrder = 12;
    this.g.add(o);
  }
  /** de bal vliegt in het net; (x, y, z) en richting in maten van het veld */
  bol(x, y, z, vx, vy, vz) {
    this.stoot.set(x, y, z, 0);
    const l = Math.hypot(vx, vy, vz) || 1;
    this.duw.set(vx / l, (vy / l) * 0.4, vz / l);
    this.t = 0;
    this.k = Math.min(0.55, l * 0.035);
  }
  tik(dt) {
    if (!this.k) return;
    this.t += dt;
    // uitslaan en terugveren
    this.stoot.w =
      this.k * Math.exp(-this.t * 3.2) * Math.sin(Math.min(this.t * 14, Math.PI / 2) + Math.max(0, this.t - 0.11) * 7);
    if (this.t > 2.5) this.k = this.stoot.w = 0;
  }
  /** spelen: de voorkant weg, zodat je op het veld kijkt */
  speel(a) {
    this.dicht = a;
    this.voor.visible = !a;
    // bomen tussen de camera en het veld zouden in beeld hangen
    this.M.G.uitzicht = a ? [PLEK.x - 24, PLEK.z + B - 1, PLEK.x + 24, PLEK.z + 32] : null;
    this.M.laatst[0] = 1e9;
    this.M.schp = null;
  }
  /** ver weg tekenen we het niet */
  bij(oog) {
    const d = Math.hypot(oog.x - PLEK.x, oog.z - PLEK.z);
    this.g.visible = this.vast.visible = d < 260;
    this.voor.visible = d < 260 && !this.dicht;
  }
  /** staat hier een boarding of een paal */
  raak(x, z) {
    const a = Math.abs(x - PLEK.x),
      s = z - PLEK.z,
      b = Math.abs(s);
    if (a > X + diep || b > Z + 0.2) return null;
    if (b > Z - 0.03 && a < X + 0.12) return s > 0 && a < POORT ? null : this;
    if (a > X - 0.03 && a < X + 0.13 && b > doel) return this;
    // in het doel mag je staan, door het net kun je niet
    if (a > L && b > doel - 0.05 && b < doel + 0.08) return this;
    if (a > L + diep - 0.08 && b < doel + 0.05) return this;
    return null;
  }
}
