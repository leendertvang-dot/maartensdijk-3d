// De akker in beeld: stoppels, geploegde voren met echt reliëf, een zaaibed en rijen maïs die groeien. Dichtbij staan losse
// planten, verderop plaatjes die bij het laden van diezelfde planten zijn gemaakt. Hoe ver de akker is, weet akker.js.
import * as T from 'three';
import { RIJ, ZAAI } from './akker.js';
import { KOP, LICHT, VLAKTE } from './glsl.js';
import { CEL } from './land.js';
import { Maisstukken } from './maisstuk.js';
import { JAAR } from './seizoen.js';

const TOP = 0.24, // tot zo hoog kan de grond komen
  LAAG = 0.06, // en zo hoog ligt hij minstens: net boven het weiland eronder
  POL = 1, // meter rij per plaatje
  PLANTEN = 5, // zoveel planten in een meter
  BIJ = 4.3, // tot zo ver staan er losse planten
  HOOG = 2.55, // meter, een rijpe plant met pluim
  VER = 520;

// plek in meters op de akker, en wat daar is: soort en groei
const PLEK = `
  uniform sampler2D tAkker;
  uniform vec4 uAkker,uAkkerM;
  vec2 naarakker(vec2 p){
    vec2 d=p-uAkker.xy;
    return vec2(d.x*uAkker.z+d.y*uAkker.w,d.x*uAkker.w-d.y*uAkker.z)+uAkkerM.xy*.5;
  }
  bool binnen(vec2 a){ return a.x>0.&&a.y>0.&&a.x<uAkkerM.x&&a.y<uAkkerM.y; }
  vec2 vak(vec2 a){
    return texelFetch(tAkker,ivec2(clamp(a,vec2(0.),uAkkerM.xy-.01)/${CEL.toFixed(2)}),0).rg*255.;
  }
`;
const grondVert =
  KOP +
  `
    in vec3 position;
    uniform mat4 projectionMatrix,viewMatrix;
    out vec3 vP;
    void main(){
      vP=position;
      gl_Position=projectionMatrix*(viewMatrix*vec4(position,1.));
    }
  `;
const grondFrag =
  KOP +
  LICHT +
  VLAKTE +
  JAAR +
  PLEK +
  `
    in vec3 vP;
    uniform mat4 projectionMatrix,viewMatrix;
    out vec4 o;
    // hoogte van de grond, en de soort; -1 = hier is geen akker
    float hoogte(vec2 a,vec2 w,out float s,out float g){
      vec4 r=textureLod(tRuis,w*.37,4.),f=textureLod(tRuis,w*.8,3.);
      vec2 b=a+(r.rg-.5)*.62+(f.rg-.5)*.07;
      s=g=0.;
      if(!binnen(b))return -1.;
      vec2 v=vak(b);
      s=v.x;
      g=v.y/255.;
      float fijn=textureLod(tRuis,w*1.6,3.).r;
      if(s<.5)return ${LAAG.toFixed(2)}+.018*f.r+.012*fijn;
      if(s<1.5){
        // een omgelegde snee per halve meter: aan een kant steil, aan de andere kant glooiend, en vol kluiten
        float t=fract((a.x+(r.b-.5)*.20)/.5),rug=smoothstep(0.,.62,t)*smoothstep(1.,.74,t),kluit=textureLod(tRuis,w*.55+.3,3.).g;
        return ${LAAG.toFixed(2)}+.105*rug*(.70+.6*f.b)+.045*smoothstep(.25,.95,kluit)+.020*fijn;
      }
      // zaaibed: fijn kruim met de afdruk van de tanden van de rol
      float rol=.5+.5*sin(a.x*41.9)*sin(a.y*36.+floor(a.x/.15)*3.14);
      float h=${LAAG.toFixed(2)}+.012*rol*(.4+f.g)+.016*f.r+.010*fijn;
      if(s>2.5){
        float d=abs(fract(a.x/${RIJ.toFixed(2)})-.5)*${RIJ.toFixed(2)};
        h+=.022*smoothstep(.10,.05,d)-.030*smoothstep(.030,.008,d);
      }
      return h;
    }
    void main(){
      vec3 V=normalize(vP-uOog);
      float ds=distance(vP,uOog),s=0.,g=0.,h=-1.,zak=max(-V.y,.02),dicht=smoothstep(34.,24.,ds);
      vec3 p=vP;
      vec2 a;
      if(dicht>0.){
        // stap voor stap langs de blik omlaag tot in de grond
        int n=int(mix(30.,14.,smoothstep(.12,.7,zak)));
        float st=${(TOP - LAAG).toFixed(2)}/zak/float(n);
        bool raak=false;
        p+=V*st*ign(gl_FragCoord.xy)*.35;
        for(int i=0;i<=n;i++){
          a=naarakker(p.xz);
          h=hoogte(a,p.xz,s,g);
          float d=p.y-h;
          if(h>0.&&d<=0.){
            // terug naar het raakpunt: steeds de helft
            float u=st*.5;
            p-=V*u;
            for(int j=0;j<5;j++){
              u*=.5;
              a=naarakker(p.xz);
              h=hoogte(a,p.xz,s,g);
              p+=V*(h>0.&&p.y<h?-u:u);
            }
            raak=true;
            break;
          }
          p+=V*st;
        }
        if(!raak)discard;
      } else p+=V*(${(TOP - LAAG - 0.04).toFixed(2)}/zak);
      a=naarakker(p.xz);
      h=hoogte(a,p.xz,s,g);
      if(h<0.)discard;
      p.y=mix(${(LAAG + 0.04).toFixed(2)},h,dicht);
      vec4 q=projectionMatrix*(viewMatrix*vec4(p,1.));
      gl_FragDepth=clamp(q.z/q.w*.5+.5-.00002,0.,1.);
      // helling
      float e=.012+ds*.0022,s1,g1,hx=hoogte(naarakker(p.xz+vec2(e,0.)),p.xz+vec2(e,0.),s1,g1),hz=hoogte(naarakker(p.xz+vec2(0.,e)),p.xz+vec2(0.,e),s1,g1);
      if(hx<0.)hx=h;
      if(hz<0.)hz=h;
      vec3 N=normalize(vec3(h-hx,e,h-hz)*vec3(1.,1.,1.)),
        k;
      N=normalize(mix(vec3(0.,1.,0.),N,smoothstep(90.,20.,ds)*.92));
      float mip=clamp(log2(ds)+1.2,1.5,7.);
      vec4 r1=textureLod(tRuis,p.xz*.021,0.),r2=textureLod(tRuis,p.xz*.33,max(0.,mip-3.5)),r3=textureLod(tRuis,p.xz*4.1,mip);
      if(s<.5){
        // stoppels: droge grond met resten stro en blad
        k=mix(vec3(.150,.112,.074),vec3(.205,.160,.106),r2.r);
        float stro=0.;
        // losse halmen, kriskras: elk vakje een, met een eigen richting
        for(int i=0;i<2;i++){
          vec2 u=a*(i<1?9.:13.)+float(i)*3.7,n=floor(u),f=fract(u)-.5;
          float w=fract(sin(dot(n,vec2(12.98,78.23)))*43758.5),hk=w*37.;
          float l=abs(f.x*cos(hk)-f.y*sin(hk)),m=abs(f.x*sin(hk)+f.y*cos(hk));
          stro=max(stro,smoothstep(.07+ds*.004,.03,l)*step(m,.42)*step(.45,fract(w*7.7))*(.55+.45*fract(w*91.)));
        }
        k=mix(k,vec3(.36,.295,.175)*(.7+.5*r3.r),stro*.85*smoothstep(40.,12.,ds)+.16*smoothstep(12.,40.,ds));
        float d=abs(fract(a.x/${RIJ.toFixed(2)})-.5)*${RIJ.toFixed(2)};
        k=mix(k,vec3(.33,.265,.14)*(.55+.7*r3.g),smoothstep(.07,.03,d)*step(.34,fract(a.y*5.+r2.b))*.8);
      } else if(s<1.5){
        // vers geploegd: vochtig en donker, op de ruggen al wat droger
        float dr=smoothstep(.10,.20,h);
        k=mix(vec3(.034,.024,.017),vec3(.078,.056,.038),dr*.7+r2.r*.3)*(.72+.5*r3.r);
        k=mix(k,vec3(.31,.25,.14)*(.5+.6*r3.g),step(.79,textureLod(tRuis,p.xz*vec2(2.7,3.3),mip).b)*.5);
      } else k=mix(vec3(.088,.064,.043),vec3(.136,.102,.069),r2.r*.6+r3.r*.4);
      k*=.82+.36*r1.r;
      if(s>2.5){
        k*=mix(1.,.45,smoothstep(.12,.7,g));
        // van hoog kijk je op de bladeren: de losse planten vullen het beeld daar niet
        vec3 blad=mix(vec3(.060,.100,.026),vec3(.150,.150,.048),smoothstep(.75,1.,g))*(.55+.9*r2.g);
        k=mix(k,blad,smoothstep(45.,110.,ds)*smoothstep(.25,.7,g)*.85);
      }
      k=mix(k,k*.62,uRegen);
      k=mix(k,SNEEUW,sneeuwdek(p,N,.95));
      // schaduw in de voren: een paar stappen naar de zon
      float zon=max(dot(N,uZon),0.)*zonlicht(p,vec3(0.,1.,0.));
      if(dicht>0.&&zon>0.&&s>.5){
        float vrij=1.;
        for(int i=1;i<=5;i++){
          vec3 t=p+uZon*(.045*float(i));
          vrij=min(vrij,1.-smoothstep(0.,.025,hoogte(naarakker(t.xz),t.xz,s1,g1)-t.y));
        }
        zon*=mix(1.,vrij,dicht*.85);
      }
      float ao=voerao(p)*mix(1.,smoothstep(.02,.17,h)*.55+.45,s>.5&&s<1.5?1.:0.);
      vec4 l1,l2;
      plek(p,l1,l2);
      vec3 c=k*(EZ*zon+omgevingp(N,l1,l2)*ao)*PI1;
      // vochtige sneden glimmen een beetje
      if(s>.5&&s<1.5)c+=lin(lucht(reflect(V,N),4.))*.035*pow(1.-max(dot(N,-V),0.),4.)*dicht;
      o=vec4(klaar(c,p),1.);
    }
  `;

// ---- maïs ----
const BLAD = `
  // kleur van blad (0), stengel (1), pluim (2) en kolf (3); h = hoogte in de plant, r = eigen kleur
  vec3 mais(float m,float h,float r,float g){
    vec3 k=m<.5?mix(vec3(.030,.066,.014),vec3(.058,.104,.024),r):m<1.5?vec3(.072,.100,.034):m<2.5?vec3(.215,.150,.070):vec3(.215,.225,.085);
    // rijp: van onderaf geel en droog
    float dor=smoothstep(.82,1.,g)*smoothstep(1.05,.15,h+r*.35);
    if(m<1.5)k=mix(k,vec3(.235,.170,.080),dor*.8);
    return k;
  }
`;
/** hoe groot de plant is bij groei g: eerst een kiem, dan snel omhoog, en pas op het eind een pluim */
const MAAT = `
  float maat(float g){ return .035+.965*pow(smoothstep(-.05,.92,g),1.25); }
  float zwaai(vec2 b,float t){ return (sin(t*1.3+b.x*.5+b.y*.4)*.5+sin(t*2.9+b.x*1.7)*.22); }
`;
const plantVert =
  KOP +
  PLEK +
  MAAT +
  `
    in vec3 position;
    in vec3 a_n;
    in vec2 a_m;
    in vec4 i_p; // x, z, draai, eigen getal
    uniform mat4 projectionMatrix,viewMatrix;
    uniform float uTijd,uWind;
    out vec3 vP,vN;
    out vec4 vM;
    void main(){
      vec2 v=vak(naarakker(i_p.xy));
      float g=v.y/255.,s=maat(g)*(.86+.26*i_p.w),c=cos(i_p.z),d=sin(i_p.z);
      vec3 p=position;
      // jonge planten hebben geen pluim en geen kolf
      if(a_m.x>1.5&&g<.7)p=vec3(0.,min(p.y,1.2),0.);
      p*=vec3(mix(.55,1.,smoothstep(.1,.6,g)),1.,mix(.55,1.,smoothstep(.1,.6,g)))*s;
      p.xz=mat2(c,d,-d,c)*p.xz;
      float w=zwaai(i_p.xy,uTijd)*uWind*.035*position.y*position.y*s;
      vP=vec3(i_p.x,.09,i_p.y)+p+vec3(w,0.,w*.6);
      vN=vec3(c*a_n.x-d*a_n.z,a_n.y,d*a_n.x+c*a_n.z);
      vM=vec4(a_m.x,position.y/${HOOG.toFixed(2)},i_p.w*.5+a_m.y*.5,g);
      gl_Position=projectionMatrix*(viewMatrix*vec4(vP,1.));
      if(v.x<${(ZAAI - 0.5).toFixed(1)}||g<.012)gl_Position=vec4(2.,2.,2.,1.);
    }
  `;
const licht = `
    vec3 belicht(vec3 k,vec3 N,float h,float g){
      vec3 V=normalize(uOog-vP);
      if(dot(N,V)<0.)N=-N;
      k=mix(k,SNEEUW,sneeuwdek(vP,N,.7)*.7);
      float zl=zonlicht(vP,vec3(0.,1.,0.)),
        // onderin de rijen is het donker
        ao=mix(1.,mix(.30,1.,smoothstep(.05,.85,h)),smoothstep(.15,.6,g)),
        door=max(dot(-V,uZon),0.);
      vec3 c=k*(EZ*zl*(max(dot(N,uZon),0.)*.80+.20)*mix(ao,1.,.25)+omgeving(normalize(N+vec3(0.,.6,0.)))*ao);
      c+=k*vec3(1.5,1.7,.5)*EZ*zl*ao*(.05+.26*door*door*door);
      return c*PI1;
    }
`;
const plantFrag =
  KOP +
  LICHT +
  VLAKTE +
  JAAR +
  BLAD +
  `
    in vec3 vP,vN;
    in vec4 vM;
    out vec4 o;
    ${licht}
    void main(){
      vec3 N=normalize(vN);
      float r=texture(tRuis,vP.xz*2.1+vP.y).r;
      o=vec4(klaar(belicht(mais(vM.x,vM.y,vM.z,vM.w)*(.75+.5*r),N,vM.y,vM.w),vP),1.);
    }
  `;
// de planten plat op een plaatje: rood = blad, stengel, pluim of kolf, groen = eigen kleur, blauw = kant van het vlak
const bakVert =
  KOP +
  `
    in vec3 position,a_n;
    in vec2 a_m;
    in vec4 i_p;
    uniform vec4 uBak; // kijkrichting, tegel, breedte
    out vec4 vM;
    out float vZ;
    void main(){
      float c=cos(i_p.z),d=sin(i_p.z);
      vec3 p=position*(.86+.26*i_p.w),n=a_n;
      p.xz=mat2(c,d,-d,c)*p.xz+i_p.xy;
      n.xz=mat2(c,d,-d,c)*n.xz;
      float u=uBak.x>.5?p.x:p.z,diep=uBak.x>.5?p.z:-p.x;
      vZ=u;
      vM=vec4(a_m.x,i_p.w*.5+a_m.y*.5,(uBak.x>.5?n.x:n.z)*.5+.5,1.);
      gl_Position=vec4((u/${(POL * 2).toFixed(2)}+.5+uBak.y)-1.,p.y/${(HOOG * 1.14).toFixed(3)}*2.-1.,-diep*.4,1.);
    }
  `;
const bakFrag =
  KOP +
  `
    in vec4 vM;
    in float vZ;
    out vec4 o;
    void main(){ if(abs(vZ)>${(POL - 0.02).toFixed(2)})discard; o=vec4((floor(vM.x+.5)+.5)/4.,vM.y,vM.z,1.); }
  `;
const kaartVert =
  KOP +
  PLEK +
  MAAT +
  `
    in vec3 position; // langs de kaart, hoogte, welke kaart
    in vec4 i_p;      // midden, eigen getal, spiegel
    uniform vec2 uDwars,uLangs;
    uniform vec3 uBij;
    uniform mat4 projectionMatrix,viewMatrix;
    uniform float uTijd,uWind;
    out vec3 vP,vN;
    out vec2 vU;
    out vec3 vM;
    void main(){
      vec2 v=vak(naarakker(i_p.xy));
      float g=v.y/255.,s=maat(g)*(.92+.14*i_p.z),kant=position.z<.5?0.:1.;
      // smalle kaarten dwars op de rij, een lange erlangs
      vec2 r=kant<.5?uLangs:uDwars,n=kant<.5?uDwars:uLangs,b=i_p.xy;
      if(kant>.5)b+=uLangs*(position.z-1.5)*.5;
      float h=position.y*${(HOOG * 1.14).toFixed(3)}*s;
      // een kaart langs de rij blijft lang genoeg, ook als de planten nog klein zijn
      vec2 q=b+r*position.x*${(POL * 2).toFixed(2)}*(kant<.5?1.:mix(.55,1.,smoothstep(.1,.6,g))*s);
      float w=zwaai(i_p.xy,uTijd)*uWind*.035*h*h/max(s,.05);
      vP=vec3(q.x+w,.09+h,q.y+w*.6);
      vN=vec3(n.x,.35,n.y);
      vU=vec2((position.x*i_p.w+.5)*.5+(kant<.5?0.:.5),position.y);
      vM=vec3(position.y*1.14,g,i_p.z);
      gl_Position=projectionMatrix*(viewMatrix*vec4(vP,1.));
      if(v.x<${(ZAAI - 0.5).toFixed(1)}||g<.012||distance(i_p.xy,uBij.xy)<uBij.z)gl_Position=vec4(2.,2.,2.,1.);
    }
  `;
const kaartFrag =
  KOP +
  LICHT +
  VLAKTE +
  JAAR +
  BLAD +
  `
    in vec3 vP,vN,vM;
    in vec2 vU;
    uniform sampler2D tPol;
    out vec4 o;
    ${licht}
    void main(){
      vec4 t=texture(tPol,vU);
      float ds=distance(vP,uOog);
      // recht langs de kaart kijken geeft een vage streep
      vec3 kijk=normalize(vP-uOog);
      if(abs(dot(normalize(kijk.xz),normalize(vN.xz)))<.16+.1*ign(gl_FragCoord.xy)&&ds<30.)discard;
      if(t.a<mix(.45,.26,smoothstep(8.,60.,ds)))discard;
      t.rgb/=t.a;
      float m=floor(t.r*4.);
      if(m>1.5&&vM.y<.7)discard;
      vec3 zij=normalize(cross(vec3(0.,1.,0.),vN)),N=normalize(vN*.5+zij*(t.b*2.-1.)+vec3(0.,.35,0.));
      vec3 k=mais(m,vM.x,t.g,vM.y)*(.78+.44*texture(tRuis,vP.xz*.21).r)*(.55+.9*t.g)*(.8+.4*texture(tRuis,vP.xz*2.1+vP.y).r);
      o=vec4(klaar(belicht(k,N,vM.x,vM.y),vP),1.);
    }
  `;

/** een volgroeide maïsplant: bladeren om en om aan twee kanten, die omhoog groeien en dan overhangen */
export function plant() {
  const P = [],
    N = [],
    K = [],
    I = [],
    punt = (p, n, m, r) => {
      P.push(...p);
      N.push(...n);
      K.push(m, r);
      return K.length / 2 - 1;
    },
    staaf = (y0, y1, r0, r1, m, [x, z] = [0, 0], scheef = 0) => {
      const n = 4,
        b = P.length / 3;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2,
          [c, s] = [Math.cos(a), Math.sin(a)];
        punt([x + c * r0, y0, z + s * r0], [c, 0.1, s], m, 0.5);
        punt([x + scheef + c * r1, y1, z + s * r1], [c, 0.1, s], m, 0.5);
      }
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        I.push(b + 2 * i, b + 2 * i + 1, b + 2 * j + 1, b + 2 * i, b + 2 * j + 1, b + 2 * j);
      }
    };
  staaf(0, 2.15, 0.017, 0.007, 1);
  const n = 10,
    deel = 4;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1),
      y0 = 0.16 + 1.8 * t,
      // de langste bladeren zitten halverwege
      lang = 0.52 + 0.42 * Math.sin(Math.PI * Math.min(1, t * 1.05 + 0.08)),
      a = i * Math.PI + Math.sin(i * 7.3) * 0.38,
      breed = 0.054 * (0.75 + 0.35 * Math.sin(Math.PI * t)),
      [c, s] = [Math.cos(a), Math.sin(a)],
      r = (Math.sin(i * 12.9) * 0.5 + 0.5) * 0.8;
    let b = -1;
    for (let k = 0; k <= deel; k++) {
      const u = k / deel,
        d = lang * (u - 0.16 * u * u * u),
        h = y0 + lang * (0.62 * u - 1.02 * u * u * (0.75 + 0.25 * u) + 0.06 * Math.sin(i * 3.7) * u),
        w = breed * Math.sin(Math.PI * Math.min(1, 0.16 + 0.84 * u)) ** 0.7 * (k === deel ? 0 : 1),
        dh = 0.62 - 2.04 * u,
        l = Math.hypot(1, dh),
        no = [(-c * dh) / l, 1 / l, (-s * dh) / l],
        q = punt([c * d - s * w, h + w * 0.35, s * d + c * w], no, 0, r);
      punt([c * d + s * w, h + w * 0.35, s * d - c * w], no, 0, r);
      if (b >= 0) I.push(b, b + 1, q + 1, b, q + 1, q);
      b = q;
    }
  }
  // pluim: een steel met een paar zijtakken
  staaf(2.15, 2.52, 0.007, 0.003, 2);
  for (const [x, z] of [
    [0.13, 0.03],
    [-0.12, 0.05],
    [0.02, -0.13],
  ]) {
    const b = punt([-0.006, 2.2, 0], [z, 0.3, -x], 2, 0.4);
    punt([0.006, 2.2, 0], [z, 0.3, -x], 2, 0.4);
    punt([x, 2.44, z], [z, 0.3, -x], 2, 0.4);
    I.push(b, b + 1, b + 2);
  }
  // kolf
  staaf(0.98, 1.24, 0.026, 0.014, 3, [0.035, 0], 0.05);
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(new Float32Array(P), 3));
  g.setAttribute('a_n', new T.BufferAttribute(new Float32Array(N), 3));
  g.setAttribute('a_m', new T.BufferAttribute(new Float32Array(K), 2));
  g.setIndex(I);
  return g;
}
const eigen = (i, j) => {
  const w = Math.sin(i * 12.9898 + j * 78.233) * 43758.5453;
  return w - Math.floor(w);
};
/** de planten van een meter rij: [plek langs de rij, draai, eigen getal] */
const pol = (i, j) =>
  Array.from({ length: PLANTEN }, (_, k) => {
    const r = eigen(i * 5 + k, j);
    return [((k + 0.5) / PLANTEN - 0.5) * POL + (r - 0.5) * 0.06, r * 6.28, eigen(j * 7 + k, i)];
  });

export class Akkerbeeld {
  /** van = een ander akkerbeeld, om de plant en de plaatjes van te lenen */
  constructor(M, akker, van) {
    Object.assign(this, { M, akker });
    this.uit = false; // niet te zien, want hier staat andere maïs
    const { n, m, langs, dwars, breed, lang } = akker,
      t = new T.DataTexture(akker.vak, n, m, T.RGFormat);
    t.unpackAlignment = 1;
    t.minFilter = t.magFilter = T.NearestFilter;
    t.needsUpdate = true;
    this.tex = t;
    const U = (this.U = {
        ...M.U,
        uWind: M.U.uWind || { value: 1 },
        tAkker: { value: t },
        uAkker: { value: new T.Vector4(akker.x, akker.z, dwars[0], dwars[1]) },
        uAkkerM: { value: new T.Vector4(breed, lang, 0, 0) },
        uDwars: { value: new T.Vector2(...dwars) },
        uLangs: { value: new T.Vector2(...langs) },
        uBij: { value: new T.Vector3(1e6, 0, 0) },
        tPol: { value: null },
      }),
      mat = (name, v, f, o) =>
        new T.RawShaderMaterial({
          name,
          glslVersion: T.GLSL3,
          uniforms: U,
          vertexShader: v,
          fragmentShader: f,
          side: T.DoubleSide,
          ...o,
        }),
      hoek = [
        [0, 0],
        [breed, 0],
        [breed, lang],
        [0, lang],
      ].map(([p, q]) => akker.uit(p, q)),
      g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(hoek.flatMap(([x, z]) => [x, TOP, z])), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.grond = new T.Mesh(g, mat('Akkergrond', grondVert, grondFrag));
    this.grond.renderOrder = 2;
    // losse planten om je heen
    const p = (this.plant = van?.plant || plant()),
      los = new T.InstancedBufferGeometry();
    for (const k of ['position', 'a_n', 'a_m']) los.setAttribute(k, p.attributes[k]);
    los.setIndex(p.index);
    this.iLos = new T.InstancedBufferAttribute(new Float32Array(1200 * 4), 4).setUsage(T.DynamicDrawUsage);
    los.setAttribute('i_p', this.iLos);
    los.instanceCount = 0;
    this.los = new T.Mesh(los, mat('Maïsplant', plantVert, plantFrag));
    // en plaatjes verderop: een langs de rij en twee dwars
    const kaart = new T.InstancedBufferGeometry(),
      KP = [],
      KI = [];
    for (const k of [0, 1, 2]) {
      const b = KP.length / 3;
      KP.push(-0.5, 0, k, 0.5, 0, k, 0.5, 1, k, -0.5, 1, k);
      KI.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
    kaart.setAttribute('position', new T.BufferAttribute(new Float32Array(KP), 3));
    kaart.setIndex(KI);
    this.rijen = Math.floor(breed / RIJ);
    this.pollen = Math.floor(lang / POL);
    this.kaart = new Maisstukken(kaart, mat('Maïsrij', kaartVert, kaartFrag), {
      rijen: this.rijen,
      plekken: this.pollen,
      om: POL,
      land: akker,
      plek: (i, j) => {
        const r = eigen(i, j);
        return [...this.midden(i, j), r, r > 0.5 ? 1 : -1];
      },
    });
    this.g = new T.Group();
    // staat het hele land buiten beeld, dan hoeft er niets getekend
    const [mx, mz] = akker.uit(breed / 2, lang / 2),
      bol = new T.Sphere(new T.Vector3(mx, 1.5, mz), Math.hypot(breed, lang) / 2 + 3);
    for (const o of [this.grond, this.los]) {
      o.matrixAutoUpdate = false;
      o.geometry.boundingSphere = bol;
      this.g.add(o);
    }
    this.g.add(this.kaart.g);
    M.sc.add(this.g);
    if (van) U.tPol.value = van.U.tPol.value;
    else this.bak(mat);
  }
  /** midden van een meter rij, in de wereld */
  midden(i, j) {
    return this.akker.uit((i + 0.5) * RIJ, (j + 0.5) * POL);
  }
  /** de plaatjes maken: links de rij van opzij, rechts een plant in de lengte van de rij */
  bak(mat) {
    const { R } = this.M,
      doel = new T.WebGLRenderTarget(1024, 1024, {
        samples: 4,
        generateMipmaps: true,
        minFilter: T.LinearMipmapLinearFilter,
        magFilter: T.LinearFilter,
        depthBuffer: true,
      }),
      sc = new T.Scene(),
      cam = new T.Camera(),
      m = mat('Maïsplaatje', bakVert, bakFrag),
      g = new T.InstancedBufferGeometry(),
      uit = (this.U.uBak = { value: new T.Vector4() }),
      was = R.getRenderTarget(),
      kleur = R.getClearColor(new T.Color()),
      alfa = R.getClearAlpha(),
      zelf = R.autoClear;
    for (const k of ['position', 'a_n', 'a_m']) g.setAttribute(k, this.plant.attributes[k]);
    g.setIndex(this.plant.index);
    m.uniforms = { uBak: uit };
    const o = new T.Mesh(g, m);
    o.frustumCulled = false;
    sc.add(o);
    R.setRenderTarget(doel);
    R.setClearColor(0x000000, 0);
    R.autoClear = false;
    R.clear();
    for (const kant of [1, 0]) {
      // van opzij de vijf planten van een meter rij, in de lengte een enkele
      const L = (kant ? pol(3, 4) : [pol(3, 4)[2]]).flatMap(([q, a, r]) => [kant ? q : 0, 0, a, r]);
      g.setAttribute('i_p', new T.InstancedBufferAttribute(new Float32Array(L), 4));
      g.instanceCount = L.length / 4;
      uit.value.set(kant, kant ? 0 : 1, 0, 0);
      R.render(sc, cam);
    }
    R.setRenderTarget(was);
    R.setClearColor(kleur, alfa);
    R.autoClear = zelf;
    g.dispose();
    m.dispose();
    this.U.tPol.value = doel.texture;
  }
  tik() {
    if (this.akker.haalVuil()) this.tex.needsUpdate = true;
  }
  /** elk beeld: wat is er te zien vanaf hier? */
  bij(oog, f) {
    const { akker, U } = this,
      [p, q] = akker.naar(oog.x, oog.z),
      ver = Math.hypot(Math.max(0, -p, p - akker.breed), Math.max(0, -q, q - akker.lang)),
      mais = akker.telling[ZAAI] > 0;
    this.g.visible = !this.uit && ver < VER * f;
    this.kaart.g.visible = mais;
    if (mais && this.g.visible) this.kaart.bij(oog, f);
    this.los.visible = mais && ver < BIJ && oog.y < 9;
    if (!this.los.visible) {
      U.uBij.value.z = 0;
      return;
    }
    const b = U.uBij.value;
    if (b.z && Math.hypot(b.x - oog.x, b.y - oog.z) < 0.5) return;
    b.set(oog.x, oog.z, BIJ);
    const A = this.iLos.array;
    let n = 0;
    for (let i = Math.max(0, Math.floor((p - BIJ) / RIJ)); i <= Math.min(this.rijen - 1, (p + BIJ) / RIJ); i++)
      for (let j = Math.max(0, Math.floor((q - BIJ) / POL)); j <= Math.min(this.pollen - 1, (q + BIJ) / POL); j++) {
        const [x, z] = this.midden(i, j);
        if (Math.hypot(x - oog.x, z - oog.z) >= BIJ) continue;
        for (const [d, a, r] of pol(i, j)) {
          if (n >= this.iLos.count) break;
          A.set([x + akker.langs[0] * d, z + akker.langs[1] * d, a, r], n++ * 4);
        }
      }
    this.iLos.needsUpdate = true;
    this.los.geometry.instanceCount = n;
  }
}
