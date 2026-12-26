// Regen. Eén getal (uRegen, 0 tot 1) dat alle materialen delen: de zon gaat weg, de lucht wordt grijs en wat nat wordt is donkerder
// en spiegelt. Is het droog, dan staat het op nul en verandert er niets aan het beeld. De druppels zelf vallen in neerslag.js.
const DUUR = 6; // seconden voordat het helemaal droog of nat is

/** licht en lucht bij regen; staat in LICHT, voor alles wat de zon en de hemel gebruikt */
export const WEER = `
  uniform float uRegen;
  // zon op 22 graden hoogte: warm, maar geen zonsondergang (even helder als het licht waarmee de kaarten zijn gemaakt)
  #define EZ (vec3(9.3,7.7,5.9)*(1.-.95*uRegen))
  /** strooilicht onder een dicht wolkendek heeft bijna geen kleur meer */
  vec3 grauw(vec3 c){
    return uRegen>0.?mix(c,dot(c,vec3(.3,.5,.2))*vec3(.95,1.,1.05),uRegen*.85):c;
  }
  /** wolkendek in richting d, in beeldkleur; onderaan lichter */
  vec3 wolken(vec3 h,vec3 d){
    if(uRegen<=0.)return h;
    vec2 q=d.xz/(abs(d.y)+.24);
    float w=textureLod(tRuis,q*.045+uTijd*.0006,1.).r*.65+textureLod(tRuis,q*.13+uTijd*.0011,2.).r*.35;
    vec3 g=mix(vec3(.78,.795,.81),vec3(.59,.615,.65),smoothstep(.30,.72,w));
    return mix(h,mix(vec3(.79,.80,.815),g,smoothstep(.0,.30,d.y)),uRegen);
  }
`;
/** natte grond; hoort na LICHT */
export const NAT = `
  /** waar een plas staat: 0 = alleen nat, 1 = water */
  float plas(vec2 p){
    float r=texture(tRuis,p*.043+.17).r*.6+texture(tRuis,p*.21).r*.4;
    return smoothstep(.54,.60,r)*smoothstep(.55,.95,uRegen);
  }
  /** kringen van druppels in een plas: hoeveel het water scheef staat */
  vec2 kringen(vec2 p,float ds){
    vec2 s=vec2(0.);
    if(ds>16.)return s;
    for(int i=0;i<2;i++){
      vec2 q=p*(i==0?3.1:4.7)+float(i)*7.3,h=floor(q);
      float r=fract(sin(dot(h,vec2(12.9898,78.233)))*43758.5453),t=fract(uTijd*(.9+.5*r)+r*9.);
      vec2 d=fract(q)-.5-(vec2(fract(r*57.3),fract(r*311.7))-.5)*.4;
      float l=length(d);
      s+=d/max(l,.01)*sin((l-t*.45)*48.)*smoothstep(.07,.0,abs(l-t*.45))*(1.-t);
    }
    return s*smoothstep(16.,7.,ds);
  }
`;

export class Regen {
  /** G = geluid, of niets */
  constructor(M, G) {
    this.M = M;
    this.G = G;
    this.doel = this.nat = 0;
    this.toen = 0;
    M.leven.push(this);
  }
  /** meteen = zonder overgang, bij het begin */
  zet(aan, meteen) {
    this.doel = aan ? 1 : 0;
    if (meteen) this.nat = this.doel;
    this.deel();
  }
  deel() {
    this.M.U.uRegen.value = this.nat;
    this.M.nat = this.nat;
  }
  bij() {
    const nu = this.M.tijd,
      dt = Math.min(0.1, Math.max(0, nu - this.toen));
    this.toen = nu;
    if (this.nat !== this.doel) {
      const stap = dt / DUUR;
      this.nat = this.doel ? Math.min(1, this.nat + stap) : Math.max(0, this.nat - stap);
      this.deel();
    }
    this.G?.regen(this.M.jaar === 'winter' ? 0 : this.nat);
  }
}
