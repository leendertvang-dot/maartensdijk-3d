// Station Hollandsche Rading: twee perrons aan weerskanten van de overweg, met een schuilhok, lampen en borden.
// Plek en lengte zijn afgelezen van de luchtfoto (Actueel_orthoHR, Beeldmateriaal Nederland, CC BY 4.0).
import * as T from 'three';
import { KOP, LICHT, VLAKTE } from './glsl.js';
import { JAAR } from './seizoen.js';
import { Vorm, VAST_F } from './vorm.js';

/** van en tot in de rijrichting, y naar het noorden; hok = meters vanaf het begin */
export const PERRONS = [
    { van: [-379, 2200], tot: [-466, 1968], hok: 96 },
    { van: [-357, 2233], tot: [-277, 2440], hok: 42 },
  ],
  HOOG = 1.09, // boven de grond, dus 76 cm boven de rails
  RAND = 1.72, // rand van het perron, meters uit het midden van het spoor
  BREED = 4.95,
  LOOP = 13; // lengte van de helling bij de overweg
const klem = (v, a, b) => Math.max(a, Math.min(b, v)),
  STAP = 4;

/** een bord of scherm met een plaatje uit een canvas; helder = geeft zelf licht */
export function prent(M, doek, helder = 0, nr = 0) {
  const t = new T.CanvasTexture(doek);
  t.anisotropy = 8;
  return new T.RawShaderMaterial({
    glslVersion: T.GLSL3,
    uniforms: { ...M.U, tPrent: { value: t }, uHelder: { value: helder }, uNr: { value: nr } },
    side: T.DoubleSide,
    vertexShader:
      KOP +
      `
        in vec3 position,normal;
        in vec2 uv;
        uniform mat4 modelMatrix,viewMatrix,projectionMatrix;
        out vec3 vP,vN;
        out vec2 vU;
        void main(){
          vP=(modelMatrix*vec4(position,1.)).xyz;
          vN=mat3(modelMatrix)*normal;
          vU=uv;
          gl_Position=projectionMatrix*(viewMatrix*vec4(vP,1.));
        }
      `,
    fragmentShader:
      KOP +
      LICHT +
      `
        in vec3 vP,vN;
        in vec2 vU;
        uniform sampler2D tPrent;
        uniform float uHelder,uNr;
        out vec4 o;
        void main(){
          vec3 N=normalize(vN),a=lin(texture(tPrent,vU).rgb);
          if(dot(N,uOog-vP)<0.)N=-N;
          vec3 c=a*(EZ*max(dot(N,uZon),0.)*.8+omgeving(N))*PI1;
          o=vec4(klaar(mix(c,a,uHelder),vP),1.-uNr/255.);
        }
      `,
  });
}
function bord(tekst, b, h, letter) {
  const d = document.createElement('canvas'),
    c = d.getContext('2d');
  d.width = b;
  d.height = h;
  c.fillStyle = '#0b2f7c';
  c.fillRect(0, 0, b, h);
  c.fillStyle = '#fff';
  c.font = `600 ${letter}px Arial, sans-serif`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(tekst, b / 2, h / 2 + letter * 0.05, b * 0.92);
  return d;
}

export class Perron {
  /** lijnen = de twee sporen uit trein.js */
  constructor(M, lijnen) {
    this.M = M;
    this.g = new T.Group();
    this.L = PERRONS.map((p, b) => {
      const l = lijnen[b],
        s0 = l.bij(p.van[0], -p.van[1])[0],
        s1 = l.bij(p.tot[0], -p.tot[1])[0],
        m = l.op((s0 + s1) / 2, 3, {});
      return { b, l, s0, s1, x: m.x, z: m.z, r: (s1 - s0) / 2, hok: s0 + p.hok };
    });
    const vloer = this.vloerMat(),
      naam = prent(M, bord('Hollandsche Rading', 1024, 128, 84)),
      stop = prent(M, bord('4', 128, 128, 104)),
      vast = new T.RawShaderMaterial({
        glslVersion: T.GLSL3,
        uniforms: { ...M.U, uLamp: { value: new T.Vector4() }, uNr: { value: 0 } },
        side: T.DoubleSide,
        vertexShader:
          KOP +
          `
            in vec3 position,a_n;
            in float a_k;
            uniform mat4 viewMatrix,projectionMatrix;
            out vec3 vP,vN,vL;
            flat out float vK;
            void main(){
              vL=vP=position;
              vN=a_n;
              vK=a_k;
              gl_Position=projectionMatrix*(viewMatrix*vec4(vP,1.));
            }
          `,
        fragmentShader: VAST_F,
      });
    for (const p of this.L) {
      const g = (p.g = new T.Group());
      this.g.add(g);
      g.add(this.vloer(p, vloer), new T.Mesh(this.spullen(p).klaar(), vast));
      for (const s of this.namen(p)) g.add(this.plaat(p, s, 4.62, 2.35, 3.2, 0.4, naam, true));
      g.add(this.plaat(p, this.doel(p, 4) + 1.6, 2.35, 2.75, 0.5, 0.5, stop, false));
    }
  }
  /** hier hoort de neus van een trein met n bakken te stoppen: dan staat hij midden langs het perron */
  doel(p, n, bak = 25) {
    return (p.s0 + p.s1 + n * bak) / 2;
  }
  namen(p) {
    return [30, 92, 150, 198].map((s) => p.s0 + s);
  }
  /** langs = met het spoor mee, anders dwars: naar de machinist toe */
  plaat(p, s, o, y, b, h, mat, langs) {
    const u = p.l.op(s, o, {}),
      m = new T.Mesh(new T.PlaneGeometry(b, h), mat);
    m.position.set(u.x, HOOG + y, u.z);
    // naar het spoor toe, of tegen de rijrichting in
    m.rotation.y = langs ? Math.atan2(u.dz, -u.dx) : Math.atan2(-u.dx, -u.dz);
    return m;
  }
  vloer(p, mat) {
    const P = [],
      N = [],
      Q = [],
      I = [],
      u = {},
      // [opzij, hoogte van 0 tot 1, normaal opzij, normaal omhoog]
      R = [
        [RAND, 0, -1, 0],
        [RAND, 1, -1, 0],
        [RAND, 1, 0, 1],
        [BREED, 1, 0, 1],
        [BREED, 1, 1, 0],
        [BREED, 0, 1, 0],
      ],
      van = p.s0 - LOOP,
      n = Math.ceil((p.s1 - van) / STAP);
    for (let i = 0; i <= n; i++) {
      const s = van + ((p.s1 - van) * i) / n;
      p.l.op(s, 0, u);
      for (const [o, h, no, nh] of R) {
        P.push(u.x - u.dz * o, 0.02 + h * this.hoog(p, s), u.z + u.dx * o);
        N.push(-u.dz * no, nh, u.dx * no);
        Q.push(o, s, nh);
      }
      if (i)
        for (const j of [0, 2, 4]) {
          const k = i * 6 + j;
          I.push(k - 6, k, k - 5, k - 5, k, k + 1);
        }
    }
    // de kopse kant aan het eind
    const k = P.length / 3;
    p.l.op(p.s1, 0, u);
    for (const [o, y] of [
      [RAND, 0],
      [BREED, 0],
      [BREED, HOOG],
      [RAND, HOOG],
    ]) {
      P.push(u.x - u.dz * o, y, u.z + u.dx * o);
      N.push(u.dx, 0, u.dz);
      Q.push(o, p.s1, 0);
    }
    I.push(k, k + 1, k + 2, k, k + 2, k + 3);
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(P), 3));
    g.setAttribute('a_n', new T.BufferAttribute(new Float32Array(N), 3));
    g.setAttribute('a_q', new T.BufferAttribute(new Float32Array(Q), 3));
    g.setIndex(I);
    return new T.Mesh(g, mat);
  }
  vloerMat() {
    return new T.RawShaderMaterial({
      glslVersion: T.GLSL3,
      uniforms: this.M.U,
      side: T.DoubleSide,
      vertexShader:
        KOP +
        `
          in vec3 position,a_n,a_q;
          uniform mat4 viewMatrix,projectionMatrix;
          out vec3 vP,vN,vQ;
          void main(){
            vP=position;
            vN=a_n;
            vQ=a_q;
            gl_Position=projectionMatrix*(viewMatrix*vec4(position,1.));
          }
        `,
      fragmentShader:
        KOP +
        LICHT +
        VLAKTE +
        JAAR +
        `
          in vec3 vP,vN,vQ;
          out vec4 o;
          void main(){
            vec3 N=normalize(vN);
            float n=texture(tRuis,vP.xz*.21).r,m=texture(tRuis,vP.xz*2.3).g,f=fwidth(vQ.x)+.002,fs=fwidth(vQ.y)+.002;
            vec3 a=vec3(.30,.29,.27)*(.72+.4*n)*(.85+.3*m);
            if(vQ.z>.5){
              // betontegels van dertig bij dertig, een witte ribbelstrook en een lichte rand langs het spoor
              vec2 t=abs(fract(vQ.xy/.3)-.5)*.3;
              float voeg=max(smoothstep(.143-f,.147+f,t.x),smoothstep(.143-fs,.147+fs,t.y))*smoothstep(.12,.02,max(f,fs));
              vec3 tegel=vec3(.205,.20,.19)*(.70+.4*n)*(.82+.36*m)*(1.-.4*voeg);
              a=mix(a,tegel,smoothstep(${RAND + 0.3}-f,${RAND + 0.3}+f,vQ.x));
              float wit=smoothstep(.15+f,.15-f,abs(vQ.x-${RAND + 0.95}));
              wit*=mix(smoothstep(.27+fs,.27-fs,abs(fract(vQ.y/.6)-.5)*.6),.9,smoothstep(.1,.4,fs));
              a=mix(a,vec3(.56,.56,.54)*(.8+.3*m),wit);
              a=mix(a,SNEEUW,sneeuwdek(vP,N,.45));
            } else a*=mix(.55,1.,smoothstep(0.,1.,vP.y));
            vec4 l1,l2;
            plek(vP,l1,l2);
            vec3 c=a*(EZ*max(dot(N,uZon),0.)*zonlicht(vP,N)+omgevingp(N,l1,l2))*PI1;
            o=vec4(klaar(c,vP),1.);
          }
        `,
    });
  }
  /** lampen, hekje, schuilhok en palen onder de borden; soorten uit VAST_F */
  spullen(p) {
    const V = new Vorm(),
      doos = (s, o, y0, y1, hs, ho, k) => {
        const u = p.l.op(s, o, {});
        V.blok(
          [u.x, HOOG + (y0 + y1) / 2, u.z],
          [u.dx * hs, 0, u.dz * hs],
          [0, (y1 - y0) / 2, 0],
          [-u.dz * ho, 0, u.dx * ho],
          k,
        );
      };
    for (let s = p.s0 + 12; s < p.s1 - 4; s += 25) {
      doos(s, 4.55, 0, 4.4, 0.05, 0.05, 0);
      doos(s, 4.05, 4.36, 4.46, 0.11, 0.62, 0);
    }
    // hek aan de achterkant, open bij het schuilhok
    for (let s = p.s0 + 2; s < p.s1; s += 2.5) {
      if (Math.abs(s + 1.25 - p.hok) < 7) continue;
      doos(s, 4.85, 0, 1.1, 0.025, 0.025, 0);
      for (const y of [0.55, 1.08]) doos(s + 1.25, 4.85, y - 0.02, y + 0.02, 1.25, 0.02, 0);
    }
    for (const s of this.namen(p)) for (const q of [-1.3, 1.3]) doos(s + q, 4.66, 0, 2.6, 0.035, 0.035, 0);
    doos(this.doel(p, 4) + 1.66, 2.35, 0, 3.05, 0.035, 0.035, 0);
    // schuilhok: dak op palen, een achterwand tot heuphoogte en een bank
    const h = p.hok;
    doos(h, 4.15, 2.5, 2.64, 5.4, 0.85, 5);
    for (const q of [-5, -1.7, 1.7, 5]) doos(h + q, 4.8, 0, 2.5, 0.04, 0.04, 0);
    for (const q of [-5, 5]) doos(h + q, 3.5, 0, 2.5, 0.04, 0.04, 0);
    doos(h, 4.84, 0.1, 1.05, 5, 0.03, 9);
    doos(h, 4.84, 2.2, 2.5, 5, 0.03, 0);
    doos(h, 4.5, 0.42, 0.48, 2.2, 0.2, 1);
    for (const q of [-1.8, 1.8]) doos(h + q, 4.5, 0, 0.42, 0.04, 0.15, 5);
    doos(h + 6.2, 4.5, 0, 0.85, 0.22, 0.22, 5);
    return V;
  }
  hoog(p, s) {
    return HOOG * klem((s - p.s0 + LOOP) / LOOP, 0, 1);
  }
  /** plek op een perron: [perron, afstand, opzij], of null; ruim = meters eromheen, voor = extra voor de helling */
  op(x, z, ruim = 0, voor = ruim) {
    for (const p of this.L) {
      if (Math.hypot(x - p.x, z - p.z) > p.r + LOOP + 10) continue;
      const [s, o] = p.l.bij(x, z);
      if (s > p.s0 - LOOP - voor && s < p.s1 + ruim && o > RAND - ruim && o < BREED + ruim) return [p, s, o];
    }
    return null;
  }
  hoogte(x, z) {
    const q = this.op(x, z);
    return q ? this.hoog(q[0], q[1]) : 0;
  }
  /** de randen: je valt er niet af, en je klimt er alleen via de helling op */
  raak(x, z) {
    const q = this.op(x, z, 0.2);
    if (!q) return null;
    const [p, s, o] = q;
    if (this.hoog(p, s) < 0.3) return null;
    return o < RAND + 0.2 || o > BREED - 0.2 || s > p.s1 - 0.2 ? this : null;
  }
  /** wie er op de trein wacht: groepjes zoals in wandelaars.js, met eigen nummers voor hun kleren */
  wachtend(nr) {
    return this.L.map((p, b) => ({
      vast: true,
      hond: null,
      L: [-3.2, 8, 9.1, 27, 44].map((q, i) => {
        const s = p.hok + q,
          o = 3.3 + ((i * 0.37) % 0.8),
          u = p.l.op(s, o, {}),
          kijk = Math.atan2(u.dz, -u.dx) + Math.PI + [0.4, -0.9, 1.1, -0.3, 0.7][i];
        return { nr: nr + b * 5 + i, x: u.x, z: u.z, y: 0, kijk, v: 0, loop: 0, om: 0, wijk: [0, 0], tas: i % 2 === 0 };
      }),
    }));
  }
  bij(oog) {
    for (const p of this.L) p.g.visible = Math.hypot(p.x - oog.x, p.z - oog.z) < 900;
  }
}
