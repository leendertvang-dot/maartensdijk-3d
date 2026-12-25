// De helikopter: model, draaiende rotor, vlieggedrag, opstijgen en landen. De F-35 (f35.js) landt en botst op dezelfde manier.
import * as T from 'three';
import { Voertuig } from './voertuig.js';
import { inStappen } from './stappen.js';
import { KOP, LICHT } from './glsl.js';

const G = 9.81,
  ZWAARTE = 1.5, // het zwaartepunt ligt zo hoog boven de schaatsen
  TOP = 52, // hoogste snelheid vooruit in m/s
  KANTEL = 1.9, // zoveel keer harder versnellen dan bij deze hoek hoort: dat vliegt vlot en oogt rustig
  PLAFOND = 460;
const klem = (v, a, b) => Math.max(a, Math.min(b, v)),
  hoekje = (a) => Math.atan2(Math.sin(a), Math.cos(a)),
  naar = (dt, k) => 1 - Math.exp(-dt * k);

// De draaiende bladen: een schijf die per plek uitrekent hoe lang er een blad langs is gekomen
const schijfVert =
    KOP +
    `
      in vec3 position;
      uniform mat4 modelMatrix,viewMatrix,projectionMatrix;
      out vec3 vL,vP;
      void main(){
        vL=position;
        vP=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*(viewMatrix*vec4(vP,1.));
      }
    `,
  schijfFrag =
    KOP +
    LICHT +
    `
      in vec3 vL,vP;
      uniform float uHoek,uVeeg,uZien;
      out vec4 o;
      void main(){
        float r=length(vL.xz),t=atan(-vL.x,-vL.z),w=(r>1.05?.15:mix(.075,.15,smoothstep(.7,1.05,r)))/r;
        float d=mod(t-uHoek+1.0471976,2.0943951)-1.0471976,k=0.;
        for(int i=-1;i<2;i++){
          float e=d+float(i)*2.0943951;
          k+=clamp(min(e+w,0.)-max(e-w,-uVeeg),0.,2.*w);
        }
        // iets steviger dan een camera zou zien, anders valt de rotor boven het dorp weg
        float punt=smoothstep(.17,.15,abs(r-4.62));
        k=max(clamp(k/max(uVeeg,.02)*(2.3+punt),0.,.82),.10)*uZien*smoothstep(5.05,5.0,r);
        if(k<.002)discard;
        bool boven=uOog.y>vP.y;
        // van boven donkerder dan echt: anders is de waas net zo licht als de straten eronder en zie je hem niet
        vec3 a=mix(vec3(boven?.004:.028),vec3(.72,.71,.69),punt);
        vec3 c=a*(boven?EZ*uZon.y+omgeving(vec3(0.,1.,0.)):omgeving(vec3(0.,-1.,0.))*1.3)*PI1;
        o=vec4(horizon(afwerking(c),vP)*k,k);
      }
    `;

const WAT = {
  soort: 'heli',
  nr: 2, // nummer voor de bewegingsvector
  breedte: 6.7, // van het vlak waarin zijn schaduw valt
  voet: [0.95, 1.9], // halve breedte en lengte op de grond
  // punten waarop hij staat, [rechts, achteruit]
  steun: [
    [0, 0],
    [1, 1.2],
    [-1, 1.2],
    [1, -1.2],
    [-1, -1.2],
  ],
  // ruimte om te landen: straal, aantal punten, hoogste ding dat daar mag staan
  ruimte: [
    [0, 1, 0.3],
    [1.5, 8, 0.3],
    [3.4, 10, 1.6],
    [6, 14, 2],
  ],
  // ringen die nergens tegenaan mogen: straal, aantal punten, hoogte boven de grond
  ringen: [
    [1.7, 8, 0.5],
    [4.9, 16, 2.5],
  ],
  ver: 900, // zover buiten het dorp begint de wind terug
};

export class Heli extends Voertuig {
  constructor(M, model, wat = WAT) {
    super(M, model, wat.nr);
    this.wat = wat;
    this.soort = wat.soort;
    this.voorJe = wat.voorJe || 13; // zoveel meter voor je neus komt hij te staan
    this.lucht = true; // vliegt, en rijdt dus niet
    this.breedte = wat.breedte;
    this.voet = wat.voet;
    this.midden = new T.Vector3();
    this.bouw(model);
    this.pos = new T.Vector3();
    this.v = new T.Vector3();
    this.q = new T.Quaternion();
    this.e = new T.Euler(0, 0, 0, 'YXZ');
    this.kijk = this.neig = this.rol = this.draai = this.neigV = this.rolV = 0;
    this.toeren = 0; // 0..1
    this.motor = false;
    this.hoek = 0.4;
    this.grond = 0;
    this.staat = true; // op de grond
    this.tijd = 0;
    this.schok = 0;
    this.in = { v: 0, z: 0, d: 0, h: 0 };
  }
  /** de delen van het model op hun plek */
  bouw(model) {
    this.U.uLak.value.set(0.003, 0.06, 0.235);
    this.U.uLak2.value.set(0.74, 0.74, 0.72);
    this.U.uBies.value.set(0.46, 0.008, 0.014);
    this.anker = this.g;
    for (const n of ['romp', 'binnen', 'glas']) this.deel(n);
    const plek = ([x, y, z]) => new T.Vector3(-y, z, -x),
      groep = (p) => {
        const g = new T.Group();
        g.position.copy(plek(p));
        this.g.add(g);
        return g;
      };
    // de bladen lossen op in de schijf zodra ze te snel gaan om te volgen
    this.bladMat = this.mat.clone();
    this.bladMat.uniforms = { ...this.U, uVaag: { value: 0 } };
    this.mast = groep(model.mast);
    this.rotor = this.deel('rotor', this.mast, { mat: this.bladMat });
    this.kop = this.deel('kop', this.mast);
    this.vin = groep(model.vin);
    this.staart = this.deel('staart', this.vin);
    this.knuppels = model.knuppels.map((p) => {
      const g = groep(p);
      this.deel('knuppel', g, { schaduw: false });
      return g;
    });
    this.SU = { ...this.M.U, uHoek: { value: 0 }, uVeeg: { value: 0 }, uZien: { value: 0 } };
    this.schijf = new T.Mesh(
      this.maakSchijf(model.straal),
      new T.RawShaderMaterial({
        glslVersion: T.GLSL3,
        vertexShader: schijfVert,
        fragmentShader: schijfFrag,
        uniforms: this.SU,
        side: T.DoubleSide,
        transparent: true,
        depthWrite: false,
        blending: T.CustomBlending,
        blendSrc: T.OneFactor,
        blendDst: T.OneMinusSrcAlphaFactor,
        blendSrcAlpha: T.ZeroFactor,
        blendDstAlpha: T.OneFactor,
      }),
    );
    this.schijf.frustumCulled = false;
    this.schijf.renderOrder = 13;
    this.mast.add(this.schijf);
  }
  maakSchijf(R) {
    // de schijf staat iets hol: de tippen tillen de helikopter
    const P = [],
      I = [],
      N = 72,
      K = [0.11, 0.4, 0.7, 1.1, 2, 3, 4, 4.5, 4.8, R];
    for (const r of K)
      for (let i = 0; i <= N; i++) {
        const a = (i / N) * 2 * Math.PI;
        P.push(-Math.sin(a) * r, 0.02 + 0.011 * r * r, -Math.cos(a) * r);
      }
    for (let j = 0; j < K.length - 1; j++)
      for (let i = 0; i < N; i++) {
        const a = j * (N + 1) + i;
        I.push(a, a + N + 1, a + 1, a + 1, a + N + 1, a + N + 2);
      }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(P), 3));
    g.setIndex(I);
    return g;
  }
  neerzetten(x, z, kijk) {
    this.pos.set(x, this.M.dakhoogte(x, z), z);
    this.kijk = kijk;
    this.v.set(0, 0, 0);
    this.neig = this.rol = this.draai = this.neigV = this.rolV = 0;
    this.staat = true;
    this.landt = null;
    this.sprong = true;
    this.plaats(0);
  }
  /** meteen in de lucht, met vaart: voor het ringenspel en een race */
  inLucht({ x, y, z, kijk, vaart }) {
    this.neerzetten(x, z, kijk);
    this.volg({ x, y, z, kijk, vaart });
    this.staat = false;
    this.toeren = this.motor = 1;
    this.grond = this.bodem();
    this.plaats(0);
  }
  /** aan een draadje, zolang een race nog niet begonnen is */
  volg({ x, y, z, kijk, vaart }) {
    this.pos.set(x, y, z);
    this.kijk = kijk;
    this.draai = this.rol = this.rolV = 0;
    this.v.set(-Math.sin(kijk) * vaart, 0, -Math.cos(kijk) * vaart);
  }
  get x() {
    return this.pos.x;
  }
  get z() {
    return this.pos.z;
  }
  get snelheid() {
    return Math.hypot(this.v.x, this.v.z);
  }
  /** hoogte boven wat eronder ligt */
  get boven() {
    return this.pos.y - this.grond;
  }
  /** plek zoeken waar de rotor vrij kan draaien, van dichtbij naar verder weg */
  vrijePlek(x, z, ver = 90) {
    const M = this.M,
      goed = (a, b) => {
        for (const [r, n, h] of this.wat.ruimte)
          for (let i = 0; i < n; i++) {
            const w = (i / n) * 2 * Math.PI,
              X = a + Math.cos(w) * r,
              Z = b + Math.sin(w) * r;
            if (M.hoogte(X, Z) > h || (r < 2 && M.vast(X, Z))) return false;
          }
        return true;
      };
    if (goed(x, z)) return [x, z];
    for (let r = 3; r < ver; r += 3)
      for (let i = 0, n = Math.ceil(r * 1.2); i < n; i++) {
        const w = (i / n) * 2 * Math.PI + r,
          a = x + Math.cos(w) * r,
          b = z + Math.sin(w) * r;
        if (goed(a, b)) return [a, b];
      }
    return null;
  }
  /** zelf laten landen, vlak bij waar hij nu heen vliegt of bij een opgegeven plek */
  land(x = this.x + this.v.x * 1.6, z = this.z + this.v.z * 1.6) {
    if (this.staat || this.landt) return;
    this.landt = this.vrijePlek(x, z, 160) || [x, z];
  }
  stuurZelf() {
    const [x, z] = this.landt,
      dx = x - this.x,
      dz = z - this.z,
      d = Math.hypot(dx, dz),
      s = Math.sin(this.kijk),
      c = Math.cos(this.kijk),
      // dichtbij evenredig met de afstand, anders blijft hij om de plek heen zwabberen
      wil = Math.min(TOP * 0.6, d < 9 ? d * 0.5 : Math.sqrt(d - 4.5) * 2.12),
      vx = d > 0.05 ? (dx / d) * wil : 0,
      vz = d > 0.05 ? (dz / d) * wil : 0;
    // in de lengte en opzij van de helikopter
    return {
      vf: -s * vx - c * vz,
      vs: c * vx - s * vz,
      h: d < 1.4 ? -1 : this.boven < 16 ? (16 - this.boven) * 0.2 : d < 40 ? -0.6 : 0,
    };
  }
  /** rondvlucht: naar doel = {x, z, r, h} vliegen en er met de neus naar het midden omheen cirkelen */
  gidsVlucht() {
    const g = this.doel,
      dx = g.x - this.x,
      dz = g.z - this.z,
      d = Math.hypot(dx, dz) || 1,
      nx = dx / d,
      nz = dz / d,
      over = d - g.r,
      // op tijd afremmen, en van kruisen soepel overgaan in cirkelen
      m = klem((over - 6) / 40, 0, 1),
      naarToe = over > 0 ? Math.min(33, Math.sqrt(over) * 2.3) : over * 0.3,
      langs = 7 * (1 - m),
      vx = nx * naarToe - nz * langs,
      vz = nz * naarToe + nx * langs,
      s = Math.sin(this.kijk),
      c = Math.cos(this.kijk),
      // wat er recht vooruit staat, daar moet je overheen
      vrij = Math.max(this.grond, this.M.hoogte(this.x + this.v.x * 2, this.z + this.v.z * 2)) + 13,
      hoog = Math.max(g.h + m * Math.min(16, over * 0.05), vrij);
    this.cirkelt = over < 12;
    return {
      vf: -s * vx - c * vz,
      vs: c * vx - s * vz,
      h: klem((hoog - this.pos.y) * 0.14, -0.8, 1),
      d: klem(hoekje(Math.atan2(-dx, -dz) - this.kijk) * 1.2, -0.7, 0.7),
    };
  }
  /** een beeld verder. Het vlieggedrag zit in stap(), die per beeld vaker kan lopen */
  tik(dt) {
    inStappen(dt, (h) => this.stap(h));
    this.plaats(dt);
  }
  stap(dt) {
    const i = this.in,
      { v, pos, M } = this;
    if (this.doel && (Math.abs(i.v) > 0.3 || Math.abs(i.d) > 0.3 || i.z || i.h)) {
      // zelf ingrijpen mag altijd
      this.doel = null;
      this.opZelf?.();
    }
    this.tijd += dt;
    this.toeren += klem((this.motor ? 1 : 0) - this.toeren, -dt * 0.16, dt * (this.toeren < 0.25 ? 0.13 : 0.3));
    const kracht = klem((this.toeren - 0.8) / 0.15, 0, 1),
      s = Math.sin(this.kijk),
      c = Math.cos(this.kijk),
      vf = -s * v.x - c * v.z,
      vs = c * v.x - s * v.z,
      zelf = this.landt ? this.stuurZelf() : this.doel ? this.gidsVlucht() : null;
    if (this.landt && (i.h > 0 || Math.abs(i.v) > 0.3)) this.landt = null; // zelf ingrijpen mag altijd
    const grens = this.rand(),
      doelF = zelf ? zelf.vf : i.v > 0 ? i.v * TOP : i.v * 15,
      doelS = zelf ? zelf.vs : i.z * 15,
      hef = zelf ? zelf.h : i.h;
    this.grond = this.bodem();
    if (this.staat) {
      v.x = v.z = 0;
      v.y = 0;
      this.neig += (0 - this.neig) * naar(dt, 8);
      this.rol += (0 - this.rol) * naar(dt, 8);
      this.draai = 0;
      pos.y = this.grond;
      if (this.landt) {
        this.landt = null;
        this.opGeland?.();
      }
      if (hef > 0.05 && kracht > 0.95) {
        this.staat = false;
        v.y = 0.6;
        this.opLos?.();
      }
    } else {
      // draaien: bij hoge snelheid begrensd door hoe schuin je hangt
      const maxD = Math.min(1.25, 10 / Math.max(6, Math.abs(vf))),
        wilD = (zelf?.d ?? -i.d * maxD) * kracht;
      this.draai += (wilD - this.draai) * naar(dt, 2.6);
      this.kijk += this.draai * dt;
      // de neus gaat omlaag om te versnellen en omhoog om af te remmen
      const wr = (u) => 0.0009 * u * Math.abs(u) + 0.012 * u,
        k = i.v || i.z || zelf ? 0.85 : 0.6,
        af = klem((doelF - vf) * k, -6.2, 5.4) + wr(vf),
        as = klem((doelS - vs) * k, -5, 5) + wr(vs),
        hang = Math.sin(this.tijd * 1.3) * 0.006 + Math.sin(this.tijd * 2.17 + 1) * 0.004,
        // de bocht zelf vraagt ook om kantelen
        neigDoel = klem(-Math.atan(af / G / KANTEL) * kracht + hang, -0.36, 0.36),
        rolDoel = klem(
          (-Math.atan(as / G / KANTEL) + Math.atan((this.draai * vf) / G)) * kracht + hang * 0.8,
          -0.8,
          0.8,
        );
      this.neigV += ((neigDoel - this.neig) * 13 - this.neigV * 6.4) * dt;
      this.rolV += ((rolDoel - this.rol) * 13 - this.rolV * 6.4) * dt;
      this.neig += this.neigV * dt;
      this.rol += this.rolV * dt;
      const aF = -Math.tan(this.neig) * G * KANTEL * kracht - wr(vf),
        eigenRol = this.rol - Math.atan((this.draai * vf) / G) * kracht,
        aS = -Math.tan(eigenRol) * G * KANTEL * kracht - wr(vs);
      // de snelheid draait mee met de neus, zoals in een nette bocht
      const nf = vf + aF * dt,
        ns = vs + aS * dt,
        s2 = Math.sin(this.kijk),
        c2 = Math.cos(this.kijk);
      v.x = -s2 * nf + c2 * ns + grens[0] * dt;
      v.z = -c2 * nf - s2 * ns + grens[1] * dt;
      const h = this.boven,
        zak = -Math.min(7.5, 0.9 + h * 0.75),
        op = pos.y > PLAFOND - 40 ? ((PLAFOND - pos.y) / 40) * 9 : 9,
        wilH = hef > 0 ? hef * op : hef < 0 ? -hef * zak : 0;
      v.y += klem((wilH - v.y) * 2.1, -7, 7) * dt * kracht - G * (1 - kracht) * dt;
      pos.addScaledVector(v, dt);
      this.bots(dt);
      this.grond = this.bodem();
      if (pos.y <= this.grond + 0.02) {
        // neer: zacht genoeg is landen, anders stuitert hij even
        const klap = -v.y;
        pos.y = this.grond;
        if (klap > 2.6) {
          v.y = klap * 0.22;
          this.stoot(klap / 7);
        } else if (hef <= 0) {
          this.staat = this.snelheid < 2.5 || kracht < 0.9;
          v.y = 0;
          v.x *= Math.exp(-dt * 4);
          v.z *= Math.exp(-dt * 4);
          if (this.staat) this.stoot(0.12);
        } else v.y = Math.max(0, v.y);
      }
    }
    this.schok *= Math.exp(-dt * 5);
  }
  /** het hoogste punt onder de schaatsen */
  bodem() {
    const s = Math.sin(this.kijk),
      c = Math.cos(this.kijk);
    let h = 0;
    for (const [a, b] of this.wat.steun)
      h = Math.max(h, this.M.dakhoogte(this.pos.x + c * a + s * b, this.pos.z - s * a + c * b));
    return h;
  }
  /** aan de rand van de wereld waait een steeds hardere wind terug naar het dorp */
  rand() {
    const [x0, y0, x1, y1] = this.M.I.rand,
      R = this.wat.ver;
    let dx = Math.max(x0 - R - this.pos.x, 0) - Math.max(this.pos.x - x1 - R, 0),
      dz = Math.max(-y1 - R - this.pos.z, 0) - Math.max(this.pos.z + y0 - R, 0);
    if (dx || dz) {
      // boven land waar je kunt komen waait het niet, ook als dat ver van het dorp ligt
      const [x, z] = this.M.naarLand(this.pos.x, this.pos.z, 0);
      if (Math.hypot(x - this.pos.x, z - this.pos.z) < Math.hypot(dx, dz)) [dx, dz] = [x - this.pos.x, z - this.pos.z];
    }
    this.buiten = dx || dz ? 1 : 0;
    return [klem(dx * 0.08, -16, 16), klem(dz * 0.08, -16, 16)];
  }
  /** muren, daken en kronen duwen terug */
  bots(dt = 1 / 60) {
    const { pos, v, M } = this;
    let nx = 0,
      nz = 0,
      n = 0;
    for (const [r, k, y] of this.wat.ringen)
      for (let i = 0; i < k; i++) {
        const w = (i / k) * 2 * Math.PI,
          c = Math.cos(w),
          s = Math.sin(w);
        if (M.hoogte(pos.x + c * r, pos.z + s * r) > pos.y + y) {
          nx -= c;
          nz -= s;
          n++;
        }
      }
    if (!n) return;
    const l = Math.hypot(nx, nz);
    if (l < 0.2) {
      // midden in een kroon of boven een dakrand: omhoog is de enige weg
      v.y = Math.max(v.y, 2.5);
      return;
    }
    nx /= l;
    nz /= l;
    const in_ = v.x * nx + v.z * nz;
    // wegduwen per tel, niet per beeld
    pos.x += nx * 7.2 * dt;
    pos.z += nz * 7.2 * dt;
    if (in_ < 0) {
      v.x -= nx * in_ * 1.35;
      v.z -= nz * in_ * 1.35;
      if (in_ < -2) this.stoot(Math.min(1, -in_ / 14));
    }
  }
  stoot(k) {
    if (k > this.schok) {
      this.schok = k;
      this.opStoot?.(k);
    }
  }
  plaats(dt) {
    const { toeren: t } = this,
      w = t * 38.7;
    this.hoek = (this.hoek + w * dt) % (Math.PI * 2);
    this.rotor.rotation.y = this.kop.rotation.y = this.hoek;
    this.staart.rotation.x += t * 60 * dt;
    // het oog volgt een blad tot een paar omwentelingen per seconde
    const vaag = klem((w - 5) / 9, 0, 1);
    this.bladMat.uniforms.uVaag.value = vaag;
    this.rotor.userData.schaduw.visible = vaag < 0.5;
    this.SU.uHoek.value = this.hoek;
    this.SU.uVeeg.value = Math.min(0.55, w * 0.032);
    this.SU.uZien.value = klem((w - 3) / 9, 0, 1);
    this.schijf.visible = w > 3;
    const i = this.in,
      kn = naar(dt, 9);
    for (const k of this.knuppels) {
      k.rotation.x += (-i.v * 0.16 - k.rotation.x) * kn;
      k.rotation.z += ((-i.z - i.d * 0.6) * 0.14 - k.rotation.z) * kn;
    }
    this.U.uFlits.value = t > 0.05 && this.tijd % 1.3 < 0.09 ? 1 : 0;
    this.U.uLamp.value.set(t > 0.05 ? 1 : 0, 0, 0, 0);
    const tr = this.schok * 0.05 * Math.sin(this.tijd * 61);
    this.e.set(this.neig + tr, this.kijk, this.rol + tr * 0.7);
    this.q.setFromEuler(this.e);
    const op = new T.Vector3(0, ZWAARTE, 0),
      p = new T.Vector3().copy(this.pos).add(op).sub(op.applyQuaternion(this.q));
    this.zet(p, this.q);
    this.midden.set(0, 1.5, 1.1).applyQuaternion(this.q).add(this.g.position);
    // de rotor blaast het gras plat
    this.M.U.uWas.value.set(this.pos.x, this.pos.z, klem(1 - (this.boven - 1) / 15, 0, 1) * t * t, 0);
  }
}
