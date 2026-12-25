// Zet de huizen en bomen langs een parcours alvast op de videokaart terwijl je bij de start staat te wachten. Anders gebeurt dat
// tijdens het rijden, bij elke bocht waar je iets voor het eerst ziet, en dat voel je als schokjes.
import * as T from 'three';

const DICHTBIJ = 200, // meters van het parcours
  TIJD = 7, // zoveel milliseconden per beeld
  HOOGUIT = 16; // en zoveel stukken

export class Voorladen {
  constructor(M) {
    this.M = M;
    this.gehad = new WeakSet(); // netten en materialen die er al op staan
    this.rij = [];
  }
  /** P = punten van het parcours, {x, z} */
  begin(P) {
    const { M, gehad } = this,
      bol = new T.Sphere(),
      stoffen = new Set(),
      punten = P.filter((_, i) => i % 30 === 0);
    this.rij = [];
    const langs = (o) => {
      // toestellen die ergens anders staan hoeven niet
      if (!o.visible && M.vloot.some((v) => v.g === o)) return;
      if (o.isMesh && !gehad.has(o)) {
        const nieuw = !gehad.has(o.material) && !stoffen.has(o.material);
        let dicht = false;
        if (o.frustumCulled) {
          const g = o.geometry;
          if (!g.boundingSphere) g.computeBoundingSphere();
          bol.copy(g.boundingSphere).applyMatrix4(o.matrixWorld);
          dicht = punten.some((p) => Math.hypot(p.x - bol.center.x, p.z - bol.center.z) < DICHTBIJ + bol.radius);
        }
        if (nieuw || dicht) {
          this.rij.push(o);
          stoffen.add(o.material);
        }
      }
      for (const k of o.children) langs(k);
    };
    langs(M.sc);
  }
  stop() {
    this.rij = [];
  }
  /** een paar stukken per beeld, getekend in een hoekje dat je nooit ziet */
  tik() {
    const { M, rij, gehad } = this,
      { R } = M;
    if (!rij.length) return;
    this.doel ||= new T.WebGLRenderTarget(4, 4);
    const van = performance.now(),
      was = R.getRenderTarget();
    R.setRenderTarget(this.doel);
    for (let n = 0; n < HOOGUIT && rij.length && performance.now() - van < TIJD; n++) {
      const o = rij.pop(),
        oud = [o.visible, o.frustumCulled, o.children];
      if (!o.parent) continue;
      o.visible = true;
      o.frustumCulled = false;
      o.children = [];
      try {
        R.render(o, M.cam);
      } finally {
        [o.visible, o.frustumCulled, o.children] = oud;
      }
      gehad.add(o);
      gehad.add(o.material);
    }
    R.setRenderTarget(was);
  }
}
