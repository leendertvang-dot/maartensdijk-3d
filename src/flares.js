// Flares, rook, opgejaagd stof en de witte strepen aan de vleugelpunten van de F-35.
import * as T from 'three';
import { KOP, LICHT } from './glsl.js';

const PUFJES = 900,
  VUUR = 40,
  STREEP = 56, // punten per vleugelstreep
  BRAND = 3.6; // zo lang brandt een flare, in seconden
const klem = (v, a, b) => Math.max(a, Math.min(b, v));

const vert =
    KOP +
    `
      in vec3 position;
      in vec4 aP,aK;
      uniform mat4 viewMatrix,projectionMatrix;
      out vec2 vQ;
      out vec3 vP;
      flat out vec4 vK;
      void main(){
        // altijd met de voorkant naar de camera, elk wolkje anders gedraaid
        float h=aK.w*6.283,c=cos(h),s=sin(h);
        vQ=position.xy;
        vec2 q=mat2(c,s,-s,c)*position.xy*aP.w;
        vec4 v=viewMatrix*vec4(aP.xyz,1.);
        v.xy+=q;
        vP=aP.xyz;
        vK=aK;
        gl_Position=projectionMatrix*v;
      }
    `,
  // aK: dekking, 0 = witte rook tot 1 = stof, gloed van het vuur ernaast, toeval
  rookFrag =
    KOP +
    LICHT +
    `
      in vec2 vQ;
      in vec3 vP;
      flat in vec4 vK;
      out vec4 o;
      void main(){
        float n=texture(tRuis,vQ*.21+vK.w*7.).r*.6+texture(tRuis,vQ*.5+vK.w*3.).g*.4,r=length(vQ);
        float a=vK.x*smoothstep(1.,.15,r+(n-.5)*.9);
        if(a<.004)discard;
        vec3 k=mix(vec3(.80,.79,.77),vec3(.34,.27,.18),vK.y);
        vec3 c=k*(EZ*(.30+.25*n)+omgeving(vec3(0.,1.,0.)))*PI1+vec3(3.2,1.25,.32)*vK.z*(1.-r);
        o=vec4(horizon(afwerking(c),vP)*a,a);
      }
    `,
  vuurFrag =
    KOP +
    `
      in vec2 vQ;
      in vec3 vP;
      flat in vec4 vK;
      out vec4 o;
      void main(){
        float r=length(vQ);
        // witte kern met een warme gloed eromheen
        vec3 c=vec3(1.,.97,.88)*smoothstep(.16,.07,r)+vec3(1.,.55,.18)*pow(max(1.-r,0.),3.)*.75;
        c*=vK.x;
        if(max(c.r,c.b)<.02)discard;
        o=vec4(c,1.-19./255.);
      }
    `,
  streepVert =
    KOP +
    `
      in vec3 position;
      in vec2 aS;
      uniform mat4 viewMatrix,projectionMatrix;
      out vec3 vP;
      out vec2 vS;
      void main(){
        vP=position;
        vS=aS;
        gl_Position=projectionMatrix*(viewMatrix*vec4(position,1.));
      }
    `,
  streepFrag =
    KOP +
    LICHT +
    `
      in vec3 vP;
      in vec2 vS;
      out vec4 o;
      void main(){
        float a=vS.x*(1.-vS.y*vS.y);
        if(a<.004)discard;
        vec3 c=vec3(.85)*(EZ*.5+omgeving(vec3(0.,1.,0.)))*PI1;
        o=vec4(horizon(afwerking(c),vP)*a,a);
      }
    `;

function stof(U, vertexShader, fragmentShader, x = {}) {
  return new T.RawShaderMaterial({
    glslVersion: T.GLSL3,
    vertexShader,
    fragmentShader,
    uniforms: U,
    side: T.DoubleSide,
    transparent: true,
    depthWrite: false,
    blending: T.CustomBlending,
    blendSrc: T.OneFactor,
    blendDst: T.OneMinusSrcAlphaFactor,
    blendSrcAlpha: T.ZeroFactor,
    blendDstAlpha: T.OneFactor,
    ...x,
  });
}
/** veel vierkantjes in een keer tekenen */
function wolk(n, mat, orde) {
  const g = new T.InstancedBufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  for (const k of ['aP', 'aK']) {
    const a = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4);
    a.setUsage(T.DynamicDrawUsage);
    g.setAttribute(k, a);
  }
  g.instanceCount = 0;
  const m = new T.Mesh(g, mat);
  m.frustumCulled = false;
  m.renderOrder = orde;
  return m;
}

export class Flares {
  constructor(M) {
    this.M = M;
    this.pufjes = [];
    this.vuur = [];
    this.g = new T.Group();
    this.rook = wolk(PUFJES, stof(M.U, vert, rookFrag), 11);
    // vuur telt op bij wat erachter zit, en krijgt nummer 19: verandert snel
    this.vlammen = wolk(
      VUUR,
      stof(M.U, vert, vuurFrag, { blendDst: T.OneFactor, blendSrcAlpha: T.OneFactor, blendDstAlpha: T.ZeroFactor }),
      13,
    );
    this.strepen = [0, 1].map(() => {
      const g = new T.BufferGeometry(),
        i = [];
      for (let k = 0; k < STREEP - 1; k++) i.push(2 * k, 2 * k + 1, 2 * k + 2, 2 * k + 1, 2 * k + 3, 2 * k + 2);
      g.setIndex(i);
      g.setAttribute('position', new T.BufferAttribute(new Float32Array(STREEP * 6), 3).setUsage(T.DynamicDrawUsage));
      g.setAttribute('aS', new T.BufferAttribute(new Float32Array(STREEP * 4), 2).setUsage(T.DynamicDrawUsage));
      const m = new T.Mesh(g, stof(M.U, streepVert, streepFrag));
      m.frustumCulled = false;
      m.renderOrder = 11;
      return { m, p: [] };
    });
    this.g.add(this.rook, this.vlammen, ...this.strepen.map((s) => s.m));
    M.voertuigen.add(this.g);
  }
  puf(x, y, z, o) {
    if (this.pufjes.length >= PUFJES) this.pufjes.shift();
    this.pufjes.push({ x, y, z, vx: 0, vy: 0, vz: 0, t: 0, gloed: 0, stof: 0, h: Math.random(), ...o });
  }
  /** een flare: p en v in de wereld */
  schiet(p, v) {
    if (this.vuur.length >= VUUR) this.vuur.shift();
    this.vuur.push({ x: p.x, y: p.y, z: p.z, vx: v.x, vy: v.y, vz: v.z, t: 0, weg: 0, h: Math.random() });
  }
  /** strepen aan de vleugelpunten; a en b zijn de punten, k = hoe dicht de damp is */
  damp(dt, punten, k) {
    const oog = this.M.cam.position;
    this.strepen.forEach((s, j) => {
      for (const q of s.p) q.t += dt;
      s.p.unshift({ x: punten[j].x, y: punten[j].y, z: punten[j].z, t: 0, k });
      while (s.p.length > STREEP || s.p.at(-1).t > 0.9) s.p.pop();
      s.m.visible = s.p.some((q) => q.k > 0.02);
      if (!s.m.visible) return;
      const P = s.m.geometry.attributes.position,
        A = s.m.geometry.attributes.aS;
      for (let i = 0; i < STREEP; i++) {
        const q = s.p[Math.min(i, s.p.length - 1)],
          r = s.p[klem(i + 1, 1, s.p.length - 1)] || q,
          o = s.p[klem(i - 1, 0, s.p.length - 1)],
          // breed haaks op de streep en op de kijkrichting
          d = [r.x - o.x, r.y - o.y, r.z - o.z],
          e = [q.x - oog.x, q.y - oog.y, q.z - oog.z],
          n = [d[1] * e[2] - d[2] * e[1], d[2] * e[0] - d[0] * e[2], d[0] * e[1] - d[1] * e[0]],
          l = Math.hypot(...n) || 1,
          b = (0.09 + q.t * 0.35) / l,
          a = i < s.p.length ? q.k * (1 - q.t / 0.9) ** 1.5 : 0;
        for (const kant of [0, 1]) {
          const f = kant ? b : -b;
          P.setXYZ(2 * i + kant, q.x + n[0] * f, q.y + n[1] * f, q.z + n[2] * f);
          A.setXY(2 * i + kant, a, kant ? 1 : -1);
        }
      }
      P.needsUpdate = A.needsUpdate = true;
    });
  }
  tik(dt) {
    const { pufjes, vuur, M } = this;
    for (const f of vuur) {
      f.t += dt;
      // eerst vliegt hij nog mee, dan remt de lucht hem hard af en dwarrelt hij brandend omlaag
      const rem = Math.exp(-dt * Math.min(2.4, 0.25 + f.t * 1.5)),
        l = Math.hypot(f.vx, f.vy, f.vz) * dt,
        n = Math.min(4, Math.floor((f.weg += Math.max(l / 1.6, dt * 24))));
      f.weg -= n;
      const [x, y, z] = [f.x, f.y, f.z];
      f.vx *= rem;
      f.vz *= rem;
      f.vy = f.vy * rem - 7 * dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.z += f.vz * dt;
      const grond = M.dakhoogte(f.x, f.z) + 0.15;
      if (f.y < grond) {
        f.y = grond;
        f.vx = f.vy = f.vz = 0;
        f.t += dt * 2;
      }
      for (let i = 1; i <= n; i++)
        this.puf(x + ((f.x - x) * i) / n, y + ((f.y - y) * i) / n, z + ((f.z - z) * i) / n, {
          vx: (Math.random() - 0.5) * 1.4,
          vy: 0.5 + Math.random() * 0.6,
          vz: (Math.random() - 0.5) * 1.4,
          duur: 2.2 + Math.random(),
          van: 0.3,
          tot: 2.1,
          dek: 0.5,
          gloed: 1,
        });
    }
    this.vuur = vuur.filter((f) => f.t < BRAND);
    for (const p of pufjes) {
      p.t += dt;
      const rem = Math.exp(-dt * 0.9);
      p.vx *= rem;
      p.vy *= rem;
      p.vz *= rem;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
    }
    this.pufjes = pufjes.filter((p) => p.t < p.duur);
    const vul = (m, l, zet) => {
      const { aP, aK } = m.geometry.attributes;
      l.forEach((q, i) => zet(q, i, aP, aK));
      m.geometry.instanceCount = l.length;
      m.visible = l.length > 0;
      aP.needsUpdate = aK.needsUpdate = true;
    };
    vul(this.rook, this.pufjes, (p, i, P, K) => {
      const k = p.t / p.duur;
      P.setXYZW(i, p.x, p.y, p.z, p.van + (p.tot - p.van) * Math.sqrt(k));
      K.setXYZW(i, p.dek * Math.min(1, p.t * 14) * (1 - k) ** 1.4, p.stof, p.gloed * Math.exp(-p.t * 9), p.h);
    });
    vul(this.vlammen, this.vuur, (f, i, P, K) => {
      const uit = klem((BRAND - f.t) / 0.5, 0, 1) * Math.min(1, f.t * 20);
      P.setXYZW(i, f.x, f.y, f.z, 2.3 * (0.85 + 0.15 * Math.sin(f.t * 61 + f.h * 9)));
      K.setXYZW(i, uit, 0, 0, f.h);
    });
  }
}
