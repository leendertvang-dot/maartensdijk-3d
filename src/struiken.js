// De struiken in tuinen, plantsoenen, bossen en op de heide buiten het dorp. Een vak van twintig meter wordt pas gevuld als je in de buurt bent,
// uit de kaart die er toch al is: zie bouw/erfland.py. Weet niets van beeld; groen.js tekent ze zoals die van het dorp.
export const VAK = 20;
const WEG = 1, // zie buiten.js
  STAP = 1.55, // meter tussen twee struiken
  STRUIK = 2,
  AARDE = 3, // nummers uit TERREIN in bouw/wegsoort.py
  // per soort grond hoe vaak er een struik staat en hoe hoog die is: loofbos, naaldbos, heide
  WILD = { 11: [0.12, 0.35, 1.7], 12: [0.05, 0.3, 1.1], 13: [0.07, 0.3, 0.45] },
  SOORT = [0, 0, 0, 1, 1, 1, 2, 2, 3, 4, 6],
  GROEN = [0, 1, 2],
  LAAG = [0, 1, 3, 4, 6];

/** steeds hetzelfde toeval op dezelfde plek, van 0 tot 1 */
export const toeval = (i, j, k) => {
  let h = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(k, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

/** staat er binnen een meter of twintig een huis? */
const bijHuis = (land, x, z) => {
  for (let a = -20; a <= 20; a += 5) for (let b = -20; b <= 20; b += 5) if (land.hoogte(x + a, z + b) > 2) return true;
  return false;
};

/**
 * de struiken in vak i,j als [x, z, draai, hoogte, soort, tint]
 * land = de Vlakte van buiten.js, mag(x, z) = ligt deze plek buiten het dorp en is hij vrij
 */
export function struiken(land, i, j, mag) {
  const uit = [],
    a0 = Math.ceil((i * VAK) / STAP),
    a1 = Math.ceil(((i + 1) * VAK) / STAP),
    b0 = Math.ceil((j * VAK) / STAP),
    b1 = Math.ceil(((j + 1) * VAK) / STAP);
  for (let a = a0; a < a1; a++)
    for (let b = b0; b < b1; b++) {
      const t = (k) => toeval(a, b, k),
        x = (a + (t(0) - 0.5) * 0.8) * STAP,
        z = (b + (t(1) - 0.5) * 0.8) * STAP,
        s = land.stof(x, z) >> 4,
        wild = WILD[s];
      if (wild ? t(2) > wild[0] : s !== STRUIK && (s !== AARDE || t(2) > 0.2)) continue;
      // in het bos staan vooral lage struiken en af en toe een hoge
      const hoog = wild ? wild[1] + wild[2] * t(3) ** 2 : s === STRUIK ? 0.8 + 0.9 * t(3) : 0.4 + 0.5 * t(3),
        r = 0.45 * hoog + 0.25;
      if (!mag(x, z)) continue;
      // niet door een muur, in de sloot of over de weg
      if (
        [
          [0, 0],
          [r, 0],
          [-r, 0],
          [0, r],
          [0, -r],
        ].some(([p, q]) => land.vast(x + p, z + q) || land.soort(x + p, z + q) === WEG)
      )
        continue;
      // bloemen staan in tuinen; langs het spoor en de snelweg groeit gewoon groen
      const lijst = wild || !bijHuis(land, x, z) ? GROEN : s === STRUIK ? SOORT : LAAG;
      uit.push([x, z, t(4) * 6.28, hoog, lijst[Math.floor(t(5) * lijst.length)], 75 + Math.floor(t(6) * 115)]);
    }
  return uit;
}
