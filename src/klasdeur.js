// De verzonnen deur van het klaslokaal, aan het plein van de Kingschool: hij staat voor een echt raam in de gevel, met een luifel
// en een tegelpad door de strook gras.
import * as T from 'three';
import { KOP, LICHT, VLAKTE } from './glsl.js';
import { Vorm } from './vorm.js';
import { DEUR, naarDorp, naarKlas } from './klas.js';

const KOZIJN = 0,
  RUIT = 1,
  WIT = 2,
  STAAL = 3,
  TEGEL = 4,
  MAT = 5;
const PAD = { lang: 3.4, half: 1.25 },
  VERHARD = 1, // grondsoort, zie grond.bin
  GROEN = [2, 3, 5, 6, 7],
  UIT = 0.16,
  VER = 260;

/** ligt hier het tegelpad naar de deur */
export function pad(x, z, ruim = 0) {
  const [l, r] = naarKlas(x, z);
  return l > -PAD.lang - ruim && l < 0.3 && Math.abs(r) < PAD.half + ruim;
}
/** onder het pad groeit geen gras. G = grond.bin, twee vakjes per meter */
export function padVerhard(G, [x0, y0], breed) {
  const [mx, mz] = naarDorp(-PAD.lang / 2, 0);
  for (let z = mz - 3; z < mz + 3; z += 0.25)
    for (let x = mx - 3; x < mx + 3; x += 0.25) {
      const k = Math.floor((-z - y0) * 2) * breed + Math.floor((x - x0) * 2);
      if (pad(x, z, 0.2) && GROEN.includes(G[k])) G[k] = VERHARD;
    }
}

function vorm() {
  const v = new Vorm(),
    H = 2.72,
    W = 1.43,
    d = v.doos.bind(v);
  // achterplaat voor het raam, met glas in drie delen
  d(-0.1, 0, 0, H, -W, W, KOZIJN);
  const ruit = (a, b, y0, y1) =>
    v.vlak(
      [
        [-0.112, y0, a],
        [-0.112, y0, b],
        [-0.112, y1, b],
        [-0.112, y1, a],
      ],
      [-1, 0, 0],
      RUIT,
    );
  for (const s of [-1, 1]) {
    const om = (a, b) => (s > 0 ? [a, b] : [-b, -a]);
    ruit(...om(0.99, 1.35), 0.12, 2.2); // zijlicht
    ruit(...om(0.12, 0.8), 0.3, 2.08); // deurvleugel
    d(-0.15, -0.1, 0, H, ...om(1.35, W), KOZIJN);
    d(-0.15, -0.1, 0, 2.3, ...om(0.9, 0.99), KOZIJN);
    for (const [a, b] of [
      [0.012, 0.12],
      [0.8, 0.892],
    ])
      d(-0.14, -0.1, 0.02, 2.2, ...om(a, b), KOZIJN);
    for (const [a, b] of [
      [0.02, 0.3],
      [2.08, 2.2],
    ])
      d(-0.14, -0.1, a, b, ...om(0.012, 0.892), KOZIJN);
    v.rol([-0.2, 1.12, s * 0.075], 1, 0.016, 0.45, STAAL, 12);
    for (const y of [0.74, 1.5]) v.rol([-0.17, y, s * 0.075], 0, 0.01, 0.03, STAAL, 8);
  }
  ruit(-1.35, 1.35, 2.31, 2.64);
  d(-0.15, -0.1, 2.2, 2.31, -W, W, KOZIJN);
  d(-0.15, -0.1, 2.64, H, -W, W, KOZIJN);
  // luifel met een dun randje, en twee ronde palen
  d(-1.45, 0.02, H + 0.02, H + 0.16, -1.65, 1.65, WIT);
  d(-1.47, 0.02, H + 0.13, H + 0.18, -1.67, 1.67, KOZIJN);
  for (const s of [-1, 1]) v.rol([-1.33, (H + 0.02) / 2, s * 1.5], 1, 0.035, (H + 0.02) / 2, KOZIJN, 14);
  // het pad ligt iets boven het gras, met een opsluitband
  d(-PAD.lang, -0.1, -0.05, 0.085, -PAD.half + 0.06, PAD.half - 0.06, TEGEL);
  for (const s of [-1, 1]) d(-PAD.lang, -0.1, -0.05, 0.095, s * PAD.half - 0.05, s * PAD.half + 0.05, WIT);
  d(-0.95, -0.2, 0.085, 0.097, -0.8, 0.8, MAT);
  // het echte raam met zijn vensterbank steekt een stukje uit de muur: alles daar net voor
  for (let i = 0; i < v.P.length; i += 3) v.P[i] -= v.P[i] > -0.01 ? 0 : UIT;
  return v;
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
      vP=w.xyz;
      vN=mat3(modelMatrix)*a_n;
      vL=position;
      vK=int(a_k+.5);
      gl_Position=projectionMatrix*(viewMatrix*w);
    }
  `;
const frag =
  KOP +
  LICHT +
  VLAKTE +
  `
    in vec3 vP,vN,vL;
    flat in int vK;
    uniform mat4 modelMatrix;
    out vec4 o;
    float naad(float a,float w){
      float f=fwidth(a),d=abs(fract(a)-.5)-.5+w;
      return smoothstep(-f,f,d)*clamp(1.6-f*3.,0.,1.);
    }
    void main(){
      vec3 N=normalize(vN),V=normalize(uOog-vP),k=vec3(.05,.062,.072);
      if(dot(N,V)<0.)N=-N;
      float glans=.03;
      vec4 l1,l2;
      plek(vP,l1,l2);
      if(vK==${RUIT}){
        // de lucht spiegelt, daarachter het lokaal: een lichte vloer, een gekleurde wand en lampen aan het plafond
        vec3 R=reflect(-V,N),lu=lin(lucht(vec3(R.x,max(R.y,.02),R.z),3.));
        float f=.05+.95*pow(1.-max(dot(N,V),0.),5.);
        mat3 m=mat3(modelMatrix);
        vec3 d=-V*m;
        d.x=max(d.x,.05);
        vec3 q=vL+d*min((8.6-vL.x)/d.x,min(d.y>0.?(3.-vL.y)/d.y:1e3,d.y<0.?-vL.y/d.y:1e3));
        vec3 c=vec3(.23,.215,.18);
        if(q.y<.02)c=vec3(.13,.15,.155);
        else if(q.y>2.98)c=mix(vec3(.20,.195,.18),vec3(1.7,1.6,1.4),step(abs(abs(q.x-3.95)-1.8),.58)*step(abs(fract((q.z+2.1)/3.)-.5),.1));
        else if(q.x>8.5&&q.y<1.3)c=vec3(.18,.13,.075)*(.5+texture(tRuis,q.zy*vec2(1.9,.7)).r);
        o=vec4(klaar(mix(c,lu,min(1.,f+.07)),vP),1.);
        return;
      }
      if(vK==${WIT})k=vec3(.62,.62,.59)*(.86+.2*texture(tRuis,vL.xz*.7+vL.y).r);
      else if(vK==${STAAL}){k=vec3(.42);glans=.5;}
      else if(vK==${TEGEL}){
        vec2 q=vL.xz/.3;
        k=vec3(.33,.33,.325)*(.78+.3*texture(tRuis,vP.xz*.37).r+.16*texture(tRuis,vP.xz*3.1).r);
        k*=.92+.16*fract(sin(dot(floor(q),vec2(12.98,78.23)))*43758.5);
        k*=1.-.5*max(naad(q.x,.012),naad(q.y,.012));
        glans=0.;
      } else if(vK==${MAT}){k=vec3(.03);glans=0.;}
      float zl=zonlicht(vP,normalize(vN)),onder=step(vL.y,2.7)*smoothstep(-1.5,-.3,vL.x);
      vec3 c=k*(EZ*max(dot(N,uZon),0.)*zl+omgevingp(N,l1,l2)*(1.-.35*onder))*PI1;
      c+=glans*EZ*zl*pow(max(dot(reflect(-V,N),uZon),0.),40.);
      o=vec4(klaar(c,vP),1.);
    }
  `;

/** zet de deur in het dorp */
export function klasdeur(M) {
  const g = vorm().klaar(),
    [a, b] = DEUR.u,
    zet = (vertexShader, fragmentShader) => {
      const m = new T.Mesh(
        g,
        new T.RawShaderMaterial({
          glslVersion: T.GLSL3,
          uniforms: M.U,
          side: T.DoubleSide,
          vertexShader,
          fragmentShader,
        }),
      );
      m.matrixAutoUpdate = false;
      m.matrix.copy(plek);
      m.matrixWorld.copy(plek);
      return m;
    },
    plek = new T.Matrix4().set(a, 0, -b, DEUR.x, 0, 1, 0, 0, b, 0, a, DEUR.z, 0, 0, 0, 1);
  g.boundingSphere = new T.Sphere(new T.Vector3(-1, 1.4, 0), 3.6);
  const deur = zet(vert, frag),
    schaduw = zet(
      KOP +
        `in vec3 position;uniform mat4 modelMatrix,viewMatrix,projectionMatrix;void main(){gl_Position=projectionMatrix*(viewMatrix*(modelMatrix*vec4(position,1.)));}`,
      KOP + `out vec4 o;void main(){o=vec4(1.);}`,
    );
  M.sc.add(deur);
  M.sch.add(schaduw);
  M.leven.push({
    bij(oog) {
      deur.visible = Math.hypot(oog.x - DEUR.x, oog.z - DEUR.z) < VER;
    },
  });
  return deur;
}
