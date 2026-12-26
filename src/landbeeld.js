// Het land van de boerderij in beeld: de kleur van de grond en de rijen gemaaid gras. De sprieten zelf tekent groen.js, die
// leest hetzelfde kaartje. Wat waar staat en ligt, weet land.js.
import * as T from 'three';
import { KOP, LAND, LICHT, VLAKTE } from './glsl.js';
import { CEL, RIJ } from './land.js';
import { JAAR } from './seizoen.js';

const BLOK = 20, // vakken per blok met rijen
  HOOGTE = 0.42, // meter, van een volle rij
  TOP = 200; // zoveel gras is een volle rij

// halmen: de grastextuur van het dorp in twee maten, zodat je de herhaling niet ziet. rgb = kleur, a = hoe hoog een halm ligt
const HALM = `
  uniform sampler2DArray tLaag;
  vec4 halmen(vec2 p,float ds){
    vec4 t=texture(tLaag,vec3(p/2.2,21.),LB),w=texture(tLaag,vec3(mat2(.8,.6,-.6,.8)*p/7.1+.37,21.),LB);
    return mix(t,vec4(w.rgb,mix(w.a,.62,.4)),.5*smoothstep(7.,30.,ds));
  }
  float licht(vec3 c){
    return dot(c,vec3(.35,.55,.10));
  }
`;
const grondVert =
  KOP +
  `
    in vec3 position;
    uniform mat4 projectionMatrix,viewMatrix;
    out vec3 vP;
    void main(){
      vP=position;
      gl_Position=projectionMatrix*(viewMatrix*vec4(position,1.));
    }
  `;
const grondFrag =
  KOP +
  LICHT +
  VLAKTE +
  JAAR +
  LAND +
  HALM +
  `
    in vec3 vP;
    out vec4 o;
    void main(){
      float g1=texture(tRuis,vP.xz*.0131).r,g2=texture(tRuis,vP.xz*.057).r,g3=texture(tRuis,vP.xz*.41).r,g4=texture(tRuis,vP.xz*1.7).r,ds=distance(vP,uOog);
      vec4 t=halmen(vP.xz,ds);
      // de randen van een maaibaan zijn niet kaarsrecht
      vec2 u=landuv(vP.xz+(vec2(g3,g4)-.5)*.5);
      vec2 rand=min(u,1.-u)/uLandM.xy;
      if(min(rand.x,rand.y)<.9*g3+.5*g4-.35)discard;
      vec2 v=texture(tLand,u).rg;
      float hoog=smoothstep(.25,.8,v.r),hooi=smoothstep(.02,.30,v.g*(.4+1.2*mix(t.a,.5,smoothstep(10.,40.,ds))));
      vec3 g=echtgroen(t.rgb),a=g*mix(vec3(1.22,1.10,.98),vec3(.66,.76,.66),hoog);
      a=mix(a,licht(t.rgb)*vec3(2.05,1.86,.86),hooi*(1.-hoog)*.85);
      a*=mix(vec3(.80,.84,.80),vec3(1.14,1.16,1.12),g1*.55+g2*.45);
      a=mix(jaargras(a,g1),SNEEUW,sneeuwdek(vP,vec3(0.,1.,0.),1.)*(1.-.25*hoog));
      float zl=zonlicht(vP,vec3(0.,1.,0.)),ao=textureLod(tAO,kuv(vP.xz),0.).r*1.25*voerao(vP);
      vec3 V=normalize(vP-uOog);
      float te=max(dot(V,uZon),0.);
      te*=te;
      vec3 c=a*(EZ*zl*uZon.y+omgeving(vec3(0.,1.,0.))*ao)*(.45+.65*t.a);
      c+=a*vec3(2.5,2.3,1.)*EZ*zl*(.03+te*te*.22)*(.35+.65*hoog);
      o=vec4(klaar(c*PI1,vP),1.);
    }
  `;
const rijVert =
  KOP +
  `
    in vec3 position;
    in vec3 normal;
    uniform mat4 projectionMatrix,viewMatrix;
    out vec3 vP,vN;
    void main(){
      vP=position;
      vN=normal;
      gl_Position=projectionMatrix*(viewMatrix*vec4(position,1.));
    }
  `;
const rijFrag =
  KOP +
  LICHT +
  VLAKTE +
  JAAR +
  HALM +
  `
    in vec3 vP,vN;
    out vec4 o;
    void main(){
      float ds=distance(vP,uOog),fijn=1.-smoothstep(15.,60.,ds),g1=texture(tRuis,vP.xz*.057).r,g3=texture(tRuis,vP.xz*.9).r;
      // van opzij gezien schuift de textuur mee omhoog, anders rekt hij uit
      vec4 t=halmen(vP.xz+vN.xz*vP.y*1.4,ds);
      // onderaan rafelt de rij uit in het korte gras
      if(vP.y<.055+.17*g3*(1.25-t.a))discard;
      vec2 e=vec2(dFdx(t.a),dFdy(t.a));
      vec3 px=dFdx(vP),py=dFdy(vP),N=normalize(vN);
      N=normalize(N-(px*e.x/max(dot(px,px),1e-6)+py*e.y/max(dot(py,py),1e-6))*.012*fijn);
      vec3 a=licht(t.rgb)*mix(vec3(1.75,1.75,.72),vec3(2.55,2.22,1.02),smoothstep(.3,.8,mix(g3,t.a,.5)))*(.82+.36*g1);
      a=mix(a,SNEEUW,sneeuwdek(vP,N,.8));
      float zl=zonlicht(vP,normalize(vN)),ao=(.40+.60*smoothstep(.05,.32,vP.y))*mix(1.,.35+.85*t.a,fijn);
      vec3 V=normalize(vP-uOog);
      float te=max(dot(V,uZon),0.);
      te*=te;
      vec3 c=a*(EZ*zl*max(dot(N,uZon)*.8+.2,0.)*mix(1.,.4+.75*t.a,fijn)+omgeving(normalize(N))*ao);
      c+=a*vec3(1.6,1.4,.9)*EZ*zl*te*te*.2*t.a;
      o=vec4(klaar(c*PI1,vP),1.);
    }
  `;

const mat = (U, v, f, o) =>
  new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: v, fragmentShader: f, uniforms: U, ...o });

export class Landbeeld {
  constructor(M, land) {
    const { U } = M;
    Object.assign(this, { M, L: land, U });
    M.weiland = land; // voor wie erop werkt
    const { n, m, langs } = land,
      t = new T.DataTexture(land.vak, n, m, T.RGFormat);
    t.unpackAlignment = 1;
    t.minFilter = t.magFilter = T.LinearFilter;
    t.wrapS = t.wrapT = T.ClampToEdgeWrapping;
    t.needsUpdate = true;
    this.tex = t;
    U.tLand.value = t;
    // dwars = (c, s), langs = (s, -c)
    U.uLand.value.set(land.x, land.z, -langs[1], langs[0]);
    this.g = new T.Group();
    const hoek = [
        [0, 0],
        [land.breed, 0],
        [land.breed, land.lang],
        [0, land.lang],
      ].map(([p, q]) => land.uit(p, q)),
      g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(hoek.flatMap(([x, z]) => [x, 0.05, z])), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.vlak = new T.Mesh(
      g,
      mat(U, grondVert, grondFrag, {
        side: T.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -8,
      }),
    );
    this.vlak.renderOrder = 2;
    this.matRij = mat(U, rijVert, rijFrag, { side: T.DoubleSide });
    this.bw = Math.ceil(n / BLOK);
    this.bh = Math.ceil(m / BLOK);
    this.blokken = Array(this.bw * this.bh).fill(null);
    this.wacht = new Set();
    this.g.add(this.vlak);
    M.sc.add(this.g);
    this.zet(true);
    this.tik();
    this.maak(1e9);
  }
  /** aan of uit; uit is het weer een gewoon weiland */
  zet(aan) {
    this.g.visible = aan;
    this.U.uLandM.value.set(aan ? 1 / this.L.breed : 0, 1 / this.L.lang, HOOGTE / TOP, RIJ);
  }
  /** elk beeld: bijwerken wat er veranderd is */
  tik() {
    const v = this.L.haalVuil();
    if (v) {
      this.tex.needsUpdate = true;
      // een vak verandert ook de vorm van zijn buren
      for (
        let b = Math.floor(Math.max(0, v[1] - 1) / BLOK);
        b <= Math.min(this.bh - 1, Math.floor((v[3] + 1) / BLOK));
        b++
      )
        for (
          let a = Math.floor(Math.max(0, v[0] - 1) / BLOK);
          a <= Math.min(this.bw - 1, Math.floor((v[2] + 1) / BLOK));
          a++
        )
          this.wacht.add(b * this.bw + a);
    }
    this.maak(3);
  }
  maak(hoeveel) {
    for (const k of this.wacht) {
      if (hoeveel-- <= 0) return;
      this.wacht.delete(k);
      this.blok(k);
    }
  }
  /** hoogte van de rij op een hoekpunt tussen vier vakken */
  hoogte(i, j) {
    const { n, m, vak } = this.L;
    let s = 0;
    for (const [a, b] of [
      [i - 1, j - 1],
      [i, j - 1],
      [i - 1, j],
      [i, j],
    ])
      if (a >= 0 && b >= 0 && a < n && b < m) s += Math.max(0, vak[(b * n + a) * 2 + 1] - RIJ);
    if (!s) return 0;
    // geen twee stukken rij zijn even hoog
    const w = Math.sin(i * 12.9898 + j * 78.233) * 43758.5453;
    return Math.min(1, (s / 4) * (2 / TOP)) * HOOGTE * (0.78 + 0.44 * (w - Math.floor(w)));
  }
  blok(k) {
    const { L } = this,
      i0 = (k % this.bw) * BLOK,
      j0 = Math.floor(k / this.bw) * BLOK,
      i1 = Math.min(L.n, i0 + BLOK),
      j1 = Math.min(L.m, j0 + BLOK),
      w = i1 - i0 + 1,
      H = new Float32Array(w * (j1 - j0 + 1)),
      P = [],
      N = [],
      I = [],
      nr = new Map();
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) H[(j - j0) * w + i - i0] = this.hoogte(i, j);
    const punt = (i, j) => {
      const s = (j - j0) * w + i - i0;
      if (!nr.has(s)) {
        nr.set(s, P.length / 3);
        const [x, z] = L.uit(i * CEL, j * CEL),
          // helling dwars en langs, daarna naar de wereld gedraaid
          a = (this.hoogte(i - 1, j) - this.hoogte(i + 1, j)) / (2 * CEL),
          b = (this.hoogte(i, j - 1) - this.hoogte(i, j + 1)) / (2 * CEL),
          l = Math.hypot(a, b, 1);
        P.push(x, H[s], z);
        N.push((a * L.dwars[0] + b * L.langs[0]) / l, 1 / l, (a * L.dwars[1] + b * L.langs[1]) / l);
      }
      return nr.get(s);
    };
    for (let j = j0; j < j1; j++)
      for (let i = i0; i < i1; i++) {
        const s = (j - j0) * w + i - i0;
        if (!(H[s] || H[s + 1] || H[s + w] || H[s + w + 1])) continue;
        const a = punt(i, j),
          b = punt(i + 1, j),
          c = punt(i + 1, j + 1),
          d = punt(i, j + 1);
        I.push(a, b, c, a, c, d);
      }
    const oud = this.blokken[k];
    if (oud) {
      this.g.remove(oud);
      oud.geometry.dispose();
      this.blokken[k] = null;
    }
    if (!I.length) return;
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(P), 3));
    g.setAttribute('normal', new T.BufferAttribute(new Float32Array(N), 3));
    g.setIndex(I);
    g.computeBoundingSphere();
    const o = new T.Mesh(g, this.matRij);
    o.matrixAutoUpdate = false;
    o.renderOrder = 2;
    this.blokken[k] = o;
    this.g.add(o);
  }
}
