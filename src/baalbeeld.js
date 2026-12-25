// Hooi- en strobalen in beeld: vorm, sprieten, licht en de schaduw op de grond. Waar ze liggen weet balen.js.
// De sprieten staan op een plaatje dat hier bij het laden wordt getekend, dus er hoeft niets voor opgehaald te worden.
import * as T from 'three';
import { KOP, LICHT, VLAKTE } from './glsl.js';
import { HALF, STRAAL } from './balen.js';

export const PAK = [0.6, 0.45, 1.15]; // halve breedte, hoogte en lengte van een groot pak stro
const TWEEPI = 2 * Math.PI,
  TEGEL = (TWEEPI * STRAAL) / 4; // vier plaatjes rond een baal
/** steeds dezelfde reeks toevalsgetallen */
const toeval = (n) => () => {
  n = (n + 0x6d2b79f5) | 0;
  let t = Math.imul(n ^ (n >>> 15), 1 | n);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

/**
 * Twee plaatjes die naadloos doorlopen: 0 = sprieten die bijna dezelfde kant op liggen, 1 = kriskras.
 * rood en groen: helling, blauw: tint, alfa: hoe diep het tussen de andere sprieten ligt.
 */
function sprieten(N) {
  const A = new Uint8Array(N * N * 8),
    r = toeval(7),
    doek = () => {
      const c = new OffscreenCanvas(N, N),
        x = c.getContext('2d', { willReadFrequently: true });
      x.fillStyle = '#000';
      x.fillRect(0, 0, N, N);
      x.lineCap = 'round';
      return x;
    };
  for (const laag of [0, 1]) {
    const hoog = doek(),
      tint = doek(),
      n = N * (laag ? 13 : 15);
    for (let i = 0; i < n; i++) {
      const diep = (i / n) ** 0.7,
        w = laag ? r() * Math.PI : (r() + r() + r() - 1.5) * 0.36,
        l = N * (laag ? 0.04 + 0.12 * r() : 0.09 + 0.26 * r() * r()),
        dik = (N / 512) * (1.3 + 1.7 * r()),
        x0 = r() * N,
        y0 = r() * N,
        dx = (Math.cos(w) * l) / 2,
        dy = (Math.sin(w) * l) / 2,
        // een spriet is in het midden het hoogst, daar krijgt hij zijn ronding van
        strepen = [
          [dik, 40 + 175 * diep],
          [dik * 0.42, 62 + 185 * diep],
        ],
        k = Math.round(255 * Math.min(1, Math.max(0, 0.5 + 0.27 * (r() + r() - 1) * 2)));
      for (const [ox, oy] of [
        [0, 0],
        [x0 < N / 2 ? N : -N, 0],
        [0, y0 < N / 2 ? N : -N],
        [x0 < N / 2 ? N : -N, y0 < N / 2 ? N : -N],
      ]) {
        const X = x0 + ox,
          Y = y0 + oy;
        if (X + l < 0 || X - l > N || Y + l < 0 || Y - l > N) continue;
        const trek = (q, breed, kleur) => {
          q.strokeStyle = kleur;
          q.lineWidth = breed;
          q.beginPath();
          q.moveTo(X - dx, Y - dy);
          q.lineTo(X + dx, Y + dy);
          q.stroke();
        };
        for (const [b, h] of strepen) trek(hoog, b, `rgb(${h | 0},${h | 0},${h | 0})`);
        trek(tint, dik, `rgb(${k},${k},${k})`);
      }
    }
    const h = hoog.getImageData(0, 0, N, N).data,
      t = tint.getImageData(0, 0, N, N).data,
      op = (x, y) => h[(((y + N) % N) * N + ((x + N) % N)) * 4],
      s = laag * N * N * 4;
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        const o = s + (y * N + x) * 4;
        A[o] = Math.max(0, Math.min(255, 127.5 + (op(x - 1, y) - op(x + 1, y)) * 0.8));
        A[o + 1] = Math.max(0, Math.min(255, 127.5 + (op(x, y - 1) - op(x, y + 1)) * 0.8));
        A[o + 2] = t[(y * N + x) * 4];
        A[o + 3] = op(x, y);
      }
  }
  const t = new T.DataArrayTexture(A, N, N, 2);
  t.format = T.RGBAFormat;
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.magFilter = T.LinearFilter;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

/** hoekpunten verzamelen: plek, richting en soort (0 rond vlak, 1 kop, 2 pak, 3 losse spriet) */
class Vorm {
  constructor() {
    this.p = [];
    this.n = [];
    this.s = [];
    this.i = [];
  }
  punt(p, n, s) {
    this.p.push(...p);
    this.n.push(...n);
    this.s.push(s);
    return this.s.length - 1;
  }
  klaar() {
    const g = new T.InstancedBufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(this.p), 3));
    g.setAttribute('normal', new T.BufferAttribute(new Float32Array(this.n), 3));
    g.setAttribute('a_s', new T.BufferAttribute(new Float32Array(this.s), 1));
    g.setIndex(this.i);
    return g;
  }
}
/** ronde baal, as langs x. n = vlakken rondom, ruw = hoe bobbelig, los = aantal sprieten die eruit steken */
function rondeBaal(n, ruw, los) {
  const V = new Vorm(),
    r = toeval(3),
    // van het midden van de ene kop over de ronde rand naar de andere: [x, straal, soort]
    half = ruw
      ? [
          [-1.005, 0.02, 1],
          [-1.012, 0.45, 1],
          [-0.995, 0.8, 1],
          [-0.955, 0.925, 1],
          [-0.955, 0.925, 0],
          [-0.885, 0.985, 0],
          [-0.62, 1.004, 0],
          [-0.2, 0.996, 0],
        ]
      : [
          [-1, 0.01, 1],
          [-0.97, 0.92, 1],
          [-0.97, 0.92, 0],
          [-0.88, 0.99, 0],
        ],
    P = [...half, ...half.map(([x, q, s]) => [-x, q, s]).reverse()],
    golf = Array.from({ length: 4 }, () => [r() * 6.28, r() * 6.28, r() * 6.28]),
    bult = (a, x) =>
      ruw *
      golf.reduce((t, [f, g, h], i) => t + Math.sin(a * (i + 2) + f) * Math.cos(x * (3 + 2 * i) + g + h) * 0.3, 0),
    punt = (a, [x, q]) => {
      const R = STRAAL * q * (1 + bult(a, x) * (q > 0.4 ? 1 : 0));
      return [x * HALF * (1 + (q < 0.95 ? bult(a * 2, q * 4) * 0.5 : 0)), R * Math.cos(a), R * Math.sin(a)];
    };
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * TWEEPI;
    for (const [j, p] of P.entries()) {
      // richting uit de buren op hetzelfde soort vlak
      const v = P[j - 1]?.[2] === p[2] ? P[j - 1] : p,
        w = P[j + 1]?.[2] === p[2] ? P[j + 1] : p,
        nx = -(w[1] - v[1]) * STRAAL,
        nr = (w[0] - v[0]) * HALF,
        l = Math.hypot(nx, nr) || 1;
      V.punt(punt(a, p), [nx / l, (nr / l) * Math.cos(a), (nr / l) * Math.sin(a)], p[2]);
      if (i < n && j + 1 < P.length && P[j + 1][2] === p[2]) {
        const o = i * P.length + j,
          q = o + P.length;
        V.i.push(o, q, q + 1, o, q + 1, o + 1);
      }
    }
  }
  for (let i = 0; i < los; i++) {
    const kop = r() < 0.3,
      a = r() * TWEEPI,
      q = kop ? Math.sqrt(r()) * 0.93 : 1,
      x = kop ? (r() < 0.5 ? -1 : 1) : (r() * 2 - 1) * 0.93,
      p = punt(a, [x, q]),
      n = kop ? [Math.sign(x), 0, 0] : [0, Math.cos(a), Math.sin(a)],
      d = n.map((v) => v * (0.35 + 0.5 * r()) + (r() - 0.5) * 1.5),
      l = (0.025 + 0.055 * r() * r()) / Math.hypot(...d),
      e = [r() - 0.5, r() - 0.5, r() - 0.5],
      dw = [d[1] * e[2] - d[2] * e[1], d[2] * e[0] - d[0] * e[2], d[0] * e[1] - d[1] * e[0]],
      b = 0.0016 / (Math.hypot(...dw) || 1),
      zij = (s, t) => p.map((v, k) => v + d[k] * l * t + dw[k] * b * s * (1 - 0.5 * t)),
      o = V.s.length;
    for (const [s, t] of [
      [-1, -0.2],
      [1, -0.2],
      [1, 1],
      [-1, 1],
    ])
      V.punt(zij(s, t), n, 3);
    V.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  return V.klaar();
}
/** groot recht pak met ronde randen, z is de lengte */
function pak() {
  const V = new Vorm(),
    r = 0.045,
    r0 = toeval(5);
  for (const as of [0, 1, 2])
    for (const s of [1, -1]) {
      const [u, w] = [(as + 1) % 3, (as + 2) % 3],
        nu = 6,
        o = V.s.length;
      for (let i = 0; i <= nu; i++)
        for (let j = 0; j <= nu; j++) {
          // de buitenste rij buigt om de hoek
          const rij = (k, h) => (k === 0 ? -h : k === nu ? h : -h + r + ((k - 1) / (nu - 2)) * 2 * (h - r)),
            p = [0, 0, 0],
            n = [0, 0, 0],
            rand = (i === 0 || i === nu ? 1 : 0) + (j === 0 || j === nu ? 1 : 0);
          p[u] = rij(i, PAK[u] - (i === 0 || i === nu ? 0.012 : 0));
          p[w] = rij(j, PAK[w] - (j === 0 || j === nu ? 0.012 : 0));
          p[as] = s * (PAK[as] - (rand ? r * 0.55 : 0) + (rand ? 0 : (r0() - 0.6) * 0.03));
          n[as] = s;
          if (i === 0 || i === nu) n[u] = i ? 0.8 : -0.8;
          if (j === 0 || j === nu) n[w] = j ? 0.8 : -0.8;
          const l = Math.hypot(...n);
          V.punt(
            p,
            n.map((v) => v / l),
            2,
          );
          if (i < nu && j < nu) {
            const a = o + i * (nu + 1) + j,
              b = a + nu + 1;
            V.i.push(...(s > 0 ? [a, b, b + 1, a, b + 1, a + 1] : [a, b + 1, b, a, a + 1, b + 1]));
          }
        }
    }
  return V.klaar();
}

// i_p = plek en kijkrichting, i_q = gerold, hoogte van wat eronder zit, toeval, nummer voor de bewegingsvector
const STAND = `
  in vec3 position;
  in vec4 i_p,i_q;
  uniform mat4 projectionMatrix,viewMatrix;
  mat3 stand(){
    float c=cos(i_q.x),s=sin(i_q.x),k=cos(i_p.w),m=sin(i_p.w);
    return mat3(k,0.,-m,0.,1.,0.,m,0.,k)*mat3(1.,0.,0.,0.,c,s,0.,-s,c);
  }
`;
const vert =
  KOP +
  STAND +
  `
    in vec3 normal;
    in float a_s;
    out vec3 vP,vN,vL,vM;
    flat out float vS;
    flat out vec4 vQ;
    flat out mat3 vR;
    void main(){
      mat3 R=stand();
      vP=R*position+i_p.xyz;
      vN=R*normal;
      vL=position;
      vM=normal;
      vS=a_s;
      vQ=i_q;
      vR=R;
      gl_Position=projectionMatrix*(viewMatrix*vec4(vP,1.));
    }
  `;
const frag =
  KOP +
  LICHT +
  VLAKTE +
  `
    in vec3 vP,vN,vL,vM;
    flat in float vS;
    flat in vec4 vQ;
    flat in mat3 vR;
    uniform sampler2DArray tStro;
    out vec4 o;
    void main(){
      vec3 V=normalize(uOog-vP),l=vL,m=normalize(vM),t,b,dx=dFdx(vL),dy=dFdy(vL);
      float ver=distance(vP,uOog),laag=0.,kriskras=0.,rand=0.,touw=0.,r=length(l.yz),hoek=atan(l.z,l.y);
      vec2 u;
      int soort=int(vS+.5);
      bool stro=soort==2;
      if(!stro){
        // sprieten liggen om de baal heen, op de koppen zie je dat als kringen
        t=vec3(0.,-l.z,l.y)/max(r,.02);
        b=soort==1?vec3(0.,l.yz)/max(r,.02):vec3(1.,0.,0.);
        u=vec2(hoek*${(2 / Math.PI).toFixed(6)},(soort==1?r+vQ.z:l.x)/${TEGEL.toFixed(4)});
        kriskras=soort==1?smoothstep(.17,.09,r)+.35*smoothstep(.45,.75,texture(tRuis,l.yz*.9+vQ.z).a):.12;
        rand=soort==1?texture(tRuis,vec2(r*2.1+vQ.z,.37)).a:texture(tRuis,vec2(l.x*1.1+vQ.z,.61)).a;
      } else {
        // een pak bestaat uit plakken; op de kopse kant zie je de sprieten kriskras
        vec3 a=abs(m);
        if(a.z>max(a.x,a.y)){
          t=vec3(1.,0.,0.);
          b=vec3(0.,1.,0.);
          u=l.xy;
          kriskras=1.;
        } else {
          t=a.x>a.y?vec3(0.,1.,0.):vec3(1.,0.,0.);
          b=vec3(0.,0.,1.);
          u=vec2(dot(t,l),l.z);
          kriskras=.3;
          rand=texture(tRuis,vec2(l.z*2.6+vQ.z,.2)).a;
          // donkere naden tussen de plakken, de ene dieper dan de andere
          float n=l.z*9.5+rand*1.1,f=abs(fract(n)-.5);
          rand*=1.-.55*smoothstep(.40,.5,f)*fract(sin(floor(n+.5)*7.7+vQ.z*31.)*43.7)*(1.-smoothstep(12.,45.,ver));
          touw=1.;
        }
        // zes touwen in de lengte
        float q=abs(m.y)>.6||kriskras>.9?l.x:9.,w=max(fwidth(l.x),1e-4),d=abs(fract(q*4.6+.5)-.5)/4.6;
        touw=q>5.?0.:clamp((.0045-d)/w+.5,0.,1.)*min(1.,.009/w);
        u=u/${TEGEL.toFixed(4)}+vQ.z;
      }
      // zelf uitgerekend, want waar de hoek rondspringt klopt de afgeleide niet
      vec2 ux=vec2(dot(t,dx),dot(b,dx))/${TEGEL.toFixed(4)},uy=vec2(dot(t,dy),dot(b,dy))/${TEGEL.toFixed(4)};
      vec4 s=mix(textureGrad(tStro,vec3(u,0.),ux,uy),textureGrad(tStro,vec3(u*1.13+.3,1.),ux,uy),clamp(kriskras,0.,1.));
      vec3 N=normalize(vN);
      if(dot(N,V)<0.)N=-N;
      vec2 h=(s.rg*2.-1.)*(1.-smoothstep(9.,34.,ver)*.75);
      float r1=texture(tRuis,l.xz*.23+vQ.z*3.).r,r2=texture(tRuis,vec2(hoek*.33+l.x*.4,l.x*.5+r)).a;
      if(soort<3)N=normalize(N+(vR*t)*h.x*.75+(vR*b)*h.y*1.15);
      else s=vec4(.5,.5,.75,.95);
      // tint per spriet, donker in de diepte, vlekken en banen van het persen
      float diep=smoothstep(.12,.86,s.a);
      vec3 a=mix(vec3(.225,.150,.052),vec3(.640,.480,.205),clamp(s.b*1.15-.08,0.,1.));
      vec3 groen=vec3(.250,.235,.070);
      if(!stro)a=mix(a,groen,.34*smoothstep(.35,.85,r1*.55+r2*.55)+.10);
      else a=mix(a,vec3(.70,.545,.255),.30);
      a*=mix(.30,1.,diep)*(.84+.28*r2)*(.92+.18*fract(vQ.z*7.31))*mix(.80,1.10,rand);
      // net om de ronde baal: dunne lichte draden, alleen van dichtbij te zien
      if(soort==0&&ver<16.){
        vec2 n=vec2(hoek*${STRAAL.toFixed(2)}*34.,l.x*46.),w=fwidth(l.xy)*vec2(46.,0.)+max(length(dx),length(dy))*40.;
        float d=min(abs(fract(n.y+.5*step(.5,fract(n.x*.5)))-.5),abs(fract(n.x)-.5)*1.6);
        a=mix(a,vec3(.60,.62,.52),clamp((.055-d)/max(w.x,.02)+.5,0.,1.)*.42*smoothstep(16.,4.,ver)*min(1.,.11/max(w.x,.001))*smoothstep(.565,.535,abs(l.x)));
      }
      a=mix(a,vec3(.62,.30,.05),touw*.8);
      vec4 l1,l2;
      plek(vP,l1,l2);
      float nz=dot(N,uZon),zl=dot(vN,uZon)>-.15?zonvrij(vP,normalize(vN))*voerschaduw(vP+vN*.03,.0002):0.;
      // onderaan komt weinig licht: de grond en de ronding van de baal zelf houden het tegen
      float hoog=max(vP.y-vQ.y,0.),ao=mix(.22,1.,smoothstep(0.,.62,hoog))*(.55+.45*diep);
      ao*=mix(1.,.8+.2*vN.y,.6);
      vec3 om=omgevingp(N,l1,l2)*ao;
      // droog hooi laat licht door: aan de rand gloeit het op tegen de zon in
      float door=pow(max(dot(-V,uZon),0.),3.)*pow(1.-max(dot(normalize(vN),V),0.),2.5);
      vec3 c=a*(EZ*(max(nz,0.)*.94+.06*smoothstep(-.3,.2,nz))*zl*mix(.55,1.,diep)+om)*PI1;
      c+=a*EZ*zl*door*.55*diep;
      vec3 H=normalize(V+uZon);
      c+=EZ*zl*max(nz,0.)*pow(max(dot(N,H),0.),14.)*.022*diep;
      o=vec4(klaar(c,vP),1.-vQ.w/255.);
    }
  `;
const diep = [
  KOP + STAND + `void main(){gl_Position=projectionMatrix*(viewMatrix*vec4(stand()*position+i_p.xyz,1.));}`,
  KOP + `out vec4 o;void main(){o=vec4(1.);}`,
];

// Schaduw op de grond, per beeldpunt uitgerekend: zo ligt een baal ook ver weg nog op het gras. Dichtbij neemt de
// schaduwkaart het over, want die valt ook op het gras en op wat er naast ligt.
// i_q: halve breedte langs de as, straal of halve hoogte, halve lengte bij een pak (0 = rond), en 1 = ook dichtbij tekenen
// of -1 = alleen het donker eronder
const vlekV =
  KOP +
  `
    in vec2 position;
    in vec4 i_p,i_q;
    uniform mat4 projectionMatrix,viewMatrix;
    uniform vec3 uZon;
    out vec3 vP;
    flat out vec4 vA,vQ;
    void main(){
      vec2 z=normalize(uZon.xz),d=vec2(-z.y,z.x);
      float r=max(i_q.x,max(i_q.y,i_q.z)),op=i_p.y+i_q.y+.2;
      // van de zon af net zo ver als de schaduw reikt
      vec2 p=position.x*d*(r*1.5+.5)-z*(position.y*(op/uZon.y*length(uZon.xz)+2.*r+.9)-r-.5);
      vP=vec3(i_p.x+p.x,.028,i_p.z+p.y);
      vA=i_p;
      vQ=i_q;
      gl_Position=projectionMatrix*(viewMatrix*vec4(vP,1.));
      gl_Position.z-=.00004*gl_Position.w;
    }
  `;
const vlekF =
  KOP +
  LICHT +
  VLAKTE +
  `
    in vec3 vP;
    flat in vec4 vA,vQ;
    out vec4 o;
    void main(){
      float k=cos(vA.w),m=sin(vA.w);
      vec3 q=vP-vA.xyz;
      // op de baal zelf gezien: x langs de as, z in de rolrichting
      q=vec3(k*q.x-m*q.z,q.y,m*q.x+k*q.z);
      vec3 z=vec3(k*uZon.x-m*uZon.z,uZon.y,m*uZon.x+k*uZon.z);
      float dicht,d;
      if(vQ.z<.01){
        // cilinder: hoe dicht scheert de straal naar de zon langs de as
        float l=dot(z.yz,z.yz),t=max(-dot(q.yz,z.yz)/l,0.),b=.02+t*.022;
        d=length(q.yz+z.yz*t);
        dicht=smoothstep(vQ.y+b,vQ.y-b,d)*smoothstep(vQ.x+b,vQ.x-b,abs(q.x+z.x*t));
      } else {
        // recht pak: waar gaat de straal erin en eruit
        vec3 h=vQ.xyz,a=(-h-q)/z,c=(h-q)/z,n=min(a,c),f=max(a,c);
        float in_=max(max(n.x,n.y),n.z),uit=min(min(f.x,f.y),f.z),b=.02+max(in_,0.)*.022;
        dicht=smoothstep(-b,b,uit-max(in_,0.))*step(0.,uit);
      }
      // hemellicht dat onder en vlak naast de baal wegvalt
      vec3 h=vec3(vQ.x,vQ.y,vQ.z<.01?vQ.y*.62:vQ.z),e=max(abs(q)-h,0.);
      float ver=length(e.xz),ao=1.-.80*exp(-ver*3.4)*(1./(1.+max(vA.y-h.y,0.)*2.5));
      if(vQ.w<-.5){
        // onder de kar: zelfde maat als voerao in glsl.js, zonder eigen schaduw
        ao=1.-.55*smoothstep(1.2,-.6,ver+min(max(abs(q.x)-h.x,abs(q.z)-h.z),0.));
        dicht=0.;
      }
      float zon=nabijschaduw(vP,vec3(0.,1.,0.),1.);
      vec4 s=uNabij*vec4(vP,1.);
      float w=max(abs(s.x),abs(s.y)),mee=vQ.w>.5||uNab.w<.5?1.:smoothstep(.80,.97,w);
      float vrij=min(gebouwschaduw(vP,vec3(0.,1.,0.)),boomschaduw(vP));
      vec3 om=omgeving(vec3(0.,1.,0.)),z0=EZ*uZon.y*vrij*mix(zon,1.,step(.97,w));
      vec3 f=(z0*(1.-dicht*mee)+om*ao)/(z0+om);
      o=vec4(pow(f,vec3(.46)),1.);
    }
  `;

const PER = 4;
/** een vorm die vaak voorkomt, met plek voor n stuks */
class Reeks {
  constructor(g, mat, n) {
    const k = new T.InstancedBufferGeometry();
    k.index = g.index;
    for (const a in g.attributes) k.setAttribute(a, g.attributes[a]);
    this.p = new T.InstancedBufferAttribute(new Float32Array(n * PER), PER).setUsage(T.DynamicDrawUsage);
    this.q = new T.InstancedBufferAttribute(new Float32Array(n * PER), PER).setUsage(T.DynamicDrawUsage);
    k.setAttribute('i_p', this.p);
    k.setAttribute('i_q', this.q);
    k.boundingSphere = new T.Sphere(new T.Vector3(), 1e4);
    this.g = k;
    this.o = new T.Mesh(k, mat);
    this.o.frustumCulled = false;
    this.o.matrixAutoUpdate = false;
    this.leeg();
  }
  leeg() {
    this.n = 0;
  }
  bij(x, y, z, kijk, a, b, c, d) {
    this.p.array.set([x, y, z, kijk], this.n * PER);
    this.q.array.set([a, b, c, d], this.n * PER);
    this.n++;
  }
  klaar() {
    this.g.instanceCount = this.n;
    this.o.visible = this.n > 0;
    this.p.needsUpdate = this.q.needsUpdate = true;
  }
}

export class Baalbeeld {
  /** n = aantal ronde balen, stapels = grote pakken stro die blijven liggen: [x, y (midden), z, kijk] */
  constructor(M, n, pakken, klein) {
    this.M = M;
    const U = { ...M.U, tStro: { value: sprieten(klein ? 256 : 512) } },
      RUW = (v, f, x = {}) =>
        new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: v, fragmentShader: f, uniforms: U, ...x }),
      stof = RUW(vert, frag, { side: T.DoubleSide }),
      dicht = RUW(...diep, { side: T.DoubleSide }),
      vlek = RUW(vlekV, vlekF, {
        transparent: true,
        depthWrite: false,
        blending: T.CustomBlending,
        blendSrc: T.ZeroFactor,
        blendDst: T.SrcColorFactor,
        blendSrcAlpha: T.ZeroFactor,
        blendDstAlpha: T.OneFactor,
      }),
      grof = rondeBaal(18, 0, 0),
      vlak = new T.BufferGeometry();
    vlak.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, 0, 1, 0, 1, 1, -1, 1]), 2));
    vlak.setIndex([0, 1, 2, 0, 2, 3]);
    this.g = new T.Group();
    // van dichtbij met losse sprieten, daarna zonder, ver weg een gewone trommel
    this.lod = [rondeBaal(klein ? 28 : 44, 0.016, klein ? 0 : 420), rondeBaal(28, 0.014, 0), grof].map(
      (g) => new Reeks(g, stof, n),
    );
    this.pakken = new Reeks(pak(), stof, pakken.length);
    this.vlek = new Reeks(vlak, vlek, n + pakken.length + 1);
    this.vlek.o.renderOrder = 4;
    this.g.add(...this.lod.map((r) => r.o), this.pakken.o, this.vlek.o);
    M.sc.add(this.g);
    // schaduw: wat stil ligt in de gewone schaduwkaart, wat op de kar ligt in die van de trekker
    this.stil = new Reeks(grof, dicht, n);
    this.mee = new Reeks(grof, dicht, n);
    this.stilPak = new Reeks(pak(), dicht, pakken.length);
    M.sch.add(this.stil.o, this.stilPak.o);
    this.vast = pakken;
    for (const [i, [x, y, z, kijk]] of pakken.entries()) {
      const zaad = (i * 0.37) % 1;
      this.pakken.bij(x, y, z, kijk, 0, y - PAK[1], zaad, 0);
      this.stilPak.bij(x, y, z, kijk, 0, 0, 0, 0);
    }
    this.pakken.klaar();
    this.stilPak.klaar();
  }
  /** balen = Balen; kar = waar de geladen balen op liggen, op = hoogte van die vloer, snel = beweegt er iets op de kar */
  zet(balen, kar, snel) {
    const { M, lod, vlek, stil, mee } = this,
      oog = M.cam.position,
      f = M.s.kr;
    for (const r of [...lod, vlek, mee]) r.leeg();
    if (balen.anders) stil.leeg();
    for (const b of balen.l) {
      const d = Math.hypot(b.x - oog.x, b.y - oog.y, b.z - oog.z),
        op = b.waar === 'kar' || b.waar === 'kraan',
        // op de kar schuift hij mee met de kar; wat daar los van beweegt mag niet blijven hangen
        nr = b.waar === 'land' ? 0 : b.waar === 'kar' && !snel ? kar.nr : 19;
      lod[d < 13 * f ? 0 : d < 46 * f ? 1 : 2].bij(b.x, b.y, b.z, b.kijk, b.rol, b.vloer ?? 0, b.zaad, nr);
      if (op) mee.bij(b.x, b.y, b.z, b.kijk, b.rol, 0, 0, 0);
      else {
        if (balen.anders && b.waar === 'land') stil.bij(b.x, b.y, b.z, b.kijk, b.rol, 0, 0, 0);
        vlek.bij(b.x, b.y, b.z, b.kijk, HALF, STRAAL, 0, b.waar === 'rolt' ? 1 : 0);
      }
    }
    for (const [x, y, z, kijk] of this.vast) if (y < PAK[1] + 0.1) vlek.bij(x, y, z, kijk, ...PAK, 0);
    if (kar?.g.visible) vlek.bij(kar.g.position.x, 1.4, kar.g.position.z, kar.kijk, 1.15, 0.5, 2.4, -1);
    for (const r of [...lod, vlek, mee]) r.klaar();
    if (balen.anders) {
      stil.klaar();
      balen.anders = false;
      M.schp = null;
    }
    const thuis = kar?.sch;
    if (thuis && mee.o.parent !== thuis) thuis.add(mee.o);
  }
  toon(a) {
    this.g.visible = a;
  }
}
