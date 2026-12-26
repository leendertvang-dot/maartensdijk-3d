// Bomen (3 niveaus), struiken, heggenrand en gras
import { DEN, MAAT as DENMAAT, den } from './den.js';
import { dunner } from './dunner.js';
import * as T from 'three';
import { linde } from './dorpswegje.js';
import { beton } from './erfvloer.js';
import { KOP, LAND, LICHT, VLAKTE } from './glsl.js';
import { FOTO, FOTON, STOF } from './omgeving.js';
import { JAAR, JAARBLAD, LOOF, loofVan } from './seizoen.js';
const RUW = (v, f, U, x = {}) =>
  new T.RawShaderMaterial({
    glslVersion: T.GLSL3,
    vertexShader: '#define VAST\n' + v,
    fragmentShader: f,
    uniforms: U,
    ...x,
  });
// i_a: x,z,draaiing,schaal   i_b: tint, fase. Tint 250, 252 en 255 zijn eigen kleuren: magnolia, roze bloesem, rood blad
const PLAATS = `in vec4 i_a;in vec4 i_b;mat2 dr(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
    vec3 eigenkleur(float t){return t>.995?vec3(.74,.25,1.45):t>.984?vec3(1.06,.50,.68):vec3(1.06,.84,.92);}`;
const KROON = `uniform vec3 uKroon;float weg(vec3 l,float s){vec3 R=vec3(uKroon.y,uKroon.z,uKroon.y)*s;vec3 p=(l-vec3(0.,uKroon.x*s,0.))/R,d=uZon/R;float a=dot(d,d),b=dot(p,d),c=dot(p,p)-1.;float q=b*b-a*c;return q<=0.?0.:max(0.,(-b+sqrt(q))/a);}`;
export const bladVert =
  KOP +
  LICHT +
  PLAATS +
  JAARBLAD +
  KROON +
  `
    in vec3 position;
    in vec4 a_n;
    in vec2 a_u;
    in vec4 a_t;
    in vec3 a_b;
    uniform mat4 projectionMatrix,viewMatrix;
    uniform vec4 uLod;
    uniform float uWind,uDicht;
    out vec2 vU;
    out vec3 vN,vP;
    flat out vec3 vTx,vTy,vT;
    flat out float vBr;
    flat out vec4 vJ;
    out vec4 vL;
    out vec4 vA,vB;
    void main(){
      float s=i_a.w;
      mat2 R=dr(i_a.z);
      vec3 l=position*.001*s;
      l.xz=R*l.xz;
      vec3 n=a_n.xyz;
      n.xz=R*n.xz;
      vec3 b=vec3(i_a.x,0.,i_a.y);
      vTx=a_t.xyz;
      vBr=a_t.w*2.54*s;
      vTx.xz=R*vTx.xz;
      vTy=a_b;
      vTy.xz=R*vTy.xz;
      float h=l.y;
      float w=uWind*(sin(uTijd*1.1+i_b.w*6.28+h*.35)+.6*sin(uTijd*2.7+l.x*1.3+l.z*1.1+i_b.w*9.))*.0007*h;
      vec3 p=b+l+vec3(w*.8,w*.15*sin(uTijd*3.+l.x*2.),w*.5);
      vP=p;
      vN=n;
      vU=a_u;
      vec3 kleur=mix(vec3(.86,.93,.98),vec3(1.16,1.06,.92),i_b.x);
      kleur*=mix(.86,1.12,i_b.y);
      if(i_b.x>.977&&(uJaar.y+uJaar.z<.5||i_b.x>.995))kleur=eigenkleur(i_b.x);
      vT=kleur;
      vJ=jaarblad(i_b);
      float t=weg(l,s);
      float ds=length(vec3(b.xz-uOog.xz,uVlieg.z));
      float bs=gebouwschaduw(p,vec3(0.));
      float fi=uLod.x>0.?smoothstep(uLod.x-uLod.w,uLod.x+uLod.w,ds):1.,f=1.-smoothstep(uLod.y-uLod.w,uLod.y+uLod.w,ds);
      if(fi<.999)f=-max(fi,1e-4);
      float te=exp(-t*(uDicht>.5?uDicht/max(s,.001):uDicht));
      te=min(te,uDicht>.5?boomschaduw(p):zonkroon(p));
      vL=vec4(.85*pow(max(te,1e-3),1.35)*bs,a_n.w,f,bs);
      plek(p,vA,vB);
      gl_Position=projectionMatrix*(viewMatrix*vec4(p,1.));
    }
  `;
// Blad zoals in deel 1: half weerkaatsend, half doorlatend, met een eigen richting per blaadje
export const BLADLICHT = `
  vec3 bladkleur(vec3 alb,vec3 N,vec3 Nk,vec3 P,float zon,float zg,float ao,vec4 a1,vec4 a2){
    vec3 V=normalize(uOog-P);
    if(dot(N,V)<0.)N=-N;
    float d=dot(N,uZon);
    // doorlaat van het blad uit deel 1, wit en roze (bloesem) laten minder kleur door
    alb=echtgroen(alb);
    vec3 door=min(alb*vec3(3.8,3.3,2.0),vec3(.46,.56,.24))*uDoor*(uLoof>=0.&&uLoof!=1.&&uJaar.w>=1.?0.:1.);
    float wt=smoothstep(.22,.45,min(alb.r,alb.b));
    door=mix(door,alb*.95,wt);
    vec3 rho=.5*(alb+door);
    vec3 c=.5*alb*EZ*zon*max(d,0.)+.5*door*EZ*zon*max(-d,0.);
    // hemellicht plus het licht dat de buurbladeren doorgeven
    vec3 om=omgevingp(normalize(N*.6+Nk*.8),a1,a2)*1.42;
    c+=rho*(om*ao+EZ*zg*.45*rho*(1.-ao))/(1.-rho*(1.-ao)*.9);
    vec3 H=normalize(uZon+V);
    float nh=max(dot(N,H),0.),fr=.04+.35*pow(1.-max(dot(V,H),0.),5.);
    c+=EZ*zon*step(0.,d)*pow(nh,26.)*fr*1.5;
    c+=om*ao*(.008+.045*pow(1.-max(dot(N,V),0.),4.));
    return c*PI1;
  }
`;
// wisselen van detail: het ene model verdwijnt precies waar het andere verschijnt
const OVERGANG = `
bool overgang(float z){float n=ign(gl_FragCoord.xy+17.);return z<0.?n<=1.+z:z<.999&&n>z;}
`;
// kale takken: op elk kaartje met blad staat in de winter een vertakte twijg
const TWIJG = `
  vec4 twijgen(vec2 u,bool plaatje){
    vec2 q=fract(u*vec2(4.,6.)),w=fwidth(u*vec2(4.,6.));
    vec2 e=floor(u*vec2(4.,6.));
    float x=q.x-.5-.05*sin(q.y*8.+e.x*2.+e.y),z=abs(x),b=max(w.x,w.y)*.8,d=0.;
    // stam, zijtakken schuin omhoog, en daaraan nog fijnere
    float k=q.y*5.+(x<0.?.45:0.)-z*5.,l=abs(fract(k)-.5)/7.;
    float m=q.y*17.+z*19.+(x<0.?.3:0.),n=abs(fract(m)-.5)/25.,ruim=step(z,.46*(1.-.55*q.y));
    vec3 a=vec3(z,l,n),dik=vec3(.0125,.0075,.0042),c=clamp((dik-a)/b+.5,0.,1.)*min(vec3(1.),2.*dik/b);
    d=max(c.x,max(c.y,c.z*step(.22,fract(floor(m)*.37+floor(k)*.61)))*ruim);
    return vec4(vec3(.1),d*(plaatje?2.4:1.1+1.3*smoothstep(.02,.09,b)));
  }
`;
export const bladFrag =
  KOP +
  LICHT +
  JAAR +
  OVERGANG +
  TWIJG +
  `in vec2 vU;in vec3 vN,vP;flat in vec3 vTx,vTy,vT;flat in float vBr;flat in vec4 vJ;uniform float uLoof;in vec4 vL,vA,vB;uniform sampler2D tBlad,tBladN;uniform float uPlaatje,uKant,uFijn,uDoor;out vec4 o;` +
  BLADLICHT +
  `
    void main(){
      vec4 t=texture(tBlad,vU,LB);
      bool kaal=uJaar.w>=1.&&uLoof!=1.&&uLoof>=0.;
      if(kaal)t=twijgen(vU,uPlaatje>.5);
      float a=t.a;
      if(uPlaatje>.5){
        if(a<(kaal?ign(gl_FragCoord.xy):uKant))discard;
      } else if(a*1.10<mix(.20,.80,ign(gl_FragCoord.xy)))discard;
      if(uPlaatje<.5&&overgang(vL.z))discard;
      vec3 F=normalize(cross(vTx,vTy));
      vec3 Vd=normalize(vP-uOog);
      if(uPlaatje<.5&&abs(dot(F,Vd))<.34*ign(gl_FragCoord.xy+31.)+.12)discard;
      vec4 nt=texture(tBladN,vU,LB);
      // elk blaadje valt op zijn eigen moment
      if(!kaal&&uLoof!=1.&&fract(nt.b*5.37)<uJaar.w*(uLoof<0.?.45:1.))discard;
      vec2 nx=nt.rg*2.-1.;
      if(uPlaatje<.5)nx+=.16*sin(uTijd*vec2(1.9,2.3)+nx.yx*21.+vP.xz*1.3);
      vec3 N=normalize(vTx*nx.x+vTy*nx.y+F*sqrt(max(1.-dot(nx,nx),.02)));
      vec3 Nk=normalize(vN);
      // elk blaadje heeft een eigen kenmerk (nt.b) en diepte in het kaartje (nt.a): zo krijgt het zijn eigen zon of schaduw
      vec2 dx=dFdx(vU)*vec2(2048.,3072.),dy=dFdy(vU)*vec2(2048.,3072.);
      float mip=.5*log2(max(max(dot(dx,dx),dot(dy,dy)),1e-4))+LB,wd=mix(.10,.5,smoothstep(2.6,4.8,mip));
      float zon=vL.x;
      if(uFijn>.5&&uNab.w>.5){
        vec3 q0=vP+F*(nt.a*2.-1.)*vBr+uZon*.08;
        vec4 q=uNabij*vec4(q0,1.);
        vec3 c=q.xyz*.5+.5;
        float w=max(abs(q.x),abs(q.y));
        if(w<.97&&c.z<1.){
          float a_=ign(gl_FragCoord.xy+7.)*6.283;
          vec2 k=uNab.xy*vec2(cos(a_),sin(a_))*2.2;
          float r=(texture(tNabij,vec3(c.xy+k,c.z))+texture(tNabij,vec3(c.xy-k,c.z)))*.5;
          zon=mix(r*vL.w,zon,smoothstep(.75,.95,w));
        }
      }
      float zg=vL.x;
      zon=smoothstep(nt.b-wd,nt.b+wd,zon*(1.+2.*wd)-wd);
      float voor=dot(F,Vd)<0.?nt.a:1.-nt.a;
      float hol=mix(.42,1.12,smoothstep(.25,.80,voor));
      vec3 al=t.rgb*vT;
      // bloemen zijn dan uitgebloeid
      al=mix(al,vec3(.105,.105,.030),smoothstep(.13,.28,min(al.r,al.b))*min(uJaar.y+uJaar.z,1.));
      if(kaal)al=vec3(.19,.150,.115)*(uLoof==3.?.75:1.);
      else if(vJ.a>0.)al=mix(al,vJ.rgb*mix(vec3(1.),vec3(.55,1.05,.8),step(.80,fract(nt.b*3.7))*uJaar.y)*clamp(dot(t.rgb,vec3(3.,6.,1.)),.45,1.5),vJ.a);
      al=mix(al,SNEEUW,uJaar.z*smoothstep(.15,.75,Nk.y+(fract(nt.b*9.1)-.5)*.5)*(kaal?.35:.8));
      vec3 c=bladkleur(al*mix(.80,1.20,fract(nt.b*7.31)),N,Nk,vP,zon,zg,vL.y*vL.y*hol,uPlaatje>.5?vec4(1.):vA,uPlaatje>.5?vec4(1.):vB);
      if(uPlaatje>.5){
        o=vec4(sqrt(clamp(c*.25,0.,1.)),1.);
        return;
      }
      o=vec4(klaar(c,vP),1.);
    }
  `;
export const houtVert =
  KOP +
  LICHT +
  PLAATS +
  `
    in vec3 position;
    in vec4 a_n;
    in vec2 a_u;
    uniform mat4 projectionMatrix,viewMatrix;
    uniform vec4 uLod;
    uniform vec3 uKroon;
    uniform float uWind;
    out vec2 vU;
    out vec3 vN,vP;
    out vec4 vL;
    void main(){
      float s=i_a.w;
      mat2 R=dr(i_a.z);
      vec3 l=position*.001*s;
      l.xz=R*l.xz;
      vec3 n=a_n.xyz;
      n.xz=R*n.xz;
      float w=uWind*sin(uTijd*1.1+i_b.w*6.28+l.y*.35)*.0007*l.y;
      vec3 p=vec3(i_a.x,0.,i_a.y)+l+vec3(w*.8,0.,w*.5);
      vP=p;
      vN=n;
      vU=a_u;
      float ds=length(vec3(i_a.xy-uOog.xz,uVlieg.z));
      float fi=uLod.x>0.?smoothstep(uLod.x-uLod.w,uLod.x+uLod.w,ds):1.,f=1.-smoothstep(uLod.y-uLod.w,uLod.y+uLod.w,ds);
      if(fi<.999)f=-max(fi,1e-4);
      float kr=smoothstep(uKroon.x-uKroon.z*1.05,uKroon.x-uKroon.z*.3,l.y/s)*(1.-.85*uJaar.w);
      vL=vec4(gebouwschaduw(p,vec3(0.))*mix(1.,.22,kr),mix(1.,.42,kr),f,i_b.y);
      gl_Position=projectionMatrix*(viewMatrix*vec4(p,1.));
    }
  `;
export const houtFrag =
  KOP +
  LICHT +
  JAAR +
  OVERGANG +
  `
    in vec2 vU;
    in vec3 vN,vP;
    in vec4 vL;
    uniform sampler2DArray tLaag,tLaagN;
    uniform float uPlaatje,uBerk;
    out vec4 o;
    float rand(vec2 p){
      return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);
    }
    // liggend streepje op een willekeurige plek in elk vakje, met spitse punten; van ver vloeit het uit tot een grijze waas
    float streepje(vec2 p,vec2 cel,float kans,float dik){
      p.x+=cel.x*rand(vec2(floor(p.y/cel.y),1.));
      vec2 c=floor(p/cel);
      if(rand(c)>kans)return 0.;
      float lang=cel.x*(.16+.32*rand(c+3.)),hoog=dik*(.5+rand(c+5.)),f=fwidth(p.y)*.8+.001;
      vec2 d=p-(c+.5)*cel-vec2((rand(c+7.)-.5)*(cel.x-2.*lang),(rand(c+9.)-.5)*(cel.y-2.*min(hoog,cel.y*.45)));
      d.y+=.35*hoog*sin(d.x*40.+c.y);
      float h=hoog*(1.-pow(min(abs(d.x)/lang,1.),2.));
      return smoothstep(h+f,h-f,abs(d.y))*step(abs(d.x),lang)*min(1.,2.*hoog/f);
    }
    void main(){
      if(uPlaatje<.5&&overgang(vL.z))discard;
      vec2 uu=vec2(vU.x*1.,vU.y*.4167);
      vec4 tt=texture(tLaag,vec3(uu,29.),LB);
      vec3 a=tt.rgb*mix(.80,1.25,vL.w);
      if(uBerk>1.5)a=mix(a*vec3(1.1,.92,.85),vec3(.30,.135,.060)*(.55+.9*tt.g/.12*.5),smoothstep(4.5,8.5,vP.y)); // den: boven oranje
      else if(uBerk>.5){ // witte bast met donkere strepen, onderaan ruw, dunne takken bruin
        vec2 q=vU+vL.w*vec2(3.7,9.1);
        float m=texture(tRuis,vec2(vU.x*.35+vL.w,vU.y*.8)).r,fijn=texture(tRuis,q*vec2(1.3,5.)).g,
          // korte streepjes in de bast, en hier en daar een donkere vlek waar een tak heeft gezeten
          st=max(max(streepje(q,vec2(.17,.045),.40,.006),streepje(q+7.3,vec2(.31,.13),.34,.013)),streepje(q+3.1,vec2(.62,.78),.62,.055)*.95),
          voet=.85*(1.-smoothstep(.05,.95,vP.y+(m-.5)*.9))*smoothstep(.38,.62,texture(tRuis,q*vec2(1.1,.45)).r);
        a=mix(vec3(.62,.60,.55)*(.70+.42*m)*(.86+.28*fijn),vec3(.050,.042,.036),max(st*.88,voet));
        a=mix(a,vec3(.085,.055,.042),smoothstep(4.,8.5,vP.y));
      }
      vec3 N0=normalize(vN);
      vec3 Tz=normalize(cross(vec3(0.,1.,0.),N0)+vec3(1e-5)),Ty=cross(N0,Tz);
      vec2 nm=texture(tLaagN,vec3(uu,29.),LB).rg*2.-1.;
      vec3 N=normalize(N0*sqrt(max(1.-dot(nm,nm),0.))+Tz*nm.x+Ty*nm.y);
      a=mix(a,SNEEUW,uJaar.z*smoothstep(.25,.7,N.y)*.85);
      float b=uPlaatje>.5?1.:nabijschaduw(vP,N0,vL.x*mix(.45,1.,boomschaduw(vP+N0*.4)));
      b*=smoothstep(-.05,.10,dot(N0,uZon));
      float ao=vL.y*(.55+.45*smoothstep(0.,.8,vP.y));
      vec4 l1=vec4(1.),l2=l1;
      if(uPlaatje<.5)plek(vP,l1,l2);
      vec3 c=a*(EZ*max(dot(N,uZon),0.)*b+omgevingp(N,l1,l2)*ao*tt.a)*PI1;
      if(uPlaatje>.5){
        o=vec4(sqrt(clamp(c*.25,0.,1.)),1.);
        return;
      }
      o=vec4(klaar(c,vP),1.);
    }
  `;
// verre bomen: plaatje, naar de kijker gedraaid; van boven bekeken komt het uit een tweede vel met drie kijkhoogten
const HOEK = [0.454, 0.873, 1.326].map((h) => h.toFixed(4)); // 26, 50 en 76 graden
const plaatVert =
  KOP +
  LICHT +
  PLAATS +
  JAARBLAD +
  `
    in vec2 position;
    uniform mat4 projectionMatrix,viewMatrix;
    uniform vec4 uCel;
    uniform vec4 uLod;
    uniform float uSoort;
    out vec2 vU;
    out vec3 vP,vT;
    out float vF,vS;
    flat out float vH;
    void main(){
      vec2 b=i_a.xy;
      vec2 v=uOog.xz-b;
      float ds=length(vec3(v,uVlieg.z)),hz=max(length(v),.01);
      vF=smoothstep(uLod.x-uLod.w,uLod.x+uLod.w,ds);
      if(vF<=0.){
        gl_Position=vec4(2.,2.,2.,1.);
        return;
      }
      v/=hz;
      float s=i_a.w,py=clamp(position.y,.004,.996);
      vec3 r=vec3(v.y,0.,-v.x),p;
      float k=mod(floor(atan(v.x,v.y)*1.2732395+.5)+8.,8.);
      // elke boom wisselt bij een iets andere hoek, dan zie je het niet gebeuren
      float e=atan(uOog.y-uCel.w*.48*s,hz)+(i_b.w-.5)*.26,rij=e<.24?0.:e<.66?1.:e<1.10?2.:3.;
      vH=step(.5,rij);
      if(rij<.5){
        p=vec3(b.x,0.,b.y)+r*(position.x*uCel.z*s)+vec3(0.,(position.y*uCel.w-uCel.w*.02)*s,0.)+vec3(v.x,0.,v.y)*uCel.z*.35*s*position.y;
        vU=vec2((k+position.x*.98+.5)*.125,(uSoort+py)*uCel.y);
      } else{
        float f=rij<1.5?${HOEK[0]}:rij<2.5?${HOEK[1]}:${HOEK[2]},cf=cos(f),sf=sin(f);
        p=vec3(b.x,uCel.w*.48*s,b.y)+r*(position.x*uCel.z*s)+vec3(-v.x*sf,cf,-v.y*sf)*((position.y-.5)*(uCel.w*cf+uCel.z*sf)*s);
        vU=vec2((k+position.x*.98+.5+8.*(rij-1.))/24.,(uSoort+py)*uCel.y);
      }
      vP=p;
      vT=mix(vec3(.86,.93,.98),vec3(1.16,1.06,.92),i_b.x)*mix(.86,1.12,i_b.y);
      // het plaatje voor veraf is blauwer dan het blad zelf, bij rood blad zie je dat
      if(i_b.x>.977&&(uJaar.y+uJaar.z<.5||i_b.x>.995))vT=eigenkleur(i_b.x)*(i_b.x>.995?vec3(.66,.86,.56):vec3(1.));
      // het plaatje is van een boom met de middelste tint, de rest verschilt daarvan
      vec4 j=jaarblad(i_b),j0=jaarblad(vec4(.50196,.50196,0.,0.));
      if(j.a>0.)vT=mix(vT,echtgroen(j.rgb)/echtgroen(j0.rgb)*mix(.86,1.12,i_b.y),j.a);
      vT*=mix(vec3(1.),vec3(.36,.46,.62),i_b.z);
      vS=mix(.42,1.,gebouwschaduw(vec3(b.x,s*uCel.w*.6,b.y),vec3(0.)));
      gl_Position=projectionMatrix*(viewMatrix*vec4(p,1.));
    }
  `;
const plaatFrag =
  KOP +
  LICHT +
  `
    in vec2 vU;
    in vec3 vP,vT;
    in float vF,vS;
    flat in float vH;
    uniform sampler2D tPlaat,tPlaatH;
    out vec4 o;
    float rand(vec2 p){
      return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);
    }
    void main(){
      vec2 dx=dFdx(vU),dy=dFdy(vU);
      vec4 t=vH>.5?textureGrad(tPlaatH,vU,dx,dy):textureGrad(tPlaat,vU,dx,dy);
      if(t.a<mix(.22,.08,uJaar.w)+.42*ign(gl_FragCoord.xy))discard;
      if(vF<.999&&ign(gl_FragCoord.xy+17.)<=1.-vF)discard;
      vec3 c=t.rgb/max(t.a,.3);
      c=c*c*4.*vT*vS;
      o=vec4(klaar(c,vP),1.);
    }
  `;
// gras: elke pol heeft een vaste plek modulo L; ware grootte uit de modellen van deel 1
const grasVert =
  KOP +
  LICHT +
  VLAKTE +
  JAAR +
  LAND +
  FOTO +
  FOTON +
  STOF +
  `
    in vec3 position;
    in vec4 i_g;
    uniform mat4 projectionMatrix,viewMatrix;
    uniform sampler2D tGrond;
    uniform vec4 uVeld,uWas;
    const float KRING=42.; // tot de helft hiervan staan er sprieten, zie maakGras
    out vec2 vU;
    out vec3 vP,vZ,vA_,vK;
    out float vH;
    out vec4 vB; // hoe de grond hier verderop uitziet, en hoeveel het gras daar al op lijkt
    float rand(vec2 p){
      return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);
    }
    out vec4 vRt; // riet: plek op het kaartje in meters, hoogte, en eigen toeval; 0 = gewoon gras
    uniform sampler2D tVlak,tZonB;
    uniform float uBuiten;
    // land rond het dorp: weiland, waar de foto groen is en geen weg of sloot ligt
    float land(vec2 x){
      vec2 u=fotob(x);
      float v=textureLod(tVlak,u,0.).r;
      vec3 a=textureLod(tFotoB,u,1.).rgb;
      if(noord(x)>.5){
        vec4 n=textureLod(tFotoN,foton(x),0.);
        v=n.a;
        a=n.rgb;
      }
      if(uStof>.5&&v<.74&&v>.26){
        float s=stof(noord(x)>.5?foton(x):u,noord(x)>.5,true);
        // gazon, losse planten in een border of onder struiken, en niets op steen
        // in het bos hier en daar een pol, op de heide lage struikjes, op een akker niets
        if(s>99.)return s==100.?12.:s==101.?13.:s==102.?7.:1.;
        if(s>0.)return s==22.?3.:s==23.?8.:s==24.?6.:1.;
      }
      // riet langs het water, in stroken met gaten ertussen
      if(v>.26&&v<.45&&textureLod(tRuis,x*.021,0.).r>.44)return 14.;
      return v>.74?1.:v<.26?9.:a.g>max(a.r,a.b)*1.04?(v>.52?2.:4.):1.;
    }
    float gs(vec2 x){
      vec2 u=kuv(x);
      return uBuiten>.5&&buiten(u)?land(x):floor(textureLod(tGrond,u,0.).r*255.+.5);
    }
    void main(){
      float L=uVeld.x;
      vec2 b=i_g.xy+L*floor((uOog.xz-i_g.xy)/L+.5);
      vec2 q=floor(b*7.3);
      float r=rand(q),r2=rand(q+7.3),r3=rand(q+3.1);
      float g=gs(b);
      // stroken: 0 berm, 1 gazon, 2 berm met boterbloem, 3 gazon met madelief, 4 en 5 hoog gras; 10 fluitenkruid, 11 gele lis
      float cel=0.,w0=0.,h0=0.,dicht=L<20.?step(fract(r3*17.31),.46):1.;
      if(g==3.){
        cel=r2>.965-.09*uJaar.x?3.:1.;
        w0=.5*mix(.95,1.30,r);
        h0=.25*mix(.62,1.02,r);
        dicht=1.;
      } else if(g==2.){
        cel=r2>.994?10.:r2>.76?2.:0.;
        w0=mix(.85,1.10,r);
        h0=.5*mix(.62,.96,r);
      } else if(g==4.){
        cel=r2>.90?2.:0.;
        w0=mix(.80,1.05,r);
        h0=.5*mix(.50,.82,r);
      } else if(g==5.){
        cel=r2>.965?11.:r2>.945?10.:r2>.78?4.:r2>.60?2.:0.;
        w0=mix(.9,1.15,r);
        h0=.5*mix(.80,1.15,r);
      } else if(g==10.){
        cel=r2>.90?10.:r2>.66?2.:0.;
        w0=mix(.85,1.10,r);
        h0=.5*mix(.70,1.05,r);
      } else if(g==11.){
        cel=r2>.5?5.:4.;
        w0=1.;
        h0=.5*mix(.8,1.05,r);
      } else if(g==6.){
        w0=mix(.4,.7,r)*step(.62,r2);
        h0=.5*mix(.45,.85,r)*step(.62,r2);
      } else if(g==8.){
        w0=.5*step(.7,r2);
        h0=.5*mix(.35,.7,r)*step(.7,r2);
      }
      // op het land van de boerderij: hoog, gemaaid, of een rij die ligt te drogen
      float op=0.,plat=0.;
      vec3 tint=vec3(1.);
      if(g>13.5){
        cel=4.;
        w0=mix(.42,.60,r);
        h0=mix(.80,1.30,r3)/(1.-.6*uJaar.z); // riet blijft in de winter staan
        dicht=1.;
      } else if(g>11.5){
        // groepjes: smal en rechtop, met kale plekken ertussen
        float ja=step(g>12.5?.74:.56,r2)*step(.42,rand(floor(b*.45)))*(1.-uJaar.z); // onder de sneeuw niet te zien
        w0=mix(.20,.36,r)*ja;
        h0=.5*mix(.40,.78,r)*ja;
        tint=mix(vec3(2.4,1.8,1.35),vec3(3.1,2.1,1.6),r3);
      }
      if(g==7.){
        w0=mix(.6,.95,r);
        h0=.5*mix(.30,.62,r)*(1.+1.2*uJaar.z);
        tint=r3>.72?vec3(1.9,1.35,1.2):mix(vec3(1.35,.62,1.5),vec3(1.15,.72,.95),r);
      }
      if(uLandM.x>0.&&g==4.){
        vec2 u=landuv(b),e=min(u,1.-u);
        if(min(e.x,e.y)>0.){
          vec2 v=textureLod(tLand,u,0.).rg*255.;
          op=.05;
          float st=v.x/255.,rij=smoothstep(uLandM.w,uLandM.w+50.,v.y);
          cel=st<.5?0.:r2>.93?2.:r2>.25?4.:0.;
          w0=mix(.8,mix(.9,1.15,r),st);
          h0=mix(.07,.5*mix(.80,1.15,r),st);
          tint=mix(vec3(1.75,1.42,1.05),vec3(1.05,1.,.85),st);
          if(v.y>8.&&st<.5){
            // losse halmen, en boven op de rij wat er uitsteekt
            tint=mix(tint,vec3(2.9,2.0,1.5),max(rij,step(r3,.45)));
            op+=rij*max(v.y-uLandM.w,0.)*uLandM.z*.75;
            h0+=rij*mix(.10,.24,r);
            w0=mix(w0,.75,rij);
            dicht=max(dicht,rij);
            plat=rij;
          }
        }
      }
      // bloemen zijn er in de lente en de zomer
      if(uJaar.y+uJaar.z>.5)cel=cel==3.?1.:cel==2.||cel>9.5?0.:cel;
      h0*=1.-.6*uJaar.z;
      if(uJaar.z>0.&&g<13.5&&g!=7.){
        // kort gras ligt onder de sneeuw; in groepjes steekt er een pol uit, en vanuit de lucht zie je ook die niet
        float pol=smoothstep(.56,.66,texture(tRuis,b*.047).r*.5+texture(tRuis,b*.29).r*.5)*step(.80,r2)*(1.-smoothstep(2.2,4.5,uOog.y));
        h0*=mix(1.,3.*pol,uJaar.z);
        w0*=1.-.80*uJaar.z;
      }
      if(cel>3.5&&cel<9.5){
        w0*=1.5;
        h0*=1.55;
      }
      float hoog=step(9.5,cel),hh=cel>10.5?.93:.97;
      if(hoog>.5){
        float s_=mix(.72,1.02,r3);
        w0=s_*1.05;
        h0=s_*1.1*hh;
      }
      float d=distance(b,uOog.xz),f=(1.-smoothstep(L*.34,L*.49,d))*dicht;
      float br=w0*mix(.6,1.,f)*uVeld.y,h=h0*f;
      float a=i_g.z+position.z*2.0944;
      // vanuit de lucht is een spriet kleiner dan een beeldpunt
      h*=1.-smoothstep(6.,13.,uOog.y);
      vec2 ri=vec2(cos(a),sin(a));
      // van bovenaf kijk je tegen de zijkant van een kaartje en zie je een streep: draai het naar je toe en leg het achterover
      vec2 kijk=b-uOog.xz;
      float hoogte=max(uOog.y-.3,0.),steil=smoothstep(1.9,3.6,hoogte)*smoothstep(.10,.50,hoogte/length(vec3(kijk,hoogte)));
      kijk/=max(length(kijk),.01);
      vec2 dwars=vec2(-kijk.y,kijk.x)*(ri.x*-kijk.y+ri.y*kijk.x<0.?-1.:1.);
      ri=normalize(mix(ri,dwars,steil*(.35+.35*r2)));
      vec2 nu=vec2(-ri.y,ri.x);
      if(hoog>.5&&position.z>1.5)h=0.;
      {
        vec2 e=ri*br*.46;
        float g1=gs(b+e),g2=gs(b-e);
        if(g1<1.5||g2<1.5||g1==9.||g2==9.||g1==7.||g2==7.){
          h*=.80;
        }
      }
      float y0=g==5.?-.28:op-.01,k3=fract(r3*7.+position.z*.37);
      float uitw=mix(.5*(k3-.5),.07,hoog);
      vec2 ho=b+ri*position.x*br+nu*((k3-.5)*.30*br*(1.-hoog)+.018*hoog+position.y*h*uitw);
      vec3 p=vec3(ho.x,y0+position.y*h,ho.y);
      float he=i_g.w*6.283;
      p.xz+=vec2(cos(he),sin(he))*position.y*h*mix(mix(.02,.20,r3*r3),1.3,plat);
      p.xz+=kijk*position.y*h*steil*1.5;
      float w=sin(uTijd*1.5+b.x*.6+b.y*.4)*.5+sin(uTijd*2.7+b.x*1.7)*.25;
      p.xz+=vec2(.8,.5)*w*position.y*position.y*h*.07;
      if(uWas.z>0.){
        // neerwaartse wind van de rotor: het gras gaat plat, van de helikopter af
        vec2 e=b-uWas.xy;
        float l=length(e),k=uWas.z*exp(-l*l/130.)*smoothstep(.3,2.5,l)*position.y;
        p.xz+=e/max(l,.1)*k*h*(.95+.35*sin(uTijd*19.-l*2.6+r*6.));
        p.y-=k*h*.55;
      }
      vP=p;
      float sx=r>.5?1.:-1.;
      if(hoog>.5){
        float cx=mod(cel,4.),cy=floor(cel/4.);
        vU=vec2((cx+position.x*sx*.98+.5)*.25,(cy+1.-position.y*hh-.004)/6.);
      } else{
        float cx=cel<1.5?0.:cel<3.5?1.:3.,cy=cel<3.5?2.:5.,hf=mod(cel,2.);
        vU=vec2((cx+position.x*sx*.975+.5)*.25,(cy+.5*hf+.498-position.y*.462)/6.);
      }
      vRt=g>13.5?vec4((position.x+.5)*br,position.y*h,h,r+position.z*.31+.01):vec4(0.);
      if(h<.012)p.y=-99.;
      vec3 o0=vec3(b.x,max(y0,0.)+.10,b.y);
      float zl=gebouwschaduw(o0,vec3(0.))*smoothstep(.02,.85,boomschaduw(o0));
      zl=nabijschaduw(o0,vec3(0.,.4,0.),zl);
      float ao=textureLod(tAO,kuv(b),0.).r*1.25;
      float g1=texture(tRuis,b*.0131).r,g2=texture(tRuis,b*.057).r;
      vK=mix(vec3(.74,.80,.76),vec3(1.14,1.18,1.12),g1*.65+g2*.35)*mix(.82,1.18,r3)*tint;
      if(uBuiten>.5&&buiten(kuv(b))){
        // het gras krijgt de tint van het weiland op de luchtfoto
        bool n=noord(b)>.5;
        vec3 f=n?textureLod(tFotoN,foton(b),2.).rgb:textureLod(tFotoB,fotob(b),2.).rgb;
        vK*=clamp(f/vec3(.085,.115,.030),.78,1.9);
        if(!n)zl*=textureLod(tZonB,fotob(b),0.).r;
      }
      vZ=EZ*zl;
      vA_=omgeving(vec3(0.,1.,0.))*ao;
      vB=vec4(0.);
      if(uBuiten>.5&&buiten(kuv(b))&&g>1.5&&g<5.5){
        // verderop zijn er geen sprieten meer: reken uit hoe omgeving.js de grond daar kleurt, dan zie je geen kring om je heen
        bool n=noord(b)>.5;
        vec3 f=n?textureLod(tFotoN,foton(b),0.).rgb:textureLod(tFotoB,fotob(b),0.).rgb;
        if(g==3.)f=mix(vec3(.066,.104,.021),f,.22);
        float gr=smoothstep(.0,.25,(f.g-max(f.r,f.b))/f.g);
        f=mix(f,echtgroen(f)*.95,gr);
        f=mix(f,vec3(.040,.052,.020),.75*smoothstep(.040,.016,dot(f,vec3(.3,.6,.1))));
        f*=.86+.28*(g1*.6+g2*.4);
        f=mix(f,jaargras(f,g1),gr);
        float sn=sneeuwdek(o0,vec3(0.,1.,0.),1.);
        f=mix(f,SNEEUW,sn)*(1.-.24*uRegen);
        gr*=1.-sn;
        float te=max(dot(normalize(o0-uOog),uZon),0.);
        float bz=n?1.:textureLod(tZonB,fotob(b),0.).r;
        vec3 z=EZ*bz*voerschaduw(o0,0.);
        vB=vec4(f*(z*mix(uZon.y,.235,gr)+vA_*mix(.92,.60,gr)*(.62+.38*bz))+f*vec3(2.5,2.3,1.)*z*(.03+te*te*.20)*.7*gr,max(smoothstep(KRING*.12,KRING*.42,d),max(steil*.65,smoothstep(2.,6.,hoogte))));
      }
      vH=min(1.,position.y*mix(1.55,1.,hoog));
      gl_Position=projectionMatrix*(viewMatrix*vec4(p,1.));
    }
  `;
const grasFrag =
  KOP +
  LICHT +
  JAAR +
  FOTO +
  FOTON +
  `
    in vec2 vU;
    in vec3 vP,vZ,vA_,vK;
    in float vH;
    in vec4 vB,vRt;
    uniform sampler2D tBlad,tRand,tVlak;
    uniform float uBuiten;
    out vec4 o;
    float toeval(float n){
      return fract(sin(n*91.345)*47453.5453);
    }
    // hoeveel een halm van 2*d breed van dit beeldpunt bedekt
    float halm(float p,float d,float w){
      return clamp((d-abs(p))/w+.5,0.,1.)*min(1.,2.*d/w+.25);
    }
    // riet: per kaartje zes stengels met afhangend blad en een pluim; kleur en dekking
    vec4 riet(vec2 u,float H,float zaad){
      vec2 w=max(fwidth(u),vec2(.0015));
      float dor=clamp(uJaar.y*.75+uJaar.z,0.,1.),dek=0.,lx=length(w);
      vec3 k=mix(vec3(.078,.100,.034),vec3(.25,.19,.095),dor);
      for(int i=0;i<6;i++){
        float n=float(i)+floor(zaad*977.)*7.,a=toeval(n),b=toeval(n+.37),c=toeval(n+.71),
          top=H*(.66+.34*b),y=u.y/max(top,.1),x=u.x-(float(i)+.25+.5*a)*.13-(c-.5)*.30*y*y;
        if(y>1.)continue;
        // de stengel
        float s=halm(x,.0055-.002*y,w.x);
        vec3 kl=mix(vec3(.105,.120,.045),vec3(.27,.21,.105),max(dor,.55*smoothstep(.45,.0,y)));
        // om en om een blad, dat opzij en dan naar beneden buigt
        float t=abs(x),z=.23+.08*b,kant=x>0.?0.:1.,boog=.85*t-1.9*t*t,v=(u.y-boog-.12*b)/z,m=(floor(v*.5-kant*.5+.5)*2.+kant),
          d=(v-m)*z,lang=.20+.13*toeval(n+m*3.1);
        float bl=t<lang&&m>.5&&m*z<top*.86?halm(d,.0125*sqrt(max(1.-t/lang,0.)),lx):0.;
        bl*=1.-.55*dor*step(.4,toeval(n+m*5.3));
        vec3 kb=mix(mix(vec3(.050,.082,.026),vec3(.098,.128,.042),toeval(n+m)),vec3(.25,.19,.095),dor);
        // de pluim hangt een beetje naar een kant: sprieten die schuin omhoog staan, onderin het breedst
        float q=(u.y-top*.85)/(top*.15),pl=0.;
        if(q>0.&&b>.45){
          float px=x-(c-.5)*.07*q*q,h=(u.y-abs(px)*1.7)*46.+a*9.+(px>0.?.5:0.),ruw=toeval(floor(h)+n*1.7+step(0.,px)*13.);
          pl=halm(px,.030*pow(q,.4)*pow(1.-q,.75)*(.45+.75*ruw),w.x)*mix(1.-.75*smoothstep(.55,.8,fract(h)),.75,smoothstep(.15,.6,w.y*46.));
        }
        vec3 kp=mix(mix(vec3(.082,.058,.040),vec3(.135,.105,.068),c),vec3(.29,.235,.155),max(dor,.25*a));
        float al=max(max(s,bl),pl);
        k=mix(k,pl>max(s,bl)?kp:bl>s?kb:kl,al>dek?min(1.,al*2.5):al*.4);
        dek=max(dek,al);
      }
      // van verder af zijn de halmen dunner dan een beeldpunt: dan telt de hele pol
      float ver=smoothstep(.006,.030,lx);
      return vec4(k,min(1.,dek*(1.+1.6*ver)+ver*.34*smoothstep(.10,-.10,u.y/max(H,.1)-.45-.40*toeval(floor(u.x*17.)+zaad*31.))
        *smoothstep(.02,.20,u.x)*smoothstep(.78,.50,u.x)));
    }
    void main(){
      // rand van het gras: per spriet net wat verder of minder ver, dat geeft een losse overgang naar de weg
      vec2 kv=kuv(vP.xz);
      float ra=textureLod(tRand,kv,0.).r;
      if(uBuiten>.5&&buiten(kv)){
        float v=noord(vP.xz)>.5?textureLod(tFotoN,foton(vP.xz),0.).a:textureLod(tVlak,fotob(vP.xz),0.).r;
        ra=clamp(.5+min(.75-v,v-.25)*6.,0.,1.);
      }
      float sp=fract(sin(floor(vU.x*300.)*12.9898)*43758.5);
      bool rt=vRt.w>0.;
      if(!rt&&ra<.50+.20*(sp-.30)-max(vP.y,0.)*(.08+.62*sp))discard;
      float vh=mix(vH,1.,(1.-smoothstep(.50,.88,ra))*.60);
      vec4 t=rt?riet(vRt.xy,vRt.z,vRt.w):texture(tBlad,vU,LB);
      if(rt?t.a<.06+.88*ign(gl_FragCoord.xy):t.a*1.2*smoothstep(-.03,.10,vH)<mix(.14,.86,ign(gl_FragCoord.xy)))discard;
      vec3 V=normalize(vP-uOog);
      float te=max(dot(V,uZon),0.);
      te*=te;
      vec3 a=mix(jaargras(echtgroen(t.rgb)*vK,sp),SNEEUW,uJaar.z*.22*sp);
      if(rt){
        // onderin staat het riet in zijn eigen schaduw
        vh=mix(.18,1.,smoothstep(.0,.75,vRt.y/max(vRt.z,.1)));
        a=mix(t.rgb*(.85+.3*fract(vRt.w*7.)),SNEEUW,uJaar.z*smoothstep(.80,1.,vRt.y/max(vRt.z,.1))*.45);
      }
      vec3 c=a*(vZ*(.07+vh*.20)+vA_*(.24+.82*vh));
      c+=a*vec3(2.5,2.3,1.)*vZ*(.06+.94*vh)*(.07+te*te*.42)+a*vec3(1.3,1.35,.6)*vA_*vh*.16;
      c+=(vZ*.006+vA_*.024)*vh;
      // een pol steekt uit de sneeuw: onderin is hij zo wit als de grond, naar boven zie je de bevroren sprieten
      c=mix(c,SNEEUW*(vZ*uZon.y+vA_*.92),rt?0.:uJaar.z*mix(1.,.05,smoothstep(.0,.30,vH)));
      c=mix(c,vB.rgb*mix(.75+.4*vh,1.14+.1*(vh-.5),smoothstep(2.2,5.,uOog.y)),vB.w*(1.-.8*uJaar.z));
      o=vec4(klaar(c*PI1,vP),1.);
    }
  `;
const diepBlad = [
  KOP +
    PLAATS +
    `
      in vec3 position;
      in vec2 a_u;
      uniform mat4 projectionMatrix,viewMatrix;
      out vec2 vU;
      void main(){
        vec3 l=position*.001*i_a.w;
        l.xz=dr(i_a.z)*l.xz;
        vU=a_u;
        gl_Position=projectionMatrix*(viewMatrix*vec4(l+vec3(i_a.x,0.,i_a.y),1.));
      }
    `,
  KOP +
    `in vec2 vU;uniform sampler2D tBlad;uniform float uDruk;out vec4 o;void main(){if(uDruk>.5&&textureLod(tBlad,vU,1.6).a<.5)discard;o=vec4(1.);}`,
];

function raak(g) {
  // richtingen van elk kaartje, uit de hoekpunten
  const p = g.attributes.position,
    u = g.attributes.a_u,
    n = p.count,
    A = new Int8Array(n * 4),
    B = new Int8Array(n * 4);
  for (let i = 0; i + 3 < n; i += 4) {
    let x = p.getX(i + 1) - p.getX(i),
      y = p.getY(i + 1) - p.getY(i),
      z = p.getZ(i + 1) - p.getZ(i),
      l = (127 / (Math.hypot(x, y, z) || 1)) * (u.getX(i + 1) > u.getX(i) ? 1 : -1),
      a = p.getX(i + 3) - p.getX(i),
      b = p.getY(i + 3) - p.getY(i),
      c = p.getZ(i + 3) - p.getZ(i),
      m = 127 / (Math.hypot(a, b, c) || 1);
    for (let k = 0; k < 4; k++) {
      const j = (i + k) * 4;
      A[j] = x * l;
      A[j + 1] = y * l;
      A[j + 2] = z * l;
      A[j + 3] = Math.min(127, Math.hypot(x, y, z) * 0.025);
      B[j] = a * m;
      B[j + 1] = b * m;
      B[j + 2] = c * m;
    }
  }
  g.setAttribute('a_t', new T.BufferAttribute(A, 4, true));
  g.setAttribute('a_b', new T.BufferAttribute(B, 4, true));
}
/** hoe ver een model reikt vanaf zijn plek op de grond, in meters */
export function reik(g) {
  const p = g.attributes.position;
  let r = 0;
  for (let i = 0; i < p.count; i++) r = Math.max(r, Math.hypot(p.getX(i), p.getY(i), p.getZ(i)) * 0.001);
  return r;
}
/** Zet vooraan in de lijst wat in beeld is; van de rest blijft bewaard waar het staat. Geeft hoeveel, en of er iets schoof. */
export function vooraan(a, b, n, ziet) {
  const A = new Uint32Array(a.buffer, a.byteOffset, n * 4),
    B = new Uint32Array(b.buffer, b.byteOffset, n);
  let v = 0,
    anders = false;
  for (let i = 0; i < n; i++) {
    if (!ziet(a[i * 4], a[i * 4 + 1], a[i * 4 + 3])) continue;
    if (i !== v) {
      anders = true;
      for (let k = 0; k < 4; k++) [A[v * 4 + k], A[i * 4 + k]] = [A[i * 4 + k], A[v * 4 + k]];
      [B[v], B[i]] = [B[i], B[v]];
    }
    v++;
  }
  return [v, anders];
}
class Bos {
  // instanties van een model
  constructor(geo, mat, max) {
    this.g = new T.InstancedBufferGeometry();
    for (const k in geo.attributes) this.g.setAttribute(k, geo.attributes[k]);
    if (geo.index) this.g.setIndex(geo.index);
    this.max = 0;
    this.ruimte(max);
    this.g.boundingSphere = new T.Sphere(new T.Vector3(), 1e4);
    this.o = new T.Mesh(this.g, mat);
    this.o.frustumCulled = false;
    this.o.matrixAutoUpdate = false;
    this.g.instanceCount = 0;
  }
  ruimte(n) {
    this.g.dispose();
    this.max = n;
    this.a = new Float32Array(n * 4);
    this.b = new Uint8Array(n * 4);
    this.A = new T.InstancedBufferAttribute(this.a, 4).setUsage(T.DynamicDrawUsage);
    this.B = new T.InstancedBufferAttribute(this.b, 4, true).setUsage(T.DynamicDrawUsage);
    this.g.setAttribute('i_a', this.A);
    this.g.setAttribute('i_b', this.B);
  }
  begin() {
    this.n = 0;
  }
  zet(x, z, r, s, t0, t1, t3, t2 = 0) {
    let n = this.n;
    if (n >= this.max) {
      const a = this.a,
        b = this.b;
      this.ruimte(Math.ceil(this.max * 1.7) + 8);
      this.a.set(a);
      this.b.set(b);
    }
    const i = n * 4;
    this.a[i] = x;
    this.a[i + 1] = z;
    this.a[i + 2] = r;
    this.a[i + 3] = s;
    this.b[i] = t0;
    this.b[i + 1] = t1;
    this.b[i + 2] = t2;
    this.b[i + 3] = t3;
    this.n++;
  }
  snij(ziet) {
    const [v, anders] = vooraan(this.a, this.b, this.n, ziet);
    this.g.instanceCount = v;
    if (anders) this.stuur();
  }
  eind() {
    this.g.instanceCount = this.n;
    this.o.visible = this.n > 0;
    this.stuur();
  }
  stuur() {
    if (this.n) {
      this.A.clearUpdateRanges();
      this.A.addUpdateRange(0, this.n * 4);
      this.A.needsUpdate = true;
      this.B.clearUpdateRanges();
      this.B.addUpdateRange(0, this.n * 4);
      this.B.needsUpdate = true;
    }
  }
}
export class Groen {
  constructor(sc, U, buf, info, ding, dmeta) {
    this.sc = sc;
    sc.onBeforeRender = (R, _, cam) => this.snij(cam);
    this.U = U;
    this.info = info;
    this.kr = 1;
    this.eng = 1; // korter dan 1 waar veel bomen op een kluit staan, zie druk()
    this.krap = 1; // idem voor huizen: die komen pas aan de beurt als de bomen niet minder kunnen
    this.rem = 1; // korter dan 1 als er te veel in beeld staat, zie telling()
    this.vol = false;
    const geo = {},
      V = new Uint8Array(buf);
    for (const n in info.mesh) {
      const [nv, ni, p, nn, u, i] = info.mesh[n],
        hout = n.endsWith('hout'),
        g = new T.BufferGeometry();
      g.setAttribute('position', new T.BufferAttribute(new Int16Array(buf, p, nv * 3), 3));
      g.setAttribute('a_n', new T.BufferAttribute(new Int8Array(buf, nn, nv * 4), 4, true));
      g.setAttribute(
        'a_u',
        hout
          ? new T.BufferAttribute(
              Float32Array.from(new Int16Array(buf, u, nv * 2), (q) => q * 0.001),
              2,
            )
          : new T.BufferAttribute(new Uint16Array(buf, u, nv * 2), 2, true),
      );
      const I = new Uint16Array(buf, i, ni);
      // hout van bomen verderop: 2 cm verschil is daar een half beeldpunt, en het scheelt de helft van de driehoeken
      const licht = n.endsWith('_1_hout') ? Uint16Array.from(dunner(g.attributes.position.array, I, 0.3, 20)) : I;
      g.setIndex(new T.BufferAttribute(licht, 1));
      if (!hout) raak(g);
      geo[n] = g;
    }
    {
      const u = geo.b7_0_blad.attributes.a_u,
        X = [0, 1, 2, 3].map((i) => u.array[i * 2]),
        Y = [0, 1, 2, 3].map((i) => u.array[i * 2 + 1]),
        D = den([Math.min(...X), Math.max(...X), Y[0], Y[3]]);
      for (const n in D) {
        const hout = n.endsWith('hout'),
          g = new T.BufferGeometry();
        g.setAttribute('position', new T.BufferAttribute(D[n].p, 3));
        g.setAttribute('a_n', new T.BufferAttribute(D[n].n, 4, true));
        g.setAttribute('a_u', new T.BufferAttribute(D[n].u, 2, !hout));
        g.setIndex(new T.BufferAttribute(D[n].I, 1));
        if (!hout) raak(g);
        geo[n] = g;
      }
      info.boom[DEN] = DENMAAT;
    }
    this.geo = geo;
    const lees = (n, f) => {
      const [o, c, sc] = dmeta[n],
        d = new DataView(ding, o, c * 8),
        r = [];
      for (let i = 0; i < c; i++)
        r.push(
          f(
            d.getInt16(i * 8, true) * 0.05,
            -d.getInt16(i * 8 + 2, true) * 0.05,
            (d.getUint8(i * 8 + 4) / 256) * 6.28318,
            d.getUint8(i * 8 + 5) / sc,
            d.getUint8(i * 8 + 6),
            d.getUint8(i * 8 + 7),
          ),
        );
      return r;
    };
    this.lees = lees;
    const soorten = Object.keys(info.boom)
      .map(Number)
      .sort((a, b) => a - b);
    this.soorten = soorten;
    this.bomen = lees('boom', (x, z, r, h, k, t) => ({
      x,
      z,
      r,
      s: h / info.boom[k].H,
      h,
      k,
      t,
      t2: (x * 71 + z * 37) & 255,
      f: (x * 13 + z * 57) & 255,
    })).filter((b) => !linde(b.x, b.z));
    this.rb = new Map();
    this.bomen.forEach((b) => this.plant(b));
    this.g = new T.Group();
    sc.add(this.g);
    this.V = {};
    this.lod = [{ value: new T.Vector4() }, { value: new T.Vector4() }, { value: new T.Vector4() }];
    U.uWind = { value: 1 };
    const eigen = (o) => {
      const m = {};
      for (const k in U) m[k] = U[k];
      for (const k in o) m[k] = o[k];
      return m;
    };
    this.eigen = eigen;
    for (const k of soorten) {
      const b = info.boom[k],
        kroon = { value: new T.Vector3(b.cz, b.R * 1.06, b.rz * 1.06) },
        v = { b, kroon, l: [] };
      for (const l of [0, 1]) {
        const UL = eigen({
          uKroon: kroon,
          uLod: this.lodU(k, l),
          uDicht: { value: ((2.2 * b.R) / 4) * (1 / (b.R / 4)) * 0.3 * 1 },
          uPlaatje: { value: 0 },
          uFijn: { value: l ? 0 : 1 },
          uDoor: { value: 1 },
          uKant: { value: 0.42 },
          uBerk: { value: b.naam === 'berk' ? 1 : k === DEN ? 2 : 0 },
          uLoof: { value: loofVan(b.naam) },
        });
        UL.uDicht.value = 0.17;
        const blad = new Bos(geo[`b${k}_${l}_blad`], RUW(bladVert, bladFrag, UL, { side: T.DoubleSide }), l ? 300 : 40),
          hout = new Bos(geo[`b${k}_${l}_hout`], RUW(houtVert, houtFrag, UL), l ? 300 : 40);
        blad.o.renderOrder = 3;
        hout.o.renderOrder = 2;
        this.g.add(blad.o, hout.o);
        v.l.push({ blad, hout, UL });
      }
      this.V[k] = v;
    }
    const plat = new T.BufferGeometry();
    plat.setAttribute('position', new T.BufferAttribute(new Float32Array([-0.5, 0, 0.5, 0, 0.5, 1, -0.5, 1]), 2));
    plat.setIndex([0, 1, 2, 0, 2, 3]);
    this.plat = plat;
    // struiken in een rooster
    this.st = lees('struik', (x, z, r, h, k, t) => [x, z, r, h, k, t]).filter(
      (s) => !linde(s[0], s[1]) && !beton(s[0], s[1]),
    );
    this.rst = new Map();
    /** wild(i, j) geeft de struiken buiten het dorp in dat vak, of null als het land er nog niet is; zie motor.js */
    this.wild = null;
    this.gevuld = new Set();
    for (const s of this.st) {
      const k = (Math.floor(s[0] / 20) + 500) * 1000 + Math.floor(s[1] / 20) + 500;
      let q = this.rst.get(k);
      q || this.rst.set(k, (q = []));
      q.push(s);
    }
    this.S = [];
    for (let k = 0; geo[`s${k}_0`]; k++) {
      const l = [];
      for (const j of [0, 1]) {
        const UL = eigen({
          uKroon: { value: new T.Vector3(0.5, 0.62, 0.55) },
          uLod: { value: new T.Vector4(j ? 24 : 0, j ? 100 : 24, 0, 2.5) },
          uDicht: { value: 1.05 },
          uPlaatje: { value: 0 },
          uFijn: { value: j ? 0 : 1 },
          uDoor: { value: k === 11 ? 0.12 : 1 },
          uKant: { value: 0.42 },
          uLoof: { value: k === 11 ? LOOF.groen : k % 3 ? LOOF.groen : -1 },
        });
        const b = new Bos(geo[`s${k}_${j}`], RUW(bladVert, bladFrag, UL, { side: T.DoubleSide }), 200);
        b.o.renderOrder = 3;
        this.g.add(b.o);
        l.push({ b, UL });
      }
      this.S.push(l);
    }
    // heggenrand
    const [ho, hn] = dmeta.haag,
      H = new Int16Array(ding, ho, hn * 8);
    this.hg = new Map();
    for (let i = 0; i < hn; i++) {
      const q = H.subarray(i * 8, i * 8 + 8);
      this.heg(...[...q.subarray(0, 4)].map((v) => v * 0.05), q[4] * 0.01, q[5] * 0.01, [
        (q[6] >> 8) / 50,
        (q[6] & 255) / 50,
        q[7] / 50,
      ]);
    }
    this.maakRand();
    this.maakGras();
    this.diep = RUW(diepBlad[0], diepBlad[1], { tBlad: U.tBlad, uDruk: { value: 1 } }, { side: T.DoubleSide });
    this.diepH = RUW(diepBlad[0], diepBlad[1], { tBlad: U.tBlad, uDruk: { value: 0 } });
  }
  /** losse blaadjes op een heg van x0,y0 naar x1,y1 in meters, in vakken van 20 m */
  heg(x0, y0, x1, y1, hoog, dik, tint) {
    const L = Math.hypot(x1 - x0, y1 - y0),
      m = Math.max(1, Math.ceil(L / 12));
    for (let j = 0; j < m; j++) {
      const a = j / m,
        b = (j + 1) / m,
        s = [x0 + (x1 - x0) * a, -(y0 + (y1 - y0) * a), x0 + (x1 - x0) * b, -(y0 + (y1 - y0) * b), hoog, dik, ...tint],
        k = (Math.floor((s[0] + s[2]) / 40) + 500) * 1000 + Math.floor((s[1] + s[3]) / 40) + 500;
      let r = this.hg.get(k);
      r || this.hg.set(k, (r = []));
      r.push(s);
    }
  }
  // bomen in vakken van 40 m, zodat alleen de buurt wordt bekeken
  plant(b) {
    const k = (Math.floor(b.x / 40) + 500) * 1000 + Math.floor(b.z / 40) + 500;
    let q = this.rb.get(k);
    q || this.rb.set(k, (q = []));
    q.push(b);
  }
  // bosjes, houtwallen en bossen buiten het dorp, herkend op de luchtfoto
  /** per = vakjes per meter; een tweede keer komen ze erbij */
  omgeving(buf, per) {
    const // per soort op de foto: struikje, loofboom, donker bos, naaldbos
      keus = [
        [9, 3, 9, 4],
        [2, 10, 2, 3],
        [10, 2],
        [DEN, DEN, DEN, DEN, 7],
      ],
      bij = [];
    for (let i = 0, d = new DataView(buf); i < d.byteLength / 8; i++) {
      const o = i * 8,
        s = d.getUint8(o + 5),
        t = d.getUint8(o + 7),
        k = keus[s][t % keus[s].length],
        B = this.info.boom[k],
        b = {
          x: d.getInt16(o, true) / per,
          z: -d.getInt16(o + 2, true) / per,
          r: t * 0.0246,
          s: (d.getUint8(o + 4) / 10 / B.H + d.getUint8(o + 6) / 20 / B.R) / 2,
          k,
          t: (t * 37) % 250,
          t2: (t * 91) & 255,
          f: (t * 13) & 255,
          donker:
            s === 3
              ? 40 + (t % 70)
              : s === 2
                ? 170 + (t % 85)
                : d.getUint8(o + 6) > 84
                  ? 105 + (t % 95)
                  : 30 + (t % 80),
        };
      // ver weg staan minder en bredere bomen, maar een den van dertig meter bestaat hier niet
      if (s === 3) b.s = Math.min(b.s, (k === DEN ? 21 : 17) / B.H);
      b.h = b.s * B.H;
      this.plant(b);
      bij.push(b);
    }
    // door elkaar: een lichte stand tekent alleen het eerste deel van de lijst
    const al = this.buitenbomen || [],
      n = al.length + bij.length,
      alles = [];
    for (let a = 0, b = 0; a + b < n;)
      alles.push(b >= bij.length || (a < al.length && a * bij.length <= b * al.length) ? al[a++] : bij[b++]);
    this.buitenbomen = alles;
    this.vulPlaatjes();
  }
  // alle bomen als plaatje: een vaste lijst per soort, de videokaart laat weg wat dichtbij staat
  vulPlaatjes() {
    if (!this.P) return;
    this.kant = this.sp = null;
    for (const k of this.soorten) {
      const p = this.P[k];
      p.begin();
      for (const b of this.bomen) if (b.k === k) p.zet(b.x, b.z, b.r, b.s, b.t, b.t2, b.f);
      p.dorp = p.n;
      for (const b of this.buitenbomen || []) if (b.k === k) p.zet(b.x, b.z, b.r, b.s, b.t, b.t2, b.f, b.donker);
      p.eind();
    }
    this.aandeel(this.deel ?? 1);
  }
  /** de bomen die je in de lak ziet; pas opnieuw uitzoeken als je een eind verder bent */
  spiegel(x, z, ver) {
    if (!this.P || (this.sp && Math.hypot(x - this.sp[0], z - this.sp[1]) < ver * 0.15)) return;
    this.sp = [x, z];
    for (const k of this.soorten) this.P[k].spiegel.begin();
    for (const b of [...this.bomen, ...(this.buitenbomen || [])])
      if (Math.abs(b.x - x) < ver && Math.abs(b.z - z) < ver)
        this.P[b.k].spiegel.zet(b.x, b.z, b.r, b.s, b.t, b.t2, b.f, b.donker);
    for (const k of this.soorten) this.P[k].spiegel.eind();
  }
  // hoeveel van de bomen buiten het dorp getekend worden
  aandeel(f) {
    this.deel = f;
    for (const k of this.soorten) {
      const p = this.P?.[k];
      if (p) p.vol = p.dorp + Math.round((p.n - p.dorp) * f);
    }
    this.kant = null;
  }
  /**
   * Alleen de bomen van dichtbij die in dit beeld vallen. De lijst van bij() is ruimer, want die blijft een paar stappen
   * staan. Hier komt wat in beeld is vooraan en wordt de rest niet getekend. Rond de grens tussen twee niveaus staat een
   * boom in beide lijsten; het model dat overgang() toch helemaal wegpoetst, valt hier ook af.
   */
  snij(cam) {
    if (cam.parent) return; // de spiegeling op een auto tekent alleen plaatjes
    const F = (this.F ||= new T.Frustum()).setFromProjectionMatrix(
        (this.FM ||= new T.Matrix4()).multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse),
      ),
      bol = (this.Fb ||= new T.Sphere()),
      oog = this.U.uOog.value,
      hoog = this.U.uVlieg.value.z;
    const kies = (q, lod, midden, r) => {
      const { x: van, y: tot, w: rand } = lod.value,
        d0 = van > 0 ? van - rand - 0.01 : -1,
        d1 = tot + rand + 0.01;
      q.snij((x, z, s) => {
        const d = Math.hypot(x - oog.x, z - oog.z, hoog);
        if (d < d0 || d > d1) return false;
        bol.center.set(x, midden * s, z);
        bol.radius = r * s + 0.5;
        return F.intersectsSphere(bol);
      });
    };
    for (const k of this.soorten) {
      const { R, H } = this.info.boom[k],
        r = Math.hypot(R * 1.3, H * 0.55);
      for (const l of this.V[k].l) for (const q of [l.blad, l.hout]) kies(q, l.UL.uLod, H * 0.5, r);
    }
    for (const l of this.S) for (const q of l) kies(q.b, q.UL.uLod, 0, (q.reik ||= reik(q.b.g)));
  }
  /**
   * De plaatjes aan de kant waar je heen kijkt, in een eigen korte lijst. De spiegeling op een auto kijkt alle kanten op en
   * tekent de hele lijst, net als wie recht naar beneden kijkt. Wat voorbij de zichtgrens staat is helemaal in de lucht
   * opgegaan en valt ook af. De lijst blijft staan tot je een stuk verder bent of draait.
   */
  kiesPlaatjes(cx, cz, kx, kz, hoek, alles, hh) {
    this.rondom = alles;
    if (alles || !this.P) return;
    const k = this.kant,
      ver = this.U.uVer.value.y,
      stap = 8 + hh * 0.1;
    if (
      k &&
      Math.hypot(cx - k[0], cz - k[1]) < stap &&
      kx * k[2] + kz * k[3] > 0.9988 && // 0,05 rad
      Math.abs(hoek - k[4]) < 0.01 &&
      Math.abs(ver - k[5]) < k[5] * 0.01 &&
      Math.abs(hh - k[6]) < stap
    )
      return;
    this.kant = [cx, cz, kx, kz, hoek, ver, hh];
    const sh = Math.sqrt(1 - hoek * hoek),
      d2 = (ver * 1.01 + stap + 10) ** 2;
    for (const n of this.soorten) {
      const { a, b, vol, zicht } = this.P[n],
        R = this.info.boom[n].R * 1.3;
      zicht.begin();
      for (let i = 0; i < vol * 4; i += 4) {
        const dx = a[i] - cx,
          dz = a[i + 1] - cz;
        const q2 = dx * dx + dz * dz;
        if (q2 > d2) continue;
        // schuin omlaag zie je in de hoeken van het beeld verder opzij
        const m = R * a[i + 3] + stap + 2 + (hh && 0.7 * Math.max(0, hh + 9 - 0.36 * Math.sqrt(q2)));
        if (Math.abs(dx * kz - dz * kx) * hoek - (dx * kx + dz * kz) * sh > m) continue;
        zicht.zet(a[i], a[i + 1], a[i + 2], a[i + 3], b[i], b[i + 1], b[i + 3], b[i + 2]);
      }
      zicht.eind();
    }
  }
  /** top van de boom die boven deze plek hangt, 0 als er geen is */
  kroonhoogte(x, z) {
    let h = 0;
    const a = Math.floor(x / 40) + 500,
      b = Math.floor(z / 40) + 500;
    for (let i = a - (x - (a - 500) * 40 < 8 ? 1 : 0); i <= a + (x - (a - 500) * 40 > 32 ? 1 : 0); i++)
      for (let j = b - (z - (b - 500) * 40 < 8 ? 1 : 0); j <= b + (z - (b - 500) * 40 > 32 ? 1 : 0); j++)
        for (const q of this.rb.get(i * 1000 + j) || []) {
          const R = this.info.boom[q.k].R * q.s * 0.86,
            d = ((q.x - x) ** 2 + (q.z - z) ** 2) / (R * R);
          if (d < 1) h = Math.max(h, q.h * (0.55 + 0.42 * Math.sqrt(1 - d)));
        }
    return h;
  }
  lodU(k, l) {
    const u = { value: new T.Vector4() };
    (this.LU ||= []).push([k, l, u]);
    return u;
  }
  zetLod(f) {
    this.kr = f;
    for (const [k, l, u] of this.LU) {
      const b = this.info.boom[k],
        [d0, d1] = this.grens(b.H);
      l === 0 ? u.value.set(0, d0, 0, 2.5) : l === 1 ? u.value.set(d0, d1, 0, 3) : u.value.set(d1, 9999, 0, 3);
    }
  }
  /**
   * Midden tussen de bomen staan er zo veel dichtbij dat het te zwaar wordt. Daar begint het lichtere model wat eerder, tot
   * 0,7 van de gewone afstand. Het loopt geleidelijk mee met waar je bent, dus je ziet het niet verspringen. Van boven niet.
   */
  druk(cx, cz, hh) {
    let w = 0;
    for (let i = Math.floor((cx - 90) / 40); i <= Math.floor((cx + 90) / 40); i++)
      for (let j = Math.floor((cz - 90) / 40); j <= Math.floor((cz + 90) / 40); j++)
        for (const b of this.rb.get((i + 500) * 1000 + j + 500) || [])
          w += Math.max(0, 1 - Math.hypot(b.x - cx, b.z - cz) / 90);
    const eng = Math.min(1, Math.max(0.7, Math.sqrt(65 / Math.max(w, 1))));
    return (1 - (1 - eng) * Math.max(0, 1 - hh / 10)) * this.rem;
  }
  /**
   * n = driehoeken in het laatste beeld, max = hoeveel er hooguit in mogen. Bij veel verkeer geeft het groen ruimte: het
   * lichtere model begint per beeld een klein stukje eerder, en gaat later nog langzamer terug. Zonder max gebeurt er niets.
   */
  telling(n, max) {
    this.vol = !!max && n > max && this.krap > 0.4;
    if (this.vol) {
      // ver erboven gaat het harder: wie hard rijdt is anders al voorbij voordat het lichter wordt
      const stap = 0.01 + Math.min(0.05, (n / max - 1) * 0.2);
      if (this.rem > 0.7) this.rem = Math.max(0.7, this.rem * (1 - stap));
      else this.krap = Math.max(0.4, this.krap * (0.99 - stap));
    } else if (!max) this.rem = this.krap = 1;
    else if (n < max * 0.97) {
      if (this.krap < 1) this.krap = Math.min(1, this.krap + 0.0005);
      else this.rem = Math.min(1, this.rem + 0.0005);
    }
  }
  grens(H) {
    const f = this.kr * this.eng;
    return [(9 + H * 1.55) * f, (30 + H * 5.2) * f];
  }
  // plaatjes van elke boom vanuit 8 richtingen, gemaakt met dezelfde shader; px voor ooghoogte, pxh voor drie hoogten daarboven
  plaatjes(R, px, pxh = px >> 1) {
    const n = this.soorten.length,
      vel = (p, kolommen) =>
        new T.WebGLRenderTarget(p * kolommen, p * n, {
          samples: 4,
          generateMipmaps: true,
          minFilter: T.LinearMipmapLinearFilter,
          magFilter: T.LinearFilter,
          depthBuffer: true,
        });
    this.rt = vel(px, 8);
    this.rh = vel(pxh, 24);
    this.tekenPlaatjes(R);
    this.P = {};
    this.soorten.forEach((k, i) => {
      const { b } = this.V[k];
      const UL = this.eigen({
        tPlaat: { value: this.rt.texture },
        tPlaatH: { value: this.rh.texture },
        uCel: { value: new T.Vector4(1, 1 / n, b.R * 2.5, b.H * 1.06) },
        uSoort: { value: i },
        uLoof: { value: loofVan(b.naam) },
        uLod: this.lodU(k, 2),
      });
      const stof = RUW(plaatVert, plaatFrag, UL, { side: T.DoubleSide }),
        p = new Bos(this.plat, stof, 200),
        z = (p.zicht = new Bos(this.plat, stof, 200)),
        s = (p.spiegel = new Bos(this.plat, stof, 200));
      p.o.renderOrder = z.o.renderOrder = s.o.renderOrder = 4;
      // per beeld een van de drie: de hele lijst, alleen de kant waar je heen kijkt, of voor de lak alleen van dichtbij
      const lak = (cam) => cam.parent?.type === 'CubeCamera',
        heel = (cam) => !lak(cam) && this.rondom !== false;
      p.o.onBeforeRender = (R, sc, cam) => (p.g.instanceCount = heel(cam) ? p.vol : 0);
      z.o.onBeforeRender = (R, sc, cam) => (z.g.instanceCount = heel(cam) || lak(cam) ? 0 : z.n);
      s.o.onBeforeRender = (R, sc, cam) => (s.g.instanceCount = lak(cam) ? s.n : 0);
      this.g.add(p.o, z.o, s.o);
      this.P[k] = p;
    });
    this.zetLod(this.kr);
    this.vulPlaatjes();
  }
  /** de plaatjes (opnieuw) tekenen: bij het begin en als het een ander seizoen wordt */
  tekenPlaatjes(R) {
    const { rt, rh } = this,
      px = rt.width / 8,
      pxh = rh.width / 24;
    for (const q of [rt, rh]) {
      q.scissorTest = false;
      q.viewport.set(0, 0, q.width, q.height);
      R.setRenderTarget(q);
      R.setClearColor(0x000000, 0);
      R.clear();
      q.scissorTest = true;
    }
    const sc = new T.Scene(),
      cam = new T.OrthographicCamera(-1, 1, 1, -1, 1, 200),
      oog = this.U.uOog.value.clone(),
      wind = this.U.uWind.value;
    this.U.uWind.value = 0;
    const S0 = this.U.tS.value;
    this.U.tS.value = this.leeg ||= (() => {
      const t = new T.DataTexture(new Uint8Array(4), 2, 2, T.RedFormat);
      t.needsUpdate = true;
      return t;
    })();
    const B0 = this.U.tB.value,
      Z0 = this.U.tZV.value;
    {
      const w1 = new T.DataTexture(new Uint8Array(4).fill(255), 2, 2, T.RedFormat),
        w3 = new T.Data3DTexture(new Uint8Array(8).fill(255), 2, 2, 2);
      w1.needsUpdate = true;
      w3.format = T.RedFormat;
      w3.unpackAlignment = 1;
      w3.minFilter = w3.magFilter = T.LinearFilter;
      w3.needsUpdate = true;
      this.U.tB.value = w1;
      this.U.tZV.value = w3;
    }
    this.soorten.forEach((k, i) => {
      const v = this.V[k],
        b = v.b,
        L = v.l[0],
        w = b.R * 2.5,
        h = b.H * 1.06,
        bl = new Bos(this.geo[`b${k}_0_blad`], RUW(bladVert, bladFrag, {}, { side: T.DoubleSide }), 1),
        hu = new Bos(this.geo[`b${k}_0_hout`], RUW(houtVert, houtFrag, {}), 1);
      for (const q of [bl, hu]) {
        q.o.material.uniforms = this.eigen({
          uKroon: v.kroon,
          uLod: { value: new T.Vector4(0, 99999, 0, 1) },
          uDicht: L.UL.uDicht,
          uPlaatje: { value: 1 },
          uBerk: L.UL.uBerk,
          uFijn: { value: 0 },
          uDoor: { value: 1 },
          uKant: { value: 0.36 },
          uLoof: { value: loofVan(b.naam) },
        });
        q.begin();
        q.zet(0, 0, 0, 1, 128, 128, 0);
        q.eind();
        sc.add(q.o);
      }
      const maak = (doel, p, kolom, a, f) => {
        const g = (a * Math.PI) / 4,
          cf = Math.cos(f),
          sf = Math.sin(f),
          V = h * cf + (f ? w * sf : 0);
        cam.position.set(Math.sin(g) * cf * 90, h * 0.48 + sf * 90, Math.cos(g) * cf * 90);
        this.U.uOog.value.copy(cam.position);
        cam.lookAt(0, h * 0.48, 0);
        cam.left = -w / 2;
        cam.right = w / 2;
        cam.bottom = -V / 2;
        cam.top = V / 2;
        cam.updateProjectionMatrix();
        cam.updateMatrixWorld();
        doel.viewport.set(kolom * p, i * p, p, p);
        doel.scissor.set(kolom * p, i * p, p, p);
        R.setRenderTarget(doel);
        R.render(sc, cam);
      };
      for (let a = 0; a < 8; a++) {
        maak(rt, px, a, a, 0);
        HOEK.forEach((f, j) => maak(rh, pxh, j * 8 + a, a, +f));
      }
      sc.remove(bl.o, hu.o);
      bl.g.dispose();
      hu.g.dispose();
      bl.o.material.dispose();
      hu.o.material.dispose();
    });
    this.U.tS.value = S0;
    this.U.tB.value.dispose();
    this.U.tZV.value.dispose();
    this.U.tB.value = B0;
    this.U.tZV.value = Z0;
    this.U.uOog.value.copy(oog);
    this.U.uWind.value = wind;
    R.setRenderTarget(null);
  }
  maakRand() {
    const g = new T.BufferGeometry();
    g.setAttribute(
      'position',
      new T.BufferAttribute(new Int16Array([-500, 0, 0, 500, 0, 0, 500, 1000, 0, -500, 1000, 0]), 3),
    );
    g.setAttribute(
      'a_n',
      new T.BufferAttribute(
        new Int8Array([0, 110, 60, 120, 0, 110, 60, 120, 0, 110, 60, 120, 0, 110, 60, 120]),
        4,
        true,
      ),
    );
    const m = 0.004,
      x = 1 / 4,
      y = 5 / 6;
    g.setAttribute(
      'a_u',
      new T.BufferAttribute(
        new Float32Array([
          x + m,
          y + 1 / 6 - 0.001,
          x + 0.25 - m,
          y + 1 / 6 - 0.001,
          x + 0.25 - m,
          y + 0.003,
          x + m,
          y + 0.003,
        ]),
        2,
      ),
    );
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const v =
      KOP +
      LICHT +
      VLAKTE +
      `
        in vec3 position;
        in vec2 a_u;
        in vec4 i_a;
        in vec4 i_b;
        uniform mat4 projectionMatrix,viewMatrix;
        out vec2 vU;
        out vec3 vN,vP;
        flat out vec3 vTx,vTy,vT;
        flat out float vBr;
        flat out vec4 vJ;
        out vec4 vL,vA,vB;
        // i_b.z: 0 = opstaand takje op de rand, .5 = huid op de zijkant, 1 = huid bovenop
        void main(){
          float h=i_a.w,kz=i_b.z,huid=step(.25,kz),boven=step(.75,kz);
          vec3 b=vec3(i_a.x,h,i_a.y);
          vec2 kv=uOog.xz-b.xz;
          vec3 l=position*.001;
          vec3 r,u,uit;
          float s;
          float w1=i_b.y*6.283,w2=i_b.w*2.-1.;
          vec3 T_=vec3(cos(i_a.z),0.,sin(i_a.z)),Nz=vec3(-T_.z,0.,T_.x);
          if(dot(Nz.xz,kv)<0.)Nz=-Nz;
          if(huid>.5){
            uit=boven>.5?vec3(0.,1.,0.):Nz;
            vec3 q=boven>.5?Nz:vec3(0.,1.,0.);
            vec3 e1=T_*cos(w1)+q*sin(w1),e2=q*cos(w1)-T_*sin(w1);
            // op de zijkant bijna vlak: schuine kaartjes verdwijnen half in de heg en laten driehoeken zien
            float sch=mix(.32,1.,boven);
            r=normalize(e1+uit*w2*.30*sch);
            u=normalize(e2+uit*(fract(w1*3.7)-.5)*.6*sch);
            s=mix(.60,.76,i_b.y);
            l.y-=.5;
          } else{
            float a=atan(-kv.x,kv.y)+w2*.75;
            r=vec3(cos(a),0.,sin(a));
            u=normalize(vec3(0.,1.,0.)+Nz*.25*w2);
            uit=vec3(0.,1.,0.);
            s=mix(.44,.58,i_b.y);
            // alleen het topje van het takje, wat lager zit steekt anders als driehoek uit de zijkant
            l.y=mix(.70,1.,l.y)-.74;
          }
          vec3 p=b+r*l.x*s+u*l.y*s+uit*.05*huid*(1.-boven);
          vP=p;
          vBr=s*.36;
          vTx=r;
          vTy=u;
          vN=normalize(boven>.5||huid<.5?vec3(0.,1.,0.)+Nz*.25:Nz+vec3(0.,.30,0.));
          vU=a_u+vec2(.25*huid,0.);
          vU.y-=(1.-huid)*(1.-position.y*.001)*.70*.1627;
          vT=vec3(.80,.84,.86)*mix(.80,1.2,i_b.x);
          vJ=vec4(.30,.19,.035,.45*uJaar.y);
          float d=distance(b.xz,uOog.xz);
          vec3 bo=b+(boven>.5||huid<.5?vec3(0.,.10,0.):Nz*.12);
          float bs=nabijschaduw(bo,vec3(0.),gebouwschaduw(b,vec3(0.))*boomschaduw(b))*mix(1.,smoothstep(-.10,.25,dot(Nz,uZon)),huid*(1.-boven));
          vL=vec4(bs,mix(1.,.27+.36*smoothstep(0.,1.1,h),huid*(1.-boven)),1.-smoothstep(19.,25.,d),1.);
          plek(b+uit*.3,vA,vB);
          gl_Position=projectionMatrix*(viewMatrix*vec4(p,1.));
        }
      `;
    this.R = new Bos(
      g,
      RUW(
        v,
        bladFrag,
        this.eigen({
          uPlaatje: { value: 0 },
          uFijn: { value: 0 },
          uDoor: { value: 1 },
          uKant: { value: 0.42 },
          uLoof: { value: LOOF.groen },
        }),
        { side: T.DoubleSide },
      ),
      2500,
    );
    this.R.o.renderOrder = 3;
    this.g.add(this.R.o);
  }
  maakGras() {
    this.gr = [];
    for (const [L, n] of [
      [14, 7200],
      [42, 8800],
    ]) {
      const g = new T.InstancedBufferGeometry();
      {
        const P = [],
          I = [];
        for (let k = 0; k < 3; k++) {
          P.push(-0.5, 0, k, 0.5, 0, k, 0.5, 1, k, -0.5, 1, k);
          const o = k * 4;
          I.push(o, o + 1, o + 2, o, o + 2, o + 3);
        }
        g.setAttribute('position', new T.BufferAttribute(new Float32Array(P), 3));
        g.setIndex(I);
      }
      const a = new Float32Array(n * 4);
      let s = 7;
      const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < n; i++) {
        a[i * 4] = r() * L;
        a[i * 4 + 1] = r() * L;
        a[i * 4 + 2] = r() * 3.14159;
        a[i * 4 + 3] = r();
      }
      g.setAttribute('i_g', new T.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(T.DynamicDrawUsage));
      g.instanceCount = n;
      g.boundingSphere = new T.Sphere(new T.Vector3(), 1e4);
      const o = new T.Mesh(
        g,
        RUW(grasVert, grasFrag, this.eigen({ uVeld: { value: new T.Vector4(L, L > 20 ? 1.5 : 1, 0, 0) } }), {
          side: T.DoubleSide,
        }),
      );
      o.frustumCulled = false;
      o.matrixAutoUpdate = false;
      o.renderOrder = 4;
      Object.assign(o.userData, { n, alle: a, aan: n, L });
      this.g.add(o);
      this.gr.push(o);
    }
  }
  dichtheid(f) {
    for (const o of this.gr) {
      o.userData.aan = Math.round(o.userData.n * f);
      o.visible = f > 0;
    }
    this.gras = f > 0;
    this.R.o.visible = f > 0.3;
    this.rand = f > 0.3;
  }
  /** Alleen de pollen gras die in beeld kunnen komen; de shader zet ze zelf op hun plek rond de kijker. */
  kiesGras(cx, cz, kx, kz, hoek, alles) {
    const RUIM = 3; // zoveel meter speling: de lijst blijft staan tot je een stukje gelopen bent
    for (const o of this.gr) {
      if (!o.visible) continue;
      // onder de sneeuw steekt niet elke pol uit
      const { alle, L } = o.userData,
        aan = Math.round(o.userData.aan * (1 - 0.45 * this.U.uJaar.value.z)),
        at = o.geometry.attributes.i_g,
        uit = at.array,
        ver = (L * 0.49 + RUIM) ** 2,
        half = L / 2 + RUIM;
      const kan = (x, z) => {
        const q = x * x + z * z;
        if (q >= ver || !(alles || q < RUIM * RUIM || x * kx + z * kz > Math.sqrt(q) * hoek - RUIM)) return false;
        const g = this.soortGrond ? this.soortGrond(x + cx, z + cz) : 2;
        return g > 1 && g !== 7 && g !== 9; // op straat, tegels en water groeit niets, zie grasVert
      };
      let n = 0;
      for (let i = 0; i < aan * 4; i += 4) {
        const x = alle[i] - cx - L * Math.floor((alle[i] - cx) / L + 0.5),
          z = alle[i + 1] - cz - L * Math.floor((alle[i + 1] - cz) / L + 0.5),
          // vlak bij de rand kan een pol na een paar stappen aan de overkant staan
          x2 = L - Math.abs(x) < half ? x - Math.sign(x) * L : x,
          z2 = L - Math.abs(z) < half ? z - Math.sign(z) * L : z;
        if (!(kan(x, z) || (x2 !== x && kan(x2, z)) || (z2 !== z && kan(x, z2)))) continue;
        for (let k = 0; k < 4; k++) uit[n * 4 + k] = alle[i + k];
        n++;
      }
      o.geometry.instanceCount = n;
      at.clearUpdateRanges();
      at.addUpdateRange(0, n * 4);
      at.needsUpdate = true;
    }
  }
  bij(cx, cz, kx, kz, hoek, alles, hh = 0) {
    // lijsten opnieuw vullen; kx,kz = kijkrichting, hoek = cos halve openingshoek, hh = hoogte boven de kronen
    const { V } = this;
    // de schaduwkaart vraagt zijn eigen lijsten op, om een ander midden; die houdt de afstand van het beeld
    if (kx || kz) {
      const eng = this.druk(cx, cz, hh);
      if (eng !== this.eng) {
        this.eng = eng;
        this.zetLod(this.kr);
      }
    }
    for (const o of this.gr) o.visible = this.gras && hh < 18;
    this.kiesGras(cx, cz, kx, kz, hoek, alles);
    this.kiesPlaatjes(cx, cz, kx, kz, hoek, alles, hh);
    for (const k of this.soorten)
      V[k].l.forEach((l) => {
        l.blad.begin();
        l.hout.begin();
      });
    const dicht = [],
      sh = Math.sqrt(1 - hoek * hoek),
      over = 4.6 + hh * 0.05, // de overgang tussen twee niveaus, plus wat je loopt tot de volgende keer
      laag = hh && hh + 9, // hoe ver de grond onder je ligt als je vliegt
      ver = this.grens(21.6)[1] + over,
      vak = hh < ver ? Math.sqrt(ver * ver - hh * hh) : -1;
    if (vak > 0)
      for (let i = Math.floor((cx - vak) / 40); i <= Math.floor((cx + vak) / 40); i++)
        for (let j = Math.floor((cz - vak) / 40); j <= Math.floor((cz + vak) / 40); j++)
          for (const b of this.rb.get((i + 500) * 1000 + j + 500) || []) {
            const dx = b.x - cx,
              dz = b.z - cz,
              dh = Math.sqrt(dx * dx + dz * dz),
              d = hh ? Math.sqrt(dh * dh + hh * hh) : dh,
              // zo ver steekt de boom opzij uit; schuin omhoog of omlaag zie je in de hoeken van het beeld verder opzij
              m =
                this.info.boom[b.k].R * b.s * 1.3 + 2 + hh * 0.05 + 0.7 * Math.max(0, Math.max(b.h, laag) - 0.36 * dh);
            if (!alles && Math.abs(dx * kz - dz * kx) * hoek - (dx * kx + dz * kz) * sh > m) continue;
            const [d0, d1] = this.grens(this.info.boom[b.k].H),
              v = V[b.k];
            if (d < d0 + over) dicht.push([d, b]);
            if (d > d0 - over && d < d1 + over) {
              v.l[1].blad.zet(b.x, b.z, b.r, b.s, b.t, b.t2, b.f);
              v.l[1].hout.zet(b.x, b.z, b.r, b.s, b.t, b.t2, b.f);
            }
          }
    dicht.sort((a, b) => a[0] - b[0]);
    for (const [, b] of dicht) {
      const l = V[b.k].l[0];
      l.blad.zet(b.x, b.z, b.r, b.s, b.t, b.t2, b.f);
      l.hout.zet(b.x, b.z, b.r, b.s, b.t, b.t2, b.f);
    }
    for (const k of this.soorten)
      V[k].l.forEach((l) => {
        l.blad.eind();
        l.hout.eind();
      });
    for (const l of this.S) l.forEach((q) => q.b.begin());
    const D = 100 * Math.min(1, this.kr),
      D0 = 24 * this.kr * this.rem;
    for (const l of this.S) {
      l[0].UL.uLod.value.y = l[1].UL.uLod.value.x = D0;
      l[1].UL.uLod.value.y = D;
    }
    const c0 = Math.floor((cx - D) / 20),
      c1 = Math.floor((cx + D) / 20),
      e0 = Math.floor((cz - D) / 20),
      e1 = Math.floor((cz + D) / 20);
    for (let i = hh < D ? c0 : c1 + 1; i <= c1; i++)
      for (let j = e0; j <= e1; j++) {
        const mx = i * 20 + 10 - cx,
          mz = j * 20 + 10 - cz,
          md = Math.hypot(mx, mz);
        if (!alles && md > 24 && mx * kx + mz * kz < md * hoek - 16) continue;
        const w = (i + 500) * 1000 + j + 500,
          wild = this.gevuld.has(w) ? null : this.wild?.(i, j);
        if (wild) {
          this.gevuld.add(w);
          this.rst.set(w, [...(this.rst.get(w) || []), ...wild]);
        }
        const q = this.rst.get(w);
        if (!q) continue;
        for (const s of q) {
          const d = Math.hypot(s[0] - cx, s[1] - cz, hh);
          if (d > D + 3) continue;
          const t = s[5],
            f = (s[0] * 91 + s[1] * 53) & 255;
          if (d < D0 + 3) this.S[s[4]][0].b.zet(s[0], s[1], s[2], s[3], t, f, f);
          if (d > D0 - 3) this.S[s[4]][1].b.zet(s[0], s[1], s[2], s[3], t, f, f);
        }
      }
    for (const l of this.S) l.forEach((q) => q.b.eind());
    if (this.rand) {
      const R = this.R;
      R.begin();
      if (hh > 12) return R.eind();
      const a0 = Math.floor((cx - 26) / 20),
        a1 = Math.floor((cx + 26) / 20),
        b0 = Math.floor((cz - 26) / 20),
        b1 = Math.floor((cz + 26) / 20);
      for (let i = a0; i <= a1; i++)
        for (let j = b0; j <= b1; j++)
          for (const s of this.hg.get((i + 500) * 1000 + j + 500) || []) {
            const [x0, z0, x1, z1, h, dk, r, g] = s,
              L = Math.hypot(x1 - x0, z1 - z0);
            if (L < 0.05) continue;
            const ux = (x1 - x0) / L,
              uz = (z1 - z0) / L,
              an = Math.atan2(uz, ux),
              n = Math.max(1, Math.round(L / 0.33)),
              rij = Math.max(1, Math.round((h - 0.05) / 0.27)),
              top = Math.max(1, Math.round(dk / 0.36)),
              T_ = Math.min(255, r * 128);
            for (let q = 0; q < n; q++) {
              const e = ((q + 0.5) / n) * L,
                x = x0 + ux * e,
                z = z0 + uz * e,
                d2 = (x - cx) ** 2 + (z - cz) ** 2;
              if (d2 > 625) continue;
              const d = Math.sqrt(d2);
              if (!alles && d > 4 && (x - cx) * kx + (z - cz) * kz < d * hoek - 1.5) continue;
              const kans = d < 10 ? 1 : Math.max(0.42, 1 - (d - 10) / 22),
                kant = (cx - x) * -uz + (cz - z) * ux > 0 ? 1 : -1;
              for (let k = 0; k < rij + top + 4; k++) {
                const v = Math.abs((Math.sin(x * 127.1 + z * 311.7 + k * 74.7) * 43758.5453) % 1),
                  v2 = (v * 97.3) % 1,
                  v3 = (v * 41.7) % 1,
                  v4 = (v * 713.1) % 1;
                if (v2 > kans) continue;
                const t = (v4 - 0.5) * 0.33;
                if (k < rij) {
                  const o = kant * dk * (0.5 + 0.03 * v),
                    y = 0.24 + ((k + v3 * 0.8) / rij) * Math.max(0.05, h - 0.42);
                  R.zet(x - uz * o + ux * t, z + ux * o + uz * t, an, y, T_, v * 255, v3 * 255, 128);
                } else if (k < rij + top) {
                  const o = ((k - rij + v3) / top - 0.5) * Math.max(0.05, dk - 0.56);
                  R.zet(x - uz * o + ux * t, z + ux * o + uz * t, an, h + 0.005, T_, v * 255, v4 * 255, 255);
                } else {
                  const o = (k & 1 ? 1 : -1) * dk * (0.3 + 0.2 * v3);
                  R.zet(x - uz * o + ux * t, z + ux * o + uz * t, an, h + 0.01, T_, v * 255, v4 * 255, 0);
                }
              }
            }
          }
      R.eind();
    }
  }
}
