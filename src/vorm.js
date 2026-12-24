// Eenvoudige vormen in code: blokken en staven, en draden die van ver niet verdwijnen of gaan flikkeren.
import * as T from 'three';
import { KOP, LICHT } from './glsl.js';

/** driehoeken verzamelen: plek, normaal en soort materiaal */
export class Vorm {
  constructor() {
    this.P = [];
    this.N = [];
    this.K = [];
    this.I = [];
  }
  punt(p, n, k) {
    this.P.push(...p);
    this.N.push(...n);
    this.K.push(k);
    return this.K.length - 1;
  }
  vlak(q, n, k) {
    const [a, b, c, d] = q.map((p) => this.punt(p, n, k));
    this.I.push(a, b, c, a, c, d);
  }
  /** blok met midden c, assen u v w (halve maten zitten in de assen) */
  blok(c, u, v, w, k) {
    const op = (a, b, e) => c.map((m, i) => m + u[i] * a + v[i] * b + w[i] * e),
      een = (a, s) => a.map((q) => (q / Math.hypot(...a)) * s);
    for (const s of [-1, 1]) {
      this.vlak([op(s, -1, -1), op(s, 1, -1), op(s, 1, 1), op(s, -1, 1)], een(u, s), k);
      this.vlak([op(-1, s, -1), op(1, s, -1), op(1, s, 1), op(-1, s, 1)], een(v, s), k);
      this.vlak([op(-1, -1, s), op(1, -1, s), op(1, 1, s), op(-1, 1, s)], een(w, s), k);
    }
  }
  doos(x0, x1, y0, y1, z0, z1, k) {
    this.blok(
      [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2],
      [(x1 - x0) / 2, 0, 0],
      [0, (y1 - y0) / 2, 0],
      [0, 0, (z1 - z0) / 2],
      k,
    );
  }
  /** ronde schijf of staaf langs as (0 = x, 1 = y, 2 = z) */
  rol(c, as, r, half, k, n = 14) {
    const [i, j] = [
        [1, 2],
        [2, 0],
        [0, 1],
      ][as],
      op = (a, s) => {
        const p = [...c];
        p[i] += Math.cos(a) * r;
        p[j] += Math.sin(a) * r;
        p[as] += s * half;
        return p;
      },
      no = (a) => {
        const p = [0, 0, 0];
        p[i] = Math.cos(a);
        p[j] = Math.sin(a);
        return p;
      };
    for (let q = 0; q < n; q++) {
      const a = (q / n) * 2 * Math.PI,
        b = ((q + 1) / n) * 2 * Math.PI,
        m = [op(a, -1), op(b, -1), op(b, 1), op(a, 1)],
        k0 = this.K.length;
      m.forEach((p, t) => this.punt(p, no(t === 0 || t === 3 ? a : b), k));
      this.I.push(k0, k0 + 1, k0 + 2, k0, k0 + 2, k0 + 3);
      for (const s of [-1, 1]) {
        const e = [0, 0, 0],
          h = [...c];
        e[as] = s;
        h[as] += s * half;
        this.I.push(this.punt(h, e, k), this.punt(op(a, s), e, k), this.punt(op(b, s), e, k));
      }
    }
  }
  klaar(g = new T.BufferGeometry()) {
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(this.P), 3));
    g.setAttribute('a_n', new T.BufferAttribute(new Float32Array(this.N), 3));
    g.setAttribute('a_k', new T.BufferAttribute(new Float32Array(this.K), 1));
    g.setIndex(this.I);
    g.boundingSphere = new T.Sphere(new T.Vector3(), 1e5);
    return g;
  }
}

/** lint dat altijd naar je toe draait: a_r = richting, a_s = halve dikte met teken, kleur voor alles gelijk */
export const draadMat = (U, kleur = [0.035, 0.03, 0.026]) =>
  new T.RawShaderMaterial({
    glslVersion: T.GLSL3,
    uniforms: U,
    side: T.DoubleSide,
    transparent: true,
    depthWrite: false,
    // de alfa van het beeld is het nummer voor de bewegingsvector, daar blijft dit van af
    blending: T.CustomBlending,
    blendSrc: T.SrcAlphaFactor,
    blendDst: T.OneMinusSrcAlphaFactor,
    blendSrcAlpha: T.ZeroFactor,
    blendDstAlpha: T.OneFactor,
    vertexShader:
      KOP +
      `
        in vec3 position,a_r;
        in float a_s;
        uniform mat4 viewMatrix,projectionMatrix;
        uniform vec3 uOog;
        out vec3 vP;
        out float vD;
        void main(){
          vec3 k=position-uOog;
          float d=length(k),w=abs(a_s),px=d/(projectionMatrix[1][1]*230.),b=max(w,px*.6);
          // nooit smaller dan een beeldpunt; wat te breed is, wordt doorzichtig
          vD=min(1.,w*1.33/b);
          vP=position+normalize(cross(a_r,k))*sign(a_s)*b;
          gl_Position=projectionMatrix*(viewMatrix*vec4(vP,1.));
        }
      `,
    fragmentShader:
      KOP +
      LICHT +
      `
        in vec3 vP;
        in float vD;
        out vec4 o;
        void main(){
          o=vec4(klaar(vec3(${kleur.map((k) => k.toFixed(3))}),vP),vD);
        }
      `,
  });
