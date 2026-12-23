// Auto's, lantaarns, borden, banken, koeien; lucht, water en zonnegloed
import * as T from 'three';
import { KOP, LICHT, VLAKTE } from './glsl.js';
const RUW = (v, f, U, x = {}) =>
  new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: v, fragmentShader: f, uniforms: U, ...x });
const vert =
  KOP +
  `
    in vec3 position;
    in vec2 a_u;
    in vec4 a_n;
    in vec4 a_k;
    in vec4 i_a;
    in vec4 i_b;
    uniform mat4 projectionMatrix,viewMatrix;
    out vec3 vP,vN,vK;
    out vec2 vU;
    flat out float vM;
    flat out vec3 vT;
    flat out float vS;
    void main(){
      float c=cos(i_a.z),s=sin(i_a.z);
      mat2 R=mat2(c,-s,s,c);
      vec3 l=position*.001*i_a.w;
      l.xz=R*l.xz;
      vec3 n=a_n.xyz;
      n.xz=R*n.xz;
      vP=l+vec3(i_a.x,.02,i_a.y);
      vN=n;
      vK=a_k.rgb;
      vM=floor(a_k.a*255.+.5);
      vU=a_u;
      vT=i_b.rgb;
      vS=floor(i_b.a*255.+.5);
      if(vM>9.5){
        vec3 m=position*.001;
        vec2 p=vM<10.5?vec2(m.x+2.56,2.-m.y)*200.:vM<11.5?vec2((m.x+2.56)*200.,m.z*200.):vM<12.5?vec2((1.+m.z)*200.,600.+(2.-m.y)*200.):vM<13.5?vec2(400.+(1.+m.z)*200.,600.+(2.-m.y)*200.):vec2(800.,600.)+a_u*224.;
        vU=p;
      }
      gl_Position=projectionMatrix*(viewMatrix*vec4(vP,1.));
    }
  `;
const frag =
  KOP +
  LICHT +
  VLAKTE +
  `
    in vec3 vP,vN,vK;
    in vec2 vU;
    flat in float vM;
    flat in vec3 vT;
    flat in float vS;
    uniform sampler2D tBord,tNaam,tAuto;
    uniform vec2 uNaam;
    out vec4 o;
    void main(){
      vec3 N=normalize(vN),V=normalize(uOog-vP);
      if(dot(N,V)<0.)N=-N;
      vec3 a=pow(vK,vec2(2.2,1.).xxx);
      float gl=0.,ru=0.,fg=vM>1.5&&vM<2.5?.082:.046;
      if(vM>.5&&vM<1.5){
        a=vT*vT*vK;
        gl=.9;
        ru=1.;
      } else if(vM>1.5&&vM<2.5){
        a=vec3(.012,.014,.015);
        gl=1.;
        ru=1.;
      } else if(vM>2.5&&vM<3.5){
        gl=.35;
        ru=.6;
      } else if(vM>3.5&&vM<4.5){
        a=vec3(.75,.74,.70);
        gl=.25;
      } else if(vM>4.5&&vM<5.5){
        a=pow(texture(tBord,vec2(vU.x,1.-vU.y)).rgb,vec3(2.2));
        if(texture(tBord,vec2(vU.x,1.-vU.y)).a<.4)discard;
      } else if(vM>5.5&&vM<6.5){
        if(texture(tBord,vec2(vU.x,1.-vU.y)).a<.4)discard;
      } else if(vM>6.5&&vM<7.5){
        vec2 c=vec2(mod(vS,uNaam.x),floor(vS/uNaam.x));
        a=pow(texture(tNaam,(c+vec2(vU.x,1.-vU.y))/uNaam).rgb,vec3(2.2));
        gl=.12;
      }
      float klr=0.;
      // auto: tekening met lak (r), glans (g), licht (b) en kleur (a)
      if(vM>9.5){
        vec2 q=vU;
        if(vM>10.5&&vM<11.5)q.y=400.+abs(q.y);
        vec4 t=texture(tAuto,(vec2(mod(vS,2.),floor(vS*.5))*1024.+q)/2048.,LB);
        vec3 hk=mix(vec3(1.),mix(vec3(1.,.62,.05),vec3(1.,.03,.02),smoothstep(.5,1.,t.a)),smoothstep(0.,.5,t.a));
        a=mix(hk*t.b*t.b,vT*vT*t.b*1.25,t.r);
        float gs=smoothstep(.70,.95,t.g);
        gl=mix(t.g*t.g*.8+gs*.4,.9,t.r);
        ru=mix(smoothstep(.1,.6,t.g),1.,t.r);
        fg=mix(.046,.082,gs);
        klr=.05*smoothstep(.8,1.,t.a)*t.b*gs;
      }
      if(vM>7.5&&vM<8.5){
        vec2 q=vU*vec2(2.,1.);
        float d=length(vec2(fract(q.x)-.5,q.y-.5)*vec2(1.,1.1));
        a=mix(vec3(.62),vec3(.045),smoothstep(.26,.40,d));
        gl=.95;
        ru=1.;
      } else if(vM>8.5&&vM<9.5){
        float l=smoothstep(.10,.16,abs(fract(vU.y*2.)-.5));
        a=mix(vec3(.16,.004,.004),vec3(.42,.012,.010),l);
        gl=.85;
        ru=1.;
        klr=.03;
      }
      float zl=dot(N,uZon)>0.?zonlicht(vP,N):0.;
      float ao=(.35+.65*smoothstep(0.,.55,vP.y+max(N.y,0.)*.6));
      vec4 l1,l2;
      plek(vP,l1,l2);
      vec3 E=EZ*max(dot(N,uZon),0.)*zl+omgevingp(N,l1,l2)*ao;
      vec3 c=a*E*PI1+vec3(1.,.05,.03)*klr;
      vec3 H=normalize(V+uZon);
      c+=EZ*zl*pow(max(dot(N,H),0.),mix(18.,320.,ru))*mix(.02,.70,ru)*max(dot(N,uZon),0.);
      if(gl>0.){
        vec3 R=reflect(-V,N);
        float nv=max(dot(V,N),0.),f0=fg;
        float f=min((f0+(1.-f0)*pow(1.-nv,4.8))*gl,.94);
        // omgeving in de lak: lucht, huizen en bomen op de horizon, straat eronder
        float az=atan(R.z,R.x);
        float r1=texture(tRuis,vec2(az*.7,vP.x*.004+.31)).r,r2=texture(tRuis,vec2(az*2.9,.7)).r;
        float sk=.10+.22*r1+.06*r2;
        vec3 h=lin(lucht(vec3(R.x,max(R.y,.03),R.z),2.5));
        h=mix(h,mix(vec3(.055,.070,.030),vec3(.15,.10,.070),smoothstep(.45,.55,r2)),smoothstep(sk+.025,sk-.025,R.y));
        h=mix(h,vec3(.105,.095,.085)*(.35+.65*l2.x),smoothstep(.0,-.05,R.y));
        h*=mix(.5,1.,ao)*mix(.5,1.,min(l2.x,1.));
        c=mix(c,h,f);
        c+=vec3(1.,.72,.42)*min(pow(max(dot(R,uZon),0.),1200.)*zl*ru*12.,8.);
      }
      vec3 k=afwerking(nevel(c,vP));
      o=vec4(horizon(k,vP),1.);
    }
  `;
const diepV =
    KOP +
    `
      in vec3 position;
      in vec4 i_a;
      uniform mat4 projectionMatrix,viewMatrix;
      void main(){
        float c=cos(i_a.z),s=sin(i_a.z);
        vec3 l=position*.001*i_a.w;
        l.xz=mat2(c,-s,s,c)*l.xz;
        gl_Position=projectionMatrix*(viewMatrix*vec4(l+vec3(i_a.x,.02,i_a.y),1.));
      }
    `,
  diepF = KOP + `out vec4 o;void main(){o=vec4(1.);}`;
export const LAK = [
  [0.9, 0.9, 0.89],
  [0.9, 0.9, 0.89],
  [0.1, 0.1, 0.11],
  [0.12, 0.12, 0.13],
  [0.42, 0.43, 0.45],
  [0.62, 0.63, 0.65],
  [0.62, 0.63, 0.65],
  [0.09, 0.14, 0.3],
  [0.12, 0.19, 0.36],
  [0.4, 0.06, 0.07],
  [0.3, 0.33, 0.3],
  [0.62, 0.55, 0.42],
];
const VER = {
  auto: [24, 70, 300],
  lamp: [24, 320],
  bord: [120, 120],
  paaltje: [70, 70],
  bank: [130, 130],
  abri: [220, 220],
  speel: [160, 160],
  fietsenrek: [22, 110],
  brievenbus: [90, 90],
  bak: [90, 90],
  koe: [30, 110, 420],
  naambord: [110, 110],
};
export class Dingen {
  constructor(sc, U, buf, meta, lees, dmeta) {
    this.g = new T.Group();
    sc.add(this.g);
    const geo = {};
    for (const n in meta.mesh) {
      const [nv, ni, o, oi] = meta.mesh[n],
        b = new T.InterleavedBuffer(new Int16Array(buf, o, nv * 8), 8),
        bb = new T.InterleavedBuffer(new Uint8Array(buf, o, nv * 16), 16),
        bi = new T.InterleavedBuffer(new Int8Array(buf, o, nv * 16), 16),
        g = new T.BufferGeometry();
      g.setAttribute('position', new T.InterleavedBufferAttribute(b, 3, 0));
      g.setAttribute('a_u', new T.InterleavedBufferAttribute(bb, 2, 6, true));
      g.setAttribute('a_n', new T.InterleavedBufferAttribute(bi, 4, 8, true));
      g.setAttribute('a_k', new T.InterleavedBufferAttribute(bb, 4, 12, true));
      g.setIndex(new T.BufferAttribute(new Uint16Array(buf, oi, ni), 1));
      geo[n] = g;
    }
    this.mat = RUW(vert, frag, Object.assign({ uNaam: { value: new T.Vector2(...meta.namen) } }, U), {
      side: T.DoubleSide,
    });
    for (const k in U) this.mat.uniforms[k] = U[k];
    this.diep = RUW(diepV, diepF, {}, { side: T.DoubleSide });
    this.L = [];
    this.M = {};
    for (const n in VER) {
      if (!dmeta[n]) continue;
      const it = lees(n, (x, z, r, s, k, t) => [x, z, r, s, k, t]);
      const soort = new Map();
      for (const i of it) {
        const k = n === 'naambord' ? 0 : i[4];
        if (!soort.has(k)) soort.set(k, []);
        soort.get(k).push(i);
      }
      for (const [k, l] of soort)
        for (const lod of [0, 1, 2]) {
          const gn = `${n}${k}_${lod}`;
          if (!geo[gn]) continue;
          const g = new T.InstancedBufferGeometry();
          for (const a in geo[gn].attributes) g.setAttribute(a, geo[gn].attributes[a]);
          g.setIndex(geo[gn].index);
          const A = new Float32Array(l.length * 4),
            B = new Uint8Array(l.length * 4),
            IA = new T.InstancedBufferAttribute(A, 4).setUsage(T.DynamicDrawUsage),
            IB = new T.InstancedBufferAttribute(B, 4, true).setUsage(T.DynamicDrawUsage);
          g.setAttribute('i_a', IA);
          g.setAttribute('i_b', IB);
          g.boundingSphere = new T.Sphere(new T.Vector3(), 1e4);
          const o = new T.Mesh(g, this.mat);
          o.frustumCulled = false;
          o.matrixAutoUpdate = false;
          o.renderOrder = 0;
          this.g.add(o);
          const V = VER[n],
            meer = !!geo[`${n}${k}_${lod + 1}`];
          this.L.push({ n, l, o, g, A, B, IA, IB, d0: lod ? V[lod - 1] : 0, d1: meer ? V[lod] : V[V.length - 1] });
        }
    }
  }
  bij(cx, cz, kx, kz, hoek, f, alles) {
    for (const q of this.L) {
      let n = 0;
      const d0 = q.d0 * f,
        d1 = q.d1 * f;
      for (const i of q.l) {
        const dx = i[0] - cx,
          dz = i[1] - cz,
          d = Math.sqrt(dx * dx + dz * dz);
        if (d < d0 || d >= d1) continue;
        if (!alles && d > 9 && dx * kx + dz * kz < d * hoek - 6) continue;
        const j = n * 4;
        q.A[j] = i[0];
        q.A[j + 1] = i[1];
        q.A[j + 2] = i[2];
        q.A[j + 3] = i[3];
        const c = LAK[i[5] % 12];
        q.B[j] = c[0] * 255;
        q.B[j + 1] = c[1] * 255;
        q.B[j + 2] = c[2] * 255;
        q.B[j + 3] = i[4];
        n++;
      }
      q.g.instanceCount = n;
      q.o.visible = n > 0;
      q.n = n;
      if (n) {
        q.IA.clearUpdateRanges();
        q.IA.addUpdateRange(0, n * 4);
        q.IA.needsUpdate = true;
        q.IB.clearUpdateRanges();
        q.IB.addUpdateRange(0, n * 4);
        q.IB.needsUpdate = true;
      }
    }
  }
}
const heel = `in vec2 position;out vec2 vC;void main(){vC=position;gl_Position=vec4(position,.99999,1.);}`;
export function lucht(sc, U) {
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 3, -1, -1, 3]), 2));
  g.boundingSphere = new T.Sphere(new T.Vector3(), 1e4);
  U.uStraal = { value: new T.Matrix4() };
  U.uGloed = { value: 0 };
  const m = RUW(
    KOP + heel,
    KOP +
      LICHT +
      `
        in vec2 vC;
        uniform mat4 uStraal;
        out vec4 o;
        float rand(vec2 p){
          return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);
        }
        void main(){
          vec4 p=uStraal*vec4(vC,1.,1.);
          vec3 d=normalize(p.xyz/p.w-uOog);
          vec3 c=hem(lucht(vec3(d.x,max(d.y,.004),d.z),0.));
          float s=max(dot(d,uZon),0.);
          c+=vec3(1.,.90,.70)*(pow(s,1400.)*2.+pow(s,90.)*.22);
          o=vec4(c+(rand(gl_FragCoord.xy)-.5)*.008,1.);
        }
      `,
    U,
    { depthWrite: false, depthFunc: T.LessEqualDepth },
  );
  const o = new T.Mesh(g, m);
  o.frustumCulled = false;
  o.renderOrder = 8;
  sc.add(o);
  const gm = RUW(
    KOP + heel.replace('.99999', '-1.'),
    KOP +
      `
        in vec2 vC;
        uniform mat4 uStraal;
        uniform vec3 uOog,uZon;
        uniform float uGloed;
        out vec4 o;
        void main(){
          vec4 p=uStraal*vec4(vC,1.,1.);
          vec3 d=normalize(p.xyz/p.w-uOog);
          float s=max(dot(d,uZon),0.);
          float g=pow(s,6.)*.10+pow(s,38.)*.20+pow(s,420.)*.35;
          o=vec4(vec3(1.,.80,.52)*g*uGloed,1.);
        }
      `,
    U,
    {
      depthTest: false,
      depthWrite: false,
      transparent: true,
      blending: T.CustomBlending,
      blendSrc: T.OneMinusDstColorFactor,
      blendDst: T.OneFactor,
    },
  );
  const q = new T.Mesh(g, gm);
  q.frustumCulled = false;
  q.renderOrder = 20;
  sc.add(q);
  return { lucht: o, gloed: q };
}
export function water(sc, U, buf) {
  const d = new DataView(buf),
    nv = d.getUint32(0, true),
    ni = d.getUint32(4, true),
    P = new Int16Array(buf, 8, nv * 2),
    o0 = 8 + nv * 4,
    I = new Uint32Array(buf.slice(o0, o0 + ni * 4)),
    p = new Float32Array(nv * 3);
  for (let i = 0; i < nv; i++) {
    p[i * 3] = P[i * 2] * 0.05;
    p[i * 3 + 1] = -0.58;
    p[i * 3 + 2] = -P[i * 2 + 1] * 0.05;
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(p, 3));
  g.setIndex(new T.BufferAttribute(I, 1));
  g.computeBoundingSphere();
  const m = RUW(
    KOP +
      `in vec3 position;uniform mat4 projectionMatrix,viewMatrix;out vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*(viewMatrix*vec4(position,1.));}`,
    KOP +
      LICHT +
      VLAKTE +
      `
        in vec3 vP;
        uniform sampler2D tVk,tVd,tGrond;
        uniform mat4 uVV;
        uniform vec4 uVs;
        out vec4 o;
        float dz(float d){
          return uVs.z/(d*2.-1.+uVs.w);
        }
        void main(){
          vec3 V=uOog-vP;
          float ds=length(V);
          V/=ds;
          vec2 x=vP.xz;
          float r1=texture(tRuis,x*.19+uTijd*vec2(.010,.007)).a,r2=texture(tRuis,x.yx*.41-uTijd*vec2(.014,.009)).a;
          float am=.016/(1.+ds*.10);
          vec3 N=normalize(vec3((r1-.5)*am+(r2-.5)*am,1.,(r2-.5)*am-(r1-.5)*am*.6));
          float k1=texture(tRuis,x*.21).r,fijn=texture(tRuis,x*2.3).b,grof=texture(tRuis,x*.021).r;
          float kr=smoothstep(.0,.05,grof*.62+k1*.38+(texture(tRuis,x*.83).b-.5)*.16-.735)*smoothstep(.30,.42,fijn+.12);
          vec3 up=vec3(0.,1.,0.);
          float zl=zonlicht(vP+vec3(0.,.1,0.),up);
          float ao=textureLod(tAO,kuv(x),0.).r*1.25;
          vec3 a=mix(vec3(.010,.013,.006),mix(vec3(.040,.070,.012),vec3(.095,.150,.030),fijn)*(.75+.5*k1),kr);
          vec3 c=a*(EZ*uZon.y*zl+omgeving(up)*ao)*PI1;
          vec3 R=reflect(-V,N);
          R.y=max(abs(R.y),.004);
          float f=.022+.978*pow(1.-max(V.y,0.),5.);
          f*=1.-kr*.94;
          // straal door het vorige beeld volgen
          vec3 h=lucht(R,1.2);
          {
            float t=(11.-vP.y)/R.y;
            vec4 l1,l2;
            plek(vec3(x.x+R.x*min(t,46.),9.,x.y+R.z*min(t,46.)),l1,l2);
            float bo=smoothstep(.80,.30,l2.x)*smoothstep(90.,30.,t);
            h=mix(h,vec3(.17,.20,.10),bo*.85);
            float az=atan(R.z,R.x);
            float sk=.07+.05*texture(tRuis,vec2(az*1.4,.2)).r;
            h=mix(h,vec3(.20,.22,.15),smoothstep(sk+.03,sk-.03,R.y)*.8);
            float t0=(.02-vP.y)/R.y;
            if(t0<14.){
              vec2 q=x+R.xz*t0;
              float g=floor(textureLod(tGrond,kuv(q),0.).r*255.+.5);
              if(g<8.5||g>9.5)h=vec3(.17,.17,.12);
            }
          }
          vec3 lh=lin(h);
          if(uVs.x>.5){
            float t=.25+.2*ign(gl_FragCoord.xy),vt=0.;
            vec2 u=vec2(-1.);
            bool raak=false;
            for(int i=0;i<20;i++){
              vec4 q=uVV*vec4(vP+R*t,1.);
              if(q.w<=0.)break;
              vec2 w=q.xy/q.w*.5+.5;
              if(w.x<0.||w.x>1.||w.y>1.||w.y<0.)break;
              float z=dz(textureLod(tVd,w*uVs.xy,0.).r),e=q.w-z;
              if(e>0.&&e<max(1.2,t*.45)){
                float a0=vt,b0=t;
                for(int j=0;j<4;j++){
                  float m=(a0+b0)*.5;
                  vec4 g=uVV*vec4(vP+R*m,1.);
                  vec2 y=g.xy/g.w*.5+.5;
                  if(g.w>dz(textureLod(tVd,y*uVs.xy,0.).r)){
                    b0=m;
                    w=y;
                  } else a0=m;
                }
                u=w;
                raak=true;
                break;
              }
              vt=t;
              t*=1.34;
            }
            if(raak){
              vec2 e=smoothstep(vec2(0.),vec2(.06),u)*smoothstep(vec2(0.),vec2(.06),1.-u);
              lh=mix(lh,lin(textureLod(tVk,u*uVs.xy,0.).rgb)/uBel.x,e.x*e.y);
            }
          }
          c=mix(c,lh,clamp(f*1.05,0.,1.));
          c+=vec3(1.,.72,.42)*pow(max(dot(R,uZon),0.),600.)*zl*(1.-kr)*6.;
          vec3 k=afwerking(nevel(c,vP));
          o=vec4(horizon(k,vP),1.);
        }
      `,
    U,
  );
  const w = new T.Mesh(g, m);
  w.renderOrder = 5;
  w.matrixAutoUpdate = false;
  sc.add(w);
  return w;
}
