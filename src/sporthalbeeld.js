// De sporthal in beeld: rijen lampen die spiegelen in de sportvloer, de lijnen van het veld, de ballen en het scorebord.
// De vormen staan in sporthalvorm.js, wat er gebeurt in sporthal.js; tekenen gaat via Motor.zaal.
import * as T from 'three';
import { KOP, LICHT } from './glsl.js';
import { t } from './taal.js';
import { BAL, DEUR, DRIE, MAAT, RING, SPUL, TIJD, VELD } from './sporthal.js';
import { basketbal, hal, K, LICHTEN, net, SCORE } from './sporthalvorm.js';

const f = (q) => (q < 0 ? `(${q.toFixed(3)})` : q.toFixed(3)),
  { diep: D, half: H, hoog: N } = MAAT,
  BALLEN = 7,
  LETTER = 'Overpass, "Segoe UI", sans-serif';

const LICHTIN = `
  uniform mat4 uHuis;
  uniform vec3 uOogK;
  uniform vec3 uBal[${BALLEN}];
  float vak(vec2 p,vec4 v,float w){
    vec2 q=abs(p-vec2(v.x+v.y,v.z+v.w)*.5)-vec2(v.y-v.x,v.w-v.z)*.5;
    return 1.-smoothstep(-w*.6,w,length(max(q,0.))+min(max(q.x,q.y),0.));
  }
  vec3 hallicht(vec3 p,vec3 n,vec3 V,vec3 k,float glans,float ruw,float ao){
    vec3 R=reflect(-V,n),L=mix(vec3(.46,.42,.36),vec3(.60,.61,.60),n.y*.5+.5),W=vec3(0.);
    for(int i=0;i<3;i++){
      float l=i==0?${f(LICHTEN.l[0])}:i==1?${f(LICHTEN.l[1])}:${f(LICHTEN.l[2])};
      vec3 d=vec3(l,${f(LICHTEN.y)},clamp(p.z,${f(-LICHTEN.half)},${f(LICHTEN.half)}))-p;
      float q=dot(d,d)+.2;
      // een lange rij lampen: het licht neemt af met de afstand, niet met het kwadraat
      float s=inversesqrt(q);
      d*=s;
      vec3 c=vec3(3.6,3.5,3.25)*s*max(d.y,0.);
      L+=c*max(dot(n,d)*.88+.12,0.);
      W+=c*pow(max(dot(R,d),0.),ruw)*3.;
    }
    // daglicht door de glazen pui
    {
      vec3 d=vec3(-.1,clamp(p.y,.5,2.),clamp(p.z,-3.8,3.8))-p;
      float q=dot(d,d)+1.;
      d/=sqrt(q);
      vec3 c=vec3(9.,9.6,10.2)/q*max(-d.x,0.);
      L+=c*max(dot(n,d)*.75+.25,0.);
      W+=c*pow(max(dot(R,d),0.),ruw*.4);
    }
    vec3 e=vec3(min(p.x+.05,${f(D)}-p.x),min(p.y,${f(N)}-p.y),${f(H)}-abs(p.z)),an=abs(n);
    vec3 s=mix(vec3(.62),vec3(1.),smoothstep(vec3(0.),vec3(1.1),e));
    ao*=mix(s.x,1.,an.x)*mix(s.y,1.,an.y)*mix(s.z,1.,an.z);
    if(p.y<.5&&n.y>.5){
      ${Object.values(SPUL)
        .map((v) => `ao*=1.-.45*vak(p.xz,vec4(${v.map(f)}),.4);`)
        .join('\n      ')}
      // schaduw onder elke bal, zachter naarmate hij hoger is
      for(int i=0;i<${BALLEN};i++){
        vec3 b=uBal[i];
        float h=max(b.y-p.y,.05),w=.10+h*.22;
        ao*=1.-.62*exp(-dot(p.xz-b.xz,p.xz-b.xz)/(w*w))*(.0144/(w*w)+.18)*step(b.y,50.);
      }
    }
    vec3 c=k*L*ao+W*glans*ao;
    c+=k*vec3(.10,.085,.06)*ao;
    return c+L*glans*pow(1.-max(dot(n,V),0.),4.)*.3*ao;
  }
  vec4 uit(vec3 c){return vec4(afwerking(c*.30),236./255.);}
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
  LICHTIN +
  `
    in vec3 vL,vN,vE;
    flat in int vK;
    uniform sampler2D tScore;
    uniform float uLos;
    out vec4 o;
    float naad(float a,float w){
      float f=fwidth(a),d=abs(fract(a)-.5)-.5+w;
      return smoothstep(-f,f,d)*clamp(1.6-f*3.,0.,1.);
    }
    // een lijn van vijf centimeter: d = afstand tot het midden ervan
    float lijn(float d){float w=fwidth(d);return smoothstep(.025+w,.025-w*.5,abs(d))*min(1.,.05/max(w,1e-4));}
    vec3 lijnkleur(vec3 c){return c*c*(.3*c+.7);}
    vec3 buitenbeeld(vec3 d){
      vec3 w=normalize(transpose(mat3(uHuis))*d);
      float az=atan(w.z,w.x),r=texture(tRuis,vec2(az*1.7,.31)).r*.65+texture(tRuis,vec2(az*7.,.7+w.y)).r*.35;
      vec3 c=hem(lucht(normalize(vec3(w.x,max(w.y,.015),w.z)),1.5));
      vec3 boom=afwerking(mix(vec3(.10,.15,.04),vec3(.42,.52,.17),smoothstep(.3,.7,texture(tRuis,vec2(az*6.,w.y*6.)).r)));
      c=mix(c,boom,smoothstep(.01,-.01,w.y-.02-.24*r*r));
      if(w.y<-.004){
        float ver=1.6/-w.y;
        vec2 g=w.xz*ver;
        c=afwerking(vec3(.50,.47,.44)*(.7+.45*texture(tRuis,g*.35).r)*(1.-.3*max(naad(g.x*4.8,.04),naad(g.y*9.6,.05))*smoothstep(9.,2.,ver)));
      }
      return c;
    }
    void main(){
      vec3 n=normalize(vN),V=normalize(uOogK-vL);
      if(dot(n,V)<0.)n=-n;
      vec3 p=vL,k=vec3(.7),an=abs(n);
      float glans=0.,ruw=40.,ao=1.;
      vec2 m=an.x>.6?p.zy:an.z>.6?p.xy:p.xz;
      float fijn=texture(tRuis,m*2.3).r,grof=texture(tRuis,m*.17).r;
      if(vK==${K.GLAS}){
        float fr=pow(1.-max(dot(n,V),0.),5.);
        o=vec4(mix(buitenbeeld(-V),vec3(.62,.61,.58),.03+.3*fr),236./255.);
        return;
      }
      if(vK==${K.LAMP}){o=vec4(afwerking(vec3(3.,2.95,2.75)),236./255.);return;}
      if(vK==${K.SCORE}){
        vec2 u=vec2((p.z+${f(SCORE.r)})/${f(2 * SCORE.r)},(p.y-${f(SCORE.y0)})/${f(SCORE.y1 - SCORE.y0)});
        o=vec4(afwerking(lijnkleur(texture(tScore,u).rgb)*1.9+.008),236./255.);
        return;
      }
      if(vK==${K.VLOER}){
        // sportvloer: blauwgroen, met een rode bucket en lijnen voor drie sporten
        k=vec3(.105,.215,.235)*(.90+.16*grof+.06*fijn);
        float z=abs(p.z),x=p.x-${f(RING.l)};
        vec2 q=vec2(x,z-${f(RING.r)});
        float w=fwidth(z)+.002,rood=smoothstep(2.45+w,2.45-w,abs(x))*smoothstep(7.2-w,7.2+w,z)*smoothstep(${f(VELD.half)}+w,${f(VELD.half)}-w,z);
        k=mix(k,vec3(.30,.062,.040)*(.90+.16*grof),rood*.92);
        float buiten=max(max(${f(VELD.l0)}-p.x,p.x-${f(VELD.l1)}),z-${f(VELD.half)});
        k=mix(k,vec3(.055,.105,.135)*(.92+.14*grof),smoothstep(-w,w,buiten));
        // eerst geel voor zaalvoetbal, dan wit voor basketbal
        float geel=max(lijn(length(vec2(max(abs(x)-1.5,0.),z-13.))-5.)*step(z,13.),lijn(length(vec2(x,p.z))-3.)*.0);
        k=mix(k,vec3(.62,.44,.035),geel*.85);
        float a=length(q),wit=0.;
        wit=max(wit,lijn(buiten));
        wit=max(wit,max(lijn(z),lijn(length(vec2(x,z))-1.8))*step(buiten,0.));
        wit=max(wit,max(lijn(abs(x)-2.45)*step(7.2,z)*step(z,${f(VELD.half)}),lijn(z-7.2)*step(abs(x),2.45)));
        wit=max(wit,lijn(length(vec2(x,z-7.2))-1.8)*step(z,7.2));
        // driepuntslijn: een boog, en langs de zijkant recht
        float hoek=sqrt(${f(DRIE.straal ** 2 - DRIE.zij ** 2)}),los=${f(RING.r)}-hoek;
        wit=max(wit,z<los?lijn(a-${f(DRIE.straal)}):lijn(abs(x)-${f(DRIE.zij)})*step(z,${f(VELD.half)}));
        k=mix(k,vec3(.74),wit*.9);
        // vegen van schoenen
        k*=1.-.22*smoothstep(.62,.75,texture(tRuis,p.xz*vec2(.7,.23)+.3).r);
        glans=.035;ruw=18.;
        // de lampen en de wanden spiegelen erin, een beetje wazig
        vec3 R=reflect(-V,n);
        R.xz+=(vec2(texture(tRuis,p.xz*.8).r,texture(tRuis,p.zx*.8+.5).r)-.5)*.035;
        vec3 s=p+R*(${f(LICHTEN.y)}/max(R.y,.02));
        float fr=.045+.75*pow(1.-max(dot(n,V),0.),5.),b=.16+.05*length(s-p)*.3,l=0.;
        for(int i=0;i<3;i++)l+=smoothstep(b*2.2,0.,abs(s.x-(i==0?${f(LICHTEN.l[0])}:i==1?${f(LICHTEN.l[1])}:${f(LICHTEN.l[2])})));
        l*=step(abs(s.z),${f(LICHTEN.half)});
        o=uit(hallicht(p,n,V,k,glans,ruw,1.)*(1.-fr*.6)+fr*(vec3(.95,.88,.76)*.9+vec3(9.,8.7,8.)*l));
        return;
      }
      if(vK==${K.WAND}){
        // onderin houten delen, daarboven licht pleister met een blauwe band
        if(p.y<2.95){
          float d=floor(p.y/.145),a=texture(tRuis,vec2(m.x*.16+d*.37,p.y*3.3)).r,b=texture(tRuis,vec2(m.x*.7+d*.61,p.y*11.)).r;
          k=vec3(.54,.36,.19)*(.70+.32*a+.20*b)*(.90+.16*fract(d*.618));
          k*=1.-.5*naad(p.y/.145,.03)-.25*naad(m.x/3.+.5*mod(d,2.),.001);
          glans=.045;ruw=34.;
        } else{
          k=vec3(.72,.71,.67)*(.94+.08*grof+.03*fijn);
          k*=1.-.12*max(naad(m.x/1.2,.004),naad((p.y-2.95)/1.2,.004));
          k=mix(k,vec3(.05,.17,.36),step(3.05,p.y)*step(p.y,3.32));
        }
      } else if(vK==${K.DAK}){
        float q=p.z*3.;
        k=vec3(.50,.51,.50)*(.75+.25*smoothstep(.1,.2,abs(fract(q)-.5)))*(.9+.15*grof);
      } else if(vK==${K.KOZIJN}){k=vec3(.42,.43,.43);glans=.08;}
      else if(vK==${K.STAAL}){k=vec3(.38,.39,.395)*(.9+.15*fijn);glans=.18;ruw=30.;}
      else if(vK==${K.HOUT}){
        float a=texture(tRuis,vec2(m.x*.5,m.y*3.)+p.z).r;
        k=vec3(.60,.41,.22)*(.74+.42*a);glans=.05;
      } else if(vK==${K.BORD}){
        // wit bord met een zwart vierkant boven de ring en een rand
        vec2 q=vec2(abs(p.x-${f(RING.l)}),p.y);
        k=vec3(.78,.78,.76);
        float v1=max(abs(q.x-.27)<.025&&q.y>3.05&&q.y<3.55?1.:0.,q.x<.295&&(abs(q.y-3.075)<.025||abs(q.y-3.525)<.025)?1.:0.);
        float v2=q.x>.85||q.y<${f(RING.onder + 0.05)}||q.y>${f(RING.boven - 0.05)}?1.:0.;
        k=mix(k,vec3(.02),v1*step(.5,an.z));
        k=mix(k,vec3(.42,.035,.02),v2);
        glans=.10;ruw=60.;
      } else if(vK==${K.RING}){k=vec3(.80,.13,.012);glans=.12;}
      else if(vK==${K.NET})k=vec3(.80,.80,.77);
      else if(vK==${K.BAL}){
        // oranje leer met noppen en acht zwarte naden
        vec3 q=normalize(uLos>.5?vE:vN);
        float a=min(min(abs(q.x),abs(q.y)),abs(abs(q.z)-.42-.38*q.x*q.x)),w=fwidth(a);
        k=vec3(.62,.19,.035)*(.82+.30*texture(tRuis,q.xy*2.7+q.z).r);
        k=mix(vec3(.018),k,smoothstep(.018-w,.018+w,a));
        glans=.03;ruw=12.;
      } else if(vK==${K.MAT}){k=vec3(.035,.13,.33)*(.85+.25*fijn);glans=.05;ruw=16.;}
      else if(vK==${K.LEER}){k=vec3(.33,.17,.075)*(.75+.4*fijn);glans=.06;ruw=18.;}
      else if(vK==${K.DOEL}){
        float s=an.y>.6||p.y>1.99?p.x-${f(RING.l)}:p.y;
        k=mix(vec3(.60,.035,.025),vec3(.78),step(.5,fract(s/.4+.25)));glans=.08;
      } else if(vK==${K.ZWART}){k=vec3(.022)*(.8+.5*fijn);glans=.03;}
      o=uit(hallicht(p,n,V,k,glans,ruw,ao));
    }
  `;

const A = new T.Vector3(),
  Q = new T.Quaternion();

export class Sporthalbeeld {
  /** sporthal = wat er gebeurt, uit sporthal.js; S = de speler, voor de bal in je handen */
  constructor(M, sporthal, S) {
    this.W = sporthal;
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
    this.doek = Object.assign(document.createElement('canvas'), { width: 1024, height: 512 });
    this.score = new T.CanvasTexture(this.doek);
    this.schaduw = Array.from({ length: BALLEN }, () => new T.Vector3(0, 99, 0));
    const mat = (los) =>
        new T.RawShaderMaterial({
          glslVersion: T.GLSL3,
          side: T.DoubleSide,
          vertexShader: vert,
          fragmentShader: frag,
          uniforms: {
            ...M.U,
            uHuis: { value: this.terug },
            uOogK: { value: this.oog },
            uBal: { value: this.schaduw },
            tScore: { value: this.score },
            uLos: { value: los },
          },
        }),
      vast = mat(0),
      los = mat(1);
    this.driehoeken = 0;
    const erbij = (vorm, m) => {
      const q = new T.Mesh(vorm, m);
      q.frustumCulled = false;
      g.add(q);
      this.driehoeken += vorm.index.count / 3;
      return q;
    };
    erbij(hal().klaar(), vast);
    const v = net().klaar(),
      bal = basketbal().klaar();
    this.netten = [-1, 1].map((s) => {
      const q = erbij(v, vast);
      q.position.set(RING.l, RING.y, s * RING.r);
      return { q, s, t: 9 };
    });
    this.ballen = Array.from({ length: BALLEN }, () => erbij(bal, los));
    this.op = 0;
    this.teken();
    document.fonts?.ready.then(() => this.teken(true));
  }
  /** het scorebord, alleen als er iets verandert */
  teken(altijd) {
    const { W } = this,
      r = W.ronde,
      stand = [r ? Math.ceil(r.tijd) : TIJD, r ? r.punten : (W.laatst?.punten ?? 0), W.best],
      sleutel = stand.join();
    if (sleutel === this.stand && !altijd) return;
    this.stand = sleutel;
    const x = this.doek.getContext('2d');
    x.fillStyle = '#07090b';
    x.fillRect(0, 0, 1024, 512);
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    const zet = (tekst, mx, my, maat, k) => {
      x.fillStyle = k;
      x.font = `700 ${maat}px ${LETTER}`;
      x.fillText(tekst, mx, my, 330);
    };
    [t('Tijd'), t('Punten'), t('Record')].forEach((w, i) => zet(w, 171 + i * 341, 90, 64, '#cfd8df'));
    zet(stand[0], 171, 300, 230, r && r.tijd < 10 ? '#ff4b2e' : '#ffc02e');
    zet(stand[1], 512, 300, 230, '#ff5a36');
    zet(stand[2], 853, 300, 230, '#59d66b');
    this.score.needsUpdate = true;
  }
  /** de bal ging erdoor: het net zwaait */
  raak(kant) {
    this.netten.find((q) => q.s === kant).t = 0;
  }
  tik(dt) {
    const { W, S } = this;
    for (const q of this.netten) {
      q.t += dt;
      const h = Math.exp(-q.t * 3.2) * Math.sin(q.t * 16);
      q.q.scale.set(1 - 0.14 * h, 1 + 0.32 * h, 1 - 0.14 * h);
    }
    this.ballen.forEach((q, i) => {
      const b = i ? W.ballen[i - 1] : null;
      q.visible = !!b;
      this.schaduw[i].set(0, 99, 0);
      if (!b) return;
      q.position.set(...b.p);
      this.schaduw[i].copy(q.position);
      // terugdraaiing tijdens de worp, rollen op de grond
      A.set(b.v[2], 0, -b.v[0]);
      if (A.lengthSq() > 1e-4) q.quaternion.premultiply(Q.setFromAxisAngle(A.normalize(), (b.raak ? 1 : -1) * dt * 8));
    });
    // de bal in je handen, vlak voor je
    const q = this.ballen[0];
    q.visible = W.heeftBal();
    this.op += ((W.mikt ? 1 : 0) - this.op) * (1 - Math.exp(-dt * 10));
    if (q.visible) {
      const ver = 0.62,
        laag = 0.36 - 0.17 * this.op,
        h = S.hoogte,
        [sk, ck, sh, ch] = [Math.sin(S.kijk), Math.cos(S.kijk), Math.sin(h), Math.cos(h)];
      // vooruit en omhoog zoals de camera kijkt, van dorp naar hal
      A.set(-sk * ch * ver - sk * sh * -laag * -1, sh * ver - ch * laag, -ck * ch * ver - ck * sh * -laag * -1);
      A.transformDirection(this.terug).multiplyScalar(Math.hypot(ver, laag));
      this.hand = A.clone();
    }
    this.teken();
  }
  /** vlak voor het tekenen: waar is het oog, in maten van de hal */
  bij(p) {
    this.oog.copy(p).applyMatrix4(this.terug);
    if (this.hand) this.ballen[0].position.copy(this.oog).add(this.hand);
    this.g.updateMatrixWorld(true);
  }
}
export { BAL };
