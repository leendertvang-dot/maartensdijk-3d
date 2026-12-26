// Valt iets in beeld? Wat achter je staat hoeft de kaart niet te tekenen. Voor alles wat zelf beweegt; bomen en huizen hebben
// hun eigen lijsten.
import * as T from 'three';

const LAAG = 5, // m: hieronder sta je op de grond en houden huizen en bomen het verre land uit beeld
  RUIMTE = 0.5; // m speling, want het beeld trilt een fractie van een punt voor de gladde randen

export class InBeeld {
  constructor() {
    this.F = new T.Frustum();
    this.m = new T.Matrix4();
    this.bol = new T.Sphere();
  }
  /** aanroepen als de camera staat; ver = zo ver weg worden huizen getekend */
  zet(cam, ver) {
    this.oog = cam.position;
    this.grens = this.oog.y < LAAG ? Math.max(1000, ver) : Infinity;
    this.F.setFromProjectionMatrix(this.m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
  }
  /** te ver om vanaf de grond nog te zien: de A27 en het spoor lopen kilometers door */
  teVer(x, z, r) {
    return Math.hypot(x - this.oog.x, z - this.oog.z) - r > this.grens;
  }
  /** raakt een bol met straal r het beeld? */
  ziet(x, y, z, r) {
    if (this.teVer(x, z, r)) return false;
    this.bol.center.set(x, y, z);
    this.bol.radius = r + RUIMTE;
    return this.F.intersectsSphere(this.bol);
  }
}

/** knipt een lang net in vakken van zoveel meter, zodat alleen het stuk in beeld getekend wordt; dik = hoever de shader uitsteekt */
export function inStukken(g, vak, dik = 0) {
  const p = g.getAttribute('position'),
    I = g.index.array,
    V = new Map();
  for (let i = 0; i < I.length; i += 3) {
    const k = Math.floor(p.getX(I[i]) / vak) + ',' + Math.floor(p.getZ(I[i]) / vak);
    V.has(k) || V.set(k, []);
    V.get(k).push(I[i], I[i + 1], I[i + 2]);
  }
  const punt = new T.Vector3();
  return [...V.values()].map((L) => {
    const uit = new T.BufferGeometry(),
      doos = new T.Box3();
    for (const n in g.attributes) uit.setAttribute(n, g.attributes[n]);
    uit.setIndex(L);
    for (const i of L) doos.expandByPoint(punt.fromBufferAttribute(p, i));
    uit.boundingBox = doos;
    uit.boundingSphere = doos.getBoundingSphere(new T.Sphere());
    uit.boundingSphere.radius += dik;
    return uit;
  });
}
