// Samen spelen, het rekenwerk: kamercodes, wat er over de lijn gaat, controleren wat binnenkomt en vloeiend volgen.
// Weet niets van het internet, de pagina of het beeld.

/** hoogste aantal spelers in een kamer, met jou erbij */
export const PLEK = 6;
/** kleur van elke speler, in volgorde van binnenkomen: naam, kleur op het scherm, lak (lineair) */
export const KLEUREN = [
  ['Rood', '#d8322a', [0.36, 0.008, 0.01]],
  ['Blauw', '#1f78d8', [0.006, 0.07, 0.42]],
  ['Geel', '#e8b400', [0.62, 0.36, 0.006]],
  ['Groen', '#2c9a48', [0.012, 0.2, 0.04]],
  ['Paars', '#8b4bd0', [0.13, 0.03, 0.4]],
  ['Oranje', '#ea7014', [0.66, 0.13, 0.006]],
];
export const SOORTEN = ['weg', 'loop', 'fiets', 'auto', 'trekker', 'heli', 'f35', 'chinook', 'parachute'];

// zonder letters en cijfers die op elkaar lijken
const TEKENS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789',
  LANG = 6;
export function nieuweCode() {
  const r = crypto.getRandomValues(new Uint8Array(LANG));
  return Array.from(r, (n) => TEKENS[n % TEKENS.length]).join('');
}
/** wat iemand intikt of plakt, ook een hele link; geeft de code of niets */
export function leesCode(tekst) {
  const q = /[#&?]kamer=([^&#]*)/i.exec(tekst)?.[1] ?? tekst,
    c = q.toUpperCase().replace(/[^A-Z0-9]/g, '');
  return c.length === LANG && [...c].every((k) => TEKENS.includes(k)) ? c : null;
}

// Een stand is een rij getallen: soort, tijd, x, y, z, kijk, neig, rol, vaart, vier getallen die per soort verschillen en de toeter
const T = 1,
  X = 2,
  Y = 3,
  Z = 4,
  HOEKEN = [5, 6, 7],
  AANTAL = 14,
  // verder dan dit kan niemand komen
  GRENS = 40000;
export function maakStand(soort, tijd, { x, y = 0, z, kijk, neig = 0, rol = 0, vaart = 0, extra = [] }) {
  const s = [SOORTEN.indexOf(soort), Math.round(tijd), x, y, z, kijk, neig, rol, vaart, ...extra];
  while (s.length < AANTAL) s.push(0);
  return s.map((n) => Math.round(n * 1000) / 1000);
}
/** alles wat van een ander komt eerst nakijken: een kapot of raar bericht doet niets */
export function keurStand(s) {
  if (!Array.isArray(s) || s.length !== AANTAL || !s.every(Number.isFinite)) return null;
  if (!Number.isInteger(s[0]) || !SOORTEN[s[0]]) return null;
  if ([X, Y, Z].some((i) => Math.abs(s[i]) > GRENS) || s.slice(5).some((n) => Math.abs(n) > 1e4)) return null;
  return s;
}

const VERTRAGING = 130, // zoveel ms loopt een ander achter, zodat er altijd twee standen zijn om tussen te bewegen
  VOORUIT = 250, // zo lang vooruit gokken als er even niets komt
  SPRONG = 60, // meters tussen twee standen: dan is hij verplaatst via de kaart
  // sneller dan dit in m/s kan hij niet zijn gegaan, ook niet als er een tijdje geen bericht kwam
  hard = (soort) => (SOORTEN[soort] === 'f35' ? 500 : 120),
  hoekje = (a) => Math.atan2(Math.sin(a), Math.cos(a));
/** maakt van losse standen een vloeiende beweging, ook als ze onregelmatig aankomen */
export class Volger {
  constructor() {
    this.rij = [];
    // verschil tussen onze klok en die van de ander: doel is de beste schatting, klok loopt er vloeiend achteraan voor het beeld
    this.klok = this.doel = null;
    this.nu = 0;
  }
  voeg(s, nu) {
    const laatst = this.rij.at(-1),
      gat = nu - s[T];
    // zijn klok is opnieuw begonnen: pagina ververst
    if (laatst && s[T] < laatst[T] - 5000) this.rij.length = 0;
    else if (laatst && s[T] <= laatst[T]) return; // te laat of dubbel
    // de snelste berichten zeggen het meest over de klok; langzaam bijtrekken als de lijn trager wordt
    if (this.klok === null || Math.abs(gat - this.doel) > 5000) this.klok = this.doel = gat;
    else this.doel = Math.min(gat, this.doel + 0.4);
    // na vastlopen komt er een stapel oude berichten: loopt hij daarna ver achter, dan in een keer weer bij
    if (this.klok - this.doel > 1000) this.klok = this.doel;
    this.rij.push(s);
    if (this.rij.length > 40) this.rij.shift();
  }
  /** de stand op dit moment, of niets; sprong = niet ertussen bewegen */
  op(nu) {
    const { rij } = this;
    if (!rij.length) return null;
    // de klok nooit laten springen, anders schokt het beeld: hooguit een tiende sneller of trager
    const mag = Math.max(0, nu - this.nu) * 0.1;
    this.nu = nu;
    this.klok += Math.max(-mag, Math.min(mag, this.doel - this.klok));
    const t = nu - this.klok - VERTRAGING;
    while (rij.length > 2 && rij[1][T] <= t) rij.shift();
    const a = rij[0],
      b = rij[1];
    if (!b || t <= a[T]) return { s: a, sprong: false };
    if (a[0] !== b[0] || Math.hypot(b[X] - a[X], b[Z] - a[Z]) > Math.max(SPRONG, ((b[T] - a[T]) / 1000) * hard(a[0])))
      return t < b[T] ? { s: a, sprong: false } : { s: b, sprong: true };
    const k = Math.min(t, b[T] + VOORUIT) - a[T],
      f = k / (b[T] - a[T]),
      uit = a.map((n, i) => (HOEKEN.includes(i) ? n + hoekje(b[i] - n) * f : n + (b[i] - n) * f));
    uit[0] = a[0];
    // vooruit gokken geldt voor de beweging, niet voor knoppen en kleppen
    if (f > 1) for (let i = 9; i < AANTAL; i++) uit[i] = b[i];
    return { s: uit, sprong: false };
  }
}
