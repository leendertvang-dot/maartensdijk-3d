// Gedeelde GLSL: licht, schaduw, nevel en kleurafwerking (zelfde kleurtabel als de Blender-beelden)
import { WEER } from './regen.js';

export const KOP = `precision highp float;precision highp int;precision highp sampler2DArray;precision highp sampler3D;precision highp sampler2DShadow;`;
export const LICHT = `
  uniform sampler2D tS,tAO,tB,tRuis,tHemel;
  uniform sampler3D tLut,tLV1,tLV2,tZV;
  uniform sampler2DShadow tNabij;
  uniform mat4 uNabij;
  uniform vec4 uKaart;
  uniform vec4 uNab;
  uniform vec3 uZon,uOog;
  uniform vec3 uNevel;
  uniform vec2 uVer;
  uniform float uTijd,uRuis;
  uniform vec2 uBel;
  uniform vec4 uJaar; // hoeveel lente, herfst en sneeuw, en hoe kaal de bomen zijn, zie seizoen.js
  // uVlieg: vanuit de lucht gezien (0..1), 1 / zichtafstand, hoogte boven de kronen; w = voertuigschaduw aan
  uniform vec4 uVlieg;
  uniform sampler2DShadow tVoer;
  uniform mat4 uVoer;
  uniform vec2 uVoerM;
  const float LB=-1.1;
  float ign(vec2 p){
    return fract(52.9829189*fract(dot(floor(p),vec2(.06711056,.00583715)))+uRuis*.61803399);
  }
  ${WEER}
  // blad en gras zijn grijzer dan je denkt: gemeten op de luchtfoto is er veel meer blauw in het groen
  vec3 echtgroen(vec3 c){
    return mix(vec3(dot(c,vec3(.30,.60,.10))),c,vec3(.72,.72,.80))*vec3(.98,1.,1.02);
  }
  const float PI1=.31831;
  vec2 kuv(vec2 xz){
    return vec2((xz.x-uKaart.x)*uKaart.z,(-xz.y-uKaart.y)*uKaart.w);
  }
  // de licht- en schaduwkaarten houden op bij de rand van het dorp, daarbuiten is het open veld
  bool buiten(vec2 u){
    vec2 a=abs(u-.5);
    return max(a.x,a.y)>.4995;
  }
  vec3 omgeving(vec3 n){
    vec3 q=n*n;
    return uStrooi*grauw(q.x*(n.x>0.?vec3(1.18,1.35,1.50):vec3(2.30,2.30,2.20))+q.y*(n.y>0.?vec3(1.92,2.17,2.70):vec3(1.12,1.12,.72))+q.z*(n.z>0.?vec3(1.68,1.81,1.80):vec3(1.15,1.32,1.50)));
  }
  // strooilicht op een plek: aandeel per richting (O N W Z, op, neer) ten opzichte van open veld, met kleur
  void plek(vec3 p,out vec4 a,out vec4 b){
    float h=p.y<4.2?(p.y-1.1)/3.1:1.+(p.y-4.2)/4.8;
    vec3 q=vec3(kuv(p.xz),clamp((h+.5)/3.,.1667,.8333));
    a=b=vec4(1.);
    if(buiten(q.xy))return;
    a=textureLod(tLV1,q,0.)*2.;
    b=textureLod(tLV2,q,0.)*2.;
    // ruim boven de daken staat niets meer in de weg
    float v=smoothstep(11.,24.,p.y);
    a=mix(a,vec4(1.),v);
    b=mix(b,vec4(1.),v);
  }
  vec3 omgevingp(vec3 n,vec4 a,vec4 b){
    vec3 q=n*n;
    return uStrooi*grauw((q.x*(n.x>0.?vec3(1.18,1.35,1.50)*a.x:vec3(2.30,2.30,2.20)*a.z)+q.y*(n.y>0.?vec3(1.92,2.17,2.70)*b.x:vec3(1.12,1.12,.72)*b.y)+q.z*(n.z>0.?vec3(1.68,1.81,1.80)*a.w:vec3(1.15,1.32,1.50)*a.y))*vec3(mix(1.,b.z,.65),1.,mix(1.,b.w,.65)));
  }
  float gebouwschaduw(vec3 p,vec3 n){
    vec3 q=p+n*.5;
    vec2 u=kuv(q.xz);
    return buiten(u)?1.:mix(.86,smoothstep(-.35,.25,q.y-textureLod(tS,u,0.).r*25.5),uDaglicht.w);
  }
  // zon in de kronen: op vijf hoogten vooraf uitgerekend, 1 = vrij
  float zonkroon(vec3 p){
    float h=(p.y-4.5)/3.5;
    if(buiten(kuv(p.xz)))return 1.;
    float t=textureLod(tZV,vec3(kuv(p.xz),(clamp(h,0.,4.)+.5)*.2),0.).r;
    return mix(mix(.71,t,uDaglicht.w),1.,max(clamp((p.y-18.5)/3.5,0.,1.),uJaar.w*.7));
  }
  float boomschaduw(vec3 p){
    vec2 g=p.xz-uZon.xz/uZon.y*max(p.y,0.);
    vec2 u=kuv(g);
    return buiten(u)?1.:mix(mix(.83,textureLod(tB,u,0.).r,uDaglicht.w),1.,uJaar.w*.7);
  }
  vec3 lucht(vec3 d,float lod){
    float el=asin(clamp(d.y,-1.,1.));
    vec2 u=vec2(.5-atan(-d.z,d.x)*.1591549,(.5-el*PI1)*1.861818);
    u.x=fract(u.x+uSchijf.w);
    vec3 hemel=wolken(textureLod(tHemel,u,lod).rgb,d);
    if(uDaglicht.x>=1.&&uDaglicht.y<=0.)return hemel;
    float horizonlijn=1.-smoothstep(.0,.56,d.y);
    vec3 donker=mix(vec3(.015,.031,.087),vec3(.132,.182,.266),horizonlijn);
    vec3 basis=mix(donker*(.72+.35*hemel),hemel,uDaglicht.x);
    float gloed=pow(max(0.,dot(d,uSchijf.xyz)),3.);
    vec3 schemer=mix(vec3(.36,.28,.49),vec3(1.,.51,.21),.34+.66*gloed);
    return mix(basis,schemer,uDaglicht.y*horizonlijn*(.57+.40*gloed)*(1.-uRegen));
  }
  // uBel: belichting (x) en dezelfde stap voor de lucht, die al in beeldkleur staat (y)
  vec3 hem(vec3 c){
    return pow(max(c,vec3(0.)),vec3(uBel.y));
  }
  vec3 afwerking(vec3 c){
    c=max(c*uBel.x*mix(vec3(1.),vec3(.95,.99,1.07),uJaar.z),vec3(1e-6));
    // een oog en een camera halen de schaduwen op: donker krijgt meer licht, de zonkant blijft zoals hij is
    c*=1.+.75*(1.-smoothstep(-6.,-.5,log2(dot(c,vec3(.2126,.7152,.0722)))));
    vec3 t=clamp((log2(c)+9.)/15.,0.,1.);
    return texture(tLut,t*(47./48.)+.5/48.).rgb;
  }
  // terug van beeldkleur naar licht, zodat spiegelingen in echt licht opgeteld worden
  vec3 lin(vec3 d){
    d=min(d,vec3(.985));
    return .105*pow(d,vec3(.88))/pow(1.055-d,vec3(1.378));
  }
  // avondnevel van deel 1, in lineair licht voor de kleurafwerking; ver weg over in de lucht
  vec3 nevel(vec3 c,vec3 p){
    float d=distance(p,uOog);
    float f=(1.-exp(-max(d-uNevel.z,0.)/uNevel.x))*uNevel.y*(12./max(uOog.y,12.));
    if(uRegen>0.)f=mix(f,.62*(1.-exp(-d/520.))*mix(1.,.3,smoothstep(15.,110.,uOog.y)),uRegen);
    return mix(c,uStrooi*mix(vec3(.97,.875,.77),vec3(.62,.66,.70),uRegen),f);
  }
  vec3 horizon(vec3 k,vec3 p){
    vec3 v=p-uOog;
    float d=length(v);
    float t=smoothstep(uVer.x,uVer.y,d);
    if(uVlieg.x>0.)t=max(t,uVlieg.x*(1.-exp(-pow(d*uVlieg.y,1.35))));
    if(t<=0.)return k;
    v/=d;
    return mix(k,hem(lucht(normalize(vec3(v.x,max(v.y,0.)+.03,v.z)),4.)),t);
  }
  // schaduw van het eigen voertuig: een kleine kaart die elk beeld opnieuw wordt getekend, zachter naarmate het hoger hangt
  float voerschaduw(vec3 p,float af){
    if(uVlieg.w<.5)return 1.;
    vec4 s=uVoer*vec4(p,1.);
    vec3 c=s.xyz*.5+.5;
    vec2 e=abs(s.xy);
    if(max(e.x,e.y)>.985||c.z>1.||c.z<0.)return 1.;
#ifdef VAST
    float a=0.;
#else
    float a=ign(gl_FragCoord.xy+3.)*6.28318;
#endif
    float r=0.,w=(.014+max(c.z*uVoerM.x-9.,0.)*.0046)*uVoerM.y;
    for(int i=0;i<8;i++){
      float f=float(i),h=a+f*2.39996;
      r+=texture(tVoer,vec3(c.xy+vec2(cos(h),sin(h))*sqrt((f+.5)*.125)*w,c.z-af));
    }
    return r*.125;
  }
  // hemellicht dat onder het voertuig wegvalt: uVoet = plek (x, z), hoogte boven de grond; uVoetR = richting en halve maten
  uniform vec3 uVoet;
  uniform vec4 uVoetR;
  // De zes lantaarns bij de camera en de bundel voor de speler gebruiken de bestaande materialen.
  uniform vec4 uLantaarns[6];
  uniform vec2 uKoplamp;
  vec3 kunstlicht(vec3 p,vec3 n){
    if(uDaglicht.z<=0.||distance(p,uOog)>70.)return vec3(0.);
    vec3 c=vec3(0.);
    for(int i=0;i<6;i++){
      vec4 l=uLantaarns[i];
      if(l.w<=0.)break;
      vec3 d=l.xyz-p;
      float r=dot(d.xz,d.xz);
      float bundel=1.-smoothstep(0.,l.y*l.y*3.1,r);
      float inval=max(0.,dot(n,d))*inversesqrt(max(.01,dot(d,d)));
      c+=vec3(4.4,2.4,.91)*bundel*inval*l.w*smoothstep(-.1,1.,d.y);
    }
    if(uKoplamp.x>.5){
      vec2 d=p.xz-uVoet.xy;
      float voor=-dot(d,uVoetR.yx),zij=abs(dot(d,vec2(uVoetR.x,-uVoetR.y)));
      float v=smoothstep(1.3,3.8,voor)*(1.-smoothstep(14.,42.,voor));
      float rand=1.28+max(0.,voor)*.29;
      float bundel=1.-smoothstep(rand*.45,rand,zij);
      float h=1.-smoothstep(.3,1.9,abs(p.y-uKoplamp.y));
      c+=vec3(4.1,3.86,3.25)*v*bundel*h*max(.0,n.y+.8*dot(n.xz,uVoetR.yx));
    }
    return c*uDaglicht.z;
  }
  float voerao(vec3 p){
    if(uVlieg.w<.5||p.y>uVoet.z+.6)return 1.;
    vec2 d=p.xz-uVoet.xy,q=abs(vec2(d.x*uVoetR.x-d.y*uVoetR.y,d.x*uVoetR.y+d.y*uVoetR.x))-uVoetR.zw;
    float s=length(max(q,0.))+min(max(q.x,q.y),0.),h=uVoet.z;
    return 1.-.86*exp(-h*1.1)*smoothstep(.42+h*1.5,-.38-h*.4,s);
  }
  vec3 klaar(vec3 c,vec3 p){
    return horizon(afwerking(nevel(c,p)),p);
  }
  float nabijschaduw(vec3 p,vec3 n,float ver){
    if(uNab.w<.5)return ver;
    vec3 q=p+n*uNab.z;
    vec4 s=uNabij*vec4(q,1.);
    vec3 c=s.xyz*.5+.5;
    vec2 e=abs(s.xy);
    float w=max(e.x,e.y);
    if(w>.98||c.z>1.)return ver;
    vec2 t=uNab.xy;
#ifdef VAST
    float r=texture(tNabij,vec3(c.xy+t*vec2(-.9,-.35),c.z))+texture(tNabij,vec3(c.xy+t*vec2(.35,-.9),c.z))+texture(tNabij,vec3(c.xy+t*vec2(.9,.35),c.z))+texture(tNabij,vec3(c.xy+t*vec2(-.35,.9),c.z));
#else
    // een schuin vlak loopt binnen de vlek van diepte: die helling telt mee, anders werpt de weg schaduw op zichzelf
    vec3 r0=vec3(uNabij[0].x,uNabij[1].x,uNabij[2].x),r1=vec3(uNabij[0].y,uNabij[1].y,uNabij[2].y),r2=vec3(uNabij[0].z,uNabij[1].z,uNabij[2].z);
    float nf=dot(n,r2),l2=dot(r2,r2);
    vec2 hel=nf<0.?-vec2(dot(n,r0)/dot(r0,r0),dot(n,r1)/dot(r1,r1))*l2/nf*smoothstep(.12,.3,-nf*inversesqrt(l2)):vec2(0.);
    float a=ign(gl_FragCoord.xy)*6.28318,r=0.;
    for(int i=0;i<8;i++){
      float f=float(i),h=a+f*2.39996;
      vec2 d=t*vec2(cos(h),sin(h))*sqrt((f+.5)*.125)*3.1;
      r+=texture(tNabij,vec3(c.xy+d,c.z+dot(d,hel)));
    }
    r*=.5;
#endif
    return mix(r*.25,ver,smoothstep(.80,.97,w));
  }
`;
export const VLAKTE = `
float zonvrij(vec3 p,vec3 n){float a=gebouwschaduw(p,n);float b=boomschaduw(p);vec2 g=p.xz-uZon.xz/uZon.y*max(p.y,0.);float r=texture(tRuis,g*.115).g*.65+texture(tRuis,g*.31).g*.35;b=clamp(b+(r-.42)*1.5*b*(1.-b)*2.2,0.,1.);b=smoothstep(.02,.85,b);return nabijschaduw(p,n,a*b);}
float zonlicht(vec3 p,vec3 n){return zonvrij(p,n)*voerschaduw(p,0.);}
`;
// het land van de boerderij: r = gras dat staat, g = gras dat ligt; uLand = midden en richting, uLandM = 1 / breedte (0 = uit),
// 1 / lengte, meter per eenheid liggend gras en vanaf hoeveel het een rij is
export const LAND = `
  uniform sampler2D tLand;
  uniform vec4 uLand;
  uniform vec4 uLandM;
  vec2 landuv(vec2 p){
    vec2 d=p-uLand.xy;
    return vec2(d.x*uLand.z+d.y*uLand.w,d.x*uLand.w-d.y*uLand.z)*uLandM.xy+.5;
  }
`;
/** beton: de onderkant van een viaduct uit liggers naast elkaar, en vochtstrepen op een muur. Heeft tRuis nodig */
export const BETON = `
  // p = plek in meters, x dwars op de liggers en y erlangs; geeft hoe licht het beton is
  float liggers(vec2 p){
    float k=p.x/1.2,n=floor(k),d=(k-n-.5)*1.2,f=fwidth(p.x)+.004,
      naad=smoothstep(.022+f,.022,.6-abs(d))*min(1.,.055/f),
      tint=.90+.20*fract(sin(n*12.9898+4.1)*43758.5453),
      wolk=texture(tRuis,p*vec2(.23,.11)).r,poeder=texture(tRuis,p*vec2(1.7,1.1)).g,
      // langs de naden trekt vocht door het beton, op sommige plekken meer dan op andere
      nat=smoothstep(.34,.0,.6-abs(d))*smoothstep(.46,.72,texture(tRuis,vec2(n*.37,p.y*.045)).r);
    return tint*(.78+.44*wolk)*mix(1.,.86+.28*poeder,smoothstep(.35,.03,f))*(1.-.34*nat)*(1.-.72*naad);
  }
  // u = langs de muur, h = hoogte boven de grond, top = bovenkant
  float betonmuur(float u,float h,float top){
    float streep=texture(tRuis,vec2(u*.42,h*.035)).r,wolk=texture(tRuis,vec2(u,h)*.13).r,
      f=fwidth(u)+fwidth(h)+.004,naad=max(smoothstep(.012+f,.012,abs(fract(u/2.4)-.5)*2.4),smoothstep(.012+f,.012,abs(fract(h/1.25)-.5)*1.25))*min(1.,.03/f);
    return (.84+.32*wolk)*mix(1.,.62+.55*streep,smoothstep(-.5,top,h))*mix(.72,1.,smoothstep(0.,.9,h))*(1.-.35*naad);
  }
`;
