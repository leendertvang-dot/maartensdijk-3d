// Treinen op het spoor naast de A27: treinstellen, bovenleiding, en de overweg in de Dorpsweg met slagbomen.
import * as T from 'three';
import { KOP, LICHT, VLAKTE } from './glsl.js';
import { Lijn } from './weg.js';
import { Schaduwen } from './verkeer.js';

const klem = (v, a, b) => Math.max(a, Math.min(b, v)),
  SPOOR = 0.33, // bovenkant van de rails, gelijk aan bouw/bodem.py
  BAK = 25, // lengte van een bak
  STEL = 8.6, // draaistel, meters uit het midden
  TOP = 36, // 130 km/u
  AAN = 24 * TOP, // zo ver voor de overweg gaan de lampen aan
  NR = 20; // nummers voor de bewegingsvector: 20 en 21
const LAGE = 6.6, // vlakke stuk van de overweg, meters uit het midden
  HELLING = 9,
  BOOM = 7.6, // slagboom, meters uit het midden
  STREEP = 9, // hier wacht het verkeer
  HALF = 4.55, // van het midden van de weg tot de paal
  WEG = 3.75, // halve breedte van de weg, met de rode stroken
  ROOD = 2.2; // hier begint de rode strook

/** driehoeken verzamelen: plek, normaal en soort materiaal */
class Vorm {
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

// ---- de bak: doorsnede [opzij, hoogte boven de rails], van onder naar het midden van het dak ----
const SNEDE = [
  [1.24, 0.42],
  [1.39, 0.66],
  [1.43, 1.1],
  [1.44, 1.9],
  [1.41, 2.7],
  [1.33, 3.2],
  [1.16, 3.56],
  [0.84, 3.79],
  [0.42, 3.89],
  [0, 3.92],
];
// soorten: 0 bak, 1 neus en voorkant, 2 onderstel, 3 spullen op het dak, 4 vouwbalg, 5 stroomafnemer
function bak(kop) {
  const V = new Vorm(),
    H = BAK / 2 - 0.35,
    rond = [...SNEDE, ...SNEDE.slice(0, -1).reverse()].map(([z, y], i) => [i < SNEDE.length ? z : -z, y]),
    n = rond.length,
    ringen = [rond.map(([z, y]) => [-H, y + SPOOR, z])],
    recht = kop ? H - 3.1 : H;
  ringen.push(rond.map(([z, y]) => [recht, y + SPOOR, z]));
  if (kop)
    for (let i = 1; i <= 8; i++) {
      const u = i / 8;
      ringen.push(
        rond.map(([z, y]) => {
          const h = klem((y - 0.42) / 3.5, 0, 1),
            // onderaan steekt de neus het verst uit, de voorruit helt naar achteren
            lang = 3.1 - 1.95 * h ** 1.7;
          return [
            recht + lang * Math.sin((u * Math.PI) / 2) ** 0.85,
            y + SPOOR - 0.34 * h * u ** 2.4,
            z * (1 - 0.3 * u ** 3.2),
          ];
        }),
      );
    }
  const nul = V.K.length;
  ringen.forEach((r, i) =>
    r.forEach((p, j) => {
      const a = ringen[Math.max(0, i - 1)][j],
        b = ringen[Math.min(ringen.length - 1, i + 1)][j],
        c = r[Math.max(0, j - 1)],
        d = r[Math.min(n - 1, j + 1)],
        e = i < 2 ? [1, 0, 0] : b.map((q, k) => q - a[k]),
        f = d.map((q, k) => q - c[k]),
        x = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]],
        s = Math.sign(x[1] * (p[1] - 2.2) + x[2] * p[2]) || 1,
        l = Math.hypot(...x) || 1;
      V.punt(
        p,
        x.map((q) => (q * s) / l),
        i > 1 ? 1 : 0,
      );
    }),
  );
  for (let i = 0; i < ringen.length - 1; i++)
    for (let j = 0; j < n - 1; j++) {
      const a = nul + i * n + j;
      V.I.push(a, a + n, a + 1, a + 1, a + n, a + n + 1);
    }
  // bodem en kopwanden: rijen van links naar rechts
  V.vlak(
    [
      [-H, 0.42 + SPOOR, -1.24],
      [recht, 0.42 + SPOOR, -1.24],
      [recht, 0.42 + SPOOR, 1.24],
      [-H, 0.42 + SPOOR, 1.24],
    ],
    [0, -1, 0],
    2,
  );
  for (const [r, s, k] of [
    [ringen[0], -1, 4],
    [ringen[ringen.length - 1], 1, kop ? 1 : 4],
  ])
    for (let j = 0; j < SNEDE.length - 1; j++) {
      const rij = (q) => {
          const a = r[q],
            b = r[Math.min(q + 1, SNEDE.length - 1)],
            c = r[Math.max(q - 1, 0)],
            l = Math.hypot(b[0] - c[0], b[1] - c[1]) || 1,
            N = [(s * (b[1] - c[1])) / l, (-s * (b[0] - c[0])) / l];
          return [V.punt(a, [N[0], N[1], 0.12], k), V.punt([a[0], a[1], -a[2]], [N[0], N[1], -0.12], k)];
        },
        [a, b] = rij(j),
        [c, d] = rij(j + 1);
      V.I.push(a, b, c, c, b, d);
    }
  // draaistellen
  for (const m of kop ? [-STEL, STEL - 0.9] : [-STEL, STEL]) {
    V.doos(m - 1.75, m + 1.75, SPOOR + 0.42, SPOOR + 0.78, 0.98, 1.2, 2);
    V.doos(m - 1.75, m + 1.75, SPOOR + 0.42, SPOOR + 0.78, -1.2, -0.98, 2);
    V.doos(m - 0.35, m + 0.35, SPOOR + 0.3, SPOOR + 0.75, -1.1, 1.1, 2);
    for (const x of [-1.25, 1.25]) for (const z of [-0.78, 0.78]) V.rol([m + x, SPOOR + 0.45, z], 2, 0.45, 0.07, 2);
  }
  // kasten onder de vloer en apparatuur op het dak
  V.doos(-5.6, 3.8, SPOOR + 0.2, SPOOR + 0.45, -1.2, 1.2, 2);
  V.doos(-9, -5.2, SPOOR + 3.8, SPOOR + 4.12, -0.75, 0.75, 3);
  V.doos(1.5, 5.6, SPOOR + 3.8, SPOOR + 4.08, -0.75, 0.75, 3);
  // vouwbalg naar de volgende bak
  V.doos(-BAK / 2 - 0.02, -H + 0.02, SPOOR + 0.75, SPOOR + 3.4, -1.12, 1.12, 4);
  if (!kop) {
    V.doos(H - 0.02, BAK / 2 + 0.02, SPOOR + 0.75, SPOOR + 3.4, -1.12, 1.12, 4);
    // stroomafnemer tot aan de rijdraad
    const staaf = (a, b, r) => {
      const d = b.map((q, i) => (q - a[i]) / 2),
        l = Math.hypot(...d);
      V.blok(
        a.map((q, i) => q + d[i]),
        d,
        [(-d[1] / l) * r, (d[0] / l) * r, 0],
        [0, 0, r],
        5,
      );
    };
    V.doos(-1.9, -0.3, SPOOR + 3.92, SPOOR + 4.05, -0.55, 0.55, 5);
    for (const z of [-0.3, 0.3]) staaf([-0.5, SPOOR + 4.05, z], [-1.95, SPOOR + 4.72, z * 0.7], 0.035);
    staaf([-1.95, SPOOR + 4.72, 0], [-0.9, SPOOR + 5.42, 0], 0.035);
    V.doos(-1.98, -1.92, SPOOR + 4.69, SPOOR + 4.75, -0.3, 0.3, 5);
    V.doos(-1.05, -0.75, SPOOR + 5.42, SPOOR + 5.47, -0.8, 0.8, 5);
  }
  return V;
}

const TREIN_V =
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
        // alleen een bak met stroomafnemer laat hem zien
        vL=a_k>4.5&&i_b.w<.5?vec3(0.,2.,0.):position;
        vP=vec3(R*vL.xz,vL.y).xzy+i_a.xwy;
        vN=vec3(R*a_n.xz,a_n.y).xzy;
        vK=a_k;
        vI=i_b;
        gl_Position=projectionMatrix*(viewMatrix*vec4(vP,1.));
      }
    `,
  // vI: 0 kleurstelling, 1 nummer, 2 lampen (1 wit, -1 rood), 3 stroomafnemer
  TREIN_F =
    KOP +
    LICHT +
    VLAKTE +
    `
      in vec3 vP,vN,vL;
      flat in float vK;
      flat in vec4 vI;
      out vec4 o;
      float vak(vec2 p,vec2 h,float r,float f){
        vec2 q=abs(p)-h+r;
        return smoothstep(f,-f,length(max(q,0.))+min(max(q.x,q.y),0.)-r);
      }
      void main(){
        vec3 N=normalize(vN),V=normalize(uOog-vP);
        if(dot(N,V)<0.)N=-N;
        float y=vL.y-${SPOOR},f=length(fwidth(vL))*.6+.004,glas=0.,mat_=0.;
        vec3 a=vec3(.030,.030,.032),licht=vec3(0.);
        const vec3 geel=vec3(.72,.43,.018),blauw=vec3(.010,.028,.105),wit=vec3(.60,.61,.60),grijs=vec3(.17,.175,.18);
        if(vK<1.5){
          bool intercity=vI.x<.5;
          vec3 lak=intercity?geel:wit;
          float dak=smoothstep(3.42-f,3.42+f,y);
          // blauwe baan langs de ramen en een donkere onderkant
          float baan=smoothstep(1.42-f,1.42+f,y)*smoothstep(2.86+f,2.86-f,y);
          a=mix(lak,blauw,intercity?baan*.96:max(baan,smoothstep(.86+f,.86-f,y)));
          a=mix(a,blauw,smoothstep(.62+f,.62-f,y));
          if(vK<.5){
            // twee deuren per kant, elk met twee ruiten
            float x=abs(vL.x+.4)-6.1,deur=vak(vec2(x,y-1.72),vec2(.68,1.14),.06,f);
            a=mix(a,intercity?geel*.92:geel,deur);
            a*=1.-.7*deur*max(smoothstep(.02+f,.0,abs(x)),smoothstep(.035+f,.01,abs(abs(x)-.67)));
            float rd=vak(vec2(abs(x)-.33,y-2.08),vec2(.21,.52),.08,f);
            // zijramen
            float w=fract(vL.x/1.9+.5)-.5,vrij=smoothstep(.8,.95,abs(x))*step(abs(vL.x),${(BAK / 2 - 1.1).toFixed(2)});
            float ra=vak(vec2(w*1.9,y-2.14),vec2(.78,.45),.12,f)*vrij;
            // van ver lopen de ramen in elkaar over
            ra=mix(ra,smoothstep(.5+f,.5-f,abs(y-2.14))*.8*vrij,smoothstep(.25,.7,f));
            glas=max(ra,rd);
            // zitplaatsen en lampen binnen, vaag door het getinte glas
            float r=fract(sin(floor(vL.x/1.9+.5)*12.9+vI.x*7.)*437.5);
            licht=vec3(1.,.80,.52)*(.02+.03*r+.05*smoothstep(2.35,2.55,y))*glas;
          } else {
            // voorruit, met de zijruitjes van de cabine
            float z=abs(vL.z),voor=smoothstep(.35,.6,abs(N.x));
            glas=vak(vec2(z,y-2.42),vec2(1.12,.56),.2,f)*voor;
            glas=max(glas,vak(vec2(vL.x-${(BAK / 2 - 2.6).toFixed(2)},y-2.3),vec2(.42,.42),.1,f)*(1.-voor));
            a=mix(a,mix(geel,blauw,smoothstep(2.0-f,2.0+f,y)*smoothstep(3.12+f,3.12-f,y)),voor);
            a=mix(a,vec3(.02),voor*smoothstep(.66+f,.66-f,y));
            // koplampen of sluitseinen
            float l=smoothstep(.13+f,.13-f,length(vec2(z-.72,y-1.32)))*voor,m=smoothstep(.10+f,.10-f,length(vec2(z,y-3.2)))*voor;
            a=mix(a,vec3(.4),l);
            licht+=vI.z>.5?vec3(9.,7.6,5.4)*max(l,m):vI.z<-.5?vec3(5.,.10,.05)*l:vec3(0.);
          }
          a=mix(a,grijs,dak);
          glas*=1.-dak;
          a*=.90+.10*smoothstep(.4,1.6,y);
          a=mix(a,vec3(.008,.010,.012),glas);
          mat_=1.-dak;
        } else if(vK>2.5&&vK<3.5)a=grijs*.8;
        else if(vK>3.5&&vK<4.5)a=vec3(.022)*(.6+.8*smoothstep(.2,.5,abs(fract(vL.x*9.)-.5)));
        else if(vK>4.5)a=vec3(.09,.05,.04);
        else a*=.7+.6*texture(tRuis,vL.xy*.4).r;
        vec4 l1,l2;
        plek(vP,l1,l2);
        float zl=dot(N,uZon)>0.?zonlicht(vP,N):0.,ao=vK>1.5&&vK<2.5?.45:.5+.5*smoothstep(0.,1.6,y);
        vec3 c=a*(EZ*max(dot(N,uZon),0.)*zl+omgevingp(N,l1,l2)*ao)*PI1;
        if(mat_>0.){
          float F=mix(.04,.07,glas)+.93*pow(1.-max(dot(N,V),0.),5.);
          vec3 R=reflect(-V,N);
          // onder de horizon spiegelt het land naast het spoor
          vec3 h=mix(vec3(.16,.17,.07),lin(lucht(vec3(R.x,max(R.y,.02),R.z),mix(3.5,2.,glas))),smoothstep(-.06,.05,R.y));
          c=mix(c,h,clamp(F*mix(.55,.62,glas),0.,1.)*mat_);
          vec3 H=normalize(V+uZon);
          c+=EZ*zl*pow(max(dot(N,H),0.),mix(90.,500.,glas))*.35*mat_;
        }
        c+=licht;
        o=vec4(klaar(c,vP),1.-vI.y/255.);
      }
    `;

// ---- vast spul langs het spoor en op de overweg: een kleur per soort ----
const VAST_F =
  KOP +
  LICHT +
  VLAKTE +
  `
    in vec3 vP,vN,vL;
    flat in float vK;
    uniform vec4 uLamp;
    uniform float uNr;
    out vec4 o;
    void main(){
      vec3 N=normalize(vN),V=normalize(uOog-vP);
      if(dot(N,V)<0.)N=-N;
      vec3 a=vec3(.20,.21,.21),licht=vec3(0.);
      const vec3 rood=vec3(.52,.018,.012),wit=vec3(.66,.66,.64);
      if(vK>.5&&vK<1.5)a=vec3(.10,.035,.02);
      else if(vK>1.5&&vK<2.5){
        // slagboom: rood en wit om en om
        float f=fwidth(vL.x)+.002,q=abs(fract(vL.x/1.2)-.5)*1.2;
        a=mix(rood,wit,mix(smoothstep(.3-f,.3+f,q),.5,smoothstep(.3,.9,f)));
      } else if(vK>2.5&&vK<3.5)a=wit;
      else if(vK>3.5&&vK<4.5)a=rood;
      else if(vK>4.5&&vK<5.5)a=vec3(.012);
      else if(vK>5.5){
        a=vec3(.10,.006,.005);
        licht=vec3(2.6,.02,.01)*(vK<6.5?uLamp.x:vK<7.5?uLamp.y:uLamp.z);
      }
      vec4 l1,l2;
      plek(vP,l1,l2);
      vec3 c=a*(EZ*max(dot(N,uZon),0.)*zonlicht(vP,N)+omgevingp(N,l1,l2))*PI1+licht;
      o=vec4(klaar(c,vP),1.-uNr/255.);
    }
  `;

export class Trein {
  /** spoor uit spoor.json, weg = Lijn van de Dorpsweg uit verkeer.js */
  constructor(M, { sporen }, weg) {
    this.M = M;
    this.g = new T.Group();
    M.voertuigen.add(this.g);
    this.lijn = sporen.map((d) => {
      const P = [[d[0] / 100, -d[1] / 100]];
      for (let i = 2; i < d.length; i += 2)
        P.push([P[P.length - 1][0] + d[i] / 100, P[P.length - 1][1] - d[i + 1] / 100]);
      return new Lijn(P, 4, 2);
    });
    this.oog = new T.Vector3();
    this.nul = new T.Matrix4();
    this.terug = [new T.Matrix4(), new T.Matrix4()];
    this.aan = true;
    this.tijd = 0;
    this.overweg = new Overweg(M, this.lijn, weg);
    this.g.add(this.overweg.g);
    this.stellen = this.lijn.map((l, b) => {
      const t = { b, l, nr: NR + b, v: TOP, vorige: b };
      this.begin(t);
      // de eerste is een halve minuut na het laden bij de overweg, de tweede komt later van de andere kant
      t.s = this.overweg.kruis[b] - TOP * (b ? 95 : 50);
      return t;
    });
    this.maakBakken();
    this.maakLeiding();
    this.maakVer();
    this.schaduw = new Schaduwen(M, 12, 0.215);
    this.g.add(this.schaduw.o);
    this.tik(0);
  }
  begin(t) {
    t.soort = t.vorige = 1 - t.vorige;
    t.n = t.soort ? 4 : 6;
    t.s = 0;
    t.v = TOP;
    t.rust = 20 + Math.random() * 60;
    t.bak = Array.from({ length: t.n }, () => ({ maat: [BAK, 2.88, 4.1] }));
  }
  toon(a) {
    this.aan = this.g.visible = a;
    if (!a) this.overweg.open();
  }
  maakBakken() {
    const mat = new T.RawShaderMaterial({
      glslVersion: T.GLSL3,
      uniforms: this.M.U,
      side: T.DoubleSide,
      vertexShader: TREIN_V,
      fragmentShader: TREIN_F,
    });
    this.sets = [true, false].map((kop) => {
      const g = bak(kop).klaar(new T.InstancedBufferGeometry()),
        maak = () => new T.InstancedBufferAttribute(new Float32Array(12 * 4), 4).setUsage(T.DynamicDrawUsage),
        A = maak(),
        B = maak(),
        o = new T.Mesh(g, mat);
      g.setAttribute('i_a', A);
      g.setAttribute('i_b', B);
      g.instanceCount = 0;
      o.frustumCulled = false;
      this.g.add(o);
      return { g, A, B, o };
    });
  }
  /** masten met arm, en draden die in elk vak iets doorhangen */
  maakLeiding() {
    const VAK = 60,
      V = new Vorm();
    // +x wijst naar het spoor
    V.doos(-0.11, 0.11, 0, 7.9, -0.11, 0.11, 0);
    V.doos(-0.3, 0.3, 0, 0.35, -0.3, 0.3, 0);
    const staaf = (a, b, r, k) => {
      const d = b.map((q, i) => (q - a[i]) / 2),
        l = Math.hypot(...d);
      V.blok(
        a.map((q, i) => q + d[i]),
        d,
        [(-d[1] / l) * r, (d[0] / l) * r, 0],
        [0, 0, r],
        k,
      );
    };
    staaf([0.1, 6.35, 0], [2.95, 7.25, 0], 0.03, 0);
    staaf([0.1, 7.35, 0], [2.95, 7.25, 0], 0.025, 0);
    staaf([1.1, 6.6, 0], [2.95, 5.84, 0], 0.02, 0);
    staaf([0.1, 6.35, 0], [0.5, 6.476, 0], 0.075, 1);
    staaf([0.1, 7.35, 0], [0.5, 7.336, 0], 0.075, 1);
    const g = V.klaar(new T.InstancedBufferGeometry()),
      M_ = [],
      u = {},
      P = [],
      R = [],
      S = [],
      I = [];
    this.lijn.forEach((l, b) => {
      // de vakken beginnen bij de overweg, zodat daar geen mast op de weg staat
      const nul = this.overweg.kruis[b] - VAK / 2,
        van = -Math.floor(nul / VAK),
        tot = Math.floor((l.lang - nul) / VAK);
      for (let i = van; i <= tot; i++) {
        const s = nul + i * VAK;
        // rijdend spoor ligt links van de mast: de mast staat aan de buitenkant
        l.op(s, 2.95, u);
        M_.push([u.x, u.z, Math.atan2(u.dx, u.dz)]);
        if (i === tot) continue;
        for (const [h, zak] of [
          [5.82, 0.03],
          [7.25, 0.95],
        ])
          for (let k = 0; k <= 10; k++) {
            const t = k / 10;
            l.op(s + t * VAK, 0, u);
            const y = h - zak * 4 * t * (1 - t),
              hel = (-zak * 4 * (1 - 2 * t)) / VAK,
              n = S.length;
            for (const z of [-1, 1]) {
              P.push(u.x, y, u.z);
              R.push(u.dx, hel, u.dz);
              S.push(z);
            }
            if (k) I.push(n - 2, n - 1, n, n, n - 1, n + 1);
          }
      }
    });
    this.masten = M_;
    this.mastA = new T.InstancedBufferAttribute(new Float32Array(M_.length * 3), 3).setUsage(T.DynamicDrawUsage);
    g.setAttribute('i_m', this.mastA);
    g.instanceCount = 0;
    this.mastG = g;
    const mast = new T.Mesh(
      g,
      new T.RawShaderMaterial({
        glslVersion: T.GLSL3,
        uniforms: { ...this.M.U, uLamp: { value: new T.Vector4() }, uNr: { value: 0 } },
        side: T.DoubleSide,
        vertexShader:
          KOP +
          `
            in vec3 position,a_n,i_m;
            in float a_k;
            uniform mat4 viewMatrix,projectionMatrix;
            out vec3 vP,vN,vL;
            flat out float vK;
            void main(){
              float c=cos(i_m.z),s=sin(i_m.z);
              mat2 R=mat2(c,-s,s,c);
              vL=position;
              vP=vec3(R*position.xz,position.y).xzy+vec3(i_m.x,0.,i_m.y);
              vN=vec3(R*a_n.xz,a_n.y).xzy;
              vK=a_k;
              gl_Position=projectionMatrix*(viewMatrix*vec4(vP,1.));
            }
          `,
        fragmentShader: VAST_F,
      }),
    );
    mast.frustumCulled = false;
    this.g.add(mast);
    const d = new T.BufferGeometry();
    d.setAttribute('position', new T.BufferAttribute(new Float32Array(P), 3));
    d.setAttribute('a_r', new T.BufferAttribute(new Float32Array(R), 3));
    d.setAttribute('a_s', new T.BufferAttribute(new Float32Array(S), 1));
    d.setIndex(I);
    const draad = new T.Mesh(
      d,
      new T.RawShaderMaterial({
        glslVersion: T.GLSL3,
        uniforms: this.M.U,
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
              float d=length(k),px=d/(projectionMatrix[1][1]*230.),b=max(.012,px*.6);
              // nooit smaller dan een beeldpunt; wat te breed is, wordt doorzichtig
              vD=min(1.,.016/b);
              vP=position+normalize(cross(a_r,k))*a_s*b;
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
              o=vec4(klaar(vec3(.035,.030,.026),vP),vD);
            }
          `,
      }),
    );
    draad.frustumCulled = false;
    draad.renderOrder = 8;
    this.g.add(draad);
  }
  /** buiten het dorp ligt er nog geen spoor: ballast, bielzen en rails op een vlakke strook */
  maakVer() {
    const [x0, y0, x1, y1] = this.M.I.rand,
      P = [],
      Q = [],
      I = [],
      u = {};
    for (const l of this.lijn) {
      let vorig = false;
      for (let s = 0; s <= l.lang; s += 8) {
        l.op(s, 0, u);
        if (u.x > x0 && u.x < x1 && -u.z > y0 && -u.z < y1) {
          vorig = false;
          continue;
        }
        const n = P.length / 3;
        for (const k of [-1, 1]) {
          P.push(u.x - u.dz * 2.3 * k, 0.12, u.z + u.dx * 2.3 * k);
          Q.push(2.3 * k, s);
        }
        if (vorig) I.push(n - 2, n - 1, n, n, n - 1, n + 1);
        vorig = true;
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(P), 3));
    g.setAttribute('a_q', new T.BufferAttribute(new Float32Array(Q), 2));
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
            in vec3 position;
            in vec2 a_q;
            uniform mat4 viewMatrix,projectionMatrix;
            out vec3 vP;
            out vec2 vQ;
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
            in vec3 vP;
            in vec2 vQ;
            out vec4 o;
            void main(){
              float f=fwidth(vQ.x)+.003,fs=fwidth(vQ.y)/.65,q=abs(vQ.x);
              vec4 r=texture(tRuis,vP.xz*.9);
              vec3 a=vec3(.125,.105,.092)*(.6+.8*r.g);
              float b=mix(smoothstep(.20+fs,.20-fs,abs(fract(vQ.y/.65)-.5)),.4,smoothstep(.2,.7,fs))*smoothstep(1.25+f,1.25-f,q);
              a=mix(a,vec3(.25,.245,.235),b);
              float rail=smoothstep(.06+f,.0,abs(q-.75));
              a=mix(a,vec3(.075,.050,.038),rail);
              vec3 up=vec3(0.,1.,0.);
              vec3 c=a*(EZ*uZon.y+omgeving(up))*PI1;
              o=vec4(klaar(c,vP),1.);
            }
          `,
      }),
    );
    o.frustumCulled = false;
    o.renderOrder = 5;
    this.g.add(o);
  }
  /** jij en stil zoals in leven.js; verkeer om te zien of er nog iemand op de overweg staat */
  tik(dt, jij, stil = [], verkeer) {
    if (!this.aan) return;
    this.tijd += dt;
    const W = this.overweg,
      u = {},
      w = {};
    this.stellen.forEach((t, b) => {
      const { l } = t;
      // wat staat er op het spoor?
      let gat = 1e9;
      const kijk = (s) => {
        if (s > t.s - 1 && s - t.s < gat) gat = s - t.s;
      };
      for (const j of jij ? [jij, ...stil] : stil) {
        const [s, , e] = l.bij(j.x, j.z);
        if (e < 1.75 + Math.min(j.maat[0], 5) / 2) kijk(s - 3 - j.maat[0] / 2);
      }
      for (const a of verkeer?.L || [])
        if (Math.abs(a.s - W.s) < LAGE + a.maat[0] / 2) {
          const [s, , e] = l.bij(a.x, a.z);
          if (e < 1.7 + a.maat[0] / 2) kijk(s - 5);
        }
      // rustig remmen als het kan, hard als het moet: een trein raakt hier nooit iemand
      const stop = gat - 2,
        nodig = t.v ** 2 / (2 * Math.max(0.3, stop));
      if (gat < 900 && (nodig > 1 || t.rem)) {
        t.rem = true;
        t.v = stop < 0.5 ? 0 : Math.max(0, t.v - Math.max(0.4, nodig) * dt);
        if (t.v > 2 && !(t.fluit > 0)) {
          t.fluit = 5;
          this.opFluit?.(t.x, t.z);
        }
        if (gat > 200 && nodig < 0.4) t.rem = false;
      } else {
        t.rem = false;
        t.v = Math.min(TOP, t.v + 0.9 * dt);
      }
      t.fluit = (t.fluit || 0) - dt;
      t.s += t.v * dt;
      if (t.s - t.n * BAK > l.lang) {
        t.rust -= dt;
        if (t.rust < 0) this.begin(t);
      }
      const rijdt = t.s - t.n * BAK < l.lang;
      l.op(t.s, 0, u);
      t.x = u.x;
      t.z = u.z;
      t.bak.forEach((k, i) => {
        // een bak hangt tussen zijn twee draaistellen
        const m = t.s - (i + 0.5) * BAK;
        k.zicht = rijdt && m > STEL + 5 && m < l.lang - STEL - 5;
        l.op(m + STEL, 0, u);
        l.op(m - STEL, 0, w);
        const dx = u.x - w.x,
          dz = u.z - w.z;
        k.x = (u.x + w.x) / 2;
        k.z = (u.z + w.z) / 2;
        k.r = Math.atan2(-dz, dx);
        k.kijk = Math.atan2(-dx, -dz);
        k.v = t.v;
      });
      // beweging sinds het vorige beeld, gemeten bij het stuk trein dat het dichtst bij de camera is
      const s = klem(l.bij(this.oog.x, this.oog.z)[0], t.s - t.n * BAK, t.s);
      l.op(s, 0, u);
      this.terug[b].makeTranslation(-u.dx * t.v * dt, 0, -u.dz * t.v * dt);
    });
    // dicht zolang er een trein aankomt of nog op de overweg staat
    W.tik(
      dt,
      this.stellen.some((t, b) => t.s > W.kruis[b] - AAN && t.s - t.n * BAK < W.kruis[b] + 8),
    );
  }
  /** stilgezet beeld: niets schuift nog */
  zet() {
    for (const m of this.terug) m.identity();
  }
  bij(oog, f) {
    this.oog.copy(oog);
    if (!this.aan) return;
    const n = [0, 0],
      dicht = [];
    for (const t of this.stellen)
      t.bak.forEach((k, i) => {
        if (!k.zicht) return;
        const kop = i === 0 || i === t.n - 1 ? 0 : 1,
          q = this.sets[kop],
          j = n[kop]++;
        q.A.setXYZW(j, k.x, k.z, k.r + (i && !kop ? Math.PI : 0), 0);
        q.B.setXYZW(j, t.soort, t.nr, kop ? 0 : i ? -1 : 1, i === 1 || i === t.n - 3 ? 1 : 0);
        dicht.push(k);
      });
    this.sets.forEach((q, i) => {
      q.g.instanceCount = n[i];
      q.o.visible = n[i] > 0;
      q.A.needsUpdate = q.B.needsUpdate = true;
    });
    this.schaduw.zet(dicht, oog);
    // masten alleen opnieuw uitzoeken als je een eind verder bent
    const p = this.mastBij;
    if (!p || Math.hypot(p[0] - oog.x, p[1] - oog.z) > 40 || p[2] !== f) {
      this.mastBij = [oog.x, oog.z, f];
      let i = 0;
      for (const m of this.masten) if (Math.hypot(m[0] - oog.x, m[1] - oog.z) < 1500 * f) this.mastA.setXYZ(i++, ...m);
      this.mastG.instanceCount = i;
      this.mastA.needsUpdate = true;
    }
  }
  dingen() {
    return this.aan ? this.terug.map((m, i) => [NR + i, this.nul, m]) : [];
  }
  /** staat hier een trein of een dichte slagboom? */
  raak(x, z) {
    if (!this.aan) return null;
    for (const t of this.stellen)
      for (const k of t.bak) {
        const dx = x - k.x,
          dz = z - k.z;
        if (!k.zicht || dx * dx + dz * dz > 180) continue;
        const s = Math.sin(k.kijk),
          c = Math.cos(k.kijk);
        if (Math.abs(dx * c - dz * s) < 1.5 && Math.abs(dx * s + dz * c) < BAK / 2) return t;
      }
    return this.overweg.raak(x, z);
  }
  /** het dichtstbijzijnde stuk trein, voor het geluid */
  dichtbij(x, z) {
    let b = null;
    for (const t of this.aan ? this.stellen : [])
      for (const k of t.bak) {
        if (!k.zicht) continue;
        const d = Math.hypot(k.x - x, k.z - z);
        if (!b || d < b.d) b = { d, x: k.x, z: k.z, v: t.v };
      }
    return b;
  }
}

// ---- de overweg in de Dorpsweg ----
class Overweg {
  constructor(M, lijnen, weg) {
    this.weg = weg;
    this.g = new T.Group();
    // waar kruist elk spoor de weg
    const u = {},
      snij = lijnen.map((l) => {
        let b = [1e9];
        for (let s = 0; s < weg.lang; s += 0.5) {
          weg.op(s, 0, u);
          if (u.x > -1100) continue;
          const [q, , e] = l.bij(u.x, u.z);
          if (e < b[0]) b = [e, s, q];
        }
        return b;
      });
    this.kruis = snij.map((b) => b[2]);
    this.s = (snij[0][1] + snij[1][1]) / 2;
    this.m = weg.op(this.s, 0, {});
    this.sporen = snij.map((b, i) => ({ ds: b[1] - this.s, l: lijnen[i].op(b[2], 0, {}) }));
    this.dicht = false;
    this.lampen = 0; // seconden dat de lampen al branden
    this.stand = 1; // 1 = omhoog, 0 = dicht
    this.tijd = 0;
    this.U = { ...M.U, uLamp: { value: new T.Vector4() }, uNr: { value: 0 } };
    this.UB = { ...this.U, uNr: { value: 0 } };
    this.maakDek(M);
    this.maakPalen();
    M.ophoging = (x, z) => this.hoogte(x, z);
    this.zetBomen();
  }
  /** plek langs en naast de weg, vanaf het midden van de overweg */
  lokaal(x, z) {
    const { m } = this,
      dx = x - m.x,
      dz = z - m.z;
    return [dx * m.dx + dz * m.dz, dz * m.dx - dx * m.dz];
  }
  profiel(a) {
    const t = klem((LAGE + HELLING - Math.abs(a)) / HELLING, 0, 1);
    return (SPOOR + 0.015) * t * t * (3 - 2 * t);
  }
  /** de weg loopt hier iets omhoog naar het spoor */
  hoogte(x, z) {
    const { m } = this;
    if (Math.abs(x - m.x) > 20 || Math.abs(z - m.z) > 20) return 0;
    const [a, b] = this.lokaal(x, z);
    return this.profiel(a) * klem((WEG + 0.8 - Math.abs(b)) / 0.8, 0, 1);
  }
  punt(a, o, y) {
    const { m } = this;
    return [m.x + m.dx * a - m.dz * o, y, m.z + m.dz * a + m.dx * o];
  }
  /** asfalt met rode stroken, dat over de rails heen loopt */
  maakDek(M) {
    const P = [],
      Q = [],
      I = [],
      X = [-WEG - 0.7, -WEG, 0, WEG, WEG + 0.7],
      L = LAGE + HELLING,
      n = 40;
    for (let i = 0; i <= n; i++) {
      const a = -L + (2 * L * i) / n,
        // met de bocht van de weg mee
        w = this.weg.op(this.s + a, 0, {});
      X.forEach((o, j) => {
        const rand = j === 0 || j === 4;
        P.push(w.x - w.dz * o, rand ? 0 : this.profiel(a) + 0.006, w.z + w.dx * o);
        Q.push(a, o);
      });
      if (i)
        for (let j = 0; j < 4; j++) {
          const k = i * 5 + j;
          I.push(k - 5, k - 4, k, k, k - 4, k + 1);
        }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(P), 3));
    g.setAttribute('a_q', new T.BufferAttribute(new Float32Array(Q), 2));
    g.setIndex(I);
    // elk spoor als lijn in het vlak: punt en richting
    const sp = this.sporen.map(({ l }) => new T.Vector4(l.x, l.z, l.dx, l.dz)),
      o = new T.Mesh(
        g,
        new T.RawShaderMaterial({
          glslVersion: T.GLSL3,
          uniforms: { ...M.U, uSp: { value: sp } },
          side: T.DoubleSide,
          vertexShader:
            KOP +
            `
              in vec3 position;
              in vec2 a_q;
              uniform mat4 viewMatrix,projectionMatrix;
              out vec3 vP;
              out vec2 vQ;
              void main(){
                vP=position;
                vQ=a_q;
                gl_Position=projectionMatrix*(viewMatrix*vec4(position,1.));
                gl_Position.z-=.00002*gl_Position.w;
              }
            `,
          fragmentShader:
            KOP +
            LICHT +
            VLAKTE +
            `
              in vec3 vP;
              in vec2 vQ;
              uniform vec4 uSp[2];
              uniform sampler2DArray tLaag;
              out vec4 o;
              void main(){
                float f=fwidth(vQ.y)+.004,q=abs(vQ.y),fa=fwidth(vQ.x)+.004;
                vec4 r=texture(tRuis,vP.xz*.37);
                // zelfde asfalt als de rest van de weg, zie wereld.js
                vec2 uv=vP.xz*vec2(1.,1.)/3.;
                vec4 t0=texture(tLaag,vec3(uv,16.),LB),t1=texture(tLaag,vec3(uv,17.),LB);
                float rd=smoothstep(${ROOD.toFixed(2)}-f,${ROOD.toFixed(2)}+f,q);
                vec3 a=mix(t0.rgb*vec3(1.17,1.11,1.02),t1.rgb,rd);
                a*=.78+.44*(texture(tRuis,vP.xz*.0131).r*.55+texture(tRuis,vP.xz*.057).r*.45);
                float hol=mix(t0.a,t1.a,rd);
                // onderbroken streep naast de rode strook, stopstreep voor de slagboom
                float st=smoothstep(.06+f,.06-f,abs(q-${ROOD.toFixed(2)}))*smoothstep(.25+fa,.25-fa,abs(fract(vQ.x/3.)-.5)*.66);
                float kant=vQ.x*vQ.y;
                st=max(st,smoothstep(.15+fa,.15-fa,abs(abs(vQ.x)-${(STREEP - 0.4).toFixed(2)}))*step(kant,0.)*step(.15,q));
                a=mix(a,vec3(.46,.46,.44),st*step(q,${WEG.toFixed(2)})*(.7+.4*r.b));
                // platen tussen en naast de rails
                for(int i=0;i<2;i++){
                  vec2 d=vP.xz-uSp[i].xy;
                  float e=abs(d.x*uSp[i].w-d.y*uSp[i].z),l=dot(d,uSp[i].zw),fe=fwidth(e)+.003;
                  float pl=smoothstep(1.45+fe,1.45-fe,e);
                  a=mix(a,vec3(.115,.112,.108)*(.75+.5*r.g)*(1.-.5*smoothstep(.02+fe,.0,abs(fract(l/1.2)-.5)*1.2)),pl);
                  a=mix(a,vec3(.012),smoothstep(.075+fe,.075-fe,abs(e-.735)));
                  a=mix(a,vec3(.30,.29,.28),smoothstep(.036+fe,.036-fe,abs(e-.77)));
                }
                a=mix(a,vec3(.060,.080,.028)*(.6+.8*r.b),smoothstep(${WEG.toFixed(2)},${(WEG + 0.2).toFixed(2)},q));
                vec4 l1,l2;
                vec3 up=vec3(0.,1.,0.);
                plek(vP,l1,l2);
                vec3 c=a*(EZ*uZon.y*zonlicht(vP,up)+omgevingp(up,l1,l2)*voerao(vP))*mix(.8,1.,hol)*PI1;
                o=vec4(klaar(c,vP),1.);
              }
            `,
        }),
      );
    o.frustumCulled = false;
    o.renderOrder = 5;
    this.g.add(o);
  }
  materiaal(U) {
    return new T.RawShaderMaterial({
      glslVersion: T.GLSL3,
      uniforms: U,
      side: T.DoubleSide,
      vertexShader:
        KOP +
        `
          in vec3 position,a_n;
          in float a_k;
          uniform mat4 modelMatrix,viewMatrix,projectionMatrix;
          out vec3 vP,vN,vL;
          flat out float vK;
          void main(){
            vL=position;
            vP=(modelMatrix*vec4(position,1.)).xyz;
            vN=mat3(modelMatrix)*a_n;
            vK=a_k;
            gl_Position=projectionMatrix*(viewMatrix*vec4(vP,1.));
          }
        `,
      fragmentShader: VAST_F,
    });
  }
  /** per kant: rechts een paal met slagboom, links een paal met alleen lampen */
  maakPalen() {
    const mat = this.materiaal(this.U),
      matB = this.materiaal(this.UB),
      paal = new Vorm(),
      boom = new Vorm();
    // in de paal wijst +x naar het aankomende verkeer
    paal.rol([0, 1.45, 0], 1, 0.055, 1.45, 0, 10);
    paal.doos(-0.2, 0.2, 0, 0.25, -0.2, 0.2, 0);
    // andreaskruis: wit met rode punten
    for (const h of [-0.5, 0.5]) {
      const c = Math.cos(h),
        s = Math.sin(h),
        lat = (van, tot, k, dik) =>
          paal.blok(
            [0.09, 2.75 + (s * (van + tot)) / 2, (c * (van + tot)) / 2],
            [dik, 0, 0],
            [0, (s * (tot - van)) / 2, (c * (tot - van)) / 2],
            [0, c * 0.07, -s * 0.07],
            k,
          );
      lat(-0.36, 0.36, 3, 0.012);
      lat(-0.6, -0.36, 4, 0.012);
      lat(0.36, 0.6, 4, 0.012);
    }
    // zwart bord met twee rode lampen
    paal.doos(0.05, 0.09, 1.86, 2.3, -0.42, 0.42, 5);
    for (const [z, k] of [
      [-0.21, 6],
      [0.21, 7],
    ])
      paal.rol([0.11, 2.08, z], 0, 0.105, 0.025, k, 16);
    // slagboom: draait om het begin, +x langs de boom
    boom.doos(-0.75, 0, -0.09, 0.09, -0.07, 0.07, 0);
    boom.doos(-0.95, -0.6, -0.2, 0.2, -0.13, 0.13, 5);
    boom.doos(0, HALF - 0.35, -0.055, 0.055, -0.025, 0.025, 2);
    for (const x of [1.7, 3.3, HALF - 0.45]) boom.rol([x, 0.1, 0], 2, 0.055, 0.06, 8, 10);
    const gp = paal.klaar(),
      gb = boom.klaar(),
      kast = new Vorm();
    kast.doos(-0.24, 0.24, 0, 1.12, -0.2, 0.2, 0);
    const gk = kast.klaar();
    this.bomen = [];
    for (const r of [1, -1])
      // r: rijrichting van het verkeer dat hier aankomt
      for (const k of [1, -1]) {
        const o = r * k * HALF,
          [x, , z] = this.punt(-r * BOOM, o, 0),
          y = this.hoogte(x, z),
          q = new T.Mesh(gp, mat),
          uit = Math.atan2(this.m.dz * r, -this.m.dx * r); // +x tegen het verkeer in
        q.position.set(x, y, z);
        q.rotation.y = uit;
        q.frustumCulled = false;
        this.g.add(q);
        if (k < 0) continue;
        const c = new T.Mesh(gk, mat),
          b = new T.Mesh(gb, matB),
          [kx, , kz] = this.punt(-r * (BOOM - 0.45), o, 0);
        c.position.set(kx, y, kz);
        c.rotation.y = uit;
        b.position.set(kx, y + 1.0, kz);
        // +x van de boom wijst dwars over de rechter weghelft
        const wx = this.m.dz * r,
          wz = -this.m.dx * r;
        b.rotation.order = 'YZX';
        b.rotation.y = Math.atan2(-wz, wx);
        c.frustumCulled = b.frustumCulled = false;
        this.g.add(c, b);
        this.bomen.push(b);
      }
  }
  zetBomen() {
    const t = this.stand * this.stand * (3 - 2 * this.stand);
    for (const b of this.bomen) b.rotation.z = t * 1.48;
  }
  open() {
    this.dicht = false;
    this.lampen = 0;
    this.stand = 1;
    this.U.uLamp.value.set(0, 0, 0, 0);
    this.zetBomen();
  }
  tik(dt, dicht) {
    this.tijd += dt;
    this.sinds = dicht === this.dicht ? this.sinds + dt : 0;
    this.dicht = dicht;
    this.lampen = dicht ? this.lampen + dt : 0;
    // eerst vijf tellen waarschuwen, dan zakken de bomen in acht tellen
    const oud = this.stand;
    if (dicht) {
      if (this.lampen > 5) this.stand = Math.max(0, this.stand - dt / 8);
    } else this.stand = Math.min(1, this.stand + dt / 5);
    // de lampen knipperen door tot de bomen weer omhoog staan
    const aan = dicht || this.stand < 0.9,
      om = this.tijd % 1 < 0.5;
    this.U.uLamp.value.set(aan && om ? 1 : 0, aan && !om ? 1 : 0, aan && om ? 1 : 0, 0);
    this.UB.uNr.value = oud === this.stand ? 0 : 19;
    if (oud !== this.stand) this.zetBomen();
  }
  /** rood licht: verkeer dat nog kan stoppen, wacht */
  get rood() {
    return this.dicht || this.stand < 0.9;
  }
  /** meters tot de stopstreep voor wie op s rijdt in richting r */
  tot(s, r) {
    return (this.s - s) * r - STREEP;
  }
  raak(x, z) {
    if (this.stand > 0.35) return null;
    const [a, o] = this.lokaal(x, z);
    for (const r of [1, -1])
      if (Math.abs(a * r + BOOM - 0.45) < 0.14 && o * r > 0.35 && o * r < HALF + 0.3) return this;
    return null;
  }
}
