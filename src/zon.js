// Buitenlicht voor de gedeelde materialen. De richting voor de schaduwcamera blijft ook bij de horizon bruikbaar.
import * as T from 'three';
import { zonnestand } from './daglicht.js';

export const AANTAL = 6;
export class Zon {
  constructor() {
    this.U = {
      uZon: { value: new T.Vector3() },
      uSchijf: { value: new T.Vector4() }, // echte zonnestand en draaiing van het wolkendek
      uDaglicht: { value: new T.Vector4() }, // daglicht, avondrood, lampen, gewicht van de vaste schaduwkaarten
      uZonkleur: { value: new T.Vector3() },
      uStrooi: { value: new T.Vector3() },
      uLantaarns: { value: new Float32Array(AANTAL * 4) },
      uKoplamp: { value: new T.Vector2() }, // aan en hoogte van de weg
    };
    this.zet(16);
  }

  zet(uur) {
    if (this.uur === uur) return;
    this.uur = uur;
    const { x, y, z, dag, zon, rood, lamp, kaart, draai } = zonnestand(uur);
    const U = this.U;
    U.uSchijf.value.set(x, y, z, draai);
    U.uZon.value.set(x, Math.max(0.085, y), z).normalize();
    U.uDaglicht.value.set(dag, rood, lamp, kaart);
    U.uZonkleur.value.set(9.3, 7.7 - 3.5 * rood, 5.9 - 4.5 * rood).multiplyScalar(zon);
    // De hemel blijft bij maanlicht blauw. Warm licht komt dan vooral van de lantaarns.
    U.uStrooi.value.set(0.112 + 0.888 * dag + 0.09 * rood, 0.16 + 0.84 * dag, 0.26 + 0.74 * dag - 0.06 * rood);
  }

  /** Alleen bij schemer of nacht en na een paar meter lopen de dichtstbijzijnde lantaarns zoeken. */
  lampen(oog, lijst, voertuig) {
    if (!this.U.uDaglicht.value.z) return;
    const aan = voertuig?.motor && voertuig.g.visible && ['auto', 'trekker'].includes(voertuig.soort);
    this.U.uKoplamp.value.set(aan ? 1 : 0, aan ? voertuig.g.position.y : 0);
    const { x, z } = oog;
    if (lijst.length === this.aantal && (x - this.x) ** 2 + (z - this.z) ** 2 < 9) return;
    this.x = x;
    this.z = z;
    this.aantal = lijst.length;
    const nabij = [];
    for (const l of lijst) {
      const d = (l.x - x) ** 2 + (l.z - z) ** 2;
      if (d < 55 ** 2) nabij.push({ l, d });
    }
    nabij.sort((a, b) => a.d - b.d);
    const uit = this.U.uLantaarns.value;
    uit.fill(0);
    for (let i = 0; i < Math.min(nabij.length, AANTAL); i++) {
      const { l, d } = nabij[i];
      uit.set([l.x, l.y, l.z, Math.min(1, (55 - Math.sqrt(d)) / 18)], i * 4);
    }
  }
}

// De lichtbron zit aan het eind van de mast. Maten volgen de drie modellen in bouw/model.py.
export function lantaarn([x, z, hoek, schaal, soort]) {
  const arm = [1.54, 1.18, 0][soort] * schaal;
  return { x: x + Math.cos(hoek) * arm, z: z - Math.sin(hoek) * arm, y: [6.4, 4.9, 3.6][soort] * schaal };
}
