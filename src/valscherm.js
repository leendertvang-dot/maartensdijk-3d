// Het doek van de parachute: negen luchtkamers naast elkaar, en de lijnen naar de springer. Alleen vorm en kleur.
import * as T from 'three';
import { stofNr } from './voertuig.js';
import { draadMat } from './vorm.js';
import { KOP, LICHT } from './glsl.js';

const KAMERS = 9,
  STRAAL = 7.1, // van de schouders tot het doek
  HOEK = 0.6, // halve boog van tip tot tip
  KOORDE = 2.9, // van voor naar achter
  VOOR = 1.25, // zoveel daarvan ligt voor de springer
  DIK = 0.36,
  BREED = 5, // vlakjes per kamer, opzij
  LANG = 11; // en in de lengte
// kleur per kamer, van links naar rechts; de stoffen zijn van de eenden en hier dus vrij
const STREPEN = [0, 1, 2, 2, 1, 2, 2, 1, 0],
  KLEUR = [
    ['kop', 'veer', [0.02, 0.07, 0.3]],
    ['dons', 'bruin', [0.7, 0.69, 0.65]],
    ['borst', 'snavel', [0.72, 0.16, 0.015]],
  ],
  DOORSCHIJN = 1.1; // van onderen zie je de zon door het doek

/** hoekpunten zoals het materiaal van voertuig.js ze verwacht; naad = afstand tot een stiknaad in meters */
export function alsModel(g, stof, ao = 1, naad = null) {
  const P = g.attributes.position,
    N = g.attributes.normal,
    n = P.count,
    nr = stofNr(stof),
    p = new Float32Array(n * 4),
    a_n = new Float32Array(n * 4),
    m = new Float32Array(n * 4),
    u = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    p.set([P.getX(i) * 4000, P.getY(i) * 4000, P.getZ(i) * 4000, 0], i * 4);
    a_n.set([N.getX(i), N.getY(i), N.getZ(i), ao], i * 4);
    m.set([nr, nr, 0, 128], i * 4);
    u.set([0.5 + (naad ? naad[i] : 0.5), 1], i * 2);
  }
  const uit = new T.BufferGeometry();
  for (const [k, l, s] of [
    ['a_p', p, 4],
    ['a_n', a_n, 4],
    ['a_m', m, 4],
    ['a_u', u, 2],
  ])
    uit.setAttribute(k, new T.BufferAttribute(l, s));
  uit.setIndex(g.index);
  return uit;
}

/** plek op het doek: u van -1 (links) tot 1, w van 0 (voor) tot 1, boven = 1 of 0; bol = hoe ver de kamer opbolt */
function plek(u, w, boven, bol = 0) {
  const tip = 1 - 0.16 * u ** 4,
    dikte = DIK * tip * (0.32 + 2.7 * w ** 0.6 * (1 - w) * (1 - 0.45 * w)) * (w > 0.98 ? 0.15 : 1),
    // de onderkant is bijna vlak, de bovenkant staat bol als een vleugel
    r = STRAAL + (boven ? dikte * 0.85 + bol : -dikte * 0.15 - bol * 0.4) - 0.1 * w,
    h = u * HOEK;
  return [Math.sin(h) * r, Math.cos(h) * r, (w * KOORDE - VOOR) * tip];
}

/** alle stukken van het doek: [vorm, stof] */
export function doek() {
  const uit = [];
  for (let k = 0; k < KAMERS; k++) {
    const [boven, onder] = KLEUR[STREPEN[k]];
    for (const kant of [1, 0]) {
      const P = [],
        I = [],
        naad = [];
      for (let j = 0; j <= LANG; j++)
        for (let i = 0; i <= BREED; i++) {
          const s = (i / BREED) * 2 - 1,
            w = (j / LANG) ** 1.35,
            u = ((k + (s + 1) / 2) / KAMERS) * 2 - 1;
          P.push(...plek(u, w, kant, 0.085 * (1 - s * s) * Math.min(1, (1 - w) * 3)));
          naad.push(((1 - Math.abs(s)) * STRAAL * HOEK) / KAMERS);
          if (i === BREED || j === LANG) continue;
          const a = j * (BREED + 1) + i,
            b = a + BREED + 1;
          I.push(...(kant ? [a, b, a + 1, a + 1, b, b + 1] : [a, a + 1, b, a + 1, b + 1, b]));
        }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
      g.setIndex(I);
      g.computeVertexNormals();
      uit.push([alsModel(g, kant ? boven : onder, kant ? 1 : 0.85, naad), kant ? boven : onder]);
    }
    // de open voorkant waar de lucht in blaast, en de zijkanten van de buitenste kamers
    const rand = (hoeken) => {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(hoeken.flat(), 3));
      const n = hoeken.length / 2,
        I = [];
      for (let i = 0; i < n - 1; i++) I.push(2 * i, 2 * i + 2, 2 * i + 1, 2 * i + 1, 2 * i + 2, 2 * i + 3);
      g.setIndex([...I, ...[...I].reverse()]);
      g.computeVertexNormals();
      // beide kanten zijn te zien: de normaal is dan nul, dus zelf zetten
      const N = g.attributes.normal;
      for (let i = 0; i < N.count; i++) N.setXYZ(i, 0, 0, -1);
      return g;
    };
    const mond = [];
    for (let i = 0; i <= BREED; i++) {
      const s = (i / BREED) * 2 - 1,
        u = ((k + (s + 1) / 2) / KAMERS) * 2 - 1,
        bol = 0.085 * (1 - s * s);
      mond.push(plek(u, 0, 1, bol), plek(u, 0, 0, bol));
    }
    uit.push([alsModel(rand(mond), 'stof', 0.5), 'stof']);
    if (k === 0 || k === KAMERS - 1) {
      const zij = [];
      for (let j = 0; j <= LANG; j++) for (const b of [1, 0]) zij.push(plek(k ? 1 : -1, (j / LANG) ** 1.35, b));
      uit.push([alsModel(rand(zij), boven, 0.8), boven]);
    }
  }
  return uit;
}

/** kleuren van het doek in het materiaal van dit ene voertuig zetten */
export function verf(U) {
  for (const [boven, onder, k] of KLEUR) {
    for (const [stof, licht] of [
      [boven, 0],
      [onder, DOORSCHIJN],
    ]) {
      U.uMa.value[stofNr(stof)].set(...k, 0.75);
      U.uMb.value[stofNr(stof)].set(0, 0, licht, 0);
    }
  }
}

/** waar de lijnen aan het doek vastzitten: [plek, 'voor' of 'achter', links of rechts] */
const VAST = [];
for (let k = 0; k <= KAMERS; k++)
  for (const [w, lus] of [
    [0.1, 'voor'],
    [0.62, 'achter'],
  ]) {
    const u = (k / KAMERS) * 2 - 1;
    VAST.push([new T.Vector3(...plek(u, w, 0)), lus, u < 0 ? 0 : 1]);
  }
// twee stuurlijnen aan elke achterhoek, die naar de handen gaan
for (const u of [-0.95, -0.6, 0.6, 0.95]) VAST.push([new T.Vector3(...plek(u, 1, 0)), 'hand', u < 0 ? 0 : 1]);
const RIEMEN = 4;

/** dunne lijnen van het doek naar de riemen, en de riemen naar de schouders; plekken in de wereld */
export class Lijnen {
  constructor(M, nr) {
    const n = VAST.length + RIEMEN,
      g = new T.BufferGeometry(),
      I = [];
    for (let i = 0; i < n; i++) I.push(4 * i, 4 * i + 1, 4 * i + 2, 4 * i + 1, 4 * i + 3, 4 * i + 2);
    g.setIndex(I);
    for (const [k, s] of [
      ['position', 3],
      ['a_r', 3],
      ['a_s', 1],
    ])
      g.setAttribute(k, new T.BufferAttribute(new Float32Array(n * 4 * s), s).setUsage(T.DynamicDrawUsage));
    // een gewone draad laat het bewegingsnummer van de achtergrond staan. Deze lijnen hangen aan jou en zouden dan
    // wegvegen, dus ze krijgen je eigen nummer; van ver zijn ze lichter in plaats van doorzichtig
    const mat = draadMat(M.U);
    Object.assign(mat, {
      transparent: false,
      depthWrite: true,
      blending: T.NoBlending,
      fragmentShader:
        KOP +
        LICHT +
        `
          in vec3 vP;
          in float vD;
          out vec4 o;
          void main(){
            o=vec4(klaar(mix(vec3(.27,.26,.23),vec3(.07,.066,.06),vD),vP),1.-${nr}./255.);
          }
        `,
    });
    this.m = new T.Mesh(g, mat);
    this.m.frustumCulled = false;
    this.a = new T.Vector3();
    this.b = new T.Vector3();
  }
  streep(i, a, b, half) {
    const { position: P, a_r: R, a_s: S } = this.m.geometry.attributes,
      dx = b.x - a.x,
      dy = b.y - a.y,
      dz = b.z - a.z,
      l = Math.hypot(dx, dy, dz) || 1;
    for (let k = 0; k < 4; k++) {
      const p = k < 2 ? a : b,
        j = 4 * i + k;
      P.setXYZ(j, p.x, p.y, p.z);
      R.setXYZ(j, dx / l, dy / l, dz / l);
      S.setX(j, k % 2 ? half : -half);
    }
  }
  /** kap = groep van het doek; lus = { voor, achter, hand, schouder }, elk [links, rechts] in de wereld */
  zet(kap, lus) {
    VAST.forEach(([p, soort, kant], i) =>
      this.streep(i, this.a.copy(p).applyMatrix4(kap.matrixWorld), lus[soort][kant], 0.004),
    );
    let i = VAST.length;
    for (const kant of [0, 1])
      for (const s of ['voor', 'achter']) this.streep(i++, lus[s][kant], lus.schouder[kant], 0.018);
    for (const k of ['position', 'a_r', 'a_s']) this.m.geometry.attributes[k].needsUpdate = true;
  }
}
