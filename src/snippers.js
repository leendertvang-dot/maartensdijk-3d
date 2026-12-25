// Gras dat achter de maaier wegvliegt: korte sprietjes die opspatten en neervallen.
import * as T from 'three';
import { KOP, LICHT, VLAKTE } from './glsl.js';

const N = 260,
  LEEFT = 0.75, // seconden
  PER = 95; // zoveel per seconde

const vert =
  KOP +
  `
    in vec3 position;
    in vec4 i_p,i_v;
    uniform mat4 projectionMatrix,viewMatrix;
    uniform float uNu;
    out vec3 vP;
    out float vK;
    void main(){
      float t=uNu-i_p.w,s=i_v.w*6.28;
      vP=i_p.xyz+i_v.xyz*t+vec3(0.,-4.9*t*t,0.);
      vK=i_v.w;
      // elke spriet tolt om een eigen as
      float a=s+t*(7.+9.*i_v.w),b=s*3.+t*8.;
      vec3 l=vec3(cos(a)*cos(b),sin(b),sin(a)*cos(b)),d=normalize(cross(l,vec3(.31,.2,.93)));
      vP+=l*position.x*.055+d*position.y*.007;
      vP.y=max(vP.y,.06);
      gl_Position=projectionMatrix*(viewMatrix*vec4(vP,1.));
      if(t<0.||t>${LEEFT.toFixed(2)})gl_Position=vec4(2.,2.,2.,1.);
    }
  `;
const frag =
  KOP +
  LICHT +
  VLAKTE +
  `
    in vec3 vP;
    in float vK;
    uniform float uHooi;
    out vec4 o;
    void main(){
      vec3 a=mix(vec3(.10,.15,.035),vec3(.22,.24,.08),fract(vK*7.3))+uHooi*vec3(.17,.12,.05),N=vec3(0.,1.,0.);
      o=vec4(klaar(a*(EZ*zonlicht(vP,N)*.55+omgeving(N))*PI1,vP),1.-19./255.);
    }
  `;

export class Snippers {
  /** waar het opspat: zo ver vooruit, zo breed, en hoe hard het naar het midden vliegt; hooi = 1 is droog gras */
  constructor(M, { vooruit = -0.5, breed = 1.9, naarMidden = 0.5, hooi = 0 } = {}) {
    Object.assign(this, { vooruit, breed, naarMidden });
    const g = new T.InstancedBufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.P = new T.InstancedBufferAttribute(new Float32Array(N * 4).fill(-99), 4).setUsage(T.DynamicDrawUsage);
    this.V = new T.InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(T.DynamicDrawUsage);
    g.setAttribute('i_p', this.P);
    g.setAttribute('i_v', this.V);
    g.instanceCount = N;
    this.nu = this.rest = this.k = 0;
    this.tot = -1; // tot dan is er iets te zien
    this.U = { ...M.U, uNu: { value: 0 }, uHooi: { value: hooi } };
    this.o = new T.Mesh(
      g,
      new T.RawShaderMaterial({
        glslVersion: T.GLSL3,
        vertexShader: vert,
        fragmentShader: frag,
        uniforms: this.U,
        side: T.DoubleSide,
      }),
    );
    this.o.frustumCulled = false;
    this.o.visible = false;
    M.voertuigen.add(this.o);
  }
  /** m2 = zoveel is er dit beeld gemaaid; ma = de maaier */
  tik(dt, m2, ma) {
    this.nu += dt;
    this.U.uNu.value = this.nu;
    if (m2) {
      this.rest = Math.min(30, this.rest + dt * PER);
      const s = Math.sin(ma.kijk),
        c = Math.cos(ma.kijk),
        w = Math.random;
      for (; this.rest >= 1; this.rest--) {
        const l = (w() - 0.5) * this.breed,
          [x, z] = ma.uit(this.vooruit, l),
          achter = 1.4 + w() * 1.8 - ma.v * 0.55,
          opzij = -l * this.naarMidden + (w() - 0.5) * 0.9;
        this.P.setXYZW(this.k, x, (ma.p.y || 0) + 0.3 + w() * 0.2, z, this.nu - w() * dt);
        this.V.setXYZW(this.k, s * achter - c * opzij, 0.5 + w() * 1.5, c * achter + s * opzij, w());
        this.k = (this.k + 1) % N;
      }
      this.P.needsUpdate = this.V.needsUpdate = true;
      this.tot = this.nu + LEEFT;
    }
    this.o.visible = this.nu < this.tot;
  }
}
