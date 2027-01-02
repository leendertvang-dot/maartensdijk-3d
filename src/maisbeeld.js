// De maïsakker in beeld: aarde, rijen manshoge planten en de stoppels waar de hakselaar geweest is. En het
// haksel dat uit de pijp de bak in vliegt.
import * as T from 'three';
import { KOP, LICHT, VLAKTE } from './glsl.js';
import { inPerceel, LAND, MAIS, PLANT, RIJ, uitPerceel } from './maisplek.js';
import { Maisstukken } from './maisstuk.js';
import { Snippers } from './snippers.js';

const HOOG = 2.55, // meter
  STOPPEL = 0.07, // deel van de plant dat na het hakselen blijft staan
  BREED = 1.15; // van een vlak met een plant erop

/** drie maïsplanten naast elkaar, getekend op een doek: stengel, lange omgebogen bladeren, een kolf en de pluim bovenop */
function plantdoek() {
  const c = document.createElement('canvas'),
    [w, h] = [256, 512];
  c.width = w * 2;
  c.height = h;
  const x = c.getContext('2d');
  let zaad = 7;
  const los = () => (zaad = (zaad * 16807) % 2147483647) / 2147483647;
  for (let k = 0; k < 2; k++)
    for (const plek of [0.24, 0.52, 0.79]) {
      const sx = (k + plek) * w,
        top = h * (0.1 + los() * 0.07),
        scheef = (los() - 0.5) * 12,
        op = (y) => sx + scheef * (1 - y / h);
      const stengel = x.createLinearGradient(sx - 5, 0, sx + 5, 0);
      stengel.addColorStop(0, '#5d7030');
      stengel.addColorStop(0.45, '#a3ad57');
      stengel.addColorStop(1, '#4b5c26');
      x.strokeStyle = stengel;
      x.lineCap = 'round';
      x.lineWidth = 8;
      x.beginPath();
      x.moveTo(op(h), h);
      x.lineTo(op(top), top);
      x.stroke();
      // knopen in de stengel
      x.strokeStyle = '#6f7a34';
      x.lineWidth = 2;
      for (let y = h - 34; y > top + 30; y -= 44) {
        x.beginPath();
        x.moveTo(op(y) - 5, y);
        x.lineTo(op(y) + 5, y);
        x.stroke();
      }
      for (let i = 0; i < 11; i++) {
        const y = h - 40 - i * ((h - 110) / 11),
          s = i % 2 ? 1 : -1,
          l = (50 + los() * 34) * (1 - 0.35 * Math.abs(i / 11 - 0.45)),
          bol = 26 + los() * 26,
          hang = 14 + los() * 50,
          dor = i < 2 + los() * 2, // onderaan verdorren de bladeren het eerst
          t = los();
        x.fillStyle = dor
          ? `rgb(${150 + t * 25},${128 + t * 20},${72})`
          : `rgb(${68 + t * 42},${104 + t * 38},${34 + t * 14})`;
        const [bx, by, ex, ey] = [op(y), y, op(y) + s * l, y - bol + hang];
        x.beginPath();
        x.moveTo(bx, by + 4);
        x.quadraticCurveTo(bx + s * l * 0.45, by - bol - 8, ex, ey);
        x.quadraticCurveTo(bx + s * l * 0.5, by - bol + 9, bx, by - 7);
        x.fill();
        x.strokeStyle = 'rgba(214,220,150,.55)';
        x.lineWidth = 1.4;
        x.beginPath();
        x.moveTo(bx, by - 1);
        x.quadraticCurveTo(bx + s * l * 0.47, by - bol, ex, ey);
        x.stroke();
      }
      // kolf in zijn schutblad, met bruine draden eraan
      const ky = h * (0.5 + los() * 0.06),
        ks = los() < 0.5 ? -1 : 1;
      x.save();
      x.translate(op(ky) + ks * 9, ky);
      x.rotate(ks * 0.3);
      x.fillStyle = '#b9b56a';
      x.beginPath();
      x.ellipse(0, -22, 8, 27, 0, 0, 7);
      x.fill();
      x.strokeStyle = '#5d3a1c';
      x.lineWidth = 2;
      for (const a of [-5, -1, 4]) {
        x.beginPath();
        x.moveTo(0, -46);
        x.lineTo(a, -58);
        x.stroke();
      }
      x.restore();
      // pluim
      x.strokeStyle = '#8f8347';
      x.lineWidth = 2.6;
      for (let i = -3; i <= 3; i++) {
        x.beginPath();
        x.moveTo(op(top), top + 12);
        x.quadraticCurveTo(op(top) + i * 4, top - 16, op(top) + i * 5, top - 32 + Math.abs(i) * 5);
        x.stroke();
      }
    }
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.NoColorSpace;
  t.premultiplyAlpha = true;
  t.generateMipmaps = true;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.anisotropy = 4;
  return t;
}

const plantVert =
  KOP +
  `
  in vec3 position;
  in vec2 uv;
  in vec4 i_p; // x, y, z en een los getal
  in float i_h;
  uniform mat4 projectionMatrix,viewMatrix;
  uniform vec4 uRij;
  out vec3 vP;
  out vec2 vU;
  out float vLos;
  out vec3 vPlat;
  void main(){
    float los=i_p.w,maat=i_h>.5?.90+.2*fract(los*7.):i_h,a=(position.z>.5?1.05:-.12)+(fract(los*13.)-.5)*.5;
    vec2 langs=uRij.xy*cos(a)+uRij.zw*sin(a);
    vec3 w=i_p.xyz+vec3(langs.x*position.x,position.y*maat*${HOOG.toFixed(2)},langs.y*position.x);
    vP=w;
    vLos=los;
    vPlat=vec3(-langs.y,0.,langs.x);
    // gemaaid: alleen het onderste stukje van de plant
    vU=vec2((uv.x+floor(fract(los*5.)*2.))*.5,uv.y*min(maat,1.));
    if(fract(los*3.)>.5)vU.x=floor(vU.x*2.+.0001)*.5+.5-fract(vU.x*2.)*.5;
    gl_Position=projectionMatrix*(viewMatrix*vec4(w,1.));
  }
`;
const plantFrag =
  KOP +
  LICHT +
  VLAKTE +
  `
  in vec3 vP;
  in vec2 vU;
  in float vLos;
  in vec3 vPlat;
  uniform sampler2D tPlant;
  uniform float uAkker;
  out vec4 o;
  void main(){
    vec3 V=normalize(uOog-vP);
    // een vlak dat je bijna van opzij ziet wordt een streep
    if(abs(dot(normalize(vPlat),normalize(V*vec3(1.,.4,1.))))<.12)discard;
    vec4 k=texture(tPlant,vU);
    // ver weg worden de blaadjes dunner dan een beeldpunt: dan telt de dekking iets zwaarder
    float ver=clamp(max(fwidth(vU.x)*512.,fwidth(vU.y)*512.)-1.,0.,3.);
    if(k.a*(1.+ver*.35)<.42)discard;
    vec3 a=pow(k.rgb/max(k.a,.05),vec3(2.2));
    a=min(a,vec3(.5))*(.62+.36*fract(vLos*17.));
    // tussen de rijen komt onderin bijna geen licht
    float hoog=clamp((vP.y-uAkker)/${HOOG.toFixed(2)},0.,1.),ao=mix(.24,1.,smoothstep(0.,.85,hoog));
    if(vU.y<.12)ao=max(ao,.55);
    vec3 N=normalize(vec3(.25*sin(vLos*40.),1.,.25*cos(vLos*40.)));
    float door=.35*pow(max(dot(-V,uZon),0.),3.);
    o=vec4(klaar(a*(EZ*zonlicht(vP,N)*(.55+door)+omgeving(N))*ao*PI1,vP),1.);
  }
`;
const vlakVert =
  KOP +
  `
  in vec3 position,kleur;
  uniform mat4 projectionMatrix,viewMatrix;
  out vec3 vP,vK;
  void main(){vP=position;vK=kleur;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);gl_Position.z-=.00005*gl_Position.w;}
`;
const vlakFrag =
  KOP +
  LICHT +
  VLAKTE +
  `
  in vec3 vP,vK;
  out vec4 o;
  void main(){
    vec3 N=vec3(0.,1.,0.),k=vK;
    float a=texture(tRuis,vP.xz*.09).r,b=texture(tRuis,vP.xz*.71).g,c=texture(tRuis,vP.xz*4.3).b;
    k*=(.62+.5*a)*(.7+.6*b)*(.62+.76*c);
    o=vec4(klaar(k*(EZ*zonlicht(vP,N)*N.y+omgeving(N))*PI1,vP),1.);
  }
`;

export class Maisbeeld {
  constructor(M, werk) {
    this.werk = werk;
    this.grond = (x, z) => M.ophoging?.(x, z) || 0;
    this.maakPlanten(M);
    this.maakGrond(M);
    this.snippers = new Snippers(M, { hooi: 0.65 });
  }
  maakPlanten(M) {
    const { veld } = this.werk,
      g = new T.InstancedBufferGeometry(),
      P = [],
      U = [],
      I = [],
      b = BREED / 2;
    // twee kruisende vlakken per plek
    for (const z of [0, 1]) {
      const n = P.length / 3;
      P.push(-b, 0, z, b, 0, z, b, 1, z, -b, 1, z);
      U.push(0, 0, 1, 0, 1, 1, 0, 1);
      I.push(n, n + 1, n + 2, n, n + 2, n + 3);
    }
    g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(U, 2));
    g.setIndex(I);
    // per plek in het veld
    const plek = [];
    let zaad = 11;
    const los = () => (zaad = (zaad * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < veld.n; i++)
      for (let j = 0; j < veld.m; j++) {
        const [x, z] = uitPerceel(
          MAIS.p + (i + 0.5) * RIJ + (los() - 0.5) * 0.08,
          MAIS.q + (j + 0.5) * PLANT + (los() - 0.5) * 0.12,
        );
        plek.push([x, this.grond(x, z), z, los()]);
      }
    const [ax, az] = uitPerceel(0, 0),
      [lx, lz] = uitPerceel(0, 1),
      [dx, dz] = uitPerceel(1, 0),
      [mx, mz] = uitPerceel(MAIS.p + MAIS.breed / 2, MAIS.q + MAIS.lang / 2);
    this.midden = [mx, mz];
    // daar groeit geen gras
    M.U.uAkker?.value.set(...uitPerceel(LAND.p + LAND.breed / 2, LAND.q + LAND.lang / 2), dx - ax, dz - az);
    M.U.uAkkerM?.value.set(LAND.breed / 2, LAND.lang / 2);
    this.mais = new Maisstukken(
      g,
      new T.RawShaderMaterial({
        name: 'Maïsakker',
        glslVersion: T.GLSL3,
        uniforms: {
          ...M.U,
          tPlant: { value: plantdoek() },
          uRij: { value: new T.Vector4(lx - ax, lz - az, dx - ax, dz - az) },
          uAkker: { value: this.grond(mx, mz) },
        },
        vertexShader: plantVert,
        fragmentShader: plantFrag,
        side: T.DoubleSide,
      }),
      {
        rijen: veld.n,
        plekken: veld.m,
        om: PLANT,
        // hieronder ligt kale grond, dus die mag je niet zien
        helft: 190,
        kwart: Infinity,
        plek: (i, j) => plek[i * veld.m + j],
        land: {
          breed: MAIS.breed,
          lang: MAIS.lang,
          uit: (p, q) => uitPerceel(MAIS.p + p, MAIS.q + q),
          naar: (x, z) => inPerceel(x, z).map((v, i) => v - [MAIS.p, MAIS.q][i]),
        },
      },
    );
    for (const s of this.mais.stukken) {
      s.hoogte = new T.InstancedBufferAttribute(new Float32Array(s.nr.length), 1).setUsage(T.DynamicDrawUsage);
      s.g.setAttribute('i_h', s.hoogte);
    }
    M.sc.add(this.mais.g);
  }
  /** aarde onder de maïs en eromheen */
  maakGrond(M) {
    const P = [],
      C = [],
      vier = (a, b, c, d, k) => {
        P.push(...a, ...b, ...c, ...a, ...c, ...d);
        for (let i = 0; i < 6; i++) C.push(...k);
      },
      maak = () => {
        const g = new T.BufferGeometry();
        g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
        g.setAttribute('kleur', new T.Float32BufferAttribute(C, 3));
        const o = new T.Mesh(
          g,
          new T.RawShaderMaterial({
            name: 'Maïsakker',
            glslVersion: T.GLSL3,
            uniforms: M.U,
            vertexShader: vlakVert,
            fragmentShader: vlakFrag,
            side: T.DoubleSide,
          }),
        );
        M.sc.add(o);
        P.length = C.length = 0;
        return o;
      },
      aarde = [0.1, 0.08, 0.052],
      op = (p, q) => {
        const [x, z] = uitPerceel(p, q);
        return [x, this.grond(x, z) + 0.035, z];
      },
      { p, q, breed, lang } = LAND;
    for (let i = 0; i < 24; i++) {
      const a = q + (i * lang) / 24,
        b = q + ((i + 1) * lang) / 24;
      vier(op(p, a), op(p + breed, a), op(p + breed, b), op(p, b), aarde);
    }
    this.aarde = maak();
  }
  tik(dt) {
    const { H, stroom, doel, veld } = this.werk;
    if (veld.vuil) {
      veld.vuil = false;
      for (const { hoogte, nr } of this.mais.stukken) {
        const h = hoogte.array;
        let anders = false;
        for (let i = 0; i < h.length; i++) {
          const nu = veld.vak[nr[i]] ? 1 : STOPPEL;
          if (h[i] === Math.fround(nu)) continue;
          h[i] = nu;
          anders = true;
        }
        if (anders) hoogte.needsUpdate = true;
      }
    }
    this.snippers.U.uHooi.value = this.werk.gras ? 0.2 : 0.65;
    this.snippers.straal(dt, stroom, H.straal.plek, doel);
  }
  bij(oog, f) {
    const [x, z] = this.midden;
    this.mais.g.visible = this.aarde.visible = Math.hypot(oog.x - x, oog.z - z) < 480 * f;
    if (this.aarde.visible) this.mais.bij(oog, f);
  }
}
