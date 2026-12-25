// Zo rijdt de auto in een race: rond sturen, makkelijk driften en langs een muur glijden. Buiten de race rijdt hij gewoon, zie
// auto.js. Alles loopt hier geleidelijk op en af, want een sprong in vaart of draaien voelt als haperen.
const klem = (v, a, b) => Math.max(a, Math.min(b, v)),
  naar = (dt, k) => 1 - Math.exp(-dt * k),
  VLOT = 9, // zo vlot volgt het stuur, per seconde
  RUK = 60, // zoveel mag het optrekken of remmen per seconde veranderen, m/s³
  REM = 17, // m/s²
  OPZIJ = 9, // zo snel wissel je met rijhulp van kant, m/s
  ZET = { vanaf: 0.7, per: 4, hooguit: 8 }, // seconden, en m/s erbij
  DRIFT = { vanaf: 9, tot: 6, schuin: 0.34, meer: 0.24, bocht: 1.3, kost: 1.6 };

/** hoe snel je bij deze vaart hooguit kunt draaien, in radialen per seconde: eerst telt de draaicirkel, daarna de grip */
export function draaibaar(v, greep) {
  const av = Math.max(Math.abs(v), 0.01),
    a = av * 0.235,
    b = greep / av;
  return (Math.sign(v) * (a * b)) / Math.cbrt(a ** 3 + b ** 3);
}

/**
 * Met rijhulp volgt de auto de weg, en met het stuur ga je naar links of rechts over de baan. Daardoor slinger je niet, ook niet
 * met een toets die alleen aan of uit kan. alleenRand = niets doen zolang je niet over de rand dreigt te gaan. Geeft hoe hard hij
 * moet draaien, of null.
 */
export function volgWeg({ dx, dz, krom, o, links, rechts }, koers, V, stuurt, alleenRand) {
  const e = koers - Math.atan2(-dx, -dz),
    scheef = Math.atan2(Math.sin(e), Math.cos(e));
  if (Math.abs(scheef) > 1.3) return null;
  if (alleenRand) {
    const nu = -Math.sin(scheef) * V;
    if (nu > links - 0.6 && nu < rechts + 0.6) return null;
  }
  // meters per seconde opzij, zo dat je binnen de randen blijft
  const opzij = klem(stuurt * Math.min(OPZIJ, V * 0.5), links, rechts);
  return (-krom * V) / klem(1 - krom * o, 0.6, 1.6) + 6 * (-Math.asin(klem(opzij / V, -0.6, 0.6)) - scheef);
}

/** een klein stapje verder; a = Auto. Zet v, vz en draai, daarna verplaatst en veert auto.js hem */
export function soepelStap(a, dt) {
  const i = a.in,
    { wat } = a,
    o = a.ondergrond(),
    greep = wat.greep[o],
    vooruit = a.v > 0,
    oudV = a.v;
  a.tijd += dt;
  a.ruig = o !== 'weg';
  a.spuit(dt);
  // vaart en hoe schuin hij eroverheen glijdt: plus is met de neus links van waar hij heen gaat
  let V = vooruit ? Math.hypot(a.v, a.vz) : a.v,
    glij = vooruit && V > 1 ? klem(Math.atan2(a.vz, a.v), -1, 1) : 0;
  // ---- sturen ----
  const hulp = a.hulp?.(a),
    zacht = (n, doel, k) => (a[n] = (a[n] || 0) + (doel - (a[n] || 0)) * naar(dt, k)),
    stuurt = zacht('stuurt', i.stuur, 13),
    kan = draaibaar(V, greep);
  // driften: handrem of een tik op de rem terwijl je stuurt, en vasthouden door te blijven sturen
  const hard = V > DRIFT.vanaf && !a.zweeft;
  if (!a.drift && hard && Math.abs(i.stuur) > 0.3 && (i.hand || (i.rem && i.gas))) a.drift = Math.sign(i.stuur);
  if (a.drift && (V < DRIFT.tot || a.zweeft || (!i.hand && i.stuur * a.drift < 0.15))) a.drift = 0;
  // wie een drift vasthoudt, krijgt bij het uitkomen een zetje; hoe langer, hoe meer
  if (a.drift) a.driftT = (a.driftT || 0) + dt;
  else {
    if (a.driftT > ZET.vanaf && !a.zweeft && V > DRIFT.tot) {
      a.duwV = (a.duwV || 0) + Math.min(ZET.hooguit, a.driftT * ZET.per);
      a.druk = 1;
      a.opTurbo?.();
    }
    a.driftT = 0;
  }
  const d = a.drift || 0,
    in_ = d * i.stuur;
  let draai = d ? -d * (0.55 + 0.45 * in_) * Math.abs(kan) * DRIFT.bocht : -stuurt * kan;
  // zonder rijhulp stuur je zelf, maar net voor de rand houdt een zachte rail je op de baan
  const baan = V > 1 ? a.leid?.() : null,
    // net iets geraakt: even op weg geholpen, ook zonder rijhulp
    los = a.tijd - (a.raakte ?? -9) < 0.9,
    zij = stuurt * (los ? 0.4 : d ? 1.2 : 1),
    weg = baan && volgWeg(baan, a.kijk - glij, V, zij, !hulp && !los);
  // stuur je niet mee met de bocht, dan ga je er met rijhulp ook door, maar een stuk langzamer
  const druk = hulp && baan ? klem((Math.abs(baan.krom) * V * V - 3) / 6, 0, 1) : 0,
    lui = d ? 0 : druk * (1 - klem(stuurt * Math.sign(baan?.krom || 0) * 1.6, 0, 1));
  if (typeof weg === 'number') {
    // naast de baan mag hij wat scherper, anders haalt hij de muur
    const m = Math.abs(kan) * (baan.naast ? 1.5 : 1.2);
    draai = klem(weg, -m, m);
  }
  // in de lucht draait hij mee met de weg, anders land je in een tuin
  if (a.zweeft && typeof weg !== 'number') draai = (a.bocht || 0) * 0.7;
  const bocht = zacht('bocht', draai, VLOT),
    // in een gewone bocht wijst de neus ook een klein beetje naar binnen
    schuin = d ? -d * (DRIFT.schuin + DRIFT.meer * in_) : klem(bocht * V * 0.0035, -0.08, 0.08),
    // als een veer, dus zonder schok erin en eruit
    veer = d ? 8 : 6.5;
  a.glijV = (a.glijV || 0) + ((schuin - glij) * veer * veer - (a.glijV || 0) * 2 * veer) * dt;
  const nieuw = glij + (V > 1 ? a.glijV * dt : 0);
  a.draai = bocht + (V > 1 ? (nieuw - glij) / dt : 0);
  glij = nieuw;
  // ---- gas en rem ----
  const weer = 0.0009 * V * Math.abs(V) + wat.stroef[o] * klem(V, -1, 1),
    rem = i.rem && !d ? i.rem : 0,
    grens = hulp ? hulp.grens * ((wat.durf || 1) - 0.34 * lui) : Infinity;
  a.pedaal = klem((a.pedaal || 0) + klem(i.gas - (a.pedaal || 0), -dt * 6, dt * 5), 0, 1);
  a.terug = V < 0.4 && rem ? 1 : 0;
  a.vlot = 0;
  let trekt = 0;
  if (V < -0.4 && i.gas) trekt = REM;
  else if (rem && V > 0.4) trekt = -REM * rem;
  else if (rem) trekt = -5 * klem((wat.achteruit + V) / 3, 0, 1);
  else if (a.turboAan) trekt = 6 + 15 * klem(1 - V / (wat.top * 1.3), -0.4, 0.6);
  else if (i.gas) trekt = a.pedaal * wat.trek[0] * klem(1.12 - V / (wat.top * 1.12), 0, 1) ** 0.8;
  else trekt = -Math.sign(V) * Math.min(1.6, Math.abs(V) * 2);
  if (d) trekt -= DRIFT.kost;
  // de rijhulp trekt je naar de goede vaart toe in plaats van de rem aan en uit te zetten
  if (V > 0) trekt = Math.min(trekt, klem((grens - V) * 2.6 + weer, -REM, 40));
  if (!a.motor) trekt = -Math.sign(V) * 3.5;
  const nu = (a.trekt = (a.trekt || 0) + klem(trekt - (a.trekt || 0), -RUK * dt, RUK * dt));
  // een duw van een ander komt er in een paar beelden in, niet in een klap
  const duw = (a.duwV || 0) * naar(dt, 9);
  a.duwV = (a.duwV || 0) - duw;
  a.opzij = (a.opzij || 0) * Math.exp(-dt * 6);
  // en hij zet je niet van de baan
  if (baan) a.opzij = klem(a.opzij, Math.min(0, baan.links), Math.max(0, baan.rechts));
  V += duw;
  if (!a.zweeft) {
    const oud = V;
    V += (nu - weer) * dt;
    // stilstaan is echt stilstaan
    if (!i.gas && oud * V <= 0 && !a.terug) V = a.trekt = 0;
    if (i.hand && !i.gas && Math.abs(V) < 1) V = 0;
  }
  a.v = V * (V > 0 ? Math.cos(glij) : 1);
  a.vz = V > 0 ? V * Math.sin(glij) : 0;
  a.glij = glij;
  const slipt = klem((Math.abs(glij) - 0.12) * 3.2, 0, 1) * klem(V / 10, 0, 1);
  a.slip = klem(Math.max(slipt, nu < -14 && V > 8 ? 0.25 : 0), 0, 1) * (o === 'weg' ? 1 : 0.35);
  // de voorwielen wijzen waar hij heen gaat, dus in een drift stuurt hij tegen
  const wiel = klem(Math.atan((bocht * wat.basis) / Math.max(V, 3)) - glij * 0.85, -wat.uitslag, wat.uitslag);
  a.stuur += (wiel - a.stuur) * naar(dt, 12);
  return { o, lang: (a.v - oudV) / Math.max(dt, 1e-3), uit: bocht * V };
}

/**
 * Tegen iets aan: glij erlangs en houd je vaart. n = van het obstakel af, ga = hoe hard je gaat, beide [x, z]. Recht erop
 * wijst de weg je erlangs; leid = {dx, dz, in: [x, z]} met de richting van de baan en de kant van het midden.
 * Geeft de nieuwe vaart en hoe hard de klap was.
 */
export function afketsen([nx, nz], [wx, wz], leid) {
  const V = Math.hypot(wx, wz),
    erin = wx * nx + wz * nz;
  if (erin >= 0) return { ga: [wx, wz], klap: 0 };
  let ux = wx - nx * erin * 1.06,
    uz = wz - nz * erin * 1.06;
  if (leid) {
    // recht de weg weer op, met een klein zetje naar het midden: zo stuiter je niet van kant naar kant
    const houd = Math.max(Math.hypot(ux, uz), V * 0.6) * 0.97;
    ux = leid.dx * houd + leid.in[0] * 1.5;
    uz = leid.dz * houd + leid.in[1] * 1.5;
  }
  return { ga: [ux, uz], klap: Math.min(1, -erin / 20) };
}
