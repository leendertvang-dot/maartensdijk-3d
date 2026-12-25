// De F-35: hangt en stijgt op zijn straal, en vliegt op zijn vleugels zodra hij snelheid heeft.
import * as T from 'three';
import { Heli } from './heli.js';
import { KOP } from './glsl.js';
import { Flares } from './flares.js';

const G = 9.81,
  TOP = 230, // 830 km/u, zo hard gaat hij uit zichzelf
  TOPNA = 360, // met naverbrander: 1300 km/u, laag bij de grond is dat ook het echte maximum
  GELUID = 340, // de geluidssnelheid
  MAXG = 7, // meer mag een F-35B niet
  LAAG = 11, // meters boven de daken en bomen bij laagvliegen
  LADING = 60, // flares aan boord
  SALVO = [5, 0.15], // vijf keer een links en een rechts
  LOS = [48, 95], // tussen deze snelheden neemt de vleugel het over van de straal
  PLAFOND = 3000;
const klem = (v, a, b) => Math.max(a, Math.min(b, v)),
  hoekje = (a) => Math.atan2(Math.sin(a), Math.cos(a)),
  naar = (dt, k) => 1 - Math.exp(-dt * k),
  zacht = (t) => t * t * (3 - 2 * t);
const WAT = {
  soort: 'f35',
  nr: 25,
  breedte: 8.6,
  voet: [1.5, 6.6],
  voorJe: 16,
  steun: [
    [0, 0],
    [0, -4.5],
    [1.5, 1.4],
    [-1.5, 1.4],
    [0, 5.5],
  ],
  ruimte: [
    [0, 1, 0.3],
    [1.6, 8, 0.3],
    [4, 12, 0.9],
    [6.3, 18, 1.2],
    [8.2, 22, 2],
  ],
  ringen: [
    [2, 8, 0.6],
    [5, 14, 1.6],
    [7.4, 18, 1.8],
  ],
  ver: 5000,
};
// de hete straal: een kegel die optelt bij wat erachter zit
const vlamVert =
    KOP +
    `
      in vec3 position;
      uniform mat4 modelMatrix,viewMatrix,projectionMatrix;
      out vec3 vL;
      void main(){
        vL=position;
        gl_Position=projectionMatrix*(viewMatrix*(modelMatrix*vec4(position,1.)));
      }
    `,
  vlamFrag =
    KOP +
    `
      in vec3 vL;
      uniform float uKracht,uTijd,uNa;
      out vec4 o;
      void main(){
        float l=vL.z,r=length(vL.xy)/.46;
        // lichte ruiten in de straal, naar achteren uitdovend
        float ruit=.55+.45*sin(l*7.-r*1.4+sin(uTijd*47.)*.25);
        float k=uKracht*pow(max(1.-l,0.),1.6)*(.75+.5*ruit)*(.93+.07*sin(uTijd*83.));
        vec3 c=mix(vec3(1.,.42,.12),vec3(.55,.62,1.),smoothstep(.0,.5,l)*.55)*k;
        // naverbrander: schokruiten, een rij felle schijven in de vlam
        float s=l*7.,f=fract(s)-.5,schijf=exp(-f*f*30.)*exp(-l*2.2);
        c+=uNa*(vec3(.9,.95,1.)*schijf+vec3(1.,mix(.52,.2,smoothstep(0.,.6,l)),.12)*pow(max(1.-l,0.),1.5)*.75);
        k+=uNa*(schijf+.1*(1.-l));
        if(k<.01)discard;
        // dekt af wat erachter zit, anders kleurt gras de vlam groen
        o=vec4(min(c,vec3(1.)),min(1.,max(c.r,c.b)*.9));
      }
    `;

export class F35 extends Heli {
  constructor(M, model) {
    super(M, model, WAT);
    this.beeld = { neus: [0, 0.75, -6.4], ver: 19, op: 1.1, ruim: 9, boven: 70, langs: 11, buig: -0.2 };
    this.hang = 1; // 1 = op de straal, 0 = op de vleugels
    this.wielen = 1; // 1 = uit
    this.duw = 0;
    this.naduw = 0; // naverbrander, 0 tot 1
    this.g_ = 1; // wat de vlieger voelt, in g
    this.laag = false; // zelf laag over de daken blijven
    this.gevaar = false;
    this.aantalFlares = LADING;
    this.salvo = 0;
    this.sporen = new Flares(M);
    this.hulp = [0, 1, 2].map(() => new T.Vector3());
  }
  /** een salvo flares; geeft of er nog waren */
  flares() {
    if (this.staat || this.salvo || !this.aantalFlares) return false;
    this.salvo = SALVO[0];
    this.salvoT = 0;
    return true;
  }
  /** laagvliegen aan of uit */
  scheer(aan = !this.laag) {
    this.laag = aan && !this.staat && !this.landt;
    return this.laag;
  }
  /** plek op het toestel naar de wereld: rechts, omhoog, achteruit */
  plek(h, x, y, z) {
    return h.set(x, y, z).applyQuaternion(this.g.quaternion).add(this.g.position);
  }
  /** flares, rook, opgejaagd stof en damp aan de vleugels */
  sporenBij(dt) {
    const { v, sporen, boven, pos } = this,
      [a, b, c] = this.hulp,
      vaart = this.snelheid;
    if (this.salvo && (this.salvoT -= dt) <= 0) {
      this.salvo--;
      this.salvoT = SALVO[1];
      for (const k of [1, -1]) {
        if (!this.aantalFlares) break;
        this.aantalFlares--;
        this.plek(a, k * 1.5, 1.35, 3.6);
        // schuin omlaag naar buiten
        b.set(k * (15 + Math.random() * 5), -13 - Math.random() * 5, 4).applyQuaternion(this.g.quaternion);
        sporen.schiet(a, b.add(v));
      }
      this.opEffect?.('flare');
    }
    if (this.staat && !this.motor) this.aantalFlares = LADING; // op de grond wordt hij weer gevuld
    sporen.damp(
      dt,
      [this.plek(a, 5.25, 1.95, 2.9), this.plek(b, -5.25, 1.95, 2.9)],
      klem((this.g_ - 3.2) / 3, 0, 1) * klem((vaart - 90) / 60, 0, 1) * 0.75,
    );
    // vlak boven de grond jaagt hij stof op: een wolk eromheen bij het hangen, een spoor erachter met vaart
    const hangt = this.hang > 0.5 && this.toeren > 0.6 && boven < 11,
      scheert = vaart > 110 && boven < 17 && pos.y < 32;
    this.stofT = (this.stofT || 0) + dt * (hangt ? 46 * (1 - boven / 13) : scheert ? 60 : 0);
    for (; this.stofT > 1; this.stofT--) {
      const w = Math.random() * 6.283,
        r = 2 + Math.random() * 3,
        achter = scheert ? (14 + Math.random() * vaart * dt) / vaart : 0;
      c.set(pos.x - v.x * achter + Math.cos(w) * r, 0, pos.z - v.z * achter + Math.sin(w) * r);
      const s = hangt ? 11 : 3.5;
      sporen.puf(c.x, this.grond + 0.5, c.z, {
        vx: Math.cos(w) * s + (scheert ? v.x * 0.06 : 0),
        vy: scheert ? 2.4 : 0.8,
        vz: Math.sin(w) * s + (scheert ? v.z * 0.06 : 0),
        duur: 1.3 + Math.random() * 0.8,
        van: 0.8,
        tot: scheert ? 4.6 : 3.4,
        dek: scheert ? 0.2 : 0.15,
        stof: 0.75,
      });
    }
    sporen.tik(dt);
  }
  bouw(model) {
    const { uMa, uMb } = this.U;
    // matte verf in twee tinten grijs, zonder glanslaag; de tweede stof is lak2
    this.U.uLak.value.set(0.03, 0.0345, 0.0395);
    this.U.uLak2.value.set(0.056, 0.063, 0.07);
    uMa.value[1].w = 0.82;
    uMb.value[1].x = 0;
    uMb.value[1].y = 0;
    this.anker = this.g;
    for (const n of ['romp', 'binnen', 'glas']) this.deel(n);
    this.piloot = this.deel('piloot', null, { schaduw: false });
    const groep = ([x, y, z], ...delen) => {
      const g = new T.Group();
      g.position.set(-y, z, -x);
      this.g.add(g);
      for (const n of delen) this.deel(n, g);
      return g;
    };
    this.klep = groep(model.klep, 'klep');
    this.fan = groep(model.fan, 'fan');
    this.straal = groep(model.straal, 'straal');
    const [x, y, z] = model.hoofdwiel;
    this.poten = [groep(model.neuswiel, 'neuspoot'), groep([x, y, z], 'poot'), groep([x, -y, z], 'poot')];
    this.VU = { ...this.M.U, uKracht: { value: 0 }, uNa: { value: 0 } };
    const kegel = new T.CylinderGeometry(0.16, 0.46, 1, 20, 8, true).rotateX(Math.PI / 2).translate(0, 0, 0.5);
    this.vlam = new T.Mesh(
      kegel,
      new T.RawShaderMaterial({
        glslVersion: T.GLSL3,
        vertexShader: vlamVert,
        fragmentShader: vlamFrag,
        uniforms: this.VU,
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
    this.vlam.position.z = 1.35;
    this.vlam.frustumCulled = false;
    this.vlam.renderOrder = 13;
    this.straal.add(this.vlam);
  }
  neerzetten(x, z, kijk) {
    this.hang = this.wielen = 1;
    this.duw = this.naduw = this.salvo = 0;
    this.g_ = 1;
    this.laag = this.gevaar = false;
    super.neerzetten(x, z, kijk);
  }
  /** meteen in de lucht, vliegend op zijn vleugels: voor het begin van het ringenspel */
  inLucht({ x, y, z, kijk, vaart }) {
    this.neerzetten(x, z, kijk);
    this.pos.y = y;
    this.v.set(-Math.sin(kijk) * vaart, 0, -Math.cos(kijk) * vaart);
    this.staat = false;
    this.toeren = this.motor = 1;
    this.hang = this.wielen = 0;
    this.grond = this.bodem();
    this.plaats(0);
  }
  /** landen: eerst afremmen, dus het doel ligt verder weg naarmate hij harder gaat; altijd waar je kunt lopen */
  land(x, z) {
    if (this.staat || this.landt) return;
    const [x0, y0, x1, y1] = this.M.land,
      weg = 1 + this.snelheid / 30;
    x ??= this.x + this.v.x * weg;
    z ??= this.z + this.v.z * weg;
    this.laag = false;
    super.land(klem(x, x0 + 90, x1 - 90), klem(z, 90 - y1, -90 - y0));
  }
  /** wat er in de komende seconden onder en voor hem ligt */
  vooruit(tijd) {
    let h = this.grond;
    for (let t = tijd / 6; t <= tijd; t += tijd / 6)
      h = Math.max(h, this.M.hoogte(this.x + this.v.x * t, this.z + this.v.z * t));
    return h;
  }
  stuurZelf() {
    const [x, z] = this.landt,
      dx = x - this.x,
      dz = z - this.z,
      d = Math.hypot(dx, dz) || 1,
      s = Math.sin(this.kijk),
      c = Math.cos(this.kijk),
      mis = hoekje(Math.atan2(-dx, -dz) - this.kijk),
      // van ver met de neus vooruit, het laatste stuk zweeft hij er recht naartoe
      ver = d > 45,
      wil = d < 9 ? d * 0.5 : Math.min(TOP * 0.7, Math.sqrt(d - 4.5) * 3.1),
      vaart = ver ? Math.max(12, wil * Math.max(0, Math.cos(mis)) ** 2) : wil,
      hoog = this.vooruit(3) + (ver ? 32 : 16);
    return {
      vf: ver ? vaart : (-s * dx - c * dz) * (wil / d),
      vs: ver ? 0 : (c * dx - s * dz) * (wil / d),
      d: ver ? klem(mis * 1.5, -1, 1) : 0,
      h: d < 1.4 && this.snelheid < 2 ? -1 : klem((hoog - this.pos.y) * 0.09, d < 45 ? -0.7 : -0.5, 1),
    };
  }
  stap(dt) {
    const i = this.in,
      { v, pos } = this;
    this.tijd += dt;
    this.toeren += klem((this.motor ? 1 : 0) - this.toeren, -dt * 0.2, dt * 0.32);
    if (this.landt && (i.h > 0 || Math.abs(i.v) > 0.3)) this.landt = null; // zelf ingrijpen mag altijd
    const kracht = klem((this.toeren - 0.8) / 0.15, 0, 1),
      zelf = this.landt ? this.stuurZelf() : null,
      hef = zelf ? zelf.h : i.h,
      s = Math.sin(this.kijk),
      c = Math.cos(this.kijk),
      vf = -s * v.x - c * v.z,
      vs = c * v.x - s * v.z,
      grens = this.rand();
    this.grond = this.bodem();
    let gas = 0,
      na = 0,
      last = 1;
    this.gevaar = false;
    if (this.staat) {
      v.set(0, 0, 0);
      this.neig += (0 - this.neig) * naar(dt, 6);
      this.rol += (0 - this.rol) * naar(dt, 6);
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
      this.hang = 1 - zacht(klem((vf - LOS[0]) / (LOS[1] - LOS[0]), 0, 1));
      const { hang } = this;
      // vooruit geeft gas, achteruit remt af; loslaten houdt de vaart vast, en bij lage snelheid gaat hij stilhangen
      let af;
      if (zelf) af = klem((zelf.vf - vf) * 0.9, -26, 16);
      else if (i.v > 0) {
        // vol gas vasthouden steekt de naverbrander aan, maar alleen op de vleugels en niet in de hangstand
        this.vol = i.v > 0.85 && hang < 0.4 ? (this.vol || 0) + dt : 0;
        na = this.vol > 0.45 ? 1 : 0;
        const top = na ? TOPNA : TOP;
        af = i.v * (11 + 5 * (1 - hang) + 14 * this.naduw) * klem((top - vf) / 25, vf > TOP ? -0.15 : -1, 1);
      } else if (i.v < 0) af = vf > 1 ? i.v * (9 + 17 * (1 - hang)) : klem((i.v * 12 - vf) * 0.8, -5, 5);
      else af = -vf * 0.55 * hang - 0.6 * (1 - hang);
      if (!(i.v > 0)) this.vol = 0;
      gas = zelf ? klem(af / 24, 0, 1) : Math.max(klem(af / 30, 0, 1), i.v > 0 ? i.v * 0.75 : 0);
      // draaien: hoe harder hij gaat, hoe ruimer de bocht en hoe schuiner hij hangt
      const maxD = Math.min(0.95, 64 / Math.max(40, Math.abs(vf))),
        wilD = (zelf ? zelf.d * maxD : -i.d * maxD) * kracht;
      this.draai += (wilD - this.draai) * naar(dt, 1.9 + 0.8 * hang);
      this.kijk += this.draai * dt;
      const doelS = (zelf ? zelf.vs : i.z * 12) * hang,
        as = klem((doelS - vs) * (0.9 + 1.6 * (1 - hang)), -8 - 30 * (1 - hang), 8 + 30 * (1 - hang)),
        nf = vf + af * dt * kracht,
        ns = vs + as * dt * kracht,
        s2 = Math.sin(this.kijk),
        c2 = Math.cos(this.kijk);
      v.x = -s2 * nf + c2 * ns + grens[0] * dt * 2;
      v.z = -c2 * nf - s2 * ns + grens[1] * dt * 2;
      // stijgen en dalen: stilhangend op de straal, met vaart door de neus op te trekken of te laten zakken
      const h = this.boven,
        zak = Math.min(7 + 0.42 * vf, 1.1 + h * (0.55 + 0.35 * (1 - hang))),
        op = (9 + (0.42 + 0.3 * this.naduw) * Math.max(0, vf)) * klem((PLAFOND - pos.y) / 120, 0, 1);
      let wilH = hef > 0 ? hef * op : hef * Math.max(1.1, zak);
      // vlak boven de daken trekt hij met vaart zelf op
      const inDeWeg = !zelf && vf > 30 ? this.vooruit(2.2) : 0;
      if (this.laag && (hef > 0.3 || hang > 0.6)) this.laag = false; // omhoog trekken zet het laagvliegen uit
      if (this.laag && hef >= 0) {
        // over daken en bomen heen, en erachter meteen weer omlaag
        const mis = Math.max(inDeWeg, this.vooruit(1)) + LAAG - pos.y;
        wilH = klem(mis * (mis > 0 ? 1.5 : 0.7), -38, 75);
      } else if (hef >= 0 && inDeWeg) wilH = Math.max(wilH, klem((inDeWeg + 9 - pos.y) * 0.9, 0, 45));
      // waarschuwen als hij binnen anderhalve tel ergens tegenaan komt
      this.gevaar = !zelf && vf > 60 && pos.y + v.y * 1.4 < (v.y < -4 ? this.vooruit(1.5) + 1 : 0);
      // de bocht en het optrekken samen mogen niet boven de 7 g komen
      const inBocht = (this.draai * vf) / G,
        ruimte = Math.max(12, (Math.sqrt(Math.max(1, MAXG ** 2 - inBocht ** 2)) - 1) * G),
        trek = 7 + Math.min(38, ruimte) * (1 - hang),
        omhoog = klem((wilH - v.y) * 2, -Math.min(trek, 36), trek);
      last = Math.min(MAXG, Math.hypot(inBocht, 1 + omhoog / G));
      if (omhoog < -G) last = 1 + omhoog / G;
      v.y += omhoog * dt * kracht - G * (1 - kracht) * dt;
      const klim = Math.atan2(v.y, Math.max(30, vf)),
        zweef = Math.sin(this.tijd * 1.1) * 0.006 * hang,
        neigDoel = klim * (1 - hang) + klem(-af * 0.012, -0.13, 0.13) * hang + 0.05 * (1 - hang) + zweef,
        rolDoel = klem(Math.atan((this.draai * vf) / G) * (1 - hang * 0.4) - as * 0.012 * hang, -1.3, 1.3);
      this.neigV += ((neigDoel - this.neig) * 14 - this.neigV * 7) * dt;
      this.rolV += ((rolDoel - this.rol) * 16 - this.rolV * 7.4) * dt;
      this.neig += this.neigV * dt;
      this.rol += this.rolV * dt;
      // kleine stappen, anders schiet hij met deze vaart door een huis heen
      const n = Math.max(1, Math.ceil((v.length() * dt) / 1.5));
      for (let k = 0; k < n; k++) {
        pos.addScaledVector(v, dt / n);
        this.bots(dt / n);
      }
      this.grond = this.bodem();
      if (pos.y <= this.grond + 0.02) this.raakGrond(dt, hef);
    }
    this.duw += (gas - this.duw) * naar(dt, 5);
    if (na && this.naduw < 0.05 && !this.brandt) {
      this.brandt = true;
      this.stoot(0.45);
      this.opEffect?.('naverbrander');
    } else if (!na) this.brandt = false;
    this.naduw += (na - this.naduw) * naar(dt, na ? 7 : 4);
    this.g_ += (last - this.g_) * naar(dt, 6);
    const snel = this.snelheid > GELUID;
    if (snel && !this.wasSnel) this.opEffect?.('knal');
    this.wasSnel = snel || (this.wasSnel && this.snelheid > GELUID - 12);
    this.schok *= Math.exp(-dt * 5);
  }
  /** neerkomen: zacht en langzaam is landen, anders rolt of stuitert hij door */
  raakGrond(dt, hef) {
    const { v, pos } = this,
      klap = -v.y;
    pos.y = this.grond;
    if (klap > 3.5) {
      v.y = Math.min(9, klap * 0.3);
      this.stoot(klap / 14);
    } else if (hef <= 0) {
      this.staat = this.snelheid < 2.5;
      v.y = 0;
      v.x *= Math.exp(-dt * 0.9);
      v.z *= Math.exp(-dt * 0.9);
      if (this.staat) this.stoot(0.12);
    } else v.y = Math.max(0, v.y);
  }
  bots(dt = 1 / 60) {
    const vaart = this.snelheid;
    if (vaart < 25) return super.bots(dt);
    const { pos, v, M } = this,
      ux = v.x / vaart,
      uz = v.z / vaart;
    // met vaart schampt hij over daken en kronen heen
    let h = 0;
    for (const [a, b] of [
      [7, 0],
      [2, 3],
      [2, -3],
    ])
      h = Math.max(h, M.hoogte(pos.x + ux * a - uz * b, pos.z + uz * a + ux * b));
    if (h <= pos.y + 0.8) return;
    v.y = Math.max(v.y, 14);
    v.x *= 0.96;
    v.z *= 0.96;
    pos.y += 0.35;
    this.stoot(0.55);
  }
  /** voor geluid.js */
  get klank() {
    return {
      x: this.x,
      y: this.pos.y,
      z: this.z,
      v: this.snelheid,
      toeren: this.toeren,
      gas: this.duw,
      na: this.naduw,
      hang: this.hang,
      kijk: this.kijk,
      g: this.g_,
    };
  }
  plaats(dt) {
    const { toeren: t, hang } = this,
      open = hang * klem(t * 4, 0, 1),
      k = naar(dt, 2.5);
    // de straalpijp knikt omlaag en de klep achter de kap gaat open om te kunnen hangen
    this.straal.rotation.x += (1.5 * open * (this.staat ? klem(t * 2 - 1, 0, 1) : 1) - this.straal.rotation.x) * k;
    this.klep.rotation.x += (1.15 * open - this.klep.rotation.x) * k;
    this.fan.rotation.y += open * t * 34 * dt;
    // wielen in zodra hij los is en vaart krijgt
    const uit = this.staat || (this.snelheid < 40 && (this.boven < 30 || !!this.landt)) ? 1 : 0;
    this.wielen += klem(uit - this.wielen, -dt * 0.7, dt * 0.7);
    const w = zacht(1 - this.wielen);
    this.poten.forEach((p, j) => {
      p.rotation.x = (j ? 1.5 : -1.52) * w;
      p.visible = this.wielen > 0.02;
      p.children.forEach((m) => m.userData.schaduw && (m.userData.schaduw.visible = p.visible));
    });
    this.piloot.visible = this.motor && !this.U.uBinnen.value;
    const gloei = t * klem(0.1 + this.duw * 0.4 + this.naduw * 0.6, 0, 1);
    this.VU.uNa.value = this.naduw * (0.92 + 0.08 * Math.sin(this.tijd * 71));
    this.VU.uKracht.value = t > 0.5 ? gloei : 0;
    this.vlam.visible = t > 0.5;
    this.vlam.scale.set(1, 1, 1.4 + this.duw * 1.6 + this.naduw * 5);
    this.U.uFlits.value = t > 0.05 && this.tijd % 1.3 < 0.09 ? 1 : 0;
    this.U.uLamp.value.set(this.motor && this.wielen > 0.5 ? 1 : 0, 0, 0, 0);
    // schudden: van de naverbrander, en van de lucht vlak boven de grond
    this.tril = this.staat
      ? 0
      : this.naduw * 0.35 + klem((this.g_ - 4) / 4, 0, 0.6) + (this.boven < 30 ? klem(this.snelheid / 500, 0, 0.5) : 0);
    const tr = this.schok * 0.05 * Math.sin(this.tijd * 61) + this.tril * 0.0025 * Math.sin(this.tijd * 83);
    this.e.set(this.neig + tr, this.kijk, this.rol + tr * 0.7);
    this.q.setFromEuler(this.e);
    // draaien om het hart van de romp, niet om de wielen
    const op = new T.Vector3(0, 1.95, 0),
      p = new T.Vector3().copy(this.pos).add(op).sub(op.applyQuaternion(this.q));
    this.zet(p, this.q);
    this.midden.set(0, 1.9, 0).applyQuaternion(this.q).add(this.g.position);
    this.sporenBij(dt);
    if (this.motor || t > 0.02)
      this.M.U.uWas.value.set(this.pos.x, this.pos.z, klem(1 - (this.boven - 1) / 18, 0, 1) * t * hang * 0.45, 0);
  }
}
