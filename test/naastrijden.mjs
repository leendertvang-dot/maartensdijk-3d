// Jij rijdt de hakselaar en je collega's rijden met twee trekkers mee, zonder browser. Hoe vaak raken jullie elkaar op een groot
// stuk? Netjes, en als een mens: met toetsen, slingerend, en af en toe ineens op de rem.
//   node test/naastrijden.mjs [klein|groot]
import assert from 'node:assert/strict';
import { DT, even, hoek, opzet } from './hakselopzet.mjs';

const HOOGUIT = { net: 2, mens: 7 }; // zonder uitwijken was dit 10 en 33
for (const vorm of process.argv[2] ? [process.argv[2]] : ['klein', 'groot'])
  for (const stijl of ['net', 'mens']) {
    const D = await opzet(vorm),
      { GK, mais, O, W, raap, S, H } = D,
      raakt = [],
      laatst = {};
    GK.zelf = O.motor = true;
    D.R.v = O;
    mais.neemOver(O);
    for (let i = 0; i < 60 && !mais.maat; i++) {
      await even();
      for (let k = 0; k < 10; k++) D.stap();
    }
    assert.ok(mais.maat, 'de twee wagens komen niet');
    let s = 0,
      tijd = 0;
    while (!mais.klaar && tijd < 700) {
      let d = mais.weg.bij(s);
      while (s < mais.weg.lang && Math.hypot(d.x - O.x, d.z - O.z) < 3.5) d = mais.weg.bij((s += 0.2));
      const mis = hoek(Math.atan2(O.x - d.x, O.z - d.z) - O.kijk);
      let stuur = -Math.atan((6.1 * Math.sin(mis)) / Math.hypot(d.x - O.x, d.z - O.z)) / O.wat.uitslag;
      Object.assign(O.in, { gas: 1, rem: 0 });
      if (stijl === 'mens') {
        stuur += 0.28 * Math.sin(tijd * 1.1) + 0.2 * Math.sin(tijd * 2.7);
        stuur = Math.abs(stuur) < 0.12 ? 0 : stuur * 1.3;
        if (tijd % 23 > 20.5) Object.assign(O.in, { gas: 0, rem: O.v > 0.3 ? 1 : 0 });
      }
      O.in.stuur = Math.max(-1, Math.min(1, stuur));
      O.wil = mais.weg.bij(s - 3.5).baan >= 0;
      Object.assign(S, { x: O.x, z: O.z });
      D.stap();
      tijd += DT;
      for (const w of [W, raap]) {
        const t = w.trekker;
        if (!t) continue;
        const nu = {
          trekker: t.vast(t.x, t.z, t.kijk, 0.04).length && (t.geraakt === H || t.geraakt === O),
          hakselaar: O.vast(O.x, O.z, O.kijk, 0.02).length && (O.geraakt === t || O.geraakt === w),
        };
        for (const k in nu) {
          if (!nu[k]) continue;
          if (!(tijd - laatst[w.nr + k + t.vorm] < 1.5)) raakt.push(`${Math.round(tijd)} s: ${w.soort} tegen de ${k}`);
          laatst[w.nr + k + t.vorm] = tijd;
        }
      }
    }
    console.log(vorm, stijl, 'na', Math.round(tijd), 's is', mais.veld.deel.toFixed(2), 'eraf; geraakt', raakt.length);
    assert.ok(mais.veld.deel > 0.35, `${vorm} ${stijl}: het schiet niet op: ${mais.veld.deel}`);
    assert.ok(raakt.length <= HOOGUIT[stijl], `${vorm} ${stijl}: ze rijden tegen elkaar: ${raakt.join(', ')}`);
  }
console.log('goed');
