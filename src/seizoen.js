// Lente, zomer, herfst en winter. Een seizoen is niet meer dan vier getallen (uJaar) die alle materialen delen: hoeveel lente,
// herfst en sneeuw het is, en hoe kaal de bomen zijn. In de zomer staan ze op nul en verandert er niets aan het beeld.
export const SEIZOENEN = {
  lente: [1, 0, 0, 0],
  zomer: [0, 0, 0, 0],
  herfst: [0, 1, 0, 0.3],
  winter: [0, 0, 1, 1],
};
/** het seizoen op deze datum, zoals het buiten is */
export function seizoenVan(datum) {
  return ['winter', 'lente', 'zomer', 'herfst'][Math.floor(((datum.getMonth() + 1) % 12) / 3)];
}

/** voor uLoof: wat een boomsoort met de seizoenen doet */
export const LOOF = { gewoon: 0, groen: 1, eik: 2, berk: 3, bloei: 4 };
export const loofVan = (naam) =>
  /eik/.test(naam)
    ? LOOF.eik
    : naam === 'conifeer' || naam === 'den'
      ? LOOF.groen
      : naam === 'berk'
        ? LOOF.berk
        : /fruit|tuin/.test(naam)
          ? LOOF.bloei
          : LOOF.gewoon;

/** gras, gevallen blad en sneeuw; hoort na LICHT */
export const JAAR = `
  const vec3 SNEEUW=vec3(.70,.75,.82);
  /** kleur van gras in dit seizoen, r = ruis van 0 tot 1 */
  vec3 jaargras(vec3 a,float r){
    a*=mix(vec3(1.),vec3(.96,1.16,.80),uJaar.x);
    float l=dot(a,vec3(.3,.6,.1));
    a=mix(a,l*vec3(1.42,1.,.42),uJaar.y*(.08+.30*r));
    return mix(a,l*vec3(1.30,1.,.60),uJaar.z*.6);
  }
  /** hoeveel sneeuw hier ligt: n = kant van het vlak, s = hoe goed het blijft liggen (1 = overal, op een weg minder) */
  float sneeuwdek(vec3 p,vec3 n,float s){
    if(uJaar.z<=0.)return 0.;
    float r=texture(tRuis,p.xz*.083).r*.55+texture(tRuis,p.xz*.61+p.y*.2).r*.45,v=smoothstep(.22,.62,n.y)*s;
    return uJaar.z*smoothstep(0.,.16,r-mix(.80,-.05,v));
  }
  /** gevallen blad op de grond, in hoopjes; ver weg alleen nog de kleur ervan */
  vec3 bladval(vec3 a,vec2 p,float ds,float s){
    if(uJaar.y<=0.)return a;
    float k=uJaar.y*s*(.09+.80*smoothstep(.44,.64,texture(tRuis,p*.047).r*.6+texture(tRuis,p*.31).r*.4)),fijn=smoothstep(26.,12.,ds);
    vec3 uit=mix(a,vec3(.27,.145,.035),k*.42);
    if(fijn<=0.)return uit;
    vec3 c=a;
    // twee lagen vakjes met elk hooguit een blad, dan zie je geen rooster
    for(int i=0;i<2;i++){
      vec2 q=(i==0?p:mat2(.8,.6,-.6,.8)*p+3.7)*8.5,h=floor(q);
      float r=fract(sin(dot(h,vec2(12.9898,78.233)))*43758.5453),r2=fract(r*57.31),r3=fract(r*311.7);
      if(r>k)continue;
      float w=r2*6.283;
      vec2 d=fract(q)-.5-(vec2(r2,r3)-.5)*.35;
      d=vec2(d.x*cos(w)+d.y*sin(w),(d.y*cos(w)-d.x*sin(w))*1.7);
      float v=smoothstep(.36,.28,length(d)+.10*abs(d.x));
      c=mix(c,mix(vec3(.42,.25,.030),r3<.5?vec3(.22,.095,.030):vec3(.36,.12,.025),r2)*(.75+.5*r3),v);
    }
    return mix(uit,c,fijn);
  }
`;
/** kleur van het blad van een boom of struik: rgb, en hoe sterk; hoort na LICHT */
export const JAARBLAD = `
  uniform float uLoof;
  vec4 jaarblad(vec4 b){
    if(uLoof==1.||uJaar.x+uJaar.y+uJaar.z<=0.||(b.x>.977&&uJaar.y+uJaar.z<.5))return vec4(0.);
    float h=fract(b.x*5.7+b.y*3.3+b.w*1.9);
    if(uJaar.z>.5)return vec4(.115,.082,.055,.92);
    if(uJaar.y>.5)return vec4(uLoof==3.?vec3(.50,.34,.03):uLoof==2.?mix(vec3(.42,.165,.018),vec3(.44,.28,.022),h):h<.38?vec3(.55,.32,.018):h<.70?vec3(.54,.18,.012):h<.84?vec3(.40,.065,.018):vec3(.25,.24,.035),.90);
    if(uLoof==4.&&h<.72)return vec4(h<.4?vec3(.74,.44,.54):vec3(.76,.72,.68),.90);
    return vec4(.155,.235,.030,.55);
  }
`;
