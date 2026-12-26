// De kantine in beeld: lichtbakken, zon door de ramen, uitzicht op het voetbalveld en de tafel met bewegende stangen. De vormen
// staan in kantinevorm.js, wat er gebeurt in kantine.js; tekenen gaat via Motor.zaal.
import * as T from 'three';
import { KOP, LICHT } from './glsl.js';
import { t } from './taal.js';
import { BAR, BEL, DEUR, FEEST, MAAT, RAAM, SPUL, TAFEL, TAFELS } from './kantine.js';
import { balletje, bel, BORD, K, kantine, KLEUR, LAMPEN, STAND, stang } from './kantinevorm.js';
import { BAL, POP, Tafelvoetbal, VELD } from './tafelvoetbal.js';

const f = (q) => (q < 0 ? `(${q.toFixed(3)})` : q.toFixed(3)),
  { diep: D, links: A, rechts: B, hoog: H, deur, deurhoog } = MAAT,
  RAMEN = [...RAAM.voor.map(([a, b]) => [a, b, ...RAAM.y]), [-deur, deur, 0, deurhoog]],
  LETTER = 'Overpass, "Segoe UI", sans-serif',
  KL = Object.values(KLEUR);

const LICHTIN = `
  uniform mat4 uHuis;
  uniform vec3 uOogK,uZonK,uBal;
  uniform float uFeest,uKlok;
  float vak(vec2 p,vec4 v,float w){
    vec2 q=abs(p-vec2(v.x+v.y,v.z+v.w)*.5)-vec2(v.y-v.x,v.w-v.z)*.5;
    return 1.-smoothstep(-w*.6,w,length(max(q,0.))+min(max(q.x,q.y),0.));
  }
  float gat(vec2 p,vec4 v,float w){
    vec2 q=min(p-v.xz,v.yw-p);
    return smoothstep(-w,w,min(q.x,q.y));
  }
  /** zon door de ramen */
  float zon(vec3 p){
    if(uZonK.y<.02)return 0.;
    float l=0.;
    if(uZonK.x<-.03){
      float t=-(p.x+.1)/uZonK.x;
      vec2 q=vec2(p.z,p.y)+vec2(uZonK.z,uZonK.y)*t;
      ${RAMEN.map((v) => `l+=gat(q,vec4(${v.map(f)}),.012+t*.010);`).join('\n      ')}
    }
    if(uZonK.z>.03){
      float t=(${f(B + 0.1)}-p.z)/uZonK.z;
      vec2 q=p.xy+uZonK.xy*t;
      ${RAAM.zij.map((v) => `l+=gat(q,vec4(${[...v, ...RAAM.y].map(f)}),.012+t*.010);`).join('\n      ')}
    }
    return min(l,1.);
  }
  /** gekleurde vlekken van de draaiende lamp */
  vec3 feest(vec3 p){
    if(uFeest<.01)return vec3(0.);
    vec3 d=normalize(p-vec3(4.2,2.6,0.));
    float a=atan(d.z,d.x)+uKlok*.55,h=asin(clamp(d.y,-1.,1.));
    vec2 q=vec2(a*4.5,h*5.),c=fract(q)-.5;
    float i=floor(q.x)+floor(q.y)*3.;
    vec3 k=.5+.5*cos(i*1.9+uKlok*.8+vec3(0.,2.1,4.2));
    return k*k*smoothstep(.34,.2,length(c))*uFeest*2.4;
  }
  vec3 kantinelicht(vec3 p,vec3 n,vec3 V,vec3 k,float glans,float ruw,float ao){
    vec3 R=reflect(-V,n),L=mix(vec3(.42,.36,.29),vec3(.50,.48,.44),n.y*.5+.5),W=vec3(0.);
    float uit=1.-.45*uFeest;
    vec2 LP[${LAMPEN.length}];
    ${LAMPEN.map(([l, r], i) => `LP[${i}]=vec2(${f(l)},${f(r)});`).join('')}
    for(int i=0;i<${LAMPEN.length};i++){
      vec3 d=vec3(LP[i].x+clamp(p.x-LP[i].x,-.28,.28),${f(H - 0.02)},LP[i].y+clamp(p.z-LP[i].y,-.58,.58))-p;
      float q=dot(d,d)+.12;
      d/=sqrt(q);
      vec3 c=vec3(2.7,2.4,1.95)*uit/q*max(d.y+.06,0.);
      L+=c*max(dot(n,d)*.85+.15,0.);
      W+=c*pow(max(dot(R,d),0.),ruw)*3.;
    }
    // daglicht door de ramen: een lang vlak aan de voorkant en een aan de zijkant
    {
      vec3 d=vec3(-.1,clamp(p.y,1.,2.5),clamp(p.z,-11.2,7.9))-p;
      float q=dot(d,d)+.5;d/=sqrt(q);
      vec3 c=vec3(2.6,2.9,3.2)/(sqrt(q)+.25)*max(-d.x,0.);
      L+=c*max(dot(n,d)*.75+.25,0.);W+=c*pow(max(dot(R,d),0.),ruw*.4);
      d=vec3(clamp(p.x,.5,7.2),clamp(p.y,1.,2.5),${f(B + 0.1)})-p;
      q=dot(d,d)+.5;d/=sqrt(q);
      c=vec3(1.7,1.9,2.1)/(q+.25)*max(d.z,0.)*2.;
      L+=c*max(dot(n,d)*.75+.25,0.);W+=c*pow(max(dot(R,d),0.),ruw*.4);
    }
    float z=zon(p+n*.01)*max(dot(n,uZonK),0.);
    L+=vec3(7.5,6.5,5.)*z;
    W+=vec3(7.,6.,4.6)*z*pow(max(dot(R,uZonK),0.),ruw)*2.;
    L+=feest(p)*max(dot(n,normalize(vec3(4.2,2.6,0.)-p)),0.);
    vec3 e=vec3(min(p.x+.02,${f(D)}-p.x),min(p.y,${f(H)}-p.y),min(p.z-${f(A)},${f(B)}-p.z)),an=abs(n);
    vec3 s=mix(vec3(.6),vec3(1.),smoothstep(vec3(0.),vec3(.7),e));
    ao*=mix(s.x,1.,an.x)*mix(s.y,1.,an.y)*mix(s.z,1.,an.z);
    if(p.y<.5&&n.y>.5){
      ${Object.values(SPUL)
        .map((v) => `ao*=1.-.55*vak(p.xz,vec4(${v.map(f)}),.35);`)
        .join('\n      ')}
      ${TAFELS.map((q) => `ao*=1.-.5*smoothstep(.95,.1,length(p.xz-vec2(${f(q.l)},${f(q.r)})));`).join('\n      ')}
    }
    if(p.y<${f(BAR.hoog)}&&p.x<${f(BAR.l0 + 0.1)}&&p.x>${f(BAR.l0 - 0.1)})ao*=mix(.55,1.,smoothstep(${f(BAR.hoog)},${f(BAR.hoog - 0.35)},p.y));
    vec3 c=k*L*ao+W*glans*ao;
    c+=k*vec3(.10,.08,.055)*ao;
    return c+L*glans*pow(1.-max(dot(n,V),0.),4.)*.3*ao;
  }
  vec4 uit(vec3 c){return vec4(afwerking(c*.34),236./255.);}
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
    uniform sampler2D tBord,tStand;
    out vec4 o;
    const vec3 KL[${KL.length}]=vec3[${KL.length}](${KL.map(([c]) => `vec3(${c.map(f)})`)});
    const vec2 KG[${KL.length}]=vec2[${KL.length}](${KL.map(([, g, r]) => `vec2(${f(g)},${f(r)})`)});
    float naad(float a,float w){
      float f=fwidth(a),d=abs(fract(a)-.5)-.5+w;
      return smoothstep(-f,f,d)*clamp(1.6-f*3.,0.,1.);
    }
    float lijn(float d,float b){float w=fwidth(d);return smoothstep(b+w,b-w*.5,abs(d))*min(1.,2.*b/max(w,1e-4));}
    vec3 lineair(vec3 c){return c*c*(.3*c+.7);}
    /** wat je door het raam ziet: eerst het terras, dan het voetbalveld met zijn lijnen, en bomen erachter */
    vec3 buitenbeeld(vec3 p,vec3 d){
      vec3 w=normalize(transpose(mat3(uHuis))*d);
      float az=atan(w.z,w.x),r=texture(tRuis,vec2(az*1.7,.31)).r*.65+texture(tRuis,vec2(az*7.,.7+w.y)).r*.35;
      vec3 c=hem(lucht(normalize(vec3(w.x,max(w.y,.015),w.z)),1.5));
      vec3 boom=afwerking(mix(vec3(.10,.15,.04),vec3(.42,.52,.17),smoothstep(.3,.7,texture(tRuis,vec2(az*6.,w.y*6.)).r)));
      c=mix(c,boom,smoothstep(.012,-.012,w.y-.01-.12*r*r-.05*r));
      if(d.y<-.002){
        float ver=p.y/-d.y;
        vec2 g=p.xz+d.xz*ver;
        float l=-g.x,x=g.y+1.7;
        vec3 q;
        if(p.z>${f(B)}){
          // opzij: bestrating, een heg en de gravelbanen
          float s=g.y-${f(B)};
          q=vec3(.52,.50,.47)*(.75+.4*texture(tRuis,g*.35).r)*(1.-.3*max(naad(g.x*3.3,.04),naad(g.y*3.3,.04))*smoothstep(9.,2.,ver));
          q=mix(q,vec3(.13,.21,.055)*(.6+.8*texture(tRuis,g*1.3).r),step(7.2,s)*step(s,9.5));
          vec2 u=vec2(mod(g.x+9.,16.)-8.,s-22.);
          float b=.05+ver*.0007,wit=max(lijn(max(abs(u.x)-5.5,abs(u.y)-11.9),b),max(lijn(max(abs(u.x)-4.1,abs(u.y)-6.4),b),lijn(u.x,b)*step(abs(u.y),6.4)));
          q=mix(q,mix(vec3(.50,.235,.14)*(.85+.25*texture(tRuis,g*.2).r),vec3(.85),wit*.85),step(9.5,s));
        } else if(l<5.2)q=vec3(.52,.50,.47)*(.75+.4*texture(tRuis,g*.35).r)*(1.-.3*max(naad(g.x*3.3,.04),naad(g.y*3.3,.04))*smoothstep(9.,2.,ver));
        else{
          q=vec3(.20,.36,.075)*(.78+.4*texture(tRuis,g*.09).r)*(.93+.14*step(.5,fract(x/11.)));
          // het hoofdveld: 100 bij 64 meter, met de lange kant naar je toe
          float y=l-10.,m=abs(x),wit=0.,b=.06+ver*.0007;
          wit=max(wit,lijn(y,b)*step(m,50.));
          wit=max(wit,lijn(y-64.,b)*step(m,50.));
          wit=max(wit,max(lijn(m-50.,b),lijn(x,b))*step(0.,y)*step(y,64.));
          wit=max(wit,lijn(length(vec2(x,y-32.))-9.15,b));
          wit=max(wit,lijn(max(50.-m-16.5,abs(y-32.)-20.15),b)*step(m,50.));
          q=mix(q,vec3(.85),wit*.85);
        }
        q=afwerking(q*(1.05+.5*max(uZonK.y,0.)));
        c=mix(q,c*.5+boom*.5,smoothstep(70.,150.,ver));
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
        o=vec4(mix(buitenbeeld(p,-V),vec3(.60,.57,.52),.03+.3*fr),236./255.);
        return;
      }
      if(vK==${K.LAMP}){
        float r=.5+.5*max(naad(p.x*7.,.06),naad(p.z*7.,.06));
        o=vec4(afwerking(vec3(2.6,2.4,2.05)*(1.25-.5*r)*(1.-.6*uFeest)),236./255.);
        return;
      }
      if(vK==${K.VLOER}){
        // grijsbruine tegels van dertig centimeter
        vec2 q=p.xz/.3,i=floor(q);
        float a=texture(tRuis,i*.137).r;
        k=mix(vec3(.20,.165,.13),vec3(.27,.23,.185),a)*(.82+.25*texture(tRuis,p.xz*1.1).r+.14*fijn);
        k*=1.-.45*max(naad(q.x,.012),naad(q.y,.012));
        glans=.045;ruw=26.;
        vec3 R=reflect(-V,n);
        R.xz+=(vec2(texture(tRuis,p.xz*.9).r,texture(tRuis,p.zx*.9+.5).r)-.5)*.05;
        vec3 s=p+R*(${f(H)}/max(R.y,.03));
        float l=0.,fr=.03+.5*pow(1.-max(dot(n,V),0.),5.);
        ${LAMPEN.map(([l, r]) => `l+=vak(s.xz,vec4(${[l - 0.29, l + 0.29, r - 0.59, r + 0.59].map(f)}),.12);`).join('\n        ')}
        o=uit(kantinelicht(p,n,V,k,glans,ruw,1.)*(1.-fr*.5)+fr*(vec3(.6,.53,.43)+vec3(5.,4.5,3.6)*l*(1.-.6*uFeest)));
        return;
      }
      if(vK==${K.WAND}){
        if(p.y<1.02){
          // houten schrootjes met een lijst erboven
          float d=floor(m.x/.095),a=texture(tRuis,vec2(m.x*3.+d*.3,p.y*.5+d*.37)).r;
          k=vec3(.43,.27,.135)*(.72+.42*a)*(.90+.18*fract(d*.618));
          k*=1.-.5*naad(m.x/.095,.05);
          k*=mix(1.,1.18,step(.965,p.y));
          k*=1.-.4*lijn(p.y-.965,.004);
          glans=.05;ruw=26.;
        } else k=vec3(.70,.655,.56)*(.94+.07*grof+.04*fijn);
      } else if(vK==${K.DAK}){
        k=vec3(.66,.65,.61)*(.92+.10*fijn);
        k*=1.-.42*max(naad(p.x/.6,.010),naad((p.z+.2)/.6,.010));
        k*=1.-.35*smoothstep(.74,.8,texture(tRuis,p.xz*5.).r);
      } else if(vK==${K.HOUT}){
        vec3 q=vE;
        vec2 u=an.y>.6?q.zx:an.x>.6?vec2(q.z,q.y):vec2(q.x,q.y);
        float a=texture(tRuis,vec2(u.x*.55,u.y*4.)+q.x*.2).r,b=texture(tRuis,vec2(u.x*2.,u.y*17.)).r;
        k=vec3(.46,.275,.125)*(.62+.50*a+.22*b);glans=.09;ruw=36.;
      } else if(vK==${K.BORD}){
        vec2 u=vec2((p.z-${f(BORD.z0)})/${f(BORD.z1 - BORD.z0)},(p.y-${f(BORD.y0)})/${f(BORD.y1 - BORD.y0)});
        k=lineair(texture(tBord,u).rgb)+.012*grof;
      } else if(vK==${K.STAND}){
        vec2 u=vec2(1.-(p.z-${f(STAND.z0)})/${f(STAND.z1 - STAND.z0)},(p.y-${f(STAND.y0)})/${f(STAND.y1 - STAND.y0)});
        k=lineair(texture(tStand,u).rgb);
      } else if(vK==${K.GRAS}){
        // het veldje op de tafel, met schaduw van de bal, de stangen en de rand
        vec2 q=p.xz-vec2(${f(TAFEL.l)},${f(TAFEL.r)});
        k=vec3(.030,.235,.075)*(.88+.2*fijn);
        float b=.0028,wit=0.,x=abs(q.y),y=abs(q.x);
        wit=max(wit,lijn(q.y,b));
        wit=max(wit,lijn(length(q)-.1,b));
        wit=max(wit,lijn(length(q)-.004,.004));
        wit=max(wit,lijn(max(${f(VELD.x)}-x-.16,y-.17),b)*step(x,${f(VELD.x)}));
        wit=max(wit,lijn(max(${f(VELD.x)}-x-.07,y-.115),b)*step(x,${f(VELD.x)}));
        k=mix(k,vec3(.72),wit*.85);
        ao*=mix(.55,1.,smoothstep(0.,.09,${f(VELD.y)}-y))*mix(.55,1.,smoothstep(0.,.09,${f(VELD.x)}-x));
        for(int i=0;i<8;i++){float d=q.y-(${f(0.525)}-float(i)*.15);ao*=1.-.2*exp(-d*d*2600.);}
        vec2 d=p.xz-uBal.xz;
        ao*=1.-.75*exp(-dot(d,d)*4200.);
        glans=.06;ruw=30.;
      } else if(vK==${K.DART}){
        vec2 q=vec2(p.x-1.9,p.y-1.73)/.215;
        float r=length(q),a=atan(q.y,q.x)/6.28318*20.+.5,s=mod(floor(a),2.);
        k=mix(vec3(.03),vec3(.62,.55,.40),s);
        float ring=max(step(.93,r)*step(r,1.),step(.57,r)*step(r,.63));
        k=mix(k,mix(vec3(.45,.02,.015),vec3(.02,.20,.05),s),ring);
        k=mix(k,vec3(.02,.20,.05),step(r,.09));k=mix(k,vec3(.45,.02,.015),step(r,.04));
        k=mix(k,vec3(.025),step(1.,r));
        if(r>1.04)discard;
      } else{
        int i=vK-20;
        k=KL[i]*(.88+.2*fijn);glans=KG[i].x;ruw=KG[i].y;
        // glimmend metaal en glas weerkaatsen de kamer
        if(glans>.3){
          vec3 R=reflect(-V,n);
          float h=smoothstep(-.2,.9,R.y),b=smoothstep(.75,.95,texture(tRuis,R.xz*.8+.3).r+.35*R.y);
          o=uit(kantinelicht(p,n,V,k,glans*.5,ruw,ao)*.55+mix(k,vec3(.9),.12+.5*pow(1.-max(dot(n,V),0.),4.))*(vec3(.35,.28,.2)+vec3(.95,.88,.75)*h+vec3(3.)*b));
          return;
        }
      }
      o=uit(kantinelicht(p,n,V,k,glans,ruw,ao));
    }
  `;

export class Kantinebeeld {
  /** kantine = wat er gebeurt, uit kantine.js */
  constructor(M, W) {
    this.W = W;
    this.M = M;
    this.oog = new T.Vector3();
    this.zonK = new T.Vector3();
    const [a, b] = DEUR.u,
      g = (this.g = new T.Group()),
      sc = (this.sc = new T.Scene());
    g.matrixAutoUpdate = false;
    g.matrix.set(a, 0, -b, DEUR.x, 0, 1, 0, 0, b, 0, a, DEUR.z, 0, 0, 0, 1);
    sc.matrixWorldAutoUpdate = false;
    sc.add(g);
    this.terug = g.matrix.clone().invert();
    const doek = (w, h) => {
      const d = Object.assign(document.createElement('canvas'), { width: w, height: h }),
        tx = new T.CanvasTexture(d);
      return { d, tx, x: d.getContext('2d') };
    };
    this.bord = doek(1024, 332);
    this.telbord = doek(512, 371);
    this.U = {
      ...M.U,
      uHuis: { value: this.terug },
      uOogK: { value: this.oog },
      uZonK: { value: this.zonK },
      uBal: { value: new T.Vector3(0, -9, 0) },
      uFeest: { value: 0 },
      uKlok: { value: 0 },
      tBord: { value: this.bord.tx },
      tStand: { value: this.telbord.tx },
    };
    const mat = new T.RawShaderMaterial({
      glslVersion: T.GLSL3,
      side: T.DoubleSide,
      vertexShader: vert,
      fragmentShader: frag,
      uniforms: this.U,
    });
    this.driehoeken = 0;
    const erbij = (vorm) => {
      const v = vorm.klaar(),
        q = new T.Mesh(v, mat);
      q.frustumCulled = false;
      g.add(q);
      this.driehoeken += v.index.count / 3;
      return q;
    };
    erbij(kantine());
    this.rust = new Tafelvoetbal();
    this.stangen = this.rust.stangen.map((s) => erbij(stang(s)));
    this.bal = erbij(balletje());
    this.bel = erbij(bel());
    this.bel.position.set(BEL.l, BEL.y + 0.17, BEL.r);
    this.teken();
    document.fonts?.ready.then(() => this.teken(true));
  }
  /** wat er op het krijtbord staat, en de stand; alleen als er iets verandert */
  teken(altijd) {
    const { spel } = this.W,
      [a, b] = (spel || this.rust).stand,
      sleutel = `${a}-${b}`;
    if (sleutel === this.stand && !altijd) return;
    this.stand = sleutel;
    const { x, tx } = this.telbord;
    x.fillStyle = '#f3efe2';
    x.fillRect(0, 0, 512, 371);
    x.fillStyle = '#1b4fa8';
    x.fillRect(0, 0, 256, 371);
    x.fillStyle = '#b3231a';
    x.fillRect(256, 0, 256, 371);
    x.fillStyle = '#fff';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.font = `700 250px ${LETTER}`;
    x.fillText(a, 128, 200);
    x.fillText(b, 384, 200);
    tx.needsUpdate = true;
    if (this.geschreven && !altijd) return;
    this.geschreven = true;
    const q = this.bord;
    q.x.fillStyle = '#1d2422';
    q.x.fillRect(0, 0, 1024, 332);
    q.x.fillStyle = '#e9e6da';
    q.x.textBaseline = 'middle';
    q.x.font = `700 56px ${LETTER}`;
    q.x.textAlign = 'center';
    q.x.fillText(t('Vandaag'), 512, 48);
    q.x.font = `600 44px ${LETTER}`;
    q.x.textAlign = 'left';
    [t('Tosti'), t('Broodje bal'), t('Patat'), t('Soep'), t('Thee'), t('Ranja')].forEach((w, i) => {
      q.x.fillStyle = ['#e9e6da', '#f0c65a', '#8fd0e8'][i % 3];
      q.x.fillText('• ' + w, i < 3 ? 90 : 560, 126 + (i % 3) * 70, 400);
    });
    q.tx.needsUpdate = true;
  }
  tik(dt) {
    const { W, U } = this,
      s = W.spel || this.rust,
      { l, r, y } = TAFEL;
    U.uKlok.value += dt;
    U.uFeest.value = Math.min(1, W.feest, (FEEST - W.feest) * 3);
    if (!W.feest) U.uFeest.value = 0;
    // plus x van het spel is min z hier, en plus y is min x
    this.stangen.forEach((q, i) => {
      const w = s.stangen[i];
      q.position.set(l - w.y, y + POP.hoog, r - w.x);
      q.rotation.x = Tafelvoetbal.hoek(w);
    });
    const { bal } = s;
    this.bal.visible = !W.spel?.klaar;
    this.bal.position.set(l - bal.y, y + BAL, r - bal.x);
    if (this.bal.visible) U.uBal.value.copy(this.bal.position);
    else U.uBal.value.set(0, -9, 0);
    this.bel.rotation.x = W.klok.hoek * 0.5;
    this.teken();
  }
  /** vlak voor het tekenen: waar is het oog en waar de zon, in maten van de kantine */
  bij(p) {
    this.oog.copy(p).applyMatrix4(this.terug);
    this.zonK.copy(this.M.U.uZon.value).transformDirection(this.terug);
    this.g.updateMatrixWorld(true);
  }
}
