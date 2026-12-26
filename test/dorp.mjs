// Het dorp zonder beeld: genoeg om in Node te rijden, te botsen en te laden. Veel sneller dan een browser.
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import * as T from 'three';
import { Motor } from '../src/motor.js';

// het scherm in een cabine is een doek; hier tekent niemand erop
globalThis.document ??= { createElement: () => ({ getContext: () => null }) };

const DATA = path.resolve(import.meta.dirname, '../public/data'),
  bin = (n) => {
    const b = fs.readFileSync(path.join(DATA, n));
    return b[0] === 31 && b[1] === 139 ? zlib.gunzipSync(b) : b;
  };
export const json = (n) => JSON.parse(bin(n));

/** een motor die niets tekent, met de echte botsingskaart, grondsoorten en wegen */
export function dorp() {
  const M = Object.create(Motor.prototype),
    I = json('dorp.json'),
    terrein = M.maakTerrein(I);
  Object.assign(terrein, {
    bots: new Uint8Array(bin('bots.bin')),
    grond: new Uint8Array(bin('grond.bin')),
    straat: new Uint8Array(bin('straat.bin')),
  });
  return Object.assign(M, {
    I,
    terrein,
    leven: [],
    vloot: [],
    voertuigen: new T.Group(),
    sch: new T.Scene(),
    U: {},
    kijk: 0,
    cam: { aspect: 1.8 },
    L: {
      json: async (n) => json(n),
      bin: async (n) => {
        const b = bin(n);
        return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
      },
    },
    laadDak: async () => {},
    dakhoogte: () => 0,
  });
}
