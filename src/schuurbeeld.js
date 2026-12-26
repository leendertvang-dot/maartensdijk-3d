// De groene schuur van binnen in beeld: zon door de lichtplaten, stof in de lucht, koeien aan het voerhek en de balen die
// je zelf hebt gebracht. De vormen staan in schuurvorm.js, wat er gebeurt in schuur.js; tekenen gaat via Motor.zaal.
import * as T from 'three';
import { KOP, LICHT } from './glsl.js';
import { DEUR, HEK, MAAT, SPUL } from './schuur.js';
import { hooirug, K, PLAAT, POES, poes, schil3d } from './schuurvorm.js';

const f = (q) => q.toFixed(3),
  S = (MAAT.nok - MAAT.goot) / MAAT.half,
  HOOI = 0.625; // straal van een baal

const LICHTIN = `
  uniform mat4 uHuis;
  uniform vec3 uOogK,uZonK;
  float plaat(vec2 q,float w){
    // zit dit punt van het dak in een lichtplaat; w = hoe zacht de rand is
    float i=clamp(floor((q.x-${f(PLAAT.l0)})/${f(PLAAT.stap)}+.5),0.,4.);
    float l=abs(q.x-${f(PLAAT.l0)}-i*${f(PLAAT.stap)}),r=min(abs(abs(q.y)-${f(PLAAT.banen[0])}),abs(abs(q.y)-${f(PLAAT.banen[1])}));
    return smoothstep(w,-w,l-${f(PLAAT.half)})*smoothstep(w,-w,r-${f(PLAAT.breed)});
  }
  float zonin(vec3 p){
    // door het dak: de dichtstbijzijnde van de twee schuine vlakken
    vec2 n=vec2(uZonK.y+${f(S)}*uZonK.z,uZonK.y-${f(S)}*uZonK.z),h=vec2(${f(MAAT.nok)}-p.y)-vec2(${f(S)},-${f(S)})*p.z;
    vec2 t2=mix(vec2(1e3),h/n,step(1e-4,n));
    float t=max(min(t2.x,t2.y),0.);
    vec3 q=p+uZonK*t;
    float a=plaat(q.xz,.03+t*.012)*step(abs(q.z),${f(MAAT.half)});
    // en door de open deur
    if(uZonK.x<-.01){
      float d=-p.x/uZonK.x;
      vec3 e=p+uZonK*d;
      a+=smoothstep(.03,-.03,abs(e.z)-${f(MAAT.deur)})*smoothstep(.03,-.03,e.y-${f(MAAT.deurhoog)});
    }
    return min(a,1.)*(1.-.95*uRegen);
  }
  float vak(vec2 p,vec4 v,float w){
    vec2 q=abs(p-vec2(v.x+v.y,v.z+v.w)*.5)-vec2(v.y-v.x,v.w-v.z)*.5;
    return 1.-smoothstep(-w*.6,w,length(max(q,0.))+min(max(q.x,q.y),0.));
  }
  const vec3 ZONLICHT=vec3(19.,15.6,11.2);
  vec3 schuurlicht(vec3 p,vec3 n,vec3 V,vec3 k,float glans,float ruw,float ao){
    vec3 R=reflect(-V,n),L=mix(vec3(.27,.235,.18),vec3(.33,.35,.36),n.y*.5+.5),W=vec3(0.);
    // het hemellicht uit twintig lichtplaten, per baan als een lange lamp
    for(int i=0;i<4;i++){
      float r=(i<2?-1.:1.)*(i%2==0?${f(PLAAT.banen[0])}:${f(PLAAT.banen[1])}),y=${f(MAAT.nok)}-${f(S)}*abs(r);
      float m=${f(PLAAT.l0)}+clamp(floor((p.x-${f(PLAAT.l0)})/${f(PLAAT.stap)}+.5),0.,4.)*${f(PLAAT.stap)};
      vec3 d=vec3(clamp(p.x,m-.6,m+.6),y,r)-p;
      float q=dot(d,d)+.6;
      d/=sqrt(q);
      vec3 c=vec3(3.0,3.15,3.3)/q;
      L+=c*max(dot(n,d)*.75+.25,0.)+vec3(.052)*max(dot(n,normalize(vec3(0.,y,r)-vec3(0.,p.yz)))*.6+.4,0.);
      W+=c*pow(max(dot(R,d),0.),ruw*.4);
    }
    // de open deur
    {
      vec3 d=vec3(-.1,1.7,clamp(p.z,-1.6,1.6))-p;
      float q=dot(d,d)+.8;
      d/=sqrt(q);
      vec3 c=vec3(10.5,11.,11.4)/q*max(-d.x,0.);
      L+=c*max(dot(n,d)*.75+.25,0.);
      W+=c*pow(max(dot(R,d),0.),ruw*.4)*1.4;
    }
    // drie lampen aan de nok
    for(int i=0;i<3;i++){
      vec3 d=vec3(6.4+float(i)*5.9,4.75,0.)-p;
      float q=dot(d,d)+.4;
      d/=sqrt(q);
      vec3 c=vec3(5.4,4.1,2.5)/q*smoothstep(-.1,.35,d.y);
      L+=c*max(dot(n,d)*.85+.15,0.);
      W+=c*pow(max(dot(R,d),0.),ruw);
    }
    // onderin, in de hoeken en onder de spullen komt minder licht
    float laag=1.-smoothstep(0.,.7,p.y);
    ao*=mix(1.,mix(.6,1.,smoothstep(0.,.9,${f(MAAT.half)}-abs(p.z))),1.-abs(n.z)*.7);
    ao*=mix(.66,1.,smoothstep(0.,.5,p.y+max(n.y,0.)*.7));
    ${Object.values(SPUL)
      .map((v) => `ao*=1.-.55*laag*step(.5,n.y)*vak(p.xz,vec4(${v.map(f)}),.35);`)
      .join('\n    ')}
    float zon=max(dot(n,uZonK),0.);
    if(zon>0.)zon*=zonin(p+n*.01);
    vec3 c=k*(L*ao+ZONLICHT*zon)+W*glans*ao+glans*ZONLICHT*zon*pow(max(dot(R,uZonK),0.),ruw);
    return c+L*glans*pow(1.-max(dot(n,V),0.),4.)*.25*ao;
  }
  // stof in de lucht: waar de zon door de platen valt zie je banen licht
  vec3 stof(vec3 c,vec3 p){
    vec3 d=p-uOogK;
    float l=length(d),s=0.,j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    for(int i=0;i<14;i++){
      vec3 q=uOogK+d*(float(i)+j)/14.;
      s+=zonin(q)*(.55+.9*texture(tRuis,q.xz*.09+vec2(q.y*.13-uTijd*.006,uTijd*.004)).r);
    }
    s*=l/14.;
    float m=pow(max(dot(d/l,uZonK),0.),3.);
    return c*exp(-l*.004)+vec3(1.,.86,.62)*s*(.022+.10*m)+vec3(.0045,.0043,.0038)*l;
  }
  vec4 uit(vec3 c,vec3 p){
    return vec4(afwerking(stof(c,p)*.40),236./255.);
  }
`;
const vert = (inn, uit, extra, plek = 'position', norm = 'a_n') =>
  KOP +
  `
    in vec3 position;${inn}
    uniform mat4 modelMatrix,viewMatrix,projectionMatrix,uHuis;
    out vec3 vL,vN;${uit}
    void main(){
      vec3 p=${plek},n=${norm};
      ${extra}
      vec4 w=modelMatrix*vec4(p,1.);
      vL=(uHuis*w).xyz;
      vN=mat3(uHuis)*(mat3(modelMatrix)*n);
      gl_Position=projectionMatrix*(viewMatrix*w);
    }
  `;
const schuurFrag =
  KOP +
  LICHT +
  LICHTIN +
  `
    in vec3 vL,vN,vE;
    flat in int vK;
    out vec4 o;
    float h1(float a){return fract(sin(a*91.7)*43758.5);}
    float naad(float a,float w){
      float f=fwidth(a),d=abs(fract(a)-.5)-.5+w;
      return smoothstep(-f,f,d)*clamp(1.6-f*3.,0.,1.);
    }
    // halmen: plukken stro, elk een eigen kant op en een beetje krom, vijf lagen over elkaar
    float halm(vec2 p){
      float a=0.;
      for(int i=0;i<5;i++){
        float e=float(i);
        vec2 q=p*(1.5+.17*e)+vec2(e*3.71,e*1.93),c=floor(q),u=fract(q)-.5;
        float w=h1(c.x*1.7+c.y*5.3+e*9.1),g=w*6.283+u.x*.7,r=1.-smoothstep(.22,.52,length(u));
        u=mat2(cos(g),sin(g),-sin(g),cos(g))*u;
        a=max(a,(texture(tRuis,vec2(u.x*.22+w,u.y*2.6+w*3.)).r*.85+w*.12)*r);
      }
      return a;
    }
    // buiten voor de deur: straatje, groen en lucht
    vec3 buitenbeeld(vec3 d){
      vec3 w=normalize(transpose(mat3(uHuis))*d);
      float az=atan(w.z,w.x),r=texture(tRuis,vec2(az*1.7,.31)).r*.65+texture(tRuis,vec2(az*7.,.7+w.y)).r*.35;
      vec3 c=hem(lucht(normalize(vec3(w.x,max(w.y,.015),w.z)),1.5));
      vec3 boom=afwerking(mix(vec3(.06,.10,.02),vec3(.27,.36,.10),smoothstep(.3,.7,texture(tRuis,vec2(az*5.,w.y*5.)).r)));
      c=mix(c,boom,smoothstep(.01,-.01,w.y-.06-.16*r));
      if(w.y<-.005){
        float ver=1.6/-w.y;
        vec2 g=w.xz*ver;
        float s=texture(tRuis,g*.35).r;
        vec3 q=ver<9.?vec3(.78,.50,.40)*(.7+.5*s)*(1.-.3*max(naad(g.x*4.8,.04),naad(g.y*9.6,.05))*smoothstep(8.,2.,ver)):vec3(.58,.76,.24)*(.7+.6*s);
        c=afwerking(q*.55);
      }
      return c;
    }
    void main(){
      vec3 n=normalize(vN),V=normalize(uOogK-vL);
      if(dot(n,V)<0.)n=-n;
      vec3 p=vL,k=vec3(.5),an=abs(n);
      float glans=0.,ruw=30.,ao=1.;
      vec2 m=an.x>.6?p.zy:an.z>.6?p.xy:p.xz;
      float vuil=texture(tRuis,m*.21).r,fijn=texture(tRuis,m*2.3).r;
      if(vK==${K.BUITEN}){
        o=vec4(mix(buitenbeeld(-V),vec3(1.,.97,.9),.04),236./255.);
        return;
      }
      if(vK==${K.LICHT}||vK==${K.LAMP}){
        o=vec4(afwerking(vec3(3.2,2.6,1.75)),236./255.);
        return;
      }
      if(vK==${K.VLOER}){
        k=vec3(.33,.315,.285)*(.62+.5*vuil+.28*fijn);
        // voegen tussen de platen beton, en overal wat stro
        k*=1.-.5*max(naad(p.x/4.1,.0022),naad(p.z/3.65+.5,.0025));
        float dik=smoothstep(3.8,0.,abs(p.z+2.6))*.9+smoothstep(2.6,0.,abs(p.x-12.)+max(3.2-p.z,0.))*.7+.16;
        float h=halm(p.xz*1.4),t=texture(tRuis,p.xz*.33).r;
        k=mix(k,vec3(.50,.36,.135)*(.45+.9*h),smoothstep(.80-.30*dik*t*1.6,.90-.26*dik*t*1.6,h)*.85);
        glans=.035;ruw=14.;
      } else if(vK==${K.STRO}){
        float h=halm(p.xz*1.7),g=halm(p.zx*.9+3.);
        k=mix(vec3(.20,.125,.045),vec3(.62,.45,.18),smoothstep(.38,.92,h*.7+g*.35))*(.62+.6*vuil);
        k=mix(k,vec3(.10,.07,.035),smoothstep(.60,.78,texture(tRuis,p.xz*.16+.3).r)*.55);
        ao=.55+.6*smoothstep(.45,.85,h);
      } else if(vK==${K.HOOI}){
        float h=halm(p.xz*2.1+p.y);
        k=mix(vec3(.16,.145,.045),vec3(.46,.42,.16),smoothstep(.4,.95,h))*(.75+.5*fijn);
        ao=.5+.5*smoothstep(0.,.22,p.y);
      } else if(vK==${K.WAND}||vK==${K.DAK}){
        // golfplaat: schuin licht over de ribbels, met schroeven op de regels
        float dakje=vK==${K.DAK}?1.:0.,u=(vK==${K.DAK}||an.z>.6?p.x:p.z)*(vK==${K.DAK}?5.6:4.4),q=fract(u)-.5;
        if(dakje>.5){
          float a=plaat(p.xz,.01);
          if(a>.01){
            float w=.72+.28*sin(u*6.283);
            vec3 c=mix(vec3(1.35,1.42,1.45),vec3(2.4,2.25,1.9),pow(max(dot(-V,uZonK),0.),4.))*w*(.75+.4*vuil);
            o=vec4(afwerking(stof(c,p)*.62),236./255.);
            return;
          }
        }
        float z=clamp(1.5-fwidth(u)*2.5,0.,1.),hel=dakje>.5?cos(u*6.283)*.5:(smoothstep(.06,.14,abs(q)-.16)-smoothstep(.26,.34,abs(q)))*sign(q)*.9;
        n=normalize(n+vec3(an.x>.6?0.:1.,0.,an.x>.6?1.:0.)*hel*z*.6);
        k=dakje>.5?vec3(.40,.405,.40):vec3(.42,.44,.41);
        k*=(.68+.42*vuil+.12*fijn)*(1.-.35*z*smoothstep(.10,.0,abs(abs(q)-.24)));
        // roest en stof onderaan
        k=mix(k,vec3(.26,.17,.10),smoothstep(.62,.80,texture(tRuis,vec2(m.x*.9,m.y*.14)).r)*.35);
        glans=.05;ruw=16.;
      } else if(vK==${K.BETON}){
        k=vec3(.36,.345,.31)*(.62+.45*vuil+.25*fijn)*mix(.62,1.,smoothstep(0.,.8,p.y+vuil*.4));
        k*=1.-.4*naad((an.x>.6?p.z:p.x)/2.45,.003);
      } else if(vK==${K.STAAL}){
        k=vec3(.085,.115,.10)*(.8+.4*fijn);
        k=mix(k,vec3(.19,.085,.04),smoothstep(.62,.72,texture(tRuis,p.xy*.7+p.z).r)*(.35+.5*smoothstep(1.2,0.,p.y)));
        glans=.10;ruw=22.;
      } else if(vK==${K.HOUT}){
        vec2 u=an.y>.6?p.xz:p.xy+p.z;
        float a=texture(tRuis,vec2(u.x*.14,u.y*3.1+p.z*2.)).r;
        k=vec3(.33,.215,.115)*(.55+.5*a+.3*fijn);
        glans=.02;
      } else if(vK==${K.ROOD}){k=vec3(.42,.030,.022)*(.8+.35*fijn);glans=.14;ruw=36.;}
      else if(vK==${K.ZWART}){k=vec3(.022)*(.7+.6*fijn);glans=.06;}
      else if(vK==${K.ZAK}){
        k=vec3(.56,.49,.37)*(.8+.3*fijn)*(.93+.07*sin((p.x+p.z)*420.)*clamp(1.-fwidth(p.x+p.z)*200.,0.,1.));
        if(abs(p.x-1.42)<.07||abs(p.x-2.18)<.07)k=vec3(.10,.21,.12);
        ao=.75+.25*smoothstep(.0,.25,fract((p.y-.1)/.17));
      } else if(vK==${K.GALVA}){k=vec3(.37,.38,.385)*(.72+.45*texture(tRuis,(m+p.xz)*3.).r);glans=.34;ruw=26.;}
      else if(vK==${K.BLIK}){k=vec3(.68,.67,.62)*(.75+.3*vuil+.1*fijn);glans=.04;}
      else if(vK==${K.DEUR}){k=vec3(.035,.13,.065)*(.72+.45*vuil)*(1.-.45*naad(p.z*6.2,.045));glans=.05;}
      else if(vK==${K.WATER}){n=normalize(n+vec3(texture(tRuis,p.xz*2.+uTijd*.05).r-.5,0.,texture(tRuis,p.zx*2.-uTijd*.04).r-.5)*.12);k=vec3(.035,.045,.04);glans=1.1;ruw=120.;}
      else if(vK==${K.POES}){
        // cyperse poes: strepen, met een lichte snuit
        float s=smoothstep(.35,.65,.5+.5*sin(vE.x*150.+sin(vE.z*30.)*1.6+texture(tRuis,vE.xz*3.).r*9.));
        k=mix(vec3(.30,.185,.095),vec3(.105,.065,.038),s)*(.75+.5*texture(tRuis,vE.xz*22.+vE.y*9.).r);
        k=mix(k,vec3(.62,.55,.46),smoothstep(-.20,-.235,vE.x));
      } else if(vK==${K.OOG})k=vec3(.03,.02,.02);
      o=uit(schuurlicht(p,n,V,k,glans,ruw,ao),p);
    }
  `;
const koeFrag =
  KOP +
  LICHT +
  LICHTIN +
  `
    in vec3 vL,vN,vK;
    in vec2 vU;
    uniform float uVlek;
    out vec4 o;
    void main(){
      vec3 N=normalize(vN),V=normalize(uOogK-vL),p=vL;
      if(dot(N,V)<0.)N=-N;
      float h1=texture(tRuis,p.xy*vec2(1.9,.6)+p.zz*.7).r-.5,h2=texture(tRuis,(p.zy+p.xx)*4.7).r-.5,h3=texture(tRuis,vec2(p.x*1.3+p.z,p.y*.5)*19.).r-.5;
      // elke koe haar eigen vlekken
      float w=vK.r-.5+h1*.05+h2*.02+uVlek*(texture(tRuis,vec2(p.x+p.z*1.2,p.y)*.36+uVlek*7.).r-.5),b=max(fwidth(vK.r)*.8,.012);
      vec3 wit=vec3(.66,.61,.53)*(1.+h1*.16+h3*.16),kl=mix(vec3(.018,.015,.013),vec3(.125,.044,.021),vU.y)*(1.+h1*.7+h2*.6+h3*.7);
      vec3 a=mix(wit,kl,smoothstep(-b,b,w));
      a=mix(a,vec3(.50,.31,.25),vK.b);
      a=mix(a,vec3(.030,.025,.022),smoothstep(.35,.65,vU.x));
      a=mix(a,a*vec3(.62,.48,.34),smoothstep(.75,.2,p.y)*.6); // modder aan de poten
      o=uit(schuurlicht(p,N,V,a,.03,11.,vK.g),p);
    }
  `;
const baalFrag =
  KOP +
  LICHT +
  LICHTIN +
  `
    in vec3 vL,vN;
    in vec2 vU;
    flat in float vS;
    uniform sampler2D tZij,tPlat;
    uniform vec2 uBaal;
    out vec4 o;
    void main(){
      vec3 N=normalize(vN),V=normalize(uOogK-vL);
      vec3 a=vS>.5&&vS<1.5?texture(tPlat,vU).rgb:texture(tZij,vU,vS>1.5?3.:0.).rgb;
      float l=dot(a,vec3(.3,.6,.1));
      if(vS>1.5)a=mix(a*2.3,vec3(.42,.35,.19),.35);
      vec3 stro=l*vec3(2.05,1.42,.50)+a*vec3(.20,.16,.06);
      a=mix(a*vec3(1.08,1.04,.92),stro,uBaal.x)*(.88+.24*uBaal.y);
      // waar balen elkaar raken is het donker
      float ao=.55+.45*smoothstep(-.6,.7,N.y);
      if(vS<.5)ao*=.80+.20*smoothstep(.0,.05,min(vU.y,1.-vU.y));
      o=uit(schuurlicht(vL,N,V,a,.012,9.,ao),vL);
    }
  `;

export class Schuurbeeld {
  /** schuur = wat er gebeurt, balen = Balen uit balen.js, of niets als die niet geladen zijn */
  constructor(M, schuur, balen) {
    this.S = schuur;
    this.balen = balen;
    this.tijd = 0;
    this.oog = new T.Vector3();
    const [a, b] = DEUR.u,
      { g, sc } = { g: new T.Group(), sc: new T.Scene() };
    this.g = g;
    this.sc = sc;
    g.matrixAutoUpdate = false;
    g.matrix.set(a, 0, -b, DEUR.x, 0, 1, 0, 0, b, 0, a, DEUR.z, 0, 0, 0, 1);
    sc.matrixWorldAutoUpdate = false;
    sc.add(g);
    this.terug = g.matrix.clone().invert();
    const zon = M.U.uZon.value.clone().transformDirection(this.terug),
      U = { ...M.U, uHuis: { value: this.terug }, uOogK: { value: this.oog }, uZonK: { value: zon } },
      mat = (v, frag, x) =>
        new T.RawShaderMaterial({
          glslVersion: T.GLSL3,
          side: T.DoubleSide,
          vertexShader: v,
          fragmentShader: frag,
          uniforms: { ...U, ...x },
        });
    this.driehoeken = 0;
    this.erbij = (vorm, m) => {
      const q = new T.Mesh(vorm, m);
      q.frustumCulled = false;
      g.add(q);
      this.driehoeken += vorm.index.count / 3;
      return q;
    };
    const vast = mat(
      vert('in vec3 a_n;in float a_k;', 'flat out int vK;out vec3 vE;', 'vK=int(a_k+.5);vE=p;'),
      schuurFrag,
    );
    this.erbij(schil3d().klaar(), vast);
    this.hooi = this.erbij(hooirug().klaar(), vast);
    this.poes = this.erbij(poes().klaar(), vast);
    this.poes.position.set(POES[0] - 0.02, 2 * HOOI - 0.015, POES[1]);
    this.poes.rotation.y = 0.5;
    this.maakKoeien(M, mat);
    if (balen?.beeld) this.maakBalen(mat);
  }
  maakKoeien(M, mat) {
    this.koeien = this.S.koeien.map((k, i) => {
      const vorm = M.D.geo[`koe${k.soort}_0`],
        nek = { value: 0 },
        kauw = { value: 0 },
        q = this.erbij(
          vorm,
          mat(
            vert(
              'in vec2 a_u;in vec4 a_n,a_k;uniform float uNek,uKauw;',
              'out vec3 vK;out vec2 vU;',
              `
                // de nek buigt vanaf de schoft; het hoofd gaat naar het voer op de grond
                float b=smoothstep(.52,1.0,p.x)*smoothstep(.55,.9,p.y),h=uNek*b;
                vec2 s=vec2(.58,1.10),r=p.xy-s;
                float c=cos(h),t=sin(h);
                p.xy=s+vec2(c*r.x+t*r.y,-t*r.x+c*r.y);
                n.xy=vec2(c*n.x+t*n.y,-t*n.x+c*n.y);
                p.z+=uKauw*b*.02;
                vK=a_k.rgb;vU=a_u;
              `,
              'position*.001',
              'a_n.xyz',
            ),
            koeFrag,
            { uNek: nek, uKauw: kauw, uVlek: { value: 0.25 + 0.13 * ((i * 5) % 6) } },
          ),
        );
      q.rotation.y = -Math.PI / 2 + (((i * 7) % 5) - 2) * 0.035; // met haar kop naar het gangpad
      return { q, nek, kauw, k, i, om: q.rotation.y };
    });
  }
  /** balen in rijen van drie hoog tegen de rechterwand; de achterste zijn er altijd, wat jij brengt komt ervoor te liggen */
  maakBalen(mat) {
    const bron = this.balen.beeld,
      [vol, half] = bron.L.map((l) => l.g),
      { tZij, tPlat } = bron.L[0].o.material.uniforms,
      kaal = (g) => {
        const q = new T.BufferGeometry();
        for (const n of ['position', 'normal', 'uv', 'a_s']) q.setAttribute(n, g.getAttribute(n));
        q.setIndex(g.index);
        return q;
      },
      G = [kaal(vol), kaal(half)],
      v = vert(
        'in vec3 normal;in vec2 uv;in float a_s;',
        'out vec2 vU;flat out float vS;',
        'vU=uv;vS=a_s;',
        'position',
        'normal',
      );
    this.stapel = [];
    const erbij = (l, y, r, dichtbij, stro) => {
      const i = this.stapel.length,
        q = this.erbij(
          G[dichtbij ? 0 : 1],
          mat(v, baalFrag, { tZij, tPlat, uBaal: { value: new T.Vector2(stro, (i * 0.618) % 1) } }),
        );
      q.position.set(l, y, r);
      q.rotation.set((i * 2.4) % 6.28, 0, 0);
      // de as van de rol wijst naar binnen, dan zie je vanaf het gangpad de zijkant
      this.stapel.push(q);
      return q;
    };
    // de as (x van de baal) ligt langs het gangpad; per rij drie onder, twee erop en een bovenop
    const rij = (l, stro) => {
      for (const [r, h] of [
        [3.75, 0],
        [5.02, 0],
        [6.29, 0],
        [4.39, 1],
        [5.66, 1],
        [5.02, 2],
      ])
        erbij(l, HOOI + h * 1.085, r, l < 14, stro);
    };
    erbij(12.8, HOOI, 3.75, 1, 1);
    this.gebracht = [];
    for (let i = 0; i < 6; i++) rij(23.9 - i * 1.26, i % 2);
    this.vasteBalen = this.stapel.length;
    // ruimte vooraan voor wat er uit het land komt
    for (const l of [16.2, 14.9])
      for (const [r, h] of [
        [3.75, 0],
        [5.02, 0],
        [6.29, 0],
        [4.39, 1],
        [5.66, 1],
        [5.02, 2],
      ])
        this.gebracht.push(erbij(l, HOOI + h * 1.085, r, 1, 0));
  }
  tik(dt) {
    this.tijd += dt;
    const { S: W, tijd: t } = this;
    this.hooi.visible = W.voer > 0.01;
    this.hooi.scale.y = 0.15 + 0.85 * Math.sqrt(W.voer);
    // de poes ademt, en spint als je haar aait
    this.poes.scale.y = 1 + 0.022 * Math.sin(t * 1.7) + (W.poes > 0 ? 0.008 * Math.sin(t * 60) : 0);
    for (const { q, nek, kauw, k, i, om } of this.koeien) {
      const z = k.eet * k.eet * (3 - 2 * k.eet);
      nek.value =
        0.96 * z + 0.05 * Math.sin(t * 0.8 + i * 2) + (z > 0.9 ? 0.05 * Math.sin(t * 2.3 + i) : 0) - (k.aai ? 0.12 : 0);
      kauw.value = Math.sin(t * 5.2 + i * 1.7) * (0.4 + 0.6 * z);
      q.position.set(k.l, 0.1, HEK.r - 1.5 + 0.76 * z);
      q.rotation.y = om + 0.03 * Math.sin(t * 0.37 + i * 1.9) * (1 - z);
    }
    if (this.gebracht) {
      const n = this.balen.binnen;
      this.gebracht.forEach((q, i) => (q.visible = i < n));
    }
  }
  /** vlak voor het tekenen: waar is het oog, in maten van de schuur */
  bij(p) {
    this.oog.copy(p).applyMatrix4(this.terug);
    this.g.updateMatrixWorld(true);
  }
}
