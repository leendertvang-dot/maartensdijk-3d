// Koeien en schapen in de weilanden rond het dorp. Per vak van het land ligt vast of er een kudde loopt, waar en hoe groot;
// welke wei dat is, is verzonnen. De koeien zijn die van het dorp (bouw/koe.py), het schaap is in code gemaakt.
import * as T from 'three';
import { Schaduwen } from './verkeer.js';
import { WEILAND } from './land.js';
import { toeval } from './struiken.js';

const VAK = 170,
  VER = 420,
  GRAS = 0, // zie buiten.js
  WEG = 1,
  CODE = 15, // de shader van de koe in dingen.js
  KOE = {
    nr: 'koe',
    kans: 0.42,
    maat: [2.5, 0.85, 1.45],
    los: 3.4,
    lod: [28, 95],
    poot: 0.75,
    pas: 0.55,
    staat: [1, 4],
  },
  SCHAAP = { nr: 'schaap', kans: 0.17, maat: [1.15, 0.5, 0.78], los: 1.7, lod: [45], poot: 0.36, pas: 0.4, staat: [1] },
  // zoveel van elke houding in een kudde: koeien 0, 2 en 3 grazen, 1 en 4 staan, 5 ligt; schapen 0 graast, 1 staat, 2 ligt
  POSE = { koe: [0, 0, 1, 2, 2, 3, 3, 4, 5, 5], schaap: [0, 0, 0, 0, 1, 1, 2] };

/** de kudde in vak i,j: een lijst dieren, vaak leeg. vrij(x, z) = open weiland waar niets staat */
export function kudde(i, j, land, vrij) {
  const t = (k) => toeval(i, j, 300 + k),
    s = t(0) < KOE.kans ? KOE : t(0) < KOE.kans + SCHAAP.kans ? SCHAAP : null,
    uit = [];
  if (!s) return uit;
  const wei = (x, z) => vrij(x, z) && land.soort(x, z) === GRAS && land.stof(x, z) >> 4 === 0,
    rond = (x, z, r, n = 8) => {
      for (let k = 0; k < n; k++) {
        const h = (k / n) * 2 * Math.PI;
        if (!wei(x + Math.cos(h) * r, z + Math.sin(h) * r)) return false;
      }
      return true;
    };
  // tussen twee plekken ligt geen sloot, weg of hek: dan is het dezelfde wei
  const samen = (x, z, a, b) => {
    const n = Math.ceil(Math.hypot(a - x, b - z));
    for (let k = 0; k <= n; k++) if (!wei(x + ((a - x) * k) / n, z + ((b - z) * k) / n)) return false;
    return true;
  };
  for (let poging = 0; poging < 5; poging++) {
    const x = (i + t(10 + poging)) * VAK,
      z = (j + t(20 + poging)) * VAK;
    if (!wei(x, z) || !rond(x, z, 9) || !rond(x, z, 22, 16)) continue;
    const n = 7 + Math.floor(t(30) * (s === KOE ? 9 : 14)),
      R = s === KOE ? 34 : 24;
    for (let k = 0; k < n * 2 && uit.length < n; k++) {
      const q = (m) => toeval(i * 64 + k, j, 400 + m),
        r = R * Math.sqrt(q(0)),
        h = q(1) * 6.283,
        a = x + r * Math.cos(h),
        b = z + r * Math.sin(h);
      if (uit.some((d) => Math.hypot(d.x - a, d.z - b) < s.los) || !rond(a, b, 2.2) || !samen(x, z, a, b)) continue;
      if ([7, -7].some((e) => land.soort(a + e, b) === WEG || land.soort(a, b + e) === WEG)) continue;
      const pose = POSE[s.nr][Math.floor(q(2) * POSE[s.nr].length)],
        // een kudde staat vaak ongeveer dezelfde kant op
        kijk = t(31) * 6.283 + (q(3) - 0.5) * 3.4,
        dier = { s, pose, x: a, z: b, kijk, schaal: 0.94 + 0.12 * q(4), loop: 0, pas: 0 };
      if (s.staat.includes(pose)) {
        // een paar dieren kuieren heen en weer tussen twee plekken
        const l = 6 + 9 * q(5),
          c = a - Math.sin(kijk) * l,
          d = b - Math.cos(kijk) * l;
        if (samen(a, b, c, d) && rond(c, d, 2.2) && !uit.some((o) => langs(o, a, b, c, d) < s.los))
          Object.assign(dier, { van: [a, b], naar: [c, d], heen: kijk, lang: l, t: q(6) * 100 });
      }
      // en niemand gaat op dat pad staan
      if (uit.some((o) => o.van && langs(dier, ...o.van, ...o.naar) < s.los)) continue;
      uit.push(dier);
    }
    break;
  }
  return uit;
}
/** hoe ver staat dier d van het lijnstuk af */
function langs(d, x, z, a, b) {
  const l2 = (a - x) ** 2 + (b - z) ** 2,
    t = Math.max(0, Math.min(1, ((d.x - x) * (a - x) + (d.z - z) * (b - z)) / l2));
  return Math.hypot(d.x - x - (a - x) * t, d.z - z - (b - z) * t);
}

const STIL = 14, // seconden rust na elke wandeling
  DRAAI = 4; // de laatste seconden daarvan draait hij om
/** zet een kuierend dier op zijn plek op tijdstip d.t */
export function kuier(d) {
  const duur = d.lang / d.s.pas,
    ronde = duur + STIL,
    k = Math.floor(d.t / ronde),
    t = d.t - k * ronde,
    terug = k % 2 === 1,
    f = Math.min(1, t / duur),
    g = terug ? 1 - f : f;
  d.x = d.van[0] + (d.naar[0] - d.van[0]) * g;
  d.z = d.van[1] + (d.naar[1] - d.van[1]) * g;
  const om = Math.max(0, (t - ronde + DRAAI) / DRAAI);
  d.kijk = d.heen + (terug ? Math.PI : 0) + Math.PI * om * om * (3 - 2 * om);
  // optrekken en stilvallen; ook bij het omdraaien stapt hij
  d.loop = Math.max(Math.min(1, t * 2, Math.max(0, (duur - t) * 2)), om > 0 ? 0.5 * Math.sin(om * Math.PI) : 0);
  d.pas = (d.t * d.s.pas) / (d.s.poot * 1.5);
}

/** een schaap in de maten van dingen.js: millimeters, x vooruit; pose 0 graast, 1 staat, 2 ligt */
function schaap(pose, fijn) {
  const P = [],
    N = [],
    U = [],
    K = [],
    I = [],
    laag = pose === 2 ? -0.27 : 0,
    punt = (p, n, donker, licht, roze) => {
      P.push(...p.map((v) => v * 1000));
      N.push(...n.map((v) => v * 127), 0);
      U.push(donker, 0);
      K.push(0, licht * 255, roze * 255, CODE);
      return P.length / 3 - 1;
    };
  /** een bol met drie stralen, gedraaid om de dwarsas; wol = hobbels */
  const bol = ([x, y, z], [a, b, c], hoek, n, m, wol, verf) => {
    const co = Math.cos(hoek),
      si = Math.sin(hoek),
      o = P.length / 3;
    for (let j = 0; j <= m; j++)
      for (let i = 0; i <= n; i++) {
        const h = (i / n) * 2 * Math.PI,
          v = (j / m) * Math.PI,
          d = [Math.cos(v), Math.sin(v) * Math.cos(h), Math.sin(v) * Math.sin(h)],
          bult = wol * Math.sin(d[0] * 9 + 1) * Math.sin(d[1] * 8 + d[2] * 3) * Math.cos(d[2] * 9),
          r = 1 + bult,
          q = [d[0] * a * r, d[1] * b * r, d[2] * c * r],
          e = [d[0] / a, d[1] / b, d[2] / c],
          l = Math.hypot(...e),
          k = e.map((w) => w / l),
          licht = 0.86 + (wol ? bult / wol : 0) * 0.14;
        punt(
          [x + q[0] * co - q[1] * si, y + q[0] * si + q[1] * co, z + q[2]],
          [k[0] * co - k[1] * si, k[0] * si + k[1] * co, k[2]],
          0,
          licht,
          verf ? verf(d) : 0,
        );
        if (i < n && j < m) {
          const s = o + j * (n + 1) + i;
          I.push(s, s + n + 1, s + 1, s + 1, s + n + 1, s + n + 2);
        }
      }
  };
  bol([0, 0.54 + laag, 0], [0.47, 0.245, 0.235], 0.03, fijn ? 18 : 8, fijn ? 13 : 5, 0.085);
  // nek en kop
  const graast = pose === 0,
    nek = graast ? [0.47, 0.42] : [0.45, 0.66 + laag],
    kop = graast ? [0.63, 0.17] : [0.6, 0.77 + laag];
  bol([nek[0], nek[1], 0], [0.2, 0.13, 0.125], graast ? -0.95 : 0.6, fijn ? 8 : 5, fijn ? 5 : 3, 0.03);
  bol([kop[0], kop[1], 0], [0.145, 0.078, 0.068], graast ? -1.05 : -0.42, fijn ? 9 : 5, fijn ? 6 : 3, 0, (d) =>
    d[0] > 0.75 ? 0.8 : 0.12,
  );
  if (!fijn) for (const z of [-1, 1]) bol([kop[0] - 0.07, kop[1] + 0.06, z * 0.1], [0.03, 0.02, 0.06], 0, 3, 2, 0);
  else
    for (const z of [-1, 1]) {
      bol([kop[0] - 0.08, kop[1] + 0.055, z * 0.11], [0.03, 0.016, 0.062], 0, 6, 4, 0, () => 0.35);
      // oog
      const o = P.length / 3;
      bol([kop[0] + (graast ? 0.02 : 0.035), kop[1] + 0.03, z * 0.062], [0.014, 0.014, 0.012], 0, 5, 3, 0);
      for (let i = o; i < P.length / 3; i++) U[i * 2] = 255;
    }
  if (pose !== 2)
    for (const [x, z] of [
      [0.27, 0.11],
      [0.27, -0.11],
      [-0.29, 0.12],
      [-0.29, -0.12],
    ]) {
      const n = fijn ? 6 : 4,
        o = P.length / 3,
        L = [
          [0.4, 0.05],
          [0.2, 0.026],
          [0.05, 0.026],
          [0.045, 0.031],
          [0, 0.034],
        ];
      L.forEach(([y, r], j) => {
        for (let i = 0; i <= n; i++) {
          const h = (i / n) * 2 * Math.PI;
          punt(
            [x + r * Math.cos(h), y, z + r * Math.sin(h)],
            [Math.cos(h), 0, Math.sin(h)],
            j > 2 ? 255 : 0,
            0.7,
            j < 3 ? 0.15 : 0,
          );
          if (i < n && j < L.length - 1) {
            const s = o + j * (n + 1) + i;
            I.push(s, s + 1, s + n + 1, s + 1, s + n + 2, s + n + 1);
          }
        }
      });
    }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(new Int16Array(P), 3));
  g.setAttribute('a_u', new T.BufferAttribute(new Uint8Array(U), 2, true));
  g.setAttribute('a_n', new T.BufferAttribute(new Int8Array(N), 4, true));
  g.setAttribute('a_k', new T.BufferAttribute(new Uint8Array(K), 4, true));
  g.setIndex(I);
  return g;
}

/** de poten zwaaien en de kop beweegt; i_b = stap, hoeveel, hoe hoog de poten zijn, een eigen getal */
const LOOP = `vec3 l=position*.001*i_a.w;
      {
        float h=i_b.z*i_a.w,been=smoothstep(h,h*.3,l.y)*smoothstep(.05,.10,abs(l.z)),voor=step(0.,l.x);
        float fase=i_b.x+(l.z>0.?0.:.5)+voor*.25;
        l.x+=been*i_b.y*h*.30*sin(fase*6.2832);
        l.y+=been*i_b.y*h*.10*max(cos(fase*6.2832),0.);
        l.z+=.05*sin(uTijd*.6+i_b.w*20.)*smoothstep(h*1.2,h*2.,l.x);
      }`;

// wol is geler dan een witte koe, met donkere kieren tussen de plukken
const WIT = 'vec3(.62,.58,.50)*(1.+h1*.16)',
  WOL =
    'vec3(.47,.425,.335)*mix(.45,1.25,smoothstep(.25,.7,texture(tRuis,(vP.xy+vP.zz*vec2(.8,-.6))*2.3).r*.55+texture(tRuis,(vP.zy+vP.xx*vec2(.7,.5))*5.1).r*.45))';

export class Weidevee {
  /** koeien = de lijst waar het geluid zijn geloei uit kiest; daar komen de koeien in de buurt bij */
  constructor(M, koeien = []) {
    this.M = M;
    this.vakken = new Map();
    this.hier = []; // wat er nu in de buurt is
    this.plek = [1e9, 1e9];
    this.tijd = M.tijd;
    this.koeien = koeien;
    this.vast = koeien.length;
    this.g = new T.Group();
    M.voertuigen.add(this.g);
    const { D } = M;
    for (const p of [0, 1, 2]) for (const l of [0, 1]) D.geo[`schaap${p}_${l}`] ||= schaap(p, !l);
    const mat = (wol) =>
      new T.RawShaderMaterial({
        glslVersion: T.GLSL3,
        vertexShader: D.mat.vertexShader
          .replace('uniform mat4 projectionMatrix', 'uniform float uTijd;uniform mat4 projectionMatrix')
          .replace('vec3 l=position*.001*i_a.w;', LOOP),
        fragmentShader: wol ? D.mat.fragmentShader.replace(WIT, WOL) : D.mat.fragmentShader,
        uniforms: D.mat.uniforms,
        side: T.DoubleSide,
      });
    this.L = {};
    for (const [s, poses, m] of [
      [KOE, 6, mat(false)],
      [SCHAAP, 3, mat(true)],
    ])
      for (let p = 0; p < poses; p++)
        for (let l = 0; l <= s.lod.length; l++) {
          const n = 24,
            ruim = () => new T.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(T.DynamicDrawUsage),
            q = D.stel(`${s.nr}${p}_${l}`, n, m, ruim(), ruim());
          if (!q) continue;
          q.max = n;
          this.g.add(q.o);
          this.L[`${s.nr}${p}_${l}`] = q;
        }
    this.schaduw = new Schaduwen(M, 140);
    this.g.add(this.schaduw.o);
  }
  vak(i, j) {
    const k = i + ',' + j;
    let v = this.vakken.get(k);
    if (v) return v;
    const { M } = this;
    if (!M.buiten?.op((i + 0.5) * VAK, (j + 0.5) * VAK)) return null; // nog niet geladen
    v = kudde(
      i,
      j,
      M.buiten,
      // niet in het hooiland van de boerderij
      (x, z) => M.buitenRand(x, z) && !M.vast(x, z) && Math.hypot(x - WEILAND.x, z + WEILAND.noord) > 130,
    );
    this.vakken.set(k, v);
    return v;
  }
  bij(oog, f = 1) {
    const { M } = this,
      dt = Math.max(0, Math.min(0.2, M.tijd - this.tijd));
    this.tijd = M.tijd;
    this.g.visible = !!M.buiten && oog.y < VER;
    if (!this.g.visible) {
      this.hier = [];
      return;
    }
    if (Math.hypot(oog.x - this.plek[0], oog.z - this.plek[1]) > 20 || M.jaar !== this.jaar || this.nog) {
      this.plek = [oog.x, oog.z];
      this.jaar = M.jaar;
      this.nog = false;
      this.hier = [];
      const m = Math.ceil(VER / VAK),
        i0 = Math.floor(oog.x / VAK),
        j0 = Math.floor(oog.z / VAK);
      for (let i = i0 - m; i <= i0 + m; i++)
        for (let j = j0 - m; j <= j0 + m; j++)
          for (const d of this.vak(i, j) || [])
            // in de winter staan de koeien op stal
            if ((d.s !== KOE || M.jaar !== 'winter') && Math.hypot(d.x - oog.x, d.z - oog.z) < VER + 40)
              this.hier.push(d);
      this.koeien.length = this.vast;
      for (const d of this.hier) if (d.s === KOE) this.koeien.push([d.x, d.z]);
    }
    for (const n in this.L) this.L[n].n = 0;
    const kijk = M.cam.getWorldDirection((this.voor ||= new T.Vector3())),
      schaduw = [];
    for (const d of this.hier) {
      const r = Math.hypot(d.x - oog.x, d.z - oog.z),
        ver = Math.hypot(r, oog.y);
      // sta je in de weg, dan wacht hij
      if (d.van && ver < VER) {
        if (r > 3.2) d.t += dt;
        kuier(d);
      }
      if (ver > VER * Math.max(0.5, f)) continue;
      // wat achter je loopt hoeft niet getekend te worden
      if (r > 25 && (d.x - oog.x) * kijk.x + (d.z - oog.z) * kijk.z < -0.2 * r && Math.abs(kijk.y) < 0.5) continue;
      let l = d.s.lod.findIndex((m) => ver < m * f);
      if (l < 0) l = d.s.lod.length;
      const q = this.L[`${d.s.nr}${d.pose}_${l}`];
      if (!q || q.n >= q.max) continue;
      // het model kijkt naar +x, de rest van de wereld naar -z
      q.IA.setXYZW(q.n, d.x, d.z, d.kijk + Math.PI / 2, d.schaal);
      q.IB.setXYZW(q.n++, d.pas % 1, d.loop, d.s.poot, d.schaal * 7);
      const [a, b, c] = d.s.maat,
        ligt = d.pose === (d.s === KOE ? 5 : 2);
      if (schaduw.length < 140)
        schaduw.push({ x: d.x, z: d.z, kijk: d.kijk, v: 0, maat: [a * 0.8, b, ligt ? c * 0.6 : c], fiets: false });
    }
    for (const n in this.L) {
      const q = this.L[n];
      q.g.instanceCount = q.n;
      q.o.visible = q.n > 0;
      if (q.n) q.IA.needsUpdate = q.IB.needsUpdate = true;
    }
    this.schaduw.zet(schaduw, oog);
  }
  /** je loopt of rijdt niet door een dier heen */
  raak(x, z, h) {
    if (h > 1.4) return null;
    for (const d of this.hier) {
      const dx = x - d.x,
        dz = z - d.z;
      if (dx * dx + dz * dz > 4) continue;
      const s = Math.sin(d.kijk),
        c = Math.cos(d.kijk),
        [a, b] = d.s.maat;
      if (Math.abs(dx * c - dz * s) < b * 0.42 && Math.abs(dx * s + dz * c) < a * 0.42) return this;
    }
    return null;
  }
}
