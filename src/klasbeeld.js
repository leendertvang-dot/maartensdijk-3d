// Het klaslokaal in beeld: zon door de ramen aan het plein, lampen aan het plafond, het digibord, de vissen en de wereldbol.
// De vormen staan in klasvorm.js, wat er gebeurt in klas.js; tekenen gaat via Motor.zaal.
import * as T from 'three';
import { KOP, LICHT } from './glsl.js';
import { AANTAL, BEL, BOL, BORD, DEUR, MAAT, SPUL, TAFEL, TAFELS } from './klas.js';
import { aarde, bord, doek, letters, tekeningen } from './klasplaat.js';
import {
  glasbak,
  handbel,
  K,
  KLOK,
  LAMPEN,
  LETTER,
  lokaal,
  RAMEN,
  TEKEN,
  vis,
  voer,
  WATER,
  wereldbol,
} from './klasvorm.js';

const f = (q) => (q < 0 ? `(${q.toFixed(3)})` : q.toFixed(3)),
  { diep: D, links: A, rechts: B, hoog: H } = MAAT,
  GATEN = [...RAMEN, [-MAAT.deur, MAAT.deur, 0.24, MAAT.deurhoog - 0.17]],
  VAKKEN = [...Object.values(SPUL), ...TAFELS.map(([l, r]) => [l, l + TAFEL.breed, r, r + TAFEL.met])];

const LICHTIN = `
  uniform mat4 uHuis;
  uniform vec3 uOogK,uZonK;
  float inraam(vec2 q,vec4 r,float w){
    vec2 a=smoothstep(vec2(-w),vec2(w),q-r.xz)*smoothstep(vec2(-w),vec2(w),r.yw-q);
    // de stijl in het midden, en bij een raam ook de regel bovenin
    float m=smoothstep(.034-w,.034+w,abs(q.x-(r.x+r.y)*.5));
    if(r.z>.5)m*=smoothstep(.034-w,.034+w,abs(q.y-r.w+.465));
    return a.x*a.y*m;
  }
  float zonin(vec3 p){
    if(uZonK.x>-.01)return 0.;
    float t=-(p.x+.1)/uZonK.x,w=.006+t*.006;
    vec2 q=p.zy+uZonK.zy*t;
    return (1.-.95*uRegen)*min(1.,${GATEN.map((g) => `inraam(q,vec4(${g.map(f)}),w)`).join('+')});
  }
  float vak(vec2 p,vec4 v,float w){
    vec2 q=abs(p-vec2(v.x+v.y,v.z+v.w)*.5)-vec2(v.y-v.x,v.w-v.z)*.5;
    return 1.-smoothstep(-w*.6,w,length(max(q,0.))+min(max(q.x,q.y),0.));
  }
  const vec3 ZONLICHT=vec3(17.,13.8,9.9);
  vec3 klaslicht(vec3 p,vec3 n,vec3 V,vec3 k,float glans,float ruw,float ao){
    vec3 R=reflect(-V,n),L=mix(vec3(.86,.83,.77),vec3(.80,.82,.83),n.y*.5+.5)*.66,W=vec3(0.);
    // daglicht door de ramen en de deur
    ${GATEN.map(
      ([a, b, y0, y1]) => `{
      vec3 d=vec3(-.1,clamp(p.y,${f(y0 + 0.4)},${f(y1 - 0.4)}),clamp(p.z,${f(a + 0.3)},${f(b - 0.3)}))-p;
      float q=dot(d,d)+.7;
      d/=sqrt(q);
      vec3 c=vec3(2.0,2.12,2.25)*${f(((b - a) * (y1 - y0)) / 2.6)}/q*max(-d.x,0.);
      L+=c*max(dot(n,d)*.75+.25,0.);
      W+=c*pow(max(dot(R,d),0.),ruw*.4)*1.5;
    }`,
    ).join('\n    ')}
    for(int i=0;i<8;i++){
      vec2 m=vec2(i<4?${f(LAMPEN[0][0])}:${f(LAMPEN[4][0])},i%4==0?${f(LAMPEN[0][1])}:i%4==1?${f(LAMPEN[1][1])}:i%4==2?${f(LAMPEN[2][1])}:${f(LAMPEN[3][1])});
      vec3 d=vec3(clamp(p.x,m.x-.55,m.x+.55),${f(H - 0.02)},clamp(p.z,m.y-.25,m.y+.25))-p;
      float q=dot(d,d)+.25;
      d/=sqrt(q);
      vec3 c=vec3(1.25,1.20,1.10)/q*max(d.y,0.);
      L+=c*max(dot(n,d)*.85+.15,0.);
      W+=c*pow(max(dot(R,d),0.),ruw)*2.;
    }
    // in de hoeken en onder de tafels komt minder licht
    vec3 e=vec3(min(p.x+.05,${f(D)}-p.x),min(p.y,${f(H)}-p.y),min(p.z-${f(A)},${f(B)}-p.z)),an=abs(n);
    vec3 s=mix(vec3(.66),vec3(1.),smoothstep(vec3(0.),vec3(.5),e));
    ao*=mix(s.x,1.,an.x)*mix(s.y,1.,an.y)*mix(s.z,1.,an.z);
    float laag=(1.-smoothstep(0.,.6,p.y))*step(.5,n.y);
    if(laag>0.){${VAKKEN.map((v) => `ao*=1.-.42*laag*vak(p.xz,vec4(${v.map(f)}),.3);`).join('')}}
    float zon=max(dot(n,uZonK),0.);
    if(zon>0.)zon*=zonin(p+n*.004);
    vec3 c=k*(L*ao+ZONLICHT*zon)+W*glans*ao+glans*ZONLICHT*zon*pow(max(dot(R,uZonK),0.),ruw);
    c+=k*vec3(.20,.165,.12)*ao; // wat de zonnige vloer terugkaatst
    return c+L*glans*pow(1.-max(dot(n,V),0.),4.)*.3*ao;
  }
  vec4 uit(vec3 c){return vec4(afwerking(c*.36),236./255.);}
`;
const vert =
  KOP +
  `
    in vec3 position,a_n;
    in float a_k;
    uniform mat4 modelMatrix,viewMatrix,projectionMatrix,uHuis;
    uniform vec2 uZwem;
    out vec3 vL,vN,vE;
    flat out int vK;
    void main(){
      vec3 p=position;
      // de staart van een vis zwaait
      p.z+=uZwem.x*smoothstep(.01,-.05,p.x)*sin(uZwem.y+p.x*30.);
      vec4 w=modelMatrix*vec4(p,1.);
      vL=(uHuis*w).xyz;
      vN=mat3(uHuis)*(mat3(modelMatrix)*a_n);
      vE=position;
      vK=int(a_k+.5);
      gl_Position=projectionMatrix*(viewMatrix*w);
    }
  `;
const frag =
  KOP +
  LICHT +
  LICHTIN +
  `
    in vec3 vL,vN,vE;
    flat in int vK;
    uniform sampler2D tBord,tLetter,tTeken,tAarde;
    uniform vec2 uUur;
    uniform float uNr;
    out vec4 o;
    float h1(float a){return fract(sin(a*91.7)*43758.5);}
    float naad(float a,float w){
      float f=fwidth(a),d=abs(fract(a)-.5)-.5+w;
      return smoothstep(-f,f,d)*clamp(1.6-f*3.,0.,1.);
    }
    vec3 lijnkleur(vec3 c){return c*c*(.3*c+.7);} // van schermkleur naar licht
    // het plein: een strook gras, tegels, bomen en lucht
    vec3 buitenbeeld(vec3 d){
      vec3 w=normalize(transpose(mat3(uHuis))*d);
      float az=atan(w.z,w.x),r=texture(tRuis,vec2(az*1.7,.31)).r*.65+texture(tRuis,vec2(az*7.,.7+w.y)).r*.35;
      vec3 c=hem(lucht(normalize(vec3(w.x,max(w.y,.015),w.z)),1.5));
      vec3 boom=afwerking(mix(vec3(.10,.15,.04),vec3(.42,.52,.17),smoothstep(.3,.7,texture(tRuis,vec2(az*6.,w.y*6.)).r)));
      c=mix(c,boom,smoothstep(.01,-.01,w.y-.02-.24*r*r));
      if(w.y<-.004){
        float ver=1.6/-w.y;
        vec2 g=uOogK.xz+d.xz*(1.6/max(-d.y,.004));
        float s=texture(tRuis,g*.35).r,t=smoothstep(-2.6,-2.7,g.x);
        float vlek=smoothstep(.42,.60,texture(tRuis,g*.045+.2).r);
        vec3 tegel=vec3(.52,.53,.54)*(.75+.4*s)*mix(.55,1.,vlek)*(1.-.35*max(naad(g.x*2.,.02),naad(g.y*2.,.02))*smoothstep(14.,3.,ver));
        vec3 gras=vec3(.34,.52,.13)*(.6+.8*s);
        c=afwerking(mix(gras,tegel,max(t,step(abs(g.y),1.2)))*.9);
      }
      return c;
    }
    void main(){
      vec3 n=normalize(vN),V=normalize(uOogK-vL);
      if(dot(n,V)<0.)n=-n;
      vec3 p=vL,k=vec3(.7),an=abs(n);
      float glans=0.,ruw=40.,ao=1.;
      vec2 m=an.x>.6?p.zy:an.z>.6?p.xy:p.xz;
      float fijn=texture(tRuis,m*2.3).r,grof=texture(tRuis,m*.23).r;
      if(vK==${K.GLAS}){
        float fr=pow(1.-max(dot(n,V),0.),5.);
        o=vec4(mix(buitenbeeld(-V),vec3(.70,.69,.66),.03+.3*fr),236./255.);
        return;
      }
      if(vK==${K.LAMP}){o=vec4(afwerking(vec3(2.4,2.3,2.1)),236./255.);return;}
      if(vK==${K.BORD}){
        vec2 u=vec2((p.x-${f(BORD[0])})/${f(BORD[1] - BORD[0])},(p.y-${f(BORD[2])})/${f(BORD[3] - BORD[2])});
        vec3 c=lijnkleur(texture(tBord,u).rgb)*1.3;
        c+=pow(max(dot(reflect(-V,n),normalize(vec3(-.8,.1,.5))),0.),30.)*.12;
        o=vec4(afwerking(c),236./255.);
        return;
      }
      if(vK==${K.MUUR}){
        // boven gebroken wit, op de korte wand bij het bord een kleur
        k=vec3(.80,.78,.72)*(.95+.06*grof+.04*fijn);
        if(an.z>.6&&p.z<0.)k=vec3(.42,.60,.62)*(.95+.06*grof+.04*fijn);
      } else if(vK==${K.VLOER}){
        // linoleum met een fijne vlam
        float a=texture(tRuis,p.xz*vec2(.9,.35)).r,b=texture(tRuis,p.xz*vec2(3.1,1.3)+.4).r;
        k=mix(vec3(.30,.36,.38),vec3(.44,.49,.49),a*.6+b*.5)*(.92+.12*grof);
        k*=1.-.25*naad(p.x/2.,.0012);
        glans=.09;ruw=30.;
      } else if(vK==${K.PLAFOND}){
        k=vec3(.80,.79,.75)*(.94+.1*step(.52,texture(tRuis,p.xz*5.).r));
        vec2 g=p.xz/vec2(.6,.6)+vec2(.02,.0);
        k*=1.-.35*max(naad(g.x,.012),naad(g.y,.012));
      } else if(vK==${K.KOZIJN}){k=vec3(.065,.085,.10);glans=.08;}
      else if(vK==${K.WIT}){k=vec3(.80,.80,.78);glans=.07;ruw=60.;}
      else if(vK==${K.HOUT}){
        float a=texture(tRuis,vec2(m.x*.35,m.y*4.)+p.y).r,b=texture(tRuis,vec2(m.x*1.1,m.y*13.)).r;
        k=vec3(.60,.42,.24)*(.74+.30*a+.18*b);glans=.07;ruw=46.;
      } else if(vK==${K.STAAL}){k=vec3(.36,.37,.38);glans=.45;ruw=40.;}
      else if(vK==${K.LETTERS})k=lijnkleur(texture(tLetter,vec2((p.x-${f(LETTER[0])})/${f(LETTER[1] - LETTER[0])},(p.y-${f(LETTER[2])})/${f(LETTER[3] - LETTER[2])})).rgb)*.85;
      else if(vK==${K.TEKENING}){
        float i=floor((p.z-${f(TEKEN.r0 - 0.05)})/${f(TEKEN.stap)}),j=step(${f(TEKEN.y[1] - 0.02)},p.y);
        vec2 u=vec2((p.z-${f(TEKEN.r0)}-i*${f(TEKEN.stap)})/${f(TEKEN.breed)},(p.y-mix(${f(TEKEN.y[0])},${f(TEKEN.y[1])},j))/${f(TEKEN.hoog)});
        float s=mod(i*3.+j*5.,8.);
        u=clamp(u,.004,.996);
        // om en om een andere tekening, met een andere tint papier
        k=lijnkleur(textureGrad(tTeken,vec2((mod(s,4.)+u.x)*.25,(1.-floor(s/4.)+u.y)*.5),dFdx(p.zy)*vec2(.42,1.1),dFdy(p.zy)*vec2(.42,1.1)).rgb)*.82;
        k*=mix(vec3(1.),vec3(.98,.94,.82)+.08*h1(i+j*7.),.7);
      } else if(vK==${K.PRIK}){k=vec3(.46,.31,.17)*(.7+.6*texture(tRuis,m*9.).r);}
      else if(vK==${K.BOEK}){
        float b=h1(floor(p.x*3.)+floor(p.z*41.)*3.+floor(p.y*2.3)*7.+floor(p.x*29.)*step(p.x,8.)),y=fract(p.y*2.3);
        k=b<.17?vec3(.46,.07,.05):b<.34?vec3(.06,.18,.36):b<.5?vec3(.10,.30,.13):b<.66?vec3(.72,.50,.09):b<.82?vec3(.72,.70,.64):vec3(.35,.12,.34);
        k*=.85+.25*fijn;glans=.03;
      } else if(vK==${K.KLOK}){
        vec2 q=p.xy-vec2(${KLOK.map(f)});
        float r=length(q),a=atan(q.x,q.y),u=abs(fract(a/6.28318*12.+.5)-.5)/12.*6.28318*r;
        k=vec3(.86,.86,.84);
        if(r>.115&&r<.142&&u<.0045)k=vec3(.02);
        vec2 g=vec2(sin(uUur.x),cos(uUur.x)),l=vec2(sin(uUur.y),cos(uUur.y));
        float d=min(length(q-g*clamp(dot(q,g),0.,.080))-.0060,length(q-l*clamp(dot(q,l),0.,.125))-.0042);
        k=mix(vec3(.02),k,smoothstep(0.,.002+fwidth(r),d));
      } else if(vK==${K.ZWART}){k=vec3(.025)*(.8+.5*fijn);glans=.05;}
      else if(vK==${K.GOUD}){k=vec3(.62,.40,.12);glans=.7;ruw=34.;}
      else if(vK==${K.ZAND})k=vec3(.58,.46,.28)*(.6+.8*texture(tRuis,p.xz*31.).r);
      else if(vK==${K.PLANT}){k=mix(vec3(.05,.15,.035),vec3(.17,.32,.08),fijn);glans=.05;}
      else if(vK==${K.POT})k=vec3(.50,.23,.13)*(.85+.3*fijn);
      else if(vK==${K.BOL}){
        vec3 q=normalize(vE);
        float u=atan(q.z,-q.x)/6.28318+.5;
        vec2 g=vec2(fwidth(u)<.4?dFdx(u):0.,dFdx(q.y)*.32),h=vec2(fwidth(u)<.4?dFdy(u):0.,dFdy(q.y)*.32);
        k=lijnkleur(textureGrad(tAarde,vec2(1.-u,asin(clamp(q.y,-1.,1.))/3.14159+.5),g,h).rgb)*.9;
        glans=.05;ruw=70.;
      } else if(vK==${K.KLEED}){
        float r=length(p.xz-vec2(1.5,7.45)),i=floor(r/.19);
        k=i<1.?vec3(.62,.42,.08):i<2.?vec3(.14,.34,.30):i<3.?vec3(.66,.62,.52):i<4.?vec3(.48,.12,.07):vec3(.10,.20,.32);
        k*=.65+.6*texture(tRuis,p.xz*11.).r;
      } else if(vK==${K.VISJE}){
        float s=fract((uNr+.5)/3.);
        k=s<.33?vec3(.80,.16,.012):s<.66?vec3(.82,.50,.03):vec3(.50,.05,.03);
        k=mix(k,vec3(.80,.76,.66),(1.-smoothstep(-.016,-.004,vE.y))*.45+step(.72,fract(vE.x*38.))*.35*step(.5,s));
        glans=.05;
      } else if(vK==${K.VOER})k=vec3(.42,.20,.07);
      else if(vK>=${K.KLEUR}){
        int i=vK-${K.KLEUR};
        k=i==0?vec3(.045,.20,.46):i==1?vec3(.72,.40,.035):i==2?vec3(.56,.055,.035):i==3?vec3(.085,.34,.12):i==4?vec3(.42,.44,.46):vec3(.055,.10,.14);
        k*=.92+.14*fijn;glans=.07;ruw=30.;
      }
      vec3 c=klaslicht(p,n,V,k,glans,ruw,ao);
      // de lamp in de kap boven het aquarium
      if(p.x>${f(WATER[0] - 0.02)}&&p.x<${f(WATER[1] + 0.02)}&&p.z>${f(WATER[4] - 0.004)}&&p.y>${f(WATER[2])}&&p.y<${f(WATER[3] + 0.05)})
        c+=k*vec3(1.7,2.0,2.1)*(.35+.65*max(n.y,0.)+(vK<${K.KLEUR}&&vK!=${K.VISJE}?.3:0.));
      o=uit(c);
    }
  `;
const waterFrag =
  KOP +
  LICHT +
  LICHTIN +
  `
    in vec3 vL,vN,vE;
    flat in int vK;
    out vec4 o;
    void main(){
      vec3 n=normalize(vN),V=normalize(uOogK-vL);
      if(dot(n,V)<0.)n=-n;
      float r=texture(tRuis,vL.xz*3.+uTijd*.03).r;
      float fr=.04+.96*pow(1.-max(dot(n,V),0.),5.);
      vec3 c=mix(vec3(.10,.42,.46)*(.8+.4*r),vec3(1.3),fr);
      o=vec4(afwerking(c*.6),n.y>.6?.12+.5*fr:.08+.5*fr);
    }
  `;

export class Klasbeeld {
  /** klas = wat er gebeurt, uit klas.js */
  constructor(M, klas) {
    this.W = klas;
    this.tijd = 0;
    this.oog = new T.Vector3();
    const [a, b] = DEUR.u,
      g = (this.g = new T.Group()),
      sc = (this.sc = new T.Scene());
    g.matrixAutoUpdate = false;
    g.matrix.set(a, 0, -b, DEUR.x, 0, 1, 0, 0, b, 0, a, DEUR.z, 0, 0, 0, 1);
    sc.matrixWorldAutoUpdate = false;
    sc.add(g);
    this.terug = g.matrix.clone().invert();
    const plaat = (c) => {
        const q = new T.CanvasTexture(c);
        q.anisotropy = 8;
        q.generateMipmaps = true;
        q.minFilter = T.LinearMipmapLinearFilter;
        return q;
      },
      les = (this.doek = doek(1024, 548));
    this.plaat = plaat(les);
    this.uur = { value: new T.Vector2() };
    const U = {
        ...M.U,
        uHuis: { value: this.terug },
        uOogK: { value: this.oog },
        uZonK: { value: M.U.uZon.value.clone().transformDirection(this.terug) },
        tBord: { value: this.plaat },
        tLetter: { value: plaat(letters()) },
        tTeken: { value: plaat(tekeningen()) },
        tAarde: { value: plaat(aarde()) },
        uUur: this.uur,
        uZwem: { value: new T.Vector2() },
        uNr: { value: 0 },
      },
      mat = (x = {}, fs = frag, meer = {}) =>
        new T.RawShaderMaterial({
          glslVersion: T.GLSL3,
          side: T.DoubleSide,
          vertexShader: vert,
          fragmentShader: fs,
          uniforms: { ...U, ...x },
          ...meer,
        }),
      vast = mat();
    this.driehoeken = 0;
    const erbij = (vorm, m, ouder = g) => {
      const q = new T.Mesh(vorm, m);
      q.frustumCulled = false;
      ouder.add(q);
      this.driehoeken += vorm.index.count / 3;
      return q;
    };
    erbij(lokaal().klaar(), vast);
    this.bel = erbij(handbel().klaar(), vast);
    this.bel.position.set(BEL[0], 0.74, BEL[1]);
    // de as van de wereldbol staat scheef
    const as = new T.Group();
    as.position.set(BOL[0], 1.1, BOL[1]);
    as.rotation.z = -0.41;
    g.add(as);
    this.bol = erbij(wereldbol().klaar(), vast, as);
    const v = vis().klaar();
    this.vissen = Array.from({ length: 6 }, (_, i) => {
      const zwem = { value: new T.Vector2(0.007, 0) },
        q = erbij(v, mat({ uZwem: zwem, uNr: { value: i } }));
      q.scale.setScalar(0.85 + 0.12 * (i % 4));
      return { q, zwem, i, f: i * 2.1, x: 0, z: 0, op: 0 };
    });
    this.voer = erbij(voer().klaar(), vast);
    this.voer.scale.set(0.34, 1, 0.22);
    erbij(
      glasbak().klaar(),
      mat({}, waterFrag, {
        side: T.FrontSide,
        transparent: true,
        depthWrite: false,
        blending: T.CustomBlending,
        blendSrc: T.SrcAlphaFactor,
        blendDst: T.OneMinusSrcAlphaFactor,
        blendSrcAlpha: T.ZeroFactor,
        blendDstAlpha: T.OneFactor,
      }),
    ).renderOrder = 5;
    this.bordBij();
    // het lettertype kan later binnenkomen dan het bord
    document.fonts?.ready.then(() => this.bordBij());
  }
  /** het digibord opnieuw tekenen, na elke verandering in de les */
  bordBij() {
    bord(this.doek, this.W.les, AANTAL, this.W.best);
    this.plaat.needsUpdate = true;
  }
  tik(dt) {
    this.tijd += dt;
    const { W, tijd: t } = this,
      nu = new Date(),
      m = nu.getMinutes() + nu.getSeconds() / 60;
    this.uur.value.set((((nu.getHours() % 12) + m / 60) / 12) * 2 * Math.PI, (m / 60) * 2 * Math.PI);
    this.bol.rotation.y = W.hoek;
    // de bel komt van tafel en zwaait uit
    const h = Math.min(1, W.bel / 0.4, (2.2 - W.bel) / 0.25) * (W.bel > 0 ? 1 : 0);
    this.bel.position.y = 0.74 + 0.28 * h;
    this.bel.rotation.z = 0.75 * h * Math.sin(W.bel * 15);
    // vissen zwemmen hun rondjes, en komen naar boven als er voer is
    const [x0, x1, y0, y1, z0, z1] = WATER;
    for (const v of this.vissen) {
      v.op += ((W.voer > 0.5 ? 1 : 0) - v.op) * Math.min(1, dt * (0.9 + 0.25 * v.i));
      v.f += dt * (0.32 + 0.05 * (v.i % 3)) * (1 + v.op * 1.4);
      const wijd = 1 - 0.55 * v.op,
        x = (x0 + x1) / 2 + Math.cos(v.f) * 0.4 * wijd,
        z = (z0 + z1) / 2 + Math.sin(v.f * (v.i % 2 ? 1 : -1)) * (0.07 + 0.05 * wijd),
        y = y0 + 0.09 + v.i * 0.042 + 0.012 * Math.sin(v.f * 2.3 + v.i),
        dx = x - v.x,
        dz = z - v.z;
      v.q.position.set(x, y + (y1 - 0.045 - (v.i % 3) * 0.02 - y) * v.op, z);
      if (Math.hypot(dx, dz) > 1e-6) v.q.rotation.y = Math.atan2(-dz, dx);
      v.zwem.value.y = t * (7 + 8 * v.op) + v.i;
      v.x = x;
      v.z = z;
    }
    const op = W.voer / 14; // het voer zakt langzaam en raakt op
    this.voer.visible = W.voer > 0;
    this.voer.position.set((x0 + x1) / 2, y1 - 0.02 - 0.16 * (1 - op) ** 1.5, (z0 + z1) / 2);
    this.voer.scale.y = 0.2 + 1.2 * (1 - op);
  }
  /** vlak voor het tekenen: waar is het oog, in maten van het lokaal */
  bij(p) {
    this.oog.copy(p).applyMatrix4(this.terug);
    this.g.updateMatrixWorld(true);
  }
}
