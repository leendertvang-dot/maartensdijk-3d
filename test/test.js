import { Motor } from '../src/motor.js';
import { Speler } from '../src/speler.js';
const q = new URLSearchParams(location.search),
  d = document.getElementById('doek');
const M = new Motor(d, 'data/', { bewaar: true, aa: q.get('aa') !== '0', werkers: 2 });
window.M = M;
window.klaar = (async () => {
  const t = performance.now();
  await M.laadBasis([+(q.get('x') || 0), +(q.get('z') || 0)]);
  M.G.plaatjes(M.R, 192);
  M.kwaliteit(q.get('k') || 'hoog');
  M.maat(+(q.get('b') || 1280), +(q.get('h') || 720), +(q.get('dpr') || 1));
  window.S = new Speler(M.bots, M.I.h, d);
  if (q.get('alles')) await M.laadRest();
  return performance.now() - t;
})();
// belichting meteen instellen en het opgebouwde beeld weggooien, anders telt het oude licht nog mee
const belicht = () => {
  M.belichting(0, true);
  M.B.leeg = true;
};
window.beeld = (x, z, kijk, hoogte = 0, y = 1.68, n = 26) => {
  M.B.leeg = true;
  for (let i = 0; i < n; i++) {
    M.teken(x, y, z, kijk, hoogte, i ? 0.016 : 1.3);
    if (i === 2 || i === 4) belicht();
  }
  return { bel: +M.bel.toFixed(2), tri: M.R.info.render.triangles, calls: M.R.info.render.calls, naam: M.naam(x, z) };
};

window.loopbeeld = (x, z, kijk, hoogte = 0, y = 1.68, v = 1.5, draai = 0, n = 40, dt = 1 / 30) => {
  M.B.leeg = true;
  const s = Math.sin(kijk),
    c = Math.cos(kijk);
  for (let i = 0; i < n; i++) {
    if (i === 3 || i === 6) belicht();
    const q = i < 10 ? 0 : (i - 9) * v * dt;
    M.teken(x - s * q, y, z - c * q, kijk + (i < 10 ? 0 : (i - 9) * draai * dt), hoogte, i ? dt : 1.3);
  }
  return {};
};
