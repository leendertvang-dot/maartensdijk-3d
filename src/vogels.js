// Vogels in de lucht en eenden op de Wetering.
import * as T from 'three';
import { KOP, LICHT } from './glsl.js';
import { Voertuig } from './voertuig.js';

const klem = (v, a, b) => Math.max(a, Math.min(b, v));

export class Vogels {
  constructor(M) {
    this.M = M;
    this.L = [];
    const r = Math.random;
    // een zwerm kauwen boven het dorp, twee buizerds hoog, een V van ganzen die af en toe overkomt
    for (let i = 0; i < 26; i++)
      this.L.push({
        w: 0,
        p: new T.Vector3(-600 + r() * 40, 34 + r() * 14, 60 + r() * 40),
        v: new T.Vector3(7, 0, 0),
        k: 0.7,
        f: r() * 9,
        ritme: 9 + r() * 3,
      });
    for (let i = 0; i < 2; i++)
      this.L.push({
        w: 1,
        p: new T.Vector3(),
        v: new T.Vector3(),
        k: 1.15,
        f: r() * 9,
        ritme: 2.2,
        a: i * 2.6,
        c: [
          [-250, -230],
          [-930, 330],
        ][i],
        y: 95 + i * 40,
      });
    for (let i = 0; i < 15; i++)
      this.L.push({
        w: 2,
        p: new T.Vector3(0, 0, 1e5),
        v: new T.Vector3(),
        k: 1.55,
        f: r() * 9,
        ritme: 4.6 + r() * 0.5,
        i,
      });
    this.doel = new T.Vector3(-300, 45, -60);
    this.doelT = 0;
    this.tijd = 0;
    this.gansT = 12;
    this.maak();
  }
  maak() {
    // lijf als dunne ruit, staart, en twee vleugels in twee delen. a_k: 0 lijf, 1 armvleugel, 2 handvleugel
    const P = [],
      I = [],
      punt = (x, y, z, k) => P.push(x, y, z, k) / 4 - 1;
    const neus = punt(0, 0, -0.52, 0),
      staart = [punt(-0.09, 0, 0.5, 0), punt(0.09, 0, 0.5, 0)],
      om = [
        [0.075, 0],
        [0, 0.07],
        [-0.075, 0],
        [0, -0.07],
      ],
      a = om.map(([x, y]) => punt(x, y, -0.2, 0)),
      b = om.map(([x, y]) => punt(x * 0.7, y * 0.7, 0.18, 0));
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      I.push(neus, a[i], a[j], a[i], b[i], b[j], a[i], b[j], a[j]);
    }
    I.push(b[2], b[0], staart[0], b[0], staart[1], staart[0]);
    for (const s of [-1, 1]) {
      const v = [
        [0.04, -0.2, 0],
        [0.04, 0.13, 0],
        [0.46, -0.27, 1],
        [0.46, 0.08, 1],
        [0.78, -0.16, 2],
        [0.74, 0.06, 2],
        [1.0, 0.06, 2],
      ].map(([x, z, k]) => punt(x * s, 0.03, z, k));
      I.push(v[0], v[2], v[1], v[1], v[2], v[3], v[2], v[4], v[3], v[3], v[4], v[5], v[4], v[6], v[5]);
    }
    const g = new T.InstancedBufferGeometry();
    g.setAttribute('a_p', new T.BufferAttribute(new Float32Array(P), 4));
    g.setIndex(I);
    const n = this.L.length;
    this.A = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(T.DynamicDrawUsage);
    this.B = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(T.DynamicDrawUsage);
    g.setAttribute('i_a', this.A);
    g.setAttribute('i_b', this.B);
    g.boundingSphere = new T.Sphere();
    const m = new T.RawShaderMaterial({
      glslVersion: T.GLSL3,
      uniforms: this.M.U,
      side: T.DoubleSide,
      vertexShader:
        KOP +
        `
          in vec4 a_p,i_a,i_b;
          uniform mat4 viewMatrix,projectionMatrix;
          out vec3 vP,vL;
          flat out float vW;
          void main(){
            float maat=abs(i_b.w),sl=i_b.z,x=abs(a_p.x),sg=sign(a_p.x);
            vec3 p=a_p.xyz*(i_b.w<0.?vec3(1.,1.,1.25):vec3(1.));
            // de vleugel buigt bij de pols; op de slag omhoog vouwt hij iets in
            float h=sl*.62,h2=sl*.62+cos(asin(clamp(sl,-1.,1.)))*.25;
            if(a_p.w>.5){
              float bin=min(x,.46),bui=max(x-.46,0.);
              p.x=sg*(bin*cos(h)+bui*cos(h2));
              p.y+=bin*sin(h)+bui*sin(h2);
            }
            vL=vec3(a_p.x,a_p.w,a_p.z);
            p*=maat*.5;
            float cr=cos(i_b.y),sr=sin(i_b.y);
            p.xy=mat2(cr,sr,-sr,cr)*p.xy;
            float c=cos(i_a.w),s=sin(i_a.w);
            vP=vec3(c*p.x+s*p.z,p.y,-s*p.x+c*p.z)+i_a.xyz;
            vW=i_b.x;
            gl_Position=projectionMatrix*(viewMatrix*vec4(vP,1.));
          }
        `,
      fragmentShader:
        KOP +
        LICHT +
        `
          in vec3 vP,vL;
          flat in float vW;
          out vec4 o;
          void main(){
            vec3 N=normalize(cross(dFdx(vP),dFdy(vP))),V=normalize(uOog-vP);
            if(dot(N,V)<0.)N=-N;
            vec3 a=vec3(.018,.018,.022);
            if(vW>.5)a=mix(vec3(.11,.065,.035),vec3(.34,.28,.20),smoothstep(.35,.7,abs(vL.x))*step(N.y,0.));
            if(vW>1.5)a=mix(vec3(.17,.145,.12),vec3(.55),step(.36,vL.z)*step(vL.y,.5));
            float door=pow(max(dot(-V,uZon),0.),4.)*.5*step(.5,vL.y);
            vec3 c=a*(EZ*(max(dot(N,uZon),0.)+door)+omgeving(N))*PI1;
            o=vec4(horizon(afwerking(c),vP),236./255.);
          }
        `,
    });
    this.o = new T.Mesh(g, m);
    this.o.frustumCulled = false;
    this.g = g;
    this.M.sc.add(this.o);
  }
  tik(dt, bang) {
    this.tijd += dt;
    const { M, L, tijd: t } = this,
      zwerm = L.filter((v) => !v.w);
    // de zwerm trekt van boom naar boom
    if ((this.doelT -= dt) < 0) {
      this.doelT = 9 + Math.random() * 12;
      const [x0, y0, x1, y1] = M.I.rand;
      this.doel.set(
        x0 + 150 + Math.random() * (x1 - x0 - 300),
        26 + Math.random() * 30,
        -(y0 + 100 + Math.random() * (y1 - y0 - 200)),
      );
      // meestal in de buurt van waar jij bent
      if (Math.random() < 0.7) {
        const o = M.cam.position,
          w = Math.random() * 7;
        this.doel.set(o.x + Math.cos(w) * 90, 26 + Math.random() * 26, o.z + Math.sin(w) * 90);
      }
    }
    const f = new T.Vector3(),
      d = new T.Vector3(),
      n = L.length;
    for (let i = 0; i < n; i++) {
      const v = L[i];
      let slag, rol, kijk;
      if (v.w === 0) {
        f.copy(this.doel).sub(v.p);
        f.multiplyScalar(4 / Math.max(20, f.length()));
        for (const b of zwerm) {
          if (b === v) continue;
          d.copy(v.p).sub(b.p);
          const l = d.length();
          if (l < 3.2) f.addScaledVector(d, (2.4 * (3.2 - l)) / (l + 0.1));
          else if (l < 26) {
            f.addScaledVector(d, -0.006);
            f.addScaledVector(b.v, 0.012);
          }
        }
        if (bang) {
          d.copy(v.p).sub(bang);
          const l = d.length();
          if (l < 45) f.addScaledVector(d, (30 * (1 - l / 45)) / (l + 1));
        }
        const bodem = M.dak ? M.dakhoogte(v.p.x, v.p.z) + 13 : 24;
        if (v.p.y < bodem) f.y += (bodem - v.p.y) * 1.5;
        const o = Math.atan2(-v.v.x, -v.v.z);
        v.v.addScaledVector(f, dt);
        const s = v.v.length();
        v.v.multiplyScalar(klem(s, 7.5, 14) / (s || 1));
        v.v.y = klem(v.v.y, -3.5, 3.5);
        v.p.addScaledVector(v.v, dt);
        kijk = Math.atan2(-v.v.x, -v.v.z);
        const dk = Math.atan2(Math.sin(kijk - o), Math.cos(kijk - o)) / Math.max(dt, 0.001);
        v.rol = (v.rol || 0) + (klem(dk * 0.55, -1, 1) - (v.rol || 0)) * Math.min(1, dt * 4);
        rol = v.rol;
        v.f += dt * v.ritme * (v.v.y < -1 ? 0.25 : 1);
        slag = Math.sin(v.f * 1.6) * (v.v.y < -1 ? 0.35 : 1);
      } else if (v.w === 1) {
        // cirkelen op de thermiek
        const w = v.a + t * 0.16,
          R = 46 + 14 * Math.sin(t * 0.05 + v.a);
        v.p.set(v.c[0] + Math.cos(w) * R, v.y + Math.sin(t * 0.07 + v.a) * 14, v.c[1] + Math.sin(w) * R);
        kijk = Math.atan2(Math.sin(w), -Math.cos(w));
        rol = -0.32;
        v.f += dt;
        slag = 0.16 + (Math.sin(t * 0.31 + v.a * 3) > 0.93 ? Math.sin(v.f * 9) * 0.6 : Math.sin(v.f * 0.7) * 0.05);
      } else {
        // ganzen in een V, van oost naar west over het dorp
        const q = this.gans,
          k = Math.ceil(v.i / 2) * (v.i % 2 ? 1 : -1);
        if (!q) {
          v.p.z = 1e5;
          kijk = rol = slag = 0;
        } else {
          const s = Math.abs(k) * 2.6 + Math.sin(t * 0.5 + v.i * 2) * 0.3,
            opzij = k * 2.1 + Math.sin(t * 0.37 + v.i) * 0.25;
          v.p.set(
            q.x + q.dx * (q.s - s) - q.dz * opzij,
            q.y + Math.sin(t * 0.8 + v.i * 1.3) * 0.5,
            q.z + q.dz * (q.s - s) + q.dx * opzij,
          );
          kijk = Math.atan2(-q.dx, -q.dz);
          rol = 0;
          v.f += dt * v.ritme * 2.4;
          slag = Math.sin(v.f) * 0.85;
        }
      }
      this.A.setXYZW(i, v.p.x, v.p.y, v.p.z, kijk);
      this.B.setXYZW(i, v.w, rol, slag, v.k * (v.w === 2 ? -1 : 1));
    }
    if (this.gans) {
      this.gans.s += 17 * dt;
      if (this.gans.s > 2600) {
        this.gans = null;
        this.gansT = 70 + Math.random() * 90;
      }
    } else if ((this.gansT -= dt) < 0) {
      const o = M.cam.position,
        w = 2.6 + Math.random() * 0.9,
        dx = Math.sin(w) - 1.2,
        dz = Math.cos(w) * 0.5,
        l = Math.hypot(dx, dz);
      this.gans = { dx: dx / l, dz: dz / l, y: 78 + Math.random() * 40, s: 0 };
      this.gans.x = o.x - this.gans.dx * 1150 + (Math.random() - 0.5) * 120;
      this.gans.z = o.z - this.gans.dz * 1150 + (Math.random() - 0.5) * 120;
    }
    this.A.needsUpdate = this.B.needsUpdate = true;
  }
  /** hoe ver zijn de ganzen: [afstand, x, z] of niets */
  ganzen(o) {
    const q = this.gans;
    if (!q) return null;
    const x = q.x + q.dx * q.s,
      z = q.z + q.dz * q.s;
    return [Math.hypot(x - o.x, z - o.z, q.y - o.y), x, z];
  }
  bij() {}
}

/** Eenden: dobberen, zwemmen langs de oever en weg van wie te dichtbij komt. P = plekken op het water [x, z, hoogte] */
export class Eenden {
  constructor(M, model, P) {
    this.M = M;
    this.g = new T.Group();
    M.voertuigen.add(this.g);
    this.L = P.map(([x, z, y, dx, dz, ruim], i) => {
      const v = new Voertuig(M, model, 0);
      v.deel(i % 2 ? 'eend' : 'woerd', v.g, { schaduw: false });
      this.g.add(v.g);
      return {
        v,
        x,
        z,
        y,
        dx,
        dz,
        ruim,
        s: (((i * 0.37) % 1) - 0.5) * Math.min(4, ruim),
        o: ((i % 3) - 1) * 0.3,
        w: 0,
        k: Math.atan2(-dx, -dz),
        t: Math.random() * 6,
        f: i * 1.9,
      };
    });
    this.p = new T.Vector3();
    this.q = new T.Quaternion();
    this.e = new T.Euler(0, 0, 0, 'YXZ');
    this.tijd = 0;
  }
  tik(dt, jij) {
    this.tijd += dt;
    const { M } = this,
      o = M.cam.position;
    for (const e of this.L) {
      const x = e.x + e.dx * e.s - e.dz * e.o,
        z = e.z + e.dz * e.s + e.dx * e.o,
        ver = Math.hypot(x - o.x, z - o.z, o.y);
      e.ver = ver;
      if (ver >= 110) continue;
      const af = jij ? Math.hypot(x - jij.x, z - jij.z) : 99;
      if ((e.t -= dt) < 0 || (af < 3.5 && e.t > 1.2)) {
        // even stilliggen, dan weer een stukje; schrikken van iemand op de kant
        const weg = af < 3.5 ? Math.sign((x - jij.x) * e.dx + (z - jij.z) * e.dz) || 1 : 0;
        e.w = weg ? weg * 0.9 : Math.random() < 0.4 ? 0 : (Math.random() < 0.5 ? -1 : 1) * (0.16 + Math.random() * 0.2);
        e.t = weg ? 1.2 : 3 + Math.random() * 7;
        if (af < 3.5) this.opKwaak?.(x, z);
      }
      if (af < 16 && Math.random() < dt * 0.02) this.opKwaak?.(x, z);
      if (Math.abs(e.s) > e.ruim && Math.sign(e.s) === Math.sign(e.w)) e.w = -e.w;
      e.sn = (e.sn || 0) + (e.w - (e.sn || 0)) * Math.min(1, dt * 1.2);
      e.s += e.sn * dt;
      const r = e.w < 0 ? -1 : 1,
        doel = Math.atan2(-e.dx * r, -e.dz * r),
        dk = Math.atan2(Math.sin(doel - e.k), Math.cos(doel - e.k));
      e.k += dk * Math.min(1, dt * 1.6);
      const t = this.tijd + e.f;
      e.v.zet(
        this.p.set(x, e.y + Math.sin(t * 1.7) * 0.004, z),
        this.q.setFromEuler(this.e.set(Math.sin(t * 1.3) * 0.02, e.k, Math.sin(t * 1.9) * 0.025)),
      );
    }
  }
  /** alleen de eenden die in beeld zwemmen */
  bij(oog, f) {
    for (const e of this.L) {
      const { x, y, z } = e.v.g.position;
      e.v.ver(e.ver > 22 * f, 0.035);
      e.v.g.visible = e.ver < 110 && this.M.blik.ziet(x, y, z, 0.6);
    }
  }
}
