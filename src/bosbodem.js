// De bosbodem buiten het dorp: varens, omgevallen stammen, stronken en dode takken. Net als de struiken wordt een vak pas
// gevuld als je in de buurt bent, uit de kaart met grondsoorten. Waar precies iets staat is verzonnen, maar altijd hetzelfde.
import * as T from 'three';
import { KOP, LICHT, VLAKTE } from './glsl.js';
import { JAAR } from './seizoen.js';
import { toeval } from './struiken.js';

const VAK = 16,
  WEG = 1, // zie buiten.js
  WATER = 2,
  LOOF = 11, // nummers uit TERREIN in bouw/wegsoort.py
  NAALD = 12,
  VARENVER = 42, // zo ver zie je varens, en vanaf DICHT met minder blad
  DICHT = 12,
  HOUTVER = 90;
// per soort grond: hoeveel plekken met varens, en per vak de kans op een stam, een stronk en een tak
const BOS = { [LOOF]: [0.6, 0.2, 0.25, 0.8], [NAALD]: [0.5, 0.22, 0.4, 0.9] };

/** glad toeval over het land: varens staan in groepen bij elkaar */
function groep(x, z) {
  const m = 11,
    a = Math.floor(x / m),
    b = Math.floor(z / m),
    f = x / m - a,
    g = z / m - b,
    u = f * f * (3 - 2 * f),
    v = g * g * (3 - 2 * g),
    r = (i, j) => toeval(a + i, b + j, 91);
  return (r(0, 0) * (1 - u) + r(1, 0) * u) * (1 - v) + (r(0, 1) * (1 - u) + r(1, 1) * u) * v;
}

/** wat er in vak i,j ligt: { varen, stam, stronk, tak }, elk een lijst van [x, z, draai, maat, toeval] */
export function bodem(land, i, j, mag) {
  const uit = { varen: [], stam: [], stronk: [], tak: [] },
    vrij = (x, z, r) =>
      [
        [0, 0],
        [r, 0],
        [-r, 0],
        [0, r],
        [0, -r],
      ].every(([p, q]) => {
        const s = land.soort(x + p, z + q);
        return s !== WEG && s !== WATER && mag(x + p, z + q);
      });
  const STAP = 1.15,
    n = Math.floor(VAK / STAP);
  for (let a = 0; a < n; a++)
    for (let b = 0; b < n; b++) {
      const t = (k) => toeval(i * n + a, j * n + b, k),
        x = i * VAK + ((a + t(20)) * VAK) / n,
        z = j * VAK + ((b + t(21)) * VAK) / n,
        w = BOS[land.stof(x, z) >> 4];
      // in het midden van een groep staan ze dicht op elkaar
      if (!w || t(22) > (w[0] - groep(x, z)) * 5 || !vrij(x, z, 0.5)) continue;
      uit.varen.push([x, z, t(23) * 6.283, 0.55 + 0.5 * t(24), t(25)]);
    }
  ['stam', 'stronk', 'tak'].forEach((naam, k) => {
    for (let q = 0; q < (naam === 'tak' ? 4 : 1); q++) {
      const t = (m) => toeval(i, j, 40 + 40 * k + 7 * q + m),
        x = (i + t(0)) * VAK,
        z = (j + t(1)) * VAK,
        w = BOS[land.stof(x, z) >> 4];
      if (!w || t(2) > w[k + 1]) continue;
      const hoek = t(3) * 6.283,
        maat = 0.7 + 0.6 * t(4);
      // een stam ligt helemaal vrij, ook aan de uiteinden, en niet vlak langs een pad
      if (naam === 'stam') {
        const [dx, dz] = [Math.cos(hoek), Math.sin(hoek)];
        if (![-1, -0.5, 0, 0.5, 1].every((s) => vrij(x + dx * s * HALF * maat, z + dz * s * HALF * maat, 1.6)))
          continue;
      } else if (!vrij(x, z, 0.8)) continue;
      uit[naam].push([x, z, hoek, maat, t(5)]);
    }
  });
  return uit;
}

const HALF = 3.4; // halve lengte van een stam van maat 1
const DIK = 0.21;

class Bouw {
  P = [];
  N = [];
  U = [];
  I = [];
  punt(p, n, u, v, wat) {
    this.P.push(...p);
    this.N.push(...n);
    this.U.push(u, v, wat);
    return this.P.length / 3 - 1;
  }
  klaar() {
    const g = new T.InstancedBufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(this.P), 3));
    g.setAttribute('a_n', new T.BufferAttribute(new Float32Array(this.N), 3));
    g.setAttribute('a_u', new T.BufferAttribute(new Float32Array(this.U), 3));
    g.setIndex(this.I);
    return g;
  }
  /** een tak of stam langs punten [x, y, z, straal]; de uiteinden zijn dicht en laten het hout zien */
  hout(L, k) {
    const ring = L.map(([x, y, z, r], i) => {
      const a = L[Math.max(i - 1, 0)],
        b = L[Math.min(i + 1, L.length - 1)],
        as = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(),
        e = new T.Vector3(0, 1, 0);
      if (Math.abs(as.y) > 0.8) e.set(1, 0, 0);
      e.addScaledVector(as, -e.dot(as)).normalize();
      const f = as.clone().cross(e),
        rij = [];
      for (let j = 0; j <= k; j++) {
        const h = (j / k) * 2 * Math.PI,
          d = e.clone().multiplyScalar(Math.cos(h)).addScaledVector(f, Math.sin(h));
        rij.push(this.punt([x + d.x * r, y + d.y * r, z + d.z * r], d.toArray(), h * 0.2, x + y, 0));
      }
      return { rij, as, x, y, z, r };
    });
    for (let i = 0; i < ring.length - 1; i++)
      for (let j = 0; j < k; j++) {
        const [a, b] = [ring[i].rij, ring[i + 1].rij];
        this.I.push(a[j], a[j + 1], b[j + 1], a[j], b[j + 1], b[j]);
      }
    for (const [q, kant] of [
      [ring[0], -1],
      [ring[ring.length - 1], 1],
    ]) {
      if (q.r < 0.05) continue;
      const n = q.as.clone().multiplyScalar(kant).toArray(),
        m = this.punt([q.x, q.y, q.z], n, 0, 0, 1),
        rand = q.rij.map((i, j) => {
          const h = (j / k) * 2 * Math.PI;
          return this.punt(this.P.slice(i * 3, i * 3 + 3), n, Math.cos(h), Math.sin(h), 1);
        });
      for (let j = 0; j < k; j++) this.I.push(m, rand[j + (kant < 0 ? 1 : 0)], rand[j + (kant < 0 ? 0 : 1)]);
    }
  }
}

/** een varen: bladeren die uit het midden omhoog komen en overhangen; a_u = dwars, langs, 2 + welk blad */
function varen(bladen, delen) {
  const g = new Bouw();
  for (let b = 0; b < bladen; b++) {
    const h = ((b + 0.35 * Math.sin(b * 7.1)) / bladen) * 2 * Math.PI,
      c = Math.cos(h),
      s = Math.sin(h),
      lang = 0.95 + 0.2 * Math.sin(b * 3.7),
      steil = 0.95 + 0.2 * Math.sin(b * 5.3);
    let r = 0.02,
      y = 0,
      vorig;
    for (let i = 0; i <= delen; i++) {
      const t = i / delen,
        a = steil - 1.55 * t, // de hoek van de nerf: eerst steil, aan het eind hangt hij
        n = [-Math.sin(a) * c, Math.cos(a), -Math.sin(a) * s],
        rij = [-1, 1].map((k) => {
          const w = 0.23 * k * lang;
          return g.punt([r * c - s * w, y, r * s + c * w], n, k, t, 2 + b);
        });
      if (vorig) g.I.push(vorig[0], vorig[1], rij[1], vorig[0], rij[1], rij[0]);
      vorig = rij;
      r += (Math.cos(a) * lang) / delen;
      y += (Math.sin(a) * lang) / delen;
    }
  }
  return g.klaar();
}
function stam() {
  const g = new Bouw(),
    y = DIK * 0.72;
  g.hout(
    [
      [-HALF, y + 0.05, 0, DIK * 1.15],
      [-1.2, y + 0.01, 0.07, DIK],
      [1.1, y - 0.02, -0.05, DIK * 0.86],
      [HALF, y - 0.05, 0.08, DIK * 0.7],
    ],
    9,
  );
  // twee afgebroken takken
  g.hout(
    [
      [0.5, y, 0, 0.07],
      [0.8, y + 0.42, 0.22, 0.052],
    ],
    5,
  );
  g.hout(
    [
      [2.1, y, 0, 0.055],
      [2.6, y + 0.1, -0.7, 0.03],
    ],
    5,
  );
  return g.klaar();
}
function stronk() {
  const g = new Bouw();
  g.hout(
    [
      [0, -0.05, 0, 0.36],
      [0, 0.1, 0, 0.25],
      [0.02, 0.42, 0, 0.21],
    ],
    10,
  );
  return g.klaar();
}
function tak() {
  const g = new Bouw();
  g.hout(
    [
      [-0.9, 0.03, 0, 0.034],
      [-0.1, 0.06, 0.1, 0.026],
      [0.9, 0.04, -0.05, 0.01],
    ],
    4,
  );
  g.hout(
    [
      [-0.2, 0.05, 0.09, 0.018],
      [0.35, 0.12, 0.5, 0.007],
    ],
    3,
  );
  g.hout(
    [
      [0.25, 0.05, 0.06, 0.014],
      [0.7, 0.08, -0.4, 0.006],
    ],
    3,
  );
  return g.klaar();
}

const vert = `
    in vec3 position,a_n,a_u;
    in vec4 i_a; // x, z, draai, maat
    in float i_r;
    uniform mat4 projectionMatrix,viewMatrix;
    uniform vec2 uZicht; // tot waar het er staat, en vanaf waar
    out vec3 vP,vN,vU;
    out float vZon;
    flat out float vR;
    flat out vec2 vD;
    void main(){
      float c=cos(i_a.z),s=sin(i_a.z),ds=length(vec3(i_a.xy-uOog.xz,max(uOog.y-2.,0.)));
      // aan de rand komt het uit de grond, dan zie je niets verspringen
      float in_=smoothstep(uZicht.x,uZicht.x*.8,ds);
      vec3 p=position*i_a.w,n=a_n;
      if(a_u.z>1.5){
        in_*=1.-uJaar.z*step(.3,i_r); // in de winter steken er nog een paar uit de sneeuw
        float r=fract(i_r*13.+a_u.z*.37);
        p.y*=mix(.7,1.2,r)*(1.-.3*uJaar.z);
        p.xz*=mix(1.15,.9,r);
        p+=vec3(sin(uTijd*1.3+i_a.x+a_u.z),0.,cos(uTijd*1.1+i_a.y))*.018*a_u.y*a_u.y;
      }
      p.y*=in_;
      p.xz=vec2(c*p.x-s*p.z,s*p.x+c*p.z);
      n.xz=vec2(c*n.x-s*n.z,s*n.x+c*n.z);
      vP=p+vec3(i_a.x,0.,i_a.y);
      vN=n;
      vU=a_u;
      vR=i_r;
      vD=vec2(in_,ds);
      vZon=zonlicht(vP,vec3(0.,.1,0.));
      gl_Position=in_<=0.||ds<uZicht.y?vec4(2.,2.,2.,1.):projectionMatrix*(viewMatrix*vec4(vP,1.));
    }
  `;
const varenFrag = `
    in vec3 vP,vN,vU;
    in float vZon;
    flat in float vR;
    flat in vec2 vD;
    out vec4 o;
    void main(){
      float x=abs(vU.x),t=vU.y;
      // de omtrek loopt spits toe, met blaadjes schuin langs de nerf
      float breed=smoothstep(0.,.22,t)*(1.-t*.97),q=(t*1.-x*.11)*17.,w=fwidth(q),b=abs(fract(q)-.5)*2.;
      float blad=mix(smoothstep(.98,.72,b+.30*x/max(breed,.05)),.62,smoothstep(.35,.9,w));
      float steel=step(x,.045);
      if(max(steel*step(t,.97),step(x,breed)*blad)<mix(.35,.65,ign(gl_FragCoord.xy)))discard;
      vec3 V=normalize(vP-uOog),N=normalize(vN);
      if(dot(N,V)>0.)N=-N;
      vec3 a=mix(vec3(.040,.080,.020),vec3(.082,.122,.028),fract(vR*7.))*(.62+.5*t)*mix(1.,.8,b);
      a*=mix(vec3(1.),vec3(1.05,1.2,.8),uJaar.x);
      // een varen wordt in de herfst roestbruin en ligt in de winter plat
      a=mix(a,mix(vec3(.26,.13,.035),vec3(.20,.16,.035),fract(vR*11.))*(.6+.5*t),max(uJaar.y*.85,uJaar.z));
      a=mix(a,vec3(.10,.095,.04),steel*.5);
      a=mix(a,SNEEUW,uJaar.z*smoothstep(.5,.9,abs(vN.y))*.3);
      float ao=.30+.70*smoothstep(0.,.45,vP.y),te=max(dot(V,uZon),0.),d=dot(N,uZon);
      vec3 c=a*(EZ*vZon*(max(d,0.)*.75+.22+.5*max(-d,0.))*ao+omgeving(N)*ao);
      c+=a*vec3(2.5,2.3,1.)*EZ*vZon*te*te*.35*ao*(1.-uJaar.z);
      o=vec4(klaar(c*PI1,vP),1.);
    }
  `;
const houtFrag = `
    in vec3 vP,vN,vU;
    in float vZon;
    flat in float vR;
    flat in vec2 vD;
    uniform sampler2DArray tLaag;
    out vec4 o;
    void main(){
      vec3 N=normalize(vN);
      vec4 tt=texture(tLaag,vec3(vU.x*1.6,vU.y*.5,29.),LB);
      vec3 a=tt.rgb*mix(.75,1.25,vR);
      float r=texture(tRuis,vP.xz*.31+vP.y*.2).r*.6+texture(tRuis,vP.xz*1.7).r*.4;
      if(vU.z>.5){
        // het hout zelf, met jaarringen en scheuren
        float s=length(vU.xy),h=atan(vU.y,vU.x);
        a=mix(vec3(.21,.155,.095),vec3(.13,.095,.06),.5+.5*sin(s*46.+2.*r))*(.75+.5*r);
        a*=1.-.5*smoothstep(.93,1.,sin(h*3.+vR*9.))*s;
        a=mix(a,tt.rgb,smoothstep(.88,.94,s));
      }
      float mos=smoothstep(.40,.62,r+.35*N.y-.12)*step(.12,vR);
      a=mix(a,vec3(.046,.068,.018)*(.7+.7*r),mos*.9);
      a=mix(a,SNEEUW,uJaar.z*smoothstep(.2,.65,N.y)*.92);
      float ao=.35+.65*smoothstep(0.,.3,vP.y);
      o=vec4(klaar(a*(EZ*vZon*max(dot(N,uZon),0.)+omgeving(N)*ao)*PI1,vP),1.);
    }
  `;

export class Bosbodem {
  constructor(M) {
    this.M = M;
    this.vakken = new Map();
    this.plek = [1e9, 1e9, 0];
    const maak = (g, frag, max, ver, van = 0) => {
      const a = new T.InstancedBufferAttribute(new Float32Array(max * 4), 4),
        r = new T.InstancedBufferAttribute(new Float32Array(max), 1);
      a.setUsage(T.DynamicDrawUsage);
      r.setUsage(T.DynamicDrawUsage);
      g.setAttribute('i_a', a);
      g.setAttribute('i_r', r);
      g.instanceCount = 0;
      const o = new T.Mesh(
        g,
        new T.RawShaderMaterial({
          glslVersion: T.GLSL3,
          vertexShader: '#define VAST\n' + KOP + LICHT + VLAKTE + vert,
          fragmentShader: KOP + LICHT + JAAR + frag,
          uniforms: { ...M.U, uZicht: { value: new T.Vector2(ver, van) } },
          side: frag === varenFrag ? T.DoubleSide : T.FrontSide,
        }),
      );
      o.frustumCulled = false;
      o.matrixAutoUpdate = false;
      o.renderOrder = 3;
      M.voertuigen.add(o);
      return { o, g, a, r, max, ver, van, n: 0 };
    };
    this.L = [
      ['varen', maak(varen(9, 4), varenFrag, 400, DICHT)],
      ['varen', maak(varen(5, 2), varenFrag, 1600, VARENVER, DICHT)],
      ['stam', maak(stam(), houtFrag, 60, HOUTVER)],
      ['stronk', maak(stronk(), houtFrag, 90, HOUTVER)],
      ['tak', maak(tak(), houtFrag, 200, VARENVER)],
    ];
  }
  vak(i, j) {
    const k = i + ',' + j;
    let v = this.vakken.get(k);
    if (v) return v;
    const { M } = this,
      land = M.buiten?.op((i + 0.5) * VAK, (j + 0.5) * VAK);
    // nog niet geladen: niet onthouden, straks nog eens kijken
    if (!land) return null;
    if (this.vakken.size > 900) this.vakken.clear();
    v = bodem(land, i, j, (x, z) => M.buitenRand(x, z) && !M.vast(x, z));
    this.vakken.set(k, v);
    return v;
  }
  bij(oog, f = 1) {
    const zie = oog.y < HOUTVER && !!this.M.buiten;
    for (const [, s] of this.L) s.o.visible = zie && s.n > 0;
    if (!zie) return;
    const nr = Math.floor(performance.now() / 2000);
    if (Math.hypot(oog.x - this.plek[0], oog.z - this.plek[1], oog.y - this.plek[2]) < 2 && nr === this.toen) return;
    this.toen = nr;
    this.plek = [oog.x, oog.z, oog.y];
    for (const [, s] of this.L) s.n = 0;
    const m = Math.ceil(HOUTVER / VAK),
      i0 = Math.floor(oog.x / VAK),
      j0 = Math.floor(oog.z / VAK);
    for (let i = i0 - m; i <= i0 + m; i++)
      for (let j = j0 - m; j <= j0 + m; j++) {
        const v = this.vak(i, j);
        if (!v) continue;
        for (const [naam, s] of this.L)
          for (const q of v[naam]) {
            const d = Math.hypot(q[0] - oog.x, q[1] - oog.z, Math.max(oog.y - 2, 0));
            // op een zwakkere stand minder varens; de rest blijft, want daar kun je tegenaan lopen
            if (d > s.ver + 3 || d < s.van - 3 || s.n >= s.max || (naam === 'varen' && q[4] > 0.35 + 0.65 * f))
              continue;
            s.a.array.set(q.slice(0, 4), s.n * 4);
            s.r.array[s.n++] = q[4];
          }
      }
    for (const [, s] of this.L) {
      s.g.instanceCount = s.n;
      s.a.needsUpdate = s.r.needsUpdate = true;
      s.o.visible = s.n > 0;
    }
  }
  /** over een stam of stronk rijd of loop je niet heen */
  raak(x, z, h) {
    if (h > 0.6 || !this.M.buitenRand(x, z)) return null;
    const i0 = Math.floor(x / VAK),
      j0 = Math.floor(z / VAK);
    for (let i = i0 - 1; i <= i0 + 1; i++)
      for (let j = j0 - 1; j <= j0 + 1; j++) {
        const v = this.vakken.get(i + ',' + j);
        if (!v) continue;
        for (const [a, b, , m] of v.stronk) if (Math.hypot(x - a, z - b) < 0.3 * m) return this;
        for (const [a, b, k, m] of v.stam) {
          const dx = x - a,
            dz = z - b,
            [c, s] = [Math.cos(k), Math.sin(k)];
          if (Math.abs(dx * c + dz * s) < HALF * m && Math.abs(dz * c - dx * s) < DIK * m + 0.05) return this;
        }
      }
    return null;
  }
}
