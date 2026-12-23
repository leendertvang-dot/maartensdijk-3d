// Gedeelde GLSL: licht, schaduw, nevel en kleurafwerking (zelfde kleurtabel als de Blender-beelden)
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
  const float LB=-1.1;
  float ign(vec2 p){
    return fract(52.9829189*fract(dot(floor(p),vec2(.06711056,.00583715)))+uRuis*.61803399);
  }
  const vec3 EZ=vec3(10.5,7.45,4.5);
  const float PI1=.31831;
  vec2 kuv(vec2 xz){
    return vec2((xz.x-uKaart.x)*uKaart.z,(-xz.y-uKaart.y)*uKaart.w);
  }
  vec3 omgeving(vec3 n){
    vec3 q=n*n;
    return q.x*(n.x>0.?vec3(1.18,1.35,1.50):vec3(2.30,2.30,2.20))+q.y*(n.y>0.?vec3(1.92,2.17,2.70):vec3(1.12,1.12,.72))+q.z*(n.z>0.?vec3(1.68,1.81,1.80):vec3(1.15,1.32,1.50));
  }
  // strooilicht op een plek: aandeel per richting (O N W Z, op, neer) ten opzichte van open veld, met kleur
  void plek(vec3 p,out vec4 a,out vec4 b){
    float h=p.y<4.2?(p.y-1.1)/3.1:1.+(p.y-4.2)/4.8;
    vec3 q=vec3(kuv(p.xz),clamp((h+.5)/3.,.1667,.8333));
    a=textureLod(tLV1,q,0.)*2.;
    b=textureLod(tLV2,q,0.)*2.;
  }
  vec3 omgevingp(vec3 n,vec4 a,vec4 b){
    vec3 q=n*n;
    return (q.x*(n.x>0.?vec3(1.18,1.35,1.50)*a.x:vec3(2.30,2.30,2.20)*a.z)+q.y*(n.y>0.?vec3(1.92,2.17,2.70)*b.x:vec3(1.12,1.12,.72)*b.y)+q.z*(n.z>0.?vec3(1.68,1.81,1.80)*a.w:vec3(1.15,1.32,1.50)*a.y))*vec3(mix(1.,b.z,.65),1.,mix(1.,b.w,.65));
  }
  float gebouwschaduw(vec3 p,vec3 n){
    vec3 q=p+n*.5;
    return smoothstep(-.35,.25,q.y-textureLod(tS,kuv(q.xz),0.).r*25.5);
  }
  // zon in de kronen: op vijf hoogten vooraf uitgerekend, 1 = vrij
  float zonkroon(vec3 p){
    float h=(p.y-4.5)/3.5;
    float t=textureLod(tZV,vec3(kuv(p.xz),(clamp(h,0.,4.)+.5)*.2),0.).r;
    return mix(t,1.,clamp((p.y-18.5)/3.5,0.,1.));
  }
  float boomschaduw(vec3 p){
    vec2 g=p.xz-uZon.xz/uZon.y*max(p.y,0.);
    float b=textureLod(tB,kuv(g),0.).r;
    return b;
  }
  vec3 lucht(vec3 d,float lod){
    float el=asin(clamp(d.y,-1.,1.));
    vec2 u=vec2(.5-atan(-d.z,d.x)*.1591549,(.5-el*PI1)*1.861818);
    return textureLod(tHemel,u,lod).rgb;
  }
  // uBel: belichting (x) en dezelfde stap voor de lucht, die al in beeldkleur staat (y)
  vec3 hem(vec3 c){
    return pow(max(c,vec3(0.)),vec3(uBel.y));
  }
  vec3 afwerking(vec3 c){
    vec3 t=clamp((log2(max(c*uBel.x,vec3(1e-6)))+9.)/15.,0.,1.);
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
    return mix(c,vec3(1.08,.842,.60),f);
  }
  vec3 horizon(vec3 k,vec3 p){
    vec3 v=p-uOog;
    float d=length(v);
    if(d<uVer.x)return k;
    v/=d;
    return mix(k,hem(lucht(normalize(vec3(v.x,max(v.y,0.)+.03,v.z)),4.)),smoothstep(uVer.x,uVer.y,d));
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
    float a=ign(gl_FragCoord.xy)*6.28318,r=0.;
    for(int i=0;i<8;i++){
      float f=float(i),h=a+f*2.39996;
      r+=texture(tNabij,vec3(c.xy+t*vec2(cos(h),sin(h))*sqrt((f+.5)*.125)*3.1,c.z));
    }
    r*=.5;
#endif
    return mix(r*.25,ver,smoothstep(.80,.97,w));
  }
`;
export const VLAKTE = `
float zonlicht(vec3 p,vec3 n){float a=gebouwschaduw(p,n);float b=boomschaduw(p);vec2 g=p.xz-uZon.xz/uZon.y*max(p.y,0.);float r=texture(tRuis,g*.115).g*.65+texture(tRuis,g*.31).g*.35;b=clamp(b+(r-.42)*1.5*b*(1.-b)*2.2,0.,1.);b=smoothstep(.02,.85,b);return nabijschaduw(p,n,a*b);}
`;
