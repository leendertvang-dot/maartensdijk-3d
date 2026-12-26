// De wandelaars en hun honden in beeld. Elk lichaamsdeel is een tekenopdracht voor iedereen samen; de houding wordt per beeld
// uitgerekend uit hoe ver iemand liep. Waar ze lopen zegt wandelaars.js, de vormen komen uit bouw/mensen.py.
import * as T from 'three';
import { KOP, LICHT, VLAKTE } from './glsl.js';
import { grof, stofNr } from './voertuig.js';
import { Schaduwen } from './verkeer.js';

const FIJN = 13, // zo dichtbij alle details
  MIDDEN = 40, // daarna nog maar een grove vorm
  VER = 125,
  PAS = 4.45, // zoveel verder is de stap na een meter lopen, in radialen
  SCHEEN = 0.48, // van knie tot zool
  // kleuren, lineair; wie wat draagt staat in kleed()
  JAS = [
    [0.035, 0.05, 0.085],
    [0.16, 0.145, 0.12],
    [0.028, 0.03, 0.032],
    [0.2, 0.035, 0.03],
    [0.06, 0.085, 0.05],
    [0.32, 0.29, 0.24],
    [0.05, 0.12, 0.19],
    [0.27, 0.17, 0.045],
    [0.13, 0.05, 0.085],
    [0.1, 0.105, 0.11],
  ],
  BROEK = [
    [0.03, 0.045, 0.085],
    [0.024, 0.025, 0.028],
    [0.07, 0.095, 0.14],
    [0.17, 0.135, 0.09],
    [0.05, 0.05, 0.052],
  ],
  HAAR = [
    [0.035, 0.02, 0.012],
    [0.13, 0.075, 0.032],
    [0.34, 0.33, 0.31],
    [0.012, 0.01, 0.009],
    [0.25, 0.17, 0.075],
  ],
  HUID = [
    [0.5, 0.29, 0.2],
    [0.42, 0.225, 0.145],
    [0.2, 0.095, 0.052],
    [0.56, 0.35, 0.26],
  ],
  VACHT = [
    [0.3, 0.185, 0.085],
    [0.016, 0.014, 0.013],
    [0.13, 0.062, 0.028],
  ],
  KLEUREN = [...JAS, ...BROEK, ...HAAR, ...HUID, ...VACHT],
  VAN = { jas: 0, broek: 10, haar: 15, huid: 20, vacht: 24 };

const nr = (s) => stofNr(s);
const vert =
  KOP +
  `
    in vec4 a_p,a_n,a_m;
    in vec4 i_0,i_1,i_2,i_k;
    uniform mat4 viewMatrix,projectionMatrix;
    uniform vec3 uKl[${KLEUREN.length}];
    out vec3 vP,vN,vL,vK;
    out float vA;
    flat out float vS,vVacht;
    void main(){
      vL=a_p.xyz*.00025;
      vec4 p=vec4(vL,1.);
      vP=vec3(dot(i_0,p),dot(i_1,p),dot(i_2,p));
      vN=vec3(dot(i_0.xyz,a_n.xyz),dot(i_1.xyz,a_n.xyz),dot(i_2.xyz,a_n.xyz));
      vA=max(a_n.w,0.);
      vS=a_m.x;
      vVacht=step(${VAN.vacht - 0.5},i_k.z);
      int s=int(a_m.x+.5);
      vK=s==${nr('jas')}?uKl[int(i_k.x)]:s==${nr('broek')}?uKl[int(i_k.y)]:s==${nr('haar')}?uKl[int(i_k.z)]:
         s==${nr('huid')}?uKl[int(i_k.w)]:s==${nr('muts')}?uKl[int(fract(i_k.x)*100.+.5)]:s==${nr('leer')}?vec3(.045,.03,.021):
         s==${nr('veer')}?vec3(.55,.54,.51):s==${nr('borst')}?vec3(.24,.085,.065):vec3(.014);
      gl_Position=projectionMatrix*(viewMatrix*vec4(vP,1.));
    }
  `;
const frag =
  KOP +
  LICHT +
  VLAKTE +
  `
    in vec3 vP,vN,vL,vK;
    in float vA;
    flat in float vS,vVacht;
    out vec4 o;
    void main(){
      vec3 N=normalize(vN),V=normalize(uOog-vP),a=vK;
      int s=int(vS+.5);
      float d=distance(vP,uOog);
      bool stof=s==${nr('jas')}||s==${nr('broek')}||s==${nr('muts')},huid=s==${nr('huid')},haar=s==${nr('haar')};
      if(d<26.){
        // weefsel, haren en een beetje kleur in de huid
        vec4 r=texture(tRuis,vec2(vL.x+vL.z,vL.y)*(haar?vec2(9.,1.3):vec2(2.6))),q=texture(tRuis,vL.xy*7.+vL.z*5.);
        a*=stof?.80+.26*r.r+.16*q.g:haar?.55+.95*r.g:.92+.16*r.b;
        if(stof)N=normalize(N+(vec3(r.g,r.b,q.r)-.5)*.20);
      }
      vec4 l1,l2;
      plek(vP,l1,l2);
      float nl=dot(N,uZon),
            // stof en huid laten het licht iets om de rand lopen
            zacht=huid?max((nl+.22)/1.22,0.):stof?max((nl+.12)/1.12,0.):max(nl,0.),
            zl=nl>-.22?zonvrij(vP,normalize(vN))*voerschaduw(vP+normalize(vN)*.04,.00006):0.;
      vec3 c=a*(EZ*zacht*zl+omgevingp(N,l1,l2)*(.35+.65*vA))*PI1;
      if(huid)c+=a*vec3(1.,.32,.18)*EZ*zl*PI1*.16*smoothstep(-.25,.1,nl)*smoothstep(.45,.0,nl);
      vec3 H=normalize(V+uZon);
      float nh=max(dot(N,H),0.),rand=pow(1.-max(dot(N,V),0.),4.);
      c+=EZ*zl*max(nl,0.)*PI1*(haar?mix(pow(nh,26.)*.10,pow(nh,9.)*.012,vVacht):huid?pow(nh,22.)*.045:stof?0.:pow(nh,40.)*.12);
      // pluis van stof tegen het licht
      c+=a*omgevingp(N,l1,l2)*PI1*rand*(stof?.45:.15);
      // 19: beweegt op zichzelf, zie beeld.js
      o=vec4(klaar(c,vP),1.-19./255.);
    }
  `;

const O = new T.Object3D(),
  M4 = () => new T.Matrix4(),
  Q = new T.Quaternion(),
  E = new T.Euler(0, 0, 0, 'YXZ'),
  P = new T.Vector3(),
  EEN = new T.Vector3(1, 1, 1);
/** kind = ouder * verschuiving [x vooruit, y links, z omhoog] * draaiing */
function gewricht(uit, ouder, [x, y, z], a = 0, om = 0, c = 0) {
  return uit.compose(P.set(-y, z, -x), Q.setFromEuler(E.set(a, om, c)), EEN).premultiply(ouder);
}

export class Wandelbeeld {
  /** W = Wandelaars, model = mensen.bin */
  constructor(M, W, model) {
    Object.assign(this, { M, W, model });
    this.G = [...W.G, ...(W.wacht || [])]; // wie loopt, en wie op het perron staat
    const mensen = this.G.reduce((n, g) => n + g.L.length, 0),
      honden = W.G.filter((g) => g.hond).length;
    this.g = new T.Group();
    this.mat = new T.RawShaderMaterial({
      glslVersion: T.GLSL3,
      vertexShader: vert,
      fragmentShader: frag,
      uniforms: { ...M.U, uKl: { value: KLEUREN.map((k) => new T.Vector3(...k)) } },
    });
    this.delen = {};
    for (const n in model.delen) {
      const veel = /^hond|staart/.test(n)
        ? honden
        : n === 'poot'
          ? honden * 4
          : /romp|hoofd|tas/.test(n)
            ? mensen
            : mensen * 2;
      if (veel) this.delen[n] = this.netten(model.delen[n]).map((g) => this.stel(g, veel));
    }
    // de riem: een dun staafje tussen hand en halsband
    if (honden) {
      const c = new T.CylinderGeometry(0.0045, 0.0045, 1, 5, 1, true).translate(0, 0.5, 0),
        n = c.getAttribute('position').count,
        g = new T.BufferGeometry(),
        keer = (A, k, w) =>
          Float32Array.from({ length: n * 4 }, (_, i) => (i % 4 < 3 ? A[(i >> 2) * 3 + (i % 4)] * k : w));
      g.setAttribute('a_p', new T.BufferAttribute(keer(c.getAttribute('position').array, 4000, 0), 4));
      g.setAttribute('a_n', new T.BufferAttribute(keer(c.getAttribute('normal').array, 1, 0.8), 4));
      g.setAttribute('a_m', new T.BufferAttribute(new Float32Array(n * 4).fill(nr('kunststof')), 4));
      g.setIndex(c.index);
      this.delen.riem = [this.stel(g, honden)];
    }
    this.schaduw = new Schaduwen(M, mensen + honden);
    this.g.add(this.schaduw.o);
    M.voertuigen.add(this.g);
    this.R = Array.from({ length: 8 }, M4);
    for (const g of this.G) g.L.forEach((p) => (p.kleren = this.kleed(p.nr)));
    W.G.filter((g) => g.hond).forEach(
      (g, i) => (g.hond.k = [VAN.jas, VAN.broek, VAN.vacht + (i % VACHT.length), VAN.huid]),
    );
  }
  /** wie draagt wat; elk nummer heeft vaste kleren */
  kleed(i) {
    const k = (n, stap) => (i * stap + (i >> 2)) % n,
      hoofd = [0, 1, 0, 2, 1][i % 5],
      jas = k(JAS.length, 7);
    return {
      romp: [1, 0, 2, 1][(i * 3 + (i >> 2)) % 4],
      hoofd,
      maat: 0.93 + ((i * 37) % 11) * 0.011 - (hoofd === 1 ? 0.035 : 0),
      // de kleur van de muts en de tas zit achter de komma
      k: [
        jas + ((jas + 3) % JAS.length) / 100,
        VAN.broek + k(BROEK.length, 3),
        VAN.haar + k(HAAR.length, 2),
        VAN.huid + [0, 3, 1, 0, 2, 3, 0][i % 7],
      ],
    };
  }
  stel(van, n) {
    const g = new T.InstancedBufferGeometry();
    for (const a of ['a_p', 'a_n', 'a_m']) g.setAttribute(a, van.getAttribute(a));
    g.setIndex(van.index);
    const A = ['i_0', 'i_1', 'i_2', 'i_k'].map((naam) => {
      const a = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(T.DynamicDrawUsage);
      g.setAttribute(naam, a);
      return a;
    });
    g.instanceCount = 0;
    g.boundingSphere = new T.Sphere(new T.Vector3(), 1e4);
    const o = new T.Mesh(g, this.mat);
    o.frustumCulled = false;
    o.matrixAutoUpdate = false;
    this.g.add(o);
    return { o, g, A, n: 0 };
  }
  /** drie netten: van dichtbij, vanaf de overkant en van ver */
  netten(g) {
    const midden = grof(g, 0.06);
    return [g, midden, grof(midden, 0.11)];
  }
  bijD(naam, lod, m, k) {
    const D = this.delen[naam],
      d = D[Math.min(lod, D.length - 1)],
      e = m.elements,
      i = d.n++;
    d.A[0].setXYZW(i, e[0], e[4], e[8], e[12]);
    d.A[1].setXYZW(i, e[1], e[5], e[9], e[13]);
    d.A[2].setXYZW(i, e[2], e[6], e[10], e[14]);
    d.A[3].setXYZW(i, ...k);
  }
  /** iemand die loopt of stilstaat; geeft de plek van zijn rechterhand */
  mens(p, lod, hond, tijd) {
    const { model: m, R } = this,
      { k, romp, hoofd, maat } = p.kleren,
      gaat = klem(p.v / 0.9, 0, 1),
      f = (p.loop * PAS) / maat,
      uit = 0.4 * klem(p.v / 1.25, 0, 1.25),
      adem = Math.sin(tijd * 1.7 + p.nr * 2),
      been = [1, -1].map((s) => {
        const w = f + (s > 0 ? Math.PI : 0),
          c = Math.max(0, Math.cos(w));
        // het standbeen blijft bijna recht, het andere buigt terwijl het naar voren komt
        return {
          s,
          a: Math.sin(w) * uit + 0.05 * gaat + 0.22 * gaat * c,
          b: -(0.05 + gaat * (0.95 * c * c + 0.1 * Math.max(0, Math.sin(w)))),
        };
      }),
      // zo hoog dat het laagste been de grond net raakt
      hoog = Math.max(...been.map(({ a, b }) => m.dij * Math.cos(a) + SCHEEN * Math.cos(a + b))) - (m.dij + SCHEEN),
      wieg = Math.sin(f) * 0.025 * gaat,
      [wortel, bak, lid, eind] = R;
    O.position.set(p.x, this.grond(p), p.z);
    O.rotation.set(0, p.kijk, 0);
    O.scale.setScalar(maat);
    O.updateMatrix();
    gewricht(wortel, O.matrix, [0, 0, hoog], 0, 0, wieg);
    gewricht(bak, wortel, [0, 0, m.heup[2]], -0.035 - 0.03 * gaat, Math.sin(f) * 0.09 * gaat, -wieg * 1.3);
    this.bijD('romp' + romp, lod, bak, k);
    gewricht(lid, bak, [0, 0, m.nek], 0.05 + 0.012 * adem, p.om - Math.sin(f) * 0.07 * gaat, 0);
    this.bijD('hoofd' + hoofd, lod, lid, k);
    for (const { s, a, b } of been) {
      gewricht(lid, wortel, [0, m.heup[1] * s, m.heup[2]], a, 0, -s * 0.02);
      this.bijD('dij', lod, lid, k);
      gewricht(eind, lid, [0, 0, -m.dij], b, 0, 0);
      this.bijD('scheen', lod, eind, k);
    }
    for (const s of [1, -1]) {
      const vast = s < 0 && (hond || p.tas),
        zwaai = Math.sin(f + (s > 0 ? 0 : Math.PI)) * uit * (vast ? 0.25 : 0.95),
        a = vast && hond ? 0.38 + zwaai : zwaai + 0.02 * adem,
        b = vast ? (hond ? 0.45 : 0.06) : 0.16 + 0.35 * Math.max(0, zwaai) + 0.18 * gaat;
      gewricht(
        lid,
        bak,
        [0, m.schouder[1] * s, m.schouder[2] - m.heup[2]],
        a,
        0,
        -s * (0.1 + (p.tas && s < 0 ? 0.07 : 0)),
      );
      this.bijD('bovenarm', lod, lid, k);
      gewricht(eind, lid, [0, 0, -m.boven], b, 0, 0);
      this.bijD('onderarm', lod, eind, k);
      if (!vast) continue;
      if (hond) (this.hand ||= new T.Vector3()).set(0, -0.3, -0.02).applyMatrix4(eind);
      else {
        // de tas hangt recht naar beneden
        P.set(0, -0.31, 0).applyMatrix4(eind);
        O.position.copy(P);
        O.rotation.set(zwaai * 0.5, p.kijk, 0);
        O.updateMatrix();
        this.bijD('tas', lod, O.matrix, k);
      }
    }
  }
  dier(h, lod) {
    const { hond: m } = this.model,
      { R, hand } = this,
      gaat = klem(h.v / 0.7, 0, 1),
      f = h.loop * 7.6,
      [wortel, deel] = R,
      snuf = (h.snuffel || 0) * 0.9;
    O.position.set(h.x, this.grond(h) + Math.abs(Math.sin(f)) * 0.012 * gaat, h.z);
    O.rotation.set(-snuf * 0.1, h.kijk, 0);
    O.scale.setScalar(1);
    O.updateMatrix();
    wortel.copy(O.matrix);
    this.bijD('hond', lod, wortel, h.k);
    gewricht(
      deel,
      wortel,
      [m.nek[0], 0, m.nek[1]],
      -0.12 - snuf + 0.05 * Math.sin(f) * gaat,
      0.28 * Math.sin(h.tijd * 0.9),
      0,
    );
    this.bijD('hondkop', lod, deel, h.k);
    gewricht(deel, wortel, [m.staart[0], 0, m.staart[1]], 0.1, 0.45 * Math.sin(h.tijd * 9), 0);
    this.bijD('staart', lod, deel, h.k);
    m.poten.forEach(([x, y], i) => {
      for (const s of [1, -1]) {
        // kruislings, zoals een hond in stap
        gewricht(
          deel,
          wortel,
          [x, y * s, m.hoog],
          0.42 * gaat * Math.sin(f + (i ? 0 : Math.PI) + (s > 0 ? 0 : Math.PI)),
          0,
          0,
        );
        this.bijD('poot', lod, deel, h.k);
      }
    });
    // riem van de hand naar de halsband
    P.set(0, m.nek[1] + 0.03, -m.nek[0] + 0.03).applyMatrix4(wortel);
    O.position.copy(hand);
    O.quaternion.setFromUnitVectors(T.Object3D.DEFAULT_UP, P.clone().sub(hand).normalize());
    O.scale.set(1, P.distanceTo(hand), 1);
    O.updateMatrix();
    this.bijD('riem', 0, O.matrix, h.k);
  }
  grond(p) {
    return (this.M.ophoging?.(p.x, p.z) || 0) + p.y;
  }
  bij(oog, f) {
    this.g.visible = !!this.aan;
    if (!this.aan) return;
    const { cam, kijk: om } = this.M,
      kx = -Math.sin(om),
      kz = -Math.cos(om),
      half = Math.atan(Math.tan((cam.fov * Math.PI) / 360) * cam.aspect),
      omlaag = Math.abs(cam.rotation.x) > 0.5 ? -2 : Math.cos(Math.min(3.1, half + 0.3)),
      schaduw = [],
      tijd = performance.now() / 1000;
    for (const n in this.delen) for (const d of this.delen[n]) d.n = 0;
    for (const g of this.G) {
      if (g.weg) continue;
      g.L.forEach((p, i) => {
        const dx = p.x - oog.x,
          dz = p.z - oog.z,
          vlak = Math.hypot(dx, dz),
          d = Math.hypot(vlak, oog.y);
        if (d > VER * f || (vlak > 4 && dx * kx + dz * kz < vlak * omlaag)) return;
        const lod = d < FIJN * f ? 0 : d < MIDDEN * f ? 1 : 2;
        this.mens(p, lod, i === 0 && g.hond, tijd);
        schaduw.push({ x: p.x, z: p.z, kijk: p.kijk, v: 0, maat: [0.34, 0.5, 1.72], fiets: false });
        if (i || !g.hond) return;
        this.dier(g.hond, lod);
        schaduw.push({ x: g.hond.x, z: g.hond.z, kijk: g.hond.kijk, v: 0, maat: [0.75, 0.24, 0.6], fiets: false });
      });
    }
    for (const n in this.delen)
      for (const d of this.delen[n]) {
        d.g.instanceCount = d.n;
        d.o.visible = d.n > 0;
        if (d.n) for (const a of d.A) a.needsUpdate = true;
      }
    this.schaduw.zet(schaduw, oog);
  }
  dingen() {
    return [];
  }
}
const klem = (v, a, b) => Math.max(a, Math.min(b, v));
