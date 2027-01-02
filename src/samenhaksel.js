// Samen hakselen, het rekenwerk. In een kamer is er één hakselaar en één maïsakker. Wie op de hakselaar zit is de baas over waar
// hij rijdt; zit er niemand op, dan laat één computer het personeelslid rijden. De baas zegt ook hoeveel maïs er in wiens kipper
// ging. Alles is zo opgeschreven dat een bericht dat wegblijft of dubbel komt niets stukmaakt. Weet niets van internet of beeld.
import { PLEK, SOORTEN, Volger, keurStand } from './samen.js';

export const VLAG = { stroom: 1, keert: 2, inDeWeg: 4, terug: 8, klaar: 16, gras: 32 },
  BUIS = 64; // de uitwerppijp is omlaag
const LEEFT = 3000, // zo lang na zijn laatste bericht telt iemand nog mee, in ms
  HARTSLAG = 400, // zo vaak stuur je iets als er niets verandert
  AKKER = 650, // zo vaak hooguit het land, als er maïs af ging
  RONDJE = 2000, // en zo vaak als er niets veranderde
  WENNEN = 1500, // wie binnenkomt luistert eerst of er al een baas is
  VOL = 1e9,
  heelTussen = (n, a, b) => Number.isInteger(n) && n >= a && n <= b,
  stand = (s, soort) => !!keurStand(s) && SOORTEN[s[0]] === soort;

/**
 * een bericht nakijken: { t: tijd, k: heeft hij de machines geladen, r: rijdt hij de hakselaar, n: laat hij het personeelslid rijden,
 * h: stand van de hakselaar, f: vlaggen, b: wiens kipper er gevuld wordt of -1, v: [ronde, akker], g: hoeveel er in elke kipper
 * ging in duizendsten, j: stand van zijn trekker als een personeelslid die rijdt }
 */
export function keurHaksel(d) {
  if (!d || typeof d !== 'object' || !heelTussen(d.t, 0, 1e12)) return null;
  const { t, k = 0, r = 0, n = 0, h, f = 0, b = -1, v, g, j } = d;
  if (![k, r, n].every((e) => heelTussen(e, 0, 1)) || !heelTussen(f, 0, 127) || !heelTussen(b, -1, PLEK - 1))
    return null;
  if (h !== undefined && !stand(h, 'hakselaar')) return null;
  if (j !== undefined && !stand(j, 'trekker')) return null;
  if (
    v !== undefined &&
    !(Array.isArray(v) && v.length === 2 && heelTussen(v[0], 0, 1e6) && typeof v[1] === 'string' && v[1].length < 4000)
  )
    return null;
  if (g !== undefined && !(Array.isArray(g) && g.length === PLEK && g.every((e) => heelTussen(e, 0, VOL)))) return null;
  return { t, k, r, n, h, f, b, v, g, j };
}

export class Samenhaksel {
  /** ik = jouw nummer in de kamer, veld = de maïsakker (maisveld.js) */
  constructor(ik, veld, nu) {
    Object.assign(this, { ik, veld, begon: nu });
    this.wie = new Map(); // speler -> { d: laatste bericht, op: wanneer, volger, sleper, kreeg }
    this.gaf = Array(PLEK).fill(0); // wat jij in elke kipper deed
    this.kreeg = 0; // wat er in jouw kipper ging en nog niet geteld is, als deel van een vracht
    this.klaar = this.rijdt = false; // van jou
    this.npc = false; // laat jij het personeelslid rijden?
    // wie net binnenkomt neemt de akker van de kamer over
    if (ik) veld.nieuw();
    veld.ronde = 0;
    this.gezien = this.akker;
    this.akkerOp = this.op = -Infinity;
  }
  get akker() {
    return this.veld.ronde + ' ' + this.veld.over;
  }
  hoor(id, d, nu) {
    if (id === this.ik) return;
    let p = this.wie.get(id);
    // een oud bericht mag niets terugdraaien; een veel kleinere tijd is een ververste pagina
    if (p && d.t <= p.d.t) {
      if (d.t > p.d.t - 5000) return this.land(d);
      p = null;
    }
    if (!p) this.wie.set(id, (p = { volger: new Volger(), sleper: new Volger(), kreeg: d.g?.[this.ik] ?? 0 }));
    p.d = d;
    p.op = nu;
    if (d.h) p.volger.voeg(d.h, nu);
    if (d.j) p.sleper.voeg(d.j, nu);
    const g = d.g?.[this.ik] ?? 0;
    if (g > p.kreeg) {
      this.kreeg += (g - p.kreeg) / 1000;
      this.soort = d.f & VLAG.gras ? 'gras' : 'mais';
    }
    p.kreeg = g;
    this.land(d);
  }
  /** wat bij een ander al gehakseld is, is het hier ook; een nieuwe ronde is nieuwe maïs */
  land({ v }) {
    if (!v) return;
    const zelfde = this.gezien === this.akker;
    this.veld.voeg(...v);
    if (zelfde) this.gezien = this.akker;
  }
  weg(id) {
    this.wie.delete(id);
    this.gaf[id] = 0;
  }
  leeft(id, nu) {
    return nu - this.wie.get(id)?.op < LEEFT;
  }
  /** wie rijdt er op de hakselaar? Zitten er heel even twee op, dan gaat het laagste nummer voor */
  bestuurder(nu) {
    const L = [...this.wie].filter(([id, p]) => p.d.r && this.leeft(id, nu)).map(([id]) => id);
    if (this.rijdt) L.push(this.ik);
    return L.length ? Math.min(...L) : null;
  }
  /** wiens computer bepaalt waar de hakselaar is; niets = nog niemand */
  baas(nu) {
    const wie = this.bestuurder(nu);
    if (wie !== null) {
      this.npc = false;
      return wie;
    }
    const L = [...this.wie].filter(([id, p]) => p.d.k && this.leeft(id, nu)),
      ooit = L.filter(([, p]) => p.d.n).map(([id]) => id);
    if (this.npc && this.klaar) ooit.push(this.ik);
    if (ooit.length) {
      const id = Math.min(...ooit);
      this.npc = id === this.ik;
      return id;
    }
    const kan = L.map(([id]) => id);
    if (this.klaar && (!this.ik || nu - this.begon > WENNEN)) kan.push(this.ik);
    if (!kan.length) return null;
    const id = Math.min(...kan);
    this.npc = id === this.ik;
    return id;
  }
  /** jij deed dit deel van een vracht in de kipper van een ander */
  geef(id, deel) {
    this.rest = (this.rest || 0) + deel * 1000;
    const n = Math.floor(this.rest);
    this.rest -= n;
    this.gaf[id] = Math.min(VOL, this.gaf[id] + n);
  }
  /** hoeveel er sinds de vorige keer in jouw kipper ging */
  neem() {
    const n = this.kreeg;
    this.kreeg = 0;
    return n;
  }
  /** wat er nu de lijn op moet, of niets; stand = { h, f, b } als jij de baas bent, sleper = de trekker van je personeelslid */
  bericht(nu, { stand: s, sleper } = {}) {
    const d = {
      k: +this.klaar,
      r: +this.rijdt,
      n: +this.npc,
      ...s,
      g: this.gaf.some(Boolean) ? [...this.gaf] : undefined,
    };
    if (sleper) d.j = sleper;
    // de tijd in een stand telt niet mee: staat alles stil, dan is er niets nieuws
    const nieuw = JSON.stringify([d.k, d.r, d.n, d.f, d.b, d.g, d.h?.slice(2), d.j?.slice(2)]),
      vers = this.gezien !== this.akker;
    if ((vers && nu - this.akkerOp >= AKKER) || (s && nu - this.akkerOp >= RONDJE)) {
      d.v = this.veld.tekst();
      this.gezien = this.akker;
      this.akkerOp = nu;
    }
    if (nieuw === this.stuurde && !d.v && nu - this.op < HARTSLAG) return null;
    this.stuurde = nieuw;
    this.op = nu;
    return JSON.parse(JSON.stringify({ t: Math.round(nu), ...d }));
  }
}
