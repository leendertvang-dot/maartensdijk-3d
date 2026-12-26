import { Motor } from '../src/motor.js';
import { Speler } from '../src/speler.js';
import { Rit } from '../src/rit.js';
import { Leven } from '../src/leven.js';
import { Voetbal } from '../src/voetbal.js';
import { Wedstrijd } from '../src/wedstrijd.js';
import { Spelers } from '../src/spelers.js';
import { Balen } from '../src/balen.js';
import { Dorpswegje } from '../src/dorpswegje.js';
const q = new URLSearchParams(location.search),
  d = document.getElementById('doek');
const M = new Motor(d, 'data/', { bewaar: true, aa: q.get('aa') !== '0', werkers: 2 });
window.M = M;
window.klaar = (async () => {
  const t = performance.now();
  await M.laadBasis([+(q.get('x') || 0), +(q.get('z') || 0)]);
  M.seizoen('zomer'); // net als het spel, vóór de plaatjes: anders staan de bomen kaal
  M.G.plaatjes(M.R, 192);
  M.kwaliteit(q.get('k') || 'hoog');
  M.maat(+(q.get('b') || 1280), +(q.get('h') || 720), +(q.get('dpr') || 1));
  window.S = new Speler((x, z, h) => M.vast(x, z, h), d);
  if (q.get('alles')) {
    await M.laadRest();
    new Dorpswegje(M);
  }
  // het voetbalveld hoort bij het dorp
  if (q.get('veld') !== '0') {
    window.VB = await new Voetbal(M).laad();
    VB.zet();
  }
  // en de balen in het land ook
  if (q.get('balen') !== '0') window.BL = await new Balen(M, { zeg: (...a) => (window.gezegd ||= []).push(a) }).laad();
  return performance.now() - t;
})();
/** een wedstrijd waarin de computer ook voor jou speelt; daarna een beeld ervan */
window.potje = async (niveau) => {
  window.SP ||= await Spelers.laad(M, VB);
  window.W = new Wedstrijd(VB, {}, niveau);
  VB.opDoel = (k) => W.doelpunt(k);
  SP.begin(W);
};
const zet = (dt) => {
  const { jij: j, heeft } = W,
    { p } = VB,
    los = heeft !== j,
    // schuin mikken tijdens het opladen
    laadt = !los && W.kracht;
  W.tik(
    dt,
    laadt
      ? { x: 0.8, z: 0.4, schiet: W.kracht < 0.75 }
      : los
        ? { x: (p.x - j.x) * 2, z: (p.z - j.z) * 2, sprint: 1, schiet: W.fase === 'spel' && p.y > 0.8 && W.naar === j }
        : { x: -j.x * 0.1, z: 1, schiet: j.z > 9 && W.kracht < 0.75, ...window.WIL },
  );
  if (W.fase !== 'herhaling') VB.tik(dt, null);
  SP.tik(dt);
};
/** speel door tot iets gebeurt, bijvoorbeeld 'W.jij.glij'; geeft of dat lukte */
window.potjetot = (wat, max = 60) => {
  const klaar = new Function('W', 'VB', 'return ' + wat);
  for (let t = 0; t < max; t += 1 / 60) {
    if (klaar(W, VB)) return true;
    zet(1 / 60);
  }
  return false;
};
/** cam = [x, noord, oog, kijk, hoogte, fov] of niets voor de spelcamera */
window.potjebeeld = (tellen, staand = false, cam = null, n = 24) => {
  for (let t = 0; t < tellen; t += 1 / 60) zet(1 / 60);
  M.B.leeg = true;
  for (let i = 0; i < n; i++) {
    if (i) zet(1 / 60);
    const c = SP.camera(i ? 1 / 60 : 9, staand);
    if (cam)
      M.teken(cam[0], cam[2], -cam[1], (-cam[3] * Math.PI) / 180, (cam[4] * Math.PI) / 180, i ? 1 / 60 : 1.3, {
        fov: cam[5],
      });
    else M.teken(c.x, c.y, c.z, c.kijk, c.hoogte, i ? 1 / 60 : 1.3, c.o);
    if (i === 2 || i === 4) belicht();
  }
  return { tri: M.R.info.render.triangles, calls: M.R.info.render.calls, stand: W.stand, fase: W.fase };
};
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
    window.BL?.tik(dt);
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
    window.BL?.tik(i ? dt : 0);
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
    window.BL?.tik(i ? dt : 0);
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
