// Tekent de A27 met zijn afslagen: wegdek, bermen en dijken, viaducten, vangrails, lichtmasten en borden, in stukken.
import * as T from 'three';
import { KOP, LICHT, BETON as BETONVLAK } from './glsl.js';
import { JAAR } from './seizoen.js';
import { BAAN, RIT, WEG, RING, NATUUR, ONDER, KRUIS } from './rijdek.js';

const VAK = 512,
  DICHTBIJ = 750, // vangrails en masten zie je verder weg niet meer
  BERM = 1.5,
  TALUD = 1.6,
  // soorten vlak, na de soorten strook 0 tot en met 3; kaal is asfalt zonder strepen
  KAAL = 3.2,
  GRAS = 4,
  BETON = 5,
  STAAL = 6,
  HOUT = 7,
  BORD = 8;
const vert =
  KOP +
  `
    in vec3 position,a_n;
    in vec4 a_q;
    in vec2 a_k;
    uniform mat4 viewMatrix,projectionMatrix;
    out vec3 vP,vN;
    out vec4 vQ;
    out float vS;
    flat out float vK;
    void main(){
      vP=position;
      vN=a_n;
      vQ=a_q;
      vK=a_k.x;
      vS=a_k.y;
      gl_Position=projectionMatrix*(viewMatrix*vec4(position,1.));
      // het wegdek net voor het asfalt van het dorp, en een afrit net voor de rijbaan
      if(vK<3.5)gl_Position.z-=(vK>3.1?.00002:vK<.5?.00003:.00005)*gl_Position.w;
    }
  `;
const frag =
  KOP +
  LICHT +
  JAAR +
  BETONVLAK +
  `
    in vec3 vP,vN;
    in vec4 vQ;
    in float vS;
    flat in float vK;
    uniform sampler2D tBord;
    uniform sampler2DArray tLaag,tLaagN;
    out vec4 o;
    float lijn(float q,float m,float b){
      float f=fwidth(vQ.x)*.7+.004;
      return smoothstep(b+f,b-f,abs(q-m))*min(1.,b*2./f);
    }
    // deel van een streep: aan stukken van aan meter, om de per meter
    float stuk(float per,float aan){
      float d=fract(vQ.y/per),f=fwidth(vQ.y)/per,h=aan/per;
      return mix(smoothstep(h+f,h-f,abs(d-.5)*2.),h,smoothstep(.2,.6,f));
    }
    float gok(vec2 p){
      return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);
    }
    // donkere naad van een paar centimeter breed; verder weg vager in plaats van breder
    float naad(float d,float b){
      float f=fwidth(d)+.004;
      return smoothstep(b+f,b,abs(d))*min(1.,b*2.5/f);
    }
    // een rijstrook wordt in een keer gelegd: elk stuk heeft zijn eigen tint, en hier en daar is er een vak vervangen
    float gelegd(float strook,float y,float in_){
      float L=190.+160.*gok(vec2(strook,3.)),k=y/L,n=floor(k),t=.93+.14*gok(vec2(strook,n));
      t*=1.-.3*naad((k-n)*L-.1,.012);
      float c=floor(y/46.),h=gok(vec2(c,strook+9.));
      if(h>.84){
        float half_=2.5+5.*gok(vec2(c,strook+17.)),d=max(abs(y-(c+.5)*46.)-half_,abs(in_)-1.62),f=fwidth(y)+.01;
        t*=mix(1.,h>.93?.84:1.10,smoothstep(f,-f,d))*(1.-.35*naad(d,.012));
      }
      return t;
    }
    void main(){
      vec3 N=normalize(vN),V=normalize(uOog-vP);
      float af=distance(vP,uOog),q=vQ.x,b=vQ.z,glans=0.,zl=vS,spoor=0.;
      if(vK>4.5&&dot(N,V)<0.)N=-N;
      vec4 r=texture(tRuis,vP.xz*1.9),r2=texture(tRuis,vP.xz*.021);
      vec3 gras=vec3(.068,.084,.034)*(.55+.9*texture(tRuis,vP.xz*.057).r)*(.7+.6*r2.r),a;
      // van dichtbij de sprieten van het dorp
      gras*=mix(vec3(1.),texture(tLaag,vec3(vP.xz*vec2(.5,-.5),22.),LB).rgb/vec3(.100,.150,.025),smoothstep(260.,20.,af));
      gras=jaargras(echtgroen(gras),r2.r);
      if(vK<3.5){
        // open asfalt, iets lichter in de rijsporen
        vec2 u=vP.xz*vec2(.62,-.62);
        // alleen de korrel: van de vlekken in het plaatje zou je zien dat het zich herhaalt
        float korrel=dot(texture(tLaag,vec3(u,16.),LB).rgb,vec3(.33))/max(dot(textureLod(tLaag,vec3(u,16.),5.).rgb,vec3(.33)),.004),
          dicht=smoothstep(60.,6.,af);
        a=vec3(.071,.075,.078)*mix(1.,clamp(1.7*korrel-.7,.3,2.4),smoothstep(140.,12.,af))*(.93+.14*r2.g);
        vec2 nm=texture(tLaagN,vec3(u,16.),LB).rg*2.-1.;
        if(vK<.5||N.y>.6)N=normalize(N+vec3(nm.x,0.,-nm.y)*.55*dicht);
        glans=1.;
        float w;
        if(vK<.5){
          for(int i=0;i<3;i++)spoor+=smoothstep(.5,.1,abs(abs(q-2.75-3.5*float(i))-.85));
          a*=1.-.16*spoor;
          float strook=clamp(floor((q-1.)/3.5),-1.,3.),in_=q-2.75-3.5*strook;
          a*=gelegd(strook,vQ.y,in_);
          // olie en rubber midden op de rijstrook, stof op de vluchtstrook, naden naast de strepen
          a*=strook<2.5&&strook>-.5?1.-.09*smoothstep(.6,.0,abs(in_))*r2.r*1.6:1.05;
          a*=1.-.3*max(max(naad(q-4.65,.007),naad(q-8.15,.007)),naad(q-11.76,.007));
          w=max(max(lijn(q,.90,.10),lijn(q,11.6,.10)),max(lijn(q,4.5,.075),lijn(q,8.,.075))*stuk(12.,3.));
          // naast de vluchtstrook: berm
          float berm=smoothstep(14.8,15.1,q)*step(16.,b);
          a=mix(a,gras,berm);
          glans-=berm;
        } else if(vK<1.5){
          spoor=smoothstep(.5,.1,abs(abs(q-b*.5)-.85));
          a*=1.-.16*spoor;
          // langs de rijbaan blokken, daarna een gewone kantstreep
          w=max(lijn(q,b-.45,.10),vQ.w>.5?lijn(q,.45,.14)*stuk(6.,3.):lijn(q,.45,.10));
        } else if(vK<2.5)w=max(max(lijn(q,.45,.08),lijn(q,b-.45,.08)),max(lijn(q,b*.5-.14,.06),lijn(q,b*.5+.14,.06)*stuk(6.,4.)));
        else if(vK>3.1)w=0.;
        else w=max(lijn(q,.4,.08),lijn(q,b-.4,.08))*stuk(1.5,.9);
        // op de toppen van de steentjes slijt de verf het eerst
        a=mix(a,vec3(.62,.62,.60)*(.86+.14*korrel),w*mix(.9,.9*smoothstep(.35,1.,korrel+.45*r.r),dicht));
      } else if(vK<4.5)a=gras;
      else if(vK<5.5){
        a=vec3(.30,.29,.27);
        a*=vQ.w>1.5?betonmuur(vQ.x,vQ.y,vQ.z):vQ.w>.5?liggers(vQ.xy):.80+.40*texture(tRuis,vec2(vQ.y*.07,vP.y*.13)).r;
      }
      else if(vK<6.5)a=vec3(.30,.32,.33);
      else if(vK<7.5)a=vec3(.13,.085,.05)*(.75+.5*texture(tRuis,vec2(vQ.y*.9,vP.y*.1)).g);
      else{
        a=texture(tBord,vQ.xy).rgb;
        a*=a;
      }
      if(uJaar.y+uJaar.z>0.&&vK<7.5){
        // op de rijstroken wordt gestrooid en gereden: sneeuw ligt vooral op de vluchtstrook
        float weg=vK<3.5?clamp(glans,0.,1.):0.,rij=vK<.5?smoothstep(12.6,11.4,q)*smoothstep(.3,1.1,q):.6;
        if(vK<4.5&&N.y>.4)a=bladval(a,vP.xz,af,mix(.16,.05*(1.-.8*rij),weg));
        // onder een viaduct valt niets
        float s=sneeuwdek(vP,N,mix(1.,.38*(1.-.7*rij)*(1.-.8*spoor),weg))*smoothstep(.2,.7,vS);
        a=mix(a,SNEEUW,s);
        glans*=1.-s;
      }
      float ao=vK<4.5?1.:.55+.45*smoothstep(-1.,1.,N.y);
      vec3 E=EZ*max(dot(N,uZon),0.)*zl*voerschaduw(vP,0.)+omgeving(N)*ao*(.35+.65*zl)*voerao(vec3(vP.x,min(vP.y,0.),vP.z));
      if(vK>7.5)E=max(E,vec3(1.6)); // borden weerkaatsen het licht van de koplampen
      vec3 c=a*(E+kunstlicht(vP,N))*PI1+EZ*pow(max(normalize(V+uZon).y,0.),24.)*.035*glans*zl;
      if(uRegen>0.&&vK<4.5&&N.y>.6){
        // door open asfalt loopt het water weg: geen plassen, wel een donkere weg die ver vooruit glimt
        c*=1.-uRegen*(.24+.18*glans);
        vec3 R=reflect(-V,N);
        c=mix(c,lin(lucht(vec3(R.x,max(R.y,.35),R.z),3.5))*.8,(.02+.98*pow(1.-max(dot(V,N),0.),5.))*uRegen*glans*(.16+.30*r2.r));
      }
      o=vec4(klaar(c,vP),1.);
    }
  `;

/** punten en driehoeken van een vak */
class Stuk {
  constructor() {
    Object.assign(this, { P: [], N: [], Q: [], K: [], I: [] });
  }
  /** vlak met vier hoeken op rij; Q = per hoek vier getallen voor de tekening, zon = 1 of per hoek een getal */
  vlak(H, n, soort, Q, zon = 1) {
    const k = this.P.length / 3;
    H.forEach((p, i) => {
      this.P.push(...p);
      this.N.push(...n);
      this.Q.push(...(Q?.[i] || [0, p[0] + p[2], 0, 0]));
      this.K.push(soort, zon[i] ?? zon);
    });
    this.I.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  /** rechtopstaande balk van p naar q, vierkant */
  balk(p, q, d, soort) {
    const v = new T.Vector3(q[0] - p[0], q[1] - p[1], q[2] - p[2]).normalize(),
      a = new T.Vector3(0, 1, 0);
    if (Math.abs(v.y) > 0.9) a.set(1, 0, 0);
    a.cross(v).normalize();
    const b = new T.Vector3().crossVectors(v, a),
      hoek = (c, s, t) => c.map((w, i) => w + ((s * a.getComponent(i) + t * b.getComponent(i)) * d) / 2);
    for (const [s0, t0, s1, t1] of [
      [1, 1, 1, -1],
      [1, -1, -1, -1],
      [-1, -1, -1, 1],
      [-1, 1, 1, 1],
    ])
      this.vlak(
        [hoek(p, s0, t0), hoek(q, s0, t0), hoek(q, s1, t1), hoek(p, s1, t1)],
        [0, 1, 2].map((i) => ((s0 + s1) * a.getComponent(i) + (t0 + t1) * b.getComponent(i)) / 2),
        soort,
      );
  }
  maak() {
    const g = new T.BufferGeometry(),
      zet = (naam, A, n) => g.setAttribute(naam, new T.BufferAttribute(new Float32Array(A), n));
    zet('position', this.P, 3);
    zet('a_n', this.N, 3);
    zet('a_q', this.Q, 4);
    zet('a_k', this.K, 2);
    g.setIndex(this.I);
    g.computeBoundingSphere();
    return g;
  }
}

export class RijdekBeeld {
  /** zon = richting naar de zon toe */
  constructor(M, dek, richting) {
    this.M = M;
    this.licht = [richting.x / richting.y, richting.z / richting.y].map((v) => v * 5.5);
    this.dek = dek;
    this.g = new T.Group();
    M.voertuigen.add(this.g);
    this.vakken = new Map();
    for (const q of dek.S) this.strook(q);
    this.masten();
    this.borden();
    const mat = new T.RawShaderMaterial({
      glslVersion: T.GLSL3,
      uniforms: { ...M.U, tBord: { value: this.bordbeeld() } },
      side: T.DoubleSide,
      vertexShader: vert,
      fragmentShader: frag,
    });
    this.L = [];
    for (const paar of this.vakken.values())
      paar.forEach((s, fijn) => {
        if (!s.I.length) return;
        const o = new T.Mesh(s.maak(), mat);
        o.matrixAutoUpdate = false;
        o.renderOrder = 5;
        this.g.add(o);
        this.L.push({ o, fijn, bol: o.geometry.boundingSphere });
      });
    this.vakken = null;
  }
  /** voor het tekenen: details alleen dichtbij, en vanaf de grond ook het wegdek niet tot de horizon */
  bij(oog) {
    for (const { o, fijn, bol } of this.L)
      o.visible = fijn
        ? Math.hypot(bol.center.x - oog.x, oog.y, bol.center.z - oog.z) < DICHTBIJ
        : !this.M.blik.teVer(bol.center.x, bol.center.z, bol.radius);
  }
  vak(x, z) {
    const k = `${Math.floor(x / VAK)},${Math.floor(z / VAK)}`;
    if (!this.vakken.has(k)) this.vakken.set(k, [new Stuk(), new Stuk()]);
    return this.vakken.get(k);
  }
  /** hoeveel zon er op dit punt van een weg valt: 0 onder een viaduct */
  zon(q, x, z, y) {
    const boven = (X, Z) => this.dek.bij(X, Z).some((p) => p.q !== q && p.d <= p.b && p.y > y + 3 && !p.uit);
    return boven(x + this.licht[0], z + this.licht[1]) ? 0.1 : boven(x, z) ? 0.6 : 1;
  }
  strook(q) {
    const { dek } = this,
      n = q.P.length,
      dicht = q.s === RING,
      // per punt de richting naar rechts
      R = q.P.map((_, i) => {
        const a = q.P[i > 0 ? i - 1 : dicht ? n - 2 : 0],
          b = q.P[i < n - 1 ? i + 1 : dicht ? 1 : n - 1],
          l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
      }),
      naast = (i, o, y) => [q.P[i][0] + R[i][0] * o, y, q.P[i][1] + R[i][1] * o],
      soort = q.s <= RING ? q.s : q.s === NATUUR ? GRAS : q.s === KRUIS ? KAAL : WEG,
      hoog = q.s === BAAN ? 0.045 : q.s === RIT ? 0.05 : q.s === KRUIS ? 0.03 : 0.04,
      zonnig = q.P.map((p) => (q.s === BAAN || q.s === ONDER ? this.zon(q, p[0], p[1], p[2]) : 1)),
      ander = q.s === BAAN && dek.banen.find((b) => b !== q);
    for (let i = 0; i + 1 < n; i++) {
      const j = i + 1,
        [ax, az, ay, ab] = q.P[i],
        [bx, bz, by, bb] = q.P[j],
        mx = (ax + bx) / 2,
        mz = (az + bz) / 2,
        s = (q.L[i] + q.L[j]) / 2,
        [grof, fijn] = this.vak(mx, mz),
        brug = q.b.some(([a, b]) => s > a && s < b),
        langs = q.s === RIT && dek.bij(mx, mz).some((p) => p.q.s === BAAN && p.d < 9) ? 1 : 0;
      grof.vlak(
        [naast(i, -ab, ay + hoog), naast(i, ab, ay + hoog), naast(j, bb, by + hoog), naast(j, -bb, by + hoog)],
        [0, 1, 0],
        soort,
        [
          [0, q.L[i], 2 * ab, langs],
          [2 * ab, q.L[i], 2 * ab, langs],
          [2 * bb, q.L[j], 2 * bb, langs],
          [0, q.L[j], 2 * bb, langs],
        ],
        [zonnig[i], zonnig[i], zonnig[j], zonnig[j]],
      );
      if (q.s === ONDER || dek.dorp(mx, mz)) continue;
      if (brug) this.brug(q, i, naast, grof);
      for (const k of [-1, 1]) {
        const weg = [(R[i][0] + R[j][0]) / 2, (R[i][1] + R[j][1]) / 2];
        if (!brug && !(ander && k < 0)) {
          // vlakke berm en dan het talud, tot net onder het land
          const E = [ay, by].map((y) => Math.max(0.05, y)),
            B = [ab, bb],
            t = (e, m) => B[m] + BERM + e * TALUD;
          grof.vlak(
            [
              naast(i, k * ab, ay),
              naast(j, k * bb, by),
              naast(j, k * (bb + BERM), by - 0.12),
              naast(i, k * (ab + BERM), ay - 0.12),
            ],
            [0, 1, 0],
            GRAS,
          );
          grof.vlak(
            [
              naast(i, k * (ab + BERM), ay - 0.12),
              naast(j, k * (bb + BERM), by - 0.12),
              naast(j, k * t(E[1], 1), -0.12),
              naast(i, k * t(E[0], 0), -0.12),
            ],
            [weg[0] * k * 0.53, 0.85, weg[1] * k * 0.53],
            GRAS,
          );
        }
        if (q.rail[k > 0 ? 1 : 0][i] && !(dicht && k > 0)) this.rail(q, i, k, naast, fijn);
      }
      // middenberm: van deze baan naar de overkant, een keer
      if (ander && ander.nr > q.nr) {
        const over = (x, z, y) => {
            const p = dek.bij(x, z).find((e) => e.q === ander);
            if (!p) return [x, y, z];
            const [X, Z, , Y] = dek.plek(ander, p.s, -p.b);
            return [X, Y - 0.02, Z];
          },
          a = naast(i, -ab, ay),
          b = naast(j, -bb, by);
        grof.vlak([a, b, over(b[0], b[2], by), over(a[0], a[2], ay)], [0, 1, 0], brug ? BETON : GRAS);
      }
    }
    // kopse kant van een weg die ophoudt: hekken
    if (q.s === WEG)
      for (const [i, u] of [
        [0, -1],
        [n - 1, 1],
      ])
        if (
          q.P[i][2] > 1 &&
          !dek.bij(q.P[i][0] - R[i][1] * -u * 2, q.P[i][1] + R[i][0] * -u * 2).some((p) => p.q !== q && p.d < p.b)
        ) {
          const [, f] = this.vak(q.P[i][0], q.P[i][1]),
            y = q.P[i][2],
            b = q.P[i][3];
          for (const h of [0.45, 0.95]) f.balk(naast(i, -b, y + h), naast(i, b, y + h), 0.22, HOUT);
          for (let o = -b; o <= b; o += 2.5) f.balk(naast(i, o, y - 0.1), naast(i, o, y + 1.15), 0.14, HOUT);
        }
  }
  brug(q, i, naast, st) {
    const j = i + 1,
      [, , ay, ab] = q.P[i],
      [, , by, bb] = q.P[j],
      D = 1.05;
    for (const k of [-1, 1]) {
      const a = naast(i, k * (ab + 0.5), 0),
        b = naast(j, k * (bb + 0.5), 0),
        l = Math.hypot(b[0] - a[0], b[2] - a[2]),
        n = [(-(b[2] - a[2]) / l) * k, 0, ((b[0] - a[0]) / l) * k];
      st.vlak(
        [
          [a[0], ay - D, a[2]],
          [b[0], by - D, b[2]],
          [b[0], by + 0.22, b[2]],
          [a[0], ay + 0.22, a[2]],
        ],
        n,
        BETON,
      );
      st.vlak(
        [
          naast(i, k * ab, ay + 0.22),
          naast(j, k * bb, by + 0.22),
          naast(j, k * (bb + 0.5), by + 0.22),
          naast(i, k * (ab + 0.5), ay + 0.22),
        ],
        [0, 1, 0],
        BETON,
      );
    }
    st.vlak(
      [
        naast(i, -ab - 0.5, ay - D),
        naast(i, ab + 0.5, ay - D),
        naast(j, bb + 0.5, by - D),
        naast(j, -bb - 0.5, by - D),
      ],
      [0, -1, 0],
      BETON,
      [
        [-ab - 0.5, q.L[i], 0, 1],
        [ab + 0.5, q.L[i], 0, 1],
        [bb + 0.5, q.L[j], 0, 1],
        [-bb - 0.5, q.L[j], 0, 1],
      ],
      0.3,
    );
    // landhoofd aan elke kant en een rij pijlers in het midden
    const in_ = (s) => q.b.some(([a, b]) => s > a && s < b),
      m = (k) => (q.L[k] + q.L[k + 1]) / 2;
    for (const [k, vorige] of [
      [i, i - 1],
      [j, j],
    ])
      if (vorige < 0 || vorige >= q.P.length - 1 || !in_(m(vorige))) {
        const y = q.P[k][2] - D,
          b = q.P[k][3] + 0.5 + BERM;
        const r = naast(k, 1, 0),
          l = naast(k, 0, 0);
        st.vlak(
          [naast(k, -b, -0.1), naast(k, b, -0.1), naast(k, b, y + D - 0.1), naast(k, -b, y + D - 0.1)],
          [r[2] - l[2], 0, l[0] - r[0]],
          BETON,
          [
            [-b, -0.1, y, 2],
            [b, -0.1, y, 2],
            [b, y + D - 0.1, y, 2],
            [-b, y + D - 0.1, y, 2],
          ],
          0.4,
        );
      }
    for (const [a, b] of q.b) {
      const mid = (a + b) / 2;
      if (q.L[i] > mid || q.L[j] <= mid || b - a < 40) continue;
      const t = (mid - q.L[i]) / (q.L[j] - q.L[i]),
        y = ay + (by - ay) * t - D;
      for (let o = -ab + 1.5; o <= ab - 1; o += Math.max(3, (ab * 2 - 3) / 6)) {
        const p = naast(i, o, -0.1),
          r = naast(j, o, -0.1),
          v = [p[0] + (r[0] - p[0]) * t, -0.1, p[2] + (r[2] - p[2]) * t];
        st.balk(v, [v[0], y, v[2]], 0.9, BETON);
      }
    }
  }
  rail(q, i, k, naast, st) {
    const j = i + 1,
      [, , ay, ab] = q.P[i],
      [, , by, bb] = q.P[j],
      hout = q.s === NATUUR,
      o = 0.35,
      a = naast(i, k * (ab + o), ay),
      b = naast(j, k * (bb + o), by),
      l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1,
      n = [(b[2] - a[2]) / l, 0, -(b[0] - a[0]) / l],
      om = (p, h, e = 0) => [p[0] + n[0] * e, p[1] + h, p[2] + n[2] * e];
    if (hout) {
      st.vlak([om(a, 0), om(b, 0), om(b, 1.9), om(a, 1.9)], n, HOUT);
      return;
    }
    // twee golven met een vouw in het midden
    st.vlak(
      [om(a, 0.44, -0.04), om(b, 0.44, -0.04), om(b, 0.6, 0.05), om(a, 0.6, 0.05)],
      [n[0] * 0.9, -0.42, n[2] * 0.9],
      STAAL,
    );
    st.vlak(
      [om(a, 0.6, 0.05), om(b, 0.6, 0.05), om(b, 0.76, -0.04), om(a, 0.76, -0.04)],
      [n[0] * 0.9, 0.42, n[2] * 0.9],
      STAAL,
    );
    for (const t of [0, 0.5]) {
      const p = a.map((v, m) => v + (b[m] - v) * t),
        x = ((b[0] - a[0]) / l) * 0.05,
        z = ((b[2] - a[2]) / l) * 0.05;
      st.vlak(
        [
          [p[0] - x, p[1] - 0.2, p[2] - z],
          [p[0] + x, p[1] - 0.2, p[2] + z],
          [p[0] + x, p[1] + 0.7, p[2] + z],
          [p[0] - x, p[1] + 0.7, p[2] - z],
        ],
        n,
        STAAL,
      );
    }
  }
  /** dubbele lichtmasten in de middenberm rond afslag Bilthoven, zoals bij het dorp */
  masten() {
    const { dek } = this,
      q = dek.banen[0];
    for (let s = 40; s < q.lang; s += 72) {
      const [x, z, kijk, y] = dek.plek(q, s, 0),
        p = dek.bij(x, z).find((e) => e.q === q);
      if (dek.dorp(x, z) || -z > -700 || -z < -2500 || dek.brug(p) || this.zon(q, x, z, y) < 1) continue;
      const [ax, az] = dek.plek(q, s, -p.b),
        over = dek.bij(ax, az).find((e) => e.q !== q && e.q.s === BAAN);
      if (!over) continue;
      const [bx, bz] = dek.plek(over.q, over.s, -over.b),
        mx = (ax + bx) / 2,
        mz = (az + bz) / 2,
        c = Math.cos(kijk),
        d = Math.sin(kijk),
        [, st] = this.vak(mx, mz);
      st.balk([mx, y - 0.4, mz], [mx, y + 5, mz], 0.2, STAAL);
      st.balk([mx, y + 5, mz], [mx, y + 12, mz], 0.13, STAAL);
      for (const k of [-1, 1]) st.balk([mx, y + 11.8, mz], [mx + c * 2.2 * k, y + 12.1, mz - d * 2.2 * k], 0.12, STAAL);
    }
  }
  /** wegwijzers voor elke afslag: twee keer vooraf en een keer waar de uitvoegstrook begint */
  borden() {
    const { dek } = this;
    for (const r of dek.S.filter((q) => q.s === RIT && !q.op)) {
      const q = dek.banen[r.baan],
        p = dek.bij(r.P[0][0], r.P[0][1]).find((e) => e.q === q);
      for (const [n, eerder] of [1200, 600, -20].entries())
        this.portaal(q, p.s - eerder, (r.n === '33' ? 3 : 0) + n, r.baan);
    }
  }
  portaal(q, s, nr, baan) {
    if (s < 60 || s > q.lang - 60) return;
    const { dek } = this,
      [x, z, kijk, y] = dek.plek(q, s, 0);
    if (dek.dorp(x, z)) return;
    const [, st] = this.vak(x, z),
      c = Math.cos(kijk),
      d = Math.sin(kijk),
      om = (o, h, voor = 0) => [x + c * o - d * voor, y + h, z - d * o - c * voor],
      rechts = nr % 3 === 2 ? 11.8 : 8.9;
    for (const o of [-8.2, rechts]) st.balk(om(o, -0.6), om(o, 9), 0.34, STAAL);
    for (const h of [5.9, 8.9]) st.balk(om(-8.2, h), om(rechts, h), 0.2, STAAL);
    for (let o = -8.2, i = 0; o < rechts - 1.5; o += 1.9, i++)
      st.balk(om(o, i % 2 ? 5.9 : 8.9), om(o + 1.9, i % 2 ? 8.9 : 5.9), 0.09, STAAL);
    // links rechtdoor, rechts de afslag; je leest ze als je eraan komt
    const n = [d, 0, c];
    for (const [m, U, W] of [
      [-3.4, 0.5, baan / 6],
      [rechts - 4.6, 0, nr / 6],
    ]) {
      const b = 3.4;
      st.vlak(
        [om(m - b, 5.9, -0.3), om(m + b, 5.9, -0.3), om(m + b, 8.9, -0.3), om(m - b, 8.9, -0.3)],
        n,
        BORD,
        [
          [U, W + 1 / 6],
          [U + 0.5, W + 1 / 6],
          [U + 0.5, W],
          [U, W],
        ].map((e) => [...e, 0, 0]),
      );
    }
  }
  /** links zes afslagborden, rechts twee borden voor rechtdoor */
  bordbeeld() {
    const B = 512,
      H = 226,
      doek = document.createElement('canvas'),
      c = doek.getContext('2d');
    doek.width = B * 2;
    doek.height = H * 6;
    const bord = (x, y) => {
      c.fillStyle = '#0b3f94';
      c.fillRect(x, y, B, H);
      c.strokeStyle = c.fillStyle = '#fff';
      c.lineWidth = 6;
      c.beginPath();
      c.roundRect(x + 9, y + 9, B - 18, H - 18, 16);
      c.stroke();
    };
    c.fillRect(0, 0, doek.width, doek.height);
    [
      ['32', 'Bilthoven', 'Maartensdijk'],
      ['33', 'Hilversum', ''],
    ].forEach(([nr, naam, ook], g) =>
      ['1200 m', '600 m', ''].forEach((ver, i) => {
        const y = (g * 3 + i) * H;
        bord(0, y);
        c.textAlign = 'left';
        c.font = '600 50px Arial, sans-serif';
        c.fillText(naam, 34, y + 74);
        c.fillText(ook, 34, y + 136);
        c.strokeStyle = '#fff';
        c.lineWidth = 4;
        c.strokeRect(34, y + 156, 104, 50);
        c.font = '700 40px Arial, sans-serif';
        c.fillText(nr, 62, y + 196);
        if (ver) c.fillText(ver, 170, y + 196);
        // pijl schuin omhoog
        c.lineWidth = 15;
        c.beginPath();
        c.moveTo(400, y + 190);
        c.lineTo(400, y + 140);
        c.lineTo(462, y + 78);
        c.moveTo(416, y + 72);
        c.lineTo(468, y + 72);
        c.lineTo(468, y + 124);
        c.stroke();
      }),
    );
    for (const [i, namen] of [
      ['Utrecht', 'Breda'],
      ['Hilversum', 'Almere'],
    ].entries()) {
      const y = i * H;
      bord(B, y);
      c.font = '600 50px Arial, sans-serif';
      c.fillText(namen[0], B + 34, y + 74);
      c.fillText(namen[1], B + 34, y + 136);
      c.fillStyle = '#b3121d';
      c.fillRect(B + 34, y + 156, 104, 50);
      c.fillStyle = '#fff';
      c.font = '700 38px Arial, sans-serif';
      c.fillText('A27', B + 46, y + 195);
      c.lineWidth = 15;
      c.beginPath();
      c.moveTo(B + 430, y + 190);
      c.lineTo(B + 430, y + 70);
      c.moveTo(B + 394, y + 104);
      c.lineTo(B + 430, y + 66);
      c.lineTo(B + 466, y + 104);
      c.stroke();
    }
    const t = new T.CanvasTexture(doek);
    t.flipY = false;
    t.anisotropy = 8;
    return t;
  }
}
