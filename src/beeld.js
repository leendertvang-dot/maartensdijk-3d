// Beeldketen: contactschaduw, opschalen over de tijd (TAAU), gloed en eindafwerking.
import * as T from 'three';
const KOP = 'precision highp float;precision highp int;precision highp sampler2D;';
const VS = KOP + 'in vec2 position;out vec2 u;void main(){u=position*.5+.5;gl_Position=vec4(position,0.,1.);}';
// zoveel nummers zijn er voor dingen die bewegen (0 = staat stil); welke bezet zijn staat in AGENTS.md. Boven de 53 past
// het niet meer op elke telefoon
export const DINGEN = 53;
const halton = (i, b) => {
  let f = 1,
    r = 0;
  while (i > 0) {
    f /= b;
    r += f * (i % b);
    i = Math.floor(i / b);
  }
  return r;
};
export class Beeld {
  constructor(R) {
    this.R = R;
    this.sc = new T.Scene();
    this.cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 3, -1, -1, 3]), 2));
    g.boundingSphere = new T.Sphere(new T.Vector3(), 9);
    this.q = new T.Mesh(g);
    this.q.frustumCulled = false;
    this.sc.add(this.q);
    this.n = 0;
    this.schaal = 0.7;
    this.ao = true;
    this.leeg = true;
    this.vorig = new T.Matrix4();
    this.kracht = 1;
    const M = (f, u, x = {}) =>
      new T.RawShaderMaterial({
        glslVersion: T.GLSL3,
        vertexShader: VS,
        fragmentShader: KOP + f,
        uniforms: u,
        depthTest: false,
        depthWrite: false,
        ...x,
      });
    const v2 = () => ({ value: new T.Vector2() }),
      v4 = () => ({ value: new T.Vector4() }),
      t = () => ({ value: null }),
      m4 = () => ({ value: new T.Matrix4() });
    this.mAO = M(
      `
        in vec2 u;
        uniform sampler2D tD;
        uniform vec4 uIn;
        uniform vec4 uP;
        uniform float uN;
        out vec4 o;
        float zz(vec2 c){
          float d=texelFetch(tD,ivec2(clamp(c,vec2(0.),uIn.xy-1.)),0).r;
          return uP.z/(d*2.-1.+uP.w);
        }
        vec3 vp(vec2 c){
          float z=zz(c);
          return vec3((c/uIn.xy*2.-1.)*uP.xy*z,z);
        }
        void main(){
          vec2 c=floor(u*uIn.xy)+.5;
          vec3 P=vp(c);
          if(P.z>140.){
            o=vec4(1.);
            return;
          }
          vec3 r=vp(c+vec2(1.,0.))-P,l=P-vp(c-vec2(1.,0.)),t=vp(c+vec2(0.,1.))-P,b=P-vp(c-vec2(0.,1.));
          vec3 dx=abs(r.z)<abs(l.z)?r:l,dy=abs(t.z)<abs(b.z)?t:b;
          vec3 N=normalize(cross(dy,dx));
          float R=mix(.30,1.1,clamp(P.z/40.,0.,1.));
          float rp=clamp(R/(P.z*uP.y)*uIn.y*.5,3.,uIn.y*.11);
          float a=fract(52.9829189*fract(dot(c+uN*5.588238,vec2(.06711056,.00583715))))*6.28318;
          float s=0.;
          const int K=7;
          for(int i=0;i<K;i++){
            float f=(float(i)+fract(a*1.7))/float(K);
            float w=a+float(i)*2.39996;
            vec3 S=vp(c+vec2(cos(w),sin(w))*rp*max(f,.08));
            vec3 v=S-P;
            float d2=dot(v,v);
            float h=max(dot(N,v)/sqrt(d2+1e-5)-.10,0.);
            s+=h*max(0.,1.-d2/(R*R*1.6));
          }
          float ao=clamp(1.-s*1.7/float(K),0.,1.);
          ao=mix(ao,1.,smoothstep(60.,140.,P.z));
          o=vec4(ao);
        }
      `,
      { tD: t(), uIn: v4(), uP: v4(), uN: { value: 0 } },
    );
    this.mMaal = M(
      `
        in vec2 u;
        uniform sampler2D tA,tC;
        uniform vec2 uS;
        uniform vec4 uIn;
        out vec4 o;
        void main(){
          vec2 e=uIn.zw*2.;
          vec2 q=u*uS;
          float a=(texture(tA,q+e*vec2(-.5,-.5)).r+texture(tA,q+e*vec2(.5,-.5)).r+texture(tA,q+e*vec2(-.5,.5)).r+texture(tA,q+e*vec2(.5,.5)).r)*.25;
          o=vec4(vec3(mix(1.,a,.80)),1.);
        }
      `,
      { tA: t(), tC: t(), uS: v2(), uIn: v4() },
      {
        transparent: true,
        blending: T.CustomBlending,
        blendSrc: T.ZeroFactor,
        blendDst: T.SrcColorFactor,
        blendSrcAlpha: T.ZeroFactor,
        blendDstAlpha: T.OneFactor,
      },
    );
    // Opschalen over de tijd: elk beeld is iets verschoven, elk beeldpunt weegt mee naar hoe dichtbij het ligt. alfa = opgebouwd gewicht
    this.mT = M(
      `
        in vec2 u;
        uniform sampler2D tC,tD,tH;
        uniform vec4 uIn,uUit;
        uniform vec2 uJ; // hoeveel dit beeld verschoven is getekend, in beeldpunten
        uniform mat4 uTerug,uDing[${DINGEN}];
        uniform float uNieuw,uMax,uKlem;
        out vec4 o;
        vec3 yc(vec3 c){
          return vec3(dot(c,vec3(.25,.5,.25)),dot(c,vec3(.5,0.,-.5)),dot(c,vec3(-.25,.5,-.25)));
        }
        vec3 rg(vec3 c){
          float t=c.x-c.z;
          return vec3(t+c.y,c.x+c.z,t-c.y);
        }
        void main(){
          vec2 p=u*uIn.xy+uJ;
          vec2 b=floor(p);
          vec2 d=p-b-.5;
          ivec2 ib=ivec2(b),mx=ivec2(uIn.xy)-1;
          float r=uUit.x/uIn.x;
          float ks=2.4*r*r;
          vec3 s=vec3(0.),m1=s,m2=s;
          float w=0.;
          float z=1.,nr=1.;
          vec2 zo=vec2(0.);
          for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
            ivec2 k=clamp(ib+ivec2(x,y),ivec2(0),mx);
            vec4 t=texelFetch(tC,k,0);
            vec3 c=yc(t.rgb);
            vec2 e=vec2(x,y)-d;
            float g=exp(-ks*dot(e,e))+1e-5;
            s+=c*g;
            w+=g;
            m1+=c;
            m2+=c*c;
            if((x==0||y==0)){
              float q=texelFetch(tD,k,0).r;
              if(q<z){
                z=q;
                zo=vec2(x,y);
                nr=t.a;
              }
            }
          }
          s/=w;
          m1/=9.;
          m2=sqrt(max(m2/9.-m1*m1,0.));
          int ding=int((1.-nr)*255.+.5);
          vec4 P=(ding>0&&ding<${DINGEN}&&ding!=19?uDing[ding]:uTerug)*vec4((b+.5+zo)/uIn.xy*2.-1.,z*2.-1.,1.);
          vec2 hu=P.xy/P.w*.5+.5;
          hu+=u-(b+.5+zo-uJ)/uIn.xy;
          if(uNieuw>.5||hu.x<0.||hu.y<0.||hu.x>1.||hu.y>1.){
            vec3 g=vec3(0.);
            float q=0.;
            for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
              vec2 e=vec2(x,y)-d;
              float a=exp(-2.*dot(e,e));
              g+=texelFetch(tC,clamp(ib+ivec2(x,y),ivec2(0),mx),0).rgb*a;
              q+=a;
            }
            o=vec4(g/q,.35);
            return;
          }
          vec2 q=hu*uUit.xy,c1=floor(q-.5)+.5,f=q-c1;
          vec2 w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w12=w1+w2;
          vec2 t0=(c1-1.)*uUit.zw,t3=(c1+2.)*uUit.zw,t12=(c1+w2/w12)*uUit.zw;
          vec3 h=texture(tH,vec2(t12.x,t0.y)).rgb*w12.x*w0.y+texture(tH,vec2(t0.x,t12.y)).rgb*w0.x*w12.y+texture(tH,vec2(t3.x,t12.y)).rgb*w3.x*w12.y+texture(tH,vec2(t12.x,t3.y)).rgb*w12.x*w3.y;
          vec4 hm=texture(tH,t12);
          h+=hm.rgb*w12.x*w12.y;
          float hw=w12.x*w0.y+w0.x*w12.y+w12.x*w12.y+w3.x*w12.y+w12.x*w3.y;
          h=yc(max(h/hw,0.));
          // een gewicht onder nul hoort bij iets dat beweegt: wat daarachter vandaan komt begint opnieuw
          bool los=ding>0&&ding<${DINGEN}&&ding!=19;
          float W=los==(hm.a<0.)?abs(hm.a):0.;
          float v=length((hu-u)*uUit.xy);
          // je eigen voertuig staat stil in beeld, ook als de wereld eronder door schuift: dan mag het langer opbouwen
          vec3 ext=m2*(los?mix(max(uKlem,5.),uKlem,clamp(v*1.2,0.,1.)):uKlem)+.004;
          vec3 dv=h-m1;
          vec3 a=abs(dv/ext);
          float ma=max(a.x,max(a.y,a.z));
          if(ma>1.){
            h=m1+dv/ma;
            W*=mix(1.,.45,clamp((ma-1.)*.8,0.,1.));
          }
          // 19: grond met de schaduw van iets dat beweegt, die mag niet blijven hangen
          float top=ding==19?3.:mix(uMax,9.,clamp(v*1.5,0.,1.));
          W=min(W,top);
          o=vec4(max(rg((h*W+s*w)/(W+w)),0.),(W+w)*(los?-1.:1.));
        }
      `,
      {
        tC: t(),
        tD: t(),
        tH: t(),
        uIn: v4(),
        uUit: v4(),
        uJ: v2(),
        uTerug: m4(),
        uDing: { value: Array.from({ length: DINGEN }, () => new T.Matrix4()) },
        uNieuw: { value: 1 },
        uMax: { value: 26 },
        uKlem: { value: 1.5 },
      },
    );
    // lichtmeting: 24 x 14 vakken, lucht telt voor een kwart mee
    this.mL = M(
      `
        in vec2 u;
        uniform sampler2D tC,tD,tM;
        uniform vec2 uS;
        out vec4 o;
        void main(){
          vec2 s=vec2(24.,14.),c=floor(u*s);
          float a=0.,w=0.;
          for(int i=0;i<16;i++){
            vec2 q=(c+(vec2(i&3,i>>2)+.5)*.25)/s;
            float l=dot(texture(tC,q).rgb,vec3(.2126,.7152,.0722)),k=texture(tD,q*uS).r>.99999?.07:1.;
            // het eigen voertuig telt niet mee, anders wordt de straat te licht als je binnenin zit
            k*=step(.999,texture(tM,q*uS).a);
            a+=min(l,1.)*k;
            w+=k;
          }
          o=vec4(a/16.,w/16.,0.,1.);
        }
      `,
      { tC: t(), tD: t(), tM: t(), uS: v2() },
    );
    this.rL = new T.WebGLRenderTarget(24, 14, {
      depthBuffer: false,
      minFilter: T.NearestFilter,
      magFilter: T.NearestFilter,
      generateMipmaps: false,
    });
    this.rb = new Uint8Array(24 * 14 * 4);
    this.mB = M(
      `
        in vec2 u;
        uniform sampler2D tC;
        uniform vec4 uE;
        out vec4 o;
        void main(){
          vec3 c=vec3(0.);
          for(int i=0;i<4;i++){
            vec2 k=vec2(i&1,i>>1)*2.-1.;
            c+=texture(tC,u+k*uE.xy).rgb;
          }
          c*=.25;
          if(uE.z>.5){
            float l=max(c.r,max(c.g,c.b));
            c*=smoothstep(.62,1.02,l);
          }
          o=vec4(c,1.);
        }
      `,
      { tC: t(), uE: v4() },
    );
    this.mE = M(
      `
        in vec2 u;
        uniform sampler2D tC,tB1,tB2,tB3;
        uniform vec4 uUit;
        uniform float uN,uK,uVaart;
        out vec4 o;
        void main(){
          vec2 e=uUit.zw;
          vec2 u=clamp(u,e*2.5,1.-e*2.5);
          vec3 c=texture(tC,u).rgb,a=texture(tC,u+vec2(0.,-e.y)).rgb,b=texture(tC,u+vec2(-e.x,0.)).rgb,d=texture(tC,u+vec2(e.x,0.)).rgb,f=texture(tC,u+vec2(0.,e.y)).rgb;
          vec3 mn=min(c,min(min(a,b),min(d,f))),mx=max(c,max(max(a,b),max(d,f)));
          vec3 am=sqrt(clamp(min(mn,1.-mx)/max(mx,1e-3),0.,1.));
          vec3 w=am*-(.165*uK);
          c=clamp((a*w+b*w+d*w+f*w+c)/(1.+4.*w),0.,1.);
          // vaart: naar de randen toe trekt het beeld uit, het midden blijft scherp
          if(uVaart>0.){
            vec2 d=u-vec2(.5,.54);
            float r=smoothstep(.2,.62,length(d*vec2(1.,.9)))*uVaart,j=fract(52.9829189*fract(dot(gl_FragCoord.xy+uN*5.1,vec2(.06711056,.00583715))));
            if(r>.01){
              vec3 s=c;
              for(int i=0;i<6;i++)s+=texture(tC,clamp(u-d*r*.013*(float(i)+j),e*2.5,1.-e*2.5)).rgb;
              c=s/7.;
            }
          }
          vec3 g=texture(tB1,u).rgb*.30+texture(tB2,u).rgb*.36+texture(tB3,u).rgb*.42;
          c=1.-(1.-c)*(1.-g*vec3(.34,.29,.22));
          vec2 v=u-.5;
          float vg=dot(v,v)*2.;
          vg*=.5+.5*vg;
          c-=vg*.072*pow(max(4.*c*(1.-c),0.),vec3(.7));
          float l=dot(c,vec3(.3,.6,.1));
          c+=mix(vec3(-.014,-.009,.005),vec3(.008,-.002,-.014),smoothstep(.05,.45,l));
          float r=fract(52.9829189*fract(dot(gl_FragCoord.xy+uN*7.3,vec2(.06711056,.00583715))))-.5;
          o=vec4(c+r*.012,1.);
        }
      `,
      { tC: t(), tB1: t(), tB2: t(), tB3: t(), uUit: v4(), uN: { value: 0 }, uK: { value: 1 }, uVaart: { value: 0 } },
    );
  }
  /** hoe hard de randen van het beeld uittrekken, 0 tot 1 */
  vaart(v) {
    this.mE.uniforms.uVaart.value = v;
  }
  maat(b, h, ib, ih) {
    // uitvoer b x h, invoer hoogstens ib x ih
    if (this.b === b && this.h === h && this.ib === ib && this.ih === ih) return;
    this.weg();
    Object.assign(this, { b, h, ib, ih, leeg: true });
    const M = () => {
      const d = new T.DepthTexture(ib, ih, T.UnsignedIntType);
      d.minFilter = d.magFilter = T.NearestFilter;
      return new T.WebGLRenderTarget(ib, ih, {
        depthTexture: d,
        minFilter: T.LinearFilter,
        magFilter: T.LinearFilter,
        generateMipmaps: false,
      });
    };
    this.rt = M();
    this.rv = M();
    const H = () => {
      const r = new T.WebGLRenderTarget(b, h, {
        depthBuffer: false,
        type: T.HalfFloatType,
        format: T.RGBAFormat,
        minFilter: T.LinearFilter,
        magFilter: T.LinearFilter,
        generateMipmaps: false,
      });
      return r;
    };
    this.hist = [H(), H()];
    const L = (x, y) =>
      new T.WebGLRenderTarget(Math.max(2, x), Math.max(2, y), {
        depthBuffer: false,
        minFilter: T.LinearFilter,
        magFilter: T.LinearFilter,
      });
    this.rA = L(ib >> 1, ih >> 1);
    this.bl = [L(b >> 2, h >> 2), L(b >> 3, h >> 3), L(b >> 4, h >> 4), L(b >> 5, h >> 5)];
  }
  weg() {
    for (const r of [this.rt, this.rv, this.rA, ...(this.hist || []), ...(this.bl || [])]) r?.dispose();
  }
  begin(cam) {
    // bepaalt invoermaat en verschuiving; geeft doel terug
    const w = (this.w = Math.max(160, Math.round(this.ib * this.schaal))),
      h = (this.hh = Math.max(90, Math.round(this.ih * this.schaal)));
    this.n++;
    [this.rt, this.rv] = [this.rv, this.rt];
    const k = (this.n % 32) + 1;
    this.jx = halton(k, 2) - 0.5;
    this.jy = halton(k, 3) - 0.5;
    cam.updateProjectionMatrix();
    this.schoon = new T.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    cam.projectionMatrix.elements[8] -= (this.jx * 2) / w;
    cam.projectionMatrix.elements[9] -= (this.jy * 2) / h;
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    this.rt.viewport.set(0, 0, w, h);
    this.rt.scissor.set(0, 0, w, h);
    this.rt.scissorTest = true;
    return this.rt;
  }
  pas(m, doel, w, h) {
    const R = this.R;
    this.q.material = m;
    R.setRenderTarget(doel);
    if (doel && w) {
      doel.viewport.set(0, 0, w, h);
    }
    R.render(this.sc, this.cam);
  }
  gemiddeld() {
    let a = 0,
      w = 0;
    for (let j = 0; j < 14; j++)
      for (let i = 0; i < 24; i++) {
        const x = (i + 0.5) / 12 - 1,
          y = (j + 0.5) / 7 - 1,
          k = 1 - 0.35 * (x * x + y * y),
          q = (j * 24 + i) * 4;
        a += this.rb[q] * k;
        w += this.rb[q + 1] * k;
      }
    return a / Math.max(w, 1);
  }
  // gemiddelde helderheid van het laatste beeld; nu = meteen (voor tests), anders zonder te wachten op de videokaart
  meet(klaar, nu) {
    if ((this.bezig && !nu) || !this.vs) return;
    const L = this.mL.uniforms;
    L.tC.value = this.hist[0].texture;
    L.tD.value = this.rt.depthTexture;
    L.tM.value = this.rt.texture;
    L.uS.value.set(this.vs[0], this.vs[1]);
    this.pas(this.mL, this.rL, 24, 14);
    this.R.setRenderTarget(null);
    if (nu) {
      this.R.readRenderTargetPixels(this.rL, 0, 0, 24, 14, this.rb);
      klaar(this.gemiddeld());
      return;
    }
    this.bezig = true;
    this.R.readRenderTargetPixelsAsync(this.rL, 0, 0, 24, 14, this.rb).then(
      () => {
        this.bezig = false;
        klaar(this.gemiddeld());
      },
      () => {},
    );
  }
  eind(cam, uit = null) {
    const { rt, w, hh: h, b, h: H } = this,
      e = cam.projectionMatrix.elements,
      sx = w / this.ib,
      sy = h / this.ih;
    if (this.ao) {
      const A = this.mAO.uniforms;
      A.tD.value = rt.depthTexture;
      A.uIn.value.set(w, h, 1 / this.ib, 1 / this.ih);
      A.uP.value.set(1 / e[0], 1 / e[5], e[14], e[10]);
      A.uN.value = this.n % 64;
      this.pas(this.mAO, this.rA, w >> 1, h >> 1);
      const Q = this.mMaal.uniforms;
      Q.tA.value = this.rA.texture;
      Q.uS.value.set((w >> 1) / this.rA.width, (h >> 1) / this.rA.height);
      Q.uIn.value.set(w, h, 1 / this.rA.width, 1 / this.rA.height);
      Q.uIn.value.z *= 0.5;
      Q.uIn.value.w *= 0.5;
      this.pas(this.mMaal, rt, w, h);
    }
    const V = new T.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).invert(),
      P = this.mT.uniforms,
      [a, c] = this.hist;
    P.tC.value = rt.texture;
    P.tD.value = rt.depthTexture;
    P.tH.value = a.texture;
    P.uIn.value.set(w, h, 1 / this.ib, 1 / this.ih);
    P.uUit.value.set(b, H, 1 / b, 1 / H);
    P.uJ.value.set(this.jx, this.jy);
    P.uTerug.value.multiplyMatrices(this.vorig, V);
    // bewegende dingen: eerst terug naar waar ze vorig beeld stonden
    for (const [i, nu, toen] of this.dingen || [])
      P.uDing.value[i].copy(nu).invert().premultiply(toen).premultiply(this.vorig).multiply(V);
    P.uNieuw.value = this.leeg ? 1 : 0;
    this.pas(this.mT, c);
    this.leeg = false;
    {
      let v = 0;
      const A = this.vorig.elements,
        B_ = this.schoon.elements;
      for (let i = 0; i < 16; i++) v = Math.max(v, Math.abs(A[i] - B_[i]));
      this.stil = v < 1e-4 ? Math.min(90, (this.stil || 0) + 1) : 0;
      const f = Math.min(1, this.stil / 8);
      P.uKlem.value = 1.7 + 3.3 * f;
      P.uMax.value = 22 + 60 * f;
    }
    this.vorig.copy(this.schoon);
    this.vv = (this.vv || new T.Matrix4()).multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    this.vs = [w / this.ib, h / this.ih, e[14], e[10]];
    this.hist = [c, a];
    const B = this.mB.uniforms,
      z = this.bl;
    let s = c,
      sw = b,
      sh = H;
    z.forEach((r, i) => {
      B.tC.value = s.texture;
      B.uE.value.set(1 / sw, 1 / sh, i ? 0 : 1, 0);
      this.pas(this.mB, r);
      s = r;
      sw = r.width;
      sh = r.height;
    });
    const E = this.mE.uniforms;
    E.tC.value = c.texture;
    E.tB1.value = z[1].texture;
    E.tB2.value = z[2].texture;
    E.tB3.value = z[3].texture;
    E.uUit.value.set(b, H, 1 / b, 1 / H);
    E.uN.value = this.n % 61;
    E.uK.value = this.kracht;
    this.pas(this.mE, uit);
    this.R.setRenderTarget(null);
  }
}
