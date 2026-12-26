// De Sint-Maartenskerk in beeld: de zon schijnt door gekleurd glas op de vloer en de banken, kaarsjes geven licht, en met een
// lampion in je hand is het avond. De vormen staan in maartenvorm.js, wat er gebeurt in maartenskerk.js.
import * as T from 'three';
import { KOP, LICHT } from './glsl.js';
import { APO, BUITEN, DEUR, KAARSEN, MAAT, naarKerk, SPUL } from './maartenskerk.js';
import {
  ALTAARLICHT,
  K,
  kerk,
  klepel,
  KLOK,
  klok,
  KUNST,
  lampion,
  LAMPEN,
  MOZAIEK,
  RAAM,
  touw,
} from './maartenvorm.js';

const f = (q) => (q < 0 ? `(${q.toFixed(3)})` : q.toFixed(3)),
  v3 = (q) => `vec3(${q.map(f)})`,
  { diep: D, half: H, midden: M, muur: MU } = MAAT,
  VLAMMEN = [...KAARSEN, ...ALTAARLICHT],
  NK = KAARSEN.length,
  STAP = 9; // zo vaak kijken we langs je blik hoeveel licht er in de lucht hangt

const GLSL = `
  uniform mat4 uHuis;
  uniform vec3 uOogK,uZonK,uLan;
  uniform float uAvond,uBrand,uLicht,uKlok;
  const vec2 BU[5]=vec2[5](${BUITEN.map((q) => `vec2(${q.map(f)})`)});
  const vec3 LA[7]=vec3[7](${LAMPEN.map(v3)});
  float hs(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
  float vak(vec2 p,vec4 v,float w){
    vec2 q=abs(p-vec2(v.x+v.y,v.z+v.w)*.5)-vec2(v.y-v.x,v.w-v.z)*.5;
    return 1.-smoothstep(-w*.6,w,length(max(q,0.))+min(max(q.x,q.y),0.));
  }
  // schuine stukken glas; q = langs de muur en omhoog van 0 tot 1
  vec2 scherf(vec2 q){
    float b=floor(q.x/1.293+.5);
    return vec2(q.x/.4310+(q.y-.5)*(mod(b,2.)<.5?1.5:-1.5),q.y*2.+.35*sin(q.x*2.1));
  }
  vec3 glas(int i,vec2 q){
    vec2 c=floor(scherf(q));
    float h=hs(c+float(i)*17.),t=i==0?.60:i==1?.02:i==2?.30:i==3?.74:.10;
    vec3 k=.5+.5*cos(6.2832*(t+(h-.5)*.34+vec3(0.,.67,.33)));
    k=pow(k,vec3(3.2))*1.1+.006;
    return h>.88?vec3(1.05,.72,.26):k;
  }
  /** zonlicht op deze plek, door het glas gekleurd */
  vec3 zon(vec3 p){
    vec3 l=vec3(0.);
    if(p.x<${f(D - 0.06)}||uZonK.y<.02)return l;
    vec2 a=p.xz-vec2(${f(M)},0.);
    for(int i=0;i<5;i++){
      float d=dot(BU[i],uZonK.xz);
      if(d<.05)continue;
      float t=(${f(APO)}-dot(a,BU[i]))/d,y=(p.y+uZonK.y*t-${f(RAAM[0])})/${f(RAAM[1] - RAAM[0])};
      if(t<0.||y<0.||y>1.)continue;
      float s=dot(a+uZonK.xz*t,vec2(-BU[i].y,BU[i].x)),r=t*.012;
      if(abs(s)>${f(APO * Math.tan(Math.PI / 5))})continue;
      float sp=abs(fract(s/1.293)-.5)*1.293;
      l+=glas(i,vec2(s,y))*smoothstep(0.,.03+r,min(y,1.-y))*mix(.35,1.,smoothstep(.04-r,.04+r,.6465-sp));
    }
    return l*(1.-uAvond);
  }
  float flakker(float i){return .86+.1*sin(uKlok*(7.3+i)+i*2.)*sin(uKlok*4.1+i)+.06*sin(uKlok*17.+i*5.);}
  vec3 kerklicht(vec3 p,vec3 n,vec3 V,vec3 k,float glans,float ruw,float ao){
    float dag=1.-uAvond;
    vec3 R=reflect(-V,n),W=vec3(0.);
    vec3 L=mix(vec3(.25,.215,.18),vec3(.34,.345,.36),n.y*.5+.5)*mix(.17,1.,dag)+vec3(.012,.018,.034)*uAvond;
    for(int i=0;i<7;i++){
      // van het portaal zie je de lampen van de kerk maar half, en andersom
      if((i>4)!=(p.x<${f(D)})&&(i>4||p.x<1.5))continue;
      vec3 d=LA[i]-p;
      float q=dot(d,d)+.2,s=inversesqrt(q);
      d*=s;
      vec3 c=vec3(7.4,5.9,4.1)*(i>4?.62:1.)*s*s*mix(.035,1.,dag);
      L+=c*max(dot(n,d)*.82+.18,0.);
      W+=c*pow(max(dot(R,d),0.),ruw)*2.;
    }
    // strooilicht van de ramen, gekleurd vlak eronder
    vec2 a=p.xz-vec2(${f(M)},0.);
    float muur=1e3;
    if(p.x>${f(D)})for(int i=0;i<5;i++){
      float e=${f(APO)}-dot(a,BU[i]);
      muur=min(muur,e);
      float s=dot(a,vec2(-BU[i].y,BU[i].x));
      vec3 d=normalize(vec3(BU[i].x*e,${f((RAAM[0] + RAAM[1]) / 2)}-p.y,BU[i].y*e)+1e-3);
      L+=mix(vec3(.55,.60,.66),glas(i,vec2(s,.5)),.35)*(.9/(1.+e*e*.16+abs(p.y-3.8)*.3))*max(dot(n,d)*.7+.3,0.)*dag*.6;
    }
    // hoeken en onder de meubels is het donkerder
    vec3 an=abs(n);
    if(p.x>${f(D)})ao*=mix(mix(.6,1.,smoothstep(0.,.8,muur)),1.,step(.5,1.-an.y))*mix(mix(.62,1.,smoothstep(0.,.7,p.y)),1.,an.y);
    else ao*=mix(mix(.6,1.,smoothstep(0.,.6,min(p.x,${f(H)}-abs(p.z)))),1.,1.-an.y)*mix(mix(.62,1.,smoothstep(0.,.6,p.y)),1.,an.y);
    if(p.y<.35&&n.y>.5){
      ${['altaar', 'glas', 'kaarsen', 'vont', 'rek']
        .map((w) => `ao*=1.-.5*vak(p.xz,vec4(${SPUL[w].map(f)}),.5);`)
        .join('\n      ')}
      // onder elke bank een streep schaduw
      float b=vak(p.xz,vec4(${SPUL.bankL.map(f)}),.3)+vak(p.xz,vec4(${SPUL.bankR.map(f)}),.3);
      ao*=1.-b*mix(.30,.62,smoothstep(.42,.12,abs(fract((p.x-8.4)/1.1)-.22)));
    }
    // kaarslicht: de bak, het altaar en je lampion
    vec3 warm=vec3(1.,.47,.13);
    for(int i=0;i<4;i++){
      vec3 o=i==0?${v3([12.9, 1.24, -8.02])}:i==1?${v3(ALTAARLICHT[0].map((q, i) => q + (i === 1 ? 0.06 : 0)))}:i==2?${v3(ALTAARLICHT[1].map((q, i) => q + (i === 1 ? 0.06 : 0)))}:uLan;
      float g=i==0?uBrand*.30:i<3?.5:uLicht*2.5;
      if(g<=0.)continue;
      vec3 d=o-p;
      float q=dot(d,d)+(i==0?.12:.05),s=inversesqrt(q);
      d*=s;
      vec3 c=warm*g*s*s*flakker(float(i)*1.7)*(1.+.6*uAvond);
      L+=c*max(dot(n,d)*.8+.2,0.);
      W+=c*pow(max(dot(R,d),0.),ruw)*1.5;
    }
    vec3 z=zon(p)*max(dot(n,uZonK),0.)*13.;
    W+=zon(p)*pow(max(dot(R,uZonK),0.),ruw)*9.;
    vec3 c=k*(L*ao+z)+W*glans*ao;
    return c+L*glans*pow(1.-max(dot(n,V),0.),4.)*.35*ao;
  }
  /** stof in de lucht: de bundels tussen jou en wat je ziet */
  vec3 bundels(vec3 p){
    if(uAvond>.98)return vec3(0.);
    vec3 d=p-uOogK;
    float l=length(d),w=fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    vec3 s=vec3(0.);
    for(int i=0;i<${STAP};i++)s+=zon(uOogK+d*((float(i)+w)/${f(STAP)}));
    return s*(min(l,18.)/${f(STAP)})*.075*(.5+1.6*pow(max(dot(d/l,uZonK),0.),3.));
  }
  vec4 uit(vec3 c){return vec4(afwerking((c+bundels(vL))*mix(.36,.62,uAvond)),236./255.);}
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
  `
    in vec3 vL,vN,vE;
    flat in int vK;
    out vec4 o;
  ` +
  GLSL +
  `
    float naad(float a,float w){
      float f=fwidth(a),d=abs(fract(a)-.5)-.5+w;
      return smoothstep(-f,f,d)*clamp(1.6-f*3.,0.,1.);
    }
    vec3 papier(int i){
      return i==0?vec3(1.,.20,.04):i==1?vec3(1.,.55,.05):i==2?vec3(.10,.45,.75):i==3?vec3(.80,.10,.25):vec3(.25,.60,.15);
    }
    void main(){
      vec3 n=normalize(vN),V=normalize(uOogK-vL);
      if(dot(n,V)<0.)n=-n;
      vec3 p=vL,k=vec3(.6),an=abs(n);
      float glans=0.,ruw=40.,ao=1.;
      vec2 m=an.y>.7?p.xz:an.x>an.z?p.zy:p.xy;
      int zij=-1;
      float s=0.;
      if(p.x>${f(D - 0.06)}){
        // welke van de vijf muren is het dichtst bij
        vec2 a=p.xz-vec2(${f(M)},0.);
        float ver=-1e3;
        for(int i=0;i<5;i++){float e=dot(a,BU[i]);if(e>ver){ver=e;zij=i;}}
        s=dot(a,vec2(-BU[zij].y,BU[zij].x));
      }
      float fijn=texture(tRuis,m*2.3).r,grof=texture(tRuis,m*.17).r;
      if(vK==${K.LAMP}){
        o=vec4(afwerking(mix(vec3(2.2,1.9,1.45)*(.72+.4*max(dot(n,V),0.)),vec3(.030,.021,.014),uAvond)),236./255.);
        return;
      }
      if(vK==${K.RAAM}){
        // glas in lood
        vec2 q=zij<0||p.y<2.5?vec2(p.y*1.3+p.z*6.,p.z*3.):vec2(s,(p.y-${f(RAAM[0])})/${f(RAAM[1] - RAAM[0])});
        vec2 c=scherf(q);
        vec3 g=glas(max(zij,0),q)*(.72+.5*texture(tRuis,q*vec2(.9,.6)).r);
        float na=zij<0?0.:max(0.,dot(normalize(p-uOogK),uZonK));
        vec3 l=g*mix(.85+2.6*pow(na,14.),.05,uAvond)*mix(vec3(1.),vec3(.45,.6,1.),uAvond);
        l*=1.-.94*max(naad(c.x,.035),naad(c.y,.035));
        o=uit(l*1.8+kerklicht(p,n,V,vec3(.02),.05,60.,1.));
        return;
      }
      if(vK==${K.KUNST}){
        // een rode mantel, doorgesneden door een streep licht, met een gouden zon erachter
        vec2 q=vec2(p.z/${f(KUNST.half)},(p.y-${f(KUNST.y0)})/${f(KUNST.y1 - KUNST.y0)});
        float str=atan(q.x*.77,q.y-.72+1e-4),r=length(vec2(q.x*.77,q.y-.72)*vec2(1.,1.3));
        vec2 c=vec2(str*2.55,r*5.2);
        float h=hs(floor(c)+3.);
        vec3 g=mix(vec3(.02,.10,.42),vec3(.03,.33,.62),h);
        g=mix(g,mix(vec3(1.3,.62,.06),vec3(1.4,.95,.25),h),step(r*5.2,2.));
        float lood=max(naad(c.x,.03),naad(c.y,.03));
        float snee=q.x*.9+(q.y-.4)*.42,br=.30+.62*pow(1.-q.y,.8)+.035*sin(q.y*21.);
        float los=q.y<.70&&q.y>.04?1.:0.;
        float mantel=los*step(abs(q.x),br);
        vec2 e=vec2(q.x/(.22+.35*(1.-q.y)),q.y*4.6+.5*abs(q.x));
        float h2=hs(floor(e)+9.);
        g=mix(g,mix(vec3(.55,.008,.012),vec3(1.1,.07,.03),h2),mantel);
        lood=mix(lood,max(naad(e.x,.03),naad(e.y,.035)),mantel);
        float w=fwidth(snee)+.004;
        lood=max(lood,los*smoothstep(w,0.,abs(abs(q.x)-br)-.012));
        float zw=smoothstep(.045+w,.045,abs(snee))*step(q.y,.86);
        g=mix(g,vec3(1.5,1.45,1.25),zw);
        lood=max(lood*(1.-zw),smoothstep(w,0.,abs(abs(snee)-.05)-.008)*step(q.y,.86));
        g*=.75+.45*texture(tRuis,q*vec2(.7,1.1)).r;
        o=uit(g*(1.-.95*lood)*mix(1.35,.24,uAvond)*(.8+.35*smoothstep(1.2,.1,length(q-vec2(0.,.55))))+kerklicht(p,n,V,vec3(.01),.05,60.,1.));
        return;
      }
      if(vK>=${K.PAPIER}){
        int i=vK-${K.PAPIER};
        k=papier(i)*(.62+.25*fijn)*.75;
        vec3 l=kerklicht(p,n,V,k,.01,12.,1.);
        if(i==0)l=l*.2+vec3(1.,.26,.035)*(.55+.95*pow(max(dot(n,V),0.),2.)*(1.-.35*abs(vE.y+.06)/.13))*flakker(3.);
        o=uit(l);
        return;
      }
      if(vK==${K.VLOER}){
        // natuursteen: grijze platen, een lichter pad naar het altaar
        float pad=smoothstep(.93,.91,abs(p.z))*step(p.x,18.45)+step(18.45,p.x);
        vec2 q=p.xz/mix(.9,.62,step(.5,pad))+vec2(.0,.5);
        float h=hs(floor(q)+step(.5,pad)*31.);
        vec3 a=mix(vec3(.235,.215,.19),vec3(.47,.43,.36),step(.5,pad));
        k=a*(.82+.24*h)*(.8+.3*texture(tRuis,p.xz*.33+h*7.).r+.12*fijn);
        k*=1.-.45*max(naad(q.x,.008),naad(q.y,.008));
        k*=1.-.4*smoothstep(.03,.0,abs(abs(p.z)-.92)-.01)*step(p.x,18.45);
        glans=.045;ruw=26.;
        vec3 c=kerklicht(p,n,V,k,glans,ruw,1.);
        // de gepoetste steen spiegelt de ramen en het glazen paneel vaag
        vec3 R=reflect(-V,n);
        float fr=(.025+.5*pow(1.-max(n.y*V.y,0.),5.))*(.75+.4*texture(tRuis,p.xz*.8).r);
        vec3 sp=vec3(.16,.13,.10)*mix(.12,1.,1.-uAvond);
        if(p.x>${f(D)}){
          vec2 a=p.xz-vec2(${f(M)},0.);
          for(int i=0;i<5;i++){
            float d=dot(BU[i],R.xz);
            if(d<.02)continue;
            float t=(${f(APO)}-dot(a,BU[i]))/d,y=p.y+R.y*t,s2=dot(a+R.xz*t,vec2(-BU[i].y,BU[i].x));
            if(abs(s2)<6.47)sp+=glas(i,vec2(s2,.5))*mix(2.4,.05,uAvond)*smoothstep(-.25,.25,y-${f(RAAM[0])})*smoothstep(.25,-.25,y-${f(RAAM[1])});
          }
          float t=(${f(KUNST.l)}-p.x)/max(R.x,.01);
          vec3 g=p+R*t;
          sp=mix(sp,mix(vec3(1.1,.20,.06),vec3(.7,.6,.6),smoothstep(1.8,2.6,g.y))*mix(1.5,.3,uAvond),step(.02,R.x)*smoothstep(1.3,1.,abs(g.z))*smoothstep(.2,.5,g.y)*smoothstep(3.5,3.2,g.y)*step(p.x,${f(KUNST.l)}));
        }
        o=uit(c*(1.-fr)+fr*sp);
        return;
      }
      if(vK==${K.WAND}){
        // beige-grijze baksteen, zoals buiten
        vec2 b=vec2((zij<0?m.x:s)/.215,p.y/.0625);
        b.x+=.5*mod(floor(b.y),2.);
        float vo=max(naad(b.x,.026),naad(b.y,.085)),h=hs(floor(b));
        k=mix(vec3(.39,.335,.265),vec3(.54,.48,.39),h)*(.82+.2*grof+.16*fijn);
        k=mix(k,vec3(.50,.47,.41),vo*.75);
        ao*=1.-.18*vo;
      } else if(vK==${K.KAP}){
        // planken evenwijdig aan de muur
        float h=(p.y-4.4)/.085,r=hs(vec2(floor(h),float(zij)));
        k=vec3(.47,.29,.14)*(.70+.32*r)*(.70+.5*texture(tRuis,vec2(s*.16+r*5.,h*.23)).r);
        k*=1.-.55*naad(h,.05);
        glans=.02;ruw=14.;
      } else if(vK==${K.STUC})k=vec3(.62,.60,.55)*(.9+.12*grof+.06*fijn);
      else if(vK==${K.HOUT}){
        float a=texture(tRuis,an.y>.6?vec2(p.z*.35,p.x*4.):an.x>.6?vec2(p.z*.35,p.y*4.):vec2(p.x*.5,p.y*4.)).r;
        k=vec3(.40,.225,.10)*(.60+.62*a)*(.92+.16*grof);glans=.05;ruw=30.;
      } else if(vK==${K.STEEN}){
        k=vec3(.58,.54,.47)*(.78+.26*texture(tRuis,m*.8).r+.12*fijn);
        k*=1.-.12*smoothstep(.55,.75,texture(tRuis,m*vec2(3.7,.9)).r);glans=.03;
      } else if(vK==${K.IJZER}){k=vec3(.045,.043,.042)*(.8+.5*fijn);glans=.14;ruw=18.;}
      else if(vK==${K.WAS}){
        k=vec3(.80,.74,.60);
        float br=p.x>18.?1.:step(floor((p.x-12.02)/.44)+4.*floor((-p.z-7.89)/.17+.01),uBrand*${f(NK)}-.5);
        o=uit(kerklicht(p,n,V,k,.04,20.,1.)+vec3(1.5,.62,.16)*br*(p.x>18.?smoothstep(1.24,1.42,p.y):.55));
        return;
      } else if(vK==${K.BRONS}){k=vec3(.33,.20,.075)*(.75+.4*fijn);glans=.75;ruw=24.;}
      else if(vK==${K.TOUW})k=vec3(.50,.39,.24)*(.6+.6*abs(fract(vE.y*22.+atan(n.z,n.x)*.318)-.5)*2.);
      else if(vK==${K.WOL}){
        float b=fract(vE.y*9.+atan(n.z,n.x)*.159);
        k=(vL.x>18.?vec3(.75,.52,.05):b<.34?vec3(.58,.03,.03):b<.67?vec3(.72,.70,.64):vec3(.03,.09,.36))*(.7+.5*fijn);
      } else if(vK==${K.DOEK}){
        k=vec3(.76,.74,.69)*(.92+.12*fijn);
        if(p.x>19.&&p.x<20.8&&abs(p.z)<.43){
          float r=smoothstep(.012,.0,abs(abs(p.z)-.34)-.02);
          if(p.y<.95)r=max(r,max(step(abs(p.z),.022)*step(abs(p.y-.70),.13),step(abs(p.y-.74),.022)*step(abs(p.z),.09)));
          k=mix(k,vec3(.55,.34,.05),r);
        } else {
          // bedrukt papier: regels tekst, niet te lezen
          vec2 q=p.x>19.?p.zx:p.xy;
          k*=1.-.45*naad(q.y/.026,.18)*step(.2,hs(floor(q/vec2(.022,.026))));
        }
      } else if(vK==${K.WATER}){
        n=normalize(n+vec3(texture(tRuis,p.xz*1.7+uKlok*.02).r-.5,0.,texture(tRuis,p.zx*1.7-uKlok*.017).r-.5)*.12);
        k=vec3(.06,.10,.11);glans=.7;ruw=90.;
      } else if(vK==${K.BLOEM}){
        float h=hs(floor(p.xz*9.));
        k=(h<.4?vec3(.80,.78,.70):h<.72?vec3(.85,.42,.04):vec3(.62,.05,.10))*(.8+.3*fijn);
      } else if(vK==${K.BLAD})k=vec3(.07,.17,.035)*(.7+.6*fijn);
      else if(vK==${K.MOZAIEK}){
        // blauwe steentjes met een gouden ster
        vec2 q=vec2(s-${f((MOZAIEK[0] + MOZAIEK[1]) / 2)},p.y-${f((MOZAIEK[2] + MOZAIEK[3]) / 2)}),c=(floor(q/.03)+.5)*.03;
        float h=hs(floor(q/.03)),r=length(c),a=atan(c.y,c.x),ster=.34+.22*pow(abs(cos(a*4.)),6.);
        k=mix(vec3(.02,.06,.22),vec3(.05,.17,.36),h);
        if(r<ster){k=mix(vec3(.62,.38,.07),vec3(.85,.60,.16),h);glans=.5;}
        else if(abs(r-.64)<.022)k=vec3(.70,.66,.55);
        n=normalize(n+(vec3(h,hs(floor(q/.03)+5.),hs(floor(q/.03)+9.))-.5)*.22);
        k*=1.-.6*max(naad(q.x/.03,.06),naad(q.y/.03,.06));
        glans+=.10;ruw=22.;
      } else if(vK==${K.BOEK}){
        float h=hs(floor(p.xz*vec2(.91,1.16)+vec2(.3,.1)));
        k=(h<.4?vec3(.20,.02,.025):h<.75?vec3(.03,.07,.16):vec3(.05,.12,.06))*(.8+.3*fijn);glans=.04;
      } else if(vK==${K.MAT})k=vec3(.055,.045,.04)*(.6+.8*fijn);
      o=uit(kerklicht(p,n,V,k,glans,ruw,ao));
    }
  `;
// vlammetjes die naar je toe staan; a_v = opzij, omhoog en het nummer
const vlamVert =
  KOP +
  `
    in vec3 position,a_v;
    uniform mat4 modelMatrix,viewMatrix,projectionMatrix;
    uniform float uBrand,uKlok,uGloei;
    out vec2 vU;
    flat out float vNr;
    void main(){
      vU=a_v.xy;vNr=a_v.z;
      vec4 w=modelMatrix*vec4(position,1.);
      bool aan=a_v.z>${f(NK - 0.5)}||a_v.z<uBrand*${f(NK)}-.5;
      vec3 re=normalize(vec3(viewMatrix[0][0],0.,viewMatrix[2][0]));
      float zw=sin(uKlok*3.1+a_v.z*1.9)*.006+sin(uKlok*7.7+a_v.z)*.003;
      if(uGloei>.5)w.xyz+=(re*a_v.x+vec3(0.,1.,0.)*(a_v.y-.38))*.26+vec3(0.,.04,0.);
      else w.xyz+=re*(a_v.x*.021+zw*a_v.y)+vec3(0.,a_v.y*.082-.004,0.);
      gl_Position=aan?projectionMatrix*(viewMatrix*w):vec4(2.,2.,2.,1.);
    }
  `;
const vlamFrag =
  KOP +
  LICHT +
  `
    in vec2 vU;
    flat in float vNr;
    uniform float uKlok,uGloei,uAvond;
    out vec4 o;
    void main(){
      float t=.88+.12*sin(uKlok*9.+vNr*2.3)*sin(uKlok*5.+vNr);
      if(uGloei>.5){
        float r=length(vec2(vU.x,(vU.y-.38)*1.));
        o=vec4(vec3(1.,.42,.10)*pow(max(1.-r,0.),2.6)*mix(.16,.36,uAvond)*t,0.);
        return;
      }
      float h=vU.y,b=sqrt(max(h,0.))*pow(max(1.-h,0.),.75)*1.75;
      float a=smoothstep(b,b*.45,abs(vU.x))*step(.01,b);
      vec3 c=mix(vec3(.25,.35,1.),vec3(3.6,1.9,.55),smoothstep(.02,.24,h));
      c=mix(c,vec3(3.2,1.1,.12),smoothstep(.55,1.,h));
      o=vec4(afwerking(c*.6*t)*a,a);
    }
  `;

const A = new T.Vector3(),
  B = new T.Vector3(),
  C = new T.Vector3();

export class Maartenbeeld {
  /** W = wat er gebeurt, uit maartenskerk.js; S = de speler, voor de lampion in je hand */
  constructor(M3, W, S) {
    Object.assign(this, { M3, W, S });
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
      uZonK: { value: new T.Vector3(0, 1, 0) },
      uLan: { value: new T.Vector3() },
      uAvond: { value: 0 },
      uBrand: { value: 0 },
      uLicht: { value: 0 },
      uKlok: { value: 0 },
    };
    const mat = (vertexShader, fragmentShader, uGloei = 0, los = false) =>
        new T.RawShaderMaterial({
          glslVersion: T.GLSL3,
          side: T.DoubleSide,
          vertexShader,
          fragmentShader,
          uniforms: { ...M3.U, ...this.eigen, uGloei: { value: uGloei } },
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
      vast = mat(vert, frag);
    this.driehoeken = 0;
    const erbij = (vorm, m, orde = 0) => {
      const q = new T.Mesh(vorm, m);
      q.frustumCulled = false;
      q.renderOrder = orde;
      g.add(q);
      this.driehoeken += vorm.index.count / 3;
      return q;
    };
    erbij(kerk().klaar(), vast);
    this.klok = erbij(klok().klaar(), vast);
    this.klepel = erbij(klepel().klaar(), vast);
    for (const q of [this.klok, this.klepel]) q.position.set(...KLOK);
    this.touw = erbij(touw().klaar(), vast);
    this.lampion = erbij(lampion().klaar(), vast);
    this.lampion.matrixAutoUpdate = false;
    const vlam = this.vlammen();
    erbij(vlam, mat(vlamVert, vlamFrag, 1, true), 1);
    erbij(vlam, mat(vlamVert, vlamFrag, 0, true), 2);
    this.klep = this.klepv = 0;
  }
  vlammen() {
    const p = [],
      v = [],
      ix = [];
    VLAMMEN.forEach((q, i) => {
      const n = p.length / 3;
      for (const [a, b] of [
        [-1, 0],
        [1, 0],
        [1, 1],
        [-1, 1],
      ]) {
        p.push(...q);
        // de gloed is breder dan de vlam: die rekent van -1 tot 1 in beide richtingen
        v.push(a, b, i);
      }
      ix.push(n, n + 1, n + 2, n, n + 2, n + 3);
    });
    return new T.BufferGeometry()
      .setAttribute('position', new T.Float32BufferAttribute(p, 3))
      .setAttribute('a_v', new T.Float32BufferAttribute(v, 3))
      .setIndex(ix);
  }
  tik(dt) {
    const { W, eigen: e } = this,
      naar = (u, w, k) => (u.value += (w - u.value) * (1 - Math.exp(-dt * k)));
    e.uKlok.value = (e.uKlok.value + dt) % 600;
    naar(e.uAvond, W.lampion ? 1 : 0, 2.4);
    naar(e.uLicht, W.lampion ? 1 : 0, 5);
    e.uBrand.value = W.kaarsen / NK;
    this.klok.rotation.z = W.hoek;
    this.klepel.rotation.z = Math.max(-0.75, Math.min(0.75, W.hoek * 1.12 + W.vaart * 0.05));
    this.touw.position.y = -W.touw;
  }
  /** vlak voor het tekenen: waar is het oog, in maten van de kerk */
  bij(p) {
    const { W, S, M3, eigen: e } = this;
    this.oog.copy(p).applyMatrix4(this.terug);
    e.uZonK.value.copy(M3.U.uZon.value).transformDirection(this.terug);
    this.lampion.visible = W.lampion;
    if (W.lampion) {
      const [l, r] = naarKerk(S.x, S.z),
        [a, b] = DEUR.u,
        vx = -Math.sin(S.kijk),
        vz = -Math.cos(S.kijk),
        t = e.uKlok.value;
      // hij gaat met je mee opzij, maar niet omhoog en omlaag
      C.set(-(vx * a + vz * b), 0, -(-vx * b + vz * a)).normalize();
      A.set(0, 1, 0).cross(C).normalize();
      B.set(0.03 * Math.sin(t * 1.7), 1, 0.02 * Math.sin(t * 1.3)).normalize();
      this.lampion.matrix.makeBasis(A, B, C);
      const m = [l - C.x * 0.5 + A.x * 0.36, S.oog - 0.3, r - C.z * 0.5 + A.z * 0.36];
      this.lampion.matrix.setPosition(...m);
      e.uLan.value.set(m[0] - C.x * 0.62, m[1] - 0.06, m[2] - C.z * 0.62);
    }
    this.g.updateMatrixWorld(true);
  }
}
