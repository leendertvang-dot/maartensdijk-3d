// Hoge bakens: de hoogspanningslijn ten zuiden van het dorp, twee zendmasten langs de A27 en de Domtoren in de verte.
import * as T from 'three';
import { KOP, LICHT } from './glsl.js';
import { Vorm, draadMat } from './vorm.js';

// Vakwerkmast met twee armen per kant; de hoogte is geschat
const TOP = 46,
  ARMEN = [
    [25, 9.5],
    [34, 6.5],
  ],
  ISOLATOR = 2.6,
  // halve breedte van de mast op hoogte y
  breed = (y) => (y < 22 ? 3.6 - (y / 22) * 2.5 : 1.1 - ((y - 22) / (TOP - 22)) * 0.95),
  ZEND = 38;

/** staven en draden als linten: van a naar b, halve dikte w */
class Linten {
  constructor() {
    this.P = [];
    this.R = [];
    this.S = [];
    this.I = [];
  }
  lijn(punten, w) {
    const n = punten.length;
    punten.forEach((p, i) => {
      const a = punten[Math.max(0, i - 1)],
        b = punten[Math.min(n - 1, i + 1)],
        k = this.S.length;
      for (const s of [-w, w]) {
        this.P.push(...p);
        this.R.push(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
        this.S.push(s);
      }
      if (i) this.I.push(k - 2, k - 1, k, k, k - 1, k + 1);
    });
  }
  klaar(mat) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(this.P), 3));
    g.setAttribute('a_r', new T.BufferAttribute(new Float32Array(this.R), 3));
    g.setAttribute('a_s', new T.BufferAttribute(new Float32Array(this.S), 1));
    g.setIndex(this.I);
    const o = new T.Mesh(g, mat);
    o.frustumCulled = false;
    o.matrixAutoUpdate = false;
    o.renderOrder = 8;
    return o;
  }
}

export class Bakens {
  constructor(M, { lijn, zend, dom }) {
    this.g = new T.Group();
    M.voertuigen.add(this.g);
    const staal = new Linten(),
      draad = new Linten();
    this.masten = [];
    for (let i = 0; i < lijn.length; i += 2) this.masten.push([lijn[i], -lijn[i + 1], TOP, 2.6]);
    this.hoogspanning(staal, draad);
    this.aantal = this.masten.length;
    const zender = new Linten();
    this.zendmasten(zender, zend);
    const grijs = draadMat(M.U, [0.125, 0.128, 0.12]);
    this.staal = staal.klaar(grijs);
    this.draad = draad.klaar(draadMat(M.U));
    this.zender = zender.klaar(grijs);
    this.dom = this.domtoren(M, dom[0], -dom[1]);
    this.domPlek = [dom[0], -dom[1]];
    this.zicht = M.U.uVer.value;
    this.g.add(this.staal, this.draad, this.zender, this.dom);
    M.leven.push(this);
  }
  /** alleen tekenen wat binnen zicht staat: op straat is dat meestal niets */
  bij(oog) {
    const ver = this.zicht.y,
      dicht = ([x, z], r = 0) => Math.hypot(x - oog.x, z - oog.z) < ver + r;
    this.dom.visible = dicht(this.domPlek);
    this.zender.visible = this.masten.slice(this.aantal).some((m) => dicht(m));
    // de masten staan op volgorde van west naar oost, dus wat je ziet is een aaneengesloten stuk
    let van = -1,
      tot = -1;
    for (let i = 0; i < this.aantal; i++)
      if (dicht(this.masten[i])) {
        if (van < 0) van = i;
        tot = i;
      }
    this.staal.visible = this.draad.visible = van >= 0;
    if (van < 0) return;
    const { staal, draad } = this.stuk,
      a = Math.max(0, van - 1),
      b = Math.min(this.aantal - 1, tot + 1);
    this.staal.geometry.setDrawRange(staal[van], staal[tot + 1] - staal[van]);
    this.draad.geometry.setDrawRange(draad[a], draad[b] - draad[a]);
  }
  hoogspanning(staal, draad) {
    // waar elke mast en elk vak draad begint in de lijst
    this.stuk = { staal: [0], draad: [0] };
    const L = this.masten,
      ogen = L.map(([x, z], i) => {
        // de armen staan dwars op de lijn, in een bocht op de helft
        const a = L[Math.max(0, i - 1)],
          b = L[Math.min(L.length - 1, i + 1)],
          l = Math.hypot(b[0] - a[0], b[1] - a[1]),
          ux = (b[0] - a[0]) / l,
          uz = (b[1] - a[1]) / l,
          // langs de lijn, omhoog, dwars
          op = (p, y, q) => [x + ux * p - uz * q, y, z + uz * p + ux * q];
        this.mast(staal, op);
        this.stuk.staal.push(staal.I.length);
        return [
          ...ARMEN.flatMap(([y, r]) => [-r, -r * 0.55, r * 0.55, r].map((q) => op(0, y - ISOLATOR, q))),
          op(0, TOP, 0),
        ];
      });
    for (let i = 1; i < ogen.length; i++) {
      const lang = Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]),
        zak = lang ** 2 / 11500;
      ogen[i].forEach((b, k) => {
        const a = ogen[i - 1][k],
          top = k === ogen[i].length - 1;
        draad.lijn(
          Array.from({ length: 17 }, (_, j) => {
            const t = j / 16;
            return [
              a[0] + (b[0] - a[0]) * t,
              a[1] + (b[1] - a[1]) * t - (top ? 0.7 : 1) * zak * 4 * t * (1 - t),
              a[2] + (b[2] - a[2]) * t,
            ];
          }),
          top ? 0.02 : 0.045,
        );
      });
      this.stuk.draad.push(draad.I.length);
    }
  }
  mast(staal, op) {
    const H = [0, 7, 13, 18, 22, 25, 28, 31, 34, 37, 40, 43, TOP];
    for (const [p, q] of [
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1],
    ])
      staal.lijn(
        [0, 22, TOP].map((y) => op(p * breed(y), y, q * breed(y))),
        0.11,
      );
    for (let i = 1; i < H.length; i++) {
      const [a, b] = [H[i - 1], H[i]],
        [r, s] = [breed(a), breed(b)];
      // kruisen op de vier zijden
      for (const k of [1, -1]) {
        staal.lijn([op(-r, a, k * r), op(s, b, k * s)], 0.05);
        staal.lijn([op(r, a, k * r), op(-s, b, k * s)], 0.05);
        staal.lijn([op(k * r, a, -r), op(k * s, b, s)], 0.05);
        staal.lijn([op(k * r, a, r), op(k * s, b, -s)], 0.05);
      }
    }
    for (const [y, r] of ARMEN)
      for (const k of [1, -1]) {
        const b = breed(y),
          punt = op(0, y, k * r);
        for (const p of [1, -1]) {
          staal.lijn([op(p * b, y, k * b), punt], 0.08);
          staal.lijn([op(p * b, y + 2.4, k * b), punt], 0.07);
          for (const t of [0.25, 0.5, 0.75]) {
            const q = k * (b + (r - b) * t),
              w = p * b * (1 - t),
              h = 2.4 * (1 - t);
            staal.lijn([op(w, y, q), op(w, y + h, q)], 0.04);
            staal.lijn([op(w, y + h, q), op(w * 0.7, y, q + k * (r - b) * 0.12)], 0.04);
          }
        }
        for (const q of [r, r * 0.55]) staal.lijn([op(0, y, k * q), op(0, y - ISOLATOR, k * q)], 0.09);
      }
  }
  /** slanke vakwerkmast met antennes bovenin */
  zendmasten(staal, zend) {
    for (const [x, y] of zend) {
      const z = -y,
        r = (h) => 1.1 - (h / ZEND) * 0.75,
        poot = (i, h) => [x + Math.cos((i * 2 * Math.PI) / 3) * r(h), h, z + Math.sin((i * 2 * Math.PI) / 3) * r(h)];
      this.masten.push([x, z, ZEND, 1.6]);
      for (let i = 0; i < 3; i++) {
        staal.lijn([poot(i, 0), poot(i, ZEND)], 0.07);
        for (let h = 0, k = 0; h < ZEND - 1; h += 2, k++)
          staal.lijn([poot(i + (k % 2), h), poot(i + 1 - (k % 2), h + 2)], 0.03);
        for (const h of [ZEND - 2.2, ZEND - 6.5]) {
          const a = (i * 2 * Math.PI) / 3 + 0.5,
            p = (q, y) => [x + Math.cos(a) * q, y, z + Math.sin(a) * q];
          staal.lijn([p(0.2, h), p(1.3, h)], 0.04);
          staal.lijn([p(1.3, h - 1.1), p(1.3, h + 1.1)], 0.16);
        }
      }
      staal.lijn(
        [
          [x, ZEND, z],
          [x, ZEND + 3, z],
        ],
        0.03,
      );
    }
  }
  /** twee vierkante geledingen van baksteen, daarop de open achtkante lantaarn: samen 112 meter */
  domtoren(M, x, z) {
    const V = new Vorm(),
      // prisma met n zijden van y0 naar y1; r is de halve breedte
      zuil = (n, r0, r1, y0, y1, k, cx = 0, cz = 0) => {
        const s = 1 / Math.cos(Math.PI / n),
          p = (i, r, y) => {
            const a = ((i + 0.5) / n) * 2 * Math.PI;
            return [cx + Math.cos(a) * r * s, y, cz + Math.sin(a) * r * s];
          };
        for (let i = 0; i < n; i++) {
          const a = ((i + 1) / n) * 2 * Math.PI;
          V.vlak(
            [p(i, r0, y0), p(i + 1, r0, y0), p(i + 1, r1, y1), p(i, r1, y1)],
            [Math.cos(a), (r0 - r1) / (y1 - y0), Math.sin(a)],
            k,
          );
        }
        const boven = Array.from({ length: n }, (_, i) => V.punt(p(i, r1, y1), [0, 1, 0], k));
        for (let i = 1; i < n - 1; i++) V.I.push(boven[0], boven[i], boven[i + 1]);
      };
    zuil(4, 10, 10, 0, 40, 0);
    zuil(4, 10.7, 10.7, 40, 41.6, 1);
    zuil(4, 8.4, 8.4, 41.6, 68, 0);
    zuil(4, 9.1, 9.1, 68, 69.6, 1);
    for (const a of [-1, 1])
      for (const b of [-1, 1]) {
        zuil(4, 1.7, 1.5, 0, 40, 0, a * 9.4, b * 9.4);
        zuil(4, 1.3, 1.1, 41.6, 68, 0, a * 7.9, b * 7.9);
        zuil(4, 0.7, 0.05, 69.6, 76, 1, a * 8.2, b * 8.2);
      }
    // lantaarn: acht pijlers met lucht ertussen
    for (let i = 0; i < 8; i++) {
      const a = ((i + 0.5) / 8) * 2 * Math.PI;
      zuil(4, 1.05, 0.9, 69.6, 95, 1, Math.cos(a) * 5.9, Math.sin(a) * 5.9);
    }
    zuil(8, 6.2, 6.2, 69.6, 73, 1);
    zuil(8, 6.4, 6.4, 92, 96.5, 1);
    zuil(8, 5.3, 0.25, 96.5, 110, 2);
    zuil(4, 0.12, 0.05, 110, 112.3, 2);
    // de kerk erachter, los van de toren sinds het schip is ingestort
    const dak = (x0, x1, z0, z1, y0, y1) => {
      const m = (z0 + z1) / 2,
        l = Math.hypot(y1 - y0, m - z0);
      for (const s of [-1, 1]) {
        const q = s < 0 ? z0 : z1;
        V.vlak(
          [
            [x0, y0, q],
            [x1, y0, q],
            [x1, y1, m],
            [x0, y1, m],
          ],
          [0, (m - z0) / l, (s * (y1 - y0)) / l],
          2,
        );
      }
      for (const e of [x0, x1])
        V.vlak(
          [
            [e, y0, z0],
            [e, y0, z1],
            [e, y1, m],
            [e, y1, m],
          ],
          [e === x0 ? -1 : 1, 0, 0],
          0,
        );
    };
    V.doos(52, 104, 0, 31, -7, 7, 0);
    dak(52, 104, -7, 7, 31, 43);
    V.doos(50, 62, 0, 31, -24, 24, 0);
    zuil(4, 6, 0.1, 31, 43, 2, 56, 0);
    const o = new T.Mesh(
      V.klaar(),
      new T.RawShaderMaterial({
        glslVersion: T.GLSL3,
        uniforms: { ...M.U, uPlek: { value: new T.Vector3(x, 0, z) } },
        side: T.DoubleSide,
        vertexShader:
          KOP +
          `
            in vec3 position,a_n;
            in float a_k;
            uniform vec3 uPlek;
            uniform mat4 viewMatrix,projectionMatrix;
            out vec3 vP,vN,vL;
            flat out float vK;
            void main(){
              vL=position;
              vP=position+uPlek;
              vN=a_n;
              vK=a_k;
              gl_Position=projectionMatrix*(viewMatrix*vec4(vP,1.));
            }
          `,
        fragmentShader:
          KOP +
          LICHT +
          `
            in vec3 vP,vN,vL;
            flat in float vK;
            out vec4 o;
            void main(){
              vec3 N=normalize(vN);
              vec3 a=vK<.5?vec3(.21,.135,.095):vK<1.5?vec3(.34,.30,.24):vec3(.075,.085,.095);
              // hoge spitse nissen in de geledingen
              if(vK<.5&&abs(N.y)<.3&&max(abs(vL.x),abs(vL.z))<11.){
                float u=abs(N.x)>abs(N.z)?vL.z:vL.x,v=vL.y<41.?(vL.y-5.)/31.:(vL.y-45.)/20.;
                float q=abs(fract(u/5.4+.5)-.5)*5.4;
                a*=1.-.62*step(q,1.5*sqrt(clamp((1.-v)*5.,0.,1.)))*step(0.,v)*step(v,1.)*step(abs(u),8.1);
              }
              vec3 c=a*(EZ*max(dot(N,uZon),0.)+omgeving(N))*PI1;
              // zelfde nevel als het land eromheen, iets dunner: zo hoog hangt er minder damp
              vec3 k=afwerking(nevel(c,vP));
              o=vec4(mix(horizon(k,vP),k,.22*uVlieg.x*smoothstep(10.,70.,vL.y)),1.);
            }
          `,
      }),
    );
    o.frustumCulled = false;
    o.matrixAutoUpdate = false;
    return o;
  }
  /** hoogte van een mast op deze plek, voor wie vliegt */
  hoogte(x, z) {
    for (const [a, b, h, r] of this.masten) if (Math.abs(x - a) < r && Math.abs(z - b) < r) return h;
    return 0;
  }
}
