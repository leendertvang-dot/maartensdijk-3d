// De vloer van het erf achter de boerderij: betonplaten, zoals op de luchtfoto. In de basiskaart is het een gewoon erf, en daar
// groeien in het spel gras en struiken. Waar het erf ligt weet erf.js.
import * as T from 'three';
import { naar, uit } from './erf.js';
import { KOP, LICHT, VLAKTE } from './glsl.js';

const WEST = -24,
  OOST = 26,
  NOORD = -5.2,
  ZUID = 21,
  VERHARD = 1, // grondsoort, zie grond.bin
  GROEN = [2, 3, 5, 6, 7], // tuin, gazon en struiken; sloot en weiland blijven zoals ze zijn
  VER = 700;

/** ligt hier beton? */
export function beton(x, z) {
  const [a, b] = naar(x, z);
  return a > WEST && a < OOST && b > NOORD && b < ZUID;
}
/** maak van de tuingrond op het erf verharding: geen gras, geen zachte grond. G = grond.bin, twee vakjes per meter */
export function verhard(G, [x0, y0], breed) {
  const H = [uit(WEST, NOORD), uit(OOST, NOORD), uit(OOST, ZUID), uit(WEST, ZUID)],
    X = H.map((h) => h[0]),
    Z = H.map((h) => h[1]);
  for (let z = Math.min(...Z); z < Math.max(...Z); z += 0.5)
    for (let x = Math.min(...X); x < Math.max(...X); x += 0.5) {
      const k = Math.floor((-z - y0) * 2) * breed + Math.floor((x - x0) * 2);
      if (beton(x, z) && GROEN.includes(G[k])) G[k] = VERHARD;
    }
}

const vert =
  KOP +
  `
    in vec3 position;
    in vec2 plek2;
    uniform mat4 projectionMatrix,viewMatrix;
    out vec3 vP;
    out vec2 vE;
    void main(){
      vP=position;
      vE=plek2;
      gl_Position=projectionMatrix*(viewMatrix*vec4(vP,1.));
      gl_Position.z-=.00004*gl_Position.w;
    }
  `;
const f = (n) => n.toFixed(2);
const frag =
  KOP +
  LICHT +
  VLAKTE +
  `
    in vec3 vP;
    in vec2 vE;
    out vec4 o;
    // donkere banen van banden: s = plek dwars op de baan
    float spoor(float s){ return smoothstep(.34,.12,abs(abs(s)-.85)); }
    void main(){
      vec4 r1=texture(tRuis,vP.xz*.045),r2=texture(tRuis,vP.xz*.31),r3=texture(tRuis,vP.xz*1.7);
      // rafelige rand: daar groeit het gras over de platen
      vec2 e=min(vE-vec2(${f(WEST)},${f(NOORD)}),vec2(${f(OOST)},${f(ZUID)})-vE);
      if(min(e.x,e.y)<.15+r2.r*1.1+r1.g*.5)discard;
      float ver=distance(vP,uOog);
      // platen van drie bij vijf meter, half verspringend; elke plaat is een beetje anders
      vec2 q=vec2(vE.x/5.+.5*mod(floor(vE.y/3.),2.),vE.y/3.),p=floor(q),d=(.5-abs(fract(q)-.5))*vec2(5.,3.);
      float plaat=fract(sin(dot(p,vec2(12.98,78.23)))*43758.5),w=max(fwidth(vE.x),fwidth(vE.y)),
            naad=1.-smoothstep(.012,.022+w,min(d.x,d.y));
      naad*=min(1.,.03/w);
      vec3 k=vec3(.265,.252,.228)*(.86+.24*plaat)*(.70+.42*r2.r+.22*r3.g)*(.80+.40*r1.r);
      // modder en natte plekken, vooral waar de trekker rijdt
      float vuil=smoothstep(.50,.78,r1.b*.6+r2.g*.5);
      k=mix(k,vec3(.115,.092,.062)*(.7+.6*r3.r),vuil*.55);
      float baan=max(spoor(vE.y-13.+sin(vE.x*.11)*1.1),spoor(vE.y-9.5-sin(vE.x*.17+1.)*1.4)*.7);
      k*=1.-.30*baan*(.4+.9*r2.b);
      // in de naden mos en onkruid
      k=mix(k,mix(vec3(.045,.042,.036),vec3(.055,.085,.022),smoothstep(.45,.6,r2.a)),naad*.85);
      vec3 N=vec3(0.,1.,0.);
      if(ver<30.)N=normalize(vec3((r3.r-.5)*.16,1.,(r3.b-.5)*.16));
      vec4 l1,l2;
      plek(vP,l1,l2);
      vec3 c=k*(EZ*max(dot(N,uZon),0.)*zonlicht(vP,vec3(0.,1.,0.))+omgevingp(N,l1,l2)*voerao(vP))*PI1;
      o=vec4(klaar(c,vP),1.);
    }
  `;

export class Erfvloer {
  constructor(M) {
    const g = new T.BufferGeometry(),
      P = [],
      E = [];
    for (const [a, b] of [
      [WEST, NOORD],
      [WEST, ZUID],
      [OOST, ZUID],
      [OOST, NOORD],
    ]) {
      const [x, z] = uit(a, b);
      P.push(x, 0.035, z);
      E.push(a, b);
    }
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(P), 3));
    g.setAttribute('plek2', new T.BufferAttribute(new Float32Array(E), 2));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.o = new T.Mesh(
      g,
      new T.RawShaderMaterial({ glslVersion: T.GLSL3, uniforms: M.U, vertexShader: vert, fragmentShader: frag }),
    );
    this.o.matrixAutoUpdate = false;
    M.sc.add(this.o);
    M.leven.push(this);
  }
  bij(oog) {
    const [x, z] = uit(0, 8);
    this.o.visible = Math.hypot(oog.x - x, oog.z - z) < VER;
  }
}
