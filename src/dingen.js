// Auto's, lantaarns, borden, banken, koeien; lucht, water en zonnegloed
import * as T from 'three';
import { lantaarn } from './zon.js';
import { KOP, LICHT, VLAKTE } from './glsl.js';
import { JAAR } from './seizoen.js';
import { autovlek } from './autovlek.js';
import { reik, vooraan } from './groen.js';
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
      if(vM>9.5&&vM<14.5){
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
  JAAR +
  `
    in vec3 vP,vN,vK;
    in vec2 vU;
    flat in float vM;
    flat in vec3 vT;
    flat in float vS;
    uniform sampler2D tBord,tNaam,tAuto;
    uniform vec2 uNaam;
    uniform float uNr,uRem;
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
      if(vM>9.5&&vM<14.5){
        vec2 q=vU;
        if(vM>10.5&&vM<11.5)q.y=400.+abs(q.y);
        vec4 t=texture(tAuto,(vec2(mod(vS,2.)+floor(vS*.25)*2.,mod(floor(vS*.5),2.))*1024.+q)/vec2(4096.,2048.),LB);
        vec3 hk=mix(vec3(1.),mix(vec3(1.,.62,.05),vec3(1.,.03,.02),smoothstep(.5,1.,t.a)),smoothstep(0.,.5,t.a));
        // naden, rubber en grille zijn donker, ook op een zwarte auto; alleen velgen en kentekens blijven licht
        float velg=step(800.,q.x)*step(600.,q.y);
        float naad=(1.-smoothstep(0.,.05,t.a))*(1.-smoothstep(.30,.60,t.g))*(1.-velg);
        // de tekening loopt een beeldpunt uit; de lak begint daarom eerder, dan blijft een naad een dunne lijn
        float lak=smoothstep(.0,.5,t.r);
        a=mix(hk*t.b*t.b*mix(1.,.12,naad),vT*vT*t.b*1.25,lak);
        float gs=smoothstep(.70,.95,t.g);
        gl=mix(t.g*t.g*.8+gs*.4,.9,lak);
        ru=mix(smoothstep(.1,.6,t.g),1.,lak);
        fg=mix(.046,.082,gs);
        klr=(.05+uRem*1.8)*smoothstep(.8,1.,t.a)*t.b*gs;
      }
      // koe: vlek (r), licht (g), roze (b), donker (u) en roodbont (v), zie bouw/koe.py; de rand van een vlek is wat harig
      if(vM>14.5){
        float h1=texture(tRuis,vP.xy*vec2(1.9,.6)+vP.zz*.7).r-.5,h2=texture(tRuis,(vP.zy+vP.xx)*4.7).r-.5;
        float w=vK.r-.5+h1*.05+h2*.02,b=max(fwidth(vK.r)*.8,.012);
        vec3 wit=vec3(.62,.58,.50)*(1.+h1*.16),kl=mix(vec3(.013,.011,.010),vec3(.115,.040,.019),vU.y)*(1.+h1*.7+h2*.6);
        a=mix(wit,kl,smoothstep(-b,b,w));
        a=mix(a,vec3(.50,.31,.25),vK.b);
        a=mix(a,vec3(.030,.025,.022),smoothstep(.35,.65,vU.x));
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
      if(vM>14.5)ao*=vK.g;
      // op wat stilstaat blijft sneeuw liggen; wat rijdt heeft een eigen nummer
      else if(uJaar.z>0.&&uNr<.5){
        float s=sneeuwdek(vP,N,.95);
        a=mix(a,SNEEUW,s);
        gl*=1.-s;
        ru*=1.-s;
      }
      vec4 l1,l2;
      plek(vP,l1,l2);
      vec3 E=EZ*max(dot(N,uZon),0.)*zl+omgevingp(N,l1,l2)*ao;
      vec3 c=a*(E+kunstlicht(vP,N))*PI1+vec3(1.,.05,.03)*klr;
      if(vM>3.5&&vM<4.5)c+=vec3(5.,3.2,1.55)*uDaglicht.z;
      if(uNr>.5&&vM>7.5&&vM<9.5)c+=(vM<8.5?vec3(3.2,2.9,2.4):vec3(1.25,.04,.01))*uDaglicht.z;
      vec3 H=normalize(V+uZon);
      c+=EZ*zl*pow(max(dot(N,H),0.),mix(18.,320.,ru))*mix(.02,.70,ru)*max(dot(N,uZon),0.);
      if(gl>0.){
        vec3 R=reflect(-V,N);
        float nv=max(dot(V,N),0.),f0=fg;
        float f=min((f0+(1.-f0)*pow(1.-nv,4.8))*gl,.94);
        // omgeving in de lak: lucht, huizen en bomen op de horizon, straat eronder
        // rondom een vloeiende rij van daken en kronen, die langzaam verandert als je verder rijdt; de ruis sluit rond, dus geen naad
        float az=atan(R.z,R.x)*.15915494,rij=dot(vP.xz,vec2(.004,.0027));
        float r1=textureLod(tRuis,vec2(az,rij),5.).r,r2=textureLod(tRuis,vec2(az*2.,rij+.5),4.).r;
        // op een vlak dak ligt die rij heel uitgerekt; dan is alleen een zachte, bijna rechte rand nog geloofwaardig
        float plat=smoothstep(.55,.95,N.y);
        float sk=.13+(.26*(r1-.5)+.07*(r2-.5))*(1.-.8*plat),zacht=.09+.10*plat+fwidth(R.y);
        vec3 h=lin(lucht(vec3(R.x,max(R.y,.03),R.z),2.5));
        h=mix(h,mix(vec3(.055,.070,.030),vec3(.15,.10,.070),smoothstep(.40,.60,r2)),smoothstep(sk+zacht,sk-zacht,R.y));
        h=mix(h,vec3(.105,.095,.085)*(.35+.65*l2.x),smoothstep(.0,-.05,R.y));
        h*=mix(.5,1.,ao)*mix(.5,1.,min(l2.x,1.));
        c=mix(c,h,f);
        c+=(EZ.x/9.3)*vec3(1.,.72,.42)*min(pow(max(dot(R,uZon),0.),1200.)*zl*ru*12.,8.);
      }
      vec3 k=afwerking(nevel(c,vP));
      o=vec4(horizon(k,vP),1.-uNr/255.);
    }
  `;
// de auto's van anderen zijn iets kleiner dan echt, dan is er ruimte om te passeren; gelijk aan AUTO_MAAT in bouw/ding.py
export const AUTO_MAAT = 0.9;
// rijdende auto's: eigen hoogte in plaats van schaal, en wielen die draaien
/** wat rijdt kan in de camera komen; uDicht = hoeveel ervan weg is, van 0 tot 1 */
const fragRij = frag
  .replace('void main(){', 'uniform float uDicht; void main(){')
  .replace('vec3 N=normalize(vN)', 'if(ign(gl_FragCoord.xy+11.)<uDicht)discard; vec3 N=normalize(vN)');
const vertRij = vert
  .replace('uniform mat4', 'uniform float uRol;uniform mat4')
  .replace('position*.001*i_a.w', `position*${(0.001 * AUTO_MAAT).toFixed(5)}`)
  .replace('i_a.x,.02,i_a.y', 'i_a.x,i_a.w,i_a.y')
  .replace('a_u*224.', '(mat2(cos(uRol),sin(uRol),-sin(uRol),cos(uRol))*(a_u-.5)+.5)*224.');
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
  // grijs, zwart, wit en blauw: zo staan ze in Nederland ook langs de stoep
  [0.86, 0.86, 0.85],
  [0.82, 0.82, 0.81],
  [0.14, 0.14, 0.15],
  [0.16, 0.16, 0.17],
  [0.4, 0.41, 0.43],
  [0.6, 0.61, 0.63],
  [0.3, 0.31, 0.33],
  [0.12, 0.16, 0.28],
  [0.17, 0.24, 0.36],
  [0.4, 0.08, 0.08],
  [0.24, 0.27, 0.26],
  [0.5, 0.5, 0.49],
];
// hier is het vierde getal het nummer van een tekst, niet een uitvoering
const TEKST = /^(naambord|kombord|arm\d)$/;
const VER = {
  auto: [24, 70, 150, 700],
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
  kombord: [160, 160],
  wijzer: [170, 170],
  arm0: [170, 170],
  arm1: [170, 170],
  arm2: [170, 170],
  arm3: [170, 170],
};
// Lak spiegelt, dus elke oneffenheid in de richting van het oppervlak zie je als een zaagtand in de weerkaatsing. Hier krijgt
// elk punt het gemiddelde van de punten eromheen die bijna dezelfde kant op wijzen; naden en randen blijven scherp.
const STRAAL = 200, // millimeter
  BIJNA = 0.94; // cosinus van twintig graden
export function strak(g) {
  const p = g.attributes.position,
    q = g.attributes.a_n,
    deel = g.attributes.a_k,
    // de carrosserie (code 10 tot 13), van voor naar achter gesorteerd: dan hoeft elk punt alleen langs zijn buren
    rij = Array.from({ length: p.count }, (_, i) => i)
      .filter((i) => Math.round(deel.getW(i) * 255) < 14)
      .sort((a, b) => p.getX(a) - p.getX(b)),
    n = rij.length,
    P = new Float32Array(n * 3),
    uit = new Int16Array(p.count * 4),
    d2 = STRAAL * STRAAL;
  for (let i = 0; i < p.count; i++)
    uit.set(
      [q.getX(i), q.getY(i), q.getZ(i), 0].map((w) => Math.round(w * 32767)),
      i * 4,
    );
  let N = new Float32Array(n * 3);
  rij.forEach((k, i) => {
    P.set([p.getX(k), p.getY(k), p.getZ(k)], i * 3);
    const l = Math.hypot(q.getX(k), q.getY(k), q.getZ(k)) || 1;
    N.set([q.getX(k) / l, q.getY(k) / l, q.getZ(k) / l], i * 3);
  });
  for (let keer = 0; keer < 2; keer++) {
    const M = new Float32Array(n * 3);
    let eerste = 0;
    for (let i = 0; i < n * 3; i += 3) {
      const x = P[i],
        y = P[i + 1],
        z = P[i + 2];
      let a = 0,
        b = 0,
        c = 0;
      while (P[eerste] < x - STRAAL) eerste += 3;
      for (let j = eerste; j < n * 3 && P[j] <= x + STRAAL; j += 3) {
        const d = (x - P[j]) ** 2 + (y - P[j + 1]) ** 2 + (z - P[j + 2]) ** 2;
        if (d > d2) continue;
        const h = N[i] * N[j] + N[i + 1] * N[j + 1] + N[i + 2] * N[j + 2] - BIJNA;
        if (h <= 0) continue;
        const w = h * (1 - d / d2) ** 2;
        a += N[j] * w;
        b += N[j + 1] * w;
        c += N[j + 2] * w;
      }
      const l = Math.hypot(a, b, c);
      if (l) M.set([a / l, b / l, c / l], i);
    }
    N = M;
  }
  rij.forEach((k, i) => {
    for (let d = 0; d < 3; d++) uit[k * 4 + d] = Math.round(N[i * 3 + d] * 32767);
  });
  g.setAttribute('a_n', new T.BufferAttribute(uit, 4, true));
}
// Een auto van ver: de omtrek in zes doorsneden, met dezelfde tekening erop. Ruim vijftig driehoeken in plaats van 460.
function klein(g) {
  const p = g.attributes.position,
    N = 6,
    P = [],
    C = [],
    I = [];
  let a = 1e9,
    b = -1e9;
  for (let i = 0; i < p.count; i++) {
    a = Math.min(a, p.getX(i));
    b = Math.max(b, p.getX(i));
  }
  const D = Array.from({ length: N }, () => ({ top: 0, w: 0, wt: 0 })),
    vak = (x) => Math.max(0, Math.min(N - 1, Math.round(((x - a) / (b - a)) * (N - 1))));
  for (let i = 0; i < p.count; i++) D[vak(p.getX(i))].top = Math.max(D[vak(p.getX(i))].top, p.getY(i));
  for (let i = 0; i < p.count; i++) {
    const d = D[vak(p.getX(i))],
      z = Math.abs(p.getZ(i));
    d.w = Math.max(d.w, z);
    if (p.getY(i) > d.top - 130) d.wt = Math.max(d.wt, z);
  }
  // elk vlak eigen hoekpunten: de code in alfa bepaalt vanaf welke kant de tekening erop ligt
  const vlak = (code, n, ...h) => {
    const o = P.length / 3;
    for (const q of h) {
      P.push(...q);
      C.push([...n, code]);
    }
    I.push(o, o + 1, o + 2, o, o + 2, o + 3);
  };
  const X = (i) => a + ((b - a) * i) / (N - 1);
  for (let i = 0; i < N - 1; i++) {
    const d = D[i],
      e = D[i + 1],
      x = X(i),
      y = X(i + 1);
    for (const s of [1, -1]) {
      const m = Math.min(d.top, 820),
        k = Math.min(e.top, 820);
      vlak(10, [0, 20, 120 * s], [x, 200, d.w * s], [y, 200, e.w * s], [y, k, e.w * s], [x, m, d.w * s]);
      vlak(10, [0, 50, 110 * s], [x, m, d.w * s], [y, k, e.w * s], [y, e.top, e.wt * s], [x, d.top, d.wt * s]);
    }
    vlak(11, [0, 127, 0], [x, d.top, -d.wt], [y, e.top, -e.wt], [y, e.top, e.wt], [x, d.top, d.wt]);
  }
  for (const [i, code, n] of [
    [N - 1, 12, 127],
    [0, 13, -127],
  ]) {
    const d = D[i],
      x = X(i);
    vlak(code, [n, 0, 0], [x, 200, -d.w], [x, 200, d.w], [x, d.top, d.wt], [x, d.top, -d.wt]);
  }
  const o = new T.BufferGeometry(),
    n = C.length;
  o.setAttribute('position', new T.BufferAttribute(new Int16Array(P), 3));
  o.setAttribute('a_u', new T.BufferAttribute(new Uint8Array(n * 2), 2, true));
  o.setAttribute('a_n', new T.BufferAttribute(new Int8Array(C.flatMap((c) => [c[0], c[1], c[2], 0])), 4, true));
  o.setAttribute('a_k', new T.BufferAttribute(new Uint8Array(C.flatMap((c) => [200, 200, 200, c[3]])), 4, true));
  o.setIndex(I);
  return o;
}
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
    const T0 = performance.now();
    for (const n in geo) if (n.startsWith('auto')) strak(geo[n]);
    for (let k = 0; geo[`auto${k}_2`]; k++) geo[`auto${k}_3`] = klein(geo[`auto${k}_2`]);
    this.geo = geo;
    const nul = () => ({ value: 0 });
    this.mat = RUW(
      vert,
      frag,
      { ...U, uNaam: { value: new T.Vector2(...meta.namen) }, uNr: nul(), uRem: nul() },
      { side: T.DoubleSide },
    );
    this.diep = RUW(diepV, diepF, {}, { side: T.DoubleSide });
    const eerst = sc.onBeforeRender;
    sc.onBeforeRender = (R, s, cam) => {
      eerst(R, s, cam);
      this.snij(cam);
    };
    this.lampen = [];
    this.L = [];
    for (const n in VER)
      if (dmeta[n])
        this.erbij(
          n,
          lees(n, (x, z, r, s, k, t) => [x, z, r, s, k, t]),
        );
  }
  /** alles van een soort dat er staat, elk een keer */
  alle(naam) {
    return [...new Set(this.L.filter((q) => q.naam === naam).flatMap((q) => q.l))];
  }
  /** een lijst dingen van een soort neerzetten: [x, z, draaiing, schaal, uitvoering, kleur] */
  erbij(n, it) {
    if (n === 'lamp') for (const i of it) this.lampen.push(lantaarn(i));
    const { geo } = this;
    const soort = new Map();
    for (const i of it) {
      const k = TEKST.test(n) ? 0 : i[4];
      if (!soort.has(k)) soort.set(k, []);
      soort.get(k).push(i);
    }
    for (const [k, l] of soort)
      for (const lod of [0, 1, 2, 3]) {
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
        if (n === 'auto' && lod < 3) autovlek(o, geo[gn], IA);
        const V = VER[n],
          meer = !!geo[`${n}${k}_${lod + 1}`];
        this.L.push({
          naam: n,
          l,
          o,
          g,
          A,
          B,
          IA,
          IB,
          straal: reik(g),
          d0: lod ? V[lod - 1] : 0,
          d1: meer ? V[lod] : V[V.length - 1],
        });
      }
  }
  /** instanties van een auto op een bepaald detail, met plaats voor n stuks: i_a = x, z, draaiing, hoogte */
  stel(naam, n, mat, IA, IB) {
    const g = new T.InstancedBufferGeometry(),
      m = this.geo[naam];
    if (!m) return null;
    for (const a in m.attributes) g.setAttribute(a, m.attributes[a]);
    g.setIndex(m.index);
    IA ||= new T.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(T.DynamicDrawUsage);
    IB ||= new T.InstancedBufferAttribute(new Uint8Array(n * 4), 4, true).setUsage(T.DynamicDrawUsage);
    g.setAttribute('i_a', IA);
    g.setAttribute('i_b', IB);
    g.instanceCount = 0;
    const o = new T.Mesh(g, mat);
    o.frustumCulled = false;
    o.matrixAutoUpdate = false;
    if (/^auto\d_[0-2]$/.test(naam)) autovlek(o, m, IA, AUTO_MAAT);
    return { o, g, IA, IB, n: 0 };
  }
  rijMat(nr) {
    return RUW(
      vertRij,
      fragRij,
      { ...this.mat.uniforms, uNr: { value: nr }, uRol: { value: 0 }, uRem: { value: 0 }, uDicht: { value: 0 } },
      { side: T.DoubleSide },
    );
  }
  /** een losse auto die zelf rijdt: soort 0 tot 7, kleur uit LAK, nummer voor de bewegingsvector */
  los(soort, lak, nr) {
    const mat = this.rijMat(nr),
      g = new T.Group(),
      L = [];
    for (const lod of [0, 1, 2, 3]) {
      const q = this.stel(`auto${soort}_${lod}`, 1, mat, L[0]?.IA, L[0]?.IB);
      if (!q) continue;
      q.g.instanceCount = 1;
      q.tot = VER.auto[lod];
      g.add(q.o);
      L.push(q);
    }
    L[0].IB.array.set([...LAK[lak].map((v) => v * 255), soort]);
    L[0].IB.needsUpdate = true;
    return {
      g,
      zet(x, y, z, kijk, rol, rem) {
        // het model kijkt naar +x, de rest van de wereld naar -z
        L[0].IA.array.set([x, z, kijk + Math.PI / 2, y]);
        L[0].IA.needsUpdate = true;
        mat.uniforms.uRol.value = rol % (2 * Math.PI);
        mat.uniforms.uRem.value = rem;
      },
      /** hoeveel ervan vervaagd is, van 0 tot 1 */
      dicht(k) {
        mat.uniforms.uDicht.value = k;
        if (k >= 1) for (const q of L) q.o.visible = false;
      },
      /** ander nummer voor de bewegingsvector */
      nummer(n) {
        mat.uniforms.uNr.value = n;
      },
      bij(d, f) {
        let gezien = false;
        for (const q of L) {
          q.o.visible = !gezien && d < q.tot * f;
          gezien ||= q.o.visible;
        }
      },
    };
  }
  /** Alleen tekenen wat echt in beeld valt; de lijst van bij() is ruimer, want die blijft een paar stappen staan. */
  snij(cam) {
    if (cam.parent) {
      // de spiegeling op een auto kijkt alle kanten op
      for (const q of this.L) q.g.instanceCount = q.n || 0;
      return;
    }
    const F = (this.F ||= new T.Frustum()).setFromProjectionMatrix(
        (this.FM ||= new T.Matrix4()).multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse),
      ),
      bol = (this.Fb ||= new T.Sphere());
    for (const q of this.L) {
      if (!q.n) continue;
      const [v, anders] = vooraan(q.A, q.B, q.n, (x, z, s) => {
        bol.center.set(x, 0.02, z);
        bol.radius = q.straal * s + 0.1;
        return F.intersectsSphere(bol);
      });
      q.g.instanceCount = v;
      if (anders) this.stuur(q);
    }
  }
  /** een ding uit de lijst staat een andere kant op: meteen bijwerken, zonder de hele lijst opnieuw te kiezen */
  draai(i) {
    for (const q of this.L)
      if (q.n && q.l.includes(i))
        for (let j = 0; j < q.n * 4; j += 4)
          if (q.A[j] === Math.fround(i[0]) && q.A[j + 1] === Math.fround(i[1])) {
            q.A[j + 2] = i[2];
            this.stuur(q);
          }
  }
  stuur(q) {
    for (const a of [q.IA, q.IB]) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, q.n * 4);
      a.needsUpdate = true;
    }
  }
  bij(cx, cz, kx, kz, hoek, f, alles, hh = 0) {
    for (const q of this.L) {
      let n = 0;
      const d0 = q.d0 * f,
        d1 = q.d1 * f;
      for (const i of q.l) {
        const dx = i[0] - cx,
          dz = i[1] - cz,
          dh = Math.sqrt(dx * dx + dz * dz),
          d = hh ? Math.sqrt(dh * dh + hh * hh) : dh;
        if (d < d0 || d >= d1) continue;
        if (!alles && dh > 9 && dx * kx + dz * kz < dh * hoek - 6) continue;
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
      if (n) this.stuur(q);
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
          // vlak boven de horizon over in de kleur waar de verste grond in oplost: geen streep vanuit de lucht
          vec3 c=hem(mix(lucht(normalize(vec3(d.x,max(d.y,0.)+.03,d.z)),4.),lucht(d,0.),smoothstep(.018,.075,d.y)));
          float s=max(dot(d,uSchijf.xyz),0.);
          float vrij=smoothstep(-.07,.012,uSchijf.y)*(1.-uRegen);
          c+=mix(vec3(1.,.90,.70),vec3(1.,.48,.13),uDaglicht.y)*(pow(s,1400.)*2.+pow(s,90.)*.22)*vrij;
          if(uDaglicht.z>0.&&d.y>0.){
            float maan=max(dot(d,-uSchijf.xyz),0.);
            vec2 veld=d.xz/(1.+d.y)*270.;
            float ster=step(.994,rand(floor(veld)))*(1.-smoothstep(.0,.24,length(fract(veld)-.5)));
            c+=vec3(.76,.84,1.)*(smoothstep(.99972,.99985,maan)+pow(maan,230.)*.17+.56*ster)*uDaglicht.z*smoothstep(0.,.14,d.y)*(1.-uRegen);
          }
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
      // alfa bevat het nummer van bewegende dingen, zie beeld.js
      blendSrcAlpha: T.ZeroFactor,
      blendDstAlpha: T.OneFactor,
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
          c+=(EZ.x/9.3)*vec3(1.,.72,.42)*pow(max(dot(R,uZon),0.),600.)*zl*(1.-kr)*6.;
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
