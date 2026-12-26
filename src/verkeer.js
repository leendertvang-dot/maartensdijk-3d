// Auto's, fietsers en een trekker op de Dorpsweg, en de Tolakkerweg (zie rotonde.js en fietspad.js): rechts rijden, afstand houden, inhalen als het kan en stoppen voor jou.
import * as T from 'three';
import { Voertuig } from './voertuig.js';
import { AUTO_MAAT } from './dingen.js';
import { KOP, LICHT, VLAKTE } from './glsl.js';
import { Lijn, doorgaand, volg } from './weg.js';
import { Rotonde, NAAD } from './rotonde.js';
import { Trekker } from './trekker.js';

const klem = (v, a, b) => Math.max(a, Math.min(b, v)),
  naar = (dt, k) => 1 - Math.exp(-dt * k),
  RIJBAAN = 1.45, // auto's: zoveel meter rechts van het midden
  STROOK = 2.35; // fietsers: op de rode strook
// lengte, breedte en hoogte van de vier auto's uit bouw/model.py
export const MAAT = [
  [4.3, 1.8, 1.46],
  [4.65, 1.82, 1.45],
  [4.5, 1.86, 1.66],
  [4.9, 1.95, 1.95],
].map((m) => m.map((v) => v * AUTO_MAAT));
const JAS = [
    [0.035, 0.075, 0.2],
    [0.32, 0.04, 0.03],
    [0.05, 0.16, 0.12],
    [0.42, 0.3, 0.06],
    [0.1, 0.1, 0.11],
    [0.45, 0.44, 0.42],
  ],
  BROEK = [
    [0.03, 0.045, 0.09],
    [0.04, 0.04, 0.045],
    [0.16, 0.13, 0.09],
  ];

/** wie van deze rij staat hier? */
export function raakt(rij, x, z) {
  for (const a of rij) {
    const dx = x - a.x,
      dz = z - a.z;
    if (dx * dx + dz * dz > 9) continue;
    const s = Math.sin(a.kijk),
      c = Math.cos(a.kijk);
    if (Math.abs(dx * c - dz * s) < a.maat[1] / 2 && Math.abs(dx * s + dz * c) < a.maat[0] / 2) return a;
  }
  return null;
}

export class Fietser extends Voertuig {
  constructor(M, model, nr, soort, i) {
    super(M, model, nr);
    this.maat = [1.8, 0.62, 1.8];
    this.U.uLak.value.set(...JAS[i % JAS.length]);
    this.U.uLak2.value.set(...BROEK[i % BROEK.length]);
    this.U.uLamp.value.set(1, 0.6, 0, 0);
    this.kop = new T.Group();
    this.g.add(this.kop);
    const o = { schaduw: false },
      { assen, trap, heup, straal } = model,
      groep = (x, y, z, ouder = this.g) => {
        const g = new T.Group();
        g.position.set(-y, z, -x);
        ouder.add(g);
        return g;
      };
    this.deel('fiets', this.g, o);
    this.lijf = this.deel('lijf' + soort, this.kop, o);
    this.wielen = assen.map((x) => this.deel('wiel', groep(x, 0, straal), o));
    this.kruk = this.deel('kruk', groep(trap[0], 0, trap[1]), o);
    this.benen = [1, -1].map((s) => {
      const h = groep(heup[0], heup[1] * s, heup[2]),
        k = new T.Group();
      k.position.y = -model.dij;
      this.deel('dij', h, o);
      this.deel('scheen', k, o);
      h.add(k);
      return { s, h, k };
    });
    const grootte = 0.95 + ((i * 0.37) % 0.1);
    this.g.scale.setScalar(grootte);
    this.trap = i * 1.7;
    this.p = new T.Vector3();
    this.q = new T.Quaternion();
    this.e = new T.Euler(0, 0, 0, 'YXZ');
    this.tijd = i;
  }
  beweeg(x, y, z, kijk, v, hel, dt) {
    const m = this.model;
    this.tijd += dt;
    for (const w of this.wielen) w.rotation.x -= (v / m.straal) * dt;
    // trappen zolang er vaart in zit; stilstaan met een voet laag
    this.trap += (v > 0.6 ? v * 1.25 : 0) * dt;
    this.kruk.rotation.x = -this.trap;
    for (const { s, h, k } of this.benen) {
      // trapper in het vlak van de fiets: vooruit en omhoog ten opzichte van de heup
      const a = this.trap + (s > 0 ? Math.PI : 0),
        px = m.trap[0] + Math.cos(a) * m.kruk - m.heup[0],
        py = m.trap[1] - Math.sin(a) * m.kruk + 0.052 - m.heup[2],
        l = Math.min(Math.hypot(px, py), m.dij + m.scheen - 0.002),
        buig = Math.acos((m.dij ** 2 + l * l - m.scheen ** 2) / (2 * m.dij * l)),
        knie = Math.acos((m.dij ** 2 + m.scheen ** 2 - l * l) / (2 * m.dij * m.scheen)),
        lijn = Math.atan2(px, -py);
      h.rotation.x = lijn + buig;
      k.rotation.x = -(Math.PI - knie);
    }
    const w = Math.sin(this.trap) * 0.012 * Math.min(1, v / 3);
    this.kop.rotation.z = w;
    this.kop.position.x = -w * 0.9;
    this.zet(this.p.set(x, y, z), this.q.setFromEuler(this.e.set(0, kijk, hel + w * 0.4)));
  }
}

export class Verkeer {
  /** wegen uit wegen.json; kent M.D (auto's), M.I.namen; trekker = model, of niets als hij niet meedoet */
  constructor(M, wegen, leven, [autos, fietsers, tol] = [5, 4, 6], trekker = null) {
    this.M = M;
    this.g = new T.Group();
    M.voertuigen.add(this.g);
    this.lijn = new Lijn(doorgaand(wegen, M.I.namen.indexOf('Dorpsweg')));
    this.L = [];
    this.aan = true;
    const { lang } = this.lijn;
    this.rotonde = new Rotonde(wegen, M.I.namen, this.lijn, autos);
    for (let i = 0; i < autos + tol; i++) {
      // de eerste op de Dorpsweg, de rest op de Tolakkerweg
      const nr = i < autos ? 3 + i : 39 + i - autos,
        soort = [1, 0, 2, 3, 0, 1, 2, 0, 3, 1, 2][i],
        a = M.D.los(soort, [0, 4, 9, 6, 7, 2, 5, 0, 1, 8, 3][i], nr);
      this.g.add(a.g);
      const r = i % 2 ? 1 : -1;
      this.L.push({
        auto: a,
        nr,
        r,
        s: ((i + 0.35) / autos) * lang,
        o: r * RIJBAAN,
        v: 11,
        wens: 11.6 + ((i * 1.3) % 2),
        maat: MAAT[soort],
        nu: new T.Matrix4(),
        vorig: new T.Matrix4(),
        rol: 0,
        wacht: 0,
      });
      if (i >= autos) this.rotonde.begin(this.L[i], i - autos, tol);
    }
    for (let i = 0; i < fietsers; i++) {
      const f = new Fietser(M, leven, 9 + i, [1, 0, 2, 1][i], i),
        r = i % 2 ? -1 : 1;
      this.g.add(f.g);
      this.L.push({
        fiets: f,
        nr: 9 + i,
        r,
        s: ((i + 0.6) / fietsers) * lang,
        o: r * STROOK,
        baan: -STROOK, // op de terugweg
        v: 4.6,
        wens: 4.4 + ((i * 0.7) % 1.3),
        maat: f.maat,
        nu: f.nu,
        vorig: f.vorig,
        wacht: 0,
      });
    }
    if (trekker) {
      const t = new Trekker(M, trekker, leven, 22);
      this.g.add(t.g);
      this.L.push({
        trekker: t,
        nr: 22,
        r: 1,
        s: lang * 0.3,
        o: RIJBAAN,
        v: 6.5,
        wens: 6.9, // 25 km/u
        maat: t.maat,
        wacht: 0,
      });
    }
    this.u = {};
    for (const a of this.L) {
      const p = (a.route?.lijn || this.lijn).op(a.s, a.o, {});
      Object.assign(a, { x: p.x, z: p.z, kijk: Math.atan2(-p.dx * a.r, -p.dz * a.r), vo: 0, sprong: true });
    }
    // een trekker met kipper is twee stukken, de rest is er een
    this.stukken = this.L.flatMap((a) => a.trekker?.stukken || [a]);
    this.schaduw = new Schaduwen(M, this.stukken.length);
    this.g.add(this.schaduw.o);
  }
  toon(a) {
    this.aan = a;
    this.g.visible = a;
  }
  /** jij: lopend, op de fiets of in een voertuig; jij = {x, z, vx, vz, maat} of niets als je vliegt */
  tik(dt, jij, stil = [], overweg = null) {
    if (!this.aan) return;
    const { lijn, L } = this,
      los = [],
      los0 = (jij ? [jij, ...stil] : stil).map((j) => ({
        ...{ vx: 0, vz: 0, ...j },
        eigen: true,
        lopend: j === jij && j.maat[1] < 0.65,
      })),
      nieuw = new Set(L.filter((a) => !a.route));
    for (const j of jij ? [jij, ...stil] : stil) {
      const [s, o, e] = lijn.bij(j.x, j.z);
      if (e > 7) continue;
      const p = lijn.op(s, 0, {});
      los.push({ s, o, vs: (j.vx || 0) * p.dx + (j.vz || 0) * p.dz, maat: j.maat, eigen: true });
    }
    // wie van de rotonde komt of hem op gaat, hoort er ook bij
    for (const b of L) {
      if (!b.route || b.x < -1335) continue;
      const [s, o, e] = lijn.bij(b.x, b.z);
      if (e < 4)
        los.push({
          s,
          o,
          r: b.route.tot === 'dorp' ? 1 : -1,
          vs: b.v * (b.route.tot === 'dorp' ? 1 : -1),
          maat: b.maat,
        });
    }
    for (const a of L) {
      if (a.route) continue;
      const w = a.maat[1],
        snel = !a.fiets,
        baan = a.r * (snel ? RIJBAAN : STROOK);
      let kop = null,
        tegen = 1e9,
        doel = baan;
      // wie zit er voor me, en komt er iemand aan?
      const langs = (b, vs, eigen) => {
        const ds = (b.s - a.s) * a.r,
          half = (a.maat[0] + b.maat[0]) / 2;
        // ook wie stilstaat voor de overweg is een tegenligger
        if (
          (vs * a.r < -1 || b.r === -a.r) &&
          ds > -8 &&
          ds < 500 &&
          Math.abs(b.o - baan + a.r * 1.2) < (w + b.maat[1]) / 2 + 0.4
        )
          tegen = Math.min(tegen, ds);
        if (ds <= 0 || ds > 90) return;
        const opzij = (o) => Math.abs(b.o - o) < (w + b.maat[1]) / 2 + (eigen ? 0.55 : 0.3);
        if (!opzij(a.o) && !opzij(a.inhaal ?? baan)) return;
        const gat = ds - half;
        if (!kop || gat < kop.gat) kop = { gat, v: vs * a.r, b, eigen };
      };
      for (const b of L) if (b !== a && !b.route) langs(b, b.v * b.r, false);
      for (const b of los) langs(b, b.vs, b.eigen);
      // rood licht op de overweg: wachten voor de streep, tenzij remmen niet meer lukt
      const streep = overweg?.rood ? overweg.tot(a.s, a.r) - a.maat[0] / 2 : -9;
      if (streep < -0.8) a.wachtRood = false;
      else if (streep < 90 && (a.wachtRood || streep > (a.v * a.v) / (snel ? 9 : 5))) {
        a.wachtRood = true;
        if (!kop || streep < kop.gat) kop = { gat: streep, v: 0, b: { o: a.o, maat: a.maat }, rood: true };
      }
      // langzaam verkeer inhalen als de andere helft vrij is
      const traag = kop && kop.v < a.wens - 2.5;
      // reken uit hoe ver er vrij moet zijn: langs een fietser ben je zo, langs een trekker met kipper duurt het
      let ruimte = 60 + a.v * 4,
        spoor = 130;
      if (traag && snel) {
        const duur = (kop.gat + kop.b.maat[0] + a.maat[0] + 6) / (a.wens - Math.max(0, kop.v)) + 2;
        spoor = Math.max(spoor, 40 + duur * a.wens);
        ruimte = Math.max(ruimte, 20 + duur * (a.wens + 13));
      }
      if (a.inhaal === undefined) {
        if (
          traag &&
          !kop.rood &&
          !(overweg && overweg.tot(a.s, a.r) < spoor && overweg.tot(a.s, a.r) > -40) &&
          // vlak voor de rotonde niet meer inhalen: daar moet je weer op je eigen helft zitten
          !(snel && a.r < 0 && a.s - NAAD < spoor) &&
          kop.gat < (snel ? 26 : 9) &&
          tegen > ruimte &&
          (!kop.eigen || Math.abs(kop.v) > 0.5 || a.wacht > 2.5)
        ) {
          const o = kop.b.o - a.r * ((w + kop.b.maat[1]) / 2 + (snel ? 0.85 : 0.5));
          if (o * a.r > -1.7) a.inhaal = Math.abs(o) > Math.abs(baan) && o * a.r > 0 ? baan : o;
        }
      } else {
        let vrij = true;
        for (const b of [...L, ...los]) {
          if (b === a || b.route) continue;
          const ds = (b.s - a.s) * a.r;
          if (ds > -(a.maat[0] + b.maat[0]) / 2 - 1.5 && ds < 24 && Math.abs(b.o - baan) < (w + b.maat[1]) / 2 + 0.4)
            vrij = false;
        }
        if (vrij) a.inhaal = undefined;
      }
      doel = a.inhaal ?? baan;
      volg(a, kop, dt, a.wens, snel ? 1.7 : 0.9, snel ? 8 : 4);
      if (snel) this.toeter(a, kop?.eigen && a.wacht > 5, dt);
      const oud = a.o;
      // wie neus aan neus vaststaat op de verkeerde helft, draait langzaam terug naar zijn eigen kant
      const stuur = Math.max(Math.min(1, a.v / 2.5), a.wacht > 3 && a.inhaal === undefined ? 0.35 : 0);
      a.vo = (a.vo || 0) + (klem((doel - a.o) * 0.9, -1.3, 1.3) * stuur - (a.vo || 0)) * naar(dt, 2.5);
      a.o += a.vo * dt;
      a.s += a.v * a.r * dt;
      if (a.r < 0 && a.s < (a.fiets ? this.rotonde.fietsen.naad : NAAD)) this.rotonde.over(a);
      else if (a.s > lijn.lang && !this.rotonde.terug(a, L)) a.s = lijn.lang;
      this.plaats(a, a.route || a.sprong ? a.o : oud, dt);
    }
    // de Tolakkerweg en de rotonde
    for (const a of L) {
      a.vx = -Math.sin(a.kijk) * a.v;
      a.vz = -Math.cos(a.kijk) * a.v;
    }
    const weg = [...L, ...los0];
    for (const a of L) {
      if (!a.route || nieuw.has(a)) continue;
      const oud = this.rotonde.rijd(a, weg, dt);
      if (!a.fiets)
        this.toeter(a, a.wacht > 5 && a.wijk === undefined && jij && Math.hypot(jij.x - a.x, jij.z - a.z) < 9, dt);
      this.rotonde.eind(a, L);
      this.plaats(a, a.route ? oud : a.o, dt);
    }
  }
  /** wie lang voor jou staat te wachten, toetert */
  toeter(a, moe, dt) {
    if (moe && !(a.toet > 0)) {
      a.toet = 7 + Math.random() * 5;
      this.opToeter?.(a);
    }
    a.toet = (a.toet || 0) - dt;
  }
  /** zet het model neer waar a op zijn lijn is */
  plaats(a, oud, dt) {
    const lijn = a.route?.lijn || this.lijn;
    const p = lijn.op(a.s, a.o, this.u),
      kijk =
        Math.atan2(-(p.dx * a.r), -(p.dz * a.r)) - Math.atan2((a.o - oud) * a.r, Math.max(a.v, 1.5) * dt || 1) * 0.9;
    a.x = p.x;
    a.z = p.z;
    const y = this.M.ophoging?.(p.x, p.z) || 0;
    a.kijk = kijk;
    if (a.trekker) {
      a.trekker.sprong = a.sprong;
      a.trekker.rijd(a, lijn, dt);
      for (const s of a.trekker.stukken) s.v = a.v;
    } else if (a.fiets) {
      a.fiets.sprong ||= a.sprong;
      a.fiets.beweeg(p.x, 0.02 + y, p.z, kijk, a.v, klem(-a.vo * a.r * 0.08, -0.12, 0.12), dt);
    } else {
      a.rol += (a.v / 0.33) * dt;
      a.auto.zet(p.x, 0.02 + y, p.z, kijk, a.rol, a.rem);
      a.vorig.copy(a.nu);
      a.nu.makeRotationY(kijk).setPosition(p.x, y, p.z);
      if (a.sprong) a.vorig.copy(a.nu);
    }
    a.sprong = false;
  }
  /** voor het tekenen: detail naar afstand */
  bij(oog, f) {
    if (!this.aan) return;
    const { blik } = this.M;
    for (const a of this.L) {
      const d = Math.hypot(a.x - oog.x, a.z - oog.z, oog.y);
      const ziet = blik.ziet(a.x, 1, a.z, a.trekker ? 12 : 4);
      if (a.trekker) a.trekker.bij(ziet ? d : Infinity, f);
      else if (a.fiets) a.fiets.g.visible = ziet && d < 420 * f;
      else a.auto.bij(ziet ? d : Infinity, f);
    }
    this.schaduw.zet(this.stukken, oog);
  }
  dingen() {
    return this.aan ? this.stukken.map((a) => [a.nr, a.nu, a.vorig]) : [];
  }
  /** staat hier een rijdende auto, fietser of trekker? */
  raak(x, z, h) {
    if (!this.aan || h > 2) return null;
    return raakt(this.stukken, x, z);
  }
  /** de trekker, voor het motorgeluid */
  get boer() {
    const a = this.aan && this.L.find((q) => q.trekker);
    return a && { x: a.x, z: a.z, v: a.v, toeren: 950 + a.v * 130, gas: a.rem ? 0 : 0.45 };
  }
  /** dichtstbijzijnde auto, voor het geluid */
  dichtbij(x, z) {
    let b = null;
    if (this.aan)
      for (const a of this.L) {
        const d = Math.hypot(a.x - x, a.z - z);
        if (!a.fiets && (!b || d < b.d)) b = { d, a };
      }
    return b;
  }
}

// Schaduw onder en naast het verkeer: per vlak wordt uitgerekend of de zon achter de auto zit
export class Schaduwen {
  constructor(M, n, hoog = 0.045) {
    const g = new T.InstancedBufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), 2));
    g.setIndex([0, 2, 1, 0, 3, 2]);
    this.A = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(T.DynamicDrawUsage);
    this.B = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(T.DynamicDrawUsage);
    g.setAttribute('i_a', this.A);
    this.Y = new T.InstancedBufferAttribute(new Float32Array(n), 1).setUsage(T.DynamicDrawUsage);
    g.setAttribute('i_b', this.B);
    g.setAttribute('i_y', this.Y); // hoogte van de weg eronder
    g.instanceCount = 0;
    g.boundingSphere = new T.Sphere();
    const m = new T.RawShaderMaterial({
      glslVersion: T.GLSL3,
      uniforms: M.U,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.CustomBlending,
      blendSrc: T.ZeroFactor,
      blendDst: T.SrcColorFactor,
      // alfa 19 zegt tegen beeld.js dat de grond hier snel verandert
      blendSrcAlpha: T.OneFactor,
      blendDstAlpha: T.ZeroFactor,
      vertexShader:
        KOP +
        `
          in vec2 position;
          in vec4 i_a,i_b;
          in float i_y;
          uniform mat4 viewMatrix,projectionMatrix;
          uniform vec3 uZon;
          out vec2 vL;
          out vec3 vP;
          flat out vec3 vM,vZ;
          flat out float vF,vS;
          void main(){
            vS=i_a.w;
            // het vlak loopt van de auto af, weg van de zon, zover als de schaduw reikt
            vec2 z=-normalize(uZon.xz),q=vec2(-z.y,z.x);
            float r=length(i_b.xy)*.5+.35+i_a.w*.06,l=i_b.z/uZon.y*length(uZon.xz)+.4;
            vec2 w=q*position.x*r+z*(position.y>0.?r+l:-r);
            vP=vec3(i_a.x+w.x,${hoog.toFixed(3)}+i_y,i_a.y+w.y);
            float c=cos(i_a.z),s=sin(i_a.z);
            mat2 R=mat2(c,s,-s,c);
            vL=R*w;
            vZ=vec3(R*uZon.xz,uZon.y).xzy;
            vM=i_b.xyz;
            vF=i_b.w;
            gl_Position=projectionMatrix*(viewMatrix*vec4(vP,1.));
            gl_Position.z-=.00004*gl_Position.w;
          }
        `,
      fragmentShader:
        KOP +
        LICHT +
        VLAKTE +
        `
          in vec2 vL;
          in vec3 vP;
          flat in vec3 vM,vZ;
          flat in float vF,vS;
          out vec4 o;
          // hoeveel van de zonnestraal door een blok gaat, met zachte randen
          float blok(vec2 p,vec2 a,float h0,float h1){
            float t0=h0/vZ.y,t1=h1/vZ.y;
            vec2 u=p+vZ.xz*t0,v=p+vZ.xz*t1,d=v-u;
            vec2 i=1./(abs(d)+1e-4)*(step(0.,d)*2.-1.),n=(-a-u)*i,f=(a-u)*i,lo=min(n,f),hi=max(n,f);
            float x=max(max(lo.x,lo.y),0.),y=min(min(hi.x,hi.y),1.);
            return smoothstep(-.02,.16,(y-x)*length(d));
          }
          void main(){
            vec2 h=vM.xy*.5;
            float s=vF>.5?max(blok(vL-vec2(0.,.05),vec2(.15,.22),.85,1.75),blok(vL,vec2(.035,.85),.05,.85)*.6)
              :max(blok(vL,h*vec2(.93,.96),.18,vM.z*.60),blok(vL-vec2(0.,h.y*.16),h*vec2(.80,.56),vM.z*.55,vM.z*.97));
            vec2 q=abs(vL)-h+.25;
            float r=length(max(q,0.))+min(max(q.x,q.y),0.)-.25;
            float ao=vF>.5?mix(.72,1.,smoothstep(-.10,.35,r+.12)):mix(.16,1.,smoothstep(-.42,.42,r));
            vec4 l1,l2;
            plek(vP,l1,l2);
            float zl=zonvrij(vP,vec3(0.,1.,0.)),om=omgevingp(vec3(0.,1.,0.),l1,l2).g+.02,zo=EZ.g*uZon.y*zl;
            float k=(om*ao+zo*(1.-s))/(om+zo);
            float d=distance(vP,uOog);
            o=vec4(vec3(mix(pow(clamp(k,0.,1.),.62),1.,smoothstep(220.,420.,d))),vS>.2?236./255.:1.);
          }
        `,
    });
    this.o = new T.Mesh(g, m);
    this.o.frustumCulled = false;
    this.o.renderOrder = 7;
    this.gg = g;
  }
  zet(L, oog) {
    let n = 0;
    for (const a of L) {
      if (Math.hypot(a.x - oog.x, a.z - oog.z) > 420) continue;
      this.A.setXYZW(n, a.x, a.z, a.kijk, a.v);
      this.B.setXYZW(n, a.maat[1], a.maat[0], a.maat[2], a.fiets ? 1 : 0);
      this.Y.setX(n, a.y || 0);
      n++;
    }
    this.gg.instanceCount = n;
    this.o.visible = n > 0;
    this.A.needsUpdate = this.B.needsUpdate = this.Y.needsUpdate = true;
  }
}
