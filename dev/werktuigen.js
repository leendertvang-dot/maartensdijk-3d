import { Maaier } from '../src/maaier.js';
import { Hark } from '../src/hark.js';
import { Pers } from '../src/pers.js';
import { Kipper } from '../src/kipper.js';
import { laadModel } from '../src/voertuig.js';

export const werktuigen = [
  ['Maaier', 'maaier', Maaier],
  ['Hark', 'hark', Hark],
  ['Balenpers', 'pers', Pers],
  ['Kipper', 'trekker', Kipper],
].map(([naam, model, Soort]) => ({ naam, model, Soort, soort: 'werktuig' }));

export function toonbank(M) {
  const voorraad = new Map();
  let w, hoek, hoogte, afstand, tijd;
  return {
    get actief() {
      return !!w;
    },
    async zet(item, S) {
      if (!voorraad.has(item)) {
        const [model, trekker] = await Promise.all([laadModel(M.L, item.model), laadModel(M.L, 'trekker')]);
        const nieuw = new item.Soort(M, model, trekker, M.weiland);
        M.leven.push(nieuw);
        voorraad.set(item, nieuw);
      }
      w = voorraad.get(item);
      w.verzet({ x: S.x, z: S.z, kijk: S.kijk });
      w.toon(true);
      hoek = S.kijk + 0.9;
      hoogte = 0.34;
      afstand = 8;
      tijd = 0;
    },
    weg() {
      w?.toon(false);
      w = null;
    },
    draai(a, b) {
      hoek += a;
      hoogte = Math.max(0.06, Math.min(1.47, hoogte - b));
    },
    zoom(f) {
      afstand = Math.min(24, Math.max(3, afstand * f));
    },
    beeld(dt, speel) {
      if (speel) tijd += dt;
      const stand = (1 - Math.cos(tijd * 1.35)) / 2;
      w.draai = tijd * 6;
      if (w.soort === 'pers') w.klep = stand;
      if (w.soort === 'kipper') w.kiep = 0.84 * stand;
      if (w.soort === 'maaier' || w.soort === 'hark') {
        w.zetOpzij(stand);
        w.laag = stand;
      }
      w.plaats();
      const r = afstand * Math.cos(hoogte);
      return {
        x: w.x + r * Math.sin(hoek),
        z: w.z + r * Math.cos(hoek),
        y: w.h + 1 + afstand * Math.sin(hoogte),
        kijk: hoek,
        hoogte: -hoogte,
      };
    },
  };
}
