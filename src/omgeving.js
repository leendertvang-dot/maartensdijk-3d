// Alles buiten het gebouwde dorp: weilanden, bossen, plassen en steden tot aan de horizon, uit de open luchtfoto.
import * as T from 'three';
import { KOP, LICHT, VLAKTE } from './glsl.js';
import { NAT } from './regen.js';
import { JAAR } from './seizoen.js';

// zelfde indeling als in bouw/omgeving.py: west, noord, breedte in meters
export const NOORD = [-1250, 5826, 4096]; // langs de A27 tot in Hilversum, zie bouw/noord.py
const BINNEN = [-2324, 1770, 4096],
  VER = [-11027, 10472, 21504];
export const FOTO = `
  uniform sampler2D tFotoB,tFotoV;
  uniform float uFoto;
  const vec4 FN=vec4(${NOORD[0]}.,${NOORD[1]}.,${(1 / NOORD[2]).toFixed(9)},0.);
  const vec4 FB=vec4(${BINNEN[0]}.,${BINNEN[1]}.,${(1 / BINNEN[2]).toFixed(9)},0.);
  const vec4 FV=vec4(${VER[0]}.,${VER[1]}.,${(1 / VER[2]).toFixed(9)},0.);
  vec2 fotob(vec2 xz){
    return vec2(xz.x-FB.x,FB.y+xz.y)*FB.z;
  }
`;
/** het land langs de A27 in het noorden: kleur, en als vierde hoe ver de kant van een weg of het water is */
export const FOTON = `
  uniform sampler2D tFotoN;
  uniform float uNoord;
  vec2 foton(vec2 xz){
    return vec2(xz.x-FN.x,FN.y+xz.y)*FN.z;
  }
  // 1 waar die foto geldt: tot aan de rand van het land rond het dorp, met zachte randen aan de andere kanten
  float noord(vec2 xz){
    vec2 n=foton(xz);
    return uNoord*smoothstep(1700.,1730.,-xz.y)*smoothstep(0.,.02,min(min(n.x,1.-n.x),n.y));
  }
`;
/** welke textuur bij WEG en TERREIN uit bouw/wegsoort.py hoort; 0 = daar blijft de foto liggen */
export const WEGLAAG = [16, 17, 18, 19, 20, 24, 25, 10],
  // vanaf 100 geen textuur maar een eigen grond, zie natuur(): loofbos, naaldbos, heide, bouwland
  TERREINLAAG = [0, 22, 23, 24, 20, 18, 19, 25, 16, 10, 24, 100, 101, 102, 103];
const tabel = (naam, L) => `const float ${naam}[${L.length}]=float[](${L.map((v) => v + '.').join()});`;
/** waar de weg van gemaakt is en wat er in een tuin ligt, zie bouw/wegsoort.py: per meter een nummer van een textuur */
export const STOF = `
  uniform sampler2D tStof,tStofN;
  uniform float uStof;
  ${tabel('WEGL', WEGLAAG)}
  ${tabel('TERL', TERREINLAAG)}
  float stofnr(ivec2 j,bool n,bool tuin){
    int w=int((n?texelFetch(tStofN,j,0).r:texelFetch(tStof,j,0).r)*255.+.5);
    return tuin?TERL[min(w>>4,14)]:WEGL[w&7];
  }
  // de vakjes om je heen stemmen naar hoe dichtbij ze zijn: zo wordt een schuine rand geen trap
  float stof(vec2 b,bool n,bool tuin){
    ivec2 maat=textureSize(tStof,0);
    vec2 q=b*float(maat.x)-.5,f=fract(q);
    ivec2 p=ivec2(floor(q));
    vec4 s;
    #define VAKJE(d) stofnr(clamp(p+d,ivec2(0),maat-1),n,tuin)
    for(int i=0;i<4;i++)s[i]=VAKJE(ivec2(i&1,i>>1));
    if(s.x==s.y&&s.z==s.w&&s.x==s.z)return s.x;
    // alleen langs een rand tellen er zestien mee
    vec4 w=vec4(0.),gx=vec4(-1.,0.,1.,2.)-f.x,gy=vec4(-1.,0.,1.,2.)-f.y;
    gx=exp(-.78*gx*gx);
    gy=exp(-.78*gy*gy);
    for(int i=0;i<16;i++){
      int x=i&3,y=i>>2;
      w+=gx[x]*gy[y]*vec4(equal(s,vec4(VAKJE(ivec2(x-1,y-1)))));
    }
    float m=max(max(w.x,w.y),max(w.z,w.w));
    return w.x==m?s.x:w.y==m?s.y:w.z==m?s.z:s.w;
  }
`;
const vert =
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
const frag =
  KOP +
  LICHT +
  VLAKTE +
  JAAR +
  NAT +
  FOTO +
  FOTON +
  STOF +
  `
    in vec3 vP;
    uniform sampler2DArray tLaag;
    uniform sampler2D tVlak,tZonB; // van buiten.js: hoe ver de kant van een weg of sloot is, en zon op de grond
    uniform float uBuiten;
    out vec4 o;
    // de stenen, tegels, het grind of het zand van het dorp
    vec3 steen(vec2 x,float s){
      return texture(tLaag,vec3(x*vec2(.45,-.45),s),LB).rgb*(s==24.?vec3(2.1,2.3,2.3):s==25.?vec3(1.,.96,.88):s==17.?vec3(1.15):vec3(.8));
    }
    // de grond in het bos, op de heide en op een akker; w = hoe groen hij is
    vec3 natuur(vec2 x,float s,vec3 foto,float n1,float n2,float n3,float ds,out float w){
      vec3 e=texture(tLaag,vec3(x*vec2(.45,-.45),24.),LB).rgb/vec3(.099,.075,.048),g=texture(tLaag,vec3(x*vec2(.5,-.5),22.),LB).rgb/vec3(.100,.150,.025);
      float mos=smoothstep(.45,.66,n2*.6+n1*.4);
      if(s<101.5){
        // dood blad in het loofbos, naalden en meer mos onder de dennen
        bool naald=s>100.5;
        float bl=texture(tRuis,x*.11).b,b2=texture(tRuis,x.yx*.17+.37).b,fijn=smoothstep(60.,8.,ds);
        vec3 a=naald?mix(vec3(.050,.041,.028),vec3(.074,.057,.036),n3):mix(vec3(.050,.042,.028),vec3(.088,.069,.040),n3*.6+n2*.4);
        // van dichtbij losse blaadjes: lichte en donkere
        a*=1.+fijn*(naald?.35:.75)*(smoothstep(.55,.72,bl)-.7*smoothstep(.55,.72,b2));
        w=mos*(naald?.75:.5);
        return mix(a*mix(vec3(1.),e,.7),(naald?vec3(.050,.078,.020):vec3(.050,.082,.018))*g,w);
      }
      if(s<102.5){
        w=.35+.35*mos;
        // struikheide met pollen pijpenstrootje ertussen
        return mix(mix(vec3(.052,.046,.036),vec3(.080,.060,.062),n3)*e,vec3(.112,.108,.040)*g,mos*.8);
      }
      // rijen van drie kwart meter, in de richting van de meeste akkers hier
      float r=dot(x,vec2(.951,.309))/.75,br=fwidth(r),kiem=smoothstep(.02,.20,(foto.g-foto.r)/foto.g);
      float rij=mix(.5+.5*cos(r*6.2832),.5,smoothstep(.25,.7,br));
      w=kiem*(.25+.6*rij);
      return mix(vec3(.084,.069,.049)*e*(.72+.4*rij),vec3(.060,.098,.022)*g,w);
    }
    void main(){
      vec2 x=vP.xz,b=fotob(x),v=vec2(x.x-FV.x,FV.y+x.y)*FV.z;
      float ds=distance(vP,uOog);
      vec4 w=texture(tFotoV,v);
      vec2 r=abs(b-.5);
      float k=smoothstep(.499,.455,max(r.x,r.y)),kn=noord(x);
      vec4 fn=vec4(0.);
      vec3 a=w.rgb;
      if(kn>0.){
        fn=texture(tFotoN,foton(x));
        // aan de noordkant hoeft het land rond het dorp dan niet te vervagen
        k=mix(k,max(k,smoothstep(.499,.455,max(r.x,b.y-.5))*step(b.y,.5)*step(0.,b.y)),uNoord);
      }
      if(k>0.)a=mix(a,texture(tFotoB,b).rgb,k);
      if(kn>0.)a=mix(a,fn.rgb,kn);
      float n1=texture(tRuis,x*.0131).r,n2=texture(tRuis,x*.057).r,n3=texture(tRuis,x*.41).b;
      // dichtbij heeft de foto te weinig scherpte: gras en aarde van het dorp eroverheen
      float dicht=smoothstep(260.,20.,ds),tuin=0.,ts=0.;
      vec3 foto=a;
      if(uStof>.5&&ds<700.&&max(k,kn)>.5){
        ts=stof(kn>.5?foton(x):b,kn>.5,true);
        if(ts>0.)tuin=smoothstep(700.,350.,ds);
        // een gazon is egaal, met een vleug van de kleur op de foto
        if(ts==22.)a=mix(a,mix(vec3(.066,.104,.021),a,.22),tuin);
      }
      float groen=smoothstep(.0,.25,(a.g-max(a.r,a.b))/a.g);
      if(dicht>0.){
        // alleen de sprieten en korrels: van de vlekken in het plaatje zou je zien dat het zich herhaalt
        vec3 g=texture(tLaag,vec3(x*vec2(.5,-.5),22.),LB).rgb/mix(vec3(.100,.150,.025),textureLod(tLaag,vec3(x*vec2(.5,-.5),22.),4.).rgb,.85),
          s=texture(tLaag,vec3(x*vec2(.4,-.4),24.),LB).rgb/mix(vec3(.099,.075,.048),textureLod(tLaag,vec3(x*vec2(.4,-.4),24.),4.).rgb,.85);
        a*=mix(vec3(1.),mix(s,g,groen),dicht);
      }
      // zelfde groen als in het dorp, anders zie je de dorpsrand als een naad
      a=mix(a,echtgroen(a)*.95,groen);
      vec3 kaal=w.rgb;
      if(k>0.)kaal=mix(kaal,texture(tFotoB,b).rgb,k);
      if(kn>0.)kaal=mix(kaal,fn.rgb,kn);
      float vl=mix(texture(tVlak,b).r,fn.a,kn),sl=max(fwidth(vl),.004),bz=1.,sloot=0.,rijbaan=0.;
      if(uBuiten>.5&&max(k,kn)>0.){
        k=max(k,kn);
        float weg=smoothstep(.75-sl,.75+sl,vl)*k;
        sloot=smoothstep(.25+sl,.25-sl,vl)*k;
        bz=mix(1.,texture(tZonB,b).r,k*(1.-kn));
        // de foto heeft eigen schaduwen, die een andere kant op vallen: haal de donkerste op
        a=mix(a,vec3(.040,.052,.020),.75*k*smoothstep(.040,.016,dot(a,vec3(.3,.6,.1))));
        // natte, donkere kant langs het water en een slijtrand langs het asfalt
        a*=1.-.45*k*smoothstep(.47,.30,vl);
        vec3 as=texture(tLaag,vec3(x*vec2(.4,-.4),16.),LB).rgb/max(textureLod(tLaag,vec3(x,16.),12.).rgb,vec3(.004));
        float licht=mix(clamp(dot(kaal,vec3(.3,.6,.1)),.06,.2),.115,.6);
        vec3 wg=vec3(1.03,1.,.96)*licht*mix(vec3(1.),as,smoothstep(120.,15.,ds))*(.88+.24*n3);
        if(uStof>.5&&weg>0.){
          bool nn=kn>.5;
          float s=stof(nn?foton(x):b,nn,false);
          // gewoon asfalt blijft zoals het was; de rest krijgt de stenen, tegels of het zand van het dorp
          if(s!=16.){
            wg=steen(x,s)*mix(1.,licht/.115,.55)*(.92+.16*n3);
          }
        }
        if(tuin>0.&&ts!=22.){
          float gr=ts==23.?.3:0.;
          vec3 t=ts>99.?natuur(x,ts,foto,n1,n2,n3,ds,gr):ts==23.?texture(tLaag,vec3(x*vec2(.4,-.4),23.),LB).rgb*(.17+.2*n2)*vec3(1.3,1.,1.7):ts==24.?texture(tLaag,vec3(x*vec2(.45,-.45),24.),LB).rgb*(.42+.36*n2)*vec3(.92,1.,1.05):steen(x,ts)*mix(1.,clamp(dot(foto,vec3(.3,.6,.1)),.06,.2)/.115,.4);
          a=mix(a,t,tuin);
          groen=mix(groen,gr,tuin);
        }
        a=mix(a,wg,weg);
        groen*=1.-weg;
        rijbaan=weg;
      }
      a*=.86+.28*(n1*.6+n2*.4);
      // twee keer dezelfde ruis, gedraaid en op een andere maat: dan zie je geen ruitjes
      a*=mix(1.,.80+.20*(n3+texture(tRuis,mat2(.77,.64,-.64,.77)*x*.173).b),smoothstep(700.,60.,ds)*.6);
      vec3 up=vec3(0.,1.,0.);
      // bos op de foto is van boven gezien donker, van opzij vang je de verlichte kronen
      float l=dot(a,vec3(.3,.6,.1)),bos=smoothstep(.085,.045,l)*groen*smoothstep(500.,1500.,ds);
      a*=1.+1.1*bos;
      if(uJaar.x+uJaar.y+uJaar.z>0.){
        float woud=smoothstep(.075,.035,l)*groen;
        a=mix(a,jaargras(a,n1),groen);
        // het bos op de foto kleurt mee
        a=mix(a,dot(a,vec3(.3,.6,.1))*vec3(1.75,.86,.25),woud*uJaar.y*.45);
        a=bladval(a,x,ds,rijbaan>.5?.4:ts==100.?mix(.12,.85,tuin):.12*groen);
        float s=sneeuwdek(vP,up,mix(1.,.46,rijbaan))*(1.-.6*woud);
        a=mix(a,SNEEUW,s);
        groen*=1.-s;
      }
      a*=1.-.24*uRegen;
      float zon=voerschaduw(vP,0.)*bz;
      // gras houdt licht vast tussen de sprieten en laat het door als je tegen de zon in kijkt, net als in het dorp
      vec3 K=(vP-uOog)/ds;
      float te=max(dot(K,uZon),0.);
      vec3 c=a*(EZ*zon*mix(uZon.y,.235,groen)+omgeving(up)*mix(.92,.60,groen)*voerao(vP)*(.62+.38*bz));
      c+=a*vec3(2.5,2.3,1.)*EZ*zon*(.03+te*te*.20)*.7*groen;
      c*=PI1;
      // open water spiegelt de lucht
      float wat=max(smoothstep(.7,.3,w.a)*(1.-k),sloot);
      if(wat>0.){
        vec3 V=normalize(uOog-vP),N=normalize(vec3((n3-.5)*.05,1.,(n2-.5)*.05)),R=reflect(-V,N);
        R.y=max(abs(R.y),.01);
        float f=.022+.978*pow(1.-max(V.y,0.),5.);
        vec3 h=lin(lucht(normalize(R),2.));
        h*=.45+.55*bz;
        h+=bz*vec3(1.,.72,.42)*pow(max(dot(normalize(vec3(R.x,max(R.y,.36),R.z)),uZon),0.),900.)*(.5+n3)*9.;
        c=mix(c,mix(vec3(.010,.014,.012),h,clamp(f*1.05,0.,1.)),wat);
      }
      // een natte weg glimt, en in de plassen staat de lucht
      float nat=uRegen*rijbaan*(1.-uJaar.z);
      if(nat>0.){
        float water=plas(x)*smoothstep(500.,150.,ds);
        vec2 kr=kringen(x,ds)*.16*water;
        vec3 V=normalize(uOog-vP),N=normalize(vec3(kr.x,1.,kr.y)),R=reflect(-V,N);
        R.y=max(R.y,.03);
        c=mix(c*(1.-.2*water),lin(lucht(normalize(R),mix(4.,1.5,water))),(.02+.98*pow(1.-max(dot(V,N),0.),5.))*nat*mix(.62,1.,water));
      }
      o=vec4(horizon(afwerking(nevel(c,vP)),vP),1.);
    }
  `;

export class Omgeving {
  constructor(sc, U, info) {
    this.sc = sc;
    this.U = U;
    this.rand = info.rand;
    const leeg = new T.DataTexture(new Uint8Array([90, 100, 40, 255]), 1, 1, T.RGBAFormat);
    leeg.needsUpdate = true;
    U.tFotoB = { value: leeg };
    U.tFotoV = { value: leeg };
    U.uFoto = { value: 0 };
    U.tVlak = { value: leeg };
    U.tZonB = { value: leeg };
    U.uBuiten = { value: 0 };
    U.tFotoN = { value: leeg };
    U.tStof = { value: leeg };
    U.tStofN = { value: leeg };
    U.uStof = { value: 0 };
    U.uNoord = { value: 0 };
    this.klaar = false;
  }
  /** een foto als textuur */
  tex(q, an) {
    const t = new T.Texture(q);
    t.flipY = false;
    t.premultiplyAlpha = false;
    t.colorSpace = T.SRGBColorSpace;
    t.wrapS = t.wrapT = T.ClampToEdgeWrapping;
    t.generateMipmaps = true;
    t.minFilter = T.LinearMipmapLinearFilter;
    t.anisotropy = an;
    t.needsUpdate = true;
    t.onUpdate = () => q.close?.();
    return t;
  }
  // Pas ophalen als het dorp er staat: op straat zie je er weinig van.
  async laad(L, G, opt) {
    const [b, v, bo] = await Promise.all([
      L.beeld('omg_binnen.webp', opt.klein),
      L.beeld('omg_ver.webp', opt.klein),
      L.bin('omg_bomen.bin'),
    ]);
    this.U.tFotoB.value = this.tex(b, opt.an);
    this.U.tFotoV.value = this.tex(v, opt.an);
    this.grond();
    G.omgeving(bo, 8);
    this.U.uFoto.value = 1;
    this.klaar = true;
  }
  grond() {
    // een raam om het dorp heen, fijner naarmate het dichterbij is
    const [x0, y0, x1, y1] = this.rand,
      as = (a, b, uit) => {
        const l = [];
        for (const d of [9400, 5200, 2600, 1200, 500, 160]) l.push(a - Math.min(d, a - uit[0]));
        const n = 8;
        for (let i = 0; i <= n; i++) l.push(a + ((b - a) * i) / n);
        for (const d of [160, 500, 1200, 2600, 5200, 9400]) l.push(b + Math.min(d, uit[1] - b));
        return l;
      },
      X = as(x0, x1, [VER[0], VER[0] + VER[2]]),
      Z = as(-y1, -y0, [-VER[1], VER[2] - VER[1]]),
      P = [],
      I = [];
    X[0] = VER[0];
    X[X.length - 1] = VER[0] + VER[2];
    Z[0] = -VER[1];
    Z[Z.length - 1] = VER[2] - VER[1];
    for (const z of Z) for (const x of X) P.push(x, -0.02, z);
    const n = X.length;
    for (let j = 0; j < Z.length - 1; j++)
      for (let i = 0; i < n - 1; i++) {
        const mx = (X[i] + X[i + 1]) / 2,
          mz = (Z[j] + Z[j + 1]) / 2;
        if (mx > x0 && mx < x1 && mz > -y1 && mz < -y0) continue;
        const a = j * n + i;
        I.push(a, a + n, a + 1, a + 1, a + n, a + n + 1);
      }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(P), 3));
    g.setIndex(I);
    g.boundingSphere = new T.Sphere(new T.Vector3(), 1e5);
    const o = new T.Mesh(
      g,
      new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: vert, fragmentShader: frag, uniforms: this.U }),
    );
    o.frustumCulled = false;
    o.matrixAutoUpdate = false;
    o.renderOrder = 5;
    this.sc.add(o);
    this.o = o;
  }
}
