// Het koffiehuisje van binnen in beeld: het licht in de kamer, de gastheer, en het kopje en gebak in je hand.
// De vormen staan in koffiekamer.js, wat er gebeurt in koffie.js; tekenen gaat via Motor.zaal.
import * as T from 'three';
import { KOP, LICHT } from './glsl.js';
import { Voertuig, stofNr } from './voertuig.js';
import { DEUR } from './koffieplek.js';
import { KAMER, MEUBELS, STOEL, TAFEL } from './koffie.js';
import { dingen, HANGLAMP, K, kamer, RAMEN } from './koffiekamer.js';

const f = (q) => q.toFixed(3),
  klem = (q, a, b) => Math.max(a, Math.min(b, q)),
  AFSTAND = 0.00025; // een stap in het model van een mens, in meters
const VAKKEN = [MEUBELS.tafel, MEUBELS.aanrecht, MEUBELS.koelkast, MEUBELS.bank, MEUBELS.kast];

// licht in de kamer: ramen, de zon die er schuin door valt, de hanglamp en wat er weerkaatst
const KAMERLICHT = `
  uniform mat4 uHuis;
  uniform vec3 uOogK;
  // de zon staat schuin links voor het huis
  const vec3 ZON=normalize(vec3(-.72,.50,-.56));
  float inraam(vec3 p,vec4 r,float as,float plek){
    float t=as<1.?(plek-p.x)/ZON.x:(plek-p.z)/ZON.z;
    if(t<=0.)return 0.;
    vec3 q=p+ZON*t;
    float s=as<1.?q.z:q.x,w=.012+t*.007;
    vec2 a=smoothstep(vec2(0.),vec2(w),vec2(s-r.x,q.y-r.z))*smoothstep(vec2(0.),vec2(w),vec2(r.y-s,r.w-q.y));
    // de roeden van het raam geven streepjes schaduw
    float n=floor((r.y-r.x)/.62+.5),u=abs(fract((s-r.x)/(r.y-r.x)*n+.5)-.5)*(r.y-r.x)/n,h=abs(q.y-mix(r.z,r.w,.64));
    return a.x*a.y*smoothstep(.02-w*.5,.02+w,u)*smoothstep(.022-w*.5,.022+w,h);
  }
  float zonvlek(vec3 p){
    return (1.-.95*uRegen)*min(1.,inraam(p,vec4(${RAMEN[0].slice(3).map(f)}),2.,${f(RAMEN[0][1] - 0.2)})+inraam(p,vec4(${RAMEN[1].slice(3).map(f)}),0.,-.2)+inraam(p,vec4(${RAMEN[2].slice(3).map(f)}),0.,-.2));
  }
  float vak(vec2 p,vec4 v,float w){
    vec2 q=abs(p-vec2(v.x+v.y,v.z+v.w)*.5)-vec2(v.y-v.x,v.w-v.z)*.5;
    return 1.-smoothstep(-w*.6,w,length(max(q,0.))+min(max(q.x,q.y),0.));
  }
  float hoekje(vec3 p,vec3 n){
    // in hoeken en onder meubels komt minder licht
    vec3 d=vec3(min(p.x+.02,${f(KAMER.diep)}-p.x),min(p.y,${f(KAMER.hoog)}-p.y),${f(KAMER.half)}-abs(p.z)),a=abs(n);
    vec3 s=mix(vec3(.62),vec3(1.),smoothstep(vec3(0.),vec3(.55),d));
    float o=mix(s.x,1.,a.x)*mix(s.y,1.,a.y)*mix(s.z,1.,a.z);
    float laag=1.-smoothstep(.0,.5,p.y);
    ${VAKKEN.map((v, i) => `o*=1.-${i ? '.55' : '.45'}*laag*vak(p.xz,vec4(${v.map(f)}),${i ? '.22' : '.4'});`).join('\n    ')}
    return o;
  }
  uniform vec4 uMan;
  vec3 kamerlicht(vec3 p,vec3 n,vec3 V,vec3 k,float glans,float ruw,float ao){
    float lampkap=step(p.y,${f(HANGLAMP[1])});
    vec3 L=mix(vec3(.50,.42,.33),vec3(.74,.73,.71),n.y*.5+.5)*.80,S=vec3(0.),R=reflect(-V,n);
    ${RAMEN.map(([as, plek, kant, a, b, y0, y1]) => {
      const m = as ? [(a + b) / 2, (y0 + y1) / 2, plek] : [plek, (y0 + y1) / 2, (a + b) / 2];
      return `{
      vec3 d=vec3(${m.map(f)})-p;
      float q=dot(d,d)+.35;
      d/=sqrt(q);
      vec3 c=vec3(1.75,1.86,1.98)*${f((b - a) * (y1 - y0))}/q*max(-d.${as ? 'z' : 'x'}*${f(kant)},0.);
      L+=c*max(dot(n,d)*.7+.3,0.);
      S+=c*pow(max(dot(R,d),0.),ruw*.4)*1.6;
    }`;
    }).join('\n    ')}
    for(int i=0;i<2;i++){
      vec3 d=(i==0?vec3(${HANGLAMP.map(f)}):vec3(4.5,1.52,2.85))-p;
      float q=dot(d,d)+.12;
      d/=sqrt(q);
      vec3 c=vec3(1.9,1.22,.62)/q*(i==0?mix(.12,1.,lampkap):.55);
      L+=c*max(dot(n,d)*.8+.2,0.);
      S+=c*pow(max(dot(R,d),0.),ruw);
    }
    // de gastheer werpt een zachte schaduw op de vloer
    float man=1.-.5*uMan.w*(1.-smoothstep(.05,.45,length(p.xz-uMan.xy)))*(1.-smoothstep(0.,.3,p.y));
    float zon=max(dot(n,ZON),0.);
    if(zon>0.)zon*=zonvlek(p+n*.004)*man;
    vec3 c=k*(L*ao*man+vec3(17.,14.,10.4)*zon)+S*glans*ao+glans*vec3(17.,14.,10.4)*zon*pow(max(dot(R,ZON),0.),ruw);
    c+=k*.18*vec3(1.,.86,.68)*ao; // wat de vloer terugkaatst
    return c+L*glans*pow(1.-max(dot(n,V),0.),4.)*.22*ao;
  }
  vec4 uit(vec3 c){
    return vec4(afwerking(c*.34),236./255.);
  }
`;
const vert = (mens) =>
  KOP +
  `
    ${mens ? 'in vec4 a_p,a_n,a_m;uniform float uMouw;flat out vec2 vM;out float vA,vH;' : 'in vec3 position,a_n;in float a_k;flat out int vK;out vec3 vE;'}
    uniform mat4 modelMatrix,viewMatrix,projectionMatrix,uHuis;
    out vec3 vL,vN;
    void main(){
      vec3 p=${mens ? `a_p.xyz*${AFSTAND}` : 'position'};
      ${
        mens
          ? `if(uMouw>0.){
        // de mouw van het voetbalshirt staat wijd uit: maak er een trui van die om de arm past
        float r=length(p.xz);
        p.xz*=uMouw>.25?min(1.,mix(.080,.047,smoothstep(-.02,-.24,p.y))/max(r,1e-4)):1.+.16*smoothstep(-.20,-.04,p.y);
      }`
          : ''
      }
      vec4 w=modelMatrix*vec4(p,1.);
      vL=(uHuis*w).xyz;
      vN=mat3(uHuis)*(mat3(modelMatrix)*a_n.xyz);
      ${mens ? 'vM=a_m.xy;vA=max(a_n.w,0.);vH=p.y;' : 'vK=int(a_k+.5);vE=p;'}
      gl_Position=projectionMatrix*(viewMatrix*w);
    }
  `;
const kamerFrag =
  KOP +
  LICHT +
  KAMERLICHT +
  `
    in vec3 vL,vN,vE;
    flat in int vK;
    uniform float uLos;
    out vec4 o;
    float h1(float a){return fract(sin(a*91.7)*43758.5);}
    float naad(float a,float w){
      float f=fwidth(a),d=abs(fract(a)-.5)-.5+w;
      return smoothstep(-f,f,d)*clamp(1.6-f*3.,0.,1.);
    }
    vec3 hout(vec3 k,vec2 u,float s){
      float a=texture(tRuis,vec2(u.x*.09,u.y*1.9)+s).r,b=texture(tRuis,vec2(u.x*.31,u.y*5.3)+s*1.7).r;
      return k*(.66+.42*a+.30*b);
    }
    // uitzicht: lucht, een rij bomen in de verte en weiland
    vec3 buitenbeeld(vec3 d){
      vec3 w=normalize(transpose(mat3(uHuis))*d);
      vec3 c=hem(lucht(normalize(vec3(w.x,max(w.y,.015),w.z)),1.5));
      float az=atan(w.z,w.x),r=texture(tRuis,vec2(az*1.7,.31)).r*.65+texture(tRuis,vec2(az*7.,.7)).r*.35;
      float ver=1.55/max(-w.y,.004);
      vec2 g=w.xz*ver;
      vec3 gras=afwerking(mix(vec3(.62,.74,.28),vec3(.95,.95,.72),1.-exp(-ver*.009))*(.8+.4*texture(tRuis,g*.06).r));
      vec3 boom=afwerking(mix(vec3(.30,.38,.18),vec3(.55,.60,.42),r));
      c=mix(c,boom,smoothstep(.006,-.004,w.y-.012-.05*r));
      return mix(c,gras,smoothstep(.002,-.004,w.y));
    }
    void main(){
      vec3 n=normalize(vN),V=normalize(uOogK-vL);
      if(dot(n,V)<0.)n=-n;
      vec3 p=vL,k=vec3(.7),an=abs(n);
      float glans=0.,ruw=40.,ao=hoekje(p,n);
      vec2 u=an.y>.6?p.zx:an.x>an.z?vec2(p.y,p.z):p.xy,m=vec2(an.x>an.z?p.z:p.x,p.y);
      if(vK==${K.GLAS}){
        vec3 c=buitenbeeld(-V);
        float fr=pow(1.-max(dot(n,V),0.),5.);
        o=vec4(mix(c,vec3(.62,.60,.56),.04+.3*fr),236./255.);
        return;
      }
      if(vK==${K.LAMP}){
        o=vec4(afwerking(vec3(2.6,1.75,.95)*(p.y>1.6||p.x<4.2?1.25:.62+.30*smoothstep(1.38,1.52,p.y))),236./255.);
        return;
      }
      if(vK==${K.MUUR}){
        float r=texture(tRuis,m*.13).r,q=texture(tRuis,m*1.7).r;
        k=vec3(.77,.735,.66)*(.94+.08*r+.05*q);
      } else if(vK==${K.VLOER}){
        float b=p.z*6.6,i=floor(b),l=p.x*.55+h1(i)*3.;
        k=hout(vec3(.36,.225,.125),vec2(p.x,p.z*1.3),h1(i*3.1+floor(l)))*(.80+.36*h1(i+floor(l)*7.));
        k*=1.-.55*max(naad(b,.012),naad(l,.0022));
        glans=.13;ruw=46.;
      } else if(vK==${K.PLAFOND})k=vec3(.80,.785,.74)*(1.-.10*naad(p.z*7.,.02));
      else if(vK==${K.EIKEN}){k=hout(vec3(.31,.185,.098),u,h1(floor(vE.x*3.)+floor(vE.z*3.)*5.));glans=.12;ruw=38.;}
      else if(vK==${K.WIT}){k=vec3(.80,.79,.75);glans=.10;ruw=60.;}
      else if(vK==${K.GROEN}){k=vec3(.105,.165,.130)*(.95+.1*texture(tRuis,m*2.).r);glans=.10;ruw=40.;}
      else if(vK==${K.STEEN}){
        float r=texture(tRuis,p.xz*1.3+p.y).r,q=texture(tRuis,p.xz*9.).r;
        k=vec3(.62,.61,.59)*(.82+.2*r+.12*q);glans=.22;ruw=90.;
      } else if(vK==${K.STAAL}){k=vec3(.42,.42,.43);glans=.85;ruw=50.;}
      else if(vK==${K.PORSELEIN}){
        k=vec3(.83,.82,.79);glans=.28;ruw=140.;
        // smal blauw randje boven aan het kopje en langs het bord
        float r=length(vE.xz);
        k=mix(k,vec3(.05,.10,.30),uLos*step(.5,uLos)*(1.-smoothstep(.0012,.0022,min(abs(vE.y-.0585)+step(vE.y,.03),min(abs(r-.0905)+step(.03,vE.y),abs(r-.0695)+step(.0165,vE.y)+step(r,.066))))));
      } else if(vK==${K.KOFFIE}){k=mix(vec3(.030,.013,.005),vec3(.16,.080,.030),smoothstep(.82,1.,length(vE.xz)));glans=.42;ruw=220.;}
      else if(vK==${K.ROOM}){k=vec3(.90,.87,.79);glans=.05;}
      else if(vK==${K.CAKE}){k=vec3(.66,.42,.17)*(.72+.5*texture(tRuis,(vE.xz+vE.y)*7.).r);}
      else if(vK==${K.ROOD}){k=vec3(.46,.035,.026);glans=.22;ruw=80.;}
      else if(vK==${K.GEEL}){k=vec3(.60,.36,.055);glans=.03;}
      else if(vK==${K.BANK}){
        float w=texture(tRuis,(m+p.xz)*6.).r;
        k=vec3(.125,.185,.215)*(.78+.45*w)*(.9+.1*sin(m.x*900.)*clamp(1.-fwidth(m.x)*450.,0.,1.));
      } else if(vK==${K.KLEED}){
        vec2 q=(p.xz-vec2(3.05,1.55))/vec2(1.3,.8),g=abs(fract(p.xz*3.2)-.5);
        float rand=max(abs(q.x),abs(q.y)),r=g.x+g.y;
        k=rand>.93?vec3(.55,.48,.36):rand>.86?vec3(.12,.05,.045):mix(vec3(.31,.062,.046),vec3(.50,.40,.26),smoothstep(.02,-.02,abs(r-.42)-.05));
        k*=.72+.5*texture(tRuis,p.xz*5.).r;
      } else if(vK==${K.ZWART}){k=vec3(.022);glans=.12;}
      else if(vK==${K.SCHILDERIJ}){
        // een poldergezicht: wolken, een kerktorentje, weiland en een sloot naar de horizon
        vec2 q=vec2((p.x-3.05)/.63,(p.y-1.68)/.33);
        float w=texture(tRuis,vec2(q.x*.16,q.y*.35+.2)).r,h=-.22+.02*texture(tRuis,vec2(q.x*2.,.4)).r;
        k=mix(vec3(.55,.60,.62),vec3(.25,.38,.52),clamp(q.y*.8+.1,0.,1.));
        k=mix(k,vec3(.80,.76,.68),smoothstep(.48,.62,w));
        if(q.y<h){
          float d=1./(h-q.y+.06);
          k=mix(vec3(.12,.20,.035),vec3(.30,.33,.12),clamp(d*.11,0.,1.))*(.75+.5*texture(tRuis,vec2(q.x*d*.3,d*.4)).r);
          if(abs(q.x-.12)*d<.52)k=vec3(.36,.42,.44);
        } else{
          float boom=h+.05+.11*texture(tRuis,vec2(q.x*.9,.7)).r;
          if(q.y<boom)k=vec3(.06,.10,.035);
          if(abs(q.x+.42)<.035&&q.y<.16||abs(q.x+.42)<.035*(.42-q.y)/.26&&q.y>=.16&&q.y<.42)k=vec3(.20,.12,.085);
        }
        k*=.9+.2*texture(tRuis,q*3.).r;
      } else if(vK==${K.KLOK}){
        vec2 q=vec2(-(p.x-4.72),p.y-1.78);
        float r=length(q),a=atan(q.x,q.y),s=abs(fract(a/6.28318*12.+.5)-.5)/12.*6.28318*r;
        k=vec3(.84,.82,.75);
        if(r>.108&&r<.130&&s<.0035)k=vec3(.03);
        // kwart over drie, altijd koffietijd
        vec2 g=vec2(sin(1.70),cos(1.70)),l=vec2(1.,0.);
        float d=min(length(q-g*clamp(dot(q,g),0.,.066))-.0042,length(q-l*clamp(dot(q,l),0.,.105))-.0028);
        k=mix(vec3(.02),k,smoothstep(0.,.0015,d));
      } else if(vK==${K.BLAD}){k=vec3(.075,.17,.035)*(.8+.4*texture(tRuis,vE.xz*9.).r);glans=.06;}
      else if(vK==${K.KOPER}){k=vec3(.50,.27,.12);glans=.5;ruw=36.;}
      else if(vK==${K.GORDIJN}){
        k=vec3(.66,.61,.50)*(.9+.14*texture(tRuis,m*7.).r);
        k=mix(k,vec3(.40,.10,.08),.8*step(.86,fract(m.x*9.))*step(m.y,9.));
        ao*=1.15;
      } else if(vK==${K.TEGEL}){
        vec2 g=vec2(p.z,p.y-.9)*8.6,c=floor(g),q=fract(g)-.5;
        k=vec3(.76,.755,.71)*(.92+.12*h1(c.x*3.+c.y*7.));
        // oudhollandse tegeltjes: hoekjes en om de andere een bloemetje
        float a=atan(q.y,q.x),r=length(q),t=mod(c.x+c.y,2.)<.5?abs(r-.17-.06*cos(a*6.))-.018:1.;
        t=min(t,length(abs(q)-.43)-.075);
        k=mix(vec3(.07,.13,.33),k,smoothstep(-fwidth(g.x),fwidth(g.x)+.01,t));
        k*=1.-.35*max(naad(g.x,.02),naad(g.y,.02));
        glans=.25;ruw=120.;
      } else if(vK==${K.DEUR}){
        vec2 q=abs(vec2(p.z,p.y-1.05));
        k=vec3(.055,.125,.080)*(1.-.4*(smoothstep(.012,.0,abs(max(q.x-.34,q.y-.82)))));
        glans=.14;
      } else if(vK==${K.JAS})k=vec3(.055,.065,.095)*(.8+.4*texture(tRuis,m*8.).r);
      else if(vK==${K.BOEK}){
        float b=h1(floor(p.x*37.)*3.+floor(p.y*2.6));
        k=b<.25?vec3(.30,.06,.045):b<.45?vec3(.06,.12,.20):b<.65?vec3(.10,.17,.09):b<.85?vec3(.48,.40,.26):vec3(.40,.22,.06);
        k*=.8+.35*texture(tRuis,m*3.).r;
      }
      if(uLos>.5)ao=1.;
      o=uit(kamerlicht(p,n,V,k,glans,ruw,ao));
      if(uLos>.5)o.a=236./255.;
    }
  `;
const mensFrag = (n) =>
  KOP +
  LICHT +
  KAMERLICHT +
  `
    in vec3 vL,vN;
    in float vA,vH;
    flat in vec2 vM;
    uniform vec4 uMa[${n}];
    uniform vec3 uTrui;
    uniform float uMouw; // tot zover naar beneden is een arm bedekt; 0 = geen arm
    out vec4 o;
    void main(){
      vec3 n=normalize(vN),V=normalize(uOogK-vL);
      int a=int(vM.x+.5);
      vec3 k=uMa[a].rgb;
      // de trui, met lange mouwen en een boord
      bool arm=uMouw>0.&&vH>-uMouw,boord=uMouw>0.&&vH<-uMouw+.03;
      if(a==${stofNr('jas')}||arm)k=uTrui*(boord&&arm?.7:1.)*(.72+.5*texture(tRuis,(vL.xy+vL.z)*9.).r);
      float huid=step(.2,k.r)*step(k.b*1.4,k.r);
      vec3 c=kamerlicht(vL,n,V,k,mix(.02,.07,huid),mix(12.,22.,huid),(.45+.55*vA)*mix(.8,1.,smoothstep(0.,.5,vL.y)));
      o=uit(c+k*huid*vec3(.10,.03,.015));
    }
  `;
const RECHT = new T.Vector3(0, -1, 0),
  A = new T.Vector3(),
  B = new T.Vector3(),
  C = new T.Vector3(),
  Q = new T.Quaternion(),
  Q2 = new T.Quaternion(),
  E = new T.Euler(0, 0, 0, 'YXZ');

export class Koffiebeeld {
  /** model = het model van een mens uit speler.json, koffie = wat er gebeurt */
  constructor(M, model, koffie) {
    this.K = koffie;
    this.oog = new T.Vector3();
    this.tijd = 0;
    const [a, b] = DEUR.u;
    this.g = new T.Group();
    this.g.matrixAutoUpdate = false;
    this.g.matrix.set(a, 0, -b, DEUR.x, 0, 1, 0, 0, b, 0, a, DEUR.z, 0, 0, 0, 1);
    this.terug = this.g.matrix.clone().invert();
    this.sc = new T.Scene();
    this.sc.matrixWorldAutoUpdate = false;
    this.sc.add(this.g);
    this.man = new T.Vector4(0, 0, 0, 1);
    const U = { ...M.U, uHuis: { value: this.terug }, uOogK: { value: this.oog }, uMan: { value: this.man } },
      mat = (v, frag, x) =>
        new T.RawShaderMaterial({
          glslVersion: T.GLSL3,
          side: T.DoubleSide,
          vertexShader: v,
          fragmentShader: frag,
          uniforms: { ...U, ...x },
        }),
      vorm = (v, m) => {
        const q = new T.Mesh(v.klaar(), m);
        q.frustumCulled = false;
        this.g.add(q);
        this.driehoeken = (this.driehoeken || 0) + v.I.length / 3;
        return q;
      };
    vorm(kamer(), mat(vert(), kamerFrag, { uLos: { value: 0 } }));
    const los = mat(vert(), kamerFrag, { uLos: { value: 1 } }),
      D = dingen();
    this.d = {};
    for (const n in D) this.d[n] = vorm(D[n], los);
    // de gastheer heeft zijn eigen kopje
    for (const n of ['schotel', 'kop', 'koffie']) {
      const q = (this.d[n + '2'] = this.d[n].clone());
      this.g.add(q);
    }
    const [kl, kr] = [STOEL.gast[0] - 0.12, -0.98],
      y = TAFEL.hoog;
    this.d.schotel2.position.set(kl, y, kr);
    this.d.kop2.position.set(kl, y + 0.008, kr);
    this.d.kop2.rotation.y = Math.PI;
    this.d.koffie2.position.set(kl, y + 0.06, kr);
    this.d.koffie2.scale.set(0.037, 1, 0.037);
    this.maakMens(M, model, mat);
    this.maakDamp(M);
  }
  maakMens(M, model, mat) {
    const bron = new Voertuig(M, model, 0).U.uMa.value,
      kleed = (zet, trui, mouw = 0) => {
        const L = bron.map((q) => q.clone());
        for (const [n, k] of Object.entries(zet)) L[stofNr(n)].set(...k, 0.9);
        return mat(vert(1), mensFrag(L.length), {
          uMa: { value: L },
          uTrui: { value: new T.Vector3(...trui) },
          uMouw: { value: mouw },
        });
      },
      broek = [0.075, 0.07, 0.062],
      huid = [0.52, 0.29, 0.2],
      trui = [0.16, 0.035, 0.032],
      haar = [0.24, 0.225, 0.2],
      boven = kleed({ huid, haar }, trui),
      mouw = kleed({ huid }, trui, 0.3),
      onderarm = kleed({ huid }, trui, 0.215),
      onder = kleed({ huid: broek, broek }, broek),
      groep = ([x, y, z], ouder) => {
        const g = new T.Group();
        g.position.set(-y, z, -x);
        ouder.add(g);
        return g;
      },
      deel = (n, ouder, m) => {
        const q = new T.Mesh(model.delen[n], m);
        q.frustumCulled = false;
        ouder.add(q);
        return q;
      };
    this.mens = new T.Group();
    this.g.add(this.mens);
    this.romp = groep([0, 0, model.heup[2]], this.mens);
    deel('romp', this.romp, boven);
    this.hoofd = deel('hoofd0', this.romp, boven);
    this.been = [1, -1].map((k) => {
      const h = groep([0, model.heup[1] * k, model.heup[2]], this.mens),
        n = groep([0, 0, -model.dij], h);
      deel('dij', h, onder);
      deel('scheen', n, onder);
      return { k, h, n };
    });
    this.arm = [1, -1].map((k) => {
      const h = groep([0, model.schouder[1] * k, model.schouder[2] - model.heup[2]], this.romp),
        n = groep([0, 0, -model.boven], h);
      deel('bovenarm', h, mouw);
      deel('onderarm', n, onderarm);
      return { k, h, n, a: 0, b: 0.3, c: 0, reik: 0 };
    });
    const p = model.delen.onderarm.getAttribute('a_p');
    let laagst = 0;
    for (let i = 0; i < p.count; i++) laagst = Math.min(laagst, p.getY(i));
    this.L1 = model.boven;
    this.L2 = -laagst * AFSTAND - 0.05; // tot in de palm
    this.heup = model.heup[2];
    this.stapFase = 0;
    // jouw eigen arm, in een blauwe trui
    this.eigen = deel('onderarm', this.g, kleed({}, [0.045, 0.075, 0.14], 0.215));
  }
  /** damp boven een vol kopje */
  maakDamp(M) {
    const g = new T.PlaneGeometry(0.075, 0.17);
    g.translate(0, 0.085, 0);
    const m = new T.RawShaderMaterial({
      glslVersion: T.GLSL3,
      uniforms: { ...M.U, uDicht: { value: 0 } },
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.CustomBlending,
      blendSrc: T.SrcAlphaFactor,
      blendDst: T.OneMinusSrcAlphaFactor,
      blendSrcAlpha: T.ZeroFactor,
      blendDstAlpha: T.OneFactor,
      vertexShader:
        KOP +
        `in vec3 position;in vec2 uv;uniform mat4 modelMatrix,viewMatrix,projectionMatrix;out vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*(viewMatrix*(modelMatrix*vec4(position,1.)));}`,
      fragmentShader:
        KOP +
        LICHT +
        `in vec2 vU;uniform float uDicht;out vec4 o;
        void main(){
          vec2 q=vU-vec2(.5,0.);
          q.x+=.16*vU.y*sin(vU.y*7.-uTijd*1.6);
          float r=texture(tRuis,vec2(q.x*.35+.2,vU.y*.22-uTijd*.055)).r,b=smoothstep(.42*(.5+.5*vU.y),0.,abs(q.x));
          o=vec4(vec3(.93,.92,.89),uDicht*.42*b*smoothstep(.38,.70,r)*smoothstep(0.,.12,vU.y)*smoothstep(1.,.35,vU.y));
        }`,
    });
    this.damp = new T.Mesh(g, m);
    this.damp.frustumCulled = false;
    this.damp.renderOrder = 5;
    this.g.add(this.damp);
  }
  /** een beeld verder; blik = waar jij staat, in maten van het huisje */
  tik(dt, blik) {
    this.tijd += dt;
    const { K: S, d } = this,
      { man } = S,
      t = this.tijd,
      y = TAFEL.hoog,
      mond = S.bijMond,
      hand = S.hand,
      slok = S.fase === 'slok',
      hap = S.fase === 'hap';
    // het kopje: op tafel of op weg naar je mond
    const [kl, kr] = TAFEL.kop,
      heft = slok ? mond : 0,
      kop = d.kop.position.set(
        kl + (STOEL.jij[0] - 0.02 - kl) * heft,
        y + 0.008 + 0.27 * heft,
        kr + (STOEL.jij[1] + 0.27 - kr) * heft,
      );
    d.schotel.position.set(kl, y, kr);
    d.kop.rotation.x = -0.42 * heft * klem((S.t - 0.7) * 5, 0, 1);
    d.koffie.visible = S.kop > 0.02;
    d.koffie.position.copy(kop);
    d.koffie.position.y += 0.012 + 0.048 * S.kop;
    d.koffie.scale.set(0.024 + 0.0125 * S.kop, 1, 0.024 + 0.0125 * S.kop);
    d.koffie.rotation.x = d.kop.rotation.x * 0.35;
    // bord met gebak, en je vork
    const [bl, br] = TAFEL.bord;
    d.bord.visible = S.bord > 0;
    d.bord.position.set(bl, y, br);
    const weg = S.happen + (hap && S.t > 0.3 ? 1 : 0);
    for (let i = 0; i < 3; i++) {
      const q = d['gebak' + i];
      q.visible = S.bord > 0 && i >= weg;
      q.position.copy(d.bord.position);
    }
    const vork = d.vork.position.set(bl + 0.085, y + 0.022, br - 0.02);
    d.vork.visible = S.bord > 0;
    d.vork.rotation.set(0, Math.PI, 0);
    if (hap) {
      A.set(bl - 0.03, y + 0.06, br - 0.02).lerp(B.set(STOEL.jij[0], 1.09, STOEL.jij[1] + 0.2), mond);
      vork.lerp(A, hand);
      d.vork.rotation.set(-0.35 * hand, Math.PI + 0.5 * hand, 0);
    }
    d.hap.visible = hap && S.t > 0.3 && S.t < 0.98;
    d.hap.position.copy(vork);
    d.hap.quaternion.copy(d.vork.quaternion);
    // je eigen arm komt van rechtsonder
    this.eigen.visible = hand > 0.02;
    if (this.eigen.visible) {
      if (slok) A.copy(kop).add(B.set(-0.062, 0.035, -0.01));
      else A.set(0, 0, 0.12).applyQuaternion(d.vork.quaternion).add(vork);
      B.set(STOEL.jij[0] - 0.42, 0.62, STOEL.jij[1] + 0.12);
      A.lerp(B, 1 - hand);
      C.set(STOEL.jij[0] - 0.36, 0.74 + 0.1 * mond, STOEL.jij[1] + 0.1).lerp(B, (1 - hand) * 0.6);
      C.sub(A).normalize(); // van hand naar elleboog
      this.eigen.position.copy(A).addScaledVector(C, this.L2);
      this.eigen.quaternion.setFromUnitVectors(RECHT, C.negate());
    }
    this.gastheer(dt, t, blik, man);
    this.damp.position.copy(d.koffie.position);
    this.damp.rotation.y = Math.atan2(this.oog.x - kop.x, this.oog.z - kop.z);
    this.damp.material.uniforms.uDicht.value = S.kop * (1 - 0.6 * heft);
  }
  gastheer(dt, t, blik, man) {
    const { d, K: S, mens, romp, been, arm, hoofd } = this,
      zit = man.zit,
      y = TAFEL.hoog,
      loop = klem(man.v / Math.max(dt, 0.004) / 1.1, 0, 1),
      na = 1 - Math.exp(-dt * 11);
    this.gaat = (this.gaat || 0) + (loop - (this.gaat || 0)) * na;
    this.stapFase += man.v * 4.4;
    this.man.set(man.l, man.r, 0, 1 - 0.6 * zit);
    mens.position.set(man.l, -(this.heup - 0.57) * zit, man.r);
    mens.rotation.y = man.kijk - Math.PI / 2;
    // hij kijkt naar jou, behalve als hij bezig is
    const druk = ['pakt', 'schenkt', 'bord'].includes(man.doet) ? 1 : 0,
      naar = Math.atan2(-(blik[1] - man.r), blik[0] - man.l) - man.kijk,
      om = klem(Math.atan2(Math.sin(naar), Math.cos(naar)), -0.9, 0.9) * (1 - druk) * (1 - loop);
    hoofd.rotation.y += (om - hoofd.rotation.y) * na * 0.5;
    const praat = S.praat > t ? 0.03 * Math.sin(t * 9) : 0;
    romp.rotation.x +=
      (-0.03 -
        (man.doet === 'schenkt' ? 0.5 : 0.16) * druk -
        0.05 * zit +
        0.012 * Math.sin(t * 1.9) +
        praat * 0.4 -
        romp.rotation.x) *
      na;
    for (const q of been) {
      const w = Math.sin(this.stapFase + (q.k > 0 ? Math.PI : 0)) * this.gaat;
      q.h.rotation.x = w * 0.5 * (1 - zit) + (Math.PI / 2 - 0.04) * zit;
      q.n.rotation.x =
        -(0.08 + 0.6 * Math.max(0, Math.cos(this.stapFase + (q.k > 0 ? Math.PI : 0))) * this.gaat) * (1 - zit) -
        1.52 * zit;
      q.h.rotation.z = -q.k * (0.02 + 0.05 * zit);
    }
    mens.updateMatrix();
    romp.updateMatrix();
    this.mw = (this.mw || new T.Matrix4()).multiplyMatrices(mens.matrix, romp.matrix).invert();
    const draagt = ['draagt', 'bord', 'schenkt', 'zet'].includes(man.doet),
      [kl, kr] = TAFEL.kop,
      zwaai = man.doet === 'zwaait' && S.t < 3.2 ? 1 : man.doet === 'dag' ? klem(4 - S.t, 0, 1) : 0;
    // waar elke hand heen gaat, in maten van het huisje; niets = gewoon laten hangen
    const doel = [null, null],
      s = Math.sin(man.kijk),
      c = Math.cos(man.kijk),
      voor = (a, h, r) => new T.Vector3(man.l + a * c + r * s, h, man.r - a * s + r * c);
    if (man.doet === 'pakt') {
      doel[0] = voor(0.42, 0.98 + 0.03 * Math.sin(t * 7), -0.16);
      doel[1] = voor(0.42, 1.0 + 0.03 * Math.cos(t * 6), 0.16);
    } else if (draagt) {
      doel[0] = voor(0.36, 1.02, -0.17); // links het bord
      doel[1] = voor(0.32, 1.04, 0.2); // rechts de kan
    }
    if (man.doet === 'bord') {
      const k = Math.sin(Math.min(1, man.k * 1.15) * Math.PI);
      doel[0].lerp(A.set(TAFEL.bord[0] + 0.62, y + 0.16, TAFEL.bord[1] + 0.12), k);
    }
    let kant = 0;
    if (man.doet === 'schenkt') {
      const k = klem(S.t / 0.7, 0, 1) * klem((3.4 - S.t) / 0.4, 0, 1);
      doel[1].lerp(A.set(kl + 0.24, y + 0.265, kr + 0.0), k);
      kant = 0.95 * klem((S.t - 0.55) / 0.3, 0, 1) * klem((3.05 - S.t) / 0.25, 0, 1);
      doel[0] = null;
    }
    if (man.doet === 'zet') {
      doel[0] = null;
      doel[1].lerp(A.set(TAFEL.kan[0] + 0.1, y + 0.14, TAFEL.kan[1]), Math.min(1, man.k * 1.4));
    }
    if (zit > 0.6) {
      doel[0] = voor(0.4, y + 0.045, -0.2);
      doel[1] = voor(0.4, y + 0.045, 0.2);
      // af en toe een slok uit zijn eigen kopje
      const w = S.fase === 'tafel' || S.fase === 'slok' || S.fase === 'hap' ? (t % 9) / 2.6 : 2,
        h = w < 1 ? Math.sin(w * Math.PI) ** 0.7 : 0;
      this.d.kop2.position.set(STOEL.gast[0] - 0.12, y + 0.008, -0.98).lerp(voor(0.17, 1.2, 0.06), h);
      this.d.kop2.rotation.x = 0.4 * h * (h > 0.8);
      if (w < 1.3)
        doel[1].lerp(
          A.copy(this.d.kop2.position).add(B.set(0.05, 0.03, 0.02)),
          klem(Math.min(w * 6, (1.3 - w) * 5), 0, 1),
        );
      this.d.koffie2.position.copy(this.d.kop2.position).y += 0.05;
    }
    arm.forEach((q, i) => {
      const zw = Math.sin(this.stapFase + (q.k > 0 ? 0 : Math.PI)) * this.gaat;
      // hangende arm, of zwaaien met de rechterhand
      E.set(zw * 0.45 + 0.05, 0, -q.k * 0.09);
      let buig = 0.25 + 0.2 * this.gaat;
      if (zwaai && q.k < 0) {
        E.set(0.35 * zwaai, 0, (2.05 + 0.1 * Math.sin(t * 8)) * zwaai + 0.09);
        buig = 0.25 + (0.75 + 0.35 * Math.sin(t * 8)) * zwaai;
      }
      Q.setFromEuler(E);
      if (doel[i]) {
        // twee stukken arm naar een punt: de elleboog buigt zoveel als nodig is
        A.copy(doel[i]).applyMatrix4(this.mw).sub(q.h.position);
        const { L1, L2 } = this,
          l = klem(A.length(), 0.14, L1 + L2 - 0.004);
        buig = Math.PI - Math.acos(klem((L1 * L1 + L2 * L2 - l * l) / (2 * L1 * L2), -1, 1));
        B.set(0, -L1 - L2 * Math.cos(buig), -L2 * Math.sin(buig)).normalize();
        Q.setFromUnitVectors(B, A.normalize());
        // ellebogen iets naar buiten
        Q.premultiply(Q2.setFromAxisAngle(A, -q.k * 0.35));
      }
      q.h.quaternion.slerp(Q, na);
      q.n.rotation.x += (buig - q.n.rotation.x) * na;
    });
    // de kan hangt in zijn rechterhand tot hij hem neerzet
    const { kan, straal, kop } = d;
    if (draagt && !(man.doet === 'zet' && man.k > 0.7)) {
      this.g.updateMatrixWorld(true);
      A.set(0, -this.L2, 0).applyMatrix4(arm[1].n.matrixWorld).applyMatrix4(this.terug);
      kan.visible = true;
      // de tuit wijst naar het kopje
      kan.rotation.set(0, Math.atan2(-(kr - A.z), kl - A.x), 0, 'YXZ');
      kan.rotation.z = -kant;
      kan.position.copy(A).add(B.set(0.102, -0.1, 0).applyQuaternion(kan.quaternion));
      this.los = kan.position.clone();
    } else {
      const op = S.bord > 0;
      kan.visible = op || man.doet === 'loop' || S.fase === 'sta';
      if (op) kan.position.lerp(A.set(TAFEL.kan[0], y, TAFEL.kan[1]), na);
      else kan.position.set(6.12, 0.93, 0.74);
      kan.rotation.set(0, op ? 0.6 : Math.PI, 0);
    }
    straal.visible = man.doet === 'schenkt' && kant > 0.8;
    if (straal.visible) {
      B.set(0.137, 0.178, 0).applyQuaternion(kan.quaternion).add(kan.position);
      const onder = kop.position.y + 0.02;
      straal.position.copy(B);
      straal.scale.set(0.0035, Math.max(0.01, B.y - onder), 0.0035);
    }
    // het bord ligt in zijn linkerhand tot het op tafel staat
    if (!S.bord && draagt) {
      this.g.updateMatrixWorld(true);
      A.set(0, -this.L2, 0).applyMatrix4(arm[0].n.matrixWorld).applyMatrix4(this.terug);
      for (const n of ['bord', 'gebak0', 'gebak1', 'gebak2']) {
        d[n].visible = true;
        d[n].position.copy(A).add(B.set(0.06 * c, 0.025, -0.06 * s));
      }
    }
  }
  /** vlak voor het tekenen: waar is het oog, in maten van het huisje */
  bij(p) {
    this.oog.copy(p).applyMatrix4(this.terug);
    this.g.updateMatrixWorld(true);
  }
}
