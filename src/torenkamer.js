// De toren van de Dorpskerk van binnen in beeld: metselwerk, de houten trap, het uurwerk en de klok. Alles is verzonnen, op de
// maat van de toren en de plek van de galmgaten na. Tekenen gaat via Motor.zaal.
// Maten: x = oost langs de kerk, y = omhoog, z = zuid, vanaf het midden van de toren.
import * as T from 'three';
import { KOP, LICHT } from './glsl.js';
import { Vorm } from './vorm.js';
import { draai } from './koffiekamer.js';
import { staaf } from './schuurvorm.js';
import { BREED, DEUR, GAT, HALF, kant, KANTEN, KLOK, PLEK, RIJS, TOP, TREDEN, UURWERK, VLOER } from './torenklim.js';

const f = (q) => (q < 0 ? `(${q.toFixed(3)})` : q.toFixed(3)),
  STEEN = 0,
  HOUT = 1,
  PLANK = 2,
  LAMP = 3,
  KIER = 4,
  KLEUR = {
    ijzer: [[0.045, 0.047, 0.05], 0.25, 40],
    messing: [[0.56, 0.36, 0.1], 0.6, 50],
    brons: [[0.2, 0.17, 0.085], 0.45, 26],
    touw: [[0.42, 0.32, 0.19], 0.02, 10],
    groen: [[0.035, 0.12, 0.06], 0.1, 24],
  },
  KL = Object.values(KLEUR),
  K = Object.fromEntries(Object.keys(KLEUR).map((k, i) => [k, 20 + i])),
  DAK = 20.7,
  // galmgaten, uit bouw/kerk.py: dorpel, halve breedte, hoogte
  GALM = [15.17, 0.54, 2.26],
  LAMPEN = [
    [1.8, VLOER + 2.3, -0.2],
    [-0.2, 10.6, -1.8],
    [0.2, 17.1, 1.8],
  ];

function romp(v) {
  const H = HALF;
  for (const [a, b, n] of [
    [
      [-H, -H],
      [H, -H],
      [0, 0, 1],
    ],
    [
      [H, H],
      [-H, H],
      [0, 0, -1],
    ],
    [
      [-H, H],
      [-H, -H],
      [1, 0, 0],
    ],
    [
      [H, -H],
      [H, H],
      [-1, 0, 0],
    ],
  ])
    v.vlak(
      [
        [a[0], VLOER, a[1]],
        [b[0], VLOER, b[1]],
        [b[0], DAK, b[1]],
        [a[0], DAK, a[1]],
      ],
      n,
      STEEN,
    );
  for (const [y, n] of [
    [VLOER, 1],
    [DAK, -1],
  ])
    v.vlak(
      [
        [-H, y, -H],
        [H, y, -H],
        [H, y, H],
        [-H, y, H],
      ],
      [0, n, 0],
      PLANK,
    );
  for (const x of [-1.2, 0, 1.2]) v.doos(x - 0.09, x + 0.09, DAK - 0.2, DAK, -H, H, HOUT);
  // deur naar de kerk
  const D = DEUR,
    z = H;
  v.doos(-D, D, VLOER, VLOER + 1.9, z - 0.06, z, K.groen);
  for (const s of [-1, 1]) v.doos(s * D - 0.06, s * D + 0.06, VLOER, VLOER + 1.96, z - 0.1, z, HOUT);
  v.doos(-D - 0.06, D + 0.06, VLOER + 1.9, VLOER + 2.02, z - 0.1, z, HOUT);
  v.rol([0.3, VLOER + 1, z - 0.09], 2, 0.035, 0.03, K.messing, 10);
  // en het luik naar de omloop, met daglicht langs de randen
  v.doos(-H, -H + 0.02, TOP, TOP + 1.86, -1.92, -1.18, KIER);
  v.doos(-H + 0.02, -H + 0.07, TOP + 0.03, TOP + 1.82, -1.88, -1.22, HOUT);
  for (const y of [0.35, 1.45]) v.doos(-H + 0.07, -H + 0.09, TOP + y, TOP + y + 0.07, -1.85, -1.3, K.ijzer);
  v.rol([-H + 0.1, TOP + 0.95, -1.3], 0, 0.035, 0.03, K.ijzer, 10);
}
function trap(v) {
  const m = BREED / 2,
    l = 2 * GAT,
    P = (q, s, w) => [q.a + q.u[0] * s - q.u[1] * w, q.b + q.u[1] * s + q.u[0] * w]; // w naar het midden van de toren
  for (let k = 0; k <= KANTEN; k++) {
    const q = kant(k),
      y = VLOER + RIJS * k,
      doos = (s0, s1, w0, w1, y0, y1, soort) => {
        const [a, b] = P(q, s0, w0),
          [c, d] = P(q, s1, w1);
        v.doos(Math.min(a, c), Math.max(a, c), y0, y1, Math.min(b, d), Math.max(b, d), soort);
      },
      punt = (s, w, h) => {
        const [a, b] = P(q, s, w);
        return [a, h, b];
      };
    if (k) {
      doos(-m, m, -m, m, y - 0.06, y, HOUT); // bordes
      doos(-m, m, m - 0.08, m, y - 0.2, y - 0.06, HOUT);
      doos(m - 0.08, m, -m, m - 0.08, y - 0.2, y - 0.06, HOUT);
    }
    if (k === KANTEN) {
      // bovenaan houdt de trap op: een hek dwars
      for (const h of [0.5, 0.95]) staaf(v, punt(m, -m, y + h), punt(m, m, y + h), 0.03, HOUT);
      break;
    }
    for (let i = 1; i <= TREDEN; i++) {
      const h = y + (RIJS * i) / TREDEN,
        s = m + (l * (i - 1)) / TREDEN;
      doos(s - 0.03, s + l / TREDEN, -m + 0.03, m - 0.05, h - 0.045, h, HOUT);
      if (i % 2) staaf(v, punt(s + 0.12, m, h - 0.1), punt(s + 0.12, m, h + 0.9), 0.02, HOUT);
    }
    const lijn = (w, h, d) => staaf(v, punt(m, w, y + h), punt(m + l, w, y + RIJS + h), d, HOUT);
    lijn(-m + 0.03, 0, 0.05);
    lijn(m, -0.02, 0.06);
    lijn(m, 0.55, 0.022);
    lijn(m, 1.0, 0.038);
  }
  for (const a of [-1, 1])
    for (const b of [-1, 1])
      v.doos(a * GAT - 0.07, a * GAT + 0.07, VLOER, TOP + 1.1, b * GAT - 0.07, b * GAT + 0.07, HOUT);
}
function vast(v) {
  const [a0, a1, b0, b1] = UURWERK,
    y = VLOER;
  // het uurwerk: een ijzeren raam met een tafel, trommels en een lange as naar de wijzers
  v.doos(a0, a1, y + 0.5, y + 0.56, b0, b1, HOUT);
  for (const a of [a0 + 0.05, a1 - 0.05])
    for (const b of [b0 + 0.05, b1 - 0.05]) {
      v.doos(a - 0.04, a + 0.04, y, y + 0.5, b - 0.04, b + 0.04, HOUT);
      v.doos(a - 0.018, a + 0.018, y + 0.56, y + 1.3, b - 0.018, b + 0.018, K.groen);
    }
  for (const b of [b0 + 0.05, b1 - 0.05])
    for (const h of [0.62, 1.3]) v.doos(a0, a1, y + h - 0.02, y + h + 0.02, b - 0.02, b + 0.02, K.groen);
  for (const a of [a0 + 0.05, a1 - 0.05]) v.doos(a - 0.02, a + 0.02, y + 1.28, y + 1.32, b0, b1, K.groen);
  for (const [a, h] of [
    [-0.18, 0.86],
    [0.2, 0.98],
  ]) {
    v.rol([a, y + h, 0], 2, 0.018, 0.33, K.ijzer, 10);
    v.rol([a, y + h, 0.02], 2, 0.085, 0.13, K.touw, 16);
  }
  v.rol([0, (y + 1.3 + KLOK.y + 1.6) / 2, -0.62], 1, 0.013, (KLOK.y + 1.6 - y - 1.3) / 2, K.ijzer, 8);
  v.rol([0, y + 1.3, -0.45], 2, 0.013, 0.18, K.ijzer, 8);
  // de klokkenstoel tussen de vier stijlen
  const t = KLOK.y + 1.28;
  for (const b of [-GAT, GAT]) v.doos(-GAT, GAT, t - 0.1, t + 0.1, b - 0.08, b + 0.08, HOUT);
  for (const a of [-0.62, 0.62]) v.doos(a - 0.07, a + 0.07, t + 0.1, t + 0.24, -GAT, GAT, HOUT);
  // katrol en touw van het gewicht
  v.rol([0.72, t - 0.3, 0.72], 0, 0.1, 0.02, K.ijzer, 16);
  staaf(v, [0.72, t - 0.2, 0.82], [0.2, y + 1.05, 0.15], 0.008, K.touw);
  for (const [a, h, b] of LAMPEN) {
    v.rol([a, h, b], 1, 0.045, 0.06, LAMP, 12);
    v.rol([a, h + 0.09, b], 1, 0.055, 0.04, K.ijzer, 12);
  }
}
/** tandrad rond de z-as */
function rad(v, r, n) {
  v.rol([0, 0, 0], 2, r * 0.2, 0.02, K.messing, 16);
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * 2 * Math.PI,
      b = ((i + 1) / 28) * 2 * Math.PI;
    staaf(
      v,
      [Math.cos(a) * r * 0.9, Math.sin(a) * r * 0.9, 0],
      [Math.cos(b) * r * 0.9, Math.sin(b) * r * 0.9, 0],
      0.014,
      K.messing,
    );
  }
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 2 * Math.PI,
      [c, s] = [Math.cos(a), Math.sin(a)];
    staaf(v, [c * r * 0.93, s * r * 0.93, 0], [c * r, s * r, 0], 0.01, K.messing);
    if (i % (n / 6) === 0) staaf(v, [0, 0, 0], [c * r * 0.9, s * r * 0.9, 0], 0.01, K.messing);
  }
}
const VORMEN = {
  rad1: (v) => rad(v, 0.24, 36),
  rad2: (v) => rad(v, 0.17, 24),
  slinger(v) {
    v.doos(-0.012, 0.012, -0.95, 0, -0.006, 0.006, HOUT);
    v.rol([0, -0.95, 0], 2, 0.1, 0.018, K.messing, 24);
  },
  gewicht(v) {
    v.rol([0, -0.28, 0], 1, 0.1, 0.24, K.ijzer, 18);
    v.rol([0, 0, 0], 1, 0.02, 0.05, K.ijzer, 8);
  },
  touw: (v) => v.rol([0, 0.5, 0], 1, 0.008, 0.5, K.touw, 6),
  klok(v) {
    const r = KLOK.r;
    draai(
      v,
      [0, -1.28, 0],
      [
        [r * 0.86, 0.03],
        [r, 0],
        [r * 0.98, 0.07],
        [r * 0.82, 0.2],
        [r * 0.68, 0.42],
        [r * 0.6, 0.68],
        [r * 0.54, 0.8],
        [r * 0.36, 0.88],
        [0, 0.9],
      ],
      K.brons,
      36,
    );
    for (const h of [0.24, 0.72, 0.76])
      draai(
        v,
        [0, -1.28, 0],
        [
          [r * (h < 0.5 ? 0.8 : 0.575), h],
          [r * (h < 0.5 ? 0.815 : 0.6), h + 0.012],
          [r * (h < 0.5 ? 0.78 : 0.56), h + 0.024],
        ],
        K.brons,
        36,
      );
    v.doos(-0.62, 0.62, -0.12, 0.1, -0.1, 0.1, HOUT); // luias
    for (const a of [-0.13, 0.13]) v.doos(a - 0.025, a + 0.025, -0.42, 0.12, -0.12, 0.12, K.ijzer);
    for (const s of [-1, 1]) v.rol([s * 0.66, 0, 0], 0, 0.035, 0.08, K.ijzer, 12);
  },
  klepel(v) {
    v.rol([0, -0.4, 0], 1, 0.016, 0.4, K.ijzer, 8);
    v.rol([0, -0.83, 0], 1, 0.06, 0.06, K.ijzer, 14);
  },
};

const vert =
    KOP +
    `
    in vec3 position,a_n;
    in float a_k;
    uniform mat4 modelMatrix,viewMatrix,projectionMatrix,uHuis;
    out vec3 vL,vN,vE;
    flat out int vK;
    void main(){
      vec4 w=modelMatrix*vec4(position,1.);
      vL=(uHuis*w).xyz;
      vN=mat3(uHuis)*(mat3(modelMatrix)*a_n);
      vE=position;
      vK=int(a_k+.5);
      gl_Position=projectionMatrix*(viewMatrix*w);
    }
  `,
  frag =
    KOP +
    LICHT +
    `
    in vec3 vL,vN,vE;
    flat in int vK;
    uniform vec3 uOogK;
    uniform float uDag;
    out vec4 o;
    const vec3 KL[${KL.length}]=vec3[${KL.length}](${KL.map(([c]) => `vec3(${c.map(f)})`)});
    const vec2 KG[${KL.length}]=vec2[${KL.length}](${KL.map(([, g, r]) => `vec2(${f(g)},${f(r)})`)});
    const vec3 LP[${LAMPEN.length}]=vec3[${LAMPEN.length}](${LAMPEN.map((p) => `vec3(${p.map(f)})`)});
    float naad(float a,float w){
      float f=fwidth(a),d=abs(fract(a)-.5)-.5+w;
      return smoothstep(-f,f,d)*clamp(1.6-f*3.,0.,1.);
    }
    vec3 licht(vec3 p,vec3 n,vec3 V,vec3 k,float glans,float ruw){
      vec3 R=reflect(-V,n),L=mix(vec3(.10,.085,.07),vec3(.15,.145,.14),n.y*.5+.5),W=vec3(0.);
      for(int i=0;i<${LAMPEN.length};i++){
        vec3 d=LP[i]-p;
        float q=dot(d,d)+.10;d/=sqrt(q);
        vec3 c=vec3(3.3,2.6,1.75)/q;
        L+=c*max(dot(n,d)*.8+.2,0.);W+=c*pow(max(dot(R,d),0.),ruw)*2.;
      }
      // daglicht door de galmborden, aan vier kanten
      for(int i=0;i<4;i++){
        vec2 s=i==0?vec2(1.,0.):i==1?vec2(-1.,0.):i==2?vec2(0.,1.):vec2(0.,-1.);
        vec3 c=vec3(s.x*${f(HALF)},clamp(p.y,${f(GALM[0])},${f(GALM[0] + GALM[2])}),s.y*${f(HALF)}),d=c-p;
        float q=dot(d,d)+.35;d/=sqrt(q);
        vec3 l=vec3(2.6,2.8,3.0)*uDag/q*max(dot(d.xz,s)*.8+.2,0.);
        L+=l*max(dot(n,d)*.7+.3,0.);W+=l*pow(max(dot(R,d),0.),ruw*.4);
      }
      // hoeken en onder de trap is het donkerder
      vec2 e=${f(HALF)}-abs(p.xz);
      float ao=mix(.6,1.,smoothstep(0.,.5,max(e.x,e.y)))*mix(.6,1.,smoothstep(0.,.35,p.y-${f(VLOER)}+step(.5,n.y)));
      if(n.y<-.5)ao*=.55;
      return (k*L+W*glans)*ao;
    }
    vec4 uit(vec3 c){return vec4(afwerking(c*.42),236./255.);}
    /** opening van een galmgat: 1 erin; q = plek in de muur */
    float galm(vec2 q){
      float h=q.y-${f(GALM[0])},x=abs(q.x),b=${f(GALM[1])},t=${f(GALM[2])}-.62;
      float d=h<t?x-b:length(vec2(x/b,(h-t)/.62))*b-b;
      return smoothstep(.012,-.012,max(d,-h));
    }
    void main(){
      vec3 n=normalize(vN),V=normalize(uOogK-vL);
      if(dot(n,V)<0.)n=-n;
      vec3 p=vL,k=vec3(.6),an=abs(n);
      float glans=0.,ruw=30.;
      vec2 m=an.x>.6?p.zy:an.z>.6?p.xy:p.xz;
      float fijn=texture(tRuis,m*2.3).r,grof=texture(tRuis,m*.21).r;
      if(vK==${LAMP}){o=uit(vec3(9.,6.6,3.6));return;}
      if(vK==${KIER}){o=uit(vec3(5.,5.6,6.4)*(.15+uDag));return;}
      if(vK==${STEEN}){
        // geelbruine kloostermoppen in kalk, met een zweem witkalk
        vec2 q=vec2(m.x/.27,m.y/.078);
        float r=floor(q.y);
        q.x+=.5*mod(r,2.);
        float a=texture(tRuis,vec2(floor(q.x)*.137+r*.071,r*.113)).r;
        k=mix(vec3(.30,.19,.105),vec3(.44,.32,.19),a)*(.72+.3*grof+.2*fijn);
        k=mix(k,vec3(.47,.44,.38)*(.85+.2*fijn),max(naad(q.x,.022),naad(q.y,.075))*.8);
        k=mix(k,vec3(.55,.53,.48),.35*smoothstep(.45,.75,grof));
        float g=galm(m);
        if(g>.01){
          float h=(p.y-${f(GALM[0])})/.56,s=fract(h);
          vec3 d=uit(vec3(.045,.035,.025)).rgb,l=uit(mix(vec3(2.3,2.8,3.5),vec3(1.1,1.2,.8),smoothstep(.5,0.,s))*(.08+uDag)).rgb;
          vec3 c=mix(d,l,smoothstep(.55,.60,s)*smoothstep(1.,.96,s));
          o=vec4(mix(uit(licht(p,n,V,k,0.,30.)).rgb,c,g),236./255.);
          return;
        }
      } else if(vK==${HOUT}||vK==${PLANK}){
        vec3 q=vE;
        vec2 u=an.y>.6?q.zx:an.x>.6?vec2(q.z,q.y):vec2(q.x,q.y);
        if(vK==${PLANK})u=q.xz;
        float a=texture(tRuis,vec2(u.x*.55,u.y*4.)+q.y*.13).r,b=texture(tRuis,vec2(u.x*2.,u.y*17.)).r;
        k=vec3(.30,.19,.10)*(.6+.5*a+.25*b);
        if(vK==${PLANK})k*=(1.-.6*naad(q.z/.21,.02))*(.85+.3*fract(floor(q.z/.21)*.618));
        glans=.03;ruw=20.;
      } else{
        int i=vK-20;
        k=KL[i]*(.85+.25*fijn);glans=KG[i].x;ruw=KG[i].y;
        if(vK==${K.brons})k=mix(k,vec3(.10,.20,.14),.35*smoothstep(.5,.8,grof));
        if(vK==${K.touw})k*=.75+.35*step(.5,fract(p.y*22.+p.x*9.));
      }
      o=uit(licht(p,n,V,k,glans,ruw));
    }
  `;

export class Torenkamer {
  constructor(M, W) {
    Object.assign(this, { M, W, oog: new T.Vector3(), tijd: 0 });
    const [a, b] = PLEK.u,
      g = (this.g = new T.Group()),
      sc = (this.sc = new T.Scene());
    g.matrixAutoUpdate = false;
    g.matrix.set(a, 0, -b, PLEK.x, 0, 1, 0, 0, b, 0, a, PLEK.z, 0, 0, 0, 1);
    sc.matrixWorldAutoUpdate = false;
    sc.add(g);
    this.terug = g.matrix.clone().invert();
    this.U = { ...M.U, uHuis: { value: this.terug }, uOogK: { value: this.oog }, uDag: { value: 1 } };
    const mat = new T.RawShaderMaterial({
      glslVersion: T.GLSL3,
      side: T.DoubleSide,
      vertexShader: vert,
      fragmentShader: frag,
      uniforms: this.U,
    });
    this.driehoeken = 0;
    const erbij = (maak) => {
      const v = new Vorm();
      maak(v);
      const w = v.klaar(),
        q = new T.Mesh(w, mat);
      q.frustumCulled = false;
      g.add(q);
      this.driehoeken += w.index.count / 3;
      return q;
    };
    erbij((v) => (romp(v), trap(v), vast(v)));
    for (const [n, maak] of Object.entries(VORMEN)) this[n] = erbij(maak);
    this.rad1.position.set(-0.18, VLOER + 0.86, 0.22);
    this.rad2.position.set(0.2, VLOER + 0.98, 0.22);
    this.slinger.position.set(0, VLOER + 1.62, UURWERK[3] + 0.06);
    this.klok.position.set(0, KLOK.y + 1.28, 0);
    this.klepel.position.set(0, KLOK.y + 0.86, 0);
    this.tik(0);
  }
  tik(dt) {
    const { W } = this,
      top = KLOK.y + 0.98,
      y = VLOER + 1 + W.gewicht * (top - VLOER - 1.6);
    this.tijd += dt;
    this.slinger.rotation.z = Math.sin(this.tijd * Math.PI) * 0.11;
    // de raderen gaan met een tikje per seconde vooruit
    const s = Math.floor(this.tijd) + Math.min(1, (this.tijd % 1) * 9);
    this.rad1.rotation.z = -s * 0.03;
    this.rad2.rotation.z = s * 0.045;
    this.klok.rotation.x = W.slag.hoek;
    this.klepel.rotation.x = -W.slag.hoek * 0.5;
    this.gewicht.position.set(0.72, y, 0.72);
    this.touw.position.set(0.72, y, 0.72);
    this.touw.scale.y = top - y;
  }
  bij(p) {
    this.oog.copy(p).applyMatrix4(this.terug);
    this.U.uDag.value = Math.max(0.03, Math.min(1, this.M.U.uZon.value.y * 3));
    this.g.updateMatrixWorld(true);
  }
}
