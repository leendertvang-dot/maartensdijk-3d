// Klein spul langs de Dorpsweg dat nergens anders voorkomt: twee stuwtjes uit de 19e eeuw in de sloot (rijksmonument) en
// zes leilinden. De plekken komen uit de basiskaart en de open luchtfoto; hoe het er precies uitziet is op de beschrijving na
// een aanname.
import * as T from 'three';
import { KOP, LICHT, VLAKTE } from './glsl.js';
import { Vorm } from './vorm.js';

/** begin en eind van de stuw dwars over de sloot, x en noord in meters */
const STUWEN = [
  [142.35, 30.35, 141.95, 32.95],
  [-960.6, 22.1, -960.5, 25.45],
];
/** leilinden: x, noord, richting van het scherm (oost, noord), breed, onderkant en bovenkant van de kroon, geknot */
const LINDEN = [
  [-962, 26.7, 0.99, -0.14, 1.9, 1.75, 3.3, 0],
  [-959.4, 26.2, 0.99, -0.14, 1.9, 1.75, 3.3, 0],
  [-957.2, 25.95, 0.99, -0.14, 1.9, 1.75, 3.3, 0],
  [-955.1, 25.75, 0.99, -0.14, 1.9, 1.75, 3.3, 0],
  [-897.2, 37.4, 0.966, -0.259, 4.2, 2, 3.3, 1],
  [-889, 35.2, 0.966, -0.259, 4.2, 2, 3.3, 1],
];
const VER = 190;
/** hier staat een leilinde, dus geen gewone boom of struik */
export const linde = (x, z) => LINDEN.some(([a, b, , , breed]) => Math.hypot(x - a, z + b) < (breed > 3 ? 1.6 : 1.3));

const IJZER = 0,
  HOUT = 1,
  SCHORS = 2,
  BLAD = 3,
  STEEN = 4,
  ZINK = 5,
  WATER = -0.62;

/** vormen in maten van de stuw: x langs de stuw, z langs de sloot */
function stuw(v, L) {
  const d = v.doos.bind(v),
    m = L / 2;
  // gemetselde kanten met een smalle dekbalk waar je overheen kunt
  for (const [a, b] of [
    [-0.1, 0.45],
    [L - 0.45, L + 0.1],
  ]) {
    d(a, b, -1.1, 0.08, -0.34, 0.34, STEEN);
    d(a - 0.03, b + 0.03, 0.08, 0.14, -0.38, 0.38, STEEN);
  }
  d(0.3, L - 0.3, 0, 0.09, 0.14, 0.4, HOUT);
  // houten schuif van drie planken in ijzeren sponningen
  const w = Math.min(0.72, m - 0.5);
  for (let i = 0; i < 4; i++) d(m - w, m + w, -0.95 + i * 0.27, -0.69 + i * 0.27, -0.035, 0.035, HOUT);
  for (const s of [-1, 1]) {
    d(m + s * w - 0.03, m + s * w + 0.03, -1.05, 1.62, -0.055, 0.055, IJZER);
    // naast de schuif een vast schot tot aan de kant
    const [a, b] = s > 0 ? [m + w + 0.03, L - 0.4] : [0.4, m - w - 0.03];
    if (b > a) d(a, b, -1.1, -0.02, -0.03, 0.03, HOUT);
    // ketting van de schuif naar de rol
    for (let y = 0.14, i = 0; y < 1.4; y += 0.052, i++)
      d(
        m + s * w * 0.55 - (i % 2 ? 0.014 : 0.005),
        m + s * w * 0.55 + (i % 2 ? 0.014 : 0.005),
        y,
        y + 0.044,
        i % 2 ? -0.005 : -0.014,
        i % 2 ? 0.005 : 0.014,
        IJZER,
      );
    // schuine stut
    v.blok([m + s * w, 0.62, 0.24], [0.018, 0, 0], [0, 0.55, -0.2], [0, 0.007, 0.018], IJZER);
  }
  d(m - w - 0.05, m + w + 0.05, 1.56, 1.62, -0.055, 0.055, IJZER);
  // de rol, met het handwiel aan de kant van de weg
  v.rol([m, 1.42, 0], 0, 0.062, w - 0.05, HOUT, 14);
  v.rol([m, 1.42, 0], 0, 0.018, w + 0.2, IJZER, 10);
  const x = m - w - 0.18;
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * 2 * Math.PI,
      t = Math.PI / 20;
    v.blok(
      [x, 1.42 + Math.cos(a) * 0.27, Math.sin(a) * 0.27],
      [0.013, 0, 0],
      [0, Math.cos(a) * 0.013, Math.sin(a) * 0.013],
      [0, -Math.sin(a) * 0.27 * t, Math.cos(a) * 0.27 * t],
      IJZER,
    );
  }
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI + 0.3;
    v.blok(
      [x, 1.42, 0],
      [0.008, 0, 0],
      [0, Math.cos(a) * 0.27, Math.sin(a) * 0.27],
      [0, -Math.sin(a) * 0.012, Math.cos(a) * 0.012],
      IJZER,
    );
  }
  // afdakje: twee schuine plankjes met zink erover
  for (const s of [-1, 1]) {
    v.blok([m, 1.755, s * 0.17], [w + 0.2, 0, 0], [0, -0.075 * s, 0.19], [0, 0.011, 0.0045 * s], HOUT);
    v.blok([m, 1.772, s * 0.172], [w + 0.22, 0, 0], [0, -0.077 * s, 0.2], [0, 0.004, 0.0016 * s], ZINK);
  }
  v.rol([m, 1.852, 0], 0, 0.022, w + 0.22, ZINK, 10);
  for (const s of [-1, 1]) d(m + s * w - 0.02, m + s * w + 0.02, 1.6, 1.82, -0.02, 0.02, IJZER);
  return WATER;
}

/** een leilinde: stam, armen langs latten en blad in een plat scherm; x langs het scherm */
function boom(v, breed, laag, hoog, knot, zaad) {
  let g = zaad * 977 + 13;
  const kans = () => (g = (g * 16807) % 2147483647) / 2147483647,
    b = breed / 2,
    rijen = knot ? 2 : 5,
    r = knot ? 0.13 : 0.06;
  v.rol([0, laag / 2, 0], 1, r, laag / 2, SCHORS, 12);
  v.rol([0, (laag + hoog - 0.2) / 2, 0], 1, r * 0.72, (hoog - 0.2 - laag) / 2, SCHORS, 10);
  const Y = Array.from({ length: rijen }, (_, i) => laag + 0.1 + (i * (hoog - laag - 0.25)) / (rijen - 1));
  for (const y of Y) {
    v.rol([0, y, 0], 0, knot ? 0.055 : 0.018, b * 0.96, SCHORS, 8);
    if (!knot) v.doos(-b, b, y - 0.012, y + 0.012, 0.03, 0.05, HOUT);
    // knoesten waar elk jaar gesnoeid wordt
    if (knot)
      for (let i = -3; i <= 3; i++)
        v.blok([(i / 3) * b * 0.93, y + 0.03, 0], [0.075, 0, 0], [0, 0.07, 0], [0, 0, 0.07], SCHORS);
  }
  if (!knot) for (const s of [-1, 1]) v.doos(s * b - 0.02, s * b + 0.02, laag - 0.1, hoog, 0.03, 0.06, HOUT);
  // blad: hartvormig genoeg als ruitje, dicht langs de armen en dunner ertussen
  const n = Math.round(breed * (hoog - laag) * (knot ? 620 : 420));
  for (let i = 0; i < n; i++) {
    const y0 = Y[Math.floor(kans() * rijen)],
      dik = knot ? 0.42 : 0.17,
      p = [
        (kans() * 2 - 1) * (b + 0.07),
        y0 + (kans() + kans() - 0.8) * (knot ? 0.75 : 0.24),
        (kans() + kans() - 1) * dik,
      ],
      a = kans() * 6.283,
      q = 0.034 + kans() * 0.024,
      om = (kans() - 0.5) * 1.7,
      u = [Math.cos(a) * q, Math.sin(a) * q, om * q * 0.6],
      w = [-Math.sin(a) * q * 0.8, Math.cos(a) * q * 0.8, (kans() - 0.5) * q * 1.3],
      z = p[2] < 0 ? -1 : 1,
      nn = [p[0] * 0.15 + (kans() - 0.5) * 0.7, 0.35 + (kans() - 0.3) * 0.7, z * (0.5 + kans() * 0.5)],
      l = Math.hypot(...nn);
    v.vlak(
      [
        [p[0] - u[0], p[1] - u[1], p[2] - u[2]],
        [p[0] + w[0], p[1] + w[1], p[2] + w[2]],
        [p[0] + u[0] * 1.2, p[1] + u[1] * 1.2, p[2] + u[2]],
        [p[0] - w[0], p[1] - w[1], p[2] - w[2]],
      ],
      nn.map((c) => c / l),
      BLAD,
    );
  }
}

const vert =
    KOP +
    `
      in vec3 position,a_n;
      in float a_k;
      uniform mat4 modelMatrix,viewMatrix,projectionMatrix;
      uniform float uTijd;
      out vec3 vP,vN,vL;
      flat out int vK;
      void main(){
        vec4 w=modelMatrix*vec4(position,1.);
        vK=int(a_k+.5);
        if(vK==${BLAD})w.xyz+=.012*vec3(sin(uTijd*2.1+w.x*5.+w.y*9.),cos(uTijd*2.7+w.x*7.),sin(uTijd*1.8+w.z*6.+w.y*4.));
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
      out vec4 o;
      void main(){
        vec3 N=normalize(vN),V=normalize(uOog-vP),k;
        if(dot(N,V)<0.&&vK!=${BLAD})N=-N;
        float r=texture(tRuis,vec2(vL.x+vL.z*.7,vL.y)*1.3).r,q=texture(tRuis,vec2(vL.x*.5+vL.z,vL.y*7.)).r,ao=1.,door=0.;
        if(vK==${IJZER})k=mix(vec3(.045,.055,.05),vec3(.085,.045,.026),smoothstep(.42,.72,r)*.75);
        else if(vK==${HOUT})k=vec3(.17,.135,.10)*(.5+.9*q);
        else if(vK==${SCHORS})k=vec3(.145,.125,.095)*(.55+.8*texture(tRuis,vec2(vL.x*4.,vL.y*.8)).r);
        else if(vK==${ZINK})k=vec3(.27,.28,.28)*(.75+.4*r);
        else if(vK==${STEEN}){
          k=vec3(.17,.155,.13)*(.55+.7*r);
          k=mix(k,vec3(.08,.10,.035),smoothstep(.55,.72,texture(tRuis,vP.xz*.9+vL.y).r)*.7);
        } else{
          float t=fract(sin(dot(floor(vL*24.),vec3(12.9,78.2,37.7)))*43758.5);
          k=mix(vec3(.045,.105,.016),vec3(.095,.165,.030),t);
          ao=.55+.45*smoothstep(.0,.16,abs(vL.z));
          door=1.;
        }
        // wat in de sloot steekt is nat en ligt in de schaduw van de kant
        if(vK!=${BLAD}&&vP.y<0.){k*=mix(.45,1.,smoothstep(-.62,-.45,vP.y));ao*=mix(.35,1.,smoothstep(-.9,.05,vP.y));}
        vec4 l1,l2;
        plek(vP,l1,l2);
        float nl=dot(N,uZon),zl=zonlicht(vP,vK==${BLAD}?vec3(0.,1.,0.):N);
        vec3 c=k*(EZ*(door>.5?abs(nl)*.65+.12:max(nl,0.))*zl+omgevingp(N,l1,l2)*ao)*PI1;
        // zon die door het blad schijnt
        c+=door*k*vec3(1.5,1.35,.35)*EZ*zl*PI1*.75*pow(max(dot(-V,uZon),0.),2.);
        o=vec4(klaar(c,vP),1.);
      }
    `;

export class Dorpswegje {
  constructor(M) {
    this.delen = [];
    const mat = new T.RawShaderMaterial({
        glslVersion: T.GLSL3,
        uniforms: M.U,
        side: T.DoubleSide,
        vertexShader: vert,
        fragmentShader: frag,
      }),
      diep = new T.RawShaderMaterial({
        glslVersion: T.GLSL3,
        side: T.DoubleSide,
        vertexShader:
          KOP +
          `in vec3 position;uniform mat4 modelMatrix,viewMatrix,projectionMatrix;void main(){gl_Position=projectionMatrix*(viewMatrix*(modelMatrix*vec4(position,1.)));}`,
        fragmentShader: KOP + `out vec4 o;void main(){o=vec4(1.);}`,
      }),
      zet = (v, x, y, dx, dy) => {
        const g = v.klaar();
        for (const m of [new T.Mesh(g, mat), new T.Mesh(g, diep)]) {
          m.matrixAutoUpdate = false;
          // noord is min z
          m.matrix.set(dx, 0, dy, x, 0, 1, 0, 0, -dy, 0, dx, -y, 0, 0, 0, 1);
          m.matrixWorld.copy(m.matrix);
          m.frustumCulled = true;
          (m.material === mat ? M.sc : M.sch).add(m);
          if (m.material === mat) this.delen.push({ m, x, z: -y });
        }
        g.boundingSphere = new T.Sphere(new T.Vector3(0, 1.5, 0), 4.5);
      };
    for (const [a, b, c, d] of STUWEN) {
      const v = new Vorm(),
        l = Math.hypot(c - a, d - b);
      stuw(v, l);
      zet(v, a, b, (c - a) / l, (d - b) / l);
    }
    LINDEN.forEach(([x, y, dx, dy, ...maat], i) => {
      const v = new Vorm();
      boom(v, ...maat, i + 1);
      zet(v, x, y, dx, dy);
    });
    M.schp = null; // de vaste schaduwkaart opnieuw
    M.leven.push(this);
  }
  /** je loopt niet door een stam of door het juk van een stuw */
  raak(x, z, h) {
    if (h > 3) return null;
    for (const [a, b, , , breed] of LINDEN) if ((x - a) ** 2 + (z + b) ** 2 < (breed > 3 ? 0.06 : 0.03)) return this;
    for (const [a, b, c, d] of STUWEN) if ((x - (a + c) / 2) ** 2 + (z + (b + d) / 2) ** 2 < 0.5) return this;
    return null;
  }
  /** ver weg hoeven ze niet getekend te worden */
  bij(oog) {
    for (const { m, x, z } of this.delen) m.visible = Math.hypot(x - oog.x, z - oog.z) < VER;
  }
}
