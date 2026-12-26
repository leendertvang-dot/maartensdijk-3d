// Ronde balen hooi en stro in beeld: opgerolde lagen, touwen, losse sprieten en het donker eronder. Alle balen samen zijn
// een paar tekenopdrachten. Waar ze liggen zegt balen.js.
import * as T from 'three';
import { KOP, LICHT, VLAKTE } from './glsl.js';

// zo dichtbij alle sprieten en touwen, en zo dichtbij nog mooi rond; daarbuiten een simpele rol
const DICHT = 9,
  MIDDEN = 65;

/**
 * Vorm van een baal: as opzij (x), straal en breedte in meters. n = vlakken rondom, fijn = 2 met touwen, 1 met een ronde
 * rand en 0 een kale rol voor in de verte, spriet = losse halmen
 */
function vorm({ straal: R, breed: B, touw, kop }, n, fijn, spriet) {
  const P = [],
    N = [],
    U = [],
    S = [],
    I = [],
    b = B / 2,
    // doorsnede van rand naar rand: [opzij, straal]
    D = fijn
      ? [
          [-b, R - 0.075],
          [-b + 0.012, R - 0.035],
          [-b + 0.045, R - 0.008],
        ]
      : [[-b, R - 0.02]];
  if (fijn > 1) {
    // tussen de touwen bolt het hooi op
    const G = [-b + 0.045, ...touw, b - 0.045];
    for (let i = 0; i + 1 < G.length; i++) {
      if (i) D.push([G[i], R - 0.017]);
      D.push([(G[i] + G[i + 1]) / 2, R - 0.002]);
    }
  }
  if (fijn) D.push([b - 0.045, R - 0.008], [b - 0.012, R - 0.035], [b, R - 0.075]);
  else D.push([b, R - 0.02]);
  // de rol; het beeld van de zijkant gaat twee keer rond
  const m = D.length;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * 2 * Math.PI,
      c = Math.cos(a),
      s = Math.sin(a),
      // nooit helemaal rond
      krom = fijn > 1 ? 0.006 * Math.sin(a * 3 + 1) + 0.004 * Math.sin(a * 7) : 0;
    D.forEach(([x, r], j) => {
      const [x0, r0] = D[Math.max(0, j - 1)],
        [x1, r1] = D[Math.min(m - 1, j + 1)],
        l = Math.hypot(x1 - x0, r1 - r0),
        nx = -(r1 - r0) / l,
        nr = (x1 - x0) / l;
      P.push(x, (r + krom) * c, (r + krom) * s);
      N.push(nx, nr * c, nr * s);
      U.push((i / n) * 2, x / B + 0.5);
      S.push(0);
      if (i < n && j + 1 < m) {
        const k = i * m + j;
        I.push(k, k + m, k + 1, k + 1, k + m, k + m + 1);
      }
    });
  }
  // twee platte kanten, in het midden iets hol
  for (const kant of [1, -1]) {
    const ringen = fijn > 1 ? [R - 0.075, R * 0.5] : [R - (fijn ? 0.075 : 0.02)];
    const van = P.length / 3;
    ringen.forEach((r, j) => {
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * 2 * Math.PI,
          hol = fijn > 1 ? 0.02 * (1 - (r / R) ** 2) : 0;
        P.push(kant * (b - hol), r * Math.cos(a), r * Math.sin(a));
        N.push(kant, 0, 0);
        U.push((r * Math.cos(a) * kant) / kop + 0.5, (r * Math.sin(a)) / kop + 0.5);
        S.push(1);
        if (j && i < n) {
          const k = van + j * (n + 1) + i,
            q = k - n - 1;
          kant > 0 ? I.push(q, q + 1, k, k, q + 1, k + 1) : I.push(q, k, q + 1, k, k + 1, q + 1);
        }
      }
    });
    const mid = P.length / 3;
    P.push(kant * (b - (fijn > 1 ? 0.02 : 0)), 0, 0);
    N.push(kant, 0, 0);
    U.push(0.5, 0.5);
    S.push(1);
    const laatste = van + (ringen.length - 1) * (n + 1);
    for (let i = 0; i < n; i++)
      kant > 0 ? I.push(laatste + i, laatste + i + 1, mid) : I.push(laatste + i + 1, laatste + i, mid);
  }
  // losse sprieten die uit de rol steken: smalle driehoekjes, elk met een eigen tint uit het beeld
  let g = 7;
  const kans = () => (g = (g * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < spriet; i++) {
    const a = kans() * 2 * Math.PI,
      rand = kans() < 0.4,
      x = rand ? (kans() < 0.5 ? -1 : 1) * (b - kans() * 0.05) : (kans() - 0.5) * B * 0.96,
      r = R - (rand ? 0.03 + kans() * 0.03 : 0.006),
      l = 0.035 + kans() * 0.085,
      // vooral langs de rol, een beetje naar buiten
      w = (kans() - 0.5) * 2.6,
      op = 0.25 + kans() * 0.75,
      c = Math.cos(a),
      s = Math.sin(a),
      t = [Math.sin(w) + (rand ? Math.sign(x) * 0.7 : 0), -s * Math.cos(w) + c * op, c * Math.cos(w) + s * op],
      q = Math.hypot(...t),
      d = 0.0016 + kans() * 0.0016,
      zij = [Math.cos(w) * d, s * Math.sin(w) * d, -c * Math.sin(w) * d],
      o = P.length / 3,
      u = kans() * 2,
      v = 0.05 + kans() * 0.9;
    P.push(x - zij[0], r * c - zij[1], r * s - zij[2], x + zij[0], r * c + zij[1], r * s + zij[2]);
    P.push(x + (t[0] / q) * l, r * c + (t[1] / q) * l, r * s + (t[2] / q) * l);
    for (let k = 0; k < 3; k++) {
      N.push(rand ? Math.sign(x) * 0.6 : 0, c, s);
      U.push(u, v);
      S.push(2);
    }
    I.push(o, o + 1, o + 2);
  }
  return { P: new Float32Array(P), N: new Float32Array(N), U: new Float32Array(U), S: new Float32Array(S), I };
}

const KEER = `
  // punt draaien met een quaternion
  vec3 keer(vec4 q,vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
`;
const vert =
  KOP +
  KEER +
  `
    in vec3 position,normal;
    in vec2 uv;
    in float a_s;
    in vec4 i_p,i_q;
    uniform mat4 viewMatrix,projectionMatrix;
    out vec3 vP,vN;
    out vec2 vU;
    flat out float vS,vNr,vStro,vEigen;
    void main(){
      vP=keer(i_q,position)+i_p.xyz;
      vN=keer(i_q,normal);
      vU=uv;
      vS=a_s;
      // soort en nummer zitten samen in een getal
      vStro=step(.5,fract(i_p.w));
      vNr=floor(i_p.w);
      vEigen=fract(sin(dot(i_q.xz+i_q.yw,vec2(12.9898,78.233)))*43758.5);
      gl_Position=projectionMatrix*(viewMatrix*vec4(vP,1.));
    }
  `;
const frag =
  KOP +
  LICHT +
  VLAKTE +
  `
    in vec3 vP,vN;
    in vec2 vU;
    flat in float vS,vNr,vStro,vEigen;
    uniform sampler2D tZij,tPlat;
    out vec4 o;
    void main(){
      vec3 N=normalize(vN),V=normalize(uOog-vP);
      float d=distance(vP,uOog);
      vec3 a=vS>.5&&vS<1.5?texture(tPlat,vU).rgb:texture(tZij,vU,vS>1.5?3.:0.).rgb;
      float l=dot(a,vec3(.3,.6,.1));
      if(vS>1.5)a=mix(a*2.3,vec3(.42,.35,.19),.35);
      else if(d<40.){
        // reliëf uit de helderheid van de halmen
        vec3 dx=dFdx(vP),dy=dFdy(vP),r1=cross(dy,N),r2=cross(N,dx);
        float h=sqrt(l)*.034*smoothstep(40.,12.,d),det=dot(dx,r1);
        vec3 g=sign(det)*(dFdx(h)*r1+dFdy(h)*r2);
        N=normalize(abs(det)*N-g*.8);
      }
      // stro is geler en lichter dan hooi; elke baal is iets anders
      vec3 stro=l*vec3(2.05,1.42,.50)+a*vec3(.20,.16,.06);
      a=mix(a*vec3(1.08,1.04,.92),stro,vStro)*(.90+.20*vEigen);
      a*=mix(vec3(1.),vec3(.93,1.02,.90),vEigen*(1.-vStro));
      // vlekken: aan de ene kant verweerd, onderaan wat vocht
      a*=.86+.28*texture(tRuis,vP.xz*.11+vP.y*.17).g;
      float ao=(.42+.58*smoothstep(-.05,.55,vP.y+max(vN.y,0.)*.5));
      if(vS<.5)ao*=mix(1.,.80+.20*smoothstep(.0,.05,min(vU.y,1.-vU.y)),1.);
      vec4 l1,l2;
      plek(vP,l1,l2);
      // de sprieten vangen ook licht dat net langs de rand strijkt
      float nl=dot(N,uZon),zacht=max((nl+.18)/1.18,0.),zl=dot(vN,uZon)>-.18?zonvrij(vP,normalize(vN))*voerschaduw(vP+normalize(vN)*.04,.00006):0.;
      vec3 E=EZ*zacht*zl+omgevingp(N,l1,l2)*ao;
      vec3 c=a*E*PI1;
      // glans van droge halmen, sterker tegen het licht in
      vec3 H=normalize(V+uZon);
      c+=a*EZ*zl*(pow(max(dot(N,H),0.),14.)*.10+pow(max(dot(-V,uZon),0.),5.)*pow(1.-max(dot(vN,V),0.),2.)*.35);
      o=vec4(klaar(c,vP),1.-vNr/255.);
    }
  `;
const diep = [
  KOP +
    KEER +
    `in vec3 position;in vec4 i_p,i_q;uniform mat4 viewMatrix,projectionMatrix;void main(){gl_Position=projectionMatrix*(viewMatrix*vec4(keer(i_q,position)+i_p.xyz,1.));}`,
  KOP + `out vec4 o;void main(){o=vec4(1.);}`,
];
// donker onder balen en onder de wagen, waar geen hemellicht komt: een vlak dat de grond eronder vermenigvuldigt
const vlekV =
    KOP +
    `
    in vec2 position;
    in vec4 i_a,i_b;
    uniform mat4 viewMatrix,projectionMatrix;
    out vec2 vL;
    out vec3 vP;
    flat out vec4 vM;
    void main(){
      vec2 h=i_b.xy+i_b.z*1.6+.25;
      vL=position*h;
      vM=i_b;
      float c=cos(i_a.w),s=sin(i_a.w);
      vP=vec3(i_a.x+c*vL.x+s*vL.y,i_a.y+.045,i_a.z-s*vL.x+c*vL.y);
      gl_Position=projectionMatrix*(viewMatrix*vec4(vP,1.));
      gl_Position.z-=.00004*gl_Position.w;
    }
  `,
  vlekF =
    KOP +
    LICHT +
    VLAKTE +
    `
      in vec2 vL;
      in vec3 vP;
      flat in vec4 vM;
      out vec4 o;
      void main(){
        vec2 q=abs(vL)-vM.xy;
        float r=length(max(q,0.))+min(max(q.x,q.y),0.),b=vM.z,ao=1.-vM.w*smoothstep(b,-b,r);
        vec4 l1,l2;
        plek(vP,l1,l2);
        vec3 op=vec3(0.,1.,0.);
        // in de zon valt het minder op: alleen het hemellicht verdwijnt
        float zl=zonlicht(vP,op),om=omgevingp(op,l1,l2).g+.02,zo=EZ.g*uZon.y*zl,k=(om*ao+zo)/(om+zo);
        o=vec4(vec3(mix(pow(clamp(k,0.,1.),.62),1.,smoothstep(120.,240.,distance(vP,uOog)))),1.);
      }
    `;

const RUW = (v, f, U, x = {}) =>
  new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: v, fragmentShader: f, uniforms: U, ...x });

export class Baalbeeld {
  /** maat = baal uit balen.json, beeld = balen.webp, max = hoogste aantal balen */
  constructor(M, maat, beeld, max) {
    this.M = M;
    this.max = max;
    const an = Math.min(8, M.ad || 4),
      U = {
        ...M.U,
        tZij: { value: M.tex(beeld[0], { srgb: 1, an }) },
        tPlat: { value: M.tex(beeld[1], { srgb: 1, rand: 1, an }) },
      };
    const mat = RUW(vert, frag, U, { side: T.DoubleSide }),
      matD = RUW(...diep, {}, { side: T.DoubleSide }),
      vormen = [vorm(maat, 36, 2, 320), vorm(maat, 24, 1, 0), vorm(maat, 12, 0, 0)];
    this.g = new T.Group();
    M.voertuigen.add(this.g);
    this.L = vormen.map((v) => this.stel(v, mat));
    for (const l of this.L) this.g.add(l.o);
    // schaduw: wat stil ligt gaat mee in de vaste schaduwkaart, wat beweegt in die van de trekker
    this.stil = this.stel(vormen[1], matD);
    this.los = this.stel(vormen[1], matD);
    M.sch.add(this.stil.o);
    const V = new T.InstancedBufferGeometry(),
      A = (this.vA = new T.InstancedBufferAttribute(new Float32Array((max + 4) * 4), 4).setUsage(T.DynamicDrawUsage)),
      B = (this.vB = new T.InstancedBufferAttribute(new Float32Array((max + 4) * 4), 4).setUsage(T.DynamicDrawUsage));
    V.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), 2));
    V.setIndex([0, 2, 1, 0, 3, 2]);
    V.setAttribute('i_a', A);
    V.setAttribute('i_b', B);
    V.boundingSphere = new T.Sphere(new T.Vector3(), 1e4);
    this.vlek = new T.Mesh(
      V,
      RUW(vlekV, vlekF, M.U, {
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        blending: T.CustomBlending,
        blendSrc: T.ZeroFactor,
        blendDst: T.SrcColorFactor,
        // het nummer van wat eronder beweegt blijft staan
        blendSrcAlpha: T.ZeroFactor,
        blendDstAlpha: T.OneFactor,
      }),
    );
    this.vlek.frustumCulled = false;
    this.vlek.renderOrder = 7;
    this.g.add(this.vlek);
  }
  stel(v, mat) {
    const g = new T.InstancedBufferGeometry(),
      A = (d, n) => new T.BufferAttribute(d, n),
      p = new T.InstancedBufferAttribute(new Float32Array(this.max * 4), 4).setUsage(T.DynamicDrawUsage),
      q = new T.InstancedBufferAttribute(new Float32Array(this.max * 4), 4).setUsage(T.DynamicDrawUsage);
    g.setAttribute('position', A(v.P, 3));
    g.setAttribute('normal', A(v.N, 3));
    g.setAttribute('uv', A(v.U, 2));
    g.setAttribute('a_s', A(v.S, 1));
    g.setIndex(v.I);
    g.setAttribute('i_p', p);
    g.setAttribute('i_q', q);
    g.instanceCount = 0;
    g.boundingSphere = new T.Sphere(new T.Vector3(), 1e4);
    const o = new T.Mesh(g, mat);
    o.frustumCulled = false;
    o.matrixAutoUpdate = false;
    return { o, g, p, q, n: 0 };
  }
  bijL(l, b) {
    const { p, q } = b;
    l.p.setXYZW(l.n, p.x, p.y, p.z, b.nr + (b.stro ? 0.75 : 0.25));
    l.q.setXYZW(l.n, q.x, q.y, q.z, q.w);
    l.n++;
  }
  klaar(l) {
    l.g.instanceCount = l.n;
    l.o.visible = l.n > 0;
    l.p.needsUpdate = l.q.needsUpdate = true;
  }
  /** de vaste schaduwkaart opnieuw, alleen als er een baal is opgepakt of neergelegd */
  schaduw(L) {
    this.los.n = 0;
    const ligt = L.filter((b) => !b.beweegt),
      bol = new T.Sphere(new T.Vector3(), 1.5);
    // alleen de balen die in de schaduwkaart vallen, zie motor.js
    this.stil.o.userData.kies = (F) => {
      this.stil.n = 0;
      for (const b of ligt) if (F.intersectsSphere(bol.set(b.p, 1.5))) this.bijL(this.stil, b);
      this.klaar(this.stil);
    };
    this.M.schp = null;
  }
  /**
   * L = balen { p, q, nr, stro, beweegt, grond }, vlekken = donkere plekken erbij [x, y, z, kijk, halve breedte, halve
   * lengte, zachte rand, sterkte], oog = camera, f = kwaliteit
   */
  bij(L, vlekken, oog, f) {
    const { cam, kijk: om, U } = this.M,
      kx = -Math.sin(om),
      kz = -Math.cos(om),
      ver = U.uVer.value.y,
      // wat naast het beeld ligt hoeft niet mee, behalve als je naar beneden kijkt; zelfde grens als in motor.js
      h = cam.rotation.x,
      half = Math.atan(Math.tan((cam.fov * Math.PI) / 360) * cam.aspect),
      rand =
        Math.abs(h) > 0.9 || (h < -0.25 && oog.y > 12) ? -2 : Math.cos(Math.min(3.1, half + 0.24 + Math.abs(h) * 0.5));
    for (const l of this.L) l.n = 0;
    this.los.n = 0;
    let n = 0;
    for (const b of L) {
      if (b.beweegt) this.bijL(this.los, b);
      const dx = b.p.x - oog.x,
        dz = b.p.z - oog.z,
        vlak = Math.hypot(dx, dz),
        d = Math.hypot(vlak, b.p.y - oog.y);
      if (d > ver || (vlak > 5 && dx * kx + dz * kz < vlak * rand)) continue;
      this.bijL(this.L[d < DICHT * f ? 0 : d < MIDDEN * f ? 1 : 2], b);
      if (d < 240 && b.p.y - b.grond < 0.9) {
        this.vA.setXYZW(n, b.p.x, b.grond, b.p.z, b.kijk);
        this.vB.setXYZW(n++, 0.56, 0.2, 0.34, 0.85 * (1 - klem((b.p.y - b.grond - 0.63) / 0.25, 0, 1)));
      }
    }
    for (const [x, y, z, kijk, hb, hl, zacht, k] of vlekken) {
      this.vA.setXYZW(n, x, y, z, kijk);
      this.vB.setXYZW(n++, hb, hl, zacht, k);
    }
    for (const l of this.L) this.klaar(l);
    this.klaar(this.los);
    this.vlek.geometry.instanceCount = n;
    this.vlek.visible = n > 0;
    this.vA.needsUpdate = this.vB.needsUpdate = true;
  }
}
const klem = (v, a, b) => Math.max(a, Math.min(b, v));
