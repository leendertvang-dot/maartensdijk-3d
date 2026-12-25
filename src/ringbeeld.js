// Tekent de ringen van het ringenspel. Van ver worden ze dikker, zodat je ze altijd ziet hangen.
import * as T from 'three';
import { KOP, LICHT } from './glsl.js';

const WEG = 0.45, // zo lang spat een geraakte ring uit elkaar, in seconden
  RONDOM = 64,
  DIK = 8;
const vert =
    KOP +
    `
      in vec3 position,a_n;
      uniform mat4 viewMatrix,projectionMatrix;
      uniform vec3 uOog;
      uniform vec4 uRing; // midden en straal
      uniform vec2 uKant; // richting waarin je erdoor vliegt
      uniform float uUit;
      out vec3 vP,vN;
      out float vH;
      vec3 om(vec3 p){
        return vec3(-uKant.y*p.x+uKant.x*p.z,p.y,uKant.x*p.x+uKant.y*p.z);
      }
      void main(){
        vec3 m=om(position);
        vN=om(a_n);
        vec3 k=uRing.xyz+m*uRing.w*(1.+uUit*.7);
        float d=distance(k,uOog);
        vP=k+vN*max(uRing.w*.05,d*.0021)*(1.-uUit);
        vH=atan(position.y,position.x);
        gl_Position=projectionMatrix*(viewMatrix*vec4(vP,1.));
      }
    `,
  frag =
    KOP +
    LICHT +
    `
      in vec3 vP,vN;
      in float vH;
      uniform vec3 uKleur;
      uniform float uDoel,uUit,uKlok;
      out vec4 o;
      void main(){
        vec3 n=normalize(vN);
        float l=.9+.1*dot(n,uZon);
        // over de ring waar je heen moet lopen lichte strepen
        float s=smoothstep(.35,.5,abs(fract(vH*1.2732-uKlok*.9)-.5))*uDoel;
        vec3 c=mix(uKleur*l,vec3(1.,.97,.85),s*.75+uUit*.6);
        // half mee in de verte: de lucht kleurt hem, maar hij verdwijnt niet
        o=vec4(mix(c,horizon(c,vP),.45),uUit>0.?1.-19./255.:1.);
      }
    `;
const KLEUR = { doel: [1, 0.47, 0.03], straks: [0.12, 0.58, 1], later: [0.86, 0.9, 0.94], raak: [0.25, 0.9, 0.4] };

function vorm() {
  const P = [],
    N = [],
    I = [];
  for (let i = 0; i <= RONDOM; i++) {
    const a = (i / RONDOM) * 2 * Math.PI,
      c = Math.cos(a),
      s = Math.sin(a);
    for (let j = 0; j <= DIK; j++) {
      const b = (j / DIK) * 2 * Math.PI;
      P.push(c, s, 0);
      N.push(c * Math.cos(b), s * Math.cos(b), Math.sin(b));
      if (i === RONDOM || j === DIK) continue;
      const k = i * (DIK + 1) + j;
      I.push(k, k + DIK + 1, k + 1, k + 1, k + DIK + 1, k + DIK + 2);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(new Float32Array(P), 3));
  g.setAttribute('a_n', new T.BufferAttribute(new Float32Array(N), 3));
  g.setIndex(I);
  return g;
}

export class RingBeeld {
  constructor(M) {
    this.M = M;
    this.g = new T.Group();
    M.sc.add(this.g);
    this.lijst = [];
    this.klok = { value: 0 };
  }
  begin(ringen) {
    this.stop();
    this.vorm ||= vorm();
    this.lijst = ringen.map((q) => {
      const U = {
          ...this.M.U,
          uKlok: this.klok,
          uRing: { value: new T.Vector4(q.x, q.y, q.z, q.r) },
          uKant: { value: new T.Vector2(q.nx, q.nz) },
          uKleur: { value: new T.Vector3() },
          uDoel: { value: 0 },
          uUit: { value: 0 },
        },
        m = new T.Mesh(
          this.vorm,
          new T.RawShaderMaterial({
            glslVersion: T.GLSL3,
            vertexShader: vert,
            fragmentShader: frag,
            uniforms: U,
            side: T.DoubleSide,
          }),
        );
      m.frustumCulled = false;
      this.g.add(m);
      return { q, U, m, t: 0 };
    });
    this.tik(0, 0);
  }
  /** i = de ring waar je nu heen moet */
  tik(dt, i) {
    this.klok.value = (this.klok.value + dt) % 1000;
    this.lijst.forEach((r, j) => {
      const { q, U, m } = r;
      if (q.af) r.t += dt;
      m.visible = !q.af || (q.af === 'raak' && r.t < WEG);
      U.uUit.value = q.af ? Math.min(1, Math.max(0.01, r.t / WEG)) : 0;
      U.uDoel.value = j === i ? 1 : 0;
      U.uKleur.value.set(...KLEUR[q.af ? 'raak' : j === i ? 'doel' : j === i + 1 ? 'straks' : 'later']);
    });
  }
  stop() {
    for (const { m } of this.lijst) m.material.dispose();
    this.g.clear();
    this.lijst = [];
  }
}
