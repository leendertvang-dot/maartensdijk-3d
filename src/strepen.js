// Witte strepen op de wegen buiten het dorp: een middenstreep op brede wegen, kantstrepen op smalle polderwegen en op
// doorgaande wegen, en korte streepjes op rode fietspaden.
import * as T from 'three';
import { KOP, LICHT, VLAKTE } from './glsl.js';
import { FOTO, FOTON } from './omgeving.js';
import { FIETSPAD, WEG } from './wegennet.js';

const VAK = 512,
  VER = 420,
  ROOD = 1, // zie bouw/wegsoort.py
  REGIO = 8;
const vert =
  KOP +
  `
    in vec2 position;
    uniform mat4 projectionMatrix,viewMatrix;
    out vec3 vP;
    void main(){
      vP=vec3(position.x,-.012,position.y);
      gl_Position=projectionMatrix*(viewMatrix*vec4(vP,1.));
      gl_Position.z-=.00005*gl_Position.w;
    }
  `;
const frag =
  KOP +
  LICHT +
  VLAKTE +
  FOTO +
  FOTON +
  `
    in vec3 vP;
    uniform sampler2D tZonB,tVlak;
    out vec4 o;
    void main(){
      vec2 b=fotob(vP.xz);
      bool n=noord(vP.xz)>.5;
      // alleen op asfalt, en hier en daar versleten
      float ver=distance(vP,uOog),slijt=texture(tRuis,vP.xz*.9).r*.6+texture(tRuis,vP.xz*.13).g*.4;
      float k=smoothstep(.24,.40,slijt)*smoothstep(${VER}.,${VER * 0.6}.,ver)*smoothstep(.74,.80,n?textureLod(tFotoN,foton(vP.xz),0.).a:textureLod(tVlak,b,0.).r);
      float bz=n?1.:textureLod(tZonB,b,0.).r;
      vec3 c=vec3(.50,.50,.48)*(EZ*voerschaduw(vP,0.)*bz*uZon.y+omgeving(vec3(0.,1.,0.))*voerao(vP)*(.62+.38*bz))*PI1;
      o=vec4(horizon(afwerking(nevel(c,vP)),vP),k*.85);
    }
  `;

/** de strepen van een weg als [x, z, dx, dz, halve lengte, halve breedte]; stof(x, z) = waar de weg van gemaakt is */
export function strepen(net, q, stof = () => 0) {
  const uit = gewoon(net, q),
    leg = (lang, gat, breed, zij, mag) => {
      for (let s = net.hap(q, q.a); s + lang < q.lang - net.hap(q, q.e); s += lang + gat)
        for (const o of zij) {
          const [x, z, dx, dz] = net.op(q, s + lang / 2, o, false);
          if (!net.inDorp([x, z]) && mag(stof(x, z))) uit.push([x, z, dx, dz, lang / 2, breed]);
        }
    };
  if (q.s === FIETSPAD) leg(0.9, 2.7, 0.05, [0], (k) => (k & 15) === ROOD);
  else if (q.s === WEG && q.h > 2.7) leg(5, 0, 0.06, [0.25 - q.h, q.h - 0.25], (k) => (k & REGIO) > 0);
  return uit;
}
function gewoon(net, q) {
  if (q.s !== WEG || q.straat || q.h < 1.6) return [];
  const uit = [],
    [lang, gat, breed] = q.h > 2.7 ? [3, 9, 0.06] : [1, 3, 0.05],
    van = net.hap(q, q.a) + 2,
    tot = q.lang - net.hap(q, q.e) - 2;
  for (let s = van; s + lang < tot; s += lang + gat)
    for (const o of q.h > 2.7 ? [0] : [0.22 - q.h, q.h - 0.22]) {
      const [x, z, dx, dz] = net.op(q, s + lang / 2, o, false);
      if (!net.inDorp([x, z])) uit.push([x, z, dx, dz, lang / 2, breed]);
    }
  return uit;
}

export class Strepen {
  constructor(M, net) {
    this.g = new T.Group();
    this.stof = (x, z) => M.buiten?.stof(x, z) || 0;
    this.mat = new T.RawShaderMaterial({
      glslVersion: T.GLSL3,
      vertexShader: vert,
      fragmentShader: frag,
      uniforms: M.U,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      // de alfa van de grond eronder blijft staan, die leest beeld.js
      blending: T.CustomBlending,
      blendSrc: T.SrcAlphaFactor,
      blendDst: T.OneMinusSrcAlphaFactor,
      blendSrcAlpha: T.ZeroFactor,
      blendDstAlpha: T.OneFactor,
    });
    this.erbij(net, net.wegen);
    M.sc.add(this.g);
  }
  /** de strepen van deze wegen */
  erbij(net, wegen) {
    const vakken = new Map();
    for (const q of wegen)
      for (const s of strepen(net, q, this.stof)) {
        const k = Math.floor(s[0] / VAK) + ',' + Math.floor(s[1] / VAK);
        (vakken.has(k) || vakken.set(k, []), vakken.get(k).push(s));
      }
    for (const [k, l] of vakken) {
      const P = [],
        I = [];
      for (const [x, z, dx, dz, a, b] of l) {
        const n = P.length / 2;
        for (const [i, j] of [
          [-a, -b],
          [a, -b],
          [a, b],
          [-a, b],
        ])
          P.push(x + dx * i - dz * j, z + dz * i + dx * j);
        I.push(n, n + 1, n + 2, n, n + 2, n + 3);
      }
      const g = new T.BufferGeometry(),
        [i, j] = k.split(',').map(Number),
        o = new T.Mesh(g, this.mat);
      g.setAttribute('position', new T.BufferAttribute(new Float32Array(P), 2));
      g.setIndex(I);
      g.boundingSphere = new T.Sphere(new T.Vector3((i + 0.5) * VAK, 0, (j + 0.5) * VAK), VAK * 0.75);
      o.matrixAutoUpdate = false;
      o.renderOrder = 6;
      this.g.add(o);
    }
  }
  bij(oog) {
    for (const o of this.g.children) {
      const b = o.geometry.boundingSphere;
      o.visible = Math.hypot(b.center.x - oog.x, oog.y, b.center.z - oog.z) < b.radius + VER;
    }
  }
}
