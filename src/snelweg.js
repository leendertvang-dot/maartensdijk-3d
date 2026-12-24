// De A27: rijstroken op het dijklichaam en verder het land in, met doorgaand verkeer en vrachtwagens.
import * as T from 'three';
import { KOP, LICHT } from './glsl.js';
import { Lijn } from './weg.js';
import { LAK as LAKKEN } from './dingen.js';

// rijstroken vanaf de middenberm, midden van elke strook in meters, met snelheid
const STROOK = [
  [2.75, 32.5],
  [6.25, 29.5],
  [9.75, 24.5],
];
export class Snelweg {
  constructor(M, banen) {
    this.M = M;
    this.g = new T.Group();
    M.voertuigen.add(this.g);
    this.lijn = banen.map((b) => {
      const P = [];
      for (let i = 0; i < b.length; i += 4) P.push([b[i], -b[i + 1], b[i + 2], b[i + 3]]);
      return new Lijn(P, 10, 2);
    });
    for (const l of this.lijn) {
      this.wegdek(l);
      this.scherm(l);
    }
    this.maakVerkeer();
    this.nul = new T.Matrix4();
    this.terug = Array.from({ length: 6 }, () => new T.Matrix4());
    this.oog = new T.Vector3();
    this.tijd = 0;
  }
  wegdek(l) {
    const P = [],
      Q = [],
      I = [],
      u = {},
      n = Math.round(l.lang / 10);
    for (let i = 0; i <= n; i++) {
      const s = (i / n) * l.lang;
      l.op(s, 0, u);
      // de breedte is langs een oost-westlijn gemeten, de weg loopt schuin
      const h = u.b * Math.abs(u.dz);
      for (const k of [-1, 1]) {
        P.push(u.x - u.dz * h * k, u.y + 0.045, u.z + u.dx * h * k);
        Q.push(h * (1 + k), s, 2 * h);
      }
      if (i) I.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(P), 3));
    g.setAttribute('a_q', new T.BufferAttribute(new Float32Array(Q), 3));
    g.setIndex(I);
    g.boundingSphere = new T.Sphere();
    const m = new T.RawShaderMaterial({
      glslVersion: T.GLSL3,
      uniforms: this.M.U,
      side: T.DoubleSide,
      vertexShader:
        KOP +
        `
          in vec3 position,a_q;
          uniform mat4 viewMatrix,projectionMatrix;
          out vec3 vP,vQ;
          void main(){
            vP=position;
            vQ=a_q;
            gl_Position=projectionMatrix*(viewMatrix*vec4(position,1.));
            gl_Position.z-=.00003*gl_Position.w;
          }
        `,
      fragmentShader:
        KOP +
        LICHT +
        `
          in vec3 vP,vQ;
          out vec4 o;
          float lijn(float q,float m,float b){
            float f=fwidth(vQ.x)*.7+.004;
            return smoothstep(b+f,b-f,abs(q-m))*min(1.,b*2./f);
          }
          void main(){
            float q=vQ.x,s=vQ.y,af=distance(vP,uOog);
            vec4 r=texture(tRuis,vP.xz*.37),r2=texture(tRuis,vP.xz*.021);
            // open asfalt, iets lichter in de rijsporen
            vec3 a=vec3(.082,.080,.078)*(.80+.40*mix(r.g,.5,smoothstep(20.,120.,af)))*(.9+.2*r2.g);
            float spoor=0.;
            for(int i=0;i<3;i++){
              float m=2.75+3.5*float(i);
              spoor+=smoothstep(.5,.1,abs(abs(q-m)-.85));
            }
            a*=1.-.16*spoor;
            float d=fract(s/12.),fs=fwidth(s)/12.;
            float streep=smoothstep(.25+fs,.25-fs,abs(d-.5)*2.);
            streep=mix(streep,.25,smoothstep(.2,.6,fs));
            float w=max(max(lijn(q,.90,.10),lijn(q,11.6,.10)),max(lijn(q,4.5,.075),lijn(q,8.,.075))*streep);
            a=mix(a,vec3(.62,.62,.60),w*.9);
            // naast de vluchtstrook: berm
            float berm=smoothstep(14.8,15.1,q)*step(16.,vQ.z);
            a=mix(a,vec3(.060,.088,.026)*(.7+.6*r.b)*(.8+.4*r2.r),berm);
            vec3 E=EZ*uZon.y+omgeving(vec3(0.,1.,0.));
            vec3 V=normalize(uOog-vP),H=normalize(V+uZon);
            vec3 c=a*E*PI1+EZ*pow(max(H.y,0.),24.)*.035*(1.-berm);
            o=vec4(klaar(c,vP),1.);
          }
        `,
    });
    const o = new T.Mesh(g, m);
    o.frustumCulled = false;
    o.matrixAutoUpdate = false;
    o.renderOrder = 5;
    this.g.add(o);
  }
  /** glazen geluidsscherm langs de buitenrand van het viaduct over de Dorpsweg */
  scherm(l) {
    const P = [],
      N = [],
      Q = [],
      I = [],
      u = {},
      R = [];
    for (let s = 0; s < l.lang; s += 1.5) {
      l.op(s, 0, u);
      if (Math.abs(-u.z - 22) > 29.4) continue;
      const h = u.b * Math.abs(u.dz);
      R.push([u.x - u.dz * h, u.z + u.dx * h, -u.dz, u.dx, s]);
    }
    // buitenkant, bovenkant en binnenkant van een dun, hol scherm
    for (const [o0, y0, o1, y1, zij, op] of [
      [0.3, 6.02, 0.3, 8.42, 1, 0],
      [0.3, 8.42, -0.3, 8.42, 0, 1],
      [-0.3, 8.42, -0.3, 6.02, -1, 0],
    ])
      R.forEach(([x, z, nx, nz, s], i) => {
        const k = P.length / 3;
        for (const [o, y] of [
          [o0, y0],
          [o1, y1],
        ]) {
          P.push(x + nx * o, y, z + nz * o);
          N.push(nx * zij, op, nz * zij);
          Q.push(s, op ? 9 : y - 6.02, 0);
        }
        if (i) I.push(k - 2, k - 1, k, k, k - 1, k + 1);
      });
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(P), 3));
    g.setAttribute('a_n', new T.BufferAttribute(new Float32Array(N), 3));
    g.setAttribute('a_q', new T.BufferAttribute(new Float32Array(Q), 3));
    g.setIndex(I);
    const o = new T.Mesh(
      g,
      new T.RawShaderMaterial({
        glslVersion: T.GLSL3,
        uniforms: this.M.U,
        side: T.DoubleSide,
        vertexShader:
          KOP +
          `
            in vec3 position,a_n,a_q;
            uniform mat4 viewMatrix,projectionMatrix;
            uniform vec3 uOog;
            out vec3 vP,vN,vQ;
            void main(){
              vP=position;
              vN=a_n;
              vQ=a_q;
              gl_Position=projectionMatrix*(viewMatrix*vec4(position,1.));
              // net iets meer naar voren dan de ramen in wereld.js, want het scherm uit bodem.py staat er vlak achter
              vec4 q=projectionMatrix*(viewMatrix*vec4(mix(position,uOog,.5/max(distance(position,uOog),1.)),1.));
              gl_Position.z=q.z/q.w*gl_Position.w;
            }
          `,
        fragmentShader:
          KOP +
          LICHT +
          `
            in vec3 vP,vN,vQ;
            out vec4 o;
            void main(){
              vec3 N=normalize(vN),V=normalize(uOog-vP);
              if(dot(N,V)<0.)N=-N;
              float d=abs(fract(vQ.x/3.)-.5)*3.,f=fwidth(vQ.x)+.002;
              float staal=max(smoothstep(1.43-f,1.43+f,d),max(smoothstep(.10+f,.10,vQ.y),smoothstep(2.30-f,2.30,vQ.y)));
              vec3 a=mix(vec3(.030,.050,.044),vec3(.24,.26,.26),staal);
              vec3 c=a*(EZ*max(dot(N,uZon),0.)+omgeving(N))*PI1;
              float F=.05+.95*pow(1.-max(dot(N,V),0.),5.);
              vec3 R=reflect(-V,N);
              c=mix(c,lin(lucht(vec3(R.x,abs(R.y),R.z),2.)),F*(1.-staal));
              o=vec4(klaar(c,vP),1.);
            }
          `,
      }),
    );
    o.matrixAutoUpdate = false;
    this.g.add(o);
  }
  maakVerkeer() {
    const { D } = this.M;
    this.A = [];
    let zaad = 7;
    const r = () => ((zaad = (zaad * 16807) % 2147483647) % 10007) / 10007;
    this.lijn.forEach((l, b) =>
      STROOK.forEach(([q, v], k) => {
        // op elke strook rijdt iedereen even hard; de tussenruimte verschilt
        for (let s = r() * 60; s < l.lang - 30; s += (k === 0 ? 70 : 52) + r() * r() * 420)
          this.A.push({
            l,
            b,
            k,
            q,
            s,
            v: v * (b ? 1 : 0.985),
            vracht: k === 2 && r() < 0.32,
            soort: [0, 1, 2, 0, 1, 3][Math.floor(r() * 6)],
            lak: Math.floor(r() * 12),
          });
      }),
    );
    // zes stroken: elk een eigen nummer voor de bewegingsvector, want binnen een strook rijdt alles gelijk op
    this.sets = [];
    for (let b = 0; b < 2; b++)
      for (let k = 0; k < 3; k++) {
        const mat = D.rijMat(13 + b * 3 + k),
          rij = this.A.filter((a) => a.b === b && a.k === k && !a.vracht);
        for (let soort = 0; soort < 4; soort++)
          for (let lod = 0; lod < 4; lod++) {
            const L = rij.filter((a) => a.soort === soort),
              q = L.length && D.stel(`auto${soort}_${lod}`, L.length, mat);
            if (!q) continue;
            this.g.add(q.o);
            this.sets.push({ ...q, L, lod, soort });
          }
      }
    this.vracht = new Vrachtwagens(
      this.M,
      this.A.filter((a) => a.vracht),
    );
    this.g.add(this.vracht.o);
  }
  toon(a) {
    this.g.visible = a;
  }
  tik(dt) {
    this.tijd += dt;
    const u = {},
      { x: ox, z: oz } = this.oog;
    for (const a of this.A) {
      a.s += a.v * dt;
      if (a.s > a.l.lang) a.s -= a.l.lang;
      // alleen uitrekenen wat in de buurt is, de rest om de beurt
      a.l.op(a.s, 0, u);
      const o = a.q - u.b * Math.abs(u.dz);
      a.x = u.x - u.dz * o;
      a.z = u.z + u.dx * o;
      a.y = u.y + 0.05;
      a.r = Math.atan2(-u.dz, u.dx);
      a.d = Math.hypot(a.x - ox, a.z - oz);
    }
    for (let i = 0; i < 6; i++) {
      const l = this.lijn[i < 3 ? 0 : 1],
        v = STROOK[i % 3][1] * (i < 3 ? 0.985 : 1) * dt;
      const [s] = l.bij(ox, oz);
      l.op(s, 0, u);
      this.terug[i].makeTranslation(-u.dx * v, 0, -u.dz * v);
    }
  }
  bij(oog, f) {
    this.oog.copy(oog);
    if (!this.g.visible || this.A[0].x === undefined) return;
    for (const q of this.sets) {
      let n = 0;
      const d0 = [0, 24, 70, 150][q.lod] * f,
        d1 = [24, 70, 150, 3200][q.lod] * f;
      for (const a of q.L) {
        const d = Math.hypot(a.d, oog.y);
        if (d < d0 || d >= d1) continue;
        q.IA.setXYZW(n, a.x, a.z, a.r, a.y);
        const c = LAKKEN[a.lak];
        q.IB.array.set([c[0] * 255, c[1] * 255, c[2] * 255, q.soort], n * 4);
        n++;
      }
      q.g.instanceCount = n;
      q.o.visible = n > 0;
      if (n) q.IA.needsUpdate = q.IB.needsUpdate = true;
    }
    this.vracht.bij();
  }
  dingen() {
    return this.g.visible ? this.terug.map((m, i) => [13 + i, this.nul, m]) : [];
  }
}

// Vrachtwagen met oplegger, uit een handvol vlakken: van de snelweg zie je ze alleen op afstand
class Vrachtwagens {
  constructor(M, L) {
    this.L = L;
    const P = [],
      N = [],
      K = [],
      I = [],
      doos = (x0, x1, b, y0, y1, kleur, schuin = 0) => {
        const o = [
          [x0, y0, -b],
          [x1, y0, -b],
          [x1, y0, b],
          [x0, y0, b],
          [x0, y1, -b],
          [x1 - schuin, y1, -b],
          [x1 - schuin, y1, b],
          [x0, y1, b],
        ];
        for (const [h, n] of [
          [
            [0, 4, 5, 1],
            [0, 0, -1],
          ],
          [
            [2, 6, 7, 3],
            [0, 0, 1],
          ],
          [
            [1, 5, 6, 2],
            [1, schuin ? 0.12 : 0, 0],
          ],
          [
            [3, 7, 4, 0],
            [-1, 0, 0],
          ],
          [
            [4, 7, 6, 5],
            [0, 1, 0],
          ],
        ]) {
          const k = P.length / 3;
          for (const i of h) {
            P.push(...o[i]);
            N.push(...n);
            K.push(kleur);
          }
          I.push(k, k + 1, k + 2, k, k + 2, k + 3);
        }
      };
    // kleur: 0 lak, 1 zeil, 2 zwart, 3 glas, 4 achterlicht
    doos(-13.4, 0.0, 1.27, 1.15, 3.95, 1);
    doos(-13.3, 1.0, 1.0, 0.75, 1.15, 2);
    doos(0.75, 2.95, 1.24, 0.5, 3.3, 0, 0.22);
    doos(0.85, 2.3, 1.15, 3.3, 3.85, 0, 0.7);
    doos(2.62, 2.93, 1.15, 1.95, 2.95, 3, 0.09);
    for (const x of [-11.6, -10.3, -9.0, 0.2, 2.1])
      for (const z of [-1.12, 1.12]) {
        const k = P.length / 3,
          n = 12;
        for (let i = 0; i <= n; i++) {
          const a = (i / n) * 2 * Math.PI;
          for (const d of [-0.15, 0.15]) {
            P.push(x + Math.cos(a) * 0.5, 0.5 + Math.sin(a) * 0.5, z + d);
            N.push(Math.cos(a) * 0.6, Math.sin(a) * 0.6, Math.sign(z) * 0.8);
            K.push(2);
          }
          if (i) I.push(k + i * 2 - 2, k + i * 2 - 1, k + i * 2, k + i * 2, k + i * 2 - 1, k + i * 2 + 1);
        }
        const c = P.length / 3;
        P.push(x, 0.5, z + Math.sign(z) * 0.15);
        N.push(0, 0, Math.sign(z));
        K.push(2);
        for (let i = 0; i < n; i++) I.push(c, k + i * 2 + (z > 0 ? 1 : 0), k + i * 2 + 2 + (z > 0 ? 1 : 0));
      }
    const g = new T.InstancedBufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(P), 3));
    g.setAttribute('a_n', new T.BufferAttribute(new Float32Array(N), 3));
    g.setAttribute('a_k', new T.BufferAttribute(new Float32Array(K), 1));
    g.setIndex(I);
    this.IA = new T.InstancedBufferAttribute(new Float32Array(L.length * 4), 4).setUsage(T.DynamicDrawUsage);
    this.IB = new T.InstancedBufferAttribute(new Float32Array(L.length * 4), 4);
    L.forEach((a, i) => this.IB.setXYZW(i, i * 1.7, a.lak / 12, 15 + a.b * 3, 0));
    g.setAttribute('i_a', this.IA);
    g.setAttribute('i_b', this.IB);
    g.instanceCount = L.length;
    g.boundingSphere = new T.Sphere();
    this.o = new T.Mesh(
      g,
      new T.RawShaderMaterial({
        glslVersion: T.GLSL3,
        uniforms: M.U,
        side: T.DoubleSide,
        vertexShader:
          KOP +
          `
            in vec3 position,a_n;
            in float a_k;
            in vec4 i_a,i_b;
            uniform mat4 viewMatrix,projectionMatrix;
            out vec3 vP,vN,vL;
            flat out float vK;
            flat out vec4 vI;
            void main(){
              float c=cos(i_a.z),s=sin(i_a.z);
              mat2 R=mat2(c,-s,s,c);
              vL=position;
              vP=vec3(R*position.xz,position.y).xzy+i_a.xwy;
              vN=vec3(R*a_n.xz,a_n.y).xzy;
              vK=a_k;
              vI=i_b;
              gl_Position=projectionMatrix*(viewMatrix*vec4(vP,1.));
            }
          `,
        fragmentShader:
          KOP +
          LICHT +
          `
            in vec3 vP,vN,vL;
            flat in float vK;
            flat in vec4 vI;
            out vec4 o;
            void main(){
              vec3 N=normalize(vN),V=normalize(uOog-vP);
              if(dot(N,V)<0.)N=-N;
              float kl=floor(vI.y*7.);
              vec3 lak=kl<2.?vec3(.62):kl<3.?vec3(.03,.09,.30):kl<4.?vec3(.38,.03,.02):kl<5.?vec3(.03,.15,.08):kl<6.?vec3(.50,.28,.02):vec3(.05,.05,.06);
              vec3 a=vec3(.02);
              if(vK<.5)a=lak;
              else if(vK<1.5){
                a=mix(vec3(.60,.60,.58),lak,step(.7,fract(vI.x*.77)));
                a*=.86+.14*smoothstep(.0,.06,abs(fract(vL.x*.45)-.5));
                a*=1.-.5*step(abs(vN.x),.5)*smoothstep(.05,.03,abs(vL.y-1.25));
              }
              vec3 E=EZ*max(dot(N,uZon),0.)+omgeving(N)*(.45+.55*smoothstep(0.,1.4,vL.y));
              vec3 c=a*E*PI1;
              float F=.04+.96*pow(1.-max(dot(N,V),0.),5.);
              vec3 R=reflect(-V,N);
              if(vK<.5||vK>2.5)c=mix(c,lin(lucht(vec3(R.x,abs(R.y),R.z),3.)),F*(vK>2.5?1.6:1.));
              if(vL.x<-13.35&&vL.y<1.5&&abs(vL.z)>.95)c+=vec3(.5,.01,.005);
              o=vec4(klaar(c,vP),1.-vI.z/255.);
            }
          `,
      }),
    );
    this.o.frustumCulled = false;
  }
  bij() {
    this.L.forEach((a, i) => this.IA.setXYZW(i, a.x, a.z, a.r, a.y));
    this.IA.needsUpdate = true;
  }
}
