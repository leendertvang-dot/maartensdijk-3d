// Het verzonnen koffiehuisje van buiten: baksteen, pannendak, groene deur met bel en een bankje. Staat in de gewone wereld.
import * as T from 'three';
import { KOP, LICHT, VLAKTE } from './glsl.js';
import { Vorm } from './vorm.js';
import { DEUR } from './koffieplek.js';
import { HUIS, KAMER } from './koffie.js';
import { bol, draai, RAMEN } from './koffiekamer.js';

// eerst de lagen uit dorp.json die hier gebruikt worden, daarna effen kleuren
const STEEN = 0,
  STUC = 5,
  PAN = 11,
  TEGEL = 20,
  WIT = 40,
  DEURGROEN = 41,
  RUIT = 42,
  HOUT = 43,
  KOPER = 44,
  BLAD = 45,
  BLOEM = 46,
  GOOT = 47,
  LAMP = 48;
const NOK = 5.9,
  GOOTHOOG = 2.75,
  M0 = -0.2; // de buitenkant van de voorgevel

function gevel(v) {
  const { half } = HUIS,
    x1 = M0 + HUIS.diep + 0.2,
    muur = (as, plek, n, van, tot, gaten) => {
      const p = (s, y) => (as ? [s, y, plek] : [plek, y, s]),
        N = as ? [0, 0, n] : [n, 0, 0],
        ss = [...new Set([van, tot, ...gaten.flatMap((g) => g.slice(0, 2))])].sort((a, b) => a - b);
      for (let i = 0; i < ss.length - 1; i++) {
        const [a, b] = [ss[i], ss[i + 1]],
          g = gaten.find((q) => q[0] <= a && q[1] >= b);
        for (const [y0, y1] of g
          ? [
              [0, g[2]],
              [g[3], GOOTHOOG],
            ]
          : [[0, GOOTHOOG]])
          if (y1 > y0) v.vlak([p(a, y0), p(b, y0), p(b, y1), p(a, y1)], N, STEEN);
        if (!g || g[2] > 0.3) {
          const [q, r] = [p(a, 0), p(b, 0.32)],
            d = 0.025 * n;
          v.doos(
            Math.min(q[0], r[0]) - (as ? 0 : Math.max(0, -d)),
            Math.max(q[0], r[0]) + (as ? 0 : Math.max(0, d)),
            0,
            0.32,
            Math.min(q[2], r[2]) - (as ? Math.max(0, -d) : 0),
            Math.max(q[2], r[2]) + (as ? Math.max(0, d) : 0),
            STUC,
          );
        }
      }
    },
    gat = (i) => RAMEN[i].slice(3);
  muur(0, M0, -1, -half, half, [gat(1), [-0.5, 0.5, 0, 2.1], gat(2)]);
  muur(0, x1, 1, -half, half, [gat(3)]);
  muur(2, -half, -1, M0, x1, [gat(0)]);
  muur(2, half, 1, M0, x1, []);
  // topgevels
  const m = (M0 + x1) / 2;
  for (const s of [-1, 1]) {
    const a = v.punt([M0, GOOTHOOG, s * half], [0, 0, s], STEEN),
      b = v.punt([x1, GOOTHOOG, s * half], [0, 0, s], STEEN),
      c = v.punt([m, NOK, s * half], [0, 0, s], STEEN);
    v.I.push(a, b, c);
    // rond zolderraampje
    v.rol([m, 4.1, s * half], 2, 0.36, 0.03, WIT, 28);
    v.rol([m, 4.1, s * (half + 0.02)], 2, 0.28, 0.02, RUIT, 28);
    v.doos(m - 0.015, m + 0.015, 3.82, 4.38, s * half - 0.05, s * half + 0.05, WIT);
    v.doos(m - 0.28, m + 0.28, 4.085, 4.115, s * half - 0.05, s * half + 0.05, WIT);
  }
  // dak: twee schuine vlakken met overstek, witte windveren, een nokvorst en goten
  const over = 0.3,
    helling = (NOK - GOOTHOOG) / (x1 - m),
    l = Math.hypot(1, helling);
  for (const s of [-1, 1]) {
    const x = (s < 0 ? M0 : x1) + s * over,
      y = GOOTHOOG - helling * over,
      n = [(s * helling) / l, 1 / l, 0],
      R = half + 0.22,
      dik = 0.09;
    v.vlak(
      [
        [x, y + dik, -R],
        [x, y + dik, R],
        [m, NOK + dik, R],
        [m, NOK + dik, -R],
      ],
      n,
      PAN,
    );
    v.vlak(
      [
        [x, y - 0.02, -R],
        [x, y - 0.02, R],
        [m, NOK - 0.02, R],
        [m, NOK - 0.02, -R],
      ],
      n.map((q) => -q),
      WIT,
    );
    for (const r of [-R, R])
      v.blok(
        [(x + m) / 2, (y + NOK) / 2 + 0.03, r],
        [(m - x) / 2, (NOK - y) / 2, 0],
        [n[0] * 0.09, n[1] * 0.09, 0],
        [0, 0, 0.022],
        WIT,
      );
    v.rol([x + s * 0.05, y + 0.04, 0], 2, 0.065, R, GOOT, 12);
    v.rol([(s < 0 ? M0 : x1) + s * 0.07, 1.25, half - 0.15], 1, 0.04, 1.25, GOOT, 10);
  }
  v.rol([m, NOK + 0.08, 0], 2, 0.11, half + 0.22, PAN, 10);
  // schoorsteen
  v.doos(m + 0.5, m + 1.1, 4.4, 6.6, 1.4, 2, STEEN);
  v.doos(m + 0.44, m + 1.16, 6.6, 6.7, 1.34, 2.06, STUC);
  v.rol([m + 0.8, 6.85, 1.7], 1, 0.12, 0.16, PAN, 14);
}
function ramen(v) {
  for (const [as, plek, kant, a, b, y0, y1] of RAMEN) {
    const buiten = plek - kant * 0.2,
      half = kant * 0.012,
      dd = (s0, s1, h0, h1, uit, k) => {
        const [p, q] = [buiten - kant * uit, buiten + half * 4].sort((c, d) => c - d);
        if (as) v.doos(s0, s1, h0, h1, p, q, k);
        else v.doos(p, q, h0, h1, s0, s1, k);
      };
    // het achterste raam zit in een diepere muur
    const p = (s, y) => (as ? [s, y, buiten + half] : [buiten + half, y, s]);
    v.vlak([p(a, y0), p(b, y0), p(b, y1), p(a, y1)], as ? [0, 0, -kant] : [-kant, 0, 0], RUIT);
    dd(a, a + 0.07, y0, y1, 0.02, WIT);
    dd(b - 0.07, b, y0, y1, 0.02, WIT);
    dd(a, b, y0, y0 + 0.07, 0.02, WIT);
    dd(a, b, y1 - 0.07, y1, 0.02, WIT);
    const h = y0 + (y1 - y0) * 0.64,
      m = Math.round((b - a) / 0.62);
    dd(a, b, h - 0.022, h + 0.022, 0.012, WIT);
    for (let i = 1; i < m; i++) dd(a + ((b - a) * i) / m - 0.018, a + ((b - a) * i) / m + 0.018, y0, y1, 0.01, WIT);
    dd(a - 0.05, b + 0.05, y0 - 0.07, y0, 0.07, TEGEL);
    // luiken naast de ramen aan de voorkant
    if (!as && kant > 0)
      for (const s of [a - 0.4, b + 0.02]) {
        dd(s, s + 0.38, y0 - 0.02, y1 + 0.02, 0.05, DEURGROEN);
        dd(s + 0.06, s + 0.32, y0 + 0.08, y0 + 0.5, 0.062, WIT);
        dd(s + 0.06, s + 0.32, y0 + 0.62, y1 - 0.08, 0.062, WIT);
      }
  }
}
function voordeur(v) {
  v.doos(M0 + 0.06, M0 + 0.1, 0.04, 2.1, -0.5, 0.5, DEURGROEN);
  for (const s of [-1, 1]) v.doos(M0 - 0.02, M0 + 0.1, 0, 2.18, s * 0.52 - 0.05, s * 0.52 + 0.05, WIT);
  v.doos(M0 - 0.02, M0 + 0.1, 2.1, 2.22, -0.57, 0.57, WIT);
  v.doos(M0 + 0.045, M0 + 0.07, 1.35, 1.9, -0.26, 0.26, WIT);
  v.doos(M0 + 0.04, M0 + 0.06, 1.4, 1.85, -0.21, 0.21, RUIT);
  for (const s of [-1, 1]) v.doos(M0 + 0.045, M0 + 0.065, 0.25, 1.1, s * 0.22 - 0.15, s * 0.22 + 0.15, DEURGROEN);
  v.rol([M0 + 0.01, 1.05, 0.4], 0, 0.028, 0.03, KOPER, 14);
  v.doos(M0 + 0.045, M0 + 0.06, 1.16, 1.21, -0.14, 0.14, KOPER);
  // stoep, de bel en een lampje erboven
  v.doos(M0 - 0.9, M0 + 0.1, 0, 0.05, -0.8, 0.8, TEGEL);
  v.rol([M0 - 0.012, 1.25, 0.72], 0, 0.045, 0.012, KOPER, 20);
  v.rol([M0 - 0.028, 1.25, 0.72], 0, 0.018, 0.01, WIT, 14);
  v.doos(M0 - 0.16, M0, 2.3, 2.33, 0.66, 0.7, GOOT);
  bol(v, [M0 - 0.16, 2.22, 0.68], [0.06, 0.08, 0.06], LAMP, 10);
  // staptegels naar het pad
  for (let i = 0; i < 6; i++)
    v.doos(M0 - 1.65 - i * 0.72, M0 - 1.1 - i * 0.72, 0, 0.035, -0.32 + (i % 2) * 0.1, 0.32 + (i % 2) * 0.1, TEGEL);
  // bankje en bloempotten
  for (const x of [-0.62, -0.5, -0.38]) v.doos(x - 0.05, x + 0.05, 0.42, 0.45, 1.35, 2.85, HOUT);
  for (const y of [0.6, 0.74]) v.doos(-0.29, -0.26, y, y + 0.1, 1.35, 2.85, HOUT);
  for (const z of [1.5, 2.7]) {
    v.doos(-0.66, -0.62, 0, 0.42, z - 0.03, z + 0.03, GOOT);
    v.doos(-0.29, -0.25, 0, 0.86, z - 0.03, z + 0.03, GOOT);
    v.doos(-0.66, -0.25, 0.39, 0.42, z - 0.03, z + 0.03, GOOT);
  }
  for (const [x, z, s] of [
    [-0.6, -1.05, 1],
    [-0.55, 1.05, 0.8],
    [-0.62, -3.2, 1.15],
  ]) {
    draai(
      v,
      [x, 0, z],
      [
        [0.12 * s, 0],
        [0.18 * s, 0.28 * s],
        [0.2 * s, 0.28 * s],
        [0.2 * s, 0.33 * s],
        [0.16 * s, 0.33 * s],
        [0, 0.29 * s],
      ],
      PAN,
    );
    let q = 7 + Math.round(z * 10 + 50);
    const toeval = () => (q = (q * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 46; i++) {
      const a = i * 2.4,
        r = Math.sqrt((i + 0.5) / 46) * 0.24 * s,
        h = (0.36 + 0.2 * (1 - (r / (0.24 * s)) ** 2) + toeval() * 0.05) * s,
        p = [x + Math.cos(a) * r, h, z + Math.sin(a) * r];
      v.blok(
        p,
        [Math.cos(a) * 0.045, 0.012, Math.sin(a) * 0.045],
        [-Math.sin(a) * 0.028, 0, Math.cos(a) * 0.028],
        [0.002, 0.003, 0],
        BLAD,
      );
      if (i % 3 === 0) bol(v, [p[0], h + 0.028, p[2]], [0.03, 0.018, 0.03], BLOEM, 4);
    }
  }
}

const frag =
  KOP +
  LICHT +
  VLAKTE +
  `
    in vec3 vP,vN,vL;
    flat in int vK;
    flat in vec3 vG;
    uniform sampler2DArray tLaag,tLaagN;
    uniform vec4 uMat[32];
    out vec4 o;
    void main(){
      vec3 N=normalize(vN),V=normalize(uOog-vP),k=vec3(.6),licht=vec3(0.);
      if(dot(N,V)<0.)N=-N;
      float glans=0.;
      if(vK<32){
        vec3 a=abs(vG);
        vec2 u=a.y>.95?vL.xz:a.y>.2?vec2(vL.z,vL.y*1.36):vec2(a.x>a.z?vL.z:vL.x,vL.y);
        vec2 q=vec2(u.x,-u.y)/uMat[vK].xy;
        k=texture(tLaag,vec3(q,float(vK)),LB).rgb;
        vec2 nm=texture(tLaagN,vec3(q,float(vK)),LB).rg*2.-1.;
        vec3 Tu=normalize(cross(vec3(0.,1.,0.),N)+vec3(1e-4,0.,0.)),Tv=cross(N,Tu);
        N=normalize(N+(Tu*nm.x+Tv*nm.y)*.8);
        float vlek=texture(tRuis,vec2(vL.x+vL.z,vL.y*.6)*.17).r;
        k*=.80+.36*vlek;
        // onderaan opspattend vuil, op het dak wat mos
        if(vK==${STEEN}||vK==${STUC})k*=mix(.70,1.,smoothstep(0.,.9,vL.y+vlek*.4));
        if(vK==${PAN}&&a.y>.2)k=mix(k,k*vec3(.75,.95,.5),smoothstep(.50,.72,texture(tRuis,vL.zy*.31).r)*.6);
      } else if(vK==${WIT}){k=vec3(.72,.71,.67)*(.9+.14*texture(tRuis,vL.zy*.9).r);glans=.04;}
      else if(vK==${DEURGROEN}){k=vec3(.022,.085,.048);glans=.05;}
      else if(vK==${HOUT})k=vec3(.20,.135,.085)*(.6+.8*texture(tRuis,vec2(vL.z*.3,vL.x*9.+vL.y*7.)).r);
      else if(vK==${KOPER}){k=vec3(.55,.36,.10);glans=.4;}
      else if(vK==${BLAD})k=vec3(.055,.120,.022)*(.7+.6*texture(tRuis,vL.xz*3.).r);
      else if(vK==${BLOEM})k=vec3(.62,.045,.075);
      else if(vK==${GOOT})k=vec3(.16,.165,.165);
      else if(vK==${LAMP}){k=vec3(.7);licht=vec3(1.5,1.,.55);}
      vec4 l1,l2;
      plek(vP,l1,l2);
      if(vK==${RUIT}){
        // spiegeling van de lucht, met de warme kamer erachter
        vec3 R=reflect(-V,N);
        float f=.05+.95*pow(1.-max(dot(N,V),0.),5.);
        vec3 lu=lin(lucht(vec3(R.x,max(R.y,.02),R.z),3.));
        vec3 kamer=vec3(.17,.115,.065)*(.35+.8*texture(tRuis,vL.zy*.5+vL.x*.3).r);
        o=vec4(klaar(mix(kamer,lu,min(1.,f+.10)),vP),1.);
        return;
      }
      // waar twee vlakken elkaar raken en onder de dakrand valt minder licht
      float ao=mix(.62,1.,smoothstep(0.,.45,vP.y))*(abs(vG.y)<.2?mix(1.,.62,smoothstep(1.7,2.7,vL.y)*step(vL.y,2.75)):1.);
      if(vK==${WIT}&&vG.y<-.2)ao=.5;
      float zl=zonlicht(vP,normalize(vN));
      vec3 c=k*(EZ*max(dot(N,uZon),0.)*zl+omgevingp(N,l1,l2)*ao)*PI1+licht;
      c+=glans*EZ*zl*pow(max(dot(reflect(-V,N),uZon),0.),40.);
      o=vec4(klaar(c,vP),1.);
    }
  `;

export function koffiehuisje(M) {
  const v = new Vorm();
  gevel(v);
  ramen(v);
  voordeur(v);
  // alleen de kamer zelf is hol; van buiten zie je die niet, dus de ruiten zijn dicht
  const g = v.klaar(),
    [a, b] = DEUR.u,
    zet = (m) => {
      m.matrixAutoUpdate = false;
      m.matrix.set(a, 0, -b, DEUR.x, 0, 1, 0, 0, b, 0, a, DEUR.z, 0, 0, 0, 1);
      m.matrixWorld.copy(m.matrix);
      return m;
    },
    mat = (vertexShader, fragmentShader) =>
      new T.RawShaderMaterial({
        glslVersion: T.GLSL3,
        uniforms: M.U,
        side: T.DoubleSide,
        vertexShader,
        fragmentShader,
      });
  g.boundingSphere = new T.Sphere(new T.Vector3(KAMER.diep / 2, 2.5, 0), 9);
  const huis = zet(
      new T.Mesh(
        g,
        mat(
          KOP +
            `
              in vec3 position,a_n;
              in float a_k;
              uniform mat4 modelMatrix,viewMatrix,projectionMatrix;
              out vec3 vP,vN,vL;
              flat out int vK;
              flat out vec3 vG;
              void main(){
                vec4 w=modelMatrix*vec4(position,1.);
                vP=w.xyz;
                vN=mat3(modelMatrix)*a_n;
                vL=position;
                vG=a_n;
                vK=int(a_k+.5);
                gl_Position=projectionMatrix*(viewMatrix*w);
              }
            `,
          frag,
        ),
      ),
    ),
    schaduw = zet(
      new T.Mesh(
        g,
        mat(
          KOP +
            `in vec3 position;uniform mat4 modelMatrix,viewMatrix,projectionMatrix;void main(){gl_Position=projectionMatrix*(viewMatrix*(modelMatrix*vec4(position,1.)));}`,
          KOP + `out vec4 o;void main(){o=vec4(1.);}`,
        ),
      ),
    );
  huis.userData.driehoeken = v.I.length / 3;
  M.sc.add(huis);
  M.sch.add(schaduw);
  return huis;
}
