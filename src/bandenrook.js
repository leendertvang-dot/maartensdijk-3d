// Rook van de achterbanden en zwarte sporen op de weg als de auto driftet, en stof als hij door de berm gaat. De wolkjes zelf
// komen uit flares.js.
import * as T from 'three';
import { KOP, LICHT } from './glsl.js';
import { Flares } from './flares.js';

const STUKJES = 260, // per achterwiel
  BLIJFT = 14, // zo lang zie je een spoor, in seconden
  STAP = 0.35, // meters per stukje
  BREED = 0.12,
  WIEL = [0.78, 1.3]; // achterwielen: opzij en achter het midden

const vert =
    KOP +
    `
      in vec3 position;
      in vec2 aS;
      uniform mat4 viewMatrix,projectionMatrix;
      uniform float uNu;
      out vec3 vP;
      out float vA;
      void main(){
        vP=position;
        vA=aS.x*smoothstep(${BLIJFT}.,${BLIJFT * 0.4},uNu-aS.y);
        gl_Position=projectionMatrix*(viewMatrix*vec4(position,1.));
        gl_Position.z-=.00006*gl_Position.w;
      }
    `,
  frag =
    KOP +
    LICHT +
    `
      in vec3 vP;
      in float vA;
      out vec4 o;
      void main(){
        float a=vA*(.45+.55*texture(tRuis,vP.xz*2.3).r);
        if(a<.01)discard;
        vec3 c=vec3(.012)*(EZ*uZon.y*.5+omgeving(vec3(0.,1.,0.)))*PI1;
        o=vec4(horizon(afwerking(c),vP)*a,a);
      }
    `;

export class Bandenrook {
  constructor(auto) {
    const { M } = auto;
    this.auto = auto;
    this.wolk = new Flares(M);
    this.nu = 0;
    this.U = { ...M.U, uNu: { value: 0 } };
    const g = (this.net = new T.BufferGeometry()),
      I = [];
    for (let i = 0; i < STUKJES * 2; i++) I.push(4 * i, 4 * i + 1, 4 * i + 2, 4 * i + 1, 4 * i + 3, 4 * i + 2);
    g.setIndex(I);
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(STUKJES * 24), 3).setUsage(T.DynamicDrawUsage));
    g.setAttribute(
      'aS',
      new T.BufferAttribute(new Float32Array(STUKJES * 16).fill(-99), 2).setUsage(T.DynamicDrawUsage),
    );
    this.o = new T.Mesh(
      g,
      new T.RawShaderMaterial({
        glslVersion: T.GLSL3,
        uniforms: this.U,
        vertexShader: vert,
        fragmentShader: frag,
        side: T.DoubleSide,
        transparent: true,
        depthWrite: false,
        blending: T.CustomBlending,
        blendSrc: T.OneFactor,
        blendDst: T.OneMinusSrcAlphaFactor,
        blendSrcAlpha: T.ZeroFactor,
        blendDstAlpha: T.OneFactor,
      }),
    );
    this.o.frustumCulled = false;
    this.o.renderOrder = 10;
    this.o.visible = false;
    M.voertuigen.add(this.o);
    this.wielen = [-1, 1].map((kant) => ({ kant, vorig: null, n: 0 }));
    this.laatst = -99;
    this.tegoed = 0;
  }
  tik(dt) {
    const { auto: a, wielen, wolk } = this,
      actief = a.g.visible && a.motor && !a.zweeft,
      kracht = actief ? a.slip : 0,
      stof = actief && a.ruig && Math.abs(a.v) > 6;
    this.nu += dt;
    this.U.uNu.value = this.nu;
    const s = Math.sin(a.kijk),
      c = Math.cos(a.kijk);
    for (const w of wielen) {
      const x = a.x + c * WIEL[0] * w.kant + s * WIEL[1],
        z = a.z - s * WIEL[0] * w.kant + c * WIEL[1],
        y = (a.h || 0) + a.hop + 0.012;
      if (kracht < 0.12 || a.ruig) w.vorig = null;
      else this.spoor(w, x, y, z, Math.min(0.75, kracht));
      w.x = x;
      w.y = y;
      w.z = z;
    }
    // meer rook als hij harder glijdt; in de berm stof
    this.tegoed = Math.min(6, this.tegoed + dt * (stof ? 34 : kracht > 0.2 ? 80 * kracht : 0));
    for (; this.tegoed > 1; this.tegoed--) {
      const w = wielen[Math.random() < 0.5 ? 0 : 1],
        r = () => Math.random() - 0.5,
        mee = Math.random() * dt;
      wolk.puf(w.x + s * a.v * mee + r() * 0.2, w.y + 0.12, w.z + c * a.v * mee + r() * 0.2, {
        vx: -s * a.v * 0.16 + r() * 1.2,
        vy: 0.5 + Math.random() * 0.5,
        vz: -c * a.v * 0.16 + r() * 1.2,
        duur: 0.8 + Math.random() * 0.7,
        van: 0.16,
        tot: 1.3 + Math.random() * 0.6,
        dek: stof ? 0.3 : 0.2 + 0.3 * kracht,
        stof: stof ? 0.8 : 0.05,
      });
    }
    if (wolk.pufjes.length || wolk.rook.visible) wolk.tik(dt);
    this.o.visible = this.nu - this.laatst < BLIJFT;
  }
  /** een stukje zwart rubber van de vorige plek naar deze */
  spoor(w, x, y, z, k) {
    const v = w.vorig,
      l = v ? Math.hypot(x - v.x, z - v.z) : 0;
    if (v && l < STAP) return;
    // na een sprong of terugzetten begint er een nieuw spoor
    if (!v || l > 5) {
      w.vorig = { x, y, z, k: 0, a: null };
      return;
    }
    const nx = (-(z - v.z) / l) * BREED,
      nz = ((x - v.x) / l) * BREED,
      b = [x + nx, y, z + nz, x - nx, y, z - nz],
      a = v.a || [v.x + nx, v.y, v.z + nz, v.x - nx, v.y, v.z - nz],
      i = ((w.kant > 0 ? STUKJES : 0) + w.n) * 4,
      { position: P, aS: A } = this.net.attributes;
    w.n = (w.n + 1) % STUKJES;
    P.array.set([...a, ...b], i * 3);
    A.array.set([v.k, this.nu, v.k, this.nu, k, this.nu, k, this.nu], i * 2);
    P.needsUpdate = A.needsUpdate = true;
    this.laatst = this.nu;
    w.vorig = { x, y, z, k, a: b };
  }
}
