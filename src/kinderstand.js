// De kinderstand van de race: je geeft alleen gas, en sturen, remmen en inhalen gaan vanzelf. Laat je los, dan rol je uit.
// Werkt met elk voertuig, over de weg en door de lucht. Weet niets van beeld of knoppen.
const klem = (v, a, b) => Math.max(a, Math.min(b, v)),
  hoek = (a) => Math.atan2(Math.sin(a), Math.cos(a)),
  KUNDE = 0.94, // welk deel van de snelste vaart hij door een bocht durft
  // zoveel seconden vooruit kijken, waar de bocht nu is, en hoe fel bijsturen: een zwaar toestel draait pas na een tel mee
  VLIEG = { heli: [1.5, 1, 0.6], chinook: [1.8, 1.4, 0.45], f35: [0.5, 0.4, 0.9] };

/** wat iemand nu doet: v = vooruit, op = spatie; op de telefoon telt elke vinger op het scherm */
export const drukt = (S, pad, duim) =>
  !!(S.aan && (S.t.op || S.t.v || S.vingers?.size || duim?.gas || pad?.a || pad?.rt > 0.2));

/** auto, trekker of fiets: v = { x, z, kijk, v }, race = race.js; geeft wat je met het stuur en de pedalen doet */
export function overDeWeg(v, race, gas) {
  const uit = { gas: 0, rem: 0, stuur: 0, hand: 0, turbo: 0 },
    { B, jij } = race;
  if (race.fase !== 'race') return uit;
  const ver = jij.s + 7 + v.v * 0.42,
    q = B.op(jij.s),
    w = B.op(ver),
    ruim = race.wie.maat[1] + 0.85,
    // iemand voor je: erlangs aan de kant met de meeste ruimte
    b = [...race.L, ...race.V].find(
      (r) =>
        r.s > jij.s - 3 - (r.half || 0) &&
        r.s < jij.s + 10 + v.v * 0.5 &&
        r.v < v.v + 3 &&
        Math.abs(r.o - w.o) < ruim - 0.1,
    ),
    langs = b ? klem(b.o - w.links > w.rechts - b.o ? b.o - ruim : b.o + ruim, w.links, w.rechts) : w.o,
    doel = B.op(ver, B.wat.a27 ? race.strook(jij, w.o, w) : langs),
    e = hoek(Math.atan2(-(doel.x - v.x), -(doel.z - v.z)) - v.kijk),
    wil = Math.min(q.v, B.op(jij.s + v.v * 0.5).v) * KUNDE;
  uit.stuur = klem(-e * 3.2, -1, 1);
  uit.rem = v.v > wil + 2 ? 1 : 0;
  if (gas) {
    uit.gas = v.v < wil ? 1 : 0;
    // turbo waar het een eind rechtuit gaat
    uit.turbo = B.op(jij.s + 60).v > v.v + 6 && Math.abs(e) < 0.06 ? 1 : 0;
  }
  return uit;
}

/** helikopter, Chinook of F-35: volgt de lijn door de ringen, race = luchtrace.js */
export function doorDeLucht(v, race, gas) {
  const uit = { v: 0, z: 0, d: 0, h: 0 };
  if (race.fase !== 'race') return uit;
  const [zicht, na, hard] = VLIEG[v.soort],
    { B, jij } = race,
    vaart = v.snelheid,
    // een helikopter glijdt in de bocht nog door: kijk naar waar hij heen gaat, en als hij hangt naar zijn neus
    koers = v.soort === 'f35' || vaart < 5 ? v.kijk : Math.atan2(-v.v.x, -v.v.z),
    m = B.op(jij.s + 8 + vaart * zicht),
    q = B.op(jij.s + vaart * na),
    e = hoek(Math.atan2(-(m.x - v.pos.x), -(m.z - v.pos.z)) - koers),
    wil = -q.krom * vaart + (e - (-q.krom * (8 + vaart * zicht)) / 2) * hard;
  uit.d = klem(-wil / (v.soort === 'f35' ? 64 / Math.max(40, vaart) : 10 / Math.max(6, vaart)), -1, 1);
  uit.v = gas ? (vaart < q.v ? 1 : vaart > q.v * 1.08 ? -0.5 : 0) : vaart > 2 ? -0.5 : 0;
  uit.h = klem((m.y - v.midden.y - v.v.y * 0.7) * 0.12, -1, 1);
  return uit;
}

/** een stap met je eigen fiets, met deze invoer in plaats van je toetsen */
export function fietsStap(S, i, dt) {
  const { t, joy, pad } = S;
  Object.assign(S, { t: { snel: 1 }, joy: [i.stuur, i.rem ? 1 : -i.gas], pad: null });
  S.tik(dt);
  Object.assign(S, { t, joy, pad });
}
