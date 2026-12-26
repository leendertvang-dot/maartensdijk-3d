// De brandweerkazerne in beeld: lampen, zwaailichten, vuur dat de hal verlicht, water, stoom, rook en een vloer die nat wordt.
// De vormen staan in brandweervorm.js, wat er gebeurt in brandweer.js; tekenen gaat via Motor.zaal.
import * as T from 'three';
import { KOP, LICHT } from './glsl.js';
import { DEUR, HUIS, MAAT, POMP, RAMEN, SPUL } from './brandweer.js';
import { K, kazerne, LAMPEN, pijp, slangdeel } from './brandweervorm.js';

const f = (q) => (q < 0 ? `(${q.toFixed(3)})` : q.toFixed(3)),
  { diep: D, half: H, goot: GO, nok: NO } = MAAT,
  [W0, W1, WC, WD] = SPUL.wagen,
  WM = (WC + WD) / 2,
  VELLEN = 420, // zoveel druppels, spatten en wolkjes tegelijk
  DELEN = 26, // stukken van de slang
  ZWAAI = [W0 + 0.77, 2.96];

const GLSL = `
  uniform mat4 uHuis;
  uniform vec3 uOogK;
  uniform float uVuur[6],uNat,uZwaai,uKlok;
  float vak(vec2 p,vec4 v,float w){
    vec2 q=abs(p-vec2(v.x+v.y,v.z+v.w)*.5)-vec2(v.y-v.x,v.w-v.z)*.5;
    return 1.-smoothstep(-w*.6,w,length(max(q,0.))+min(max(q.x,q.y),0.));
  }
  vec3 raam(int i){return vec3(${f(HUIS.l - 0.25)},i%2==0?${f(RAMEN[0][1])}:${f(RAMEN[1][1])},${f(RAMEN[0][0])}+float(i/2)*${f(RAMEN[2][0] - RAMEN[0][0])});}
  vec3 hallicht(vec3 p,vec3 n,vec3 V,vec3 k,float glans,float ruw,float ao){
    vec3 R=reflect(-V,n),L=mix(vec3(.30,.28,.26),vec3(.44,.46,.48),n.y*.5+.5),W=vec3(0.);
    for(int i=0;i<6;i++){
      float l=i<2?${f(LAMPEN.l[0])}:i<4?${f(LAMPEN.l[1])}:${f(LAMPEN.l[2])};
      vec3 d=vec3(clamp(p.x,l-.7,l+.7),${f(LAMPEN.y)},i%2==0?${f(LAMPEN.r[0])}:${f(LAMPEN.r[1])})-p;
      float q=dot(d,d)+.25,s=inversesqrt(q);
      d*=s;
      vec3 c=vec3(6.4,6.2,5.7)*s*s*(.25+.75*max(d.y,0.));
      L+=c*max(dot(n,d)*.85+.15,0.);
      W+=c*pow(max(dot(R,d),0.),ruw)*2.4;
    }
    // daglicht door de lichtstraten in het dak
    L+=vec3(.42,.47,.54)*max(n.y*.8+.2,0.)*smoothstep(${f(H + 1)},1.,abs(p.z));
    vec3 e=vec3(min(p.x+.05,${f(D)}-p.x),p.y,${f(H)}-abs(p.z)),an=abs(n);
    vec3 s=mix(vec3(.55),vec3(1.),smoothstep(vec3(0.),vec3(.9),e));
    ao*=mix(s.x,1.,an.x)*mix(s.y,1.,an.y)*mix(s.z,1.,an.z);
    if(p.y<.4&&n.y>.5){
      ${Object.values(SPUL)
        .map((v) => `ao*=1.-.55*vak(p.xz,vec4(${v.map(f)}),.45);`)
        .join('\n      ')}
    }
    // het vuur flakkert door de hele hal
    for(int i=0;i<6;i++){
      if(uVuur[i]<=0.)continue;
      vec3 d=raam(i)-p;
      float q=dot(d,d)+.3;
      d/=sqrt(q);
      float a=uVuur[i]*(.8+.35*sin(uKlok*(9.+float(i))+float(i)*2.)*sin(uKlok*5.3+float(i)));
      vec3 c=vec3(9.,3.1,.55)*a/q*(p.x>${f(HUIS.l + 0.09)}?.5:.035+smoothstep(.15,1.6,${f(HUIS.l)}-p.x));
      L+=c*max(dot(n,d)*.8+.2,0.);
      W+=c*pow(max(dot(R,d),0.),ruw)*1.6;
    }
    // twee zwaailichten op de wagen
    if(uZwaai>0.)for(int i=0;i<2;i++){
      vec3 d=vec3(${f(ZWAAI[0])},${f(ZWAAI[1])},${f(WM)}+(i==0?-.8:.8))-p;
      float q=dot(d,d)+.4,a=uKlok*(i==0?7.6:-7.1);
      d/=sqrt(q);
      vec2 h=normalize(d.xz+1e-4);
      float b=pow(max(dot(h,vec2(cos(a),sin(a))),0.),7.);
      vec3 c=vec3(.25,1.6,13.)*(b*1.5+.05)/(q*.35+1.);
      L+=c*max(dot(n,d)*.8+.2,0.);
      W+=c*pow(max(dot(R,d),0.),ruw);
    }
    vec3 c=k*L*ao+W*glans*ao;
    return c+L*glans*pow(1.-max(dot(n,V),0.),4.)*.35*ao;
  }
  vec4 uit(vec3 c){return vec4(afwerking(c*.34),236./255.);}
`;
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
  `;
const frag =
  KOP +
  LICHT +
  GLSL +
  `
    in vec3 vL,vN,vE;
    flat in int vK;
    uniform float uLos;
    out vec4 o;
    float naad(float a,float w){
      float f=fwidth(a),d=abs(fract(a)-.5)-.5+w;
      return smoothstep(-f,f,d)*clamp(1.6-f*3.,0.,1.);
    }
    vec3 spiegel(vec3 p,vec3 R){
      // wat er ongeveer in lak en water spiegelt: wand, dak met lichtstraten, lampen en vuur
      float y=clamp(p.y+R.y*4.,0.,8.);
      vec3 c=mix(vec3(.40,.37,.33),vec3(.62,.60,.56),smoothstep(0.,3.,y));
      c=mix(c,vec3(1.5,1.6,1.75),smoothstep(.55,.75,R.y)*.8);
      if(R.y>.02){
        vec3 s=p+R*((${f(LAMPEN.y)}-p.y)/R.y);
        float l=0.;
        for(int i=0;i<3;i++){
          float a=i==0?${f(LAMPEN.l[0])}:i==1?${f(LAMPEN.l[1])}:${f(LAMPEN.l[2])};
          l+=smoothstep(.85,.55,abs(s.x-a))*smoothstep(.22,.05,abs(abs(s.z)-${f(LAMPEN.r[1])}));
        }
        if(p.y<${f(LAMPEN.y)})c+=vec3(5.5,5.3,4.9)*l;
      }
      if(R.x>.02&&p.x<${f(HUIS.l)}){
        vec3 s=p+R*((${f(HUIS.l)}-p.x)/R.x);
        for(int i=0;i<6;i++){
          vec3 q=raam(i)-s;
          c+=vec3(8.,2.5,.4)*uVuur[i]*smoothstep(.75,.25,length(q.yz));
        }
      }
      return c;
    }
    void main(){
      vec3 n=normalize(vN),V=normalize(uOogK-vL);
      if(dot(n,V)<0.)n=-n;
      vec3 p=vL,k=vec3(.7),an=abs(n);
      float glans=0.,ruw=40.,ao=1.,lak=0.;
      vec2 m=an.x>.6?p.zy:an.z>.6?p.xy:p.xz;
      float fijn=texture(tRuis,m*2.3).r,grof=texture(tRuis,m*.17).r;
      if(vK==${K.LAMP}){o=vec4(afwerking(vec3(3.,2.95,2.75)),236./255.);return;}
      if(vK==${K.LICHTSTRAAT}){
        // melkglas met spijlen
        float q=an.x>.6?0.:max(naad(p.x/1.0,.02),naad(p.y/1.3,.015));
        o=vec4(afwerking(mix(vec3(1.15,1.28,1.42)*(.85+.3*grof),vec3(.20),q*.8)),236./255.);
        return;
      }
      if(vK==${K.VLOER}){
        // beton met plasjes, gele lijnen om de wagen en zwarte bandensporen
        k=vec3(.245,.24,.23)*(.78+.34*grof+.12*fijn);
        k*=1.-.35*max(naad(p.x/4.+.02,.0012),naad(p.z/3.67+.5,.0012));
        vec2 q=abs(p.xz-vec2(${f((W0 + W1) / 2)},${f(WM)}))-vec2(${f((W1 - W0) / 2 + 0.55)},${f((WD - WC) / 2 + 0.38)});
        float r=max(q.x,q.y),w=fwidth(r)+.003;
        float geel=smoothstep(.05+w,.05-w,abs(r))*smoothstep(.35,.42,texture(tRuis,p.xz*.9).r+.12);
        k=mix(k,vec3(.60,.40,.02)*(.8+.3*fijn),geel);
        float band=smoothstep(.16,.10,abs(abs(p.z-${f(WM)})-1.05))*smoothstep(3.6,.4,p.x)*texture(tRuis,p.xz*vec2(.4,3.)).r;
        k*=1.-.6*band;
        // nat: voor het huis het eerst, en in de kuiltjes
        float dicht=smoothstep(7.5,2.,length((p.xz-vec2(${f(HUIS.l - 1)},-2.))*vec2(1.,.8)));
        float nat=smoothstep(.62,.40,texture(tRuis,p.xz*.13+.37).r*.75+fijn*.12-uNat*1.1*dicht+.16)*smoothstep(0.,.12,uNat)*dicht;
        k*=1.-.45*max(nat,dicht*min(uNat*3.,1.)*.7);
        glans=.03;ruw=14.;
        float t=uKlok*3.;
        n=normalize(n+vec3(texture(tRuis,p.xz*.6+t*.01).r-.5,0.,texture(tRuis,p.zx*.6-t*.012).r-.5)*.05*nat);
        float fr=(.03+.8*pow(1.-max(dot(n,V),0.),5.))*mix(.22,1.,nat);
        o=uit(hallicht(p,n,V,k,glans+.08*nat,mix(ruw,120.,nat),1.)*(1.-fr*.6)+fr*spiegel(p,reflect(-V,n)));
        return;
      }
      if(vK==${K.WAND}){
        // geschilderde baksteen, onderin rood
        vec2 b=vec2(m.x/.22,m.y/.0625);
        b.x+=.5*mod(floor(b.y),2.);
        float vo=max(naad(b.x,.03),naad(b.y,.09));
        k=mix(vec3(.66,.63,.56),vec3(.36,.055,.035),step(p.y,1.25))*(.86+.16*grof+.08*fijn);
        k=mix(k,vec3(.80),smoothstep(.012,.0,abs(p.y-1.28)-.03));
        k*=(1.-.22*vo)*(.95+.08*texture(tRuis,floor(b)*.137).r);
        glans=.012;
      } else if(vK==${K.DAK}){
        k=vec3(.50,.37,.22)*(.72+.35*texture(tRuis,vec2(p.x*.25,p.y*2.1)).r);
        k*=1.-.45*naad(p.y/.16,.04);
      } else if(vK==${K.DEUR}){
        k=vec3(.68,.69,.68)*(.93+.08*grof);glans=.05;
      } else if(vK==${K.STAAL}){k=vec3(.33,.335,.34)*(.85+.25*fijn);glans=.18;ruw=26.;}
      else if(vK==${K.HOUT}){
        float a=texture(tRuis,vec2(m.x*.6,m.y*3.4)+p.x*.2).r;
        k=vec3(.44,.28,.14)*(.68+.5*a);glans=.025;
      } else if(vK==${K.ROOD}){
        k=vec3(.52,.018,.014);lak=1.;
        if(p.x>${f(W0 - 0.2)}&&p.x<${f(W1 + 0.2)}&&p.z>${f(WC - 0.2)}&&p.z<${f(WD + 0.2)}&&an.y<.5){
          // witte band en schuine gele strepen
          float w=fwidth(p.y)+.002,h=smoothstep(.055+w,.055-w,abs(p.y-1.22));
          k=mix(k,vec3(.75,.76,.74),h);
          float s=smoothstep(.10+w,.10-w,abs(p.y-.86)),u=an.z>.5?p.x:p.z;
          k=mix(k,mix(vec3(.72,.62,.03),vec3(.50,.02,.015),smoothstep(-.04,.04,abs(fract((u-p.y)/.34)-.5)-.25)),s*step(${f(W0 + 0.02)},p.x));
        }
      } else if(vK==${K.RUIT}){k=vec3(.012,.016,.018);lak=1.6;}
      else if(vK==${K.LUIK}){
        float q=p.y/.052;
        k=vec3(.46,.47,.48)*(.74+.30*abs(fract(q)-.5)*2.);glans=.22;ruw=20.;
        if(an.z>.5)n=normalize(n+vec3(0.,(fract(q)-.5)*.7,0.));
      } else if(vK==${K.RUBBER}){k=vec3(.020)*(.8+.5*fijn);glans=.02;ruw=10.;}
      else if(vK==${K.CHROOM}){k=vec3(.44,.45,.46);glans=.45;ruw=50.;lak=.7;}
      else if(vK==${K.BLAUW}){
        float a=uKlok*(p.z>${f(WM)}?-7.1:7.6);
        vec3 d=normalize(V+1e-3);
        float b=pow(max(dot(normalize(d.xz),-vec2(cos(a),sin(a))),0.),10.)*uZwaai+.25*uZwaai;
        o=uit(vec3(.02,.09,.50)*hallicht(p,n,V,vec3(1.),.1,40.,1.)+vec3(.7,2.8,18.)*b);
        return;
      } else if(vK==${K.HUIS}){
        // geverfd staal, boven de ramen zwart van het roet
        k=vec3(.42,.40,.36)*(.80+.26*grof+.10*fijn);
        k*=1.-.35*naad(p.z/.3,.06);
        float r=0.;
        for(int i=0;i<6;i++){
          vec3 q=p-raam(i);
          q.y-=.55;
          r=max(r,smoothstep(1.15,.15,length(q.yz*vec2(.75,1.)))*(.6+.6*texture(tRuis,q.yz*.5).r));
        }
        k=mix(k,vec3(.022),clamp(r,0.,.94));
        k*=1.-.35*min(uNat*4.,1.)*smoothstep(.3,.6,texture(tRuis,vec2(p.z*1.7,p.y*.15)).r);
        glans=.04+.10*min(uNat*4.,1.);
      } else if(vK==${K.ROET}){k=vec3(.020,.018,.016)*(.7+.7*fijn);}
      else if(vK==${K.SLANG}){
        vec2 q=uLos>.5?vE.xy*vec2(1.,3.):m;
        k=vec3(.56,.50,.36)*(.78+.30*texture(tRuis,q*7.).r);glans=.012;
      } else if(vK==${K.PAK}){
        // donkerblauwe stof met een gele en een zilveren band
        k=vec3(.026,.032,.055)*(.75+.6*fijn);
        float y=uLos>.5?length(vE-vec3(.24,-.34,.42))*2.2:p.y,b=min(abs(y-1.08),abs(y-1.36));
        if(uLos>.5)b=min(abs(length(vE.xy)-.20),9.);
        k=mix(k,vec3(.52,.66,.03),smoothstep(.034,.028,b));
        k=mix(k,vec3(.70),smoothstep(.014,.010,b));
      } else if(vK==${K.HELM}){k=vec3(.62,.60,.50);lak=.6;glans=.1;}
      else if(vK==${K.ZWART}){k=vec3(.020)*(.8+.5*fijn);glans=.05;ruw=16.;}
      else if(vK==${K.KOPLAMP}){k=vec3(.75);lak=1.;glans=.4;}
      else if(vK==${K.ACHTER}){k=vec3(.42,.02,.01);lak=.6;}
      else if(vK==${K.GEEL}){k=vec3(.68,.48,.02);glans=.06;}
      else if(vK==${K.METER}){
        // een wijzer op een witte plaat; de druk staat hoog als de pomp loopt
        vec2 q=vec2(p.x-${f(W0 + 2.77)},p.y-1.98);
        q.x-=.31*floor(q.x/.31+.5);
        float a=atan(q.y,q.x),r=length(q),w=fwidth(r)+.0015;
        k=mix(vec3(.74),vec3(.02),smoothstep(.074-w,.074,r)*smoothstep(.092+w,.092,r)*step(.42,fract(a*3.82))*step(.7,abs(a+1.57)));
        vec2 e=vec2(cos(2.4-uZwaai*1.5),sin(2.4-uZwaai*1.5));
        k=mix(k,vec3(.55,.02,.01),smoothstep(.005+w,.005,abs(dot(q,vec2(-e.y,e.x))))*step(0.,dot(q,e))*step(r,.08));
        k=mix(k,vec3(.02),smoothstep(.013+w,.013,r));
        glans=.1;
      } else if(vK==${K.KNOP}){k=vec3(.62,.05,.015);glans=.10;}
      vec3 c=hallicht(p,n,V,k,glans+.05*lak,ruw,ao);
      if(lak>0.){
        float fr=(.035+.75*pow(1.-max(dot(n,V),0.),5.))*lak;
        c=c*(1.-fr*.5)+fr*spiegel(p,reflect(-V,n));
      }
      o=uit(c);
    }
  `;
// vlammen: vlakken in en voor elk raam
const vuurVert =
  KOP +
  `
    in vec3 position;
    in vec3 a_v;
    uniform mat4 modelMatrix,viewMatrix,projectionMatrix;
    uniform float uVuur[6];
    out vec2 vU;
    flat out float vF,vNr;
    void main(){
      int i=int(a_v.z+.5);
      vU=a_v.xy;vNr=a_v.z;vF=uVuur[i%6];
      gl_Position=projectionMatrix*(viewMatrix*(modelMatrix*vec4(position,1.)));
    }
  `;
const vuurFrag =
  KOP +
  LICHT +
  `
    in vec2 vU;
    flat in float vF,vNr;
    uniform float uKlok;
    out vec4 o;
    void main(){
      if(vF<=0.)discard;
      float t=uKlok,h=vU.y,x=vU.x;
      vec2 q=vec2(x*.32+vNr*.37,h*.30-t*.42);
      float a=texture(tRuis,q).r,b=texture(tRuis,q*2.3+vec2(a*.12,-t*.25)).r;
      x+=(a-.5)*.75*h;
      float hoog=.35+.75*vF,breed=(1.-pow(clamp(h/hoog,0.,1.),1.6))*(.55+.45*vF);
      float s=(a*.62+b*.5-.52)*1.7+breed-abs(x)*.95-h*.25;
      float w=smoothstep(.10,.55,s)*smoothstep(0.,.06,h)*smoothstep(1.,.86,abs(vU.x))*smoothstep(1.,.85,h);
      vec3 c=mix(vec3(.85,.05,.002),vec3(2.7,.62,.02),smoothstep(.15,.75,s));
      c=mix(c,vec3(4.2,2.3,.42),smoothstep(.75,1.35,s));
      o=vec4(afwerking(c*.42)*w,w*.9);
    }
  `;
// druppels, spatten, stoom en rook: vlakjes die naar je toe staan
const velVert =
  KOP +
  `
    in vec3 position;
    in vec4 a_v;
    uniform mat4 modelMatrix,viewMatrix,projectionMatrix;
    out vec4 vU;
    void main(){vU=a_v;gl_Position=projectionMatrix*(viewMatrix*(modelMatrix*vec4(position,1.)));}
  `;
const velFrag =
  KOP +
  LICHT +
  `
    in vec4 vU;
    out vec4 o;
    void main(){
      float r=length(vU.xy),a;
      vec3 c;
      if(vU.z<.5){a=smoothstep(1.,.2,abs(vU.x))*smoothstep(1.,.4,abs(vU.y))*.55;c=vec3(.86,.93,1.);}
      else{
        float q=texture(tRuis,vU.xy*.16+vU.w*3.7).r;
        a=smoothstep(1.,.1,r+(q-.5)*.9);
        c=vU.z<1.5?vec3(.90,.92,.94):vec3(.075,.070,.066);
      }
      a*=vU.w;
      if(a<.004)discard;
      o=vec4(c*a,a);
    }
  `;

const A = new T.Vector3(),
  B = new T.Vector3(),
  C = new T.Vector3(),
  X = new T.Vector3(1, 0, 0);

export class Brandweerbeeld {
  /** W = wat er gebeurt, uit brandweer.js; S = de speler, voor de slang in je handen */
  constructor(M, W, S) {
    this.W = W;
    this.S = S;
    this.oog = new T.Vector3();
    const [a, b] = DEUR.u,
      g = (this.g = new T.Group()),
      sc = (this.sc = new T.Scene());
    g.matrixAutoUpdate = false;
    g.matrix.set(a, 0, -b, DEUR.x, 0, 1, 0, 0, b, 0, a, DEUR.z, 0, 0, 0, 1);
    sc.matrixWorldAutoUpdate = false;
    sc.add(g);
    this.terug = g.matrix.clone().invert();
    this.eigen = {
      uHuis: { value: this.terug },
      uOogK: { value: this.oog },
      uVuur: { value: RAMEN.map(() => 0) },
      uNat: { value: 0 },
      uZwaai: { value: 0 },
      uKlok: { value: 0 },
    };
    const mat = (vertexShader, fragmentShader, uLos, los) =>
        new T.RawShaderMaterial({
          glslVersion: T.GLSL3,
          side: T.DoubleSide,
          vertexShader,
          fragmentShader,
          uniforms: { ...M.U, ...this.eigen, uLos: { value: uLos } },
          // de alfa van het beeld blijft staan: daar zit in wat er beweegt
          ...(los && {
            transparent: true,
            depthWrite: false,
            blending: T.CustomBlending,
            blendSrc: T.OneFactor,
            blendDst: T.OneMinusSrcAlphaFactor,
            blendSrcAlpha: T.ZeroFactor,
            blendDstAlpha: T.OneFactor,
          }),
        }),
      vast = mat(vert, frag, 0),
      los = mat(vert, frag, 1);
    this.driehoeken = 0;
    const erbij = (vorm, m, orde = 0) => {
      const q = new T.Mesh(vorm, m);
      q.frustumCulled = false;
      q.renderOrder = orde;
      g.add(q);
      this.driehoeken += vorm.index.count / 3;
      return q;
    };
    erbij(kazerne().klaar(), vast);
    this.pijp = erbij(pijp().klaar(), los);
    this.pijp.matrixAutoUpdate = false;
    const deel = slangdeel().klaar();
    this.slang = Array.from({ length: DELEN }, () => erbij(deel, los));
    erbij(this.vlammen(), mat(vuurVert, vuurFrag, 0, true), 1);
    this.vel = erbij(this.vellen(), mat(velVert, velFrag, 0, true), 2);
    this.wolken = [];
    this.rook = 0;
  }
  /** per raam een vlam erachter en een die eruit slaat */
  vlammen() {
    const p = [],
      v = [],
      ix = [];
    for (const [diepte, breed, onder, hoog, bij] of [
      [0.45, 0.62, 0, 1.35, 0],
      [0.22, 0.56, 0.02, 1.5, 6],
      [-0.07, 0.48, 0.25, 1.75, 12],
    ])
      RAMEN.forEach(([r, y], i) => {
        const n = p.length / 3;
        for (const [a, b] of [
          [-1, 0],
          [1, 0],
          [1, 1],
          [-1, 1],
        ]) {
          p.push(HUIS.l + diepte, y - HUIS.raam + onder + b * hoog, r + a * breed);
          v.push(a, b, i + bij);
        }
        ix.push(n, n + 1, n + 2, n, n + 2, n + 3);
      });
    return new T.BufferGeometry()
      .setAttribute('position', new T.Float32BufferAttribute(p, 3))
      .setAttribute('a_v', new T.Float32BufferAttribute(v, 3))
      .setIndex(ix);
  }
  vellen() {
    const g = new T.BufferGeometry(),
      ix = [];
    for (let i = 0; i < VELLEN; i++) ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
    for (const [naam, n] of [
      ['position', 3],
      ['a_v', 4],
    ])
      g.setAttribute(naam, new T.BufferAttribute(new Float32Array(VELLEN * 4 * n), n).setUsage(T.DynamicDrawUsage));
    return g.setIndex(ix);
  }
  /** stoom waar het water het vuur raakt */
  stoom(l, y, r) {
    this.wolk(
      1,
      [l - 0.1, y, r],
      [-0.5 - Math.random() * 0.4, 0.8 + Math.random() * 0.5, (Math.random() - 0.5) * 0.6],
      1.5,
      0.3,
    );
  }
  wolk(soort, p, v, duur, sterk) {
    if (this.wolken.length < 130) this.wolken.push({ soort, p, v, duur, sterk, t: 0, m: 0.16 + Math.random() * 0.1 });
  }
  tik(dt) {
    const { W, eigen } = this;
    eigen.uKlok.value = (eigen.uKlok.value + dt) % 600;
    W.vuur.forEach((v, i) => {
      const u = eigen.uVuur.value;
      u[i] += (v.k - u[i]) * (1 - Math.exp(-dt * 7));
      if (!v.k && u[i] < 0.02) u[i] = 0;
    });
    eigen.uNat.value = W.nat;
    eigen.uZwaai.value = W.zwaai ? 1 : 0;
    this.rook += dt * 9;
    for (; this.rook > 1; this.rook--) {
      const i = Math.floor(Math.random() * RAMEN.length),
        [r, y] = RAMEN[i];
      if (W.vuur[i].k > 0.1)
        this.wolk(
          2,
          [HUIS.l - 0.1, y + 0.75, r + Math.random() * 0.6 - 0.3],
          [-0.22, 0.9, Math.random() * 0.3 - 0.15],
          3.2,
          0.16 * W.vuur[i].k,
        );
    }
    for (const q of this.wolken) {
      q.t += dt;
      for (let i = 0; i < 3; i++) q.p[i] += q.v[i] * dt;
      q.m += dt * (q.soort === 1 ? 0.45 : 0.3);
    }
    this.wolken = this.wolken.filter((q) => q.t < q.duur);
  }
  /** alle vlakjes naar het oog gedraaid */
  vulVellen() {
    const { W, oog } = this,
      p = this.vel.geometry.attributes.position,
      v = p.array,
      a = this.vel.geometry.attributes.a_v,
      w = a.array;
    let n = 0;
    // midden, halve as opzij, halve as omhoog
    const vlak = (m, u, h, soort, sterk) => {
      if (n >= VELLEN) return;
      [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].forEach(([i, j], q) => {
        const o = (n * 4 + q) * 3,
          e = (n * 4 + q) * 4;
        v[o] = m[0] + u.x * i + h.x * j;
        v[o + 1] = m[1] + u.y * i + h.y * j;
        v[o + 2] = m[2] + u.z * i + h.z * j;
        w[e] = i;
        w[e + 1] = j;
        w[e + 2] = soort;
        w[e + 3] = sterk;
      });
      n++;
    };
    const naarOog = (m) => C.set(oog.x - m[0], oog.y - m[1], oog.z - m[2]).normalize();
    // de verste eerst: rook en stoom achter het water
    for (const q of this.wolken) {
      naarOog(q.p);
      A.set(0, 1, 0).cross(C).normalize().multiplyScalar(q.m);
      B.copy(C).cross(A).normalize().multiplyScalar(q.m);
      vlak(q.p, A, B, q.soort, q.sterk * Math.min(1, q.t * 6) * (1 - q.t / q.duur));
    }
    for (const s of W.spat || [])
      for (let i = 0; i < 2; i++) {
        naarOog(s);
        const m = 0.03 + Math.random() * 0.05;
        A.set(0, 1, 0).cross(C).normalize().multiplyScalar(m);
        B.copy(C).cross(A).normalize().multiplyScalar(m);
        vlak([s[0] - 0.06, s[1] + Math.random() * 0.12, s[2] + (Math.random() - 0.5) * 0.2], A, B, 1, 0.5);
      }
    for (const d of W.druppels) {
      naarOog(d.p);
      B.set(...d.v).multiplyScalar(0.021);
      A.copy(B)
        .cross(C)
        .normalize()
        .multiplyScalar(0.017 + 0.0016 * d.p[0]);
      vlak(d.p, A, B, 0, 1);
    }
    p.needsUpdate = a.needsUpdate = true;
    this.vel.geometry.setDrawRange(0, n * 6);
  }
  /** de slang van de pomp over de vloer naar je hand */
  legSlang(eind, richting) {
    const p0 = POMP,
      l = [
        p0,
        [p0[0], 0.55, p0[2] - 0.55],
        [p0[0] - 0.2, 0.035, p0[2] - 1.1],
        [(p0[0] + eind[0]) / 2 + 0.5, 0.035, (p0[2] + eind[2]) / 2 - 0.5],
        [eind[0] - richting[0] * 1.3 + 0.25, 0.035, eind[2] - richting[2] * 1.3],
        [eind[0] - richting[0] * 0.45, eind[1] * 0.62, eind[2] - richting[2] * 0.45],
        eind,
      ].map((q) => new T.Vector3(...q)),
      punt = new T.CatmullRomCurve3(l, false, 'centripetal').getPoints(DELEN);
    this.slang.forEach((q, i) => {
      A.copy(punt[i + 1]).sub(punt[i]);
      const lang = A.length();
      q.position.copy(punt[i]);
      q.scale.set(lang * 1.03, 1, 1);
      q.quaternion.setFromUnitVectors(X, A.divideScalar(lang || 1));
    });
  }
  /** vlak voor het tekenen: waar is het oog, in maten van de hal */
  bij(p) {
    const { W, S } = this,
      hand = W.fase === 'blus';
    this.oog.copy(p).applyMatrix4(this.terug);
    this.pijp.visible = hand;
    for (const q of this.slang) q.visible = hand;
    if (hand) {
      const { p: punt, v } = W.straalpijp(S);
      C.set(...v)
        .normalize()
        .negate();
      A.set(0, 1, 0).cross(C).normalize();
      B.copy(C).cross(A);
      this.pijp.matrix.makeBasis(A, B, C);
      // de punt van de pijp zit 33 cm voor de hand
      const m = punt.map((q, i) => q - v[i] * 0.33);
      this.pijp.matrix.setPosition(...m);
      this.legSlang(
        m.map((q, i) => q - v[i] * 0.72),
        v,
      );
    }
    this.vulVellen();
    this.g.updateMatrixWorld(true);
  }
}
