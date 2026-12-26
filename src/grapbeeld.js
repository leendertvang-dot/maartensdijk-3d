// De geheime grapjes in beeld: gele badeendjes, een grote broer en een bord. Alles is in code gemaakt.
import * as T from 'three';
import { KOP, LICHT, VLAKTE } from './glsl.js';
import { Vorm } from './vorm.js';
import { BORD, EENDJES, REUS } from './grapjes.js';

const GEEL = 0,
  SNAVEL = 1,
  ZWART = 2,
  WIT = 3,
  PAAL = 4,
  VOOR = 5,
  ACHTER = 6,
  VER = 70;

/** een ronding: midden, halve maten, en optioneel een vervorming van elk punt */
function ei(v, c, m, k, n = 14, buig = (p) => p) {
  const w = n >> 1,
    k0 = v.K.length;
  for (let j = 0; j <= w; j++)
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * 2 * Math.PI,
        b = (j / w) * Math.PI,
        r = [Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a)],
        nn = r.map((q, t) => q / m[t]),
        l = Math.hypot(...nn);
      v.punt(
        buig(r.map((q, t) => c[t] + q * m[t])),
        nn.map((q) => q / l),
        k,
      );
    }
  for (let j = 0; j < w; j++)
    for (let i = 0; i < n; i++) {
      const p = k0 + j * (n + 1) + i;
      v.I.push(p, p + 1, p + n + 2, p, p + n + 2, p + n + 1);
    }
}
/** een badeend van een meter lang, kijkt naar +x en staat op nul; fijn = aantal vlakjes rond */
function badeend(fijn) {
  const v = new Vorm(),
    staart = ([x, y, z]) => {
      const s = Math.max(0, -x - 0.18);
      return [x - s * 0.25, y + s * s * 2.6, z * (1 - s * 0.9)];
    };
  ei(v, [0, 0.27, 0], [0.44, 0.27, 0.34], GEEL, fijn, staart);
  ei(v, [0.2, 0.66, 0], [0.235, 0.225, 0.22], GEEL, fijn);
  for (const s of [-1, 1]) {
    ei(v, [-0.05, 0.33, s * 0.3], [0.23, 0.13, 0.08], GEEL, fijn, ([x, y, z]) => [
      x,
      y + Math.max(0, -x - 0.08) * 0.5,
      z,
    ]);
    ei(v, [0.355, 0.72, s * 0.115], [0.038, 0.05, 0.036], ZWART, 10);
    ei(v, [0.385, 0.738, s * 0.108], [0.012, 0.014, 0.012], WIT, 6);
  }
  // snavel: een platte boven en een kleinere onder
  ei(v, [0.45, 0.645, 0], [0.13, 0.034, 0.12], SNAVEL, 12, ([x, y, z]) => [x, y + Math.max(0, x - 0.46) * 0.35, z]);
  ei(v, [0.43, 0.6, 0], [0.095, 0.024, 0.09], SNAVEL, 12);
  return v;
}
function bord() {
  const v = new Vorm();
  for (const x of [-0.42, 0.42]) v.doos(x - 0.04, x + 0.04, -0.3, 1.5, -0.04, 0.04, PAAL);
  v.doos(-0.62, 0.62, 0.86, 1.62, 0.04, 0.07, PAAL);
  v.vlak(
    [
      [-0.62, 0.86, 0.072],
      [0.62, 0.86, 0.072],
      [0.62, 1.62, 0.072],
      [-0.62, 1.62, 0.072],
    ],
    [0, 0, 1],
    VOOR,
  );
  v.vlak(
    [
      [0.36, 0.86, 0.038],
      [-0.36, 0.86, 0.038],
      [-0.36, 1.62, 0.038],
      [0.36, 1.62, 0.038],
    ],
    [0, 0, -1],
    ACHTER,
  );
  return v;
}
/** de tekst op het bord: boven de voorkant, onder de achterkant */
function tekst(t) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 1024;
  const g = c.getContext('2d');
  g.fillStyle = '#000';
  g.fillRect(0, 0, 1024, 1024);
  g.fillStyle = '#fff';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const regel = (s, y, maat, breed) => {
    do g.font = `800 ${maat}px system-ui, sans-serif`;
    while (g.measureText(s).width > breed && (maat -= 4) > 20);
    g.fillText(s, 512, y);
  };
  regel(t('VERBODEN'), 165, 190, 920);
  regel(t('DIT BORD TE LEZEN'), 350, 130, 920);
  regel(t('OOK DE'), 690, 120, 480);
  regel(t('ACHTERKANT'), 840, 120, 520);
  const q = new T.CanvasTexture(c);
  q.anisotropy = 4;
  q.generateMipmaps = true;
  q.minFilter = T.LinearMipmapLinearFilter;
  return q;
}

const vert =
    KOP +
    `
      in vec3 position,a_n;
      in float a_k;
      uniform mat4 modelMatrix,viewMatrix,projectionMatrix;
      out vec3 vP,vN,vL;
      flat out int vK;
      void main(){
        vec4 w=modelMatrix*vec4(position,1.);
        vK=int(a_k+.5);
        vP=w.xyz;
        vN=mat3(modelMatrix)*a_n;
        vL=position;
        gl_Position=projectionMatrix*(viewMatrix*w);
      }
    `,
  frag =
    KOP +
    LICHT +
    VLAKTE +
    `
      in vec3 vP,vN,vL;
      flat in int vK;
      uniform sampler2D tBord;
      uniform float uNr;
      out vec4 o;
      void main(){
        vec3 N=normalize(vN),V=normalize(uOog-vP),k;
        if(dot(N,V)<0.)N=-N;
        float glans=0.,ao=1.;
        if(vK==${GEEL}){k=vec3(.80,.50,.022);glans=1.;}
        else if(vK==${SNAVEL}){k=vec3(.74,.17,.018);glans=1.;}
        else if(vK==${ZWART}){k=vec3(.012);glans=1.;}
        else if(vK==${WIT})k=vec3(.85);
        else k=vec3(.17,.12,.075)*(.55+.8*texture(tRuis,vec2(vL.x*2.+vL.z,vL.y*.7)).r);
        if(vK<=${ZWART})ao=mix(.45,1.,smoothstep(0.,.3,vL.y))*mix(1.,.72,smoothstep(.1,.0,abs(vL.y-.47))*step(abs(vL.x-.2),.3));
        if(vK==${VOOR}||vK==${ACHTER}){
          bool a=vK==${ACHTER};
          vec2 u=a?vec2(.5-vL.x/1.24,(vL.y-.86)/1.52):vec2(.5+vL.x/1.24,.5+(vL.y-.86)/1.52);
          float t=texture(tBord,u).r,vuil=texture(tRuis,vL.xy*.9).r;
          vec3 plank=a?k:vec3(.62,.60,.54)*(.72+.4*vuil);
          k=mix(plank,a?vec3(.5):vec3(.45,.022,.018),t*(.8+.2*vuil));
          if(!a){vec2 r=abs(vec2(vL.x,vL.y-1.24))-vec2(.585,.345);if(max(r.x,r.y)>0.)k=vec3(.45,.022,.018)*(.8+.3*vuil);}
        }
        vec4 l1,l2;
        plek(vP,l1,l2);
        float zl=zonlicht(vP,N);
        vec3 c=k*(EZ*max(dot(N,uZon),0.)*zl+omgevingp(N,l1,l2)*ao)*PI1;
        if(glans>0.){
          float f=.04+.5*pow(1.-max(dot(N,V),0.),5.);
          c+=EZ*zl*PI1*.35*pow(max(dot(N,normalize(V+uZon)),0.),70.);
          c+=omgevingp(reflect(-V,N),l1,l2)*PI1*f*ao;
        }
        o=vec4(klaar(c,vP),1.-uNr/255.);
      }
    `,
  diepV =
    KOP +
    `in vec3 position;uniform mat4 modelMatrix,viewMatrix,projectionMatrix;void main(){gl_Position=projectionMatrix*(viewMatrix*(modelMatrix*vec4(position,1.)));}`;

export class Grapbeeld {
  /** K = de grapjes, t = vertalen */
  constructor(M, K, t) {
    this.M = M;
    this.K = K;
    this.tijd = 0;
    const maak = (nr) =>
        new T.RawShaderMaterial({
          glslVersion: T.GLSL3,
          uniforms: { ...M.U, tBord: { value: tex }, uNr: { value: nr } },
          side: T.DoubleSide,
          vertexShader: vert,
          fragmentShader: frag,
        }),
      tex = tekst(t),
      stil = maak(0),
      // wat beweegt krijgt het nummer voor dingen die snel veranderen, anders blijft er een spoor achter
      los = maak(19),
      diep = new T.RawShaderMaterial({
        glslVersion: T.GLSL3,
        side: T.DoubleSide,
        vertexShader: diepV,
        fragmentShader: KOP + `out vec4 o;void main(){o=vec4(1.);}`,
      }),
      zet = (g, mat, x, z, hoek, s, y, straal) => {
        const m = new T.Mesh(g, mat);
        m.position.set(x, y, z);
        m.rotation.y = hoek;
        m.scale.setScalar(s);
        m.updateMatrixWorld();
        g.boundingSphere = new T.Sphere(new T.Vector3(0, straal * 0.8, 0), straal);
        M.sc.add(m);
        return m;
      },
      schaduw = (m) => {
        const q = new T.Mesh(m.geometry, diep);
        q.matrixAutoUpdate = false;
        q.matrix.copy(m.matrixWorld);
        q.matrixWorld.copy(m.matrixWorld);
        M.sch.add(q);
        return q;
      };
    const klein = badeend(14).klaar();
    this.stil = stil;
    this.los = los;
    this.eend = EENDJES.map(([x, y, k]) => zet(klein, stil, x, -y, k, 0.34, 0.01, 1));
    this.eend.forEach(schaduw);
    const [x, y, k] = BORD;
    this.bord = zet(bord().klaar(), stil, x, -y, k, 1, 0, 1.4);
    schaduw(this.bord);
    this.schaduw = schaduw;
    this.zet = zet;
    if (K.klaar) this.groot();
    M.schp = null; // de vaste schaduwkaart opnieuw
  }
  /** de grote broer in de vijver */
  groot() {
    if (this.reus) return;
    const [x, y, k, s] = REUS;
    this.reus = this.zet(badeend(40).klaar(), this.los, x, -y, k, s, this.water, 1);
    this.schaduw(this.reus);
    this.M.schp = null;
  }
  get water() {
    return -0.58 - 0.09 * REUS[3];
  }
  tik(dt) {
    const { M, K } = this,
      oog = M.cam.position,
      d = (m) => Math.hypot(m.position.x - oog.x, m.position.z - oog.z);
    this.tijd += dt;
    this.eend.forEach((m, i) => {
      m.visible = d(m) < VER;
      if (!m.visible) return;
      const s = K.sprong[i],
        f = s > 0 ? Math.abs(Math.sin(s * 7)) * s : 0;
      m.material = s > 0 ? this.los : this.stil;
      m.position.y = 0.01 + f * 0.4;
      m.rotation.y = EENDJES[i][2] + s * 6;
    });
    this.bord.visible = d(this.bord) < 160;
    if (this.reus) {
      const r = this.reus,
        t = this.tijd;
      r.visible = d(r) < 260;
      r.position.y = this.water + 0.05 * Math.sin(t * 0.9);
      r.rotation.set(0.02 * Math.sin(t * 0.7), REUS[2] + 0.12 * Math.sin(t * 0.13), 0.025 * Math.sin(t * 0.9 + 1));
    }
  }
}
