// De voetballers in beeld: tien poppen die rennen, schieten en duiken, en de camera langs de zijlijn.
import * as T from 'three';
import { Voertuig, laadModel } from './voertuig.js';
import { KOP } from './glsl.js';
import { HERHAAL, TRUC } from './wedstrijd.js';

const klem = (v, a, b) => Math.max(a, Math.min(b, v)),
  hoekje = (a) => Math.atan2(Math.sin(a), Math.cos(a)),
  demp = (van, naar, dt, k) => van + (naar - van) * (1 - Math.exp(-dt * k));
const NRS = [27, 28, 29, 30, 31, 8, 35, 36, 37, 38], // bewegingsnummers
  SHIRT = [
    [0.012, 0.075, 0.42],
    [0.52, 0.008, 0.012],
  ],
  KEEPER = [
    [0.5, 0.46, 0.03],
    [0.03, 0.26, 0.09],
  ],
  BROEK = [
    [0.55, 0.56, 0.56],
    [0.02, 0.02, 0.024],
  ],
  HUID = [
    [0.5, 0.27, 0.18],
    [0.16, 0.075, 0.04],
    [0.36, 0.18, 0.1],
  ];

export class Pop extends Voertuig {
  constructor(M, model, nr, s) {
    super(M, model, nr);
    this.s = s;
    this.U.uLak.value.set(...(s.keeper ? KEEPER : SHIRT)[s.ploeg]);
    this.U.uLak2.value.set(...BROEK[s.ploeg]);
    const { mat, U } = this;
    this.lijf = new T.Group();
    this.g.add(this.lijf);
    const o = { schaduw: false },
      groep = ([x, y, z], ouder) => {
        const g = new T.Group();
        g.position.set(-y, z, -x);
        ouder.add(g);
        return g;
      };
    // huidskleur per speler; de rest van de materialen blijft gedeeld
    const huid = model.huid;
    U.uMa.value[huid].set(...HUID[(s.i * 2 + s.ploeg) % 3], 0.55);
    this.romp = groep([0, 0, model.heup[2]], this.lijf);
    this.deel('romp', this.romp, o).material = mat;
    this.deel('hoofd' + ((s.i + s.ploeg) % 2), this.romp, o);
    this.been = [1, -1].map((k) => {
      const h = groep([0, model.heup[1] * k, model.heup[2]], this.lijf),
        n = groep([0, 0, -model.dij], h);
      this.deel('dij', h, o);
      this.deel('scheen', n, o);
      return { k, h, n };
    });
    this.arm = [1, -1].map((k) => {
      const h = groep([0, model.schouder[1] * k, model.schouder[2] - model.heup[2]], this.romp),
        n = groep([0, 0, -model.boven], h);
      this.deel('bovenarm', h, o);
      this.deel('onderarm', n, o);
      return { k, h, n };
    });
    this.p = new T.Vector3();
    this.q = new T.Quaternion();
    this.e = new T.Euler(0, 0, 0, 'YXZ');
  }
  /** houding uit de stand van de speler; X, Z = middenstip, h = wat hij doet: { laadt, feest, sip } */
  beweeg(X, Z, vloer, tijd, dt, h) {
    const { s, been, arm } = this,
      [L, R] = been, // links en rechts
      [aL, aR] = arm,
      hard = Math.min(1, s.v / 5.5),
      f = s.loop * (2.9 - hard * 0.75),
      uit = Math.min(1, s.v / 1.6) * (0.35 + 0.55 * hard),
      stil = 1 - Math.min(1, s.v / 1.2),
      adem = Math.sin(tijd * 2.1 + s.i * 2 + s.ploeg),
      wip = Math.sin(tijd * 3.4 + s.i * 1.7),
      voor = s.kijk > Math.PI / 2 || s.kijk < -Math.PI / 2 ? 1 : -1,
      duik = s.duik * voor,
      // schuin in de bocht hangen, naar voren bij optrekken en naar achteren bij remmen
      bocht = hoekje(s.kijk - (this.kijk ?? s.kijk)) / Math.max(dt, 0.004),
      trek = (s.v - (this.v ?? s.v)) / Math.max(dt, 0.004);
    this.kijk = s.kijk;
    this.v = s.v;
    this.hang = demp(this.hang || 0, klem(bocht * s.v * 0.018, -0.35, 0.35), dt, 7);
    this.leun = demp(this.leun || 0, klem(trek * 0.022, -0.22, 0.22), dt, 7);
    // rennen: knie hoog naar voren, hiel naar de bil als het been terugkomt
    let op = Math.abs(Math.sin(f)) * 0.06 * uit - 0.012 - 0.02 * stil,
      kantel = 0,
      rol = this.hang,
      romp = -(0.05 + 0.17 * hard + 0.07 * stil) - this.leun,
      draai = Math.sin(f) * 0.17 * uit;
    for (const q of been) {
      const w = f + (q.k > 0 ? Math.PI : 0),
        a = Math.sin(w),
        b = Math.cos(w);
      q.a = a * uit * (a > 0 ? 1.12 : 0.85) + 0.12 * hard + 0.16 * stil;
      q.b = -(0.14 + uit * (0.35 + 1.25 * hard * Math.max(0, b) + 0.3 * Math.max(0, a))) - 0.24 * stil;
      q.c = -q.k * (0.03 + 0.09 * stil);
    }
    for (const q of arm) {
      const a = Math.sin(f + (q.k > 0 ? 0 : Math.PI));
      q.a = a * uit * 1.15 + 0.12 * stil;
      q.c = -q.k * (0.13 + 0.08 * hard + 0.12 * stil + 0.02 * adem);
      q.b = 0.35 + uit * 1.55 + 0.25 * stil;
    }
    op += 0.008 * wip * stil;
    if (s.keeper) {
      // klaarstaan: door de knieen, handen voor zich
      for (const q of been) [q.a, q.b, q.c] = [q.a * 0.7 + 0.34, q.b * 0.7 - 0.5, -q.k * 0.17];
      for (const q of arm) [q.a, q.b, q.c] = [q.a * 0.4 + 0.55, 0.75, -q.k * 0.48];
      op -= 0.075;
      romp -= 0.2;
      const d = Math.abs(duik);
      if (d > 0.04) {
        // gestrekt opzij, met beide armen naar de bal
        rol = duik * 1.3;
        romp *= 1 - d;
        op += 0.42 * Math.sin(Math.min(1, d) * Math.PI) * 0.6 + 0.12 * d;
        for (const q of arm) [q.a, q.b, q.c] = [q.a + (2.75 - q.a) * d, q.b * (1 - d), q.c * (1 - d) - q.k * 0.12];
        const boven = duik > 0 ? L : R;
        for (const q of been) [q.a, q.b] = [q.a * (1 - d), q.b * (1 - d) - (q === boven ? 0.9 * d : 0.1)];
      }
    }
    if (h.laadt) {
      // schot opladen: het rechterbeen gaat naar achteren, de linkerarm naar voren
      const k = h.laadt;
      R.a += (-0.75 - R.a) * k;
      R.b += (-1.25 - R.b) * k;
      aL.a += (0.9 - aL.a) * k;
      aL.c -= 0.5 * k;
      aR.a += (-0.7 - aR.a) * k;
      draai -= 0.35 * k;
      romp += 0.1 * k;
    }
    if (s.schop) {
      // eerst uithalen, dan ver doorzwaaien
      const t = 1 - s.schop,
        z = Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.9 + 0.25);
      R.a = -0.5 + 1.95 * z;
      R.b = -1.1 * Math.max(0, 1 - t * 4) - 0.12;
      L.a = 0.08;
      L.b = -0.3;
      aL.a = 1.0 * z;
      aL.c = -0.75;
      aR.a = -0.8 * z;
      aR.c = 0.55;
      draai = 0.4 * z;
      romp = 0.1 * z;
      op -= 0.02;
    }
    if (s.kop) {
      // springen, achterover en dan met het hoofd naar de bal
      const t = 1 - s.kop,
        w = Math.sin(Math.min(1, t * 1.3) * Math.PI);
      op += 0.42 * w;
      romp = t < 0.25 ? 0.3 : -0.55 * w;
      for (const q of been) [q.a, q.b] = [-0.25 * w, -0.35 - 0.75 * w];
      for (const q of arm) [q.a, q.b, q.c] = [0.5 - 0.9 * w, 1.2, -q.k * 0.75];
    }
    let tol = 0;
    if (s.truc) {
      // pirouette met de bal aan de voet
      const t = 1 - s.truc / TRUC;
      tol = -s.trucKant * Math.PI * 2 * t * t * (3 - 2 * t);
      op += 0.05 * Math.sin(t * Math.PI);
      romp = -0.12;
      for (const q of arm) [q.a, q.b, q.c] = [0.25, 0.55, -q.k * 0.95];
      [R.a, R.b] = [0.55, -0.85];
    }
    if (s.mis) {
      // op het verkeerde been: wankelen
      rol += 0.32 * Math.sin(s.mis * 9);
      for (const q of arm) [q.a, q.b, q.c] = [0.4, 0.5, -q.k * (1.1 + 0.3 * Math.sin(s.mis * 14 + q.k))];
    }
    if (s.glij) {
      // sliding: op de zij, rechterbeen gestrekt naar de bal, steunen op een arm
      kantel = 1.16;
      rol = 0.22;
      romp = -0.42;
      draai = 0.3;
      op = 0.03;
      [R.a, R.b, R.c] = [0.12, -0.03, 0.05];
      [L.a, L.b, L.c] = [0.75, -1.75, -0.3];
      [aL.a, aL.b, aL.c] = [-0.95, 0.35, -0.75];
      [aR.a, aR.b, aR.c] = [0.7, 0.6, 0.8];
    } else if (s.val) {
      // op de grond en weer opkrabbelen
      const k = Math.min(1, s.val / 0.45);
      kantel = (this.kantel > 0.4 ? 1.1 : -1.3) * k;
      if (kantel > 0) romp = -0.75 * k;
      else for (const q of arm) [q.a, q.b, q.c] = [1.7, 0.9, -q.k * 0.4];
      op += kantel < 0 ? 0.13 * k : 0;
      for (const q of been) [q.a, q.b] = [0.25 + 0.5 * (1 - k), -0.45 - 0.9 * (1 - k)];
    }
    if (h.sip) {
      // tegendoelpunt: hoofd omlaag, handen op de heupen
      romp = -0.34;
      for (const q of arm) [q.a, q.b, q.c] = [-0.35, 1.25, -q.k * 0.55];
    }
    if (h.feest) {
      const t = h.t;
      if (s.juich === 1 && t > 2.05) {
        // op de knieen glijden, armen wijd
        for (const q of been) [q.a, q.b, q.c] = [0.12, -1.72, -q.k * 0.16];
        for (const q of arm) [q.a, q.b, q.c] = [0.35, 0.25, -q.k * 1.75];
        op = -0.4;
        romp = 0.3;
        rol = 0;
      } else if (s.juich === 2 && t > 2.05) {
        // springen met een vuist in de lucht
        const w = Math.abs(Math.sin(tijd * 5.2));
        op = 0.3 * w - 0.03;
        for (const q of been) [q.a, q.b] = [0.25 + 0.5 * w * (q.k > 0), -0.3 - 1.1 * w * (q.k > 0)];
        [aR.a, aR.b, aR.c] = [2.75, 0.35 + 0.5 * w, 0.15];
        [aL.a, aL.b, aL.c] = [0.4, 1.7, -0.3];
        romp = 0.05;
      } else if (s.juich === 3 && t < 2.05) {
        // vliegtuigje
        for (const q of arm) [q.a, q.b, q.c] = [0, 0.1, -q.k * 1.5];
        rol = 0.28 * Math.sin(t * 4.5);
        romp = -0.3;
      } else {
        // armen omhoog
        for (const q of arm) [q.a, q.b, q.c] = [2.75 + 0.18 * Math.sin(tijd * 9 + q.k), 0.25, -q.k * 0.32];
        op += Math.abs(Math.sin(tijd * 7)) * 0.13 * stil;
        romp = 0.06;
      }
    }
    // alles vloeiend: een houding springt nooit
    const K = s.schop || s.glij || Math.abs(duik) > 0.1 ? 34 : 24,
      zacht = (o, as, w, k = K) => (o[as] = demp(o[as], w, dt, k));
    for (const q of been) {
      zacht(q.h.rotation, 'x', q.a);
      zacht(q.h.rotation, 'z', q.c);
      zacht(q.n.rotation, 'x', q.b);
    }
    for (const q of arm) {
      zacht(q.h.rotation, 'x', q.a);
      zacht(q.h.rotation, 'z', q.c);
      zacht(q.n.rotation, 'x', q.b);
    }
    zacht(this.romp.rotation, 'x', romp, 14);
    zacht(this.romp.rotation, 'y', draai);
    zacht(this.lijf.rotation, 'z', rol, 14);
    this.lijf.rotation.y = tol;
    this.kantel = zacht(this.lijf.rotation, 'x', kantel, 13);
    this.op = demp(this.op || 0, op, dt, 22);
    this.zet(this.p.set(s.x + X, vloer + this.op, s.z + Z), this.q.setFromEuler(this.e.set(0, s.kijk, 0)));
  }
}

// het mikpunt in het doel: een ring die krimpt naarmate je harder schiet
const mikVert =
    KOP +
    `
      in vec3 position;
      uniform mat4 modelMatrix,viewMatrix,projectionMatrix;
      out vec2 vQ;
      void main(){
        vQ=position.xy;
        gl_Position=projectionMatrix*(viewMatrix*(modelMatrix*vec4(position,1.)));
      }
    `,
  mikFrag =
    KOP +
    `
      in vec2 vQ;
      uniform float uKracht;
      out vec4 o;
      void main(){
        float r=length(vQ),f=fwidth(r)*1.2,R=.78,
              ring=smoothstep(.11+f,.11-f,abs(r-R)),punt=smoothstep(.2+f,.2-f,r),
              k=max(ring,punt),rand=max(smoothstep(.2+f,.2-f,abs(r-R)),smoothstep(.3+f,.3-f,r))*.55;
        if(rand+k<.01)discard;
        vec3 c=mix(vec3(1.,.86,.15),vec3(1.,.16,.05),smoothstep(.75,1.,uKracht));
        float a=max(k,rand);
        o=vec4(c*k,a);
      }
    `;

// pijltje boven wie bestuurd wordt
const pijlFrag =
  KOP +
  `
    in vec2 vQ;
    uniform vec3 uKleur;
    out vec4 o;
    void main(){
      vec2 q=vec2(abs(vQ.x),vQ.y+.1);
      float d=max(q.y-.55,dot(q,normalize(vec2(1.,-.62)))-.36),f=fwidth(d);
      float b=smoothstep(f,-f,d),w=smoothstep(f,-f,d+.13);
      if(b<.01)discard;
      o=vec4(mix(vec3(1.),uKleur,w)*b,b);
    }
  `;

const PUBLIEK = 33, // bewegingsnummer
  GROEPEN = 5;
/** toeschouwers langs de lijn; ze springen op bij een doelpunt */
class Publiek extends Voertuig {
  constructor(M, model, veld) {
    super(M, model, PUBLIEK);
    this.U.uLak.value.set(...SHIRT[0]);
    this.U.uLak2.value.set(0.035, 0.055, 0.1); // spijkerbroek
    this.U.uMa.value[model.rood].set(...SHIRT[1], 0.7); // supporters van rood
    this.g.scale.setScalar(model.schaal);
    this.groepen = Array.from({ length: GROEPEN }, (_, i) => {
      const g = new T.Group();
      this.g.add(g);
      return {
        g,
        rust: this.deel('rust' + i, g),
        juich: this.deel('juich' + i, g, { schaduw: false }),
        k: 0,
      };
    });
    this.p.set(veld.x, veld.y, veld.z);
  }
  p = new T.Vector3();
  q = new T.Quaternion();
  tik(dt, tijd, spanning) {
    this.groepen.forEach((q, i) => {
      // elke groep op zijn eigen moment
      q.k = demp(q.k, spanning, dt, spanning > q.k ? 3 + i * 1.3 : 0.9);
      const juicht = q.k > 0.55 + 0.05 * i;
      q.juich.visible = juicht;
      q.rust.visible = !juicht;
      q.g.position.y = juicht ? Math.abs(Math.sin(tijd * (6 + i * 0.35) + i * 1.9)) * 0.1 * q.k : 0;
    });
    this.zet(this.p, this.q);
  }
}

export class Spelers {
  static async laad(M, veld) {
    return new Spelers(M, veld, ...(await Promise.all([laadModel(M.L, 'speler'), laadModel(M.L, 'publiek')])));
  }
  constructor(M, veld, model, publiek) {
    this.M = M;
    this.veld = veld;
    this.model = model;
    this.g = new T.Group();
    M.voertuigen.add(this.g);
    this.publiek = new Publiek(M, publiek, veld);
    this.g.add(this.publiek.g);
    this.film = [];
    this.MU = { uKracht: { value: 0 } };
    const plaatje = (fragmentShader, uniforms) => {
      const m = new T.Mesh(
        new T.PlaneGeometry(2, 2),
        new T.RawShaderMaterial({
          glslVersion: T.GLSL3,
          vertexShader: mikVert,
          fragmentShader,
          uniforms,
          side: T.DoubleSide,
          transparent: true,
          depthWrite: false,
          depthTest: false,
          blending: T.CustomBlending,
          blendSrc: T.OneFactor,
          blendDst: T.OneMinusSrcAlphaFactor,
          blendSrcAlpha: T.ZeroFactor,
          blendDstAlpha: T.OneFactor,
        }),
      );
      m.renderOrder = 14;
      m.frustumCulled = false;
      this.g.add(m);
      return m;
    };
    this.mik = plaatje(mikFrag, this.MU);
    this.pijlen = SHIRT.map((k) => plaatje(pijlFrag, { uKleur: { value: new T.Vector3(...k.map((v) => v ** 0.45)) } }));
    this.poppen = [];
    this.tijd = 0;
    this.oog = null;
  }
  /** nieuwe wedstrijd: spelers aan de poppen koppelen */
  begin(w) {
    this.w = w;
    this.poppen = w.spelers.map((s, i) => {
      const p = this.poppen[i] || new Pop(this.M, this.model, NRS[i], s);
      p.s = s;
      p.sprong = true;
      this.g.add(p.g);
      return p;
    });
    this.oog = null;
    this.film = [];
    this.terug = -1;
    this.publiek.sprong = true;
    this.schaduw(true);
    this.g.visible = true;
    if (!this.M.leven.includes(this)) this.M.leven.push(this);
  }
  /** schaduw van het publiek hoort bij de vaste dingen; opnieuw tekenen als het komt of gaat */
  schaduw(aan) {
    const { sch } = this.publiek,
      { x, z, m } = this.veld,
      [b, l] = m.half;
    sch.userData.bol = new T.Box3(
      new T.Vector3(x - b, this.veld.y, z - l - 3),
      new T.Vector3(x + b + 4, 2.5, z + l + 3),
    );
    if (aan) {
      this.publiek.zet(this.publiek.p, this.publiek.q);
      this.M.sch.add(sch);
    } else this.M.sch.remove(sch);
    this.M.schp = null;
  }
  stop() {
    this.schaduw(false);
    this.g.visible = false;
    this.w = null;
    this.veld.vloer.uSpeler.value.forEach((v) => (v.w = 0));
    this.veld.vloer.uJij.value.w = 0;
  }
  zet() {
    for (const p of [...this.poppen, this.publiek]) p.vorig.copy(p.nu);
  }
  /** de laatste seconden onthouden voor de herhaling */
  neemOp(dt) {
    const { w, film } = this,
      { p, draai } = this.veld,
      nu = (film.at(-1)?.t || 0) + dt;
    film.push({
      t: nu,
      bal: [p.x, p.y, p.z, ...draai.toArray()],
      s: w.spelers.map(({ x, z, kijk, v, loop, schop, duik, glij, val, kop, truc, mis }) => ({
        x,
        z,
        kijk,
        v,
        loop,
        schop,
        duik,
        glij,
        val,
        kop,
        truc,
        mis, // prettier-ignore
      })),
      laadt: w.isBaas(w.heeft || {}) ? w.spelers.indexOf(w.heeft) : -1,
      kracht: w.kracht,
    });
    while (film[0].t < nu - HERHAAL.voor - HERHAAL.na) film.shift();
  }
  /** de herhaling: het doelpunt nog een keer, langzaam en van dichtbij */
  herhaal(dt) {
    const { w, veld, film } = this;
    if (this.terug < 0) {
      this.terug = 0;
      this.hoek = 1 - (this.hoek || 0); // om en om een andere camera
      this.poppen.forEach((p) => (p.sprong = true));
      veld.bal.sprong = true;
    } else this.terug += dt * HERHAAL.traag;
    const t = film[0].t + this.terug,
      f = film.find((q) => q.t >= t) || film.at(-1),
      g = film[Math.max(0, film.indexOf(f) - 1)],
      k = f === g ? 1 : klem((t - g.t) / (f.t - g.t), 0, 1),
      tussen = (a, b) => a + (b - a) * k,
      [x, y, z, ...q] = f.bal.map((v, i) => (i < 3 ? tussen(g.bal[i], v) : v));
    this.poppen.forEach((p, i) => {
      const a = g.s[i],
        b = f.s[i],
        echt = p.s;
      p.s = { ...echt, ...b, juich: 0, kijk: a.kijk + hoekje(b.kijk - a.kijk) * k };
      for (const n of ['x', 'z', 'loop', 'truc', 'schop', 'kop'])
        if (Math.abs(b[n] - a[n]) < 0.5) p.s[n] = tussen(a[n], b[n]);
      const { s } = p;
      p.beweeg(veld.x, veld.z, veld.y + veld.m.vloer, this.tijd, dt * HERHAAL.traag, {
        laadt: i === f.laadt ? f.kracht : 0,
      });
      veld.vloer.uSpeler.value[i].set(s.x + veld.x, veld.y + veld.m.vloer, s.z + veld.z, 1);
      p.s = echt;
    });
    this.hp = [x, y, z];
    veld.toon(x, y, z, q);
    veld.vloer.uJij.value.w = 0;
    this.mik.visible = false;
    for (const p of this.pijlen) p.visible = false;
    this.publiek.tik(dt, this.tijd, this.terug > HERHAAL.voor ? 1 : 0.3);
    if (w.fase !== 'herhaling') this.terug = -1;
  }
  tik(dt) {
    const { w, veld } = this,
      U = veld.vloer;
    this.tijd += dt;
    if (w.fase === 'herhaling' && this.film.length > 1) return this.herhaal(dt);
    if (this.terug >= 0) {
      // terug naar de aftrap
      this.terug = -1;
      this.film = [];
      this.oog = null;
      this.dicht = 0;
      this.poppen.forEach((p) => (p.sprong = true));
    }
    if (w.fase === 'spel' || (w.fase === 'doel' && w.sinds < HERHAAL.na)) this.neemOp(dt);
    const doel = w.fase === 'doel',
      t = doel ? w.sinds : 0;
    this.poppen.forEach((p, i) => {
      const s = w.spelers[i];
      p.beweeg(veld.x, veld.z, veld.y + veld.m.vloer, this.tijd, Math.min(dt, 0.1), {
        laadt: s === w.heeft && w.isBaas(s) ? w.kracht : 0,
        feest: doel && s.juich > 0 && !s.keeper,
        sip: doel && !s.juich && !s.keeper && t > 0.6,
        t,
      });
      U.uSpeler.value[i].set(s.x + veld.x, veld.y + veld.m.vloer, s.z + veld.z, 1);
    });
    this.mik.visible = w.mikt;
    if (w.mikt) {
      this.mik.position.set(w.mik.x + veld.x, w.mik.y + veld.y + veld.m.vloer, veld.m.half[1] * w.mikKant + veld.z);
      this.mik.scale.setScalar(0.3 - 0.12 * w.kracht);
      this.mik.lookAt(this.M.cam.position);
      this.MU.uKracht.value = w.kracht;
    }
    this.pijlen.forEach((m, i) => {
      const s = w.baas[i];
      m.visible = !!s && !doel;
      if (!s) return;
      m.position.set(s.x + veld.x, veld.y + veld.m.vloer + 2.02 + 0.04 * Math.sin(this.tijd * 4), s.z + veld.z);
      m.scale.setScalar(0.17);
      m.quaternion.copy(this.M.cam.quaternion);
    });
    this.publiek.tik(dt, this.tijd, w.spanning);
    U.uJij.value.set(w.jij.x, w.jij.z, w.heeft === w.jij ? 1 : 0.55, doel ? 0 : 1);
  }
  /** camera schuin van boven langs de westelijke zijlijn, loopt mee met de bal; geeft wat M.teken nodig heeft */
  camera(dt, staand) {
    if (this.terug >= 0) {
      // hoog achter het doel, of laag naast de paal
      const [bx, by, bz] = this.hp,
        kant = Math.sign(this.film.at(-1).bal[2]) || 1,
        l = this.veld.m.half[1],
        [x, y, z, fov] = this.hoek ? [bx * 0.2 + 3.4, 5.6, kant * (l + 1.6), 54] : [-4.6, 1.25, kant * (l - 1.2), 58],
        dx = bx * 0.8 - x,
        dz = bz - z;
      return {
        x: x + this.veld.x,
        y: y + this.veld.y,
        z: z + this.veld.z,
        kijk: Math.atan2(-dx, -dz),
        hoogte: Math.atan2(Math.max(0.7, by) - y, Math.max(1.5, Math.hypot(dx, dz))),
        o: { fov: fov + (staand ? 14 : 0) },
      };
    }
    const { p } = this.veld,
      { jij, held, fase } = this.w,
      feest = fase === 'doel' && this.w.sinds > 0.9 ? 1 : 0,
      // bij het mikken schuift het beeld naar het doel
      voor = this.w.mikt ? 1.6 : 0,
      mik = feest
        ? [held.x, held.z]
        : [
            p.x * 0.55 + jij.x * 0.12,
            klem(p.z * 0.8 + jij.z * 0.12 + voor, 3.5 - this.veld.m.half[1], this.veld.m.half[1] - 3.5),
          ],
      k = 1 - Math.exp(-dt * 3.2);
    this.oog ||= [...mik];
    this.dicht = demp(this.dicht || 0, feest, dt, feest ? 2.6 : 6);
    for (const i of [0, 1]) this.oog[i] += (mik[i] - this.oog[i]) * k;
    const [mx, mz] = this.oog,
      d = this.dicht,
      tussen = (a, b) => a + (b - a) * d,
      x = tussen(-this.veld.m.half[0] - (staand ? 4.2 : 3.2) + mx * 0.25, mx - (staand ? 6.4 : 5.2)),
      y = tussen(staand ? 9.6 : 6.4, 2.1),
      z = tussen(mz * 0.82, mz * 0.9),
      dx = mx + 0.6 * (1 - d) - x,
      dz = mz - z;
    return {
      x: x + this.veld.x,
      y: y + this.veld.y,
      z: z + this.veld.z,
      kijk: Math.atan2(-dx, -dz),
      hoogte: -Math.atan2(y - tussen(0.6, 1), Math.hypot(dx, dz)),
      o: { fov: tussen(staand ? 62 : 52, staand ? 54 : 46) },
    };
  }
  bij() {}
  dingen() {
    return this.w ? [...this.poppen, this.publiek].map((p) => [p.nr, p.nu, p.vorig]) : [];
  }
}
