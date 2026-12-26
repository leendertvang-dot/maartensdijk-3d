// Voertuigen van dichtbij: lak met een heldere laag, chroom, glas, lampen en een spiegeling van de echte omgeving.
import * as T from 'three';
import { KOP, LICHT, VLAKTE } from './glsl.js';
import { LAKVER } from './wereld.js';

// kleur (lineair), ruwheid | metaal, heldere laag, licht dat het zelf geeft, soort. Volgorde als MAT in bouw/voertuig.py
const STOF = {
  lak: [[0.36, 0.008, 0.01], 0.42, 0.55, 1, 0, 1],
  lak2: [[0.7, 0.7, 0.68], 0.42, 0.2, 1, 0, 2],
  kunststof: [[0.016, 0.016, 0.017], 0.62, 0, 0, 0, 0],
  pianolak: [[0.007, 0.007, 0.008], 0.3, 0, 1, 0, 0],
  chroom: [[0.72, 0.72, 0.73], 0.12, 1, 0, 0, 0],
  metaal: [[0.3, 0.3, 0.315], 0.38, 0.7, 0, 0, 0],
  rubber: [[0.013, 0.013, 0.013], 0.85, 0, 0, 0, 0],
  leer: [[0.2, 0.082, 0.032], 0.48, 0, 0, 0, 3],
  stof: [[0.03, 0.03, 0.033], 0.95, 0, 0, 0, 0],
  koplamp: [[0.8, 0.82, 0.8], 0.2, 0, 1, 3.4, 4],
  achterlicht: [[0.5, 0.01, 0.008], 0.2, 0, 1, 1, 5],
  knipper: [[0.7, 0.3, 0.02], 0.2, 0, 1, 1, 6],
  scherm: [[0.004, 0.004, 0.005], 0.15, 0, 0, 1, 7],
  schijf: [[0.4, 0.39, 0.38], 0.34, 1, 0, 0, 8],
  remklauw: [[0.55, 0.02, 0.012], 0.4, 0, 1, 0, 0],
  rood: [[0.6, 0.02, 0.02], 0.2, 0, 1, 4, 0],
  groen: [[0.02, 0.6, 0.12], 0.2, 0, 1, 4, 0],
  wit: [[0.8, 0.8, 0.8], 0.2, 0, 1, 1, 9],
  zwaai: [[0.6, 0.02, 0.02], 0.2, 0, 1, 1, 10],
  tapijt: [[0.018, 0.018, 0.02], 1, 0, 0, 0, 0],
  plaat: [[0.72, 0.4, 0.012], 0.45, 0, 0, 0, 17],
  velg: [[0.62, 0.62, 0.64], 0.4, 0.55, 0, 0, 0],
  hemel: [[0.3, 0.28, 0.25], 0.95, 0, 0, 0, 0],
  spiegel: [[0.85, 0.86, 0.87], 0.02, 1, 0, 0, 11],
  // fietsers en eenden
  jas: [[0.1, 0.1, 0.1], 0.92, 0, 0, 0, 12],
  broek: [[0.05, 0.05, 0.05], 0.95, 0, 0, 0, 13],
  huid: [[0.5, 0.27, 0.18], 0.55, 0, 0, 0, 0],
  haar: [[0.06, 0.034, 0.018], 0.6, 0, 0, 0, 0],
  muts: [[0.3, 0.05, 0.035], 0.95, 0, 0, 0, 0],
  dons: [[0.34, 0.325, 0.3], 0.8, 0, 0, 0, 0],
  borst: [[0.085, 0.038, 0.018], 0.7, 0, 0, 0, 0],
  kop: [[0.006, 0.07, 0.03], 0.34, 0.35, 0, 0, 0],
  veer: [[0.66, 0.65, 0.62], 0.8, 0, 0, 0, 0],
  bruin: [[0.2, 0.125, 0.062], 0.8, 0, 0, 0, 0],
  snavel: [[0.56, 0.4, 0.03], 0.45, 0, 0, 0, 0],
  // lading van de kipper
  gras: [[0.085, 0.11, 0.022], 1, 0, 0, 0, 14],
  // F-35: doffe verf met naden, en de getinte kap
  verf: [[0.1, 0.11, 0.12], 0.5, 0.12, 0, 0, 15],
  kap: [[0.02, 0.015, 0.006], 0.05, 0, 0, 0, 0],
  // straatvoetbalveld: grijs asfalt met lijnen
  vloer: [[0.03, 0.12, 0.2], 0.7, 0, 0, 0, 16],
  // splitter en spoiler, en banden met profiel
  koolstof: [[0.012, 0.012, 0.013], 0.34, 0, 1, 0, 18],
  band: [[0.013, 0.013, 0.013], 0.82, 0, 0, 0, 19],
  // planken van de balenwagen
  hout: [[0.165, 0.118, 0.076], 0.85, 0, 0, 0, 20],
};
const SOORTEN = Object.values(STOF),
  N = SOORTEN.length;
/** plek van een stof in uMa en uMb, voor vormen die in code gemaakt worden */
export const stofNr = (naam) => Object.keys(STOF).indexOf(naam);

const vert =
  KOP +
  `
    in vec4 a_p,a_n,a_m;
    in vec2 a_u;
    uniform mat4 modelMatrix,viewMatrix,projectionMatrix;
    out vec3 vP,vN,vL;
    out vec2 vU;
    out float vA,vS1,vS2,vS3,vBin;
    flat out vec2 vM;
    void main(){
      vBin=a_m.z;
      vS3=(a_m.w-128.)*.0019685;
      vL=a_p.xyz*.00025;
      vec4 w=modelMatrix*vec4(vL,1.);
      vP=w.xyz;
      vN=mat3(modelMatrix)*a_n.xyz;
      vA=max(a_n.w,0.);
      vM=a_m.xy;
      vU=a_u;
      vS1=a_u.x-.5;
      vS2=a_u.y-.5;
      gl_Position=projectionMatrix*(viewMatrix*w);
    }
  `;
// licht uit richting R: de meebewegende kubus als die er is, anders een benadering uit de lucht en de lichtkaarten
const SPIEGEL = `
  uniform samplerCube tKubus;
  uniform float uKubus;
  vec3 omgeven(vec3 R,vec4 l1,vec4 l2,float ruw){
    if(uKubus>.5){
      // zonlicht op blad is in de spiegeling anders veel te fel van kleur
      vec3 k=lin(textureLod(tKubus,R,ruw*6.).rgb);
      return mix(vec3(dot(k,vec3(.30,.59,.11))),k,.55);
    }
    float az=atan(R.z,R.x),r1=texture(tRuis,vec2(az*.7,.31)).r,r2=texture(tRuis,vec2(az*2.9,.7)).r;
    float hoog=clamp(vP.y/60.,0.,1.),sk=mix(.10+.22*r1+.06*r2,.0,hoog);
    vec3 h=lin(lucht(vec3(R.x,max(R.y,.03),R.z),2.5+ruw*4.));
    h=mix(h,mix(vec3(.055,.070,.030),vec3(.15,.10,.070),smoothstep(.45,.55,r2)),smoothstep(sk+.025+ruw*.3,sk-.025-ruw*.3,R.y));
    return mix(h,mix(vec3(.105,.095,.085),vec3(.10,.13,.05),hoog)*(.35+.65*l2.x),smoothstep(.0,-.05-ruw*.3,R.y));
  }
`;
const frag =
  KOP +
  LICHT +
  VLAKTE +
  `
    in vec3 vP,vN,vL;
    in vec2 vU;
    in float vA,vS1,vS2,vS3,vBin;
    flat in vec2 vM;
    uniform vec4 uMa[${N}],uMb[${N}];
    uniform vec4 uLamp,uBal,uJij,uSpeler[10];
    uniform vec3 uLak,uLak2,uBies;
    uniform float uNr,uFlits,uBinnen,uVaag;
    uniform sampler2D tScherm;
    out vec4 o;
  ` +
  SPIEGEL +
  `
    // vloer van het voetbalveld, x opzij en y in de lengte, in meters vanaf de middenstip:
    // versleten grijs asfalt van een schoolplein, met dunne witte lijnen
    vec3 speelvloer(vec2 q){
      float w=max(max(fwidth(q.x),fwidth(q.y)),1e-4),r=length(q),lx=10.-abs(q.x),ly=17.6-abs(q.y);
      float d=max(abs(min(lx,ly)-.05),0.);
      if(min(lx,ly)>.05)d=min(d,min(abs(q.y),abs(r-3.)));
      d=min(d,max(r-.07,0.));
      float n1=texture(tRuis,q*.071).r,n2=texture(tRuis,q*.43).g,n3=texture(tRuis,q*3.7).b,
            n4=texture(tRuis,vec2(q.x*.21,q.y*.012)).r,n5=texture(tRuis,q*.017+.3).g,grof=texture(tRuis,q*13.).r;
      vec3 a=vec3(.185,.177,.163);
      // banen in de lengte van het asfalteren, vlekken en steentjes
      a*=(.89+.22*n4)*(.90+.20*n5)*(.90+.20*n1)*(.86+.28*n3)*mix(1.,.72+.56*grof,clamp(1.-w*18.,0.,1.));
      a=mix(a,vec3(.085,.082,.078),.30*smoothstep(.62,.80,n2));
      // de lijnen zijn half weggesleten
      float slijt=smoothstep(.36,.74,n2*.6+n1*.5);
      a=mix(a,vec3(.60,.59,.56),clamp((.035-d)/w+.5,0.,1.)*min(1.,.07/w)*(.80-.55*slijt));
      // ring onder de speler die je bestuurt
      if(uJij.w>.5)a=mix(a,vec3(.85,.80,.10),uJij.z*clamp((.045-abs(length(q-uJij.xy)-.48))/w+.5,0.,1.));
      return a*(.80+.30*n1)*(.86+.28*n3);
    }
    // de tekst op de kentekenplaat: M-DIJK, dat kan geen echt kenteken zijn. Vijf bij zeven blokjes per letter
    const int LETB[6]=int[](585397,31,1001009,462980,231490,576152),LETO[6]=int[](17969,0,17982,4238,2636,21073);
    float letters(vec2 q){
      float n=(q.x+.200)/.0725;
      int i=int(floor(n));
      if(i<0||i>5||abs(q.y)>=.035)return 0.;
      ivec2 k=ivec2(floor(fract(n)*7.25),floor((.035-q.y)*100.));
      if(k.x>4)return 0.;
      int rij=k.y<4?LETB[i]>>(5*(3-k.y)):LETO[i]>>(5*(6-k.y));
      return float(rij>>(4-k.x)&1);
    }
    float zaag(float t){ return abs(fract(t)-.5)*2.; }
    // afstand tot de dichtstbijzijnde naad van de F-35; elke regel is een luik of plaatrand
    float panelen(vec3 q,bool rechts){
      float d=1.,x=q.x,y=q.y,z=q.z;
      bool onder=vN.y<-.35,boven=vN.y>.35;
      if(z>2.9&&y>.9||y>1.7&&x<-4.4){
        // staartvinnen en stabilo's
        return min(abs(z-2.55),1.);
      }
      if(y>1.72){
        // vleugel: voorrandklep, tankluiken en vleugeltip
        float voor=2.35-(y-1.45)*1.005;
        d=min(d,abs(x-voor+.62));
        if(x<voor-.62){
          d=min(d,abs(y-3.62));
          d=min(d,abs(x-voor+2.05));
        }
        return min(d,abs(y-5.06));
      }
      d=min(d,abs(x-6.70));
      d=min(d,abs(x-5.92));
      if(!boven||x<3.)d=min(d,abs(x-3.42-.16*zaag((z+y)*1.7)));
      if(onder){
        if(x>-2.7&&x<1.75){ d=min(d,abs(y-.30));d=min(d,abs(y-1.04)); }
        d=min(d,abs(x-1.75-.22*zaag(y*1.9)));
        d=min(d,abs(x+2.70+.22*zaag(y*1.9)));
        d=min(d,abs(x+4.25));
      } else {
        d=min(d,abs(x-.62+.24*zaag(y*1.9)));
        d=min(d,abs(x+1.05));
        d=min(d,abs(x+2.75+.24*zaag(y*1.9)));
        d=min(d,abs(x+4.35));
        if(boven&&x<.62&&x>-4.35)d=min(d,abs(y-.52));
        // losse luikjes, links en rechts niet gelijk
        vec2 k=abs(vec2(x-(rechts?-.25:-1.9),y-1.12))-vec2(.34,.20);
        d=min(d,abs(max(k.x,k.y)));
        k=abs(vec2(x-4.75,z-1.62))-vec2(.42,.13);
        if(!boven)d=min(d,abs(max(k.x+.25*abs(k.y),k.y)));
      }
      return d;
    }
    void main(){
      if(uVaag>0.&&ign(gl_FragCoord.xy+5.)<uVaag)discard;
      vec3 N=normalize(vN),V=normalize(uOog-vP);
      int i1=int(vM.x+.5),i2=int(vM.y+.5);
      float k=i1==i2?1.:clamp(vS2/max(fwidth(vS2),1e-5)+.5,0.,1.);
      vec4 A=mix(uMa[i2],uMa[i1],k),B=mix(uMb[i2],uMb[i1],k);
      int soort=int((k>.5?uMb[i1].w:uMb[i2].w)+.5);
      vec3 a=A.rgb;
      if(soort==1){
        // tweede kleur onder de lijn, met een smalle bies ertussen
        float w=max(fwidth(vS3),1e-5);
        a=mix(uLak2,uLak,clamp(vS3/w+.5,0.,1.));
        a=mix(a,uBies,clamp((.017-abs(vS3-.052))/w+.5,0.,1.));
      }
      if(soort==2)a=uLak2;
      if(soort==16)a=speelvloer(vL.xz*2.5);
      float ruw=A.a,metaal=B.x,naad=1.;
      if(soort==17&&abs(vS1)<.3&&abs(vS2)<.1){
        // zwarte rand, blauwe strook en letters; ver weg lopen de letters over in grijs
        float w=max(fwidth(vS1),1e-5),rand=min(.260-abs(vS1),.055-abs(vS2));
        vec2 q=vec2(vS1,vS2);
        float t=(letters(q)+letters(q+vec2(w,0.)*.33)+letters(q-vec2(w,0.)*.33))/3.;
        a=mix(a,vec3(.012),mix(t,.42*step(abs(vS1-.017),.215)*step(abs(vS2),.035),smoothstep(.006,.016,w)));
        if(vS1<-.222)a=vec3(.010,.035,.24);
        a=mix(a,vec3(.012),smoothstep(.0014,.0,abs(rand-.0055)-.0012));
      } else if(soort==18){
        // geweven koolstofvezel onder blanke lak, dichtbij te zien
        vec3 m=abs(N);
        vec2 q=(m.y>.6?vL.xz:m.x>.6?vL.zy:vL.xy)*170.,c=floor(q);
        float f=mod(c.x+c.y,4.)<2.?fract(q.x):fract(q.y),w=max(fwidth(q.x),fwidth(q.y));
        a*=mix(1.,.45+2.2*f*(1.-f)*2.,1.-smoothstep(.25,.9,w));
      } else if(soort==19){
        // band: groeven rondom, dwarse sneden, en ribbels op de wang
        float r=length(vL.yz),x=vL.x,w=max(fwidth(x),1e-5),h=atan(vL.z,vL.y)*.35,g=1.;
        if(r>.344){
          float d=min(abs(abs(x)-.026),abs(abs(x)-.068));
          g=smoothstep(.0045,.0045+w,d);
          float s=abs(fract((h+abs(x)*.55)*28.)-.5)/28.;
          g*=abs(x)>.034?mix(1.,.35,(1.-smoothstep(.0012,.0012+w,s))*(1.-smoothstep(.002,.008,w))):1.;
          a=mix(vec3(.004),vec3(.024,.023,.022),g);
        } else {
          float e=max(fwidth(r),1e-5);
          a*=1.+.9*smoothstep(.0016+e,.0016,min(abs(r-.327),abs(r-.284)));
          a*=1.+.35*step(.5,fract(h*95.))*step(abs(r-.333),.004)*(1.-smoothstep(.002,.006,e));
        }
      }
      if(soort==15){
        // naden per beeldpunt uitgerekend: x vooruit, y opzij, z omhoog op het toestel
        vec3 q=vec3(-vL.z,abs(vL.x),vL.y);
        naad=abs(vS1)<.49?abs(vS1):1.;
        naad=min(naad,panelen(q,vL.x>0.));
        // lichte baan over elke naad, zoals de reparatietape op het echte toestel
        float baan=1.-smoothstep(.030,.036,naad),r1=texture(tRuis,vec2(q.x*.09,q.y*.13+q.z*.11)).r,
              r2=texture(tRuis,vec2(q.x*.55,q.y*.8+q.z*.7)).g,veeg=texture(tRuis,vec2(q.x*.035,q.y*1.7+q.z*1.3)).b;
        a=mix(uLak*(.84+.30*r1),uLak2,baan*.8);
        // vette vingers, regenstrepen naar achteren en roet bij de uitlaat
        a*=.92+.16*r2;
        a*=1.-.30*smoothstep(.52,.80,veeg);
        a*=mix(1.,.62+.25*r2,smoothstep(-4.9,-6.3,q.x)*(1.-smoothstep(.9,1.7,q.y)));
        ruw=.80+.06*r2;
        metaal=0.;
      }
      float laag=B.y,ao=vA;
      // kier tussen panelen
      float fw=max(fwidth(vS1),1e-5),kier=soort==7||soort==17?0.:1.-smoothstep(.0014,.0014+fw*1.2,soort==15?naad:abs(vS1));
      kier*=min(1.,.0036/fw);
      float nv=max(dot(N,V),.001);
      if(soort==1){
        // metallic: donkerder naar de randen, met fijne schittering dichtbij
        float d=distance(vP,uOog),s=texture(tRuis,(vL.xz+vL.yy)*9.).a-.5;
        a*=mix(.34,1.30,pow(nv,.95))*(1.+s*.5*smoothstep(9.,2.,d));
      } else if(soort==3){
        float s=texture(tRuis,(vL.xz+vL.yz)*5.).b;
        a*=.82+.36*s;
        if(kier>0.)a=mix(a,vec3(.34,.20,.11),kier*.6);
        kier=0.;
      } else if(soort==8)a*=.75+.5*fract(length(vL.yz)*90.);
      else if(soort==14)a*=.45+1.1*texture(tRuis,vL.xz*1.9+vL.y).g*(.6+.8*texture(tRuis,vL.xz*7.3).b);
      else if(soort==20){
        // verweerde planken met de nerf in de lengte, hier en daar grijs uitgeslagen
        a*=(.50+.62*texture(tRuis,vec2(vL.x*2.6,vL.z*.09)).g)*(.68+.64*texture(tRuis,vec2(vL.x*11.,vL.z*.27)).r);
        a=mix(a,vec3(dot(a,vec3(.36,.5,.14)))*vec3(1.12,1.04,.92),.35+.6*smoothstep(.35,.7,texture(tRuis,vL.xz*.31).b));
      } else if(soort==12||soort==13){
        // stof van een jas of broek
        a=(soort==12?uLak:uLak2)*(.78+.44*texture(tRuis,vL.xy*3.1+vL.z*1.7).g);
      }
      float zl=dot(N,uZon)>0.?zonvrij(vP,N)*voerschaduw(vP+N*.022,.00006):0.;
      vec4 l1,l2;
      plek(vP,l1,l2);
      float nl=max(dot(N,uZon),0.),schuif=0.;
      if(soort==16){
        // schaduw van de bal: rond, scherper naarmate hij dichter bij de grond is
        vec3 b=uBal.xyz-vP;
        float hoog=max(dot(b,uZon),0.),z=uBal.w*.12+hoog*.012,d=length(cross(b,uZon));
        zl*=smoothstep(uBal.w-z,uBal.w+z,d);
        ao*=1.-.75*uBal.w*uBal.w/max(dot(b,b),uBal.w*uBal.w);
        schuif=step(min(d,length(b)),uBal.w*3.);
        // spelers als staande staven in de zon
        for(int i=0;i<10;i++){
          if(uSpeler[i].w<.5)continue;
          vec3 s=uSpeler[i].xyz-vP;
          float t=max(dot(s.xz,uZon.xz),0.)/dot(uZon.xz,uZon.xz),h=clamp(t*uZon.y,.05,1.62),e=length(cross(s+vec3(0,h,0),uZon)),
                dik=h>1.40?.105:h>.85?.20:.15,g=.02+h*.03;
          if(t>0.)zl*=smoothstep(dik-g,dik+g,e);
          float r=length(s.xz);
          ao*=1.-.5*exp(-r*r*9.);
          if(min(e,r)<.75)schuif=1.;
        }
        if(uJij.w>.5&&distance((vL.xz*2.5),uJij.xy)<.8)schuif=1.;
      }
      // ambient per richting, binnen iets warmer door licht dat van de bekleding terugkomt
      vec3 om=omgevingp(N,l1,l2)*ao;
      om+=vBin*vec3(.46,.47,.50)*(.55+.45*N.y)*mix(.35,1.,uBinnen)*(.75+.5*l2.x);
      vec3 c=a*(1.-metaal)*(EZ*nl*zl+om)*PI1;
      if(metaal>0.&&laag>.5)c+=a*metaal*(EZ*nl*zl*.7+om*.85)*PI1;
      vec3 H=normalize(V+uZon),R=reflect(-V,N);
      float nh=max(dot(N,H),0.),vh=max(dot(V,H),0.),fs=(soort==11?1.:ao*ao)*(1.-kier);
      // glans van het materiaal zelf
      {
        float r=ruw*ruw,r2=r*r,D=r2/(3.1416*pow(nh*nh*(r2-1.)+1.,2.)),G=.5/(nl*sqrt(nv*nv*(1.-r2)+r2)+nv*sqrt(nl*nl*(1.-r2)+r2)+1e-4);
        vec3 f0=mix(vec3(.04),a,metaal*(1.-laag*.6)),F=f0+(1.-f0)*pow(1.-vh,5.);
        c+=EZ*zl*nl*min(D*G,24.)*F*mix(1.,.6,laag);
        vec3 fr=f0+(max(vec3(1.-ruw),f0)-f0)*pow(1.-nv,5.);
        if(ruw<.8||metaal>.5)c+=omgeven(R,l1,l2,ruw)*fr*fs*mix(1.,.45,laag);
      }
      // heldere laklaag erbovenop
      if(laag>.5){
        float F=(.04+.96*pow(1.-nv,5.))*fs;
        vec3 h=omgeven(R,l1,l2,.02);
        c=mix(c,h,F);
        c+=EZ*zl*min(pow(nh,2600.)*620.,60.)*.045*step(0.,dot(N,uZon));
      }
      if(kier>0.)c*=1.-.86*kier;
      if(soort==4)c+=vec3(1.,.96,.86)*B.z*uLamp.x;
      else if(soort==5)c+=vec3(1.,.018,.008)*(uLamp.y+uLamp.z*3.);
      else if(soort==6)c+=vec3(1.,.36,.02)*uLamp.w*2.4;
      else if(soort==7)c+=pow(texture(tScherm,vec2(vU.x,1.-vU.y)).rgb,vec3(2.2))*1.35;
      else if(soort==9)c+=vec3(1.)*(uFlits*7.);
      else if(soort==10)c+=vec3(1.,.05,.03)*(uFlits*5.);
      else c+=a*B.z*.5;
      o=vec4(klaar(c,vP),1.-(schuif>0.?19.:uNr)/255.);
    }
  `;
const glasFrag =
  KOP +
  LICHT +
  VLAKTE +
  `
    in vec3 vP,vN,vL;
    in float vA;
    flat in vec2 vM;
    uniform vec4 uLamp;
    uniform float uBinnen;
    out vec4 o;
  ` +
  SPIEGEL +
  `
    void main(){
      vec3 N=normalize(vN),V=normalize(uOog-vP);
      bool in_=dot(N,V)<0.;
      if(in_)N=-N;
      int m=int(vM.x+.5);
      float nv=max(dot(N,V),.001),F=.05+.95*pow(1.-nv,5.);
      vec4 l1,l2;
      plek(vP,l1,l2);
      vec3 R=reflect(-V,N),h=omgeven(R,l1,l2,.0);
      float zl=voerschaduw(vP+N*.02,.0001)*zonvrij(vP,N);
      h+=EZ*zl*min(pow(max(dot(R,uZon),0.),1800.)*160.,40.)*.35;
      vec3 tint=vec3(.004,.006,.006);
      float a=.30;
      if(in_){
        // van binnen naar buiten kijk je er bijna doorheen; tegen de zon in zie je wat stof op het glas
        F*=.3;
        a=.04;
        h=vec3(.03)+EZ*zl*pow(max(dot(-V,uZon),0.),24.)*.05;
      }
      if(m==37&&!in_){
        // goudbruine laag op de kap van de F-35
        a=.50;
        tint=vec3(.030,.020,.007);
        F=mix(F,1.,.10);
        h*=vec3(1.,.86,.62);
      }
      if(m==9){
        a=.06;
        tint=vec3(.02);
      } else if(m==10){
        a=.62;
        tint=vec3(.16,.003,.002)+vec3(.30,.004,.002)*(uLamp.y*.5+uLamp.z);
      }
      float b=clamp(F+a,0.,1.);
      vec3 c=afwerking(h*F)+afwerking(tint)*a*(1.-F);
      o=vec4(horizon(c,vP)*1.,b);
    }
  `;
const diep = [
  KOP +
    `in vec4 a_p;uniform mat4 modelMatrix,viewMatrix,projectionMatrix;void main(){gl_Position=projectionMatrix*(viewMatrix*(modelMatrix*vec4(a_p.xyz*.00025,1.)));}`,
  KOP + `out vec4 o;void main(){o=vec4(1.);}`,
];

// Model uit public/data: een hoekpunt is 20 bytes (plek, richting + contactschaduw, twee materialen + lijnen, beeldplek)
export function laadModel(L, naam) {
  // het verkeer en je eigen trekker delen een model
  const al = (L.modellen ||= {});
  return (al[naam] ||= haalModel(L, naam).catch((e) => {
    al[naam] = null;
    throw e;
  }));
}
async function haalModel(L, naam) {
  const [j, b] = await Promise.all([L.json(naam + '.json'), L.bin(naam + '.bin')]),
    delen = {};
  for (const n in j.delen) {
    const [nv, ni, o, oi] = j.delen[n],
      g = new T.BufferGeometry(),
      B = (A, stap, m, van, norm) => new T.InterleavedBufferAttribute(new T.InterleavedBuffer(A, stap), m, van, norm);
    g.setAttribute('a_p', B(new Int16Array(b, o, nv * 10), 10, 4, 0, false));
    g.setAttribute('a_n', B(new Int8Array(b, o, nv * 20), 20, 4, 8, true));
    g.setAttribute('a_m', B(new Uint8Array(b, o, nv * 20), 20, 4, 12, false));
    g.setAttribute('a_u', B(new Uint16Array(b, o, nv * 10), 10, 2, 8, true));
    g.setIndex(new T.BufferAttribute(new Uint16Array(b, oi, ni), 1));
    g.boundingSphere = omvang(g.getAttribute('a_p'));
    delen[n] = g;
  }
  return { ...j, delen };
}

const SCHAAL = 0.00025; // een stap in het model, in meters
/** de bol om een deel heen: wat buiten beeld valt slaat three.js dan over */
function omvang(p) {
  const doos = new T.Box3(),
    v = new T.Vector3();
  for (let i = 0; i < p.count; i++) doos.expandByPoint(v.fromBufferAttribute(p, i).multiplyScalar(SCHAAL));
  const bol = doos.getBoundingSphere(new T.Sphere());
  bol.radius += 0.05;
  return bol;
}
/** hetzelfde deel met veel minder driehoeken, voor van ver: alles binnen een blokje van cel wordt een punt */
export function grof(g, cel, stoffen = true) {
  const bewaard = (g.userData.grof ||= {}),
    soort = cel + (stoffen ? 's' : '');
  if (bewaard[soort]) return bewaard[soort];
  const p = g.getAttribute('a_p'),
    stof = g.getAttribute('a_m'),
    { array: oud } = g.index,
    eerste = new Map(),
    naar = new Uint16Array(p.count),
    I = [];
  for (let i = 0; i < p.count; i++) {
    // verschillende stoffen blijven los van elkaar, anders verkleurt de rand
    const k =
      [p.getX(i), p.getY(i), p.getZ(i)].map((v) => Math.round((v * SCHAAL) / cel)).join() +
      (stoffen ? '/' + stof.getX(i) : '');
    if (!eerste.has(k)) eerste.set(k, i);
    naar[i] = eerste.get(k);
  }
  for (let i = 0; i < oud.length; i += 3) {
    const [a, b, c] = [naar[oud[i]], naar[oud[i + 1]], naar[oud[i + 2]]];
    if (a !== b && b !== c && a !== c) I.push(a, b, c);
  }
  const uit = new T.BufferGeometry();
  for (const n in g.attributes) uit.setAttribute(n, g.attributes[n]);
  uit.setIndex(new T.BufferAttribute(new Uint16Array(I), 1));
  uit.boundingSphere = g.boundingSphere;
  return (bewaard[soort] = uit);
}

// van een schaduw zie je alleen de omtrek: punten op zoveel meter van elkaar is genoeg
const SCHADUWNET = 0.06;

export class Voertuig {
  constructor(M, model, nr) {
    this.M = M;
    this.model = model;
    this.nr = nr;
    this.g = new T.Group();
    this.sch = new T.Group();
    this.vorig = new T.Matrix4();
    this.nu = new T.Matrix4();
    const V4 = (f) => SOORTEN.map(f);
    this.U = {
      ...M.U,
      uMa: { value: V4((s) => new T.Vector4(...s[0], s[1])) },
      uMb: { value: V4((s) => new T.Vector4(s[2], s[3], s[4], s[5])) },
      uLamp: { value: new T.Vector4(1, 0.35, 0, 0) },
      uLak: { value: new T.Vector3(...STOF.lak[0]) },
      uLak2: { value: new T.Vector3(...STOF.lak2[0]) },
      uBies: { value: new T.Vector3(...STOF.lak[0]) },
      uNr: { value: nr },
      uSpeler: { value: Array.from({ length: 10 }, () => new T.Vector4()) },
      uJij: { value: new T.Vector4() },
      uBal: { value: new T.Vector4(0, -99, 0, 0.11) }, // alleen voor de vloer van het voetbalveld
      uKubus: { value: 0 }, // alleen aan voor het voertuig waar de kubus omheen hangt
      uFlits: { value: 0 },
      uBinnen: { value: 0 },
      uVaag: { value: 0 },
      tScherm: { value: null },
    };
    const RUW = (v, f, x = {}) =>
      new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: v, fragmentShader: f, uniforms: this.U, ...x });
    this.mat = RUW(vert, frag);
    this.glas = RUW(vert, glasFrag, {
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.CustomBlending,
      blendSrc: T.OneFactor,
      blendDst: T.OneMinusSrcAlphaFactor,
      blendSrcAlpha: T.ZeroFactor,
      blendDstAlpha: T.OneFactor,
    });
    this.diep = RUW(diep[0], diep[1], { side: T.DoubleSide });
    this.delen = {};
  }
  /** een deel van het model als los beweegbaar stuk; ouder is een ander stuk of niets */
  deel(naam, ouder, o = {}) {
    const g = this.model.delen[naam],
      glas = naam.startsWith('glas'),
      m = new T.Mesh(g, o.mat || (glas ? this.glas : this.mat));
    m.renderOrder = glas ? 12 : 0;
    (ouder || this.g).add(m);
    if (!glas && o.schaduw !== false) {
      const s = new T.Mesh(grof(g, SCHADUWNET, false), this.diep);
      s.frustumCulled = false;
      s.matrixAutoUpdate = false;
      s.matrixWorldAutoUpdate = false;
      this.sch.add(s);
      m.userData.schaduw = s;
    }
    return m;
  }
  /** van ver weg een grover net, met punten op zoveel meter van elkaar */
  ver(aan, cel) {
    if (aan === this.isVer) return;
    this.isVer = aan;
    this.g.traverse((m) => {
      if (!m.geometry?.attributes.a_p) return; // een vlam of een bordje heeft een eigen net
      const heel = (m.userData.net ||= m.geometry);
      m.geometry = aan ? grof(heel, cel) : heel;
    });
  }
  /** plaatsen en onthouden waar het vorig beeld stond; pas aanroepen als alle delen goed staan */
  zet(pos, q) {
    this.g.position.copy(pos);
    this.g.quaternion.copy(q);
    this.g.updateMatrixWorld(true);
    this.vorig.copy(this.nu);
    this.nu.copy((this.anker || this.g).matrixWorld);
    if (this.sprong) {
      this.vorig.copy(this.nu);
      this.sprong = false;
    }
    this.g.traverse((m) => m.userData.schaduw && m.userData.schaduw.matrixWorld.copy(m.matrixWorld));
  }
  toon(a) {
    if (a && !this.g.visible) this.sprong = true;
    this.g.visible = this.sch.visible = a;
  }
}

/** Meebewegende spiegeling: elk beeld een zijde van de kubus, op lage resolutie en zonder fijn detail. */
export class Kubus {
  constructor(M, maat = 128) {
    this.M = M;
    this.rt = new T.WebGLCubeRenderTarget(maat, {
      generateMipmaps: true,
      minFilter: T.LinearMipmapLinearFilter,
      magFilter: T.LinearFilter,
    });
    this.k = new T.CubeCamera(0.3, 9000, this.rt);
    this.k.coordinateSystem = M.R.coordinateSystem;
    this.k.updateCoordinateSystem();
    this.n = 0;
    this.klaar = false;
  }
  teken(pos, zijden = 1) {
    const { M, k } = this,
      { U, R, G } = M,
      oog = U.uOog.value.clone(),
      bel = U.uBel.value.clone(),
      vlieg = U.uVlieg.value.clone(),
      vs = U.uVs.value.clone(),
      nab = U.uNab.value.w;
    k.position.copy(pos);
    k.updateMatrixWorld(true);
    U.uOog.value.copy(pos);
    U.uBel.value.set(1, 1);
    // alle bomen als plaatje, geen gras, geen schaduw van dichtbij
    U.uVlieg.value.z = 500;
    U.uVs.value.set(0, 0, 0, 0);
    U.uNab.value.w = 0;
    const weg = [M.gloed, M.voertuigen, M.D.g, G.R.o, ...G.gr];
    for (const n of G.soorten) for (const l of G.V[n].l) weg.push(l.blad.o, l.hout.o);
    for (const l of G.S) for (const q of l) weg.push(q.b.o);
    const was = weg.map((o) => o?.visible);
    weg.forEach((o) => o && (o.visible = false));
    const terug = M.W.spiegel(pos);
    G.spiegel(pos.x, pos.z, LAKVER);
    for (let i = 0; i < (this.klaar ? zijden : 6); i++) {
      R.setRenderTarget(this.rt, this.n);
      R.clear(true, true, false);
      R.render(M.sc, k.children[this.n]);
      this.n = (this.n + 1) % 6;
    }
    R.setRenderTarget(null);
    weg.forEach((o, i) => o && (o.visible = was[i]));
    terug();
    U.uOog.value.copy(oog);
    U.uBel.value.copy(bel);
    U.uVlieg.value.copy(vlieg);
    U.uVs.value.copy(vs);
    U.uNab.value.w = nab;
    this.klaar = true;
  }
}
