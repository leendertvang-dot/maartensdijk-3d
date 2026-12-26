import * as T from 'three';
import { KOP, LICHT, VLAKTE, BETON } from './glsl.js';
import { FOTO } from './omgeving.js';
import { JAAR } from './seizoen.js';
import { NAT } from './regen.js';
export const wereldVert =
  KOP +
  `
    in vec4 a_p;
    in vec4 a_n;
    in vec2 a_u;
    in vec4 a_k;
    uniform mat4 projectionMatrix,viewMatrix;
    uniform vec3 uOog;
    uniform vec3 uBlok;
    out vec3 vP,vN,vK;
    out vec2 vU;
    out float vA;
    flat out float vL;
    flat out vec2 vM;
    void main(){
      vP=a_p.xyz*.01+uBlok;
      float w=a_p.w<0.?a_p.w+65536.:a_p.w;
      vM=vec2(mod(w,256.),floor(w/256.))*.025;
      vN=a_n.xyz;
      vA=a_n.w;
      vU=a_u*.01;
      vK=a_k.rgb*2.;
      vL=floor(a_k.a*255.+.5);
      gl_Position=projectionMatrix*(viewMatrix*vec4(vP,1.));
      if(abs(vL-10.)<.5&&abs(vP.y-.02)<.004&&vN.y>.9){
        // putdeksel in zijn ring, spijlen op een kolk: hoogtes zijn hele centimeters, dus ze liggen gelijk; het lichtste ligt boven
        vec4 q=projectionMatrix*(viewMatrix*vec4(mix(vP,uOog,min(.03*vK.r/max(distance(vP,uOog),.1),.3)),1.));
        gl_Position.z=q.z/q.w*gl_Position.w;
      }
      if(vL>63.5&&abs(vL-84.)>.5){
        // wat op een muur ligt een stukje naar je toe halen, maar nooit zo ver dat het door een heg of boom schijnt
        float a=distance(vP,uOog);
        vec4 q=projectionMatrix*(viewMatrix*vec4(mix(vP,uOog,min(.32,.01+a*.03)/max(a,.4)),1.));
        gl_Position.z=q.z/q.w*gl_Position.w;
      }
    }
  `;
export const wereldFrag =
  KOP +
  LICHT +
  VLAKTE +
  JAAR +
  NAT +
  FOTO +
  BETON +
  `
    in vec3 vP,vN,vK;
    in vec2 vU;
    in float vA;
    flat in float vL;
    flat in vec2 vM;
    uniform sampler2DArray tLaag,tLaagN;
    uniform vec4 uMat[32];
    out vec4 o;
    float rand(vec2 p){
      return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);
    }
    void main(){
      vec3 N=normalize(vN);
      vec3 V=uOog-vP;
      float ds=length(V);
      V/=ds;
      vec3 alb;
      float glas=0.,schijn=0.,binnen=0.,zl=1.,hol=1.,door=0.,water=-1.;
      vec2 nm;
      vec3 px=dFdx(vP),py=dFdy(vP);
      vec2 ux=dFdx(vU),uy=dFdy(vU);
      float de=ux.x*uy.y-ux.y*uy.x;
      vec3 Tu=(px*uy.y-py*ux.y)*sign(de);
      Tu=normalize(Tu-N*dot(Tu,N)+vec3(1e-6,0.,0.));
      vec3 Tv=cross(N,Tu);
      Tv*=dot(Tv,(py*ux.x-px*uy.x)*sign(de))<0.?-1.:1.;
      if(vL<63.5){
        int li=int(vL+.5);
        vec4 m=uMat[li];
        vec2 uv=vec2(vU.x,-vU.y)/m.xy;
        vec4 t=texture(tLaag,vec3(uv,vL),LB);
        alb=t.rgb;
        hol=t.a;
        nm=texture(tLaagN,vec3(uv,vL),LB).rg*2.-1.;
        schijn=m.w;
        door=m.z;
        float g1=texture(tRuis,vP.xz*.0131+vP.y*.01).r;
        float g2=texture(tRuis,vP.xz*.057+vec2(vP.y*.05)).r;
        if(li>20&&li<27&&li!=25){
          float v=smoothstep(7.,30.,ds);
          if(v>.0&&li!=23){
            vec4 t2=texture(tLaag,vec3(uv*.293+.37,vL),LB);
            alb=mix(alb,t2.rgb,.45*v);
            hol=mix(hol,mix(t2.a,.62,.4),.55*v);
          }
          alb*=mix(vec3(.74,.80,.76),vec3(1.14,1.18,1.12),g1*.65+g2*.35);
        } else if(N.y>.9&&li>15)alb*=.78+.44*(g1*.55+g2*.45);
        else alb*=.88+.24*g2;
        bool ijzer=li==10&&N.y>.9&&abs(vP.y-.02)<.004;
        if(ijzer&&abs(vK.r-.42)<.03&&length(vU)<.41){
          // gietijzeren putdeksel: noppen in ringen, een gladde rand en twee gaten voor de haak
          float ro=length(vU),ring=floor(ro/.05),hk=atan(vU.y,vU.x)/6.2832*max(1.,floor(ring*6.2832)),f=fwidth(ro)+.002,
            nop=smoothstep(.019+f,.019-f,length(vec2(fract(hk)-.5,fract(ro/.05)-.5)*.05))*step(.05,ro)*step(ro,.35),
            gat=smoothstep(.022+f,.022-f,length(vec2(abs(vU.x)-.30,vU.y)));
          alb=vec3(.225,.222,.218)*mix(.30+.75*mix(nop,.35,smoothstep(.015,.05,f)),.06,gat)*(.8+.4*g2);
          nm*=.3;
        }
        if(li==10&&abs(vP.x+1120.)<70.&&abs(vP.z+22.)<45.&&vP.y<4.7){
          // het viaduct van de A27 over de Dorpsweg: de onderkant en de landhoofden
          if(N.y<-.9)alb*=liggers(vU);
          else if(abs(N.y)<.1)alb*=betonmuur(vU.x,vP.y,4.65);
        }
        vec3 los=alb;
        if(door>0.)alb=echtgroen(alb);
        // weilanden krijgen per perceel de kleur van de luchtfoto, zodat ze doorlopen in het land buiten het dorp
        vec3 perceel=li==22&&uFoto>.5&&N.y>.9?texture(tFotoB,fotob(vP.xz)).rgb:vec3(0.);
        if(li==15){
          // riet: vegen omlaag van de regen, en mos dat op het noorden dikker is
          float veeg=texture(tRuis,vec2(vU.x*.21,vU.y*.03+.2)).r,mos=smoothstep(.44,.74,g1*.5+g2*.3+veeg*.2-.16*N.z);
          alb*=.80+.42*veeg;
          alb=mix(alb,alb*vec3(.72,1.06,.42),mos*.75);
        }
        if(li<7&&N.y<.5){
          // muren: donkerder bij de grond, strepen van de regen en vlekken in de steen
          float streep=texture(tRuis,vec2(vU.x*.31,vP.y*.045)).r,vlek=texture(tRuis,vec2(vU.x*.09+.4,vP.y*.13)).r;
          alb*=mix(.74,1.,smoothstep(-.1,1.1,vP.y+(g2-.5)*1.4))*(.86+.16*streep+.14*vlek);
        } else if(li>15&&li<21&&N.y>.9&&vP.y<1.){
          // straat: vlekken, en mos in de voegen waar weinig gereden wordt
          float vlek=texture(tRuis,vP.xz*.19+.3).r,mos=smoothstep(.45,.75,g1)*(li>17?1.:0.);
          alb*=1.-.26*smoothstep(.58,.82,vlek);
          alb=mix(alb,alb*vec3(.70,.86,.46),mos*(1.-smoothstep(.45,.85,hol))*.8);
        }
        if(perceel.g>0.){
          // net zo gemengd als in omgeving.js: groen wordt grijzer, kale grond niet
          float gr=smoothstep(0.,.25,(perceel.g-max(perceel.r,perceel.b))/perceel.g);
          alb=los/vec3(.100,.150,.029)*mix(perceel,echtgroen(perceel)*.95,gr);
        } else{
          vec3 kl=vK;
          if((li==10||li==25)&&!ijzer&&!(li==10&&abs(vP.y-.01)<.004&&abs(vK.r-.72)<.02)&&uFoto>.5&&N.y>.9&&vP.y<.1){
            // een breed erf is nooit egaal: lichte en donkere plekken, zand en sporen komen van de luchtfoto
            vec3 gem=li==10?vec3(.229,.223,.187):vec3(.300,.271,.223),f=textureLod(tFotoB,fotob(vP.xz),1.).rgb;
            kl=mix(vK,clamp(f/(gem*vK),.62,1.45)*vK,.85);
            alb=mix(gem,alb,.6);
          }
          alb*=kl;
        }
        if(uJaar.x+uJaar.y+uJaar.z>0.){
          bool grond=N.y>.9&&li>15&&vP.y<1.;
          if(li>20&&li<24||li==26)alb=jaargras(alb,g1);
          if(grond)alb=bladval(alb,vP.xz,ds,li<18?.45:li==22?.12:1.);
          // op de rijbaan is gereden, op de stoep gelopen
          float s=sneeuwdek(vP,N,!grond?1.:li<18?.40:li<21?.58:1.);
          alb=mix(alb,SNEEUW,s);
          hol=mix(hol,.92,s);
          nm*=1.-.8*s;
          door*=1.-s;
          schijn*=1.-s;
        }
        if(uRegen>0.){
          // steen en tegels zuigen water op; op een straat blijft het ook staan
          // ook het beton van putdeksels en erven, en de verf van de strepen
          bool straat=N.y>.9&&(li>15&&li<21||li==10||li==27)&&vP.y<1.;
          alb*=1.-uRegen*(1.-door)*(straat?.42:N.y>.2?.26:.10);
          if(straat){
            water=plas(vP.xz)*(1.-uJaar.z);
            alb*=1.-.35*water;
            nm=mix(nm,kringen(vP.xz,ds)*.16,water);
          }
        }
      } else{
        float cel=vL-64.,lg=32.+cel;
        bool rt=abs(cel-20.)<.5,ruit=vL>119.5;
        vec2 m=rt?vec2(1.):max(vM,vec2(.05));
        vec2 q=vU;
        bool dak=abs(N.y)>.2;
        float D=dak||rt?0.:ruit?.02:(cel>11.5&&cel<20.5||cel>25.5&&cel<27.5?.11:.09);
        vec3 Tn=normalize(cross(vec3(0.,1.,0.),N)+vec3(1e-5));
        bool rand_=false;
        schijn=.5;
        if(D>0.){
          vec3 d=-V;
          float w=max(dot(d,-N),.10);
          q+=vec2(dot(d,Tn),d.y)/w*D;
          if(q.x<0.||q.x>m.x||q.y<0.||q.y>m.y){
            rand_=true;
            float s=(q.y>m.y)?.40:(q.y<0.)?1.1:.75;
            alb=(q.y<0.?vec3(.20,.20,.19):vec3(.155,.095,.066))*s;
          }
          vec3 S=vec3(dot(uZon,Tn),uZon.y,dot(uZon,N));
          if(S.z>.02){
            vec2 z=clamp(q,vec2(0.),m)+S.xy/S.z*D;
            vec2 e=smoothstep(vec2(-.012),vec2(.012),z)*smoothstep(vec2(-.012),vec2(.012),m-z);
            zl=e.x*e.y;
          }
        }
        nm=vec2(0.);
        if(rand_){
          zl=0.;
          hol=.6;
          schijn=0.;
        } else if(ruit){
          // raam met kleine ruiten: kozijn, schuifraam en roeden worden hier getekend. Het nummer zegt hoeveel ruiten breed en
          // hoog, en of het schuifraam donker is met witte roeden of de kleur van het kozijn heeft (bouw/boerderij.py)
          const float K=.11,R=.05,DIEP=.06;
          float id=vL-120.,dk=step(31.5,id);
          id-=32.*dk;
          vec2 n=vec2(mod(id,4.)+1.,floor(id*.25)+1.),w=max(abs(ux)+abs(uy),vec2(1e-4)),e=min(q,m-q),o1=m-K;
          vec3 kz=vec3(.69,.69,.66)*vK,d=-V,S=vec3(dot(uZon,Tn),uZon.y,dot(uZon,N));
          alb=kz*(.78+.22*smoothstep(0.,.018,min(e.x,e.y)));
          vec2 a=q+vec2(dot(d,Tn),d.y)/max(dot(d,-N),.10)*DIEP;
          if(min(e.x,e.y)>K){
            if(min(min(a.x,a.y)-K,min(o1.x-a.x,o1.y-a.y))<0.){
              alb=kz*.6;
              zl*=.3;
              hol=.7;
            } else{
              if(S.z>.02){
                vec2 z=a+S.xy/S.z*DIEP,s=smoothstep(vec2(K-.01),vec2(K+.01),z)*smoothstep(vec2(-.01),vec2(.01),o1-z);
                zl*=s.x*s.y;
              }
              bool tee=n.y>7.5; // boven twee ruiten, onder een
              if(tee)n.y=2.;
              vec2 b=m-2.*(K+R),p=a-K-R,c=b/n,l=abs(fract(p/c+.5)-.5)*c;
              float h=mix(.017,.012,dk);
              vec2 v=clamp((h+.5*w-l)/w,0.,1.)*min(vec2(1.),2.*h/w);
              if(tee)v.x*=step(b.y*.5,p.y);
              float roe=max(v.x,v.y),mid=n.y<1.5?0.:clamp((.026+.5*w.y-abs(p.y-b.y*floor(n.y*.5+.5)/n.y))/w.y,0.,1.)*min(1.,.052/w.y);
              float st=max(mid,clamp(.5-min(min(p.x,p.y),min(b.x-p.x,b.y-p.y))/max(w.x,w.y),0.,1.));
              float rw=rand(floor(vP.xz*.55+N.xz*2.)+floor(vP.y*.4)*3.7);
              vec2 f=clamp(p/b,0.,1.),k=vec2(.84,.82)/b;
              if(rw>.5)f.x=1.-f.x;
              vec4 t=textureGrad(tLaag,vec3(.08+.84*f.x,.90-.82*f.y,fract(rw*5.3)>.4?53.:54.),ux*k,uy*k);
              alb=t.rgb*mix(1.,mix(.55,1.5,fract(rw*7.3)),t.a);
              alb=mix(alb,mix(kz,vec3(.58,.58,.54),dk),roe);
              alb=mix(alb,mix(kz*.96,vec3(.010,.017,.015),dk),st);
              glas=t.a*(1.-max(roe,st));
              binnen=step(.90,rand(floor(vP.xz*.7+N.xz*3.)+floor(vP.y*.4)));
            }
          }
        } else{
          vec2 f=clamp(q/m,vec2(.002),vec2(.998));
          vec2 k=.5/m;
          float rw=rand(floor(vP.xz*.55+N.xz*2.)+floor(vP.y*.4)*3.7),sp=(cel<4.5||cel>20.5&&cel<22.5)&&rw>.5?-1.:1.;
          if(sp<0.)f.x=1.-f.x;
          k.x*=sp;
          vec2 gx=ux*k,gy=uy*k;
          vec2 u2=vec2(f.x,1.-f.y);
          vec4 t=textureGrad(tLaag,vec3(u2,lg),vec2(gx.x,-gx.y),vec2(gy.x,-gy.y));
          nm=textureGrad(tLaagN,vec3(u2,lg),vec2(gx.x,-gx.y),vec2(gy.x,-gy.y)).rg*2.-1.;
          nm.x*=sp;
          alb=t.rgb*mix(1.,mix(.55,1.7,fract(rw*7.3)),t.a);
          glas=t.a;
          float wit=smoothstep(.30,.55,min(alb.r,min(alb.g,alb.b)))*(1.-glas);
          alb*=mix(vec3(1.),vK,wit);
          nm*=1.-glas;
          if((cel<7.5||cel>20.5&&cel<25.5)&&!dak){
            float r=rand(floor(vP.xz*.7+N.xz*3.)+floor(vP.y*.4));
            binnen=step(.88,r);
          }
          if(dak)alb=mix(alb,vec3(.012,.018,.040),glas*.7);
        }
      }
      vec3 Nb=normalize(Tu*nm.x+Tv*nm.y+N*sqrt(max(1.-dot(nm,nm),.0)));
      vec2 ka=kuv(vP.xz+N.xz*.9);
      vec4 l1,l2;
      plek(vP+N*1.1,l1,l2);
      float ao=vA*voerao(vP);
      if(N.y>.7&&vP.y<1.6)l2.x=textureLod(tAO,kuv(vP.xz),0.).r*1.25;
      else ao*=.62+.38*smoothstep(0.,1.1,vP.y);
      float nl=dot(Nb,uZon),ng=dot(N,uZon);
      float li_=0.;
      if(ng>.0||door>0.)li_=zonlicht(vP,N)*(door>0.?1.:smoothstep(0.,.06,ng))*zl;
      float ho=hol*hol;
      vec3 om=omgevingp(Nb,l1,l2);
      vec3 E;
      if(door>0.){
        float z=li_*smoothstep(.12,.75,hol);
        E=EZ*z*(mix(1.,.36,door)*max(nl,0.)+door*.66*max(-nl,0.)*vec3(.98,1.05,.92)+door*.18)+om*ao*(vL>22.5&&vL<23.5?.05+.55*hol*hol:(.10+.55*hol)*(abs(N.y)<.5?1.55:1.));
      } else E=EZ*max(nl,0.)*li_*mix(1.,smoothstep(.0,.6,hol),.8)*(1.-.62*glas)+om*ao*hol;
      vec3 c=alb*(E+kunstlicht(vP,N))*PI1;
      if(schijn>0.){
        vec3 H=normalize(V+uZon);
        float nh=max(dot(Nb,H),0.),nv=max(dot(normalize(N+Nb*1.5),V),0.);
        float fr=pow(1.-nv,5.)*min(schijn*.16,.22)*ho;
        if(door>0.)c+=EZ*li_*(pow(nh,40.)*.9+pow(nh,9.)*.12)*(.04*schijn+fr)*max(nl,0.);
        else{
          vec3 Ng=normalize(N+Nb*.8);
          float gl=max(dot(Ng,uZon),0.),gv=max(dot(Ng,V),.04),gh=max(dot(Ng,H),0.),ru=clamp(1.-.45*schijn,.30,1.),a2=ru*ru;
          a2*=a2;
          float D_=a2/(3.14159*pow(gh*gh*(a2-1.)+1.,2.)),Vs=.5/(gl*sqrt(gv*gv*(1.-a2)+a2)+gv*sqrt(gl*gl*(1.-a2)+a2)+1e-4),F_=.03+.97*pow(1.-max(dot(V,H),0.),5.);
          c+=EZ*li_*gl*min(D_*Vs*F_,1.2)*mix(.35,1.,hol);
        }
        c+=omgevingp(reflect(-V,normalize(N+Nb)),l1,l2)*ao*hol*(.010*schijn+fr*.55)*(1.-door*.7);
      }
      if(door>0.){
        float te=max(-dot(V,uZon),0.);
        te*=te;
        c+=(EZ*li_*hol*.010+om*ao*(.3+.7*hol)*.012)*door*PI1;
        if(vL<22.5)c+=alb*vec3(2.5,2.3,1.)*EZ*li_*(.03+te*te*.24)*(.4+.6*hol)*PI1;
      }
      if(water>=0.){
        // een natte straat spiegelt de lucht en, onderaan, de donkere huizen en bomen; een plas doet dat scherp
        vec3 Nn=normalize(mix(N+Nb*.6,Nb,water)),R=reflect(-V,Nn),q=R*R;
        float fr=(.02+.98*pow(1.-max(dot(V,Nn),0.),5.))*uRegen*mix(.62,1.,water);
        float vis=(q.x*(R.x>0.?l1.x:l1.z)+q.z*(R.z>0.?l1.w:l1.y))/(q.x+q.z+1e-3);
        vec3 h=lin(lucht(vec3(R.x,max(R.y,.03),R.z),mix(4.,1.5,water)));
        h=mix(h,vec3(.075,.075,.065),smoothstep(.75,.25,vis+max(R.y,0.)*.9)*.85)*min(l2.x*1.2,1.);
        c=mix(c,h,fr);
      }
      if(binnen>0.)c+=vec3(1.15,.62,.24)*glas*(.05+alb*1.9)*.55;
      if(glas>0.02){
        vec3 Nr=normalize(N+(vec3(rand(floor(vP.xz*.5+vP.y)),rand(floor(vP.zx*.5+3.)),.5)-.5)*.035);
        vec3 R=reflect(-V,Nr);
        float fr=.080+.86*pow(1.-max(dot(V,Nr),0.),4.6);
        float az=atan(R.z,R.x);
        float r1=texture(tRuis,vec2(az*.9,.31)).r,r2=texture(tRuis,vec2(az*4.7,.7)).r;
        float sk=.10+.15*r1+.06*r2;
        vec3 hem=lin(lucht(vec3(R.x,max(R.y,.02),R.z),2.5));
        float h=smoothstep(sk+.015,sk-.015,R.y)*(abs(N.y)>.2?0.:1.);
        hem=mix(hem,mix(vec3(.045,.060,.022),vec3(.13,.085,.060),smoothstep(.45,.55,r1))*(.6+.8*r2),h);
        {
          vec3 q=R*R;
          float vis=(q.x*(R.x>0.?l1.x:l1.z)+q.z*(R.z>0.?l1.w:l1.y))/(q.x+q.z+1e-3),bl=texture(tRuis,vec2(az*5.3,R.y*4.1)).r;
          float bm=smoothstep(.70,.40,vis+(bl-.5)*.8+max(R.y,0.)*.35)*step(abs(N.y),.2);
          hem=mix(hem,vec3(.040,.062,.020)*(.5+1.4*r2),bm);
        }
        hem*=mix(.55,1.,min(l2.x,1.));
        c=mix(c,hem,fr*glas);
        c+=(EZ.x/9.3)*vec3(1.,.72,.42)*min(pow(max(dot(R,uZon),0.),900.)*li_*14.,9.)*glas;
      }
      vec3 k=afwerking(nevel(c,vP));
      k=horizon(k,vP);
      o=vec4(k+(rand(gl_FragCoord.xy)-.5)*.006,1.);
    }
  `;
export const diepteVert =
  KOP +
  `in vec4 a_p;uniform mat4 projectionMatrix,viewMatrix;uniform vec3 uBlok;void main(){gl_Position=projectionMatrix*(viewMatrix*vec4(a_p.xyz*.01+uBlok,1.));}`;
export const diepteFrag = KOP + `out vec4 o;void main(){o=vec4(1.);}`;
// per materiaal: [doorschijnend, glans]
export const MATEN = {
  steen_rood: [0, 0.12],
  steen_bruin: [0, 0.12],
  steen_geel: [0, 0.12],
  steen_oud: [0, 0.12],
  steen_licht: [0, 0.12],
  stuc: [0, 0.08],
  rabat: [0, 0.45],
  hout_schutting: [0, 0.15],
  damwand: [0, 0.9],
  golfplaat: [0, 0.8],
  beton: [0, 0.15],
  pan_oranje: [0, 0.7],
  pan_donker: [0, 1.3],
  pan_bruin: [0, 0.7],
  dakleer: [0, 0.25],
  riet: [0, 0.1],
  asfalt: [0, 0.45],
  asfalt_rood: [0, 0.4],
  klinkers_rood: [0, 0.35],
  klinkers_grijs: [0, 0.35],
  tegels: [0, 0.3],
  gras: [1, 0.35],
  weide: [1, 0.35],
  haag: [1, 0.8],
  aarde: [0, 0.1],
  grind: [0, 0.1],
  tuin: [0.8, 0.4],
  verf: [0, 0.9],
  hout: [0, 0.3],
  schors: [0, 0.1],
  lei: [0, 0.55],
};
/** zo ver zie je huizen en bomen in de lak, in meters */
export const LAKVER = 260;

export class Wereld {
  constructor(sc, U, info) {
    this.sc = sc;
    this.U = U;
    this.info = info;
    this.blokken = [];
    this.groep = new T.Group();
    sc.add(this.groep);
    const mt = Array.from({ length: 32 }, () => new T.Vector4(1, 1, 0, 0));
    info.lagen.forEach((n, i) => {
      if (n.startsWith('raam')) return;
      const m = info.laag[i],
        q = MATEN[n] || [0, 0];
      mt[info.plek?.[n] ?? (i < 27 ? i : i - 5)].set(m[0], m[1], q[0], q[1]);
    });
    U.uMat = { value: mt };
    this.stof = (c) =>
      new T.RawShaderMaterial({
        glslVersion: T.GLSL3,
        vertexShader: wereldVert,
        fragmentShader: wereldFrag,
        uniforms: { ...U, uBlok: { value: c } },
      });
    this.diep = new T.RawShaderMaterial({
      glslVersion: T.GLSL3,
      vertexShader: diepteVert,
      fragmentShader: diepteFrag,
      uniforms: { uBlok: { value: new T.Vector3() } },
      side: T.DoubleSide,
    });
  }
  zicht(p, ver, fijn, grof) {
    // Op de grond zie je van een blok heel ver weg hooguit nog een dak of een hele muur, uit de lucht ook wat ertussen zit.
    const verst = p.y < 12 ? grof * 2 : Infinity;
    for (const o of this.blokken) {
      const u = o.userData,
        d = u.bol.distanceToPoint(p);
      o.visible = d < ver;
      o.geometry.setDrawRange(0, d < fijn ? u.ni : d < grof ? u.ng : d < verst ? u.nl : u.nver);
    }
  }
  /** even minder driehoeken: deel(blok, afstand) = hoeveel er hooguit getekend worden. Geeft een functie die alles terugzet */
  even(p, deel) {
    const was = this.blokken.map((o) => o.geometry.drawRange.count);
    for (const o of this.blokken) {
      const u = o.userData;
      o.geometry.setDrawRange(0, Math.min(o.geometry.drawRange.count, deel(u, u.bol.distanceToPoint(p))));
    }
    return () => this.blokken.forEach((o, i) => o.geometry.setDrawRange(0, was[i]));
  }
  /** voor een spiegeling van 128 beeldpunten: dichtbij de grote vlakken, verder daken en hele muren, en ver weg niets */
  spiegel(p) {
    return this.even(p, (u, d) => (d < 40 ? u.nl : d < LAKVER ? u.nver : 0));
  }
  voegToe(b, ng) {
    const g = new T.BufferGeometry();
    g.setAttribute('a_p', new T.BufferAttribute(new Int16Array(b.p), 4));
    g.setAttribute('a_n', new T.BufferAttribute(new Int8Array(b.n), 4, true));
    g.setAttribute('a_u', new T.BufferAttribute(new Int16Array(b.u), 2));
    g.setAttribute('a_k', new T.BufferAttribute(new Uint8Array(b.k), 4, true));
    g.setIndex(new T.BufferAttribute(b.breed ? new Uint32Array(b.i) : new Uint16Array(b.i), 1));
    for (const q of [...Object.values(g.attributes), g.index])
      q.onUpload(function () {
        this.array = null;
      });
    const c = new T.Vector3(b.cx, 0, -b.cy),
      m = this.stof(c);
    const d = this.diep.clone();
    d.uniforms.uBlok = { value: c };
    const bol = new T.Box3(new T.Vector3(...b.a).add(c), new T.Vector3(...b.e).add(c));
    g.boundingSphere = bol.getBoundingSphere(new T.Sphere());
    const o = new T.Mesh(g, m);
    o.matrixAutoUpdate = false;
    o.frustumCulled = true;
    o.renderOrder = 1;
    o.userData = { bol, diep: d, mat: m, c, ng, nl: b.nl ?? ng, nver: b.nver ?? ng, ni: b.ni };
    const s = g.boundingSphere;
    s.center.clone();
    this.groep.add(o);
    this.blokken.push(o);
    return o;
  }
}
