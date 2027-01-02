// Een vol maïsland is te groot om altijd elke plant te tekenen. Het land is in stukken verdeeld, dwars op de rijen: wat buiten beeld
// ligt slaat de motor over, en van een stuk ver weg blijft de helft of een kwart van de rijen over. Dat zie je daar niet.
import * as T from 'three';

const LANG = 30, // meter per stuk
  // eerst elke vierde rij, dan de andere even rijen, dan de rest
  BEURT = (rij) => (rij % 4 === 0 ? 0 : rij % 2 === 0 ? 1 : 2);

export class Maisstukken {
  /**
   * vorm = de geometrie van een plek, mat = het materiaal, rijen en plekken = hoeveel er staan, om = meter tussen twee plekken;
   * helft en kwart = zo ver weg blijft dat deel van de rijen over; plek(i, j) = de getallen i_p van plek j in rij i; land = { breed, lang, naar(x, z), uit(p, q) } van de maïs
   */
  constructor(vorm, mat, { rijen, plekken, om, plek, land, helft = 75, kwart = 170 }) {
    Object.assign(this, { land, helft, kwart });
    this.g = new T.Group();
    const per = Math.round(LANG / om),
      volgorde = [0, 1, 2].map((b) => Array.from({ length: rijen }, (_, i) => i).filter((i) => BEURT(i) === b));
    this.stukken = [];
    for (let van = 0; van < plekken; van += per) {
      const tot = Math.min(plekken, van + per),
        g = new T.InstancedBufferGeometry(),
        A = new Float32Array(rijen * (tot - van) * 4),
        /** welke plek in het land elk plantje is: rij maal plekken plus plek */
        nr = new Uint32Array(rijen * (tot - van)),
        aantal = [];
      let k = 0;
      for (const L of volgorde) {
        for (const i of L)
          for (let j = van; j < tot; j++, k++) {
            A.set(plek(i, j), k * 4);
            nr[k] = i * plekken + j;
          }
        aantal.push(k);
      }
      for (const n in vorm.attributes) g.setAttribute(n, vorm.attributes[n]);
      g.setIndex(vorm.index);
      g.setAttribute('i_p', new T.InstancedBufferAttribute(A, 4));
      const q = [van * om, tot * om],
        [x, z] = land.uit(land.breed / 2, (q[0] + q[1]) / 2);
      g.boundingSphere = new T.Sphere(new T.Vector3(x, 1.5, z), Math.hypot(land.breed, q[1] - q[0]) / 2 + 3);
      g.instanceCount = k;
      const o = new T.Mesh(g, mat);
      o.matrixAutoUpdate = false;
      this.g.add(o);
      this.stukken.push({ g, nr, q, aantal });
    }
  }
  /** elk beeld: hoeveel rijen zijn er van elk stuk nodig vanaf hier? */
  bij(oog, f) {
    const { land } = this,
      [p, q] = land.naar(oog.x, oog.z),
      opzij = Math.max(0, -p, p - land.breed);
    for (const s of this.stukken) {
      const ver = Math.hypot(opzij, Math.max(0, s.q[0] - q, q - s.q[1]), oog.y || 0);
      s.g.instanceCount = s.aantal[ver > this.kwart * f ? 0 : ver > this.helft * f ? 1 : 2];
    }
  }
}
