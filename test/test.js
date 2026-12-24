import { Motor } from '../src/motor.js';
import { Speler } from '../src/speler.js';
import { Rit } from '../src/rit.js';
import { Leven } from '../src/leven.js';
import { Voetbal } from '../src/voetbal.js';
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
/** stapt in de auto of de helikopter, zie test/rit.mjs */
window.instap = async (soort, x, z, kijk) => {
  if (!window.R) {
    const kaart = new Image();
    kaart.src = 'data/kaart.webp';
    await kaart.decode();
    window.R = new Rit({ M, S, kaart, naam: (a, b) => M.naam(a, b) });
  }
  S.zet(x, z, kijk);
  await R.neem(soort);
  return [R.v.x, R.v.z, R.v.kijk];
};
/** verkeer, A27, vogels en eenden erbij; daarna loopt het mee in speel() en ritbeeld() */
window.haalLeven = async () => {
  window.V = await new Leven(M).laad();
  V.tik(0.01);
};
/** het voetbalveld en de spelers; balbeeld() speelt en tekent de wedstrijd */
window.haalVoetbal = async () => {
  window.VB = new Voetbal(M);
  await VB.haal();
};
window.balbeeld = (n = 20, dt = 1 / 60) => {
  M.B.leeg = true;
  for (let i = 0; i < n; i++) {
    const p = VB.tik(i ? dt : 0, S, null);
    M.teken(p.x, p.y, p.z, p.kijk, p.hoogte, i ? dt : 1.3, p.o);
    if (i === 2 || i === 4) belicht();
  }
  return { tri: M.R.info.render.triangles, calls: M.R.info.render.calls };
};
const jij = () => {
  const v = window.R?.v;
  if (!v) return { x: S.x, z: S.z, maat: [0.6, 0.6, 1.8] };
  return v.soort === 'auto' ? { x: v.x, z: v.z, maat: [4.45, 1.9, 1.2] } : null;
};
/** rijdt of vliegt een tijdje door zonder te tekenen; toetsen zoals in speler.js */
window.speel = (tijd, toetsen = {}, dt = 1 / 60) => {
  for (const k in S.t) S.t[k] = 0;
  Object.assign(S.t, toetsen);
  for (let t = 0; t < tijd - 1e-6; t += dt) {
    window.V?.tik(dt, jij(), []);
    if (!window.R) continue;
    R.stil(dt);
    window.oog = R.tik(dt);
  }
  const v = window.R?.v;
  return v
    ? { x: +v.x.toFixed(2), z: +v.z.toFixed(2), y: +(v.pos?.y || 0).toFixed(2), kmu: +(v.snelheid * 3.6).toFixed(1) }
    : { uit: true, x: S.x, z: S.z };
};
/** het beeld vanaf een vaste plek terwijl het leven doorgaat; pos = [x, z, kijk, hoogte, oog, fov] */
window.straatbeeld = (pos, n = 24, dt = 1 / 60) => {
  M.B.leeg = true;
  for (let i = 0; i < n; i++) {
    const [x, z, kijk, hoogte, oog, fov] = typeof pos === 'function' ? pos() : pos;
    window.V?.tik(i ? dt : 0, jij(), []);
    M.teken(x, oog, z, kijk, hoogte, i ? dt : 1.3, { fov });
    if (i === 2 || i === 4) belicht();
  }
  return { tri: M.R.info.render.triangles, calls: M.R.info.render.calls };
};
/** het beeld van de gekozen camera, terwijl de rit doorgaat */
window.ritbeeld = (n = 24, dt = 1 / 60) => {
  M.B.leeg = true;
  for (let i = 0; i < n; i++) {
    window.V?.tik(i ? dt : 0, jij(), []);
    R.stil(i ? dt : 0);
    const p = R.tik(i ? dt : 0);
    M.teken(p.x, p.y, p.z, p.kijk, p.hoogte, i ? dt : 1.3, p.o);
    if (i === 2 || i === 4) belicht();
  }
  return { tri: M.R.info.render.triangles, calls: M.R.info.render.calls };
};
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
